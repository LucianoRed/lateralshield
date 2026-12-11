---
id: LS-GER-002
titulo: Bloquear no Apache httpd as requisições que alcançam falhas de aplicações sem correção
tecnologia: geral
pilar: conter
beneficio: alto
impacto: medio
esforco: medio
versoes: Apache httpd 2.4 do RHEL 8 e 9 ou do Red Hat JBoss Core Services, à frente de qualquer aplicação HTTP (exemplos com JBoss EAP 5.x a 8.x)
status: rascunho
---

# LS-GER-002 — Bloquear no Apache httpd as requisições que alcançam falhas de aplicações sem correção

## Problema

Todo ambiente antigo tem aplicações que ninguém consegue atualizar: o código-fonte se perdeu, o fornecedor deixou de existir, a versão do servidor de aplicação saiu de suporte ou a homologação leva meses. É comum em JBoss EAP, mas vale para qualquer aplicação web: Tomcat do JBoss Web Server, PHP, Node.js, Python ou um produto de terceiros publicado em servidor RHEL ou no OpenShift. Quando uma falha é descoberta em uma delas, por um boletim, um teste de invasão ou um incidente, a correção não chega a tempo. Às vezes não chega nunca.

Enquanto isso, a falha continua alcançável por qualquer um que chegue à porta da aplicação. Isso inclui a internet e também **qualquer servidor vizinho já invadido**: em muitos ambientes existe um Apache httpd na frente, mas o servidor da aplicação continua escutando direto na rede, e quem está do lado de dentro fala com ele sem passar pelo proxy.

O controle fica na categoria geral porque o filtro está no Apache httpd, e não na aplicação: a mesma regra protege qualquer tecnologia que esteja atrás dele. Os exemplos usam o JBoss EAP, onde o caso é mais frequente.

Este controle só se aplica onde existe esse tipo de aplicação. A decisão depende de um levantamento feito com o cliente: quais aplicações têm dificuldade para serem atualizadas e quais falhas ou incidentes já foram registrados nelas.

## Benefício

A requisição que alcança a falha é negada no proxy, antes de chegar à aplicação, e fica registrada. A aplicação continua vulnerável, mas deixa de ser explorável pelo caminho conhecido: é uma correção virtual, que compra o tempo necessário para corrigir, migrar ou aposentar o sistema.

Para a operação, cada tentativa vira um registro com a origem e a regra que a barrou. Uma tentativa vinda de dentro da rede é um sinal de movimentação lateral de alta qualidade.

```mermaid
flowchart TB
    subgraph antes["Antes: a falha é alcançável de qualquer ponto da rede"]
        direction LR
        inv1(["Invasor na internet"]) --> px1["Apache httpd"]
        px1 -->|"repassa tudo"| app1["Aplicação com falha conhecida"]
        viz1(["Servidor vizinho invadido"]) -->|"direto na porta da aplicação"| app1
    end

    subgraph depois["Depois: só o proxy fala com a aplicação, e ele nega o que alcança a falha"]
        direction LR
        inv2(["Invasor na internet"]) --> px2["Apache httpd com regra"]
        viz2(["Servidor vizinho invadido"]) --> px2
        px2 -. "negado e registrado" .-> app2["Aplicação com falha conhecida"]
        px2 -->|"uso legítimo"| app2
    end
```

O controle não corrige a falha nem protege caminhos que não passam pelo proxy (ver os limites em **Impacto operacional**).

## Pré-requisitos

- **Levantamento com o cliente.** Lista das aplicações que não podem ser atualizadas no curto prazo e, para cada uma, as falhas conhecidas e os incidentes já ocorridos. Sem aplicação nessa situação, registre o controle como "não se aplica".
- **Saber exatamente o que negar.** Caminho, método ou parâmetro que alcança a falha, tirado do boletim do fabricante, do relatório do teste de invasão ou da análise do incidente. Regra escrita sem essa informação bloqueia uso legítimo ou não bloqueia nada.
- **Apache httpd 2.4 à frente da aplicação**, do RHEL (`httpd`) ou do Red Hat JBoss Core Services. Se a aplicação é acessada diretamente, é preciso antes publicá-la pelo httpd, o que é um trabalho maior do que este controle. Para uma aplicação que roda no OpenShift, o [proxy de emergência](../../proxy-de-emergencia/README.md) do projeto coloca esse httpd entre o Service e os pods, como medida temporária.
- Para inspecionar o conteúdo da requisição: o pacote `mod_security`, disponível no repositório AppStream do RHEL 8 e 9 e incluído no JBoss Core Services.
- Logs do servidor do proxy chegando ao destino central ([LS-RHEL-002](../rhel/LS-RHEL-002-syslog-central.md)).
- Acesso root ao servidor do proxy e, se a aplicação estiver em outro servidor, também a ele.

