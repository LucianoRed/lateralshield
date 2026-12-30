<?php
// Mission Control do LateralShield: autenticação, API e relatórios.
//
// Todas as requisições passam por este arquivo (ver .htaccess). Ele exige
// autenticação Basic, entrega a página e guarda as respostas no banco:
// MySQL quando MC_DB_HOST está definido, SQLite em arquivo nos demais casos.
//
// Execução local, sem contêiner:  php -S 127.0.0.1:8080 index.php
declare(strict_types=1);

require __DIR__ . '/relatorio.php';
require __DIR__ . '/cves.php';
// DNS Intelligence: componente opcional. Sem o arquivo, o restante funciona como antes.
if (is_file(__DIR__ . '/dns.php')) {
    require __DIR__ . '/dns.php';
}
// Métricas de sucesso: componente opcional, como o DNS Intelligence.
if (is_file(__DIR__ . '/metricas.php')) {
    require __DIR__ . '/metricas.php';
}

const MC_STATUS = [
    'controle' => ['nao-avaliado', 'exposto', 'em-implantacao', 'aplicado', 'nao-se-aplica'],
    'processo' => ['sem-resposta', 'sim', 'parcial', 'nao'],
    'crise' => ['pendente', 'em-andamento', 'no-plano', 'feito', 'nao-se-aplica'],
    'mitigacao' => ['nao-avaliado', 'exposto', 'mitigado', 'corrigido', 'nao-se-aplica'],
    'acao' => ['pendente', 'em-andamento', 'feito'],
];
// Prioridade dada pela equipe a uma linha do plano de ação, na ordem em que aparecem. Não é a prioridade 80/20.
const MC_NO_PLANO = ['alta', 'media', 'baixa', ''];
const MC_CVE = '/^CVE-\d{4}-\d{4,7}$/';
// Item acrescentado manualmente ao plano de ação: o identificador é criado pela página.
const MC_ACAO = '/^ACAO-[A-Z0-9]{6,12}$/';
const MC_FORMATO = 'lateralshield-mission-control';
// Controles que mudaram de identificador: o registro feito com o antigo passa para o novo.
// O mesmo par fica em IDS_ANTIGOS, no index.html. Um identificador antigo nunca é reaproveitado.
const MC_IDS_ANTIGOS = ['LS-JBOSS-006' => 'LS-GER-002', 'LS-JBOSS-007' => 'LS-GER-003'];
const MC_META = ['organizacao' => 200, 'ambiente' => 200, 'responsavel' => 200, 'inicio' => 10, 'observacoes' => 2000];
const MC_SENHA_MINIMA = 10;

function env(string $nome, string $padrao = ''): string
{
    $valor = getenv($nome);
    return ($valor === false || $valor === '') ? $padrao : $valor;
}

