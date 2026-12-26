<?php
// Métricas de sucesso do Mission Control: recebe valores de métricas definidas
// pela própria equipe, guarda no mesmo banco das respostas e responde às
// consultas do painel.
//
// Componente opcional: sem este arquivo, ou com MC_METRICAS=off, o restante do
// Mission Control funciona como antes. É incluído pelo index.php, de onde vêm
// env(), responder(), erro(), texto(), agora() e corpo_json().
//
// Cada métrica tem um token próprio, que só serve para enviar valores daquela
// métrica: não lê dados nem executa operações administrativas. O que chega é
//
//     {"id_metrica": "pods-xyz", "valor": 12}
//
// com "data_hora" opcional (UTC, AAAA-MM-DDTHH:MM:SSZ). Sem ela, vale o
// instante em que o servidor recebeu o valor.
declare(strict_types=1);

const MET_RE_ID = '/^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/';
// Identificadores que são caminhos da API e não podem ser nomes de métrica.
const MET_RESERVADOS = ['coleta', 'marcos'];
const MET_MELHOR = ['', 'menor', 'maior'];
// Maior valor aceito, em módulo: acima disso um DOUBLE já não guarda inteiros exatos.
const MET_VALOR_MAXIMO = 9.0e15;
// Períodos do painel, em segundos. "tudo" vai do primeiro valor recebido até agora.
const MET_JANELAS = ['24h' => 86400, '7d' => 604800, '30d' => 2592000, '90d' => 7776000, '1a' => 31536000];
// Agrupamentos: [caracteres do instante que formam o balde, complemento até AAAA-MM-DD HH:MM:SS, segundos aproximados].
const MET_RESOLUCOES = [
    'minuto' => [16, ':00', 60], 'hora' => [13, ':00:00', 3600],
    'dia' => [10, ' 00:00:00', 86400], 'mes' => [7, '-01 00:00:00', 2592000],
];
// Pontos por gráfico: acima disso a série é agrupada, para a página não desenhar o que a tela não mostra.
const MET_MAX_PONTOS = 1500;

function met_ativo(): bool
{
    return strtolower(env('MC_METRICAS', 'on')) !== 'off';
}

function met_mysql(PDO $pdo): bool
{
    return $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
}

function met_retencao(): int
{
    return max(1, min(3650, (int) env('MC_METRICAS_RETENCAO_DIAS', '730')));
}

function met_por_minuto(): int
{
    return max(1, (int) env('MC_METRICAS_POR_MINUTO', '60'));
}

// ---------------------------------------------------------------- migrações

/** Migrações numeradas. Para evoluir o esquema, acrescente uma entrada: as anteriores nunca mudam. */
function met_migracoes(PDO $pdo): array
{
    $mysql = met_mysql($pdo);
    $fim = $mysql ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';
    $auto = $mysql ? 'INTEGER NOT NULL AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    return [
        1 => [
            'CREATE TABLE IF NOT EXISTS mc_met_metrica (id VARCHAR(64) NOT NULL PRIMARY KEY, nome VARCHAR(200) NOT NULL, descricao VARCHAR(500) NOT NULL, unidade VARCHAR(20) NOT NULL, melhor VARCHAR(10) NOT NULL, token_hash VARCHAR(64) NOT NULL, criado_em VARCHAR(19) NOT NULL, criado_por VARCHAR(64) NOT NULL)' . $fim,
            'CREATE INDEX mc_met_metrica_token ON mc_met_metrica (token_hash)',
            // Um valor por métrica e por instante: reenviar o mesmo instante corrige o valor, e não conta duas vezes.
            'CREATE TABLE IF NOT EXISTS mc_met_ponto (metrica VARCHAR(64) NOT NULL, ts VARCHAR(19) NOT NULL, valor DOUBLE NOT NULL, recebido_em VARCHAR(19) NOT NULL, PRIMARY KEY (metrica, ts))' . $fim,
            'CREATE INDEX mc_met_ponto_recebido ON mc_met_ponto (metrica, recebido_em)',
            // "metrica" vazia: o marcador vale para todas as métricas.
            "CREATE TABLE IF NOT EXISTS mc_met_marco (id $auto, metrica VARCHAR(64) NOT NULL, ts VARCHAR(19) NOT NULL, titulo VARCHAR(200) NOT NULL, controle VARCHAR(40) NOT NULL, criado_em VARCHAR(19) NOT NULL, criado_por VARCHAR(64) NOT NULL)" . $fim,
        ],
    ];
}

