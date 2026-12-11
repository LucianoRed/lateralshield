---
id: LS-GER-003
titulo: Bloquear com o ModSecurity requisições POST com conteúdo parecido com comandos de shell
tecnologia: geral
pilar: conter
beneficio: alto
impacto: alto
esforco: medio
justificativa: Opcional. Só com incidente em andamento ou recente, ou com exploração ativa de uma falha para a qual ainda não há regra específica. Fora desses casos o benefício é baixo e o controle não se aplica
versoes: Apache httpd 2.4 com ModSecurity 2.9 do RHEL 8 e 9 ou do Red Hat JBoss Core Services, à frente de qualquer aplicação HTTP (exemplos com JBoss EAP 5.x a 8.x)
status: rascunho
---

# LS-GER-003 — Bloquear com o ModSecurity requisições POST com conteúdo parecido com comandos de shell

## Problema

Quando uma aplicação web, em JBoss EAP ou em qualquer outra tecnologia, é explorada para executar comandos no servidor, o comando costuma chegar dentro da própria requisição, em um campo enviado por POST. Enquanto a falha não é localizada, o invasor continua usando o mesmo caminho: para manter o acesso, para trazer ferramentas e para alcançar os servidores vizinhos.

O [LS-GER-002](LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md) fecha esse caminho com uma regra específica, mas exige saber exatamente o que negar: caminho, método ou parâmetro. No começo de um incidente essa informação ainda não existe, e a análise leva horas ou dias.

O filtro está no Apache httpd, e não na aplicação: por isso o controle fica na categoria geral e vale para qualquer tecnologia atrás do proxy. Os exemplos usam o JBoss EAP.

Este controle é **opcional**. Ele não faz parte da linha de base do catálogo: entra só quando há um incidente em andamento ou recente, ou a exploração ativa de uma falha para a qual ainda não há regra específica. Sem esse motivo, registre o controle como "não se aplica".

## Benefício

O proxy passa a negar e a registrar as requisições POST cujos campos têm conteúdo parecido com um comando de shell, antes que cheguem à aplicação. O invasor perde o caminho mais direto para executar comandos enquanto a falha é localizada, e a equipe ganha tempo para escrever a regra específica do LS-GER-002 ou corrigir a aplicação.

Para a operação, cada tentativa vira um registro com a origem, o caminho pedido e o nome do campo que carregava o conteúdo. É a informação que faltava para localizar a falha.

O benefício depende da situação do ambiente, e é isso que torna o controle opcional:

| Situação | Benefício | O que fazer |
|---|---|---|
| Incidente em andamento ou recente, com execução de comandos pela aplicação | Alto | Aplicar, restrito à aplicação atacada |
| Falha explorada ativamente, ainda sem regra específica | Alto | Aplicar até a regra do LS-GER-002 ou a correção ficarem prontas |
| Sem incidente e sem falha conhecida | Baixo | Não aplicar: o risco de barrar uso legítimo supera o ganho |

```mermaid
flowchart TB
    subgraph antes["Antes: o conteúdo da requisição chega inteiro à aplicação"]
        direction LR
        inv1(["Invasor"]) -->|"POST com comando em um campo"| px1["Apache httpd"]
        px1 -->|"repassa tudo"| app1["Aplicação explorada"]
    end

    subgraph depois["Depois: o proxy nega o que se parece com comando de shell"]
        direction LR
        inv2(["Invasor"]) -->|"POST com comando em um campo"| px2["Apache httpd com ModSecurity"]
        px2 -. "negado e registrado" .-> app2["Aplicação explorada"]
        usu2(["Usuário"]) -->|"POST comum"| px2
        px2 -->|"uso legítimo"| app2
    end
```

O controle não corrige a falha, e uma regra que reconhece um padrão de texto pode ser contornada (ver os limites em **Impacto operacional**). Ele reduz o que o invasor consegue fazer pelo caminho mais simples, e não substitui a correção.

## Pré-requisitos

