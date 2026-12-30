<?php
// Mission Control do LateralShield: atualização da lista de CVEs críticas.
//
// A lista do dia em que o manifesto foi gerado vem em data-crise.js. Este arquivo a
// renova consultando direto a API pública Red Hat Security Data, com o mesmo critério
// de scripts/cves_criticas.py, ou recebe a lista em arquivo, para ambientes isolados.
// Nos dois casos cada campo é validado antes de ir para o banco, e vale a mais recente.
//
// A consulta não leva credencial nem dado da avaliação. É a única conexão do servidor
// com a internet: o endereço vem de MC_CVES_API, e nunca da requisição.
declare(strict_types=1);

const CVE_FORMATO = 'lateralshield-cves';
const CVE_TAMANHO_MAXIMO = 1_000_000;
const CVE_QUANTIDADE_MAXIMA = 1000;
// As mesmas situações de SITUACOES, em scripts/cves_criticas.py. Um teste confere.
const CVE_SITUACOES = [
    'Correção publicada',
    'Afetado, sem correção publicada',
    'Em investigação',
    'Correção adiada',
    'Sem correção prevista',
    'Fora do escopo de suporte',
];

function cve_recusar(string $motivo): never
{
    erro(400, "Lista de CVEs recusada: $motivo. Nada foi alterado.");
}

function cve_data(mixed $valor, string $campo): string
{
    $data = is_string($valor) ? DateTime::createFromFormat('!Y-m-d', $valor) : false;
    if (!$data || $data->format('Y-m-d') !== $valor) {
        cve_recusar("data inválida em $campo");
    }
    return $valor;
}

function cve_texto(mixed $valor, int $maximo, string $campo): string
{
    $texto = is_string($valor) ? texto(preg_replace('/\s+/u', ' ', $valor), $maximo) : '';
    if ($texto === '') {
        cve_recusar("texto ausente em $campo");
    }
    return $texto;
}

/** Devolve uma lista não vazia de valores, todos aceitos por $aceita. */
function cve_valores(mixed $valores, callable $aceita, string $campo): array
{
    if (!is_array($valores) || !array_is_list($valores) || count($valores) > 200) {
        cve_recusar("formato inesperado em $campo");
    }
    foreach ($valores as $valor) {
        if (!is_string($valor) || !$aceita($valor)) {
            cve_recusar("valor inesperado em $campo");
        }
    }
    return $valores;
}

