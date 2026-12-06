<?php
// DNS Intelligence do Mission Control: recebe as amostras dos sensores DNS,
// guarda no mesmo banco das respostas e responde às consultas do painel.
//
// Componente opcional: sem este arquivo, ou com MC_DNS=off, o restante do
// Mission Control funciona como antes. É incluído pelo index.php, de onde vêm
// env(), responder(), erro(), texto(), agora() e corpo_json().
//
// Os sensores usam um token por ambiente, que só serve para enviar amostras:
// não lê dados nem executa operações administrativas. Nomes de domínio e de
// host são dados não confiáveis: são validados na entrada e nunca vão para o
// log do servidor.
declare(strict_types=1);

const DNS_ESQUEMA = 1;
// Tipos de consulta guardados por domínio em uma amostra. O que passar disso é somado, e não recusado.
const DNS_MAX_TIPOS = 64;
const DNS_RE_NOME = '/^[a-z0-9_-]+(\.[a-z0-9_-]+)*$/';
const DNS_RE_AMBIENTE = '/^[A-Za-z0-9._-]{1,64}$/';
const DNS_STATUS = ['ok', 'partial', 'failed'];
const DNS_MODOS = ['sampled', 'continuous', 'manual'];
const DNS_PLATAFORMAS = ['openshift', 'kubernetes', 'linux', ''];
const DNS_LIMITES = ['packets', 'domains', 'hostnames', 'sources', 'details', 'payload'];
// Rótulos mais curtos que isto não entram no cálculo de entropia: são curtos demais para a medida significar algo.
const DNS_ROTULO_ENTROPIA = 16;
// Os detalhes (quem consultou qual nome) são somados em janelas deste tamanho, em segundos. O tráfego
// comum se repete a cada amostra: guardar uma linha por janela, e não por amostra, é o que cabe no banco.
const DNS_JANELA_DETALHE = 600;
// Janelas do painel: [segundos, resolução da série].
const DNS_JANELAS = [
    '1h' => [3600, 'minuto'], '6h' => [21600, '5min'], '24h' => [86400, 'hora'],
    '7d' => [604800, 'hora'], '30d' => [2592000, 'dia'], '90d' => [7776000, 'dia'],
];
// Parâmetros ajustáveis pela página: [padrão, mínimo, máximo].
const DNS_PARAMETROS = [
    'retencao_detalhe' => [7, 1, 90],
    'retencao_agregado' => [90, 1, 730],
    'inativo_minutos' => [5, 1, 1440],
    'volume_qps' => [5.0, 0.1, 100000.0],
    // 0,4 e não mais: um resolvedor comum consulta cada nome duas vezes (A e AAAA), o que já leva a proporção a 0,5.
    'fqdn_razao' => [0.4, 0.1, 1.0],
    'fqdn_minimo' => [20, 2, 100000],
    'rotulo_longo' => [40, 10, 63],
    'entropia' => [3.8, 1.0, 6.0],
    'origens_novas' => [5, 2, 100000],
    'novo_horas' => [24, 1, 720],
    'beacon_presenca' => [0.8, 0.1, 1.0],
    'beacon_cobertura' => [0.5, 0.01, 1.0],
    'beacon_amostras' => [20, 5, 100000],
    'beacon_consultas' => [3.0, 0.1, 1000.0],
    'crescimento_fator' => [5.0, 1.5, 1000.0],
    'crescimento_minimo' => [50, 1, 10000000],
    'txt_razao' => [0.5, 0.05, 1.0],
    'txt_minimo' => [20, 1, 10000000],
];

function dns_ativo(): bool
{
    return strtolower(env('MC_DNS', 'on')) !== 'off';
}

function dns_mysql(PDO $pdo): bool
{
    return $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
}

// ---------------------------------------------------------------- migrações

/** Migrações numeradas. Para evoluir o esquema, acrescente uma entrada: as anteriores nunca mudam. */
function dns_migracoes(PDO $pdo): array
{
    $mysql = dns_mysql($pdo);
    $fim = $mysql ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';
    $auto = $mysql ? 'INTEGER NOT NULL AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    return [
        1 => [
            'CREATE TABLE IF NOT EXISTS mc_dns_ambiente (id VARCHAR(64) NOT NULL PRIMARY KEY, nome VARCHAR(200) NOT NULL, token_hash VARCHAR(64) NOT NULL, criado_em VARCHAR(19) NOT NULL, criado_por VARCHAR(64) NOT NULL)' . $fim,
            "CREATE TABLE IF NOT EXISTS mc_dns_sensor (id $auto, ambiente VARCHAR(64) NOT NULL, sensor_id VARCHAR(200) NOT NULL, cluster VARCHAR(100) NOT NULL, node VARCHAR(253) NOT NULL, plataforma VARCHAR(20) NOT NULL, versao VARCHAR(20) NOT NULL, metodo VARCHAR(10) NOT NULL, intervalo INTEGER NOT NULL, primeiro_em VARCHAR(19) NOT NULL, ultimo_em VARCHAR(19) NOT NULL, ultimo_status VARCHAR(10) NOT NULL, ultimo_erro VARCHAR(200) NOT NULL, UNIQUE (ambiente, sensor_id))" . $fim,
            "CREATE TABLE IF NOT EXISTS mc_dns_amostra (id $auto, sensor INTEGER NOT NULL, sample_id VARCHAR(80) NOT NULL, ts VARCHAR(19) NOT NULL, recebido_em VARCHAR(19) NOT NULL, status VARCHAR(10) NOT NULL, modo VARCHAR(12) NOT NULL, duracao DOUBLE NOT NULL, intervalo INTEGER NOT NULL, pacotes INTEGER NOT NULL, descartados INTEGER NOT NULL, consultas INTEGER NOT NULL, excluidas INTEGER NOT NULL, dominios INTEGER NOT NULL, fqdns INTEGER NOT NULL, limites VARCHAR(80) NOT NULL, UNIQUE (sensor, sample_id))" . $fim,
            'CREATE INDEX mc_dns_amostra_ts ON mc_dns_amostra (ts)',
            'CREATE INDEX mc_dns_amostra_recebido ON mc_dns_amostra (sensor, recebido_em)',
            'CREATE TABLE IF NOT EXISTS mc_dns_hora (sensor INTEGER NOT NULL, hora VARCHAR(13) NOT NULL, amostras INTEGER NOT NULL, falhas INTEGER NOT NULL, segundos DOUBLE NOT NULL, consultas INTEGER NOT NULL, pacotes INTEGER NOT NULL, descartados INTEGER NOT NULL, excluidas INTEGER NOT NULL, PRIMARY KEY (sensor, hora))' . $fim,
            'CREATE INDEX mc_dns_hora_hora ON mc_dns_hora (hora)',
            'CREATE TABLE IF NOT EXISTS mc_dns_dominio (sensor INTEGER NOT NULL, hora VARCHAR(13) NOT NULL, dominio VARCHAR(255) NOT NULL, consultas INTEGER NOT NULL, amostras INTEGER NOT NULL, fqdns_soma INTEGER NOT NULL, fqdns_max INTEGER NOT NULL, origens_max INTEGER NOT NULL, maior_rotulo INTEGER NOT NULL, entropia INTEGER NOT NULL, txt INTEGER NOT NULL, PRIMARY KEY (sensor, hora, dominio))' . $fim,
            'CREATE INDEX mc_dns_dominio_hora ON mc_dns_dominio (hora)',
            'CREATE INDEX mc_dns_dominio_nome ON mc_dns_dominio (dominio, hora)',
            // "chave" é o hash de domínio, nome, origem, namespace e pod: os campos juntos não cabem em um índice único.
            // A chave primária é sequencial de propósito: com o hash nela, cada inserção cairia em um ponto aleatório da tabela.
            // Não há índice só por data: os índices pesam mais que os dados, e as consultas por período usam (sensor, ts).
            "CREATE TABLE IF NOT EXISTS mc_dns_detalhe (id $auto, sensor INTEGER NOT NULL, ts VARCHAR(19) NOT NULL, chave VARCHAR(20) NOT NULL, dominio VARCHAR(255) NOT NULL, hostname VARCHAR(255) NOT NULL, origem VARCHAR(45) NOT NULL, namespace VARCHAR(63) NOT NULL, pod VARCHAR(253) NOT NULL, consultas INTEGER NOT NULL, UNIQUE (sensor, ts, chave))" . $fim,
            'CREATE INDEX mc_dns_detalhe_dominio ON mc_dns_detalhe (dominio, ts)',
            'CREATE INDEX mc_dns_detalhe_origem ON mc_dns_detalhe (origem, ts)',
            'CREATE INDEX mc_dns_detalhe_pod ON mc_dns_detalhe (namespace, pod, ts)',
            "CREATE TABLE IF NOT EXISTS mc_dns_marco (id $auto, ts VARCHAR(19) NOT NULL, titulo VARCHAR(200) NOT NULL, controle VARCHAR(40) NOT NULL, ambiente VARCHAR(64) NOT NULL, criado_em VARCHAR(19) NOT NULL, criado_por VARCHAR(64) NOT NULL)" . $fim,
        ],
        // O que ficou fora da contagem precisa aparecer no painel: nomes fora do formato e capturas
        // interrompidas pelo limite de pacotes são também formas de esconder consultas.
        2 => [
            'ALTER TABLE mc_dns_amostra ADD COLUMN invalidas INTEGER NOT NULL DEFAULT 0',
            'ALTER TABLE mc_dns_hora ADD COLUMN invalidas INTEGER NOT NULL DEFAULT 0',
            'ALTER TABLE mc_dns_hora ADD COLUMN limitadas INTEGER NOT NULL DEFAULT 0',
        ],
    ];
}

/** Aplica as migrações que faltam. A versão aplicada fica em mc_dns_config. */
function dns_migrar(PDO $pdo): void
{
    static $feito = false;
    if ($feito) {
        return;
    }
    $versao = 0;
    try {
        $versao = (int) $pdo->query("SELECT valor FROM mc_dns_config WHERE chave = 'esquema'")->fetchColumn();
    } catch (PDOException $e) {
        $pdo->exec('CREATE TABLE IF NOT EXISTS mc_dns_config (chave VARCHAR(40) NOT NULL PRIMARY KEY, valor TEXT NOT NULL)' . (dns_mysql($pdo) ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : ''));
    }
    foreach (dns_migracoes($pdo) as $numero => $comandos) {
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
        $pdo->prepare('REPLACE INTO mc_dns_config (chave, valor) VALUES (?, ?)')->execute(['esquema', (string) $numero]);
    }
    $feito = true;
}

