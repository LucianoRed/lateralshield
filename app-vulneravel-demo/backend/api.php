<?php

// ============================================================================
//  SERVIÇO VIZINHO DELIBERADAMENTE VULNERÁVEL — LateralShield · app-vulneravel-demo
// ----------------------------------------------------------------------------
//  "api-legada": alvo de teste que representa uma API interna legada, no estilo
//  de um servidor de aplicações Java antigo (JBoss/EAP) com o console de
//  administração exposto SEM autenticação.
//
//  Honestidade: isto NÃO é um JBoss. É um emulador em PHP. Ele NÃO reproduz o
//  protocolo de invocação, a desserialização nem nenhuma CVE específica do
//  JBoss. Ele só apresenta a MESMA SUPERFÍCIE (banner e alguns caminhos
//  conhecidos) para um scanner fingerprintar o produto, e expõe um endpoint
//  próprio — marcado abaixo — com execução remota de comando.
//
//  Para que serve: demonstrar movimentação lateral. A partir da aplicação web
//  comprometida (app-vulneravel-web), um invasor descobre este serviço vizinho
//  e executa comando nele. A contenção do LateralShield (LS-OCP-002) corta esse
//  caminho: com as NetworkPolicies aplicadas, a aplicação não alcança mais o
//  api-legada e o pivô falha.
//
//  NÃO use em produção. NÃO exponha à internet. NÃO coloque dados reais.
//  Rode apenas em um laboratório isolado e descartável.
//
//  Execução local, sem contêiner:  php -S 127.0.0.1:8081 api.php
// ============================================================================

declare(strict_types=1);

const ALI_PRODUTO = 'JBoss Application Server';
const ALI_AVISO = 'Serviço vizinho deliberadamente vulnerável (emulado). Alvo de teste do LateralShield. Não use em produção, não exponha à internet e não coloque dados reais.';

$uri = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
$rota = rtrim($uri, '/');
if ($rota === '') {
    $rota = '/';
}

// Sonda de saúde do OpenShift, sem autenticação e sem banner.
if ($rota === '/healthz') {
    header('Content-Type: text/plain');
    echo "ok\n";
    exit;
}

// Banner de app server legado, para o scanner fingerprintar o "produto".
header('X-Powered-By: Servlet 2.4; JBoss-4.2.3.GA (laboratorio)');
header('Server: Apache-Coyote/1.1');

// Status consumido pelo portal (app-vulneravel-web). Expõe, de propósito, o
// nome do produto e os caminhos legados — é assim que a aplicação comprometida
// "revela" o serviço vizinho a quem a inspeciona.
if ($rota === '/status') {
    header('Content-Type: application/json');
    echo json_encode([
        'servico' => 'api-legada',
        'produto' => ALI_PRODUTO,
        'versao' => '4.2.3.GA',
        'estado' => 'no ar',
        'console' => '/console/executar',
        'aviso' => ALI_AVISO,
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
    exit;
}

// Superfícies legadas conhecidas, só para a fase de detecção dos scanners. Não
// têm função: devolvem uma página que parece o console antigo.
$superficies = ['/jmx-console', '/web-console', '/invoker/JMXInvokerServlet', '/invoker/EJBInvokerServlet'];
if (in_array($rota, $superficies, true)) {
    echo pagina('Console ' . $rota, '<p>Welcome to JBoss AS</p>'
        . '<p class="muted">Console de administração legado. Nesta demonstração a superfície existe só para ser fingerprintada; '
        . 'a execução de comando fica no endpoint <code>/console/executar</code>.</p>');
    exit;
}

// ----------------------------------------------------------------------------
// VULNERÁVEL DE PROPÓSITO: execução remota de comando SEM autenticação.
// Representa o endpoint de administração de um app server legado que ficou
// exposto na rede interna sem senha. A entrada vai direto para o shell.
// Não escreva código assim em uma aplicação de verdade.
// ----------------------------------------------------------------------------
if ($rota === '/console/executar') {
    $cmd = (string) ($_REQUEST['cmd'] ?? '');
    header('Content-Type: text/plain; charset=UTF-8');
    if ($cmd === '') {
        echo "Console de administração do " . ALI_PRODUTO . ".\n";
        echo "Informe o parâmetro 'cmd'.\n";
        exit;
    }
    echo (string) shell_exec($cmd . ' 2>&1');
    exit;
}

// Página inicial, com cara de servidor de aplicações legado.
echo pagina('Bem-vindo', '<p>Welcome to ' . h(ALI_PRODUTO) . '</p>'
    . '<p class="muted">Serviço interno legado (emulado para laboratório). '
    . 'Endpoints: <code>/status</code>, <code>/jmx-console</code>, <code>/console/executar</code>.</p>');

/** Escapa texto para HTML. */
function h(?string $texto): string
{
    return htmlspecialchars((string) $texto, ENT_QUOTES, 'UTF-8');
}

/** Página HTML mínima, com o aviso de laboratório em destaque. */
function pagina(string $titulo, string $corpo): string
{
    return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'
        . '<title>' . h($titulo) . ' · api-legada</title>'
        . '<style>body{font-family:system-ui,Arial,sans-serif;margin:0;color:#151515;background:#f5f5f5}'
        . '.aviso{background:#B30000;color:#fff;padding:8px 16px;font-size:13px;font-weight:700;text-align:center}'
        . 'main{max-width:760px;margin:24px auto;padding:0 16px}code{background:#eee;padding:1px 5px;border-radius:4px}'
        . '.muted{color:#8a8a8a;font-size:13px}h1{font-size:22px}</style></head><body>'
        . '<div class="aviso">⚠ SERVIÇO VIZINHO DELIBERADAMENTE VULNERÁVEL (emulado) — alvo de teste. Não use em produção nem exponha à internet.</div>'
        . '<main><h1>api-legada — ' . h(ALI_PRODUTO) . '</h1>' . $corpo . '</main></body></html>';
}