function responder(int $codigo, array $corpo, array $cabecalhos = []): never
{
    http_response_code($codigo);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    foreach ($cabecalhos as $cabecalho) {
        header($cabecalho);
    }
    echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function erro(int $codigo, string $mensagem, string $chave = 'erro'): never
{
    responder($codigo, ['erro' => $chave, 'mensagem' => $mensagem]);
}

/** Catálogo, perguntas e recomendações: os mesmos data.js e data-crise.js usados pela página. */
function dados(): array
{
    static $dados = null;
    if ($dados === null) {
        $dados = [];
        foreach (['data.js', 'data-crise.js'] as $arquivo) {
            $js = (string) @file_get_contents(__DIR__ . '/' . $arquivo);
            $inicio = strpos($js, '{');
            $fim = strrpos($js, '}');
            $parte = $inicio === false || $fim === false ? null : json_decode(substr($js, $inicio, $fim - $inicio + 1), true);
            if (!is_array($parte)) {
                erro(500, "$arquivo ilegível.");
            }
            $dados = array_merge($dados, $parte);
        }
    }
    return $dados;
}

/** Devolve [id => 'controle' | 'processo' | 'crise' | 'mitigacao'] dos itens avaliáveis que estão nos dados. */
function tipos_de_item(): array
{
    static $tipos = null;
    if ($tipos === null) {
        $tipos = [];
        foreach (dados()['controles'] as $c) {
            $tipos[$c['id']] = 'controle';
        }
        foreach (dados()['processos']['blocos'] as $bloco) {
            foreach ($bloco['perguntas'] as $p) {
                $tipos[$p['id']] = 'processo';
            }
        }
        foreach (dados()['crise']['secoes'] ?? [] as $secao) {
            foreach ($secao['itens'] as $k) {
                $tipos[$k['id']] = 'crise';
            }
        }
        foreach (dados()['mitigacao']['cves'] ?? [] as $cve) {
            $tipos[$cve['id']] = 'mitigacao';
        }
    }
    return $tipos;
}

/**
 * Tipo de um item. Uma CVE que já saiu da lista continua aceita: o registro
 * dela não pode se perder quando a janela de 60 dias anda. Os itens manuais
 * do plano de ação não estão em data.js: valem pelo formato do identificador.
 */
function tipo_de_item(string $id): ?string
{
    if (isset(tipos_de_item()[$id])) {
        return tipos_de_item()[$id];
    }
    if (preg_match(MC_CVE, $id)) {
        return 'mitigacao';
    }
    return preg_match(MC_ACAO, $id) ? 'acao' : null;
}

/** Onde as respostas ficam: a página mostra, para ninguém descobrir só depois de um reinício. */
function armazenamento(): string
{
    if (env('MC_DB_HOST') !== '') {
        return 'mysql';
    }
    return env('MC_SQLITE') !== '' ? 'sqlite' : 'sqlite-temporario';
}

function banco(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    $opcoes = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC];
    $host = env('MC_DB_HOST');
    if ($host !== '') {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            $host,
            env('MC_DB_PORT', '3306'),
            env('MC_DB_NAME', 'missioncontrol')
        );
        $pdo = new PDO($dsn, env('MC_DB_USER', 'missioncontrol'), env('MC_DB_PASSWORD'), $opcoes + [PDO::ATTR_TIMEOUT => 5]);
        $sufixo = ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';
    } else {
        $pdo = new PDO('sqlite:' . env('MC_SQLITE', sys_get_temp_dir() . '/lateralshield-mission-control.sqlite'), null, null, $opcoes);
        $sufixo = '';
    }
    try {
        $pdo->query('SELECT 1 FROM mc_meta LIMIT 1');
    } catch (PDOException $e) {
        $pdo->exec('CREATE TABLE IF NOT EXISTS mc_usuario (usuario VARCHAR(64) NOT NULL PRIMARY KEY, hash VARCHAR(255) NOT NULL, deve_trocar INTEGER NOT NULL, atualizado_em VARCHAR(19) NOT NULL)' . $sufixo);
        $pdo->exec('CREATE TABLE IF NOT EXISTS mc_item (id VARCHAR(40) NOT NULL PRIMARY KEY, status VARCHAR(20) NOT NULL, responsavel VARCHAR(200) NOT NULL, prazo VARCHAR(10) NOT NULL, nota TEXT NOT NULL, atualizado_em VARCHAR(19) NOT NULL, atualizado_por VARCHAR(64) NOT NULL, titulo VARCHAR(300) NOT NULL DEFAULT \'\', prioridade_plano VARCHAR(10) NOT NULL DEFAULT \'\')' . $sufixo);
        $pdo->exec('CREATE TABLE IF NOT EXISTS mc_meta (chave VARCHAR(40) NOT NULL PRIMARY KEY, valor TEXT NOT NULL)' . $sufixo);
    }
    // Instalação anterior aos itens manuais ou à prioridade do plano de ação: a tabela ganha a coluna que falta.
    foreach (['titulo' => 300, 'prioridade_plano' => 10] as $coluna => $tamanho) {
        try {
            $pdo->query("SELECT $coluna FROM mc_item LIMIT 1");
        } catch (PDOException $e) {
            try {
                $pdo->exec("ALTER TABLE mc_item ADD COLUMN $coluna VARCHAR($tamanho) NOT NULL DEFAULT ''");
            } catch (PDOException $e) {
                // Outra requisição acrescentou a coluna ao mesmo tempo: confirma que ela existe.
                $pdo->query("SELECT $coluna FROM mc_item LIMIT 1");
            }
        }
    }
    migrar_ids($pdo);
    return $pdo;
}

/**
 * Passa para o identificador novo os registros feitos com um identificador antigo.
 * Se o novo já tem registro, ele foi feito depois da mudança e prevalece: o antigo sai.
 */