// ---------------------------------------------------------------- configuração

function dns_config(PDO $pdo): array
{
    $cfg = ['permitidos' => []];
    foreach (DNS_PARAMETROS as $chave => $p) {
        $cfg[$chave] = $p[0];
    }
    $bruto = $pdo->query("SELECT valor FROM mc_dns_config WHERE chave = 'config'")->fetchColumn();
    $salvo = is_string($bruto) ? json_decode($bruto, true) : null;
    return is_array($salvo) ? dns_validar_config($salvo, $cfg) : $cfg;
}

/** Devolve a configuração com os valores de $entrada que forem válidos; os demais ficam como em $base. */
function dns_validar_config(array $entrada, array $base): array
{
    foreach (DNS_PARAMETROS as $chave => [$padrao, $minimo, $maximo]) {
        if (!array_key_exists($chave, $entrada) || !is_numeric($entrada[$chave])) {
            continue;
        }
        $valor = is_int($padrao) ? (int) $entrada[$chave] : (float) $entrada[$chave];
        $base[$chave] = max($minimo, min($maximo, $valor));
    }
    if (is_array($entrada['permitidos'] ?? null)) {
        $lista = [];
        foreach ($entrada['permitidos'] as $dominio) {
            $dominio = is_string($dominio) ? strtolower(trim($dominio, " \t.")) : '';
            if ($dominio !== '' && strlen($dominio) <= 253 && preg_match(DNS_RE_NOME, $dominio)) {
                $lista[$dominio] = true;
            }
        }
        $base['permitidos'] = array_slice(array_keys($lista), 0, 2000);
        sort($base['permitidos']);
    }
    return $base;
}

function dns_gravar_config(PDO $pdo, string $chave, string $valor): void
{
    $pdo->prepare('REPLACE INTO mc_dns_config (chave, valor) VALUES (?, ?)')->execute([$chave, $valor]);
}

function dns_permitido(string $dominio, array $permitidos): bool
{
    foreach ($permitidos as $p) {
        if ($dominio === $p || str_ends_with($dominio, '.' . $p)) {
            return true;
        }
    }
    return false;
}

// ---------------------------------------------------------------- validação da amostra

function dns_recusar(string $mensagem): never
{
    erro(422, 'Amostra recusada: ' . $mensagem, 'invalido');
}

function dns_inteiro(array $o, string $chave, int $minimo, int $maximo, ?int $padrao): int
{
    if (!array_key_exists($chave, $o) || $o[$chave] === null) {
        if ($padrao === null) {
            dns_recusar("falta o campo $chave.");
        }
        return $padrao;
    }
    if (!is_int($o[$chave]) || $o[$chave] < $minimo || $o[$chave] > $maximo) {
        dns_recusar("$chave precisa ser um inteiro entre $minimo e $maximo.");
    }
    return $o[$chave];
}

function dns_padrao(array $o, string $chave, string $expressao, string $padrao): string
{
    $valor = $o[$chave] ?? $padrao;
    if (!is_string($valor) || !preg_match($expressao, $valor)) {
        dns_recusar("$chave fora do formato esperado.");
    }
    return $valor;
}

function dns_nome(mixed $valor): bool
{
    return is_string($valor) && $valor !== '' && strlen($valor) <= 253 && preg_match(DNS_RE_NOME, $valor) === 1;
}

function dns_ip(mixed $valor): bool
{
    return is_string($valor) && filter_var($valor, FILTER_VALIDATE_IP) !== false;
}

/** Mapa {chave: inteiro} com chaves validadas por $valida. */
function dns_contagens(mixed $mapa, callable $valida, int $maximo, string $campo): array
{
    if ($mapa === null) {
        return [];
    }
    if (!is_array($mapa) || count($mapa) > $maximo) {
        dns_recusar("$campo precisa ser um objeto com até $maximo itens.");
    }
    $saida = [];
    foreach ($mapa as $chave => $n) {
        $chave = (string) $chave;
        if (!$valida($chave) || !is_int($n) || $n < 0 || $n > 100000000) {
            dns_recusar("item inválido em $campo.");
        }
        $saida[$chave] = $n;
    }
    return $saida;
}

/** Maior entropia de Shannon, em bits por caractere, entre os rótulos longos do subdomínio. Devolvida × 100. */
function dns_entropia(string $nome, string $dominio): int
{
    if (strlen($nome) <= strlen($dominio)) {
        return 0;
    }
    $maior = 0.0;
    foreach (explode('.', substr($nome, 0, -strlen($dominio) - 1)) as $rotulo) {
        $n = strlen($rotulo);
        if ($n < DNS_ROTULO_ENTROPIA) {
            continue;
        }
        $h = 0.0;
        foreach (count_chars($rotulo, 1) as $vezes) {
            $p = $vezes / $n;
            $h -= $p * log($p, 2);
        }
        $maior = max($maior, $h);
    }
    return (int) round($maior * 100);
}

/**
 * Limita os nomes guardados por domínio em uma amostra: ficam os $maximo pares mais consultados, e os
 * demais são somados por origem, com o nome vazio. Um domínio usado em tunelamento traz centenas de
 * nomes que não se repetem; os contadores do domínio continuam exatos, e o banco guarda só exemplos.
 */
function dns_exemplos(array $pares, int $maximo): array
{
    $nomeados = array_values(array_filter($pares, static fn (array $p): bool => $p[1] !== ''));
    if (count($nomeados) <= $maximo) {
        return $pares;
    }
    usort($nomeados, static fn (array $x, array $y): int => $y[2] <=> $x[2] ?: strcmp($x[1], $y[1]));
    $saida = array_slice($nomeados, 0, $maximo);
    $resto = [];
    foreach (array_merge(array_slice($nomeados, $maximo), array_filter($pares, static fn (array $p): bool => $p[1] === '')) as [$origem, , $n]) {
        $resto[$origem] = ($resto[$origem] ?? 0) + $n;
    }
    foreach ($resto as $origem => $n) {
        $saida[] = [(string) $origem, '', $n];
    }
    return $saida;
}

/**
 * Valida a amostra inteira e devolve só o que será gravado. Aceita também o
 * formato experimental, sem schema_version: nele faltam o identificador da
 * amostra e a associação entre origem e nome, que são deduzidos quando possível.
 */