/** Aplica as migrações que faltam. A versão aplicada fica em mc_met_config. */
function met_migrar(PDO $pdo): void
{
    static $feito = false;
    if ($feito) {
        return;
    }
    $versao = 0;
    try {
        $versao = (int) $pdo->query("SELECT valor FROM mc_met_config WHERE chave = 'esquema'")->fetchColumn();
    } catch (PDOException $e) {
        $pdo->exec('CREATE TABLE IF NOT EXISTS mc_met_config (chave VARCHAR(40) NOT NULL PRIMARY KEY, valor TEXT NOT NULL)' . (met_mysql($pdo) ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : ''));
    }
    foreach (met_migracoes($pdo) as $numero => $comandos) {
        if ($numero <= $versao) {
            continue;
        }
        foreach ($comandos as $sql) {
            try {
                $pdo->exec($sql);
            } catch (PDOException $e) {
                // Duas requisições podem migrar ao mesmo tempo: um índice ou uma coluna que já existe não é erro.
                if (!str_starts_with($sql, 'CREATE INDEX') && stripos($e->getMessage(), 'duplicate column') === false) {
                    throw $e;
                }
            }
        }
        $pdo->prepare('REPLACE INTO mc_met_config (chave, valor) VALUES (?, ?)')->execute(['esquema', (string) $numero]);
    }
    $feito = true;
}

// ---------------------------------------------------------------- apoio

/** Números decimais saem no JSON e no CSV como foram enviados (92.8), e não com os dígitos do binário (92.799999999999997). */
function met_precisao(): void
{
    ini_set('serialize_precision', '-1');
}

function met_linhas(PDO $pdo, string $sql, array $valores = []): array
{
    $consulta = $pdo->prepare($sql);
    $consulta->execute($valores);
    return $consulta->fetchAll();
}

function met_data(int $epoca): string
{
    return gmdate('Y-m-d H:i:s', $epoca);
}

/** Lê "AAAA-MM-DD HH:MM:SS" (UTC) e devolve a época, ou null. */
function met_epoca(mixed $texto): ?int
{
    if (!is_string($texto)) {
        return null;
    }
    $data = DateTime::createFromFormat('!Y-m-d H:i:s', $texto, new DateTimeZone('UTC'));
    return $data && $data->format('Y-m-d H:i:s') === $texto ? $data->getTimestamp() : null;
}

function met_metrica(PDO $pdo, string $id): ?array
{
    $linhas = met_linhas($pdo, 'SELECT id, nome, descricao, unidade, melhor, criado_em, criado_por FROM mc_met_metrica WHERE id = ?', [$id]);
    return $linhas[0] ?? null;
}

function met_novo_token(): string
{
    return 'lsmet_' . bin2hex(random_bytes(24));
}

/** Identificador a partir do nome: minúsculas, sem acentos, com hífens. */
function met_id_do_nome(string $nome): string
{
    $sem_acento = strtr(mb_strtolower($nome), [
        'á' => 'a', 'à' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
        'í' => 'i', 'ì' => 'i', 'î' => 'i', 'ï' => 'i', 'ó' => 'o', 'ò' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o',
        'ú' => 'u', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ç' => 'c', 'ñ' => 'n',
    ]);
    $id = trim(substr(trim((string) preg_replace('/[^a-z0-9]+/', '-', $sem_acento), '-'), 0, 48), '-');
    return $id !== '' && !in_array($id, MET_RESERVADOS, true) ? $id : 'metrica-' . bin2hex(random_bytes(3));
}

/** Campos descritivos de uma métrica, validados. O nome é uma linha só e nunca vazio. */
function met_campos(array $entrada, ?array $atual = null): array
{
    $campos = $atual ?? ['nome' => '', 'descricao' => '', 'unidade' => '', 'melhor' => ''];
    if (array_key_exists('nome', $entrada)) {
        $campos['nome'] = texto(preg_replace('/\s+/u', ' ', texto($entrada['nome'], 1000)), 200);
    }
    if (array_key_exists('descricao', $entrada)) {
        $campos['descricao'] = texto($entrada['descricao'], 500);
    }
    if (array_key_exists('unidade', $entrada)) {
        $campos['unidade'] = texto(preg_replace('/\s+/u', ' ', texto($entrada['unidade'], 100)), 20);
    }
    if (array_key_exists('melhor', $entrada)) {
        if (!in_array($entrada['melhor'], MET_MELHOR, true)) {
            erro(400, 'O campo "melhor" aceita "menor", "maior" ou vazio.');
        }
        $campos['melhor'] = $entrada['melhor'];
    }
    if ($campos['nome'] === '') {
        erro(400, 'Informe o nome da métrica.');
    }
    return ['nome' => $campos['nome'], 'descricao' => $campos['descricao'], 'unidade' => $campos['unidade'], 'melhor' => $campos['melhor']];
}