## Avaliação

No servidor do proxy, veja quais módulos estão carregados e quais regras já existem:

```bash
httpd -M 2>/dev/null | grep -E 'proxy_module|rewrite_module|security2_module'
rpm -q mod_security mod_security_crs
grep -rsnE '^\s*(SecRuleEngine|SecRule |RewriteRule|ProxyPass |<Location)' /etc/httpd/conf /etc/httpd/conf.d /etc/httpd/modsecurity.d
```

- Nenhuma regra para os caminhos das aplicações do levantamento: a falha conhecida está alcançável, **exposto**.
- `SecRuleEngine DetectionOnly`: o ModSecurity registra, mas não bloqueia.
- `security2_module` ausente: só é possível negar por caminho, método e parâmetro simples.

No JBoss Core Services, o httpd fica em outro diretório: use o `httpd` e o diretório de configuração da instalação do produto.

No servidor da aplicação, veja se ela é alcançável sem passar pelo proxy. Para o JBoss EAP:

```bash
ss -tlnp | grep java
```

Para outra tecnologia, troque `java` pelo nome do processo da aplicação. Porta de aplicação (no JBoss, 8080, 8443 ou a porta AJP 8009) escutando em `0.0.0.0`, `*`, `[::]` ou em um IP de rede só é aceitável se o firewall do host limitar a origem ao proxy. Confirme a partir de outro servidor da rede, que não seja o proxy:

```bash
curl -s -o /dev/null -w '%{http_code}\n' --max-time 5 http://<servidor-da-aplicacao>:<porta>/
```

Qualquer resposta HTTP indica que o proxy pode ser contornado: **exposto**, mesmo com as regras no lugar.

## Implementação

**1. Faça do proxy o único caminho até a aplicação.**

- Proxy e aplicação no mesmo servidor: faça a aplicação escutar só em `127.0.0.1` e aponte o proxy para esse endereço. No JBoss EAP, é a interface pública (parâmetro `-b` ou propriedade `jboss.bind.address`); em outras tecnologias, a opção equivalente de endereço de escuta.
- Em servidores diferentes: no firewall do servidor da aplicação, aceite as portas da aplicação apenas do endereço do proxy. O [LS-RHEL-008](../rhel/LS-RHEL-008-firewalld-somente-o-necessario.md) traz o procedimento.
- No OpenShift: os pods da aplicação aceitam a porta só dos pods do proxy, com uma `NetworkPolicy` ([LS-GER-001](LS-GER-001-isolar-namespaces-com-uma-networkpolicy.md) e [LS-OCP-002](../openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)).

Sem este passo, as regras abaixo protegem só quem chega pelo proxy.

**2. Negue o que não é usado, por caminho.** É a regra mais simples e a mais difícil de contornar. Crie `/etc/httpd/conf.d/ls-ger-002.conf`, trocando os caminhos pelos do levantamento:

```apache
# LS-GER-002: caminhos da aplicação que não devem ser alcançados
<LocationMatch "^/aplicacao/(console|relatorios/exportar)">
    Require all denied
</LocationMatch>
```

Use esta forma sempre que a parte vulnerável não fizer falta: console esquecido, tela de administração, funcionalidade aposentada.

**3. Negue por método ou por parâmetro, com `mod_rewrite`,** quando o caminho está em uso e a falha depende de como ele é chamado:

```apache
# LS-GER-002: método e parâmetro que alcançam a falha
RewriteEngine On
RewriteCond %{REQUEST_METHOD} ^(PUT|DELETE)$ [OR]
RewriteCond %{QUERY_STRING} (^|&)modo=depuracao(&|$) [NC]
RewriteRule ^/aplicacao/ - [F,L]
```

Dois cuidados:

- As diretivas do `mod_rewrite` escritas fora de um `<VirtualHost>` não valem dentro dele. Se a aplicação é publicada por um `<VirtualHost>`, coloque o bloco dentro dele.
- A condição sobre `QUERY_STRING` compara o texto como ele chega. O mesmo parâmetro escrito com codificação por porcentagem não casa com a regra e passa. Para negar por método, o `mod_rewrite` basta. Para negar por valor de parâmetro, prefira o ModSecurity do próximo passo.