- **Motivo registrado.** O incidente ou a falha que justifica o controle, o responsável pela regra e a data em que ela será revista. É a justificativa exigida pela [metodologia](../../docs/metodologia.md#controles-opcionais) para um controle de impacto alto.
- **Apache httpd 2.4 à frente da aplicação**, do RHEL (`httpd`) ou do Red Hat JBoss Core Services, e como único caminho até ela: é o passo 1 do [LS-GER-002](LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md). Quem alcança a aplicação sem passar pelo proxy não é filtrado.
- O pacote `mod_security`, disponível no repositório AppStream do RHEL 8 e 9 e incluído no JBoss Core Services.
- **Saber como a aplicação recebe dados**: formulários, JSON ou XML, o tamanho dos maiores envios e se há campos que recebem texto técnico de forma legítima (scripts, comandos, trechos de configuração).
- Logs do servidor do proxy chegando ao destino central ([LS-RHEL-002](../rhel/LS-RHEL-002-syslog-central.md)).
- Acesso root ao servidor do proxy.

## Avaliação

No servidor do proxy, veja se o ModSecurity está carregado, em que modo e com quais limites e regras:

```bash
httpd -M 2>/dev/null | grep -E 'proxy_module|security2_module'
rpm -q mod_security mod_security_crs
grep -rsnE '^\s*(SecRuleEngine|SecRequestBodyAccess|SecRequestBodyLimit|SecRequestBodyNoFilesLimit|SecRule .*ARGS)' /etc/httpd/conf.d /etc/httpd/modsecurity.d
```

- `security2_module` ausente: o proxy não inspeciona o conteúdo das requisições.
- `SecRuleEngine DetectionOnly`: o ModSecurity registra, mas não bloqueia.
- Nenhuma `SecRule` sobre `ARGS` ou `ARGS_POST`: não há filtro de conteúdo.

Veja também quais caminhos recebem POST, para limitar a regra ao que precisa dela. O comando vale para os formatos `common` e `combined` do log de acesso:

```bash
awk '$6 == "\"POST" {print $7}' /var/log/httpd/access_log | cut -d'?' -f1 | sort | uniq -c | sort -rn | head -20
```

Como interpretar:

- **Sem incidente e sem falha explorada:** a ausência do filtro não é exposição. Registre o controle como "não se aplica".
- **Com incidente ou falha explorada, e sem filtro de conteúdo:** **exposto**.

No JBoss Core Services, o httpd fica em outro diretório: use o `httpd` e o diretório de configuração da instalação do produto.

## Implementação

**1. Confirme que o proxy é o único caminho até a aplicação.** É o passo 1 do [LS-GER-002](LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md). Sem ele, a regra protege só quem chega pelo proxy.

**2. Instale apenas o módulo.**

```bash
dnf install mod_security
```

O pacote já vem com `SecRuleEngine On` em `/etc/httpd/conf.d/mod_security.conf`. Com isso, o próprio módulo passa a recusar requisições assim que o httpd é recarregado, antes de qualquer regra deste controle: corpo acima de 131.072 bytes sem contar arquivos (`SecRequestBodyNoFilesLimit`) recebe `413`, e corpo malformado recebe `400`. Em um servidor que ainda não usava o ModSecurity, troque para observação **antes** de recarregar:

```apache
SecRuleEngine DetectionOnly
```

Se o servidor já usa o ModSecurity com `SecRuleEngine On`, por exemplo com as regras do LS-GER-002, não mude esse valor: a regra abaixo tem a própria forma de observar.

**3. Crie a regra, em observação.** Crie `/etc/httpd/modsecurity.d/local_rules/ls-ger-003.conf`, trocando `/aplicacao/` pelo caminho da aplicação atacada:

```apache
# LS-GER-003: POST com conteúdo parecido com comando de shell em /aplicacao/
# Motivo: <incidente ou falha>. Dono: <time>. Revisar em: <data>.
SecRule REQUEST_METHOD "@streq POST" \
    "id:10701,phase:2,t:none,pass,log,auditlog,\
    msg:'LS-GER-003 conteudo parecido com comando de shell',\
    logdata:'%{MATCHED_VAR_NAME}',tag:'lateralshield',chain"
    SecRule REQUEST_FILENAME "@beginsWith /aplicacao/" "t:none,t:normalizePath,chain"
        SecRule ARGS_POST "@rx (?:(?:[;|&`]|\$\()\s*(?:/(?:usr/)?s?bin/)?(?:(?:ba|da|k|z)?sh|cat|curl|wget|nc(?:at)?|chmod|whoami|uname)\b|/bin/(?:ba|da|k|z)?sh\b|/dev/(?:tcp|udp)/)" \
            "t:none,t:urlDecodeUni,t:lowercase"