// ---------------------------------------------------------------- ingestão

function met_recusar(string $mensagem): never
{
    erro(422, 'Valor recusado: ' . $mensagem, 'invalido');
}

/** Identifica a métrica pelo token. Só o hash do token fica no banco. */
function met_autenticar_coletor(PDO $pdo): string
{
    $cabecalho = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if (preg_match('/^Bearer\s+([A-Za-z0-9._~+\/=-]{20,200})$/', $cabecalho, $m)) {
        $consulta = $pdo->prepare('SELECT id FROM mc_met_metrica WHERE token_hash = ?');
        $consulta->execute([hash('sha256', $m[1])]);
        $metrica = $consulta->fetchColumn();
        if (is_string($metrica)) {
            return $metrica;
        }
    }
    usleep(400000); // atrasa tentativas de adivinhação
    responder(401, ['erro' => 'nao_autenticado', 'mensagem' => 'Token de métrica ausente ou inválido.'], ['WWW-Authenticate: Bearer realm="LateralShield Metricas"']);
}

/** Instante informado pelo coletor, em UTC, ou o do recebimento. */
function met_instante(array $corpo): int
{
    if (!array_key_exists('data_hora', $corpo) || $corpo['data_hora'] === null) {
        return time();
    }
    $texto = $corpo['data_hora'];
    $data = is_string($texto) && preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/', $texto)
        ? DateTime::createFromFormat('!Y-m-d\TH:i:sP', $texto)
        : false;
    $avisos = DateTime::getLastErrors();
    if (!$data || ($avisos && ($avisos['warning_count'] || $avisos['error_count']))) {
        met_recusar('data_hora precisa estar no formato AAAA-MM-DDTHH:MM:SSZ (UTC) ou com o deslocamento, como -03:00.');
    }
    $epoca = $data->getTimestamp();
    if ($epoca > time() + 600 || $epoca < time() - 86400 * met_retencao()) {
        met_recusar('data_hora no futuro ou anterior à retenção de ' . met_retencao() . ' dias. Confira o relógio de quem envia.');
    }
    return $epoca;
}

function met_ingerir(PDO $pdo, string $metodo): never
{
    met_precisao();
    if ($metodo !== 'POST') {
        erro(405, 'Use POST para enviar valores.');
    }
    if (!met_mysql($pdo)) {
        $pdo->setAttribute(PDO::ATTR_TIMEOUT, 5); // coletores gravam ao mesmo tempo: espera a vez em vez de falhar
    }
    met_migrar($pdo);
    $metrica = met_autenticar_coletor($pdo);

    $maximo = (int) env('MC_METRICAS_MAX_CARGA', '4096');
    $bruto = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $maximo ? '' : (string) file_get_contents('php://input', false, null, 0, $maximo + 1);
    if ($bruto === '' || strlen($bruto) > $maximo) {
        erro(413, "O corpo precisa ter entre 1 e $maximo bytes.", 'tamanho');
    }
    $corpo = json_decode($bruto, true, 4);
    if (!is_array($corpo) || array_is_list($corpo)) {
        erro(400, 'O corpo da requisição precisa ser um objeto JSON: {"id_metrica": "...", "valor": 0}.');
    }
    $informada = $corpo['id_metrica'] ?? null;
    if (!is_string($informada) || $informada === '') {
        met_recusar('falta o campo id_metrica.');
    }
    if ($informada !== $metrica) {
        erro(403, 'O token não pertence à métrica informada em id_metrica.', 'metrica');
    }
    $valor = $corpo['valor'] ?? null;
    if ((!is_int($valor) && !is_float($valor)) || !is_finite((float) $valor) || abs($valor) > MET_VALOR_MAXIMO) {
        met_recusar('valor precisa ser um número (sem aspas), como 12 ou 3.5.');
    }
    $ts = met_data(met_instante($corpo));

    $por_minuto = met_por_minuto();
    $recentes = $pdo->prepare('SELECT COUNT(*) FROM mc_met_ponto WHERE metrica = ? AND recebido_em >= ?');
    $recentes->execute([$metrica, met_data(time() - 60)]);
    if ((int) $recentes->fetchColumn() >= $por_minuto) {
        responder(429, ['erro' => 'limite', 'mensagem' => "Mais de $por_minuto valores por minuto para a mesma métrica."], ['Retry-After: 60']);
    }

    $pdo->prepare('REPLACE INTO mc_met_ponto (metrica, ts, valor, recebido_em) VALUES (?, ?, ?, ?)')
        ->execute([$metrica, $ts, (float) $valor, agora()]);
    // A limpeza do que passou da retenção não precisa rodar a cada valor.
    if (random_int(1, 200) === 1) {
        $pdo->prepare('DELETE FROM mc_met_ponto WHERE ts < ?')->execute([met_data(time() - 86400 * met_retencao())]);
    }
    responder(200, ['ok' => true, 'id_metrica' => $metrica, 'data_hora' => str_replace(' ', 'T', $ts) . 'Z', 'valor' => $valor]);
}