**4. Inspecione o conteúdo com o ModSecurity** quando a falha depende do valor de um parâmetro ou do corpo da requisição.

Instale apenas o módulo:

```bash
dnf install mod_security
```

O pacote já vem com `SecRuleEngine On` em `/etc/httpd/conf.d/mod_security.conf`. Em um servidor que ainda não usava o ModSecurity, troque para observação **antes** de recarregar o httpd:

```apache
SecRuleEngine DetectionOnly
```

Crie `/etc/httpd/modsecurity.d/local_rules/ls-ger-002.conf`. O exemplo aceita, no parâmetro `formato` de `/aplicacao/importar`, apenas os valores legítimos, e nega qualquer outro:

```apache
# LS-GER-002: correção virtual da falha <referência> na aplicação <nome>
# O parâmetro "formato" de /aplicacao/importar só aceita os valores legítimos.
SecRule REQUEST_FILENAME "@beginsWith /aplicacao/importar" \
    "id:10601,phase:2,t:none,t:urlDecodeUni,t:lowercase,deny,status:403,log,auditlog,\
    msg:'LS-GER-002 requisicao bloqueada',tag:'lateralshield',chain"
    SecRule ARGS:formato "!@rx ^(csv|xml)$" "t:none,t:urlDecodeUni,t:lowercase"
```

- Escreva a regra pelo que é **permitido** (os valores legítimos), e não tentando reconhecer o ataque. Uma lista do que é aceito não depende de adivinhar variações.
- `ARGS` cobre os parâmetros do endereço e os do corpo de um formulário.
- Use um `id` entre 1 e 99.999, faixa reservada para regras locais, e não repita identificadores.
- Mantenha no comentário a referência da falha e o nome da aplicação. É o que permite remover a regra no dia em que a correção sair.

O pacote `mod_security_crs` traz um conjunto de regras genéricas. Ele não faz parte deste controle: ao ser instalado, as regras entram em vigor de imediato e, com `SecRuleEngine On`, passam a bloquear. Em aplicações antigas isso costuma barrar uso legítimo. Se for adotá-lo, faça em observação e como um projeto à parte.

Quando ainda não se sabe o que negar, como no começo de um incidente, o [LS-GER-003](LS-GER-003-filtro-de-conteudo-com-modsecurity.md) traz um filtro genérico de conteúdo. É um controle opcional, de impacto alto, que compra tempo até a regra específica ficar pronta.

**5. Confira a sintaxe e recarregue.**

```bash
apachectl configtest && systemctl reload httpd
```

**6. Observe e depois bloqueie.** Com `SecRuleEngine DetectionOnly`, cada requisição que casaria com a regra gera uma linha `ModSecurity: Warning.` no log de erros do httpd, e a requisição passa. Acompanhe por um ciclo completo de uso da aplicação:

```bash
grep 'ModSecurity: Warning' /var/log/httpd/error_log | grep 'LS-GER-002'
```

O que aparecer e for uso legítimo corrige a regra. Quando não houver mais surpresas, volte para `SecRuleEngine On` e recarregue. As regras dos passos 2 e 3 não têm modo de observação: valide-as em homologação antes.

## Validação