function migrar_ids(PDO $pdo): void
{
    $antigos = array_keys(MC_IDS_ANTIGOS);
    $consulta = $pdo->prepare('SELECT id FROM mc_item WHERE id IN (' . implode(',', array_fill(0, count($antigos), '?')) . ')');
    $consulta->execute($antigos);
    foreach ($consulta->fetchAll(PDO::FETCH_COLUMN) as $antigo) {
        $existe = $pdo->prepare('SELECT COUNT(*) FROM mc_item WHERE id = ?');
        $existe->execute([MC_IDS_ANTIGOS[$antigo]]);
        try {
            if ((int) $existe->fetchColumn() === 0) {
                $pdo->prepare('UPDATE mc_item SET id = ? WHERE id = ?')->execute([MC_IDS_ANTIGOS[$antigo], $antigo]);
            } else {
                $pdo->prepare('DELETE FROM mc_item WHERE id = ?')->execute([$antigo]);
            }
        } catch (PDOException $e) {
            // Outra requisição migrou o mesmo registro ao mesmo tempo: o próximo acesso confere de novo.
        }
    }
}

function agora(): string
{
    return gmdate('Y-m-d H:i:s');
}

/** Cria o usuário inicial na primeira execução. A troca de senha é exigida no primeiro acesso. */
function semear_usuario(PDO $pdo): void
{
    if ((int) $pdo->query('SELECT COUNT(*) FROM mc_usuario')->fetchColumn() > 0) {
        return;
    }
    try {
        $pdo->prepare('INSERT INTO mc_usuario (usuario, hash, deve_trocar, atualizado_em) VALUES (?, ?, 1, ?)')
            ->execute([env('MC_ADMIN_USUARIO', 'admin'), password_hash(env('MC_ADMIN_SENHA_INICIAL', 'redhat'), PASSWORD_DEFAULT), agora()]);
    } catch (PDOException $e) {
        // Outra requisição criou o usuário ao mesmo tempo.
    }
}

function credenciais(): ?array
{
    if (isset($_SERVER['PHP_AUTH_USER'])) {
        return [(string) $_SERVER['PHP_AUTH_USER'], (string) ($_SERVER['PHP_AUTH_PW'] ?? '')];
    }
    $cabecalho = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (stripos($cabecalho, 'Basic ') === 0) {
        $par = base64_decode(substr($cabecalho, 6), true);
        if ($par !== false && str_contains($par, ':')) {
            return explode(':', $par, 2);
        }
    }
    return null;
}

function pedir_credenciais(): never
{
    responder(401, ['erro' => 'nao_autenticado', 'mensagem' => 'Informe usuário e senha.'], ['WWW-Authenticate: Basic realm="LateralShield Mission Control", charset="UTF-8"']);
}

function autenticar(PDO $pdo): array
{
    semear_usuario($pdo);
    $par = credenciais();
    if ($par === null) {
        pedir_credenciais();
    }
    $consulta = $pdo->prepare('SELECT usuario, hash, deve_trocar FROM mc_usuario WHERE usuario = ?');
    $consulta->execute([$par[0]]);
    $usuario = $consulta->fetch();
    if (!$usuario || !password_verify($par[1], $usuario['hash'])) {
        usleep(700000); // atrasa tentativas de adivinhação
        pedir_credenciais();
    }
    return ['usuario' => $usuario['usuario'], 'deve_trocar' => (bool) $usuario['deve_trocar'], 'senha' => $par[1]];
}

function corpo_json(): array
{
    $corpo = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($corpo)) {
        erro(400, 'Corpo da requisição não é um JSON válido.');
    }
    return $corpo;
}

function texto(mixed $valor, int $maximo): string
{
    $texto = is_scalar($valor) ? trim((string) $valor) : '';
    $texto = (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $texto);
    return mb_substr($texto, 0, $maximo);
}

function data_ou_vazio(mixed $valor): string
{
    $texto = is_string($valor) ? trim($valor) : '';
    if ($texto === '') {
        return '';
    }
    $data = DateTime::createFromFormat('!Y-m-d', $texto);
    if (!$data || $data->format('Y-m-d') !== $texto) {
        erro(400, 'Data inválida: use o formato AAAA-MM-DD.');
    }
    return $texto;
}