function dns_validar(array $c, string $ambiente): array
{
    $versao = dns_inteiro($c, 'schema_version', 0, 1000, 0);
    if ($versao > DNS_ESQUEMA) {
        dns_recusar('schema_version ' . $versao . ' ainda não é aceito por este Mission Control.');
    }
    $informado = $c['environment_id'] ?? '';
    if (!is_string($informado) || ($informado !== '' && $informado !== $ambiente)) {
        erro(403, 'O token não pertence ao ambiente informado em environment_id.', 'ambiente');
    }
    $ts = $c['timestamp'] ?? null;
    $data = is_string($ts) ? DateTime::createFromFormat('!Y-m-d\TH:i:s\Z', $ts, new DateTimeZone('UTC')) : false;
    if (!$data || $data->format('Y-m-d\TH:i:s\Z') !== $ts) {
        dns_recusar('timestamp precisa estar em UTC, no formato AAAA-MM-DDTHH:MM:SSZ.');
    }
    $a = [
        'ts' => $data->format('Y-m-d H:i:s'),
        'epoca' => $data->getTimestamp(),
        'node' => dns_padrao($c, 'node', '/^[A-Za-z0-9._-]{1,253}$/', ''),
        'cluster' => dns_padrao($c, 'cluster_id', '/^[A-Za-z0-9._-]{0,100}$/', ''),
        'versao' => dns_padrao($c, 'sensor_version', '/^[0-9A-Za-z._-]{0,20}$/', ''),
        'plataforma' => $c['platform'] ?? '',
        'status' => $c['capture_status'] ?? 'ok',
        'modo' => $c['capture_mode'] ?? 'manual',
        'metodo' => ($c['domain_method'] ?? '') === 'psl' ? 'psl' : 'fallback',
        'erro' => texto($c['capture_error'] ?? '', 200),
        'duracao_configurada' => dns_inteiro($c, 'sample_seconds', 1, 3600, null),
        'pacotes' => dns_inteiro($c, 'packets_captured', 0, 2000000000, 0),
        'descartados' => dns_inteiro($c, 'packets_dropped', 0, 2000000000, 0),
        'consultas' => dns_inteiro($c, 'total_queries', 0, 100000000, null),
        'excluidas' => dns_inteiro($c, 'queries_excluded', 0, 100000000, 0),
        'invalidas' => dns_inteiro($c, 'queries_invalid', 0, 100000000, 0),
        'dominios' => dns_inteiro($c, 'unique_domains', 0, 100000000, 0),
        'fqdns' => dns_inteiro($c, 'unique_fqdns', 0, 100000000, 0),
        'itens' => [],
        'detalhes' => [],
    ];
    $a['sensor_id'] = dns_padrao($c, 'sensor_id', '#^[A-Za-z0-9._/:-]{1,200}$#', $a['node']);
    $a['sample_id'] = $versao === 0 && !isset($c['sample_id'])
        ? 'v0-' . substr(sha1($a['sensor_id'] . '|' . $ts . '|' . $a['consultas']), 0, 32)
        : dns_padrao($c, 'sample_id', '/^[A-Za-z0-9._:-]{8,80}$/', '');
    $a['intervalo'] = dns_inteiro($c, 'interval_seconds', 0, 86400, $a['duracao_configurada']);
    $duracao = $c['capture_duration'] ?? $a['duracao_configurada'];
    if ((!is_int($duracao) && !is_float($duracao)) || $duracao < 0 || $duracao > 3700) {
        dns_recusar('capture_duration precisa ser um número de segundos entre 0 e 3700.');
    }
    $a['duracao'] = $a['status'] === 'failed' ? 0.0 : (float) $duracao;
    if (!in_array($a['plataforma'], DNS_PLATAFORMAS, true) || !in_array($a['status'], DNS_STATUS, true) || !in_array($a['modo'], DNS_MODOS, true)) {
        dns_recusar('platform, capture_status ou capture_mode com valor desconhecido.');
    }
    $limites = $c['limits_hit'] ?? [];
    if (!is_array($limites) || array_diff($limites, DNS_LIMITES)) {
        dns_recusar('limits_hit com valor desconhecido.');
    }
    $a['limites'] = implode(',', array_values(array_unique($limites)));

    $cargas = [];
    $pods = $c['workloads'] ?? [];
    if (!is_array($pods) || count($pods) > 5000) {
        dns_recusar('workloads precisa ser um objeto com até 5000 itens.');
    }
    foreach ($pods as $ip => $w) {
        if (!dns_ip((string) $ip) || !is_array($w) || !is_string($w['namespace'] ?? null) || !is_string($w['pod'] ?? null)
            || !preg_match('/^[a-z0-9-]{1,63}$/', $w['namespace']) || !preg_match('/^[a-z0-9.-]{1,253}$/', $w['pod'])) {
            dns_recusar('item inválido em workloads.');
        }
        $cargas[(string) $ip] = [$w['namespace'], $w['pod']];
    }

    $dominios = $c['domains'] ?? null;
    $maximo = (int) env('MC_DNS_MAX_DOMINIOS', '1000');
    if (!is_array($dominios) || count($dominios) > $maximo) {
        dns_recusar("domains precisa ser um objeto com até $maximo domínios.");
    }
    $soma = 0;
    $limite_detalhes = (int) env('MC_DNS_MAX_DETALHES', '20000');
    $exemplos = (int) env('MC_DNS_EXEMPLOS', '25');
    foreach ($dominios as $dominio => $d) {
        $dominio = (string) $dominio;
        if (!dns_nome($dominio) || !is_array($d)) {
            dns_recusar('nome de domínio inválido em domains.');
        }
        $consultas = dns_inteiro($d, 'queries', 1, 100000000, null);
        $soma += $consultas;
        $nomes = dns_contagens($d['hostnames'] ?? null, 'dns_nome', 1000, 'hostnames');
        $origens = dns_contagens($d['sources'] ?? null, 'dns_ip', 1000, 'sources');
        // Os tipos não decidem a recusa da amostra: quem consulta os escolhe, e recusar por excesso
        // deixaria um workload derrubar os dados do nó inteiro. Só os primeiros são lidos.
        $tipos_brutos = is_array($d['query_types'] ?? null) ? array_slice($d['query_types'], 0, DNS_MAX_TIPOS, true) : null;
        $tipos = dns_contagens($tipos_brutos, static fn (string $t): bool => preg_match('/^[A-Za-z][A-Za-z0-9_-]{0,15}$/', $t) === 1, DNS_MAX_TIPOS, 'query_types');
        $pares = [];
        if (isset($d['details'])) {
            if (!is_array($d['details']) || count($d['details']) > 6000) {
                dns_recusar('details precisa ser uma lista com até 6000 itens.');
            }
            foreach ($d['details'] as $p) {
                $origem = is_array($p) ? ($p['source'] ?? null) : null;
                $nome = is_array($p) ? ($p['hostname'] ?? null) : null;
                if (($origem !== '' && !dns_ip($origem)) || ($nome !== '' && !dns_nome($nome)) || !is_int($p['queries'] ?? null) || $p['queries'] < 1 || $p['queries'] > 100000000) {
                    dns_recusar('item inválido em details.');
                }
                $pares[] = [$origem, $nome, $p['queries']];
            }
        } elseif (count($origens) === 1) {
            // Formato experimental com uma só origem: a associação é inequívoca.
            foreach ($nomes as $nome => $n) {
                $pares[] = [(string) array_key_first($origens), (string) $nome, $n];
            }
        } else {
            // Formato experimental com várias origens: guarda nomes e origens sem associá-los.
            foreach ($nomes as $nome => $n) {
                $pares[] = ['', (string) $nome, $n];
            }
        }
        $entropia = 0;
        foreach ($nomes as $nome => $n) {
            $entropia = max($entropia, dns_entropia((string) $nome, $dominio));
        }
        foreach ($pares as [, $nome]) {
            if ($nome !== '' && !isset($nomes[$nome])) {
                $entropia = max($entropia, dns_entropia($nome, $dominio));
            }
        }
        foreach (dns_exemplos($pares, $exemplos) as [$origem, $nome, $n]) {
            [$namespace, $pod] = $cargas[$origem] ?? ['', ''];
            $a['detalhes'][] = [$dominio, $nome, $origem, $namespace, $pod, $n];
        }
        if (count($a['detalhes']) > $limite_detalhes) {
            dns_recusar("a amostra tem mais de $limite_detalhes detalhes.");
        }
        $a['itens'][$dominio] = [
            'consultas' => $consultas,
            'fqdns' => dns_inteiro($d, 'unique_fqdns', 0, 100000000, count($nomes)),
            'origens' => dns_inteiro($d, 'unique_sources', 0, 100000000, count($origens)),
            'maior_rotulo' => dns_inteiro($d, 'max_label_length', 0, 253, 0),
            'entropia' => $entropia,
            'txt' => $tipos['TXT'] ?? 0,
        ];
    }
    if ($soma > $a['consultas']) {
        dns_recusar('a soma das consultas dos domínios passa de total_queries.');
    }
    return $a;
}

// ---------------------------------------------------------------- ingestão

/** Identifica o ambiente pelo token. Só o hash do token fica no banco. */
function dns_autenticar_sensor(PDO $pdo): string
{
    $cabecalho = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if (preg_match('/^Bearer\s+([A-Za-z0-9._~+\/=-]{20,200})$/', $cabecalho, $m)) {
        $consulta = $pdo->prepare('SELECT id FROM mc_dns_ambiente WHERE token_hash = ?');
        $consulta->execute([hash('sha256', $m[1])]);
        $ambiente = $consulta->fetchColumn();
        if (is_string($ambiente)) {
            return $ambiente;
        }
    }
    usleep(400000); // atrasa tentativas de adivinhação
    responder(401, ['erro' => 'nao_autenticado', 'mensagem' => 'Token de sensor ausente ou inválido.'], ['WWW-Authenticate: Bearer realm="LateralShield DNS Intelligence"']);
}