// ---------------------------------------------------------------- consultas

/** Período pedido pela página: [início, fim, nome da janela], em época. */
function met_periodo(PDO $pdo, ?string $metrica): array
{
    $de = met_epoca($_GET['de'] ?? null);
    $ate = met_epoca($_GET['ate'] ?? null);
    if ($de !== null || $ate !== null) {
        $ate ??= time();
        if ($de === null || $de >= $ate) {
            erro(400, 'Período inválido: informe "de" e "ate" em UTC, no formato AAAA-MM-DD HH:MM:SS, com "de" anterior a "ate".');
        }
        return [$de, $ate, 'periodo'];
    }
    $janela = is_string($_GET['janela'] ?? null) ? $_GET['janela'] : '30d';
    if ($janela === 'tudo') {
        $primeiro = $metrica === null
            ? $pdo->query('SELECT MIN(ts) FROM mc_met_ponto')->fetchColumn()
            : met_linhas($pdo, 'SELECT MIN(ts) m FROM mc_met_ponto WHERE metrica = ?', [$metrica])[0]['m'];
        $inicio = met_epoca($primeiro) ?? time() - 86400;
        // O gráfico precisa de alguma largura, mesmo com um valor só.
        return [min($inicio, time() - 3600), time(), 'tudo'];
    }
    if (!isset(MET_JANELAS[$janela])) {
        $janela = '30d';
    }
    return [time() - MET_JANELAS[$janela], time(), $janela];
}

/** Contagem, média, mínimo, máximo e os valores das pontas de uma métrica em um período. */
function met_resumo(PDO $pdo, string $id, int $de, int $ate): array
{
    $faixa = [$id, met_data($de), met_data($ate)];
    $r = met_linhas($pdo, 'SELECT COUNT(*) n, AVG(valor) media, MIN(valor) minimo, MAX(valor) maximo FROM mc_met_ponto WHERE metrica = ? AND ts >= ? AND ts <= ?', $faixa)[0];
    $n = (int) $r['n'];
    $resumo = ['n' => $n, 'media' => null, 'minimo' => null, 'maximo' => null, 'primeiro' => null, 'ultimo' => null];
    if ($n > 0) {
        $primeiro = met_linhas($pdo, 'SELECT ts, valor FROM mc_met_ponto WHERE metrica = ? AND ts >= ? AND ts <= ? ORDER BY ts LIMIT 1', $faixa)[0];
        $ultimo = met_linhas($pdo, 'SELECT ts, valor FROM mc_met_ponto WHERE metrica = ? AND ts >= ? AND ts <= ? ORDER BY ts DESC LIMIT 1', $faixa)[0];
        $resumo = [
            'n' => $n, 'media' => (float) $r['media'], 'minimo' => (float) $r['minimo'], 'maximo' => (float) $r['maximo'],
            'primeiro' => ['ts' => $primeiro['ts'], 'valor' => (float) $primeiro['valor']],
            'ultimo' => ['ts' => $ultimo['ts'], 'valor' => (float) $ultimo['valor']],
        ];
    }
    return $resumo;
}

/**
 * Série de uma métrica. Com "auto", os valores vêm como chegaram enquanto couberem no gráfico;
 * acima disso são agrupados no menor balde que caiba. Cada ponto: [instante, média, mínimo, máximo, valores].
 */