A partir de uma estação, pelo endereço do proxy:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://<proxy>/aplicacao/console/
curl -s -o /dev/null -w '%{http_code}\n' 'https://<proxy>/aplicacao/importar?formato=outro'
curl -s -o /dev/null -w '%{http_code}\n' 'https://<proxy>/aplicacao/importar?formato=csv'
```

- As duas primeiras devem devolver `403`. A terceira, o código que a aplicação devolve normalmente.
- Repita o teste do parâmetro com o valor codificado por porcentagem. A regra do ModSecurity deve negar do mesmo jeito.
- Repita, de outro servidor da rede, o `curl` direto na porta da aplicação feito na avaliação: não deve haver resposta.
- Confirme com os usuários da aplicação que as funções em uso continuam funcionando, incluindo rotinas mensais e integrações.

No log de erros do httpd, o bloqueio por caminho aparece como `AH01630: client denied by server configuration` e o do ModSecurity como `ModSecurity: Access denied with code 403`, com o `id` e a mensagem da regra.

## Reversão

Para voltar o ModSecurity à observação sem remover nada, troque `SecRuleEngine On` por `SecRuleEngine DetectionOnly` e recarregue. Para remover o controle:

```bash
rm /etc/httpd/conf.d/ls-ger-002.conf /etc/httpd/modsecurity.d/local_rules/ls-ger-002.conf
apachectl configtest && systemctl reload httpd
```

Nenhuma das reversões exige reiniciar a aplicação. Remova a regra quando a aplicação for corrigida, migrada ou aposentada, e não antes: enquanto a falha existir, remover a regra reabre o caminho.

## Impacto operacional

- **Uso legítimo bloqueado.** É o risco principal. Regras escritas a partir de uma descrição incompleta da aplicação barram funções que ninguém lembrava: daí a observação e a validação com os usuários.
- **Inspeção do corpo tem custo e limite.** O ModSecurity guarda o corpo da requisição em memória para inspecionar. A configuração padrão do pacote rejeita corpos acima de 13.107.200 bytes (`SecRequestBodyLimit`) e, sem contar os arquivos enviados, acima de 131.072 bytes (`SecRequestBodyNoFilesLimit`): confira se a aplicação recebe envios ou formulários maiores.
- **Cada regra é uma dívida registrada.** Ela só faz sentido com dono, motivo e data de revisão. Regra sem dono vira configuração que ninguém ousa remover, na frente de uma aplicação que continua vulnerável.
- **O proxy precisa de manutenção.** O httpd e o ModSecurity também recebem correções de segurança, e uma falha no proxy expõe tudo o que está atrás dele.
- **Limites conhecidos.** O controle não corrige a falha. Quem alcança a aplicação sem passar pelo proxy não é afetado, por isso o passo 1 é obrigatório. Regra que reconhece um padrão de texto pode ser contornada por variações de codificação e de formato: negar o caminho inteiro e listar o que é permitido são as formas confiáveis. Uma falha que não depende de nada distinguível na requisição não tem como ser filtrada.

## Detecção

Cada bloqueio gera um registro no servidor do proxy:

- por caminho: `AH01630: client denied by server configuration` no log de erros, com o endereço do cliente e o caminho pedido;
- pelo `mod_rewrite`: apenas a linha com código `403` no log de acesso. A regra não escreve no log de erros;
- pelo ModSecurity: `ModSecurity: Access denied with code 403` no log de erros, com o `id`, a mensagem `LS-GER-002 requisicao bloqueada` e a tag `lateralshield`, e a requisição completa em `/var/log/httpd/modsec_audit.log`.

Esses arquivos precisam chegar ao destino central, pelo encaminhamento do [LS-RHEL-002](../rhel/LS-RHEL-002-syslog-central.md). O rsyslog pode lê-los com o módulo `imfile`, da mesma forma que o [LS-JBOSS-004](../jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md) faz com o log do JBoss. O log de auditoria do ModSecurity guarda o conteúdo das requisições, que pode incluir dados pessoais e credenciais: restrinja o acesso a ele também no destino.

Como tratar os alertas:

- **Bloqueio com origem na rede interna:** alta prioridade. Um servidor ou estação de dentro tentando alcançar uma falha conhecida é, quase sempre, movimentação lateral.
- **Bloqueio com origem externa:** esperado depois que uma falha se torna pública. Acompanhe o volume e as origens, que ajudam a decidir outras medidas de perímetro.
- **Conexão direta na porta da aplicação vinda de um servidor que não é o proxy,** registrada pelo firewall do host: tentativa de contornar o controle.

A mesma busca nos logs antigos mostra desde quando a falha vem sendo tentada. Durante um incidente em andamento, veja a recomendação [Proteger a aplicação vulnerável com um proxy reverso](../../docs/recomendacoes-para-incidentes.md#proteger-a-aplicação-vulnerável-com-um-proxy-reverso).

## Referências

- Documentação do Apache HTTP Server 2.4: `mod_proxy`, `mod_rewrite` (diretivas `RewriteCond` e `RewriteRule`, flag `F`), `mod_authz_core` (`Require all denied`) e seções de configuração (`<LocationMatch>`).
- [Red Hat JBoss Core Services — ModSecurity Guide](https://docs.redhat.com/en/documentation/red_hat_jboss_core_services/2.4.57/html-single/red_hat_jboss_core_services_modsecurity_guide/red_hat_jboss_core_services_modsecurity_guide).
- ModSecurity Reference Manual, versão 2.x: `SecRuleEngine`, `SecRule`, `SecRequestBodyLimit`, transformações e faixas de identificadores de regras.
- Documentação do RHEL: *Deploying web servers and reverse proxies* (Setting up the Apache HTTP web server).