/** Valida a lista recebida e a remonta só com os campos conhecidos. */
function cve_validar(array $entrada): array
{
    if (($entrada['formato'] ?? null) !== CVE_FORMATO || ($entrada['versao'] ?? null) !== 1) {
        cve_recusar('o arquivo não é uma lista de CVEs do LateralShield que esta versão reconheça');
    }
    $gerada = cve_data($entrada['gerada'] ?? null, 'gerada');
    // Uma data no futuro impediria a instalação das listas seguintes. A folga de um dia cobre relógios diferentes.
    if ($gerada > gmdate('Y-m-d', time() + 86400)) {
        cve_recusar('a data da lista está no futuro');
    }
    $janela = $entrada['janela_dias'] ?? null;
    $minima = $entrada['nota_minima'] ?? null;
    if (!is_int($janela) || $janela < 1 || $janela > 3650 || !(is_int($minima) || is_float($minima)) || $minima < 0 || $minima > 10) {
        cve_recusar('critério fora do formato');
    }
    $cves = $entrada['cves'] ?? null;
    if (!is_array($cves) || !array_is_list($cves) || count($cves) > CVE_QUANTIDADE_MAXIMA) {
        cve_recusar('conteúdo fora do formato');
    }
    $produtos = array_keys(dados()['mitigacao']['verificar']);
    $e_tecnologia = fn (string $t): bool => in_array($t, $produtos, true);
    $lista = [];
    foreach ($cves as $cve) {
        $id = is_array($cve) ? ($cve['id'] ?? null) : null;
        if (!is_string($id) || !preg_match('/\ACVE-\d{4}-\d{4,7}\z/', $id) || isset($lista[$id])) {
            cve_recusar('identificador inválido ou repetido');
        }
        $nota = $cve['nota'] ?? null;
        if (!(is_int($nota) || is_float($nota)) || $nota < 0 || $nota > 10) {
            cve_recusar("nota inválida em $id");
        }
        $grupos = [];
        if (!is_array($cve['grupos'] ?? null) || !$cve['grupos'] || count($cve['grupos']) > 50) {
            cve_recusar("produtos ausentes em $id");
        }
        foreach ($cve['grupos'] as $grupo) {
            if (!is_array($grupo) || !in_array($grupo['tecnologia'] ?? null, $produtos, true) || !in_array($grupo['situacao'] ?? null, CVE_SITUACOES, true)) {
                cve_recusar("produto inesperado em $id");
            }
            $grupos[] = [
                'tecnologia' => $grupo['tecnologia'],
                'situacao' => $grupo['situacao'],
                'produtos' => array_map(fn (string $p): string => cve_texto($p, 120, "produtos de $id"), cve_valores($grupo['produtos'] ?? null, fn (string $p): bool => $p !== '', "produtos de $id")),
                'advisories' => cve_valores($grupo['advisories'] ?? null, fn (string $a): bool => preg_match('/\ARH[SBE]A-\d{4}:\d{1,7}\z/', $a) === 1, "advisories de $id"),
            ];
        }
        $lista[$id] = [
            'id' => $id,
            'nota' => $nota,
            'publicada' => cve_data($cve['publicada'] ?? null, $id),
            'descricao' => cve_texto($cve['descricao'] ?? null, 300, $id),
            'tecnologias' => cve_valores($cve['tecnologias'] ?? null, $e_tecnologia, "tecnologias de $id"),
            'grupos' => $grupos,
        ];
    }
    return ['gerada' => $gerada, 'janela_dias' => $janela, 'nota_minima' => $minima, 'cves' => array_values($lista)];
}

function cve_tabela(PDO $pdo): void
{
    try {
        $pdo->query('SELECT 1 FROM mc_cves LIMIT 1');
    } catch (PDOException $e) {
        // MEDIUMTEXT: no MySQL, TEXT para em 64 KB e a lista pode passar disso.
        $pdo->exec('CREATE TABLE IF NOT EXISTS mc_cves (id INTEGER NOT NULL PRIMARY KEY, gerada VARCHAR(10) NOT NULL, conteudo MEDIUMTEXT NOT NULL, atualizado_em VARCHAR(19) NOT NULL, atualizado_por VARCHAR(64) NOT NULL)'
            . (env('MC_DB_HOST') !== '' ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : ''));
    }
}

/** A lista instalada pela página, ou null quando a que veio com a instalação é mais nova. */
function cve_instalada(PDO $pdo): ?array
{
    cve_tabela($pdo);
    $linha = $pdo->query('SELECT gerada, conteudo, atualizado_em, atualizado_por FROM mc_cves WHERE id = 1')->fetch();
    if (!$linha || $linha['gerada'] < dados()['mitigacao']['gerada']) {
        return null;
    }
    $lista = json_decode($linha['conteudo'], true);
    return is_array($lista) ? ['lista' => $lista, 'atualizado_em' => $linha['atualizado_em'], 'atualizado_por' => $linha['atualizado_por']] : null;
}

/** Os dados do catálogo com a lista de CVEs em vigor, para os relatórios. */
function cve_dados(PDO $pdo): array
{
    $dados = dados();
    $instalada = cve_instalada($pdo);
    if ($instalada !== null) {
        $dados['mitigacao'] = array_merge($dados['mitigacao'], $instalada['lista']);
    }
    return $dados;
}

// ---------------------------------------------------------------- consulta à Red Hat

