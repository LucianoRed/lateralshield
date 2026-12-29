<?php
// Mission Control do LateralShield: lista de CVEs críticas instalada pela página.
//
// A lista do dia em que o manifesto foi gerado vem em data-crise.js. Este arquivo
// recebe uma lista mais nova, a que o projeto publica em mission-control/cves-criticas.json,
// valida cada campo e a guarda no banco. Vale sempre a mais recente das duas.
//
// Quem baixa a lista é o navegador, ou uma pessoa: o servidor não acessa a internet.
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

/** PUT /api/cves: instala uma lista. Os registros das CVEs não são tocados. */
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
    $lista = cve_validar($entrada);
    $atual = cve_dados($pdo)['mitigacao']['gerada'];
    if ($lista['gerada'] < $atual) {
        erro(409, "A lista enviada é de {$lista['gerada']} e a lista em uso é mais nova, de $atual. Nada foi alterado.", 'lista_antiga');
    }
    $pdo->prepare('REPLACE INTO mc_cves (id, gerada, conteudo, atualizado_em, atualizado_por) VALUES (1, ?, ?, ?, ?)')
        ->execute([$lista['gerada'], json_encode($lista, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), agora(), $usuario]);
    responder(200, cve_instalada($pdo) ?? []);
}