function met_serie(PDO $pdo, string $id, int $de, int $ate, string $agrupar, int $maximo = MET_MAX_PONTOS): array
{
    $faixa = [$id, met_data($de), met_data($ate)];
    $resolucao = $agrupar;
    if (!isset(MET_RESOLUCOES[$resolucao])) {
        $n = (int) met_linhas($pdo, 'SELECT COUNT(*) n FROM mc_met_ponto WHERE metrica = ? AND ts >= ? AND ts <= ?', $faixa)[0]['n'];
        // "bruto" pedido para um período com valores demais: agrupa, e a página avisa.
        $resolucao = $n <= ($agrupar === 'bruto' ? 2 * $maximo : $maximo) ? 'bruto' : 'minuto';
    }
    if ($resolucao !== 'bruto') {
        $nomes = array_keys(MET_RESOLUCOES);
        for ($i = array_search($resolucao, $nomes, true); $i < count($nomes) - 1 && ($ate - $de) / MET_RESOLUCOES[$nomes[$i]][2] > 2 * $maximo; $i++);
        if ($agrupar === 'auto' || $agrupar === 'bruto') {
            for (; $i < count($nomes) - 1 && ($ate - $de) / MET_RESOLUCOES[$nomes[$i]][2] > $maximo; $i++);
        }
        $resolucao = $nomes[$i];
    }
    $pontos = [];
    if ($resolucao === 'bruto') {
        foreach (met_linhas($pdo, 'SELECT ts, valor FROM mc_met_ponto WHERE metrica = ? AND ts >= ? AND ts <= ? ORDER BY ts', $faixa) as $l) {
            $v = (float) $l['valor'];
            $pontos[] = [$l['ts'], $v, $v, $v, 1];
        }
    } else {
        [$caracteres, $complemento] = MET_RESOLUCOES[$resolucao];
        $sql = "SELECT SUBSTR(ts, 1, $caracteres) balde, AVG(valor) media, MIN(valor) minimo, MAX(valor) maximo, COUNT(*) n FROM mc_met_ponto WHERE metrica = ? AND ts >= ? AND ts <= ? GROUP BY SUBSTR(ts, 1, $caracteres) ORDER BY balde";
        foreach (met_linhas($pdo, $sql, $faixa) as $l) {
            $pontos[] = [$l['balde'] . $complemento, (float) $l['media'], (float) $l['minimo'], (float) $l['maximo'], (int) $l['n']];
        }
    }
    return ['resolucao' => $resolucao, 'pontos' => $pontos];
}

function met_marcos(PDO $pdo): array
{
    return met_linhas($pdo, 'SELECT id, metrica, ts, titulo, controle FROM mc_met_marco ORDER BY ts');
}

/** Resumo do período e do período anterior, de mesma duração: é a comparação que a página mostra. */
function met_comparacao(PDO $pdo, string $id, int $de, int $ate, string $janela): array
{
    $atual = met_resumo($pdo, $id, $de, $ate);
    // Em "tudo" não há período anterior: ele começa no primeiro valor recebido.
    $anterior = $janela === 'tudo' ? null : met_resumo($pdo, $id, $de - ($ate - $de), $de - 1);
    return ['resumo' => $atual, 'anterior' => $anterior === null ? null : ['n' => $anterior['n'], 'media' => $anterior['media']]];
}

function met_lista(PDO $pdo): array
{
    [$de, $ate, $janela] = met_periodo($pdo, null);
    $metricas = [];
    foreach (met_linhas($pdo, 'SELECT id, nome, descricao, unidade, melhor, criado_em, criado_por FROM mc_met_metrica ORDER BY nome, id') as $m) {
        $ultimo = met_linhas($pdo, 'SELECT ts, valor FROM mc_met_ponto WHERE metrica = ? ORDER BY ts DESC LIMIT 1', [$m['id']])[0] ?? null;
        $m['ultimo'] = $ultimo === null ? null : ['ts' => $ultimo['ts'], 'valor' => (float) $ultimo['valor']];
        $m += met_comparacao($pdo, $m['id'], $de, $ate, $janela);
        // Miniatura: poucos pontos bastam.
        $m['serie'] = met_serie($pdo, $m['id'], $de, $ate, 'auto', 120);
        $metricas[] = $m;
    }
    return [
        'metricas' => $metricas, 'marcos' => met_marcos($pdo),
        'periodo' => ['de' => met_data($de), 'ate' => met_data($ate), 'janela' => $janela],
        'retencao_dias' => met_retencao(), 'por_minuto' => met_por_minuto(),
    ];
}