function dns_sensor(PDO $pdo, string $ambiente, array $a): int
{
    $buscar = $pdo->prepare('SELECT id FROM mc_dns_sensor WHERE ambiente = ? AND sensor_id = ?');
    $buscar->execute([$ambiente, $a['sensor_id']]);
    $id = $buscar->fetchColumn();
    if ($id !== false) {
        return (int) $id;
    }
    $maximo = (int) env('MC_DNS_MAX_SENSORES', '2000');
    $contar = $pdo->prepare('SELECT COUNT(*) FROM mc_dns_sensor WHERE ambiente = ?');
    $contar->execute([$ambiente]);
    if ((int) $contar->fetchColumn() >= $maximo) {
        erro(429, "O ambiente já tem $maximo sensores registrados.", 'limite');
    }
    try {
        $pdo->prepare('INSERT INTO mc_dns_sensor (ambiente, sensor_id, cluster, node, plataforma, versao, metodo, intervalo, primeiro_em, ultimo_em, ultimo_status, ultimo_erro) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$ambiente, $a['sensor_id'], $a['cluster'], $a['node'], $a['plataforma'], $a['versao'], $a['metodo'], $a['intervalo'], agora(), $a['ts'], $a['status'], $a['erro']]);
    } catch (PDOException $e) {
        // Outra requisição registrou o mesmo sensor ao mesmo tempo.
    }
    $buscar->execute([$ambiente, $a['sensor_id']]);
    return (int) $buscar->fetchColumn();
}

/** Soma em uma linha de agregado; cria a linha se ainda não existir. */
function dns_somar(PDO $pdo, string $atualizar, array $valores, string $inserir, array $novos): void
{
    $comando = $pdo->prepare($atualizar);
    $comando->execute($valores);
    if ($comando->rowCount() > 0) {
        return;
    }
    try {
        $pdo->prepare($inserir)->execute($novos);
    } catch (PDOException $e) {
        $comando->execute($valores);
    }
}

/** Apaga o que passou da retenção, no máximo uma vez por hora. */
function dns_limpar(PDO $pdo, array $cfg): void
{
    $ultima = (int) $pdo->query("SELECT valor FROM mc_dns_config WHERE chave = 'limpeza'")->fetchColumn();
    if (time() - $ultima < 3600) {
        return;
    }
    dns_gravar_config($pdo, 'limpeza', (string) time());
    $detalhe = gmdate('Y-m-d H:i:s', time() - 86400 * $cfg['retencao_detalhe']);
    $agregado = gmdate('Y-m-d H', time() - 86400 * $cfg['retencao_agregado']);
    // Sensor a sensor, para usar o índice (sensor, ts) da tabela de detalhes.
    $apagar = $pdo->prepare('DELETE FROM mc_dns_detalhe WHERE sensor = ? AND ts < ?');
    foreach ($pdo->query('SELECT id FROM mc_dns_sensor')->fetchAll(PDO::FETCH_COLUMN) as $sensor) {
        $apagar->execute([(int) $sensor, $detalhe]);
    }
    $pdo->prepare('DELETE FROM mc_dns_amostra WHERE ts < ?')->execute([$detalhe]);
    $pdo->prepare('DELETE FROM mc_dns_dominio WHERE hora < ?')->execute([$agregado]);
    $pdo->prepare('DELETE FROM mc_dns_hora WHERE hora < ?')->execute([$agregado]);
}

function dns_ingerir(PDO $pdo, string $metodo): never
{
    if (!dns_ativo()) {
        erro(404, 'DNS Intelligence desativado.');
    }
    if ($metodo !== 'POST') {
        erro(405, 'Use POST para enviar amostras.');
    }
    if (!dns_mysql($pdo)) {
        $pdo->setAttribute(PDO::ATTR_TIMEOUT, 5); // sensores gravam ao mesmo tempo: espera a vez em vez de falhar
    }
    dns_migrar($pdo);
    $ambiente = dns_autenticar_sensor($pdo);

    $maximo = (int) env('MC_DNS_MAX_CARGA', '1048576');
    $bruto = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $maximo ? '' : (string) file_get_contents('php://input', false, null, 0, $maximo + 1);
    if ($bruto === '' || strlen($bruto) > $maximo) {
        erro(413, "A amostra precisa ter entre 1 e $maximo bytes.", 'tamanho');
    }
    $corpo = json_decode($bruto, true, 12);
    if (!is_array($corpo)) {
        erro(400, 'O corpo da requisição não é um JSON válido.');
    }
    $a = dns_validar($corpo, $ambiente);
    $cfg = dns_config($pdo);
    if ($a['epoca'] > time() + 600 || $a['epoca'] < time() - 86400 * $cfg['retencao_detalhe']) {
        dns_recusar('timestamp no futuro ou anterior à retenção dos dados detalhados. Confira o relógio do sensor.');
    }

    $sensor = dns_sensor($pdo, $ambiente, $a);
    $repetida = $pdo->prepare('SELECT 1 FROM mc_dns_amostra WHERE sensor = ? AND sample_id = ?');
    $repetida->execute([$sensor, $a['sample_id']]);
    if ($repetida->fetchColumn()) {
        responder(200, ['ok' => true, 'duplicada' => true, 'amostra' => $a['sample_id']]);
    }
    $por_minuto = (int) env('MC_DNS_AMOSTRAS_POR_MINUTO', '30');
    $recentes = $pdo->prepare('SELECT COUNT(*) FROM mc_dns_amostra WHERE sensor = ? AND recebido_em >= ?');
    $recentes->execute([$sensor, gmdate('Y-m-d H:i:s', time() - 60)]);
    if ((int) $recentes->fetchColumn() >= $por_minuto) {
        responder(429, ['erro' => 'limite', 'mensagem' => "Mais de $por_minuto amostras por minuto para o mesmo sensor."], ['Retry-After: 60']);
    }

    $maior = dns_mysql($pdo) ? 'GREATEST' : 'MAX';
    $hora = substr($a['ts'], 0, 13);
    $falha = $a['status'] === 'failed' ? 1 : 0;
    $limitada = str_contains($a['limites'], 'packets') ? 1 : 0;
    $pdo->beginTransaction();
    try {
        $pdo->prepare('INSERT INTO mc_dns_amostra (sensor, sample_id, ts, recebido_em, status, modo, duracao, intervalo, pacotes, descartados, consultas, excluidas, invalidas, dominios, fqdns, limites) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$sensor, $a['sample_id'], $a['ts'], agora(), $a['status'], $a['modo'], $a['duracao'], $a['intervalo'], $a['pacotes'], $a['descartados'], $a['consultas'], $a['excluidas'], $a['invalidas'], $a['dominios'], $a['fqdns'], $a['limites']]);
    } catch (PDOException $e) {
        // A mesma amostra chegou duas vezes ao mesmo tempo: a restrição de unicidade segura a segunda.
        $pdo->rollBack();
        $repetida->execute([$sensor, $a['sample_id']]);
        if ($repetida->fetchColumn()) {
            responder(200, ['ok' => true, 'duplicada' => true, 'amostra' => $a['sample_id']]);
        }
        throw $e;
    }
    dns_somar(
        $pdo,
        'UPDATE mc_dns_hora SET amostras = amostras + 1, falhas = falhas + ?, segundos = segundos + ?, consultas = consultas + ?, pacotes = pacotes + ?, descartados = descartados + ?, excluidas = excluidas + ?, invalidas = invalidas + ?, limitadas = limitadas + ? WHERE sensor = ? AND hora = ?',
        [$falha, $a['duracao'], $a['consultas'], $a['pacotes'], $a['descartados'], $a['excluidas'], $a['invalidas'], $limitada, $sensor, $hora],
        'INSERT INTO mc_dns_hora (sensor, hora, amostras, falhas, segundos, consultas, pacotes, descartados, excluidas, invalidas, limitadas) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$sensor, $hora, $falha, $a['duracao'], $a['consultas'], $a['pacotes'], $a['descartados'], $a['excluidas'], $a['invalidas'], $limitada]
    );
    foreach ($a['itens'] as $dominio => $d) {
        dns_somar(
            $pdo,
            "UPDATE mc_dns_dominio SET consultas = consultas + ?, amostras = amostras + 1, fqdns_soma = fqdns_soma + ?, fqdns_max = $maior(fqdns_max, ?), origens_max = $maior(origens_max, ?), maior_rotulo = $maior(maior_rotulo, ?), entropia = $maior(entropia, ?), txt = txt + ? WHERE sensor = ? AND hora = ? AND dominio = ?",
            [$d['consultas'], $d['fqdns'], $d['fqdns'], $d['origens'], $d['maior_rotulo'], $d['entropia'], $d['txt'], $sensor, $hora, $dominio],
            'INSERT INTO mc_dns_dominio (sensor, hora, dominio, consultas, amostras, fqdns_soma, fqdns_max, origens_max, maior_rotulo, entropia, txt) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)',
            [$sensor, $hora, $dominio, $d['consultas'], $d['fqdns'], $d['fqdns'], $d['origens'], $d['maior_rotulo'], $d['entropia'], $d['txt']]
        );
    }
    $janela = gmdate('Y-m-d H:i:s', intdiv($a['epoca'], DNS_JANELA_DETALHE) * DNS_JANELA_DETALHE);
    foreach ($a['detalhes'] as [$dominio, $nome, $origem, $namespace, $pod, $n]) {
        $chave = substr(sha1($dominio . "\0" . $nome . "\0" . $origem . "\0" . $namespace . "\0" . $pod), 0, 20);
        dns_somar(
            $pdo,
            'UPDATE mc_dns_detalhe SET consultas = consultas + ? WHERE sensor = ? AND ts = ? AND chave = ?',
            [$n, $sensor, $janela, $chave],
            'INSERT INTO mc_dns_detalhe (sensor, ts, chave, dominio, hostname, origem, namespace, pod, consultas) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$sensor, $janela, $chave, $dominio, $nome, $origem, $namespace, $pod, $n]
        );
    }
    // A situação do sensor só anda para a frente: uma amostra antiga, vinda do buffer, não a sobrescreve.
    $pdo->prepare('UPDATE mc_dns_sensor SET cluster = ?, node = ?, plataforma = ?, versao = ?, metodo = ?, intervalo = ?, ultimo_em = ?, ultimo_status = ?, ultimo_erro = ? WHERE id = ? AND ultimo_em <= ?')
        ->execute([$a['cluster'], $a['node'], $a['plataforma'], $a['versao'], $a['metodo'], $a['intervalo'], $a['ts'], $a['status'], $a['erro'], $sensor, $a['ts']]);
    $pdo->commit();
    dns_limpar($pdo, $cfg);
    responder(200, ['ok' => true, 'amostra' => $a['sample_id']]);
}

// ---------------------------------------------------------------- consultas do painel

function dns_parametro(string $nome, string $expressao): string
{
    $valor = $_GET[$nome] ?? '';
    return is_string($valor) && preg_match($expressao, $valor) ? $valor : '';
}

/** Sensores que atendem ao filtro de ambiente, cluster e nó, com a situação de cada um. */
function dns_sensores(PDO $pdo, array $cfg, array $filtro = []): array
{
    $sensores = [];
    $agora = time();
    foreach ($pdo->query('SELECT * FROM mc_dns_sensor ORDER BY ambiente, cluster, node') as $s) {
        foreach (['ambiente', 'cluster', 'node'] as $campo) {
            if (($filtro[$campo] ?? '') !== '' && $s[$campo] !== $filtro[$campo]) {
                continue 2;
            }
        }
        $silencio = $agora - (int) strtotime($s['ultimo_em'] . ' UTC');
        $tolerancia = max(60 * $cfg['inativo_minutos'], 3 * (int) $s['intervalo']);
        $s['id'] = (int) $s['id'];
        $s['situacao'] = $silencio > $tolerancia ? 'inativo' : ($s['ultimo_status'] === 'failed' ? 'falha' : 'ativo');
        $sensores[$s['id']] = $s;
    }
    return $sensores;
}

function dns_em(array $ids): string
{
    return ' IN (' . ($ids ? implode(',', array_map('intval', $ids)) : '-1') . ')';
}

function dns_linhas(PDO $pdo, string $sql, array $valores = []): array
{
    $consulta = $pdo->prepare($sql);
    $consulta->execute($valores);
    return $consulta->fetchAll();
}

/** Chave do balde de uma data 'AAAA-MM-DD HH:MM'. */
function dns_balde(string $ts, string $resolucao): string
{
    return match ($resolucao) {
        'dia' => substr($ts, 0, 10),
        'hora' => substr($ts, 0, 13),
        '5min' => substr($ts, 0, 14) . sprintf('%02d', intdiv((int) substr($ts, 14, 2), 5) * 5),
        '10min' => substr($ts, 0, 15) . '0',
        default => substr($ts, 0, 16),
    };
}

/** Todos os baldes de um intervalo, inclusive os vazios, para a série não esconder buracos de coleta. */
function dns_baldes(int $de, int $ate, string $resolucao): array
{
    $passo = ['minuto' => 60, '5min' => 300, '10min' => DNS_JANELA_DETALHE, 'hora' => 3600, 'dia' => 86400][$resolucao];
    $baldes = [];
    for ($t = intdiv($de, $passo) * $passo; $t < $ate; $t += $passo) {
        $baldes[dns_balde(gmdate('Y-m-d H:i', $t), $resolucao)] = ['t' => gmdate('Y-m-d H:i', $t), 'consultas' => 0, 'segundos' => 0.0, 'amostras' => 0, 'falhas' => 0, 'descartados' => 0, 'pacotes' => 0, 'excluidas' => 0, 'invalidas' => 0, 'limitadas' => 0, 'suspeitas' => 0];
    }
    return $baldes;
}

/**
 * Avalia as heurísticas para um domínio em um balde de tempo. Cada sinal é um
 * indício explicável, com os números que o dispararam: nenhum deles comprova
 * comprometimento.
 */
function dns_sinais(array $d, array $balde, array $cfg, ?array $base, bool $novo): array
{
    $sinais = [];
    $n = fn (float $x, int $casas = 1): string => number_format($x, $casas, ',', '.');
    $taxa = $balde['segundos'] > 0 ? $d['c'] / $balde['segundos'] : 0.0;
    if ($taxa >= $cfg['volume_qps']) {
        $sinais['volume'] = 'Volume alto: ' . $n($taxa) . ' consultas por segundo observado (limite ' . $n($cfg['volume_qps']) . ').';
    }
    if ($d['fm'] >= $cfg['fqdn_minimo'] && $d['c'] > 0 && $d['fs'] / $d['c'] >= $cfg['fqdn_razao']) {
        $sinais['fqdns'] = 'Muitos nomes distintos: até ' . $d['fm'] . ' em uma amostra, ' . $n(100 * min(1, $d['fs'] / $d['c']), 0) . '% das consultas com nome diferente.';
    }
    if ($d['mr'] >= $cfg['rotulo_longo']) {
        $sinais['longo'] = 'Subdomínio longo: rótulo de ' . $d['mr'] . ' caracteres (limite ' . $cfg['rotulo_longo'] . ').';
    }
    if ($d['en'] >= 100 * $cfg['entropia']) {
        $sinais['entropia'] = 'Subdomínio de aparência aleatória: entropia de ' . $n($d['en'] / 100, 2) . ' bits por caractere (limite ' . $n($cfg['entropia'], 2) . ').';
    }
    if ($d['tx'] >= $cfg['txt_minimo'] && $d['tx'] / max(1, $d['c']) >= $cfg['txt_razao']) {
        $sinais['txt'] = 'Consultas TXT em volume: ' . $d['tx'] . ' de ' . $d['c'] . ' consultas.';
    }
    if ($novo && $d['om'] >= $cfg['origens_novas']) {
        $sinais['novo'] = 'Domínio novo consultado por várias origens: ' . $d['om'] . ' em uma amostra, e visto pela primeira vez há menos de ' . $cfg['novo_horas'] . ' h.';
    }
    // Regularidade só pode ser avaliada quando boa parte do tempo foi observada: com amostras
    // curtas e espaçadas, qualquer domínio consultado com frequência pareceria periódico.
    $validas = $balde['amostras'] - $balde['falhas'];
    if ($balde['cobertura'] >= $cfg['beacon_cobertura'] && $validas >= $cfg['beacon_amostras'] && $d['a'] / $validas >= $cfg['beacon_presenca'] && $d['c'] / max(1, $d['a']) <= $cfg['beacon_consultas'] && $d['om'] <= 2) {
        $sinais['periodico'] = 'Consultas regulares e de baixo volume: presente em ' . $d['a'] . ' de ' . $validas . ' amostras, vindo de até ' . $d['om'] . ' origens. Compatível com sinalização periódica.';
    }
    if ($base !== null && $base['taxa'] > 0 && $d['c'] >= $cfg['crescimento_minimo'] && $taxa >= $cfg['crescimento_fator'] * $base['taxa']) {
        $sinais['crescimento'] = 'Crescimento repentino: ' . $n($taxa) . ' consultas por segundo, ' . $n($taxa / $base['taxa'], 0) . ' vezes a média do restante do período.';
    }
    return $sinais;
}

/** Volume por balde de tempo: consultas, segundos de captura, amostras, falhas e pacotes dos sensores escolhidos. */
function dns_volume(PDO $pdo, array $ids, int $de, int $ate, string $resolucao): array
{
    $em = dns_em($ids);
    $baldes = dns_baldes($de, $ate, $resolucao);
    $fina = in_array($resolucao, ['minuto', '5min', '10min'], true);
    if ($fina) {
        $linhas = dns_linhas($pdo, "SELECT SUBSTR(ts, 1, 16) b, SUM(consultas) c, SUM(duracao) s, COUNT(*) a, SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) f, SUM(descartados) d, SUM(pacotes) p, SUM(excluidas) x, SUM(invalidas) i, SUM(CASE WHEN limites LIKE '%packets%' THEN 1 ELSE 0 END) l FROM mc_dns_amostra WHERE ts >= ? AND ts < ? AND sensor $em GROUP BY SUBSTR(ts, 1, 16)", [gmdate('Y-m-d H:i:s', $de), gmdate('Y-m-d H:i:s', $ate)]);
    } else {
        $corte = $resolucao === 'dia' ? 10 : 13;
        $linhas = dns_linhas($pdo, "SELECT SUBSTR(hora, 1, $corte) b, SUM(consultas) c, SUM(segundos) s, SUM(amostras) a, SUM(falhas) f, SUM(descartados) d, SUM(pacotes) p, SUM(excluidas) x, SUM(invalidas) i, SUM(limitadas) l FROM mc_dns_hora WHERE hora >= ? AND hora <= ? AND sensor $em GROUP BY SUBSTR(hora, 1, $corte)", [gmdate('Y-m-d H', $de), gmdate('Y-m-d H', $ate - 1)]);
    }
    foreach ($linhas as $l) {
        $chave = dns_balde($l['b'] . ($fina ? '' : ':00'), $resolucao);
        if (!isset($baldes[$chave])) {
            continue;
        }
        $baldes[$chave]['consultas'] += (int) $l['c'];
        $baldes[$chave]['segundos'] += (float) $l['s'];
        $baldes[$chave]['amostras'] += (int) $l['a'];
        $baldes[$chave]['falhas'] += (int) $l['f'];
        $baldes[$chave]['descartados'] += (int) $l['d'];
        $baldes[$chave]['pacotes'] += (int) $l['p'];
        $baldes[$chave]['excluidas'] += (int) $l['x'];
        $baldes[$chave]['invalidas'] += (int) $l['i'];
        $baldes[$chave]['limitadas'] += (int) $l['l'];
    }
    return $baldes;
}

/**
 * Métricas de um intervalo para um conjunto de sensores: resumo, série de
 * volume, domínios e domínios com sinais. É a base do painel e da comparação
 * de antes e depois.
 */
function dns_metricas(PDO $pdo, array $ids, int $de, int $ate, string $resolucao, array $cfg): array
{
    $em = dns_em($ids);
    $baldes = dns_volume($pdo, $ids, $de, $ate, $resolucao);

    // Os domínios são agregados por hora: é a resolução das heurísticas, mesmo quando a série é mais fina.
    $corte = $resolucao === 'dia' ? 10 : 13;
    $horas = [];
    foreach (dns_linhas($pdo, "SELECT SUBSTR(hora, 1, $corte) b, SUM(segundos) s, SUM(amostras) a, SUM(falhas) f, COUNT(*) n FROM mc_dns_hora WHERE hora >= ? AND hora <= ? AND sensor $em GROUP BY SUBSTR(hora, 1, $corte)", [gmdate('Y-m-d H', $de), gmdate('Y-m-d H', $ate - 1)]) as $l) {
        // Cobertura: parcela das horas com dados que foi de fato capturada (cada linha de mc_dns_hora é uma hora de um sensor).
        $horas[$l['b']] = ['segundos' => (float) $l['s'], 'amostras' => (int) $l['a'], 'falhas' => (int) $l['f'], 'cobertura' => min(1.0, (float) $l['s'] / (3600 * max(1, (int) $l['n'])))];
    }
    $linhas = dns_linhas($pdo, "SELECT SUBSTR(hora, 1, $corte) b, dominio, SUM(consultas) c, SUM(amostras) a, SUM(fqdns_soma) fs, MAX(fqdns_max) fm, MAX(origens_max) om, MAX(maior_rotulo) mr, MAX(entropia) en, SUM(txt) tx FROM mc_dns_dominio WHERE hora >= ? AND hora <= ? AND sensor $em GROUP BY SUBSTR(hora, 1, $corte), dominio", [gmdate('Y-m-d H', $de), gmdate('Y-m-d H', $ate - 1)]);
    $segundos_total = array_sum(array_column($horas, 'segundos'));
    $dominios = [];
    foreach ($linhas as &$l) {
        foreach (['c', 'a', 'fs', 'fm', 'om', 'mr', 'en', 'tx'] as $campo) {
            $l[$campo] = (int) $l[$campo];
        }
        $d = &$dominios[$l['dominio']];
        $d ??= ['dominio' => $l['dominio'], 'consultas' => 0, 'fqdns_max' => 0, 'origens_max' => 0, 'maior_rotulo' => 0, 'suspeitas' => 0, 'sinais' => [], 'permitido' => dns_permitido($l['dominio'], $cfg['permitidos'])];
        $d['consultas'] += $l['c'];
        $d['fqdns_max'] = max($d['fqdns_max'], $l['fm']);
        $d['origens_max'] = max($d['origens_max'], $l['om']);
        $d['maior_rotulo'] = max($d['maior_rotulo'], $l['mr']);
        unset($d);
    }
    unset($l);

    // "Domínio novo" só faz sentido quando já existe histórico anterior ao período de comparação.
    $inicio = (string) $pdo->query('SELECT MIN(hora) FROM mc_dns_hora')->fetchColumn();
    $candidatos = [];
    foreach ($dominios as $nome => $d) {
        if ($d['origens_max'] >= $cfg['origens_novas'] && !$d['permitido']) {
            $candidatos[] = $nome;
        }
    }
    $primeiro = [];
    foreach (array_chunk($candidatos, 200) as $grupo) {
        foreach (dns_linhas($pdo, 'SELECT dominio, MIN(hora) h FROM mc_dns_dominio WHERE dominio IN (' . implode(',', array_fill(0, count($grupo), '?')) . ') GROUP BY dominio', $grupo) as $l) {
            $primeiro[$l['dominio']] = $l['h'];
        }
    }

    $suspeitas = 0;
    foreach ($linhas as $l) {
        $d = &$dominios[$l['dominio']];
        if ($d['permitido'] || !isset($horas[$l['b']])) {
            unset($d);
            continue;
        }
        $balde = $horas[$l['b']];
        $resto = $segundos_total - $balde['segundos'];
        $base = count($horas) >= 6 && $resto > 0 ? ['taxa' => ($d['consultas'] - $l['c']) / $resto] : null;
        $limite = gmdate('Y-m-d H', (int) strtotime(str_pad($l['b'], 13, ' 00') . ':00:00 UTC') - 3600 * $cfg['novo_horas']);
        $novo = isset($primeiro[$l['dominio']]) && $inicio !== '' && $inicio < $limite && $primeiro[$l['dominio']] >= $limite;
        $sinais = dns_sinais($l, $balde, $cfg, $base, $novo);
        if ($sinais) {
            $d['sinais'] += $sinais;
            $d['suspeitas'] += $l['c'];
            $suspeitas += $l['c'];
            // Na série fina, as consultas suspeitas da hora ficam no primeiro balde dela.
            foreach ($baldes as $chave => $_) {
                if (str_starts_with($chave, $l['b'])) {
                    $baldes[$chave]['suspeitas'] += $l['c'];
                    break;
                }
            }
        }
        unset($d);
    }

    $consultas = array_sum(array_column($baldes, 'consultas'));
    $segundos = array_sum(array_column($baldes, 'segundos'));
    $amostras = array_sum(array_column($baldes, 'amostras'));
    $lista = array_values($dominios);
    usort($lista, static fn (array $x, array $y): int => $y['consultas'] <=> $x['consultas'] ?: strcmp($x['dominio'], $y['dominio']));
    $com_sinais = array_values(array_filter($lista, static fn (array $d): bool => (bool) $d['sinais']));
    usort($com_sinais, static fn (array $x, array $y): int => $y['suspeitas'] <=> $x['suspeitas'] ?: strcmp($x['dominio'], $y['dominio']));
    foreach ($lista as &$d) {
        $d['qps'] = $segundos_total > 0 ? round($d['consultas'] / $segundos_total, 3) : 0;
    }
    unset($d);
    return [
        'de' => gmdate('Y-m-d H:i:s', $de),
        'ate' => gmdate('Y-m-d H:i:s', $ate),
        'resolucao' => $resolucao,
        'resumo' => [
            'consultas' => $consultas,
            'segundos' => round($segundos, 1),
            'qps' => $segundos > 0 ? round($consultas / $segundos, 3) : null,
            'por_amostra' => $amostras > 0 ? round($consultas / $amostras, 1) : null,
            'amostras' => $amostras,
            'falhas' => array_sum(array_column($baldes, 'falhas')),
            'pacotes' => array_sum(array_column($baldes, 'pacotes')),
            'descartados' => array_sum(array_column($baldes, 'descartados')),
            // Fora da contagem: sufixos internos, nomes fora do formato de nome DNS e capturas cortadas pelo limite de pacotes.
            'excluidas' => array_sum(array_column($baldes, 'excluidas')),
            'invalidas' => array_sum(array_column($baldes, 'invalidas')),
            'limitadas' => array_sum(array_column($baldes, 'limitadas')),
            'dominios' => count($dominios),
            'suspeitas' => $suspeitas,
            'dominios_suspeitos' => count($com_sinais),
            // Parcela do período que foi de fato observada, somando todos os sensores selecionados.
            'cobertura_tempo' => $ids ? round(min(1, $segundos / (count($ids) * max(1, $ate - $de))), 4) : 0,
        ],
        'serie' => array_values($baldes),
        'dominios' => array_slice($lista, 0, 50),
        'suspeitos' => array_slice($com_sinais, 0, 50),
    ];
}

/** Condições e valores do filtro de detalhes (namespace, carga, domínio e nome), a partir da URL. */
function dns_filtro_detalhe(): array
{
    $f = [
        'ns' => dns_parametro('ns', '/^(-|[a-z0-9-]{1,63})$/'),
        'pod' => dns_parametro('pod', '/^[a-z0-9.-]{1,253}$/'),
        'origem' => dns_ip($_GET['origem'] ?? null) ? $_GET['origem'] : '',
        'dominio' => dns_nome($_GET['dominio'] ?? null) ? $_GET['dominio'] : '',
        'hostname' => dns_nome($_GET['hostname'] ?? null) ? $_GET['hostname'] : '',
    ];
    $onde = '';
    $valores = [];
    foreach (['ns' => 'd.namespace', 'pod' => 'd.pod', 'origem' => 'd.origem', 'dominio' => 'd.dominio', 'hostname' => 'd.hostname'] as $chave => $coluna) {
        if ($f[$chave] !== '') {
            $onde .= " AND $coluna = ?";
            $valores[] = $chave === 'ns' && $f[$chave] === '-' ? '' : $f[$chave];
        }
    }
    return [$f, $onde, $valores];
}

function dns_janela(): array
{
    $janela = dns_parametro('janela', '/^(1h|6h|24h|7d|30d|90d)$/') ?: '24h';
    return [$janela, DNS_JANELAS[$janela][0], DNS_JANELAS[$janela][1]];
}

function dns_filtro_sensor(): array
{
    return [
        'ambiente' => dns_parametro('ambiente', DNS_RE_AMBIENTE),
        'cluster' => dns_parametro('cluster', '/^[A-Za-z0-9._-]{1,100}$/'),
        'node' => dns_parametro('node', '/^[A-Za-z0-9._-]{1,253}$/'),
    ];
}

/** Marcadores do período: os criados à mão e os controles registrados como aplicados no painel. */
function dns_marcos(PDO $pdo, string $de, string $ate): array
{
    $marcos = [];
    foreach (dns_linhas($pdo, 'SELECT id, ts, titulo, controle, ambiente FROM mc_dns_marco WHERE ts >= ? AND ts <= ? ORDER BY ts', [$de, $ate]) as $m) {
        $marcos[] = ['id' => (int) $m['id'], 'ts' => $m['ts'], 'titulo' => $m['titulo'], 'controle' => $m['controle'], 'ambiente' => $m['ambiente'], 'origem' => 'manual'];
    }
    foreach (dns_linhas($pdo, "SELECT id, atualizado_em FROM mc_item WHERE status = 'aplicado' AND id LIKE 'LS-%' AND atualizado_em >= ? AND atualizado_em <= ? ORDER BY atualizado_em", [$de, $ate]) as $m) {
        $marcos[] = ['id' => null, 'ts' => $m['atualizado_em'], 'titulo' => $m['id'] . ' registrado como aplicado', 'controle' => $m['id'], 'ambiente' => '', 'origem' => 'painel'];
    }
    usort($marcos, static fn (array $x, array $y): int => strcmp($x['ts'], $y['ts']));
    return $marcos;
}

function dns_painel(PDO $pdo): array
{
    $cfg = dns_config($pdo);
    [$janela, $segundos, $resolucao] = dns_janela();
    $filtro = dns_filtro_sensor();
    $todos = dns_sensores($pdo, $cfg);
    $sensores = dns_sensores($pdo, $cfg, $filtro);
    $ids = array_keys($sensores);
    $ate = time();
    $de = $ate - $segundos;
    $m = dns_metricas($pdo, $ids, $de, $ate, $resolucao, $cfg);
    $em = dns_em($ids);

    // Os detalhes existem só durante a retenção curta: janelas maiores usam o que houver.
    $de_detalhe = gmdate('Y-m-d H:i:s', max($de, $ate - 86400 * $cfg['retencao_detalhe']));
    $ate_txt = gmdate('Y-m-d H:i:s', $ate);
    $base = "FROM mc_dns_detalhe d JOIN mc_dns_sensor s ON s.id = d.sensor WHERE d.ts >= ? AND d.ts < ? AND d.sensor $em";
    $v = [$de_detalhe, $ate_txt];
    $rankings = [
        'hostnames' => dns_linhas($pdo, "SELECT d.hostname chave, d.dominio, SUM(d.consultas) consultas $base AND d.hostname <> '' GROUP BY d.hostname, d.dominio ORDER BY consultas DESC LIMIT 15", $v),
        'origens' => dns_linhas($pdo, "SELECT d.origem chave, s.cluster, d.namespace, d.pod, SUM(d.consultas) consultas $base AND d.origem <> '' GROUP BY d.origem, s.cluster, d.namespace, d.pod ORDER BY consultas DESC LIMIT 15", $v),
        'pods' => dns_linhas($pdo, "SELECT d.pod chave, s.cluster, d.namespace, SUM(d.consultas) consultas $base AND d.pod <> '' GROUP BY d.pod, s.cluster, d.namespace ORDER BY consultas DESC LIMIT 15", $v),
        'namespaces' => dns_linhas($pdo, "SELECT d.namespace chave, s.cluster, SUM(d.consultas) consultas $base AND d.namespace <> '' GROUP BY d.namespace, s.cluster ORDER BY consultas DESC LIMIT 15", $v),
        'nodes' => [],
        'clusters' => [],
    ];
    $por_sensor = $resolucao === 'minuto' || $resolucao === '5min'
        ? dns_linhas($pdo, "SELECT sensor, SUM(consultas) c, SUM(duracao) s FROM mc_dns_amostra WHERE ts >= ? AND ts < ? AND sensor $em GROUP BY sensor", [gmdate('Y-m-d H:i:s', $de), $ate_txt])
        : dns_linhas($pdo, "SELECT sensor, SUM(consultas) c, SUM(segundos) s FROM mc_dns_hora WHERE hora >= ? AND hora <= ? AND sensor $em GROUP BY sensor", [gmdate('Y-m-d H', $de), gmdate('Y-m-d H', $ate - 1)]);
    $clusters = [];
    foreach ($por_sensor as $l) {
        $s = $sensores[(int) $l['sensor']] ?? null;
        if ($s === null) {
            continue;
        }
        $qps = (float) $l['s'] > 0 ? round((int) $l['c'] / (float) $l['s'], 3) : null;
        $rankings['nodes'][] = ['chave' => $s['node'], 'ambiente' => $s['ambiente'], 'cluster' => $s['cluster'], 'consultas' => (int) $l['c'], 'qps' => $qps];
        $c = &$clusters[$s['ambiente'] . '|' . $s['cluster']];
        $c ??= ['chave' => $s['cluster'], 'ambiente' => $s['ambiente'], 'consultas' => 0, 'segundos' => 0.0, 'sensores' => 0];
        $c['consultas'] += (int) $l['c'];
        $c['segundos'] += (float) $l['s'];
        $c['sensores']++;
        unset($c);
    }
    foreach ($clusters as $c) {
        $rankings['clusters'][] = $c + ['qps' => $c['segundos'] > 0 ? round($c['consultas'] / $c['segundos'], 3) : null];
    }
    foreach (['nodes', 'clusters'] as $r) {
        usort($rankings[$r], static fn (array $x, array $y): int => $y['consultas'] <=> $x['consultas']);
        $rankings[$r] = array_slice($rankings[$r], 0, 15);
    }

    // Séries dos cinco domínios e das cinco cargas com mais consultas. Nas janelas curtas elas vêm dos
    // detalhes, que são somados a cada dez minutos: têm resolução própria, menor que a da série de volume.
    $res_det = $resolucao === 'minuto' || $resolucao === '5min' ? '10min' : $resolucao;
    $volume_det = $res_det === $resolucao ? null : dns_volume($pdo, $ids, $de, $ate, $res_det);
    $topo = array_slice(array_column($m['dominios'], 'dominio'), 0, 5);
    $por_dominio = array_fill_keys($topo, []);
    $corte = ['10min' => 16, 'hora' => 13, 'dia' => 10][$res_det];
    if ($topo) {
        $marcas = implode(',', array_fill(0, count($topo), '?'));
        $linhas = $corte === 16
            ? dns_linhas($pdo, "SELECT SUBSTR(d.ts, 1, 16) b, d.dominio k, SUM(d.consultas) c FROM mc_dns_detalhe d WHERE d.ts >= ? AND d.ts < ? AND d.sensor $em AND d.dominio IN ($marcas) GROUP BY SUBSTR(d.ts, 1, 16), d.dominio", array_merge($v, $topo))
            : dns_linhas($pdo, "SELECT SUBSTR(hora, 1, $corte) b, dominio k, SUM(consultas) c FROM mc_dns_dominio WHERE hora >= ? AND hora <= ? AND sensor $em AND dominio IN ($marcas) GROUP BY SUBSTR(hora, 1, $corte), dominio", array_merge([gmdate('Y-m-d H', $de), gmdate('Y-m-d H', $ate - 1)], $topo));
        foreach ($linhas as $l) {
            $chave = dns_balde($l['b'] . ($corte === 16 ? '' : ':00'), $res_det);
            $por_dominio[$l['k']][$chave] = ($por_dominio[$l['k']][$chave] ?? 0) + (int) $l['c'];
        }
    }
    $por_carga = [];
    $cargas = dns_linhas($pdo, "SELECT s.cluster, d.namespace, d.pod, CASE WHEN d.pod = '' THEN d.origem ELSE '' END ip, SUM(d.consultas) c $base AND d.origem <> '' GROUP BY s.cluster, d.namespace, d.pod, CASE WHEN d.pod = '' THEN d.origem ELSE '' END ORDER BY c DESC LIMIT 5", $v);
    $corte_carga = $corte === 10 ? 10 : ($corte === 13 ? 13 : 16);
    foreach ($cargas as $w) {
        $nome = $w['pod'] !== '' ? $w['namespace'] . '/' . $w['pod'] : $w['ip'];
        $condicao = $w['pod'] !== '' ? 'd.namespace = ? AND d.pod = ?' : "d.pod = '' AND d.origem = ?";
        $valores = array_merge($v, $w['pod'] !== '' ? [$w['namespace'], $w['pod']] : [$w['ip']], [$w['cluster']]);
        $por_carga[$nome] = [];
        foreach (dns_linhas($pdo, "SELECT SUBSTR(d.ts, 1, $corte_carga) b, SUM(d.consultas) c $base AND $condicao AND s.cluster = ? GROUP BY SUBSTR(d.ts, 1, $corte_carga)", $valores) as $l) {
            $chave = dns_balde($l['b'] . ($corte_carga === 16 ? '' : ':00'), $res_det);
            $por_carga[$nome][$chave] = ($por_carga[$nome][$chave] ?? 0) + (int) $l['c'];
        }
    }
    $baldes_det = $volume_det ?? dns_volume($pdo, $ids, $de, $ate, $res_det);
    $chaves = array_keys($baldes_det);
    $em_serie = static fn (array $mapa): array => array_map(static fn (array $pontos): array => array_map(static fn (string $k): int => $pontos[$k] ?? 0, $chaves), $mapa);

    $situacoes = array_count_values(array_column($sensores, 'situacao'));
    $fqdns = (int) dns_linhas($pdo, "SELECT COUNT(DISTINCT d.hostname) n $base AND d.hostname <> ''", $v)[0]['n'];
    $unicos = static fn (string $campo): array => array_values(array_unique(array_filter(array_column($todos, $campo), static fn (string $x): bool => $x !== '')));
    return $m + [
        'janela' => $janela,
        'filtro' => $filtro,
        'opcoes' => ['ambientes' => $unicos('ambiente'), 'clusters' => $unicos('cluster'), 'nodes' => $unicos('node')],
        'fqdns' => $fqdns,
        'detalhes_desde' => $de_detalhe,
        'detalhes_parciais' => $de_detalhe > gmdate('Y-m-d H:i:s', $de),
        'sensores' => array_values(array_map(static fn (array $s): array => array_diff_key($s, ['primeiro_em' => 1]), $sensores)),
        'situacao_sensores' => ['total' => count($sensores), 'ativos' => $situacoes['ativo'] ?? 0, 'inativos' => $situacoes['inativo'] ?? 0, 'falha' => $situacoes['falha'] ?? 0],
        'fallback' => count(array_filter($sensores, static fn (array $s): bool => $s['metodo'] !== 'psl' && $s['situacao'] !== 'inativo')),
        'rankings' => $rankings,
        'detalhe' => [
            'resolucao' => $res_det,
            'rotulos' => array_column($baldes_det, 't'),
            'segundos' => array_map(static fn (array $b): float => round($b['segundos'], 1), array_values($baldes_det)),
            'dominio' => $em_serie($por_dominio),
            'carga' => $em_serie($por_carga),
        ],
        'marcos' => dns_marcos($pdo, gmdate('Y-m-d H:i:s', $de), $ate_txt),
        'config' => $cfg,
    ];
}

/**
 * Navegação nos detalhes: cluster, nó, namespace, carga (pod ou IP), domínio e
 * nome. Devolve a divisão pelo próximo nível ainda não escolhido e, quando há um
 * domínio escolhido, todas as cargas que o consultaram.
 */
function dns_explorar(PDO $pdo): array
{
    $cfg = dns_config($pdo);
    [$janela, $segundos, $resolucao] = dns_janela();
    $resolucao = $resolucao === 'minuto' || $resolucao === '5min' ? '10min' : $resolucao;
    $filtro = dns_filtro_sensor();
    $ids = array_keys(dns_sensores($pdo, $cfg, $filtro));
    [$f, $onde, $valores] = dns_filtro_detalhe();
    $ate = time();
    $de = max($ate - $segundos, $ate - 86400 * $cfg['retencao_detalhe']);
    $base = 'FROM mc_dns_detalhe d JOIN mc_dns_sensor s ON s.id = d.sensor WHERE d.ts >= ? AND d.ts < ? AND d.sensor ' . dns_em($ids) . $onde;
    $v = array_merge([gmdate('Y-m-d H:i:s', $de), gmdate('Y-m-d H:i:s', $ate)], $valores);

    $carga = $f['pod'] !== '' || $f['origem'] !== '';
    if ($filtro['cluster'] === '' && $filtro['ambiente'] === '') {
        $nivel = 'cluster';
        $itens = dns_linhas($pdo, "SELECT s.ambiente, s.cluster chave, SUM(d.consultas) consultas $base GROUP BY s.ambiente, s.cluster ORDER BY consultas DESC LIMIT 100", $v);
    } elseif ($filtro['node'] === '' && !$carga && $f['ns'] === '') {
        $nivel = 'node';
        $itens = dns_linhas($pdo, "SELECT s.ambiente, s.cluster, s.node chave, SUM(d.consultas) consultas $base GROUP BY s.ambiente, s.cluster, s.node ORDER BY consultas DESC LIMIT 100", $v);
    } elseif ($f['ns'] === '' && !$carga) {
        $nivel = 'namespace';
        $itens = dns_linhas($pdo, "SELECT d.namespace chave, SUM(d.consultas) consultas $base GROUP BY d.namespace ORDER BY consultas DESC LIMIT 100", $v);
    } elseif (!$carga) {
        $nivel = 'carga';
        $itens = dns_linhas($pdo, "SELECT d.pod chave, CASE WHEN d.pod = '' THEN d.origem ELSE '' END origem, SUM(d.consultas) consultas $base GROUP BY d.pod, CASE WHEN d.pod = '' THEN d.origem ELSE '' END ORDER BY consultas DESC LIMIT 100", $v);
    } elseif ($f['dominio'] === '') {
        $nivel = 'dominio';
        $itens = dns_linhas($pdo, "SELECT d.dominio chave, SUM(d.consultas) consultas $base GROUP BY d.dominio ORDER BY consultas DESC LIMIT 100", $v);
    } else {
        $nivel = 'hostname';
        $itens = dns_linhas($pdo, "SELECT d.hostname chave, SUM(d.consultas) consultas, MIN(d.ts) primeiro, MAX(d.ts) ultimo $base GROUP BY d.hostname ORDER BY consultas DESC LIMIT 200", $v);
    }

    $quem = [];
    if ($f['dominio'] !== '') {
        $quem = dns_linhas($pdo, "SELECT s.ambiente, s.cluster, s.node, d.namespace, d.pod, d.origem, SUM(d.consultas) consultas, COUNT(DISTINCT d.hostname) nomes, MIN(d.ts) primeiro, MAX(d.ts) ultimo $base GROUP BY s.ambiente, s.cluster, s.node, d.namespace, d.pod, d.origem ORDER BY consultas DESC LIMIT 200", $v);
    }
    // Os segundos de captura são os dos sensores do escopo: é o tempo em que a seleção poderia ter sido vista.
    $baldes = dns_volume($pdo, $ids, $de, $ate, $resolucao);
    foreach ($baldes as &$b) {
        $b['consultas'] = 0;
    }
    unset($b);
    $corte = ['10min' => 16, 'hora' => 13, 'dia' => 10][$resolucao];
    foreach (dns_linhas($pdo, "SELECT SUBSTR(d.ts, 1, $corte) b, SUM(d.consultas) c $base GROUP BY SUBSTR(d.ts, 1, $corte)", $v) as $l) {
        $chave = dns_balde($l['b'] . ($corte === 16 ? '' : ':00'), $resolucao);
        if (isset($baldes[$chave])) {
            $baldes[$chave]['consultas'] += (int) $l['c'];
        }
    }
    return [
        'janela' => $janela, 'resolucao' => $resolucao, 'filtro' => $filtro + $f, 'nivel' => $nivel, 'itens' => $itens, 'quem' => $quem,
        'desde' => gmdate('Y-m-d H:i:s', $de),
        'serie' => array_values(array_map(static fn (array $b): array => ['t' => $b['t'], 'consultas' => $b['consultas'], 'segundos' => round($b['segundos'], 1)], $baldes)),
        'permitido' => $f['dominio'] !== '' && dns_permitido($f['dominio'], $cfg['permitidos']),
    ];
}

/** Antes e depois de um instante, com o mesmo tamanho de período dos dois lados. */
function dns_comparar(PDO $pdo): array
{
    $cfg = dns_config($pdo);
    $quando = DateTime::createFromFormat('!Y-m-d H:i:s', (string) ($_GET['ts'] ?? ''), new DateTimeZone('UTC'));
    if (!$quando) {
        erro(400, 'Informe ts no formato AAAA-MM-DD HH:MM:SS, em UTC.');
    }
    $horas = max(1, min(24 * 30, (int) ($_GET['horas'] ?? 24)));
    $ids = array_keys(dns_sensores($pdo, $cfg, dns_filtro_sensor()));
    // Arredonda para a hora cheia: os agregados são por hora.
    $meio = intdiv($quando->getTimestamp(), 3600) * 3600;
    $resolucao = $horas > 24 * 7 ? 'dia' : 'hora';
    $antes = dns_metricas($pdo, $ids, $meio - 3600 * $horas, $meio, $resolucao, $cfg);
    $depois = dns_metricas($pdo, $ids, $meio, min(time(), $meio + 3600 * $horas), $resolucao, $cfg);
    $dominios = [];
    foreach (['antes' => $antes, 'depois' => $depois] as $lado => $m) {
        foreach ($m['dominios'] as $d) {
            $dominios[$d['dominio']] ??= ['dominio' => $d['dominio'], 'antes' => 0.0, 'depois' => 0.0, 'sinais' => false];
            $dominios[$d['dominio']][$lado] = $d['qps'];
            $dominios[$d['dominio']]['sinais'] = $dominios[$d['dominio']]['sinais'] || (bool) $d['sinais'];
        }
    }
    $dominios = array_values($dominios);
    usort($dominios, static fn (array $x, array $y): int => abs($y['depois'] - $y['antes']) <=> abs($x['depois'] - $x['antes']));
    $enxuto = static fn (array $m): array => ['de' => $m['de'], 'ate' => $m['ate'], 'resumo' => $m['resumo'], 'serie' => $m['serie'], 'suspeitos' => array_slice($m['suspeitos'], 0, 10)];
    return ['momento' => gmdate('Y-m-d H:i:s', $meio), 'horas' => $horas, 'incompleto' => $meio + 3600 * $horas > time(), 'antes' => $enxuto($antes), 'depois' => $enxuto($depois), 'dominios' => array_slice($dominios, 0, 20)];
}

// ---------------------------------------------------------------- administração

function dns_ambientes(PDO $pdo): array
{
    return dns_linhas($pdo, 'SELECT a.id, a.nome, a.criado_em, a.criado_por, (SELECT COUNT(*) FROM mc_dns_sensor s WHERE s.ambiente = a.id) sensores FROM mc_dns_ambiente a ORDER BY a.id');
}

function dns_novo_token(): string
{
    return 'lsdns_' . bin2hex(random_bytes(24));
}

function dns_apagar_sensores(PDO $pdo, array $ids): void
{
    if (!$ids) {
        return;
    }
    $em = dns_em($ids);
    foreach (['mc_dns_detalhe', 'mc_dns_amostra', 'mc_dns_dominio', 'mc_dns_hora'] as $tabela) {
        $pdo->exec("DELETE FROM $tabela WHERE sensor $em");
    }
    $pdo->exec("DELETE FROM mc_dns_sensor WHERE id $em");
}

/** Rotas do painel. Chamadas só depois da autenticação do usuário e da troca da senha inicial. */
function dns_api(PDO $pdo, array $sessao, string $metodo, string $rota): never
{
    if (!dns_ativo()) {
        erro(404, 'DNS Intelligence desativado.');
    }
    dns_migrar($pdo);
    $caminho = substr($rota, strlen('/api/dns/'));

    if ($metodo === 'GET' && $caminho === 'painel') {
        responder(200, dns_painel($pdo));
    }
    if ($metodo === 'GET' && $caminho === 'explorar') {
        responder(200, dns_explorar($pdo));
    }
    if ($metodo === 'GET' && $caminho === 'comparar') {
        responder(200, dns_comparar($pdo));
    }
    if ($metodo === 'GET' && $caminho === 'ambientes') {
        responder(200, ['ambientes' => dns_ambientes($pdo)]);
    }
    if ($metodo === 'POST' && $caminho === 'ambientes') {
        $corpo = corpo_json();
        $id = is_string($corpo['id'] ?? null) ? trim($corpo['id']) : '';
        if (!preg_match(DNS_RE_AMBIENTE, $id)) {
            erro(400, 'O identificador aceita até 64 letras, números, ponto, hífen e sublinhado.');
        }
        $existe = $pdo->prepare('SELECT 1 FROM mc_dns_ambiente WHERE id = ?');
        $existe->execute([$id]);
        if ($existe->fetchColumn()) {
            erro(409, 'Já existe um ambiente com este identificador.');
        }
        $token = dns_novo_token();
        $pdo->prepare('INSERT INTO mc_dns_ambiente (id, nome, token_hash, criado_em, criado_por) VALUES (?, ?, ?, ?, ?)')
            ->execute([$id, texto($corpo['nome'] ?? '', 200), hash('sha256', $token), agora(), $sessao['usuario']]);
        // O token aparece só nesta resposta: no banco fica apenas o hash.
        responder(201, ['id' => $id, 'token' => $token]);
    }
    if (preg_match('#^ambientes/([A-Za-z0-9._-]{1,64})(/token)?$#', $caminho, $m)) {
        $existe = $pdo->prepare('SELECT 1 FROM mc_dns_ambiente WHERE id = ?');
        $existe->execute([$m[1]]);
        if (!$existe->fetchColumn()) {
            erro(404, 'Ambiente não encontrado.');
        }
        if ($metodo === 'POST' && isset($m[2])) {
            $token = dns_novo_token();
            $pdo->prepare('UPDATE mc_dns_ambiente SET token_hash = ? WHERE id = ?')->execute([hash('sha256', $token), $m[1]]);
            responder(200, ['id' => $m[1], 'token' => $token]);
        }
        if ($metodo === 'DELETE' && !isset($m[2])) {
            $ids = array_map('intval', array_column(dns_linhas($pdo, 'SELECT id FROM mc_dns_sensor WHERE ambiente = ?', [$m[1]]), 'id'));
            $pdo->beginTransaction();
            dns_apagar_sensores($pdo, $ids);
            $pdo->prepare('DELETE FROM mc_dns_marco WHERE ambiente = ?')->execute([$m[1]]);
            $pdo->prepare('DELETE FROM mc_dns_ambiente WHERE id = ?')->execute([$m[1]]);
            $pdo->commit();
            responder(200, ['ok' => true, 'sensores' => count($ids)]);
        }
    }
    if ($metodo === 'DELETE' && preg_match('#^sensores/(\d{1,9})$#', $caminho, $m)) {
        $pdo->beginTransaction();
        dns_apagar_sensores($pdo, [(int) $m[1]]);
        $pdo->commit();
        responder(200, ['ok' => true]);
    }
    if ($metodo === 'GET' && $caminho === 'config') {
        responder(200, ['config' => dns_config($pdo), 'parametros' => DNS_PARAMETROS]);
    }
    if ($metodo === 'PUT' && $caminho === 'config') {
        $cfg = dns_validar_config(corpo_json(), dns_config($pdo));
        dns_gravar_config($pdo, 'config', (string) json_encode($cfg));
        responder(200, ['config' => $cfg]);
    }
    if ($metodo === 'POST' && $caminho === 'marcos') {
        $corpo = corpo_json();
        $quando = DateTime::createFromFormat('!Y-m-d H:i:s', is_string($corpo['ts'] ?? null) ? $corpo['ts'] : '', new DateTimeZone('UTC'));
        $titulo = texto($corpo['titulo'] ?? '', 200);
        $controle = is_string($corpo['controle'] ?? null) && preg_match('/^LS-[A-Z]+-\d{3}$/', $corpo['controle']) ? $corpo['controle'] : '';
        $ambiente = is_string($corpo['ambiente'] ?? null) && preg_match(DNS_RE_AMBIENTE, $corpo['ambiente']) ? $corpo['ambiente'] : '';
        if (!$quando || ($titulo === '' && $controle === '')) {
            erro(400, 'Informe a data e a hora (UTC) e um título ou um controle.');
        }
        $pdo->prepare('INSERT INTO mc_dns_marco (ts, titulo, controle, ambiente, criado_em, criado_por) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$quando->format('Y-m-d H:i:s'), $titulo !== '' ? $titulo : $controle . ' aplicado', $controle, $ambiente, agora(), $sessao['usuario']]);
        responder(201, ['id' => (int) $pdo->lastInsertId()]);
    }
    if ($metodo === 'DELETE' && preg_match('#^marcos/(\d{1,9})$#', $caminho, $m)) {
        $pdo->prepare('DELETE FROM mc_dns_marco WHERE id = ?')->execute([(int) $m[1]]);
        responder(200, ['ok' => true]);
    }
    erro(404, 'Caminho não encontrado.');
}