```

O que a regra reconhece no valor de um campo:

- um separador de comandos (`;`, `|`, `&`), uma crase ou `$(`, seguido do nome de um interpretador ou de um programa comum de linha de comando;
- o caminho de um interpretador de shell, como `/bin/sh`;
- os dispositivos de rede `/dev/tcp/` e `/dev/udp/`.

Como ler e ajustar:

- `pass` deixa a requisição seguir e apenas registra. É o modo de observação desta regra, e funciona mesmo com `SecRuleEngine On`.
- `ARGS_POST` são os campos de formulário enviados no corpo, nos formatos `application/x-www-form-urlencoded` e `multipart/form-data`. O que fica de fora está em **Impacto operacional**.
- A segunda linha limita a regra a um caminho. Para valer em todas as aplicações atrás do proxy, remova essa linha. O risco de barrar uso legítimo cresce junto.
- A lista de programas é um exemplo. Ajuste ao que foi visto no incidente e evite nomes curtos que também são palavras ou nomes de campo, como `id` e `ls`.
- `logdata` grava só o nome do campo, e não o conteúdo, no log de erros.
- Use um `id` entre 1 e 99.999, faixa reservada para regras locais, e não repita identificadores.
- Mantenha no comentário o motivo, o dono e a data de revisão. É o que permite remover a regra depois.

**Se a aplicação recebe JSON,** os campos só são inspecionados com duas mudanças: uma regra que liga o processador de JSON, que o pacote do RHEL não traz, e a variável `ARGS` no lugar de `ARGS_POST`:

```apache
SecRule REQUEST_HEADERS:Content-Type "@beginsWith application/json" \
    "id:10700,phase:1,t:none,t:lowercase,pass,nolog,ctl:requestBodyProcessor=JSON"
```

Com `ARGS`, a regra passa a olhar também os parâmetros do endereço das requisições POST.

O pacote `mod_security_crs` traz um conjunto completo de regras genéricas. Ele não faz parte deste controle, pelos motivos descritos no LS-GER-002: este controle é uma regra só, com dono e prazo.

**4. Confira a sintaxe e recarregue.**

```bash
apachectl configtest && systemctl reload httpd
```

**5. Observe.** Cada requisição que casaria com a regra gera uma linha `ModSecurity: Warning.` no log de erros do httpd, e a requisição passa:

```bash
grep 'ModSecurity: Warning' /var/log/httpd/error_log | grep 'LS-GER-003'
```

O campo `[data "ARGS_POST:<campo>"]` diz qual campo casou, e `[uri]`, o caminho. O que for uso legítimo corrige a regra: restrinja o caminho ou retire o programa da lista.

**6. Bloqueie.** Na regra, troque `pass` por `deny,status:403`. Se o servidor estava em `SecRuleEngine DetectionOnly`, volte para `SecRuleEngine On`. Depois, confira a sintaxe e recarregue.

Com um incidente em andamento pode não haver tempo para observar. Pular a observação é uma decisão de quem conduz a resposta e deve ficar registrada. Nesse caso, mantenha a regra restrita ao caminho da aplicação atacada.

O comportamento descrito aqui foi conferido em contêiner de laboratório com o `httpd` 2.4.62 e o `mod_security` 2.9.6 do RHEL 9, sem aplicação atrás do proxy. No RHEL 8 e no JBoss Core Services, confira os caminhos e os limites antes de aplicar.

## Validação

A partir de uma estação, pelo endereço do proxy, envie um campo de teste inofensivo que casa com a regra e outro que não casa:

```bash
curl -s -o /dev/null -w '%{http_code}\n' --data-urlencode 'campo=teste; cat /etc/hostname' https://<proxy>/aplicacao/<caminho>
curl -s -o /dev/null -w '%{http_code}\n' --data-urlencode 'campo=pedido 123; entregar na portaria' https://<proxy>/aplicacao/<caminho>
```

- Em bloqueio, a primeira deve devolver `403`. A segunda, o código que a aplicação devolve normalmente.
- Em observação, as duas devolvem o código normal, e a primeira gera a linha `ModSecurity: Warning.` no log de erros.
- Repita a primeira para um caminho fora de `/aplicacao/`: a regra não deve agir.
- Confirme com os usuários que as funções em uso continuam funcionando, incluindo envio de arquivos, formulários longos, rotinas mensais e integrações.

No log de erros do httpd, o bloqueio aparece como `ModSecurity: Access denied with code 403 (phase 2)`, com `[id "10701"]`, a mensagem `LS-GER-003 conteudo parecido com comando de shell` e a tag `lateralshield`.

## Reversão

Para voltar a regra à observação sem removê-la, troque `deny,status:403` por `pass` e recarregue. Para remover o controle:

```bash
rm /etc/httpd/modsecurity.d/local_rules/ls-ger-003.conf
apachectl configtest && systemctl reload httpd
```

Se o ModSecurity foi instalado só para este controle, e nenhuma outra regra depende dele, o `dnf remove mod_security` devolve o proxy ao estado anterior. Nenhuma das reversões exige reiniciar a aplicação.

Este controle é temporário por natureza. Remova a regra quando o incidente estiver encerrado e a falha, corrigida ou coberta por uma regra específica do LS-GER-002.

## Impacto operacional

O impacto é **alto**, e é o motivo de o controle ser opcional.

- **Uso legítimo bloqueado.** É o risco principal, e é provável em qualquer aplicação que receba texto técnico: chamados de suporte, base de conhecimento, editores de conteúdo, agendadores de tarefas e telas de administração. No teste em laboratório, um campo de texto com a frase "rodei no terminal: ps aux | sh" foi bloqueado.
- **O módulo muda o comportamento do proxy antes de qualquer regra.** Com a configuração padrão do pacote e `SecRuleEngine On`, corpo de requisição acima de 131.072 bytes sem contar arquivos é recusado com `413`, e o limite com arquivos é de 13.107.200 bytes. Formulários longos e envios grandes param de funcionar até os limites serem ajustados. Em `DetectionOnly`, esses limites não recusam a requisição.
- **Inspeção tem custo.** O ModSecurity guarda o corpo de cada requisição para inspecionar, o que aumenta o uso de memória e o tempo de resposta do proxy.
- **O filtro não vê tudo.** A regra não inspeciona corpo em JSON (sem a mudança descrita na implementação), em XML ou em outros formatos, como objetos Java serializados; não inspeciona o conteúdo de arquivos enviados, os cabeçalhos nem os parâmetros do endereço. Uma requisição sem bloqueio não é uma requisição segura.
- **Padrão de texto pode ser contornado.** A regra reconhece as formas mais diretas de um comando. Variações de formato e de codificação passam. Por isso o controle compra tempo, e não substitui a regra específica nem a correção.
- **Cada regra é uma dívida registrada.** Sem dono e sem data de revisão, um filtro genérico vira configuração que ninguém ousa remover e que barra uso legítimo de tempos em tempos.
- **O proxy precisa de manutenção.** O httpd e o ModSecurity também recebem correções de segurança.

## Detecção

Cada requisição que casa com a regra gera um registro no log de erros do servidor do proxy:

- em observação: `ModSecurity: Warning. Pattern match`;
- em bloqueio: `ModSecurity: Access denied with code 403 (phase 2). Pattern match`.

Os dois trazem o endereço do cliente, `[id "10701"]`, a mensagem `LS-GER-003 conteudo parecido com comando de shell`, a tag `lateralshield`, o nome do campo em `[data]` e o caminho em `[uri]`. A requisição completa fica em `/var/log/httpd/modsec_audit.log`.

Esses arquivos precisam chegar ao destino central, pelo encaminhamento do [LS-RHEL-002](../rhel/LS-RHEL-002-syslog-central.md). O rsyslog pode lê-los com o módulo `imfile`, da mesma forma que o [LS-JBOSS-004](../jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md) faz com o log do JBoss. O log de auditoria do ModSecurity guarda o conteúdo das requisições, que pode incluir dados pessoais e credenciais: restrinja o acesso a ele também no destino.

Como tratar os alertas:

- **Registro com origem na rede interna:** alta prioridade. Um servidor ou estação de dentro enviando comandos a uma aplicação é, quase sempre, movimentação lateral.
- **Registros repetidos no mesmo caminho e no mesmo campo:** provável ponto de entrada. Use o caminho e o campo para escrever a regra específica do [LS-GER-002](LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md).
- **Execução de programas pelo usuário da aplicação sem registro correspondente no proxy** (no JBoss EAP, registrada pelo [LS-JBOSS-003](../jboss-eap/LS-JBOSS-003-auditoria-de-processos.md)): o invasor usa um caminho que o filtro não vê.

A ausência de registros não comprova que a aplicação deixou de ser explorada. Durante um incidente em andamento, veja a recomendação [Proteger a aplicação vulnerável com um proxy reverso](../../docs/recomendacoes-para-incidentes.md#proteger-a-aplicação-vulnerável-com-um-proxy-reverso).

## Referências

- ModSecurity Reference Manual, versão 2.x: `SecRule`, `SecRuleEngine`, `SecRequestBodyLimit`, `SecRequestBodyNoFilesLimit`, as variáveis `ARGS`, `ARGS_POST` e `REQUEST_FILENAME`, as ações `chain`, `pass`, `deny`, `logdata` e `ctl:requestBodyProcessor`, transformações e faixas de identificadores de regras.
- [Red Hat JBoss Core Services — ModSecurity Guide](https://docs.redhat.com/en/documentation/red_hat_jboss_core_services/2.4.57/html-single/red_hat_jboss_core_services_modsecurity_guide/red_hat_jboss_core_services_modsecurity_guide).
- Documentação do Apache HTTP Server 2.4: `mod_proxy` e `mod_log_config` (formatos `common` e `combined`).
- Documentação do RHEL: *Deploying web servers and reverse proxies* (Setting up the Apache HTTP web server).