// A rota do OpenShift encerra a requisição em 30 segundos, por padrão.
const CVE_PRAZO_SEGUNDOS = 25;
const CVE_CONEXOES = 6;
const CVE_CANDIDATAS_MAXIMO = 2000;

/** Endereço da API, ou '' quando a consulta está desligada. */
function cve_api(): string
{
    $api = env('MC_CVES_API', dados()['mitigacao']['consulta']['api']);
    return preg_match('#\Ahttps?://[^\s?\#]+\z#', $api) ? rtrim($api, '/') : '';
}

function cve_falha(string $motivo): never
{
    error_log("Mission Control: consulta de CVEs falhou: $motivo");
    erro(502, "A consulta à Red Hat não funcionou: $motivo. A lista em uso continua valendo.", 'consulta_falhou');
}

/** Busca vários endereços ao mesmo tempo e devolve os JSONs, com as mesmas chaves. Falha se um deles falhar. */
function cve_buscar(array $urls, float $limite): array
{
    $prontos = [];
    $motivo = '';
    // A segunda volta repete só o que falhou na primeira.
    for ($volta = 0; $volta < 2 && count($prontos) < count($urls); $volta++) {
        $resta = (int) (($limite - microtime(true)) * 1000);
        if ($resta < 500) {
            break;
        }
        $multi = curl_multi_init();
        curl_multi_setopt($multi, CURLMOPT_MAX_TOTAL_CONNECTIONS, CVE_CONEXOES);
        curl_multi_setopt($multi, CURLMOPT_MAX_CONCURRENT_STREAMS, CVE_CONEXOES);
        $pedidos = [];
        foreach (array_diff_key($urls, $prontos) as $chave => $url) {
            $pedido = curl_init($url);
            curl_setopt_array($pedido, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 8,
                CURLOPT_TIMEOUT_MS => $resta,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
                CURLOPT_ENCODING => '',
                CURLOPT_HTTPHEADER => ['Accept: application/json', 'User-Agent: lateralshield-cves'],
            ]);
            curl_multi_add_handle($multi, $pedido);
            $pedidos[$chave] = $pedido;
        }
        do {
            $situacao = curl_multi_exec($multi, $ativos);
            // O erro de cada transferência só aparece aqui.
            while ($fim = curl_multi_info_read($multi)) {
                $chave = array_search($fim['handle'], $pedidos, true);
                $codigo = curl_getinfo($fim['handle'], CURLINFO_RESPONSE_CODE);
                if ($fim['result'] !== CURLE_OK) {
                    $motivo = 'sem conexão com a API (' . curl_strerror($fim['result']) . ')';
                } elseif ($codigo !== 200) {
                    $motivo = "a API respondeu HTTP $codigo";
                } else {
                    $json = json_decode((string) curl_multi_getcontent($fim['handle']), true);
                    // Às vezes a API devolve o JSON dentro de uma string JSON.
                    $json = is_string($json) ? json_decode($json, true) : $json;
                    if (is_array($json)) {
                        $prontos[$chave] = $json;
                    } else {
                        $motivo = 'a API devolveu uma resposta inesperada';
                    }
                }
                curl_multi_remove_handle($multi, $fim['handle']);
            }
            if ($ativos) {
                curl_multi_select($multi, 1.0);
            }
        } while ($ativos && $situacao === CURLM_OK);
        curl_multi_close($multi);
    }
    if (count($prontos) < count($urls)) {
        cve_falha($motivo !== '' ? $motivo : 'a API demorou demais para responder');
    }
    return $prontos;
}

/** Texto da API reduzido a texto simples, como limpar() em scripts/cves_criticas.py. */
function cve_limpar(mixed $valor, int $maximo = 160): string
{
    $texto = is_string($valor) ? (string) preg_replace('/[\x00-\x1f|`*\[\]<>\\\\]/u', ' ', $valor) : '';
    $texto = trim((string) preg_replace('/\s+/u', ' ', $texto));
    return mb_strlen($texto) <= $maximo ? $texto : rtrim(mb_substr($texto, 0, $maximo - 1)) . '…';
}