function met_detalhe(PDO $pdo, array $metrica): array
{
    [$de, $ate, $janela] = met_periodo($pdo, $metrica['id']);
    $agrupar = is_string($_GET['agrupar'] ?? null) && ($_GET['agrupar'] === 'bruto' || isset(MET_RESOLUCOES[$_GET['agrupar']])) ? $_GET['agrupar'] : 'auto';
    $recentes = [];
    foreach (met_linhas($pdo, 'SELECT ts, valor, recebido_em FROM mc_met_ponto WHERE metrica = ? ORDER BY ts DESC LIMIT 20', [$metrica['id']]) as $l) {
        $recentes[] = ['ts' => $l['ts'], 'valor' => (float) $l['valor'], 'recebido_em' => $l['recebido_em']];
    }
    return [
        'metrica' => $metrica, 'periodo' => ['de' => met_data($de), 'ate' => met_data($ate), 'janela' => $janela],
        'agrupar' => $agrupar, 'serie' => met_serie($pdo, $metrica['id'], $de, $ate, $agrupar),
        'recentes' => $recentes,
        'marcos' => array_values(array_filter(met_marcos($pdo), static fn (array $m): bool => $m['metrica'] === '' || $m['metrica'] === $metrica['id'])),
    ] + met_comparacao($pdo, $metrica['id'], $de, $ate, $janela);
}

/** Todos os valores de uma métrica, ou os de um período, em CSV. Escrito aos poucos: podem ser muitos. */
function met_csv(PDO $pdo, array $metrica): never
{
    $de = met_epoca($_GET['de'] ?? null);
    $ate = met_epoca($_GET['ate'] ?? null);
    $sql = 'SELECT ts, valor FROM mc_met_ponto WHERE metrica = ?';
    $valores = [$metrica['id']];
    if ($de !== null) {
        $sql .= ' AND ts >= ?';
        $valores[] = met_data($de);
    }
    if ($ate !== null) {
        $sql .= ' AND ts <= ?';
        $valores[] = met_data($ate);
    }
    $consulta = $pdo->prepare($sql . ' ORDER BY ts');
    $consulta->execute($valores);
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="metrica-' . $metrica['id'] . '-' . gmdate('Y-m-d') . '.csv"');
    header('Cache-Control: no-store');
    echo "id_metrica,data_hora,valor\n";
    while ($l = $consulta->fetch()) {
        echo $metrica['id'], ',', str_replace(' ', 'T', $l['ts']), 'Z,', json_encode((float) $l['valor']), "\n";
    }
    exit;
}

// ---------------------------------------------------------------- administração