/** Valida os campos de um item e devolve o registro pronto para gravar. */
function validar_item(string $id, array $entrada): array
{
    $tipo = tipo_de_item($id);
    if ($tipo === null) {
        erro(404, "Item desconhecido: $id");
    }
    $status = $entrada['status'] ?? MC_STATUS[$tipo][0];
    if (!in_array($status, MC_STATUS[$tipo], true)) {
        erro(400, "Situação inválida para $id.");
    }
    $prioridade = $entrada['prioridade_plano'] ?? '';
    if (!in_array($prioridade, MC_NO_PLANO, true)) {
        erro(400, "Prioridade no plano inválida para $id.");
    }
    $item = [
        'status' => $status,
        'responsavel' => texto($entrada['responsavel'] ?? '', 200),
        'prazo' => data_ou_vazio($entrada['prazo'] ?? ''),
        'nota' => texto($entrada['nota'] ?? '', 4000),
        'prioridade_plano' => $prioridade,
    ];
    if ($tipo === 'acao') {
        // O título é o que identifica o item manual: uma linha só, e nunca vazio.
        $item['titulo'] = texto(preg_replace('/\s+/u', ' ', texto($entrada['titulo'] ?? '', 2000)), 300);
        if ($item['titulo'] === '') {
            erro(400, "Informe o que precisa ser feito em $id.");
        }
    }
    return $item;
}

/** Data e autor de um item importado: mantidos quando o arquivo os traz, para a cópia voltar como era. */
function carimbo(array $entrada, string $usuario): array
{
    $em = $entrada['atualizado_em'] ?? null;
    $por = texto($entrada['atualizado_por'] ?? '', 64);
    return [
        'atualizado_em' => is_string($em) && preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $em) ? $em : agora(),
        'atualizado_por' => $por !== '' ? $por : $usuario,
    ];
}