/** Os produtos afetados de uma CVE, só das tecnologias do projeto, agrupados por tecnologia e situação. */
function cve_grupos(array $detalhe, array $consulta): array
{
    $tecnologia_de = function (mixed $produto) use ($consulta): ?string {
        foreach ($consulta['produtos'] as $tec => $expressao) {
            if (is_string($produto) && preg_match('~\A(?:' . $expressao . ')~u', $produto)) {
                return $tec;
            }
        }
        return null;
    };
    $lista = fn (string $campo): array => array_filter(is_array($detalhe[$campo] ?? null) ? $detalhe[$campo] : [], 'is_array');
    $linhas = [];
    foreach ($lista('affected_release') as $item) {
        $tec = $tecnologia_de($item['product_name'] ?? null);
        $advisory = $item['advisory'] ?? null;
        if ($tec !== null && is_string($advisory) && preg_match('/\ARH[SBE]A-\d{4}:\d+\z/', $advisory)) {
            $produto = cve_limpar($item['product_name'], 90);
            $linhas["$tec|$produto"] ??= [$tec, $produto, $consulta['corrigido'], []];
            $linhas["$tec|$produto"][3][$advisory] = $advisory;
        }
    }
    foreach ($lista('package_state') as $item) {
        $tec = $tecnologia_de($item['product_name'] ?? null);
        $situacao = is_string($item['fix_state'] ?? null) ? ($consulta['sem_correcao'][$item['fix_state']] ?? null) : null;
        if ($tec !== null && $situacao !== null) {
            $produto = cve_limpar($item['product_name'], 90);
            // Um produto com correção publicada não volta como pendente.
            $linhas["$tec|$produto"] ??= [$tec, $produto, $situacao, []];
        }
    }
    $ordem = array_flip(array_keys($consulta['produtos']));
    usort($linhas, fn ($a, $b) => ($ordem[$a[0]] <=> $ordem[$b[0]]) ?: strcmp($a[1], $b[1]));
    $grupos = [];
    foreach ($linhas as [$tec, $produto, $situacao, $avisos]) {
        $grupos["$tec|$situacao"] ??= ['tecnologia' => $tec, 'situacao' => $situacao, 'produtos' => [], 'advisories' => []];
        foreach ($consulta['nomes_curtos'] as $longo => $curto) {
            if (str_starts_with($produto, $longo)) {
                $produto = $curto . substr($produto, strlen($longo));
                break;
            }
        }
        sort($avisos, SORT_STRING);
        $grupos["$tec|$situacao"]['produtos'][] = $produto;
        $grupos["$tec|$situacao"]['advisories'] = array_values(array_unique(array_merge($grupos["$tec|$situacao"]['advisories'], $avisos)));
    }
    return array_values($grupos);
}