function met_api(PDO $pdo, array $sessao, string $metodo, string $rota): never
{
    met_precisao();
    met_migrar($pdo);
    $caminho = trim(substr($rota, strlen('/api/metricas')), '/');

    if ($metodo === 'GET' && $caminho === '') {
        responder(200, met_lista($pdo));
    }
    if ($metodo === 'POST' && $caminho === '') {
        $corpo = corpo_json();
        $campos = met_campos($corpo);
        $informado = is_string($corpo['id'] ?? null) ? trim($corpo['id']) : '';
        if ($informado !== '') {
            if (!preg_match(MET_RE_ID, $informado) || in_array($informado, MET_RESERVADOS, true)) {
                erro(400, 'O identificador aceita até 64 letras minúsculas, números, ponto, hífen e sublinhado, e começa e termina com letra ou número.');
            }
            if (met_metrica($pdo, $informado) !== null) {
                erro(409, 'Já existe uma métrica com este identificador.');
            }
            $id = $informado;
        } else {
            // Sem identificador, ele sai do nome; se já existe, ganha um número.
            $base = met_id_do_nome($campos['nome']);
            $id = $base;
            for ($n = 2; met_metrica($pdo, $id) !== null; $n++) {
                $id = $base . '-' . $n;
            }
        }
        $token = met_novo_token();
        $pdo->prepare('INSERT INTO mc_met_metrica (id, nome, descricao, unidade, melhor, token_hash, criado_em, criado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$id, $campos['nome'], $campos['descricao'], $campos['unidade'], $campos['melhor'], hash('sha256', $token), agora(), $sessao['usuario']]);
        // O token aparece só nesta resposta: no banco fica apenas o hash.
        responder(201, ['id' => $id, 'token' => $token, 'metrica' => met_metrica($pdo, $id)]);
    }
    if ($metodo === 'POST' && $caminho === 'marcos') {
        $corpo = corpo_json();
        $quando = met_epoca($corpo['ts'] ?? null);
        $titulo = texto($corpo['titulo'] ?? '', 200);
        $controle = is_string($corpo['controle'] ?? null) && preg_match('/^LS-[A-Z]+-\d{3}$/', $corpo['controle']) ? $corpo['controle'] : '';
        $metrica = is_string($corpo['metrica'] ?? null) ? $corpo['metrica'] : '';
        if ($quando === null || ($titulo === '' && $controle === '')) {
            erro(400, 'Informe a data e a hora (UTC) e um título ou um controle.');
        }
        if ($metrica !== '' && met_metrica($pdo, $metrica) === null) {
            erro(404, 'Métrica não encontrada.');
        }
        $pdo->prepare('INSERT INTO mc_met_marco (metrica, ts, titulo, controle, criado_em, criado_por) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$metrica, met_data($quando), $titulo !== '' ? $titulo : $controle . ' aplicado', $controle, agora(), $sessao['usuario']]);
        responder(201, ['id' => (int) $pdo->lastInsertId()]);
    }
    if ($metodo === 'DELETE' && preg_match('#^marcos/(\d{1,9})$#', $caminho, $m)) {
        $pdo->prepare('DELETE FROM mc_met_marco WHERE id = ?')->execute([(int) $m[1]]);
        responder(200, ['ok' => true]);
    }
    if (preg_match('#^([a-z0-9][a-z0-9._-]{0,63})(?:/(serie|token|pontos|exportar\.csv))?$#', $caminho, $m)) {
        $metrica = met_metrica($pdo, $m[1]);
        if ($metrica === null) {
            erro(404, 'Métrica não encontrada.');
        }
        $parte = $m[2] ?? '';
        if ($metodo === 'GET' && $parte === 'serie') {
            responder(200, met_detalhe($pdo, $metrica));
        }
        if ($metodo === 'GET' && $parte === 'exportar.csv') {
            met_csv($pdo, $metrica);
        }
        if ($metodo === 'PUT' && $parte === '') {
            $campos = met_campos(corpo_json(), $metrica);
            $pdo->prepare('UPDATE mc_met_metrica SET nome = ?, descricao = ?, unidade = ?, melhor = ? WHERE id = ?')
                ->execute([$campos['nome'], $campos['descricao'], $campos['unidade'], $campos['melhor'], $metrica['id']]);
            responder(200, ['metrica' => met_metrica($pdo, $metrica['id'])]);
        }
        if ($metodo === 'POST' && $parte === 'token') {
            $token = met_novo_token();
            $pdo->prepare('UPDATE mc_met_metrica SET token_hash = ? WHERE id = ?')->execute([hash('sha256', $token), $metrica['id']]);
            responder(200, ['id' => $metrica['id'], 'token' => $token]);
        }
        if ($metodo === 'DELETE' && $parte === 'pontos') {
            // Remove um valor enviado por engano. O instante vem como a página o recebeu.
            $ts = met_epoca($_GET['ts'] ?? null);
            if ($ts === null) {
                erro(400, 'Informe o instante do valor em "ts", em UTC, no formato AAAA-MM-DD HH:MM:SS.');
            }
            $apagar = $pdo->prepare('DELETE FROM mc_met_ponto WHERE metrica = ? AND ts = ?');
            $apagar->execute([$metrica['id'], met_data($ts)]);
            responder(200, ['ok' => true, 'removidos' => $apagar->rowCount()]);
        }
        if ($metodo === 'DELETE' && $parte === '') {
            $pdo->beginTransaction();
            $pdo->prepare('DELETE FROM mc_met_ponto WHERE metrica = ?')->execute([$metrica['id']]);
            $pdo->prepare('DELETE FROM mc_met_marco WHERE metrica = ?')->execute([$metrica['id']]);
            $pdo->prepare('DELETE FROM mc_met_metrica WHERE id = ?')->execute([$metrica['id']]);
            $pdo->commit();
            responder(200, ['ok' => true]);
        }
    }
    erro(404, 'Caminho não encontrado.');
}