function gravar_item(PDO $pdo, string $id, array $item, string $usuario): array
{
    $item += ['atualizado_em' => agora(), 'atualizado_por' => $usuario];
    $pdo->prepare('REPLACE INTO mc_item (id, status, responsavel, prazo, nota, atualizado_em, atualizado_por, titulo, prioridade_plano) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([$id, $item['status'], $item['responsavel'], $item['prazo'], $item['nota'], $item['atualizado_em'], $item['atualizado_por'], $item['titulo'] ?? '', $item['prioridade_plano']]);
    return $item;
}

function validar_meta(array $entrada): array
{
    $meta = [];
    foreach (MC_META as $chave => $maximo) {
        if (array_key_exists($chave, $entrada)) {
            $meta[$chave] = $chave === 'inicio' ? data_ou_vazio($entrada[$chave]) : texto($entrada[$chave], $maximo);
        }
    }
    return $meta;
}

function gravar_meta(PDO $pdo, array $meta): void
{
    $gravar = $pdo->prepare('REPLACE INTO mc_meta (chave, valor) VALUES (?, ?)');
    foreach ($meta as $chave => $valor) {
        $gravar->execute([$chave, $valor]);
    }
}

function estado(PDO $pdo): array
{
    $meta = [];
    foreach ($pdo->query('SELECT chave, valor FROM mc_meta') as $linha) {
        $meta[$linha['chave']] = $linha['valor'];
    }
    $itens = [];
    foreach ($pdo->query('SELECT * FROM mc_item') as $linha) {
        $tipo = tipo_de_item((string) $linha['id']);
        if ($tipo !== null) {
            $id = $linha['id'];
            unset($linha['id']);
            // Só o item manual do plano de ação tem título próprio: o dos demais vem do catálogo.
            if ($tipo !== 'acao') {
                unset($linha['titulo']);
            }
            $itens[$id] = $linha;
        }
    }
    return ['meta' => (object) $meta, 'itens' => (object) $itens];
}

function entregar_arquivo(string $nome, string $tipo): never
{
    header("Content-Type: $tipo");
    header('Cache-Control: no-cache');
    if ($tipo === 'text/html; charset=utf-8') {
        header("Content-Security-Policy: default-src 'self'; connect-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'");
    }
    readfile(__DIR__ . '/' . $nome);
    exit;
}

function entregar_download(string $conteudo, string $tipo, string $nome): never
{
    header("Content-Type: $tipo");
    header("Content-Disposition: attachment; filename=\"$nome\"");
    header('Content-Length: ' . strlen($conteudo));
    header('Cache-Control: no-store');
    echo $conteudo;
    exit;
}

// ---------------------------------------------------------------- roteamento

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: DENY');

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$rota = '/' . trim((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), '/');

try {
    if ($rota === '/healthz') {
        banco()->query('SELECT 1');
        responder(200, ['ok' => true]);
    }

    $pdo = banco();
    $dns = function_exists('dns_ativo') && dns_ativo();

    // Os sensores DNS não usam a senha do painel: cada ambiente tem um token, que só serve para enviar amostras.
    if ($dns && $rota === '/api/dns/metrics') {
        dns_ingerir($pdo, $metodo);
    }
    $metricas = function_exists('met_ativo') && met_ativo();
    // Quem envia métricas também não usa a senha do painel: cada métrica tem um token, que só serve para enviar valores dela.
    if ($metricas && $rota === '/api/metricas/coleta') {
        met_ingerir($pdo, $metodo);
    }

    $sessao = autenticar($pdo);

    // Requisições que alteram dados precisam do cabeçalho abaixo: um site de
    // terceiros não consegue enviá-lo, o que impede requisições forjadas.
    if ($metodo !== 'GET' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'LateralShield') {
        erro(403, 'Cabeçalho X-Requested-With ausente.');
    }

    if ($metodo === 'GET' && ($rota === '/' || $rota === '/index.html')) {
        entregar_arquivo('index.html', 'text/html; charset=utf-8');
    }
    if ($metodo === 'GET' && ($rota === '/data.js' || $rota === '/data-crise.js')) {
        entregar_arquivo(substr($rota, 1), 'application/javascript; charset=utf-8');
    }
    if ($metodo === 'GET' && $rota === '/cves.js') {
        entregar_arquivo('cves.js', 'application/javascript; charset=utf-8');
    }
    if ($metodo === 'GET' && $rota === '/dns.js' && is_file(__DIR__ . '/dns.js')) {
        entregar_arquivo('dns.js', 'application/javascript; charset=utf-8');
    }
    if ($metodo === 'GET' && $rota === '/metricas.js' && is_file(__DIR__ . '/metricas.js')) {
        entregar_arquivo('metricas.js', 'application/javascript; charset=utf-8');
    }

    if ($metodo === 'POST' && $rota === '/api/senha') {
        $corpo = corpo_json();
        $nova = is_string($corpo['nova'] ?? null) ? $corpo['nova'] : '';
        if (!is_string($corpo['atual'] ?? null) || !hash_equals($sessao['senha'], $corpo['atual'])) {
            erro(400, 'A senha atual não confere.');
        }
        if (mb_strlen($nova) < MC_SENHA_MINIMA) {
            erro(400, 'A nova senha precisa ter pelo menos ' . MC_SENHA_MINIMA . ' caracteres.');
        }
        if ($nova === $sessao['senha'] || $nova === $sessao['usuario'] || $nova === env('MC_ADMIN_SENHA_INICIAL', 'redhat')) {
            erro(400, 'Escolha uma senha diferente da atual, da inicial e do nome de usuário.');
        }
        $pdo->prepare('UPDATE mc_usuario SET hash = ?, deve_trocar = 0, atualizado_em = ? WHERE usuario = ?')
            ->execute([password_hash($nova, PASSWORD_DEFAULT), agora(), $sessao['usuario']]);
        responder(200, ['ok' => true]);
    }

    if ($sessao['deve_trocar']) {
        if ($metodo === 'GET' && $rota === '/api/estado') {
            responder(200, ['usuario' => $sessao['usuario'], 'deve_trocar' => true, 'senha_minima' => MC_SENHA_MINIMA]);
        }
        erro(403, 'Troque a senha inicial antes de continuar.', 'trocar_senha');
    }

    if ($dns && str_starts_with($rota, '/api/dns/')) {
        dns_api($pdo, $sessao, $metodo, $rota);
    }
    if ($metricas && ($rota === '/api/metricas' || str_starts_with($rota, '/api/metricas/'))) {
        met_api($pdo, $sessao, $metodo, $rota);
    }

    if ($metodo === 'GET' && $rota === '/api/estado') {
        responder(200, estado($pdo) + ['usuario' => $sessao['usuario'], 'deve_trocar' => false, 'senha_minima' => MC_SENHA_MINIMA, 'armazenamento' => armazenamento(), 'dns' => $dns, 'metricas' => $metricas, 'cves' => cve_instalada($pdo), 'cves_consulta' => cve_api() !== '']);
    }

    if ($metodo === 'PUT' && $rota === '/api/cves') {
        cve_instalar($pdo, $sessao['usuario']);
    }
    if ($metodo === 'POST' && $rota === '/api/cves/consultar') {
        cve_atualizar($pdo, $sessao['usuario'], (corpo_json()['automatica'] ?? false) === true);
    }

    if ($metodo === 'PUT' && preg_match('#^/api/item/([A-Z]+(?:-[A-Z0-9]+)+)$#', $rota, $m)) {
        $item = gravar_item($pdo, $m[1], validar_item($m[1], corpo_json()), $sessao['usuario']);
        responder(200, ['id' => $m[1], 'item' => $item]);
    }

    if ($metodo === 'DELETE' && preg_match('#^/api/item/([A-Z]+(?:-[A-Z0-9]+)+)$#', $rota, $m)) {
        // Só o item manual pode ser removido: os demais vêm do catálogo e dos documentos.
        if (tipo_de_item($m[1]) !== 'acao') {
            erro(400, 'Só os itens acrescentados manualmente ao plano de ação podem ser removidos.');
        }
        $pdo->prepare('DELETE FROM mc_item WHERE id = ?')->execute([$m[1]]);
        responder(200, ['id' => $m[1], 'removido' => true]);
    }

    if ($metodo === 'PUT' && $rota === '/api/meta') {
        gravar_meta($pdo, validar_meta(corpo_json()));
        responder(200, ['meta' => estado($pdo)['meta']]);
    }

    if ($metodo === 'POST' && $rota === '/api/importar') {
        // Restaura uma cópia: tudo é validado antes, e só então os dados atuais são substituídos.
        $corpo = corpo_json();
        if (($corpo['formato'] ?? MC_FORMATO) !== MC_FORMATO || !is_array($corpo['itens'] ?? null)) {
            erro(400, 'O arquivo não é uma exportação do Mission Control.');
        }
        $itens = [];
        $ignorados = 0;
        foreach ($corpo['itens'] as $id => $entrada) {
            $id = (string) $id;
            // Cópia feita antes de um controle mudar de identificador: o registro vai para o novo,
            // a não ser que a própria cópia já traga o novo.
            if (isset(MC_IDS_ANTIGOS[$id])) {
                if (array_key_exists(MC_IDS_ANTIGOS[$id], $corpo['itens'])) {
                    $ignorados++;
                    continue;
                }
                $id = MC_IDS_ANTIGOS[$id];
            }
            if (tipo_de_item($id) === null || !is_array($entrada)) {
                $ignorados++;
                continue;
            }
            $itens[$id] = validar_item($id, $entrada) + carimbo($entrada, $sessao['usuario']);
        }
        $meta = validar_meta(is_array($corpo['meta'] ?? null) ? $corpo['meta'] : []);
        $pdo->beginTransaction();
        $pdo->exec('DELETE FROM mc_item');
        $pdo->exec('DELETE FROM mc_meta');
        foreach ($itens as $id => $item) {
            gravar_item($pdo, (string) $id, $item, $sessao['usuario']);
        }
        gravar_meta($pdo, $meta);
        $pdo->commit();
        responder(200, ['importados' => count($itens), 'ignorados' => $ignorados]);
    }

    if ($metodo === 'GET' && $rota === '/api/exportar.json') {
        $saida = ['formato' => MC_FORMATO, 'versao' => 1, 'exportado_em' => agora()] + estado($pdo);
        entregar_download(
            (string) json_encode($saida, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT),
            'application/json; charset=utf-8',
            'lateralshield-avaliacao-' . gmdate('Y-m-d') . '.json'
        );
    }

    if ($metodo === 'GET' && ($rota === '/api/relatorio.pdf' || $rota === '/api/relatorio.xlsx')) {
        $relatorio = montar_relatorio(cve_dados($pdo), json_decode((string) json_encode(estado($pdo)), true));
        if ($rota === '/api/relatorio.pdf') {
            entregar_download(relatorio_pdf($relatorio), 'application/pdf', 'lateralshield-relatorio-' . gmdate('Y-m-d') . '.pdf');
        }
        entregar_download(
            relatorio_xlsx($relatorio),
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'lateralshield-relatorio-' . gmdate('Y-m-d') . '.xlsx'
        );
    }

    erro(404, 'Caminho não encontrado.');
} catch (PDOException $e) {
    error_log('Mission Control: erro de banco: ' . $e->getMessage());
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    erro(503, 'Banco de dados indisponível.', 'banco');
}