/** Consulta a API e devolve a lista de hoje, no formato que cve_validar() confere. */
function cve_consultar(): array
{
    $api = cve_api();
    if ($api === '') {
        erro(409, 'A consulta à Red Hat está desligada nesta instalação (MC_CVES_API). Use "Importar arquivo".', 'consulta_desligada');
    }
    $limite = microtime(true) + CVE_PRAZO_SEGUNDOS;
    $criterio = dados()['mitigacao'];
    $consulta = $criterio['consulta'];
    $hoje = gmdate('Y-m-d');
    $inicio = gmdate('Y-m-d', time() - $criterio['janela_dias'] * 86400);
    $candidatas = [];
    $pagina = 1;
    do {
        $parametros = http_build_query(['after' => $inicio, 'cvss3_score' => $consulta['nota_consulta'], 'per_page' => $consulta['por_pagina'], 'page' => $pagina++]);
        $lote = cve_buscar(["$api/cve.json?$parametros"], $limite)[0];
        if (!array_is_list($lote)) {
            cve_falha('a API devolveu uma resposta inesperada');
        }
        $candidatas = array_merge($candidatas, $lote);
        if (count($candidatas) > CVE_CANDIDATAS_MAXIMO) {
            cve_falha('a API devolveu CVEs demais');
        }
    } while (count($lote) >= $consulta['por_pagina']);
    // Nenhuma CVE em toda a janela é sinal de problema na API, e apagaria a lista em uso.
    if (!$candidatas) {
        cve_falha('a API não devolveu nenhuma CVE');
    }

    $cves = [];
    foreach ($candidatas as $item) {
        $id = is_array($item) ? ($item['CVE'] ?? null) : null;
        $nota = $item['cvss3_score'] ?? null;
        $publicada = substr(is_string($item['public_date'] ?? null) ? $item['public_date'] : '', 0, 10);
        if (is_string($id) && preg_match('/\ACVE-\d{4}-\d{4,7}\z/', $id) && is_numeric($nota) && $nota >= $criterio['nota_minima']
            && preg_match('/\A\d{4}-\d{2}-\d{2}\z/', $publicada) && $publicada >= $inicio) {
            $descricao = cve_limpar($item['bugzilla_description'] ?? null);
            $cves[$id] = ['id' => $id, 'nota' => round((float) $nota, 1), 'publicada' => $publicada, 'descricao' => $descricao !== '' ? $descricao : 'Sem descrição na API'];
        }
    }
    $lista = [];
    foreach (cve_buscar(array_map(fn ($c) => "$api/cve/{$c['id']}.json", $cves), $limite) as $id => $detalhe) {
        $grupos = cve_grupos($detalhe, $consulta);
        if ($grupos) {
            $lista[] = $cves[$id] + ['tecnologias' => array_values(array_unique(array_column($grupos, 'tecnologia'))), 'grupos' => $grupos];
        }
    }
    usort($lista, fn ($a, $b) => strcmp($b['publicada'], $a['publicada']) ?: strcmp($b['id'], $a['id']));
    return ['formato' => CVE_FORMATO, 'versao' => 1, 'gerada' => $hoje, 'janela_dias' => $criterio['janela_dias'], 'nota_minima' => $criterio['nota_minima'], 'cves' => $lista];
}

/** POST /api/cves/consultar: renova a lista a partir da API da Red Hat. Os registros das CVEs não são tocados. */
function cve_atualizar(PDO $pdo, string $usuario, bool $automatica): never
{
    cve_guardar($pdo, cve_validar(cve_consultar()), $automatica ? 'consulta automática' : $usuario);
}

function cve_guardar(PDO $pdo, array $lista, string $por): never
{
    $atual = cve_dados($pdo)['mitigacao']['gerada'];
    if ($lista['gerada'] < $atual) {
        erro(409, "A lista enviada é de {$lista['gerada']} e a lista em uso é mais nova, de $atual. Nada foi alterado.", 'lista_antiga');
    }
    $pdo->prepare('REPLACE INTO mc_cves (id, gerada, conteudo, atualizado_em, atualizado_por) VALUES (1, ?, ?, ?, ?)')
        ->execute([$lista['gerada'], json_encode($lista, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), agora(), $por]);
    responder(200, cve_instalada($pdo) ?? []);
}

/** PUT /api/cves: instala uma lista trazida em arquivo. Os registros das CVEs não são tocados. */
function cve_instalar(PDO $pdo, string $usuario): never
{
    $corpo = (string) file_get_contents('php://input', false, null, 0, CVE_TAMANHO_MAXIMO + 1);
    if (strlen($corpo) > CVE_TAMANHO_MAXIMO) {
        erro(413, 'Lista de CVEs grande demais. Nada foi alterado.');
    }
    $entrada = json_decode($corpo, true);
    if (!is_array($entrada)) {
        cve_recusar('o conteúdo não é um JSON válido');
    }
    cve_guardar($pdo, cve_validar($entrada), $usuario);
}
