# Proxy de emergência

Uma imagem do Apache httpd da Red Hat e um script que a colocam, em minutos, **entre o Service e o JBoss** de uma aplicação no OpenShift, para negar caminhos que não deveriam ser alcançados, como o `/jmx-console`. O mesmo comando retira o proxy e devolve o tráfego ao caminho direto.

É a forma pronta, para o OpenShift, da recomendação [Proteger a aplicação vulnerável com um proxy reverso](../docs/recomendacoes-para-incidentes.md#proteger-a-aplicação-vulnerável-com-um-proxy-reverso). Serve para ganhar tempo durante um incidente ou enquanto a correção não sai. Não corrige a aplicação e não substitui a atualização do JBoss.

Não é um controle do catálogo: não tem identificador, status nem validador. Se o proxy for ficar, siga o controle permanente equivalente, o [LS-JBOSS-006](../catalogo/jboss-eap/LS-JBOSS-006-filtro-de-requisicoes-no-proxy-reverso.md).

> **Estado: rascunho.** Testado em contêineres, em um Kubernetes local (k3s) e em **um** cluster OpenShift 4.22 de laboratório, com um JBoss AS 6 de teste. Veja [Estado](#estado) antes de usar e comece por um namespace de homologação.

## Como funciona

```mermaid
flowchart TB
    subgraph antes["Antes"]
        direction TB
        r1["Route"] --> s1["Service<br/>minha-aplicacao"] --> j1["Pods do JBoss"]
    end

    subgraph depois["Depois"]
        direction TB
        r2["Route"] --> s2["Service<br/>minha-aplicacao"]
        s2 -->|"seletor trocado"| p2["Pods do proxy<br/>ls-proxy-minha-aplicacao"]
        p2 --> o2["Service novo<br/>ls-origem-minha-aplicacao"] --> j2["Pods do JBoss"]
        s2 -. "reversão: o seletor original volta" .-> j2
    end
```

O script faz **uma única alteração** no que já existe: troca o seletor do Service da aplicação, que passa a apontar para os pods do proxy. A Route, o Deployment (ou DeploymentConfig) e os pods do JBoss não são tocados nem reiniciados.

- O proxy escuta na mesma porta (ou no mesmo nome de porta) que o JBoss. Por isso as portas do Service não mudam, só o seletor.
- O seletor original fica guardado em uma anotação do Service, `lateralshield/proxy-seletor-original`, e também no Service novo, `ls-origem-<service>`, que é o caminho do proxy até o JBoss.
- Como o desvio é no Service, e não na Route, quem chama a aplicação por dentro do cluster, pelo nome do Service, também passa pelo proxy.

## O que o proxy faz

| O que | Detalhe |
|---|---|
| Nega os consoles e invocadores do JBoss | `/jmx-console`, `/web-console`, `/admin-console`, `/invoker`, `/jbossmq-httpil` e `/jbossws`, com tudo o que vem abaixo deles. Resposta `403` |
| Nega as variações de escrita do mesmo caminho | Maiúsculas, codificação por porcentagem (`/%6Amx-console`), barras repetidas, `/./` e `/../`, e parâmetros de caminho (`/jmx-console;a=b/`, `/;a/jmx-console`) |
| Nega `..;` em qualquer caminho | Servidores baseados em Tomcat leem `/app/..;/jmx-console` como `/jmx-console`, depois de o proxy já ter comparado o caminho. O JBoss AS 6 do laboratório respondeu assim, e também a `/;a/admin-console/`. Nenhuma aplicação usa isso de propósito |
| Nega caminhos adicionais | Os que você informar, em `--caminhos-extras` ou em [regras adicionais](#regras-adicionais) |
| Desliga o método `TRACE` | Resposta `405` |
| Esconde o servidor de aplicação | Remove `X-Powered-By` e troca o `Server` do JBoss por `Server: Apache` |
| Registra cada requisição | Na saída do pod, com a regra que casou. Veja [Detecção](#detecção) |

A lista padrão reúne os consoles e invocadores do JBoss AS 4 a 6 e do JBoss EAP 4 e 5, que nessas versões respondem na mesma porta da aplicação. No JBoss AS 6 do laboratório, `/invoker`, `/admin-console` e `/jbossws` respondiam pela rota antes do proxy, e o `/web-console` não existia. Do EAP 6 em diante o console de gerenciamento fica em outra porta e não passa pelo Service da aplicação: veja o [LS-JBOSS-001](../catalogo/jboss-eap/LS-JBOSS-001-interfaces-de-gerenciamento.md). Para essas versões o proxy vale pelos caminhos que você acrescentar.

O que o proxy **não** muda: o cabeçalho `Host`, os cabeçalhos `X-Forwarded-*` que o roteador envia, os cookies, o corpo, o tipo e o conjunto de caracteres das respostas. WebSocket é repassado.

## Antes de aplicar

- **`oc` com sessão aberta no cluster.** O script não usa mais nada: nem `jq`, nem Python. Foi testado com o `oc` 4.15. Um `oc` antigo, que não mostra o seletor do Service em JSON, é recusado pelo script antes de qualquer alteração.
- **Permissão no namespace** para ler e alterar Services, criar Deployments e executar comandos em pods (`pods/exec`). Os comandos `descobrir` e `situacao` sem `-n` leem o cluster inteiro.
- **A imagem ao alcance do cluster.** Veja [Imagem](#imagem).
- **Rota `edge` ou sem TLS.** O proxy só fala HTTP. Com rota `passthrough` ou `reencrypt` o TLS vai até o pod, e o script recusa o Service.
- **Cota.** Cada Service protegido ganha dois pods, com 50 millicores e 64 MiB pedidos (limite de 500 millicores e 256 MiB). Em um pod de teste parado, o uso foi de cerca de 8 MiB.

O script recusa, sem alterar nada: namespaces da plataforma (`default`, `openshift*`, `kube-*`), Service sem IP (headless), do tipo `ExternalName` ou sem seletor, porta que não é TCP e Service com mais de uma porta quando não dá para saber qual é a da aplicação.

## Procedimento

### 1. Obter o script

```bash
curl -LO https://raw.githubusercontent.com/LucianoRed/lateralshield/main/proxy-de-emergencia/openshift/ls-proxy.sh
chmod +x ls-proxy.sh
```

Leia o script antes de usar: ele altera Services de produção.

### 2. Um Service

Veja primeiro o que seria feito, sem alterar nada:

```bash
./ls-proxy.sh aplicar -n <namespace> -s <service> --simular
```

Depois aplique:

```bash
./ls-proxy.sh aplicar -n <namespace> -s <service>
```

O script segue esta ordem e **só troca o seletor se tudo antes deu certo**:

1. cria o Service `ls-origem-<service>`, com o seletor atual;
2. cria o Deployment `ls-proxy-<service>` e espera os pods ficarem prontos;
3. confere, de dentro de um pod do proxy, que ele alcança o JBoss;
4. guarda o seletor original na anotação e troca o seletor do Service;
5. confere que o Service responde pelo proxy. Se não responder, devolve o seletor original.

Se o script parar antes do passo 4, o tráfego continua no caminho direto, e a mensagem diz o motivo. Rodar `aplicar` de novo é seguro: ele atualiza o proxy e não perde o seletor original.

Com tempo para observar antes de bloquear, comece por `--modo observar`: nada é negado, e o log mostra o que seria. Para passar ao bloqueio, rode `aplicar` de novo sem a opção. Os pods do proxy são trocados um a um, e os antigos atendem até os novos ficarem prontos.

### 3. Conferir

Pela rota da aplicação, de fora do cluster:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://<rota>/jmx-console/
curl -s -o /dev/null -w '%{http_code}\n' https://<rota>/<caminho em uso>
```

A primeira deve devolver `403`. A segunda, o código de sempre. Confirme com os usuários que a aplicação continua funcionando, e veja o que o proxy registrou:

```bash
oc -n <namespace> logs -l app.kubernetes.io/name=ls-proxy,app.kubernetes.io/instance=<service> --tail=50
```

### 4. Muitos namespaces

Gere a lista de alvos a partir das rotas do cluster:

```bash
./ls-proxy.sh descobrir > alvos.txt
```

O arquivo tem uma linha por Service, no formato `namespace service [porta]`. **Revise antes de usar:** a lista traz todas as rotas `edge` ou sem TLS, e não só as de JBoss. Apague o que não deve receber o proxy. As rotas `passthrough` e `reencrypt` saem comentadas.

```bash
./ls-proxy.sh aplicar -f alvos.txt --simular | less
./ls-proxy.sh aplicar -f alvos.txt --paralelo 8
```

Cada alvo é tratado de forma independente. Os que falham não interrompem os demais e aparecem no resumo final, com o tráfego no caminho em que estava. O comando termina com erro se algum alvo falhou. Comece por poucos namespaces e só depois passe a lista inteira.

Para ver o resultado no cluster inteiro, ou em um namespace com `-n`:

```bash
./ls-proxy.sh situacao
```

A coluna `DESVIADO` com `NAO` indica um proxy que existe, mas não está no caminho: o `aplicar` parou antes do desvio, ou o seletor do Service foi devolvido por um operador, por GitOps ou à mão.

### 5. Reverter

```bash
./ls-proxy.sh reverter -n <namespace> -s <service>
./ls-proxy.sh reverter -f alvos.txt --paralelo 8
```

O script devolve o seletor original, espera 15 segundos para o roteador deixar de usar os pods do proxy e só então remove o Deployment e o Service `ls-origem-<service>`. O JBoss não é reiniciado. O ConfigMap de [regras adicionais](#regras-adicionais), se existir, não é removido.

**À mão, sem o script,** a reversão são três comandos. O primeiro mostra o seletor original, que entra no segundo:

```bash
oc -n <namespace> get service <service> -o jsonpath='{.metadata.annotations.lateralshield/proxy-seletor-original}'
oc -n <namespace> patch service <service> --type=json -p '[{"op":"replace","path":"/spec/selector","value":<seletor original>}]'
oc -n <namespace> delete deployment/ls-proxy-<service> service/ls-origem-<service>
```

Se a anotação não existir mais, o seletor original é o do Service `ls-origem-<service>`.

## Configuração

O script preenche as variáveis do proxy. A lista completa, para quem usa a imagem de outra forma:

| Variável | Padrão | O que é |
|---|---|---|
| `LS_PROXY_BACKEND` | (obrigatória) | Para onde repassar: `http://<nome ou IPv4>[:porta]`, sem caminho. O script usa `http://ls-origem-<service>:<porta>` |
| `LS_PROXY_PORTA` | `8080` | Porta em que o proxy escuta, de 1024 a 65535 |
| `LS_PROXY_MODO` | `bloquear` | `bloquear` nega com `403`. `observar` deixa passar e só registra |
| `LS_PROXY_CAMINHOS` | os seis caminhos do JBoss | Lista de caminhos negados, separados por espaço ou vírgula. Substitui a lista padrão. Vazia, nenhum caminho é negado |
| `LS_PROXY_CAMINHOS_EXTRAS` | (vazia) | Caminhos negados além da lista. É o que `--caminhos-extras` preenche |
| `LS_PROXY_TEMPO_LIMITE` | `300` | Segundos de espera pela resposta do JBoss, de 1 a 3600 |
| `LS_PROXY_LOG` | `tudo` | `tudo` registra todas as requisições. `regras` registra só as que casaram com uma regra |

Um caminho da lista vale para ele e para tudo o que vem abaixo: `/app/admin` nega `/app/admin` e `/app/admin/usuarios`, mas não `/app/administracao`. Só entram letras, números, ponto, hífen, sublinhado e til. Com qualquer valor fora do formato o proxy não inicia, e o log diz qual.

As opções do script, `--modo`, `--caminhos-extras`, `--imagem`, `--replicas` e `--sem-afinidade`, valem para todos os alvos do comando. Para mudar outra variável em um proxy já aplicado:

```bash
oc -n <namespace> set env deployment/ls-proxy-<service> LS_PROXY_TEMPO_LIMITE=900
```

### Regras adicionais

Para negar por método, por parâmetro ou com outra lógica, o proxy lê arquivos `*.conf` do ConfigMap `ls-proxy-regras`, se ele existir no namespace. É a sintaxe do Apache httpd, como nos passos 2 e 3 do [LS-JBOSS-006](../catalogo/jboss-eap/LS-JBOSS-006-filtro-de-requisicoes-no-proxy-reverso.md):

```apache
# Motivo: <incidente ou falha>. Dono: <time>. Revisar em: <data>.
<LocationMatch "^/aplicacao/relatorios/exportar">
    Require all denied
</LocationMatch>
```

```bash
oc -n <namespace> create configmap ls-proxy-regras --from-file=aplicacao.conf
oc -n <namespace> rollout restart deployment/ls-proxy-<service>
oc -n <namespace> rollout status deployment/ls-proxy-<service>
```

- O ConfigMap vale para todos os proxies do namespace, e só é lido quando o pod inicia: depois de alterá-lo, reinicie o Deployment.
- **Um erro de sintaxe impede os pods novos de iniciar.** Os antigos continuam atendendo, e o `rollout status` não termina: veja o log do pod novo, corrija e reinicie.
- A configuração da imagem carrega poucos módulos. Uma regra que precise de outro o carrega no próprio arquivo, por exemplo `LoadModule rewrite_module modules/mod_rewrite.so`.
- Quem pode alterar esse ConfigMap controla o que o proxy nega e o que deixa passar.
- O ModSecurity está na imagem base, mas a configuração do proxy não o usa. As regras de conteúdo do LS-JBOSS-006 e do [LS-JBOSS-007](../catalogo/jboss-eap/LS-JBOSS-007-filtro-de-conteudo-com-modsecurity.md) não fazem parte desta versão.

## Fechar o caminho direto

O proxy só protege quem passa por ele. Depois do desvio, os pods do JBoss continuam aceitando conexões diretas: de um pod vizinho que use o endereço IP do pod ou o Service `ls-origem-<service>`. Para um invasor que já está dentro do cluster, o proxy sozinho não é barreira.

Para fechar esse caminho, os pods do JBoss precisam aceitar a porta da aplicação só dos pods do proxy, com uma `NetworkPolicy`. O [LS-OCP-002](../catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md) traz o conjunto base e os cuidados. O trecho que libera o proxy tem esta forma:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: ls-proxy-para-o-jboss
spec:
  podSelector:
    matchLabels:
      deploymentConfig: minha-aplicacao   # o seletor original do Service
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app.kubernetes.io/name: ls-proxy
              app.kubernetes.io/instance: minha-aplicacao
      ports:
        - protocol: TCP
          port: 8080
```

**Este exemplo não foi testado e o script não o aplica.** Uma política assim nega todo o resto que chega aos pods do JBoss: outros Services e rotas da mesma aplicação, a comunicação entre os pods de um cluster JBoss e a coleta de métricas. Levante o que a aplicação recebe antes de aplicar.

O inverso também vale. Em um namespace que já tem `NetworkPolicy`, o proxy precisa conseguir falar com o JBoss, e o roteador, com o proxy. O script confere o primeiro caso antes do desvio e avisa quando encontra políticas voltadas a pods específicos, mas não tem como conferir o segundo: faça o teste do passo [Conferir](#3-conferir).

## Imagem

| | |
|---|---|
| Endereço | `quay.io/ricardi/proxy-de-emergencia` |
| Etiquetas | A versão do proxy (a que o script usa), `latest` e `sha-<commit>` |
| Base | `registry.access.redhat.com/ubi9/httpd-24`, o Apache httpd 2.4 da Red Hat |
| Como é construída | Pelo workflow [`imagem-proxy-de-emergencia.yml`](../.github/workflows/imagem-proxy-de-emergencia.yml), a partir do [`Containerfile`](Containerfile) da `main` |

A imagem do projeto serve para laboratório e avaliação: não é assinada, as etiquetas podem ser regravadas e não há compromisso de atualização. **Em produção, construa a imagem no seu processo** e publique-a no seu registro. Na raiz de uma cópia do repositório:

```bash
podman build -t registro.exemplo.com.br/seguranca/proxy-de-emergencia:0.1.0 proxy-de-emergencia/
podman push registro.exemplo.com.br/seguranca/proxy-de-emergencia:0.1.0
export LS_PROXY_IMAGEM=registro.exemplo.com.br/seguranca/proxy-de-emergencia:0.1.0
```

Com `LS_PROXY_IMAGEM` definida, ou com `--imagem`, o script usa a sua imagem. É também o caminho para um cluster desconectado, e os namespaces precisam conseguir baixar a imagem desse registro. A imagem não acessa a rede além do backend.

Outra opção, sem registro externo, é construir a imagem no próprio cluster, também na raiz de uma cópia do repositório:

```bash
oc -n <projeto> new-build --name proxy-de-emergencia --binary --strategy docker --to proxy-de-emergencia:0.1.0
oc -n <projeto> patch bc proxy-de-emergencia --type merge \
  -p '{"spec":{"strategy":{"dockerStrategy":{"dockerfilePath":"Containerfile"}}}}'
oc -n <projeto> start-build proxy-de-emergencia --from-dir proxy-de-emergencia --follow
export LS_PROXY_IMAGEM=image-registry.openshift-image-registry.svc:5000/<projeto>/proxy-de-emergencia:0.1.0
```

A construção baixa a imagem base de `registry.access.redhat.com`. No laboratório, o proxy foi aplicado no mesmo projeto da imagem. Para usá-la em outros namespaces, as contas de serviço deles precisam de permissão para baixar imagens desse projeto (papel `system:image-puller`), o que não foi testado.

A configuração do httpd é a deste diretório ([`imagem/httpd.conf`](imagem/httpd.conf)), e não a da imagem base: só os módulos necessários, sem conteúdo local e sem TLS. O script e a configuração pertencem ao root e não podem ser alterados pelo usuário que executa o proxy. O contêiner roda sem root, sem capabilities, sem elevação de privilégio e com o sistema de arquivos somente leitura. No cluster de laboratório, os pods foram admitidos pela SCC `restricted-v2`.

O httpd do proxy também recebe correções de segurança: reconstrua a imagem quando a base for atualizada e reinicie os Deployments.

## Detecção

O proxy escreve na saída do pod, uma linha por requisição:

```text
ls-proxy 2026-12-08T03:58:51+0000 cliente=192.0.2.13 xff="203.0.113.9" host="aplicacao.exemplo.com.br" req="GET /jmx-console/ HTTP/1.1" status=403 bytes=199 ms=0 regra=caminho modo=bloquear
```

- `regra=caminho`: casou com a lista de caminhos. `regra=travessia`: trazia `..;`. `regra=-`: nenhuma regra.
- Em `bloquear`, cada negação gera também uma linha de erro `AH01630: client denied by server configuration`.
- `cliente` é quem conectou ao proxy: o roteador ou um pod do cluster. `xff` é o endereço que o roteador informou. Quem conecta direto ao proxy pode forjar esse cabeçalho.

Como tratar:

- **`cliente` que não é o roteador, com uma regra casada:** alta prioridade. Um pod do cluster procurando um console do JBoss é, quase sempre, movimentação lateral.
- **Origem externa:** esperado em aplicações publicadas. O volume e as origens ajudam a decidir medidas de perímetro.
- **`regra=travessia`:** tentativa deliberada de contornar um filtro de caminho.

A saída do pod se perde quando ele é removido, inclusive na reversão. Para servir à investigação, os logs das aplicações do cluster precisam seguir para o destino central, pelo encaminhamento de logs do OpenShift. O [LS-OCP-003](../catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md) faz o mesmo para o log de acesso do roteador, que por padrão não registra as requisições. Sem ele, o log do proxy é o único registro do que chegou à aplicação.

Com muitos namespaces e muito tráfego, `LS_PROXY_LOG=regras` reduz o volume, ao custo de não registrar as requisições que passaram.

## Limites e cuidados

- **Não corrige a falha nem remove quem já entrou.** A aplicação continua vulnerável por outros caminhos, e um JBoss já explorado continua comprometido. As demais [recomendações para incidentes](../docs/recomendacoes-para-incidentes.md) continuam necessárias.
- **Mais de um pod do JBoss.** O roteador prende cada usuário a um pod do proxy, e o Service `ls-origem-<service>` prende cada pod do proxy a um pod do JBoss (`sessionAffinity: ClientIP`). Assim a sessão em memória continua funcionando, mas a carga se concentra em, no máximo, tantos pods do JBoss quantos forem os do proxy. Se a aplicação replica a sessão ou não guarda sessão, use `--sem-afinidade`. Se não, aumente `--replicas` e acompanhe a carga.
- **Sessões na virada.** No desvio e na reversão, quem está em uma aplicação com mais de um pod e sessão só em memória pode cair em outro pod e precisar entrar de novo.
- **Service com mais de uma porta.** O proxy atende só a porta da aplicação. As outras deixam de responder por esse Service enquanto o proxy estiver no caminho, e o script avisa.
- **Service gerenciado por operador, Helm ou GitOps.** Quem gerencia o Service pode devolver o seletor original a qualquer momento, e o tráfego volta ao caminho direto sem aviso. O `situacao` mostra. Nesse caso, faça a alteração na origem.
- **Barra codificada no caminho.** O httpd responde `404` a caminhos com `%2F`, e a requisição não chega ao JBoss.
- **Tempo de resposta.** Respostas que demoram mais que `LS_PROXY_TEMPO_LIMITE` (5 minutos, por padrão) recebem `502`. Aumente o valor para aplicações com relatórios ou rotinas longas.
- **O proxy é mais um componente no caminho.** Se os pods do proxy caírem, a aplicação fica indisponível até eles voltarem ou até a reversão.
- **Filtro por caminho pode ser contornado** por uma forma de escrever o caminho que o proxy e o JBoss leiam de modo diferente. As formas conhecidas estão cobertas e foram conferidas contra um JBoss AS 6. Outras versões e outras formas podem existir.
- **Medida de emergência tende a virar definitiva.** Registre o motivo, o dono e a data de revisão de cada proxy aplicado.

## Estado

O que foi testado, em 08/12/2026, com a imagem construída a partir do `ubi9/httpd-24` (httpd 2.4.62):

- a imagem, em contêiner, com usuário aleatório do grupo 0, sem capabilities e com a raiz somente leitura: os caminhos negados e suas variações, o repasse sem alteração de cabeçalhos, corpo e conjunto de caracteres, WebSocket, o tempo limite, os dois modos, o log, as regras adicionais e a parada sem interromper requisições em andamento;
- o script, com o `oc` 4.15 e o Bash 3.2, em um Kubernetes local (k3s 1.31) com um backend de teste no lugar do JBoss: aplicar, reaplicar com outro modo, reverter, lote em paralelo, Service com várias portas e porta por nome, as recusas, a reversão sem a anotação, o seletor devolvido por fora e uma `NetworkPolicy` impedindo o proxy de alcançar o backend;
- a lógica do script, nos testes automatizados, com um `oc` de mentira;
- em **um** cluster OpenShift 4.22 de laboratório (ROSA, OVN-Kubernetes), na frente de um JBoss AS 6 de teste com um pod e rota `edge`:
  - a construção da imagem no próprio cluster e a admissão dos pods pela SCC `restricted-v2`, com usuário aleatório;
  - `descobrir`, `aplicar`, `reverter`, a troca de modo e `situacao`, com rotas de verdade;
  - pela rota, os consoles e invocadores que respondiam antes passaram a receber `403`, inclusive nas variações com parâmetro de caminho que esse JBoss aceitava direto;
  - durante uma reversão, um novo desvio e duas trocas de modo, 52 requisições seguidas à página inicial, pela rota, responderam `200`. Foi um teste leve, a menos de uma requisição por segundo.

O que **não** foi testado:

- aplicação com **mais de um pod do JBoss**: a afinidade (`sessionAffinity`) no OVN-Kubernetes e o efeito nas sessões;
- **JBoss EAP**, de qualquer versão, e JBoss AS 4 e 5: o JBoss do laboratório era um AS 6;
- tráfego de verdade: a virada sob carga e com usuários em sessão;
- o `descobrir` e o `situacao` em um cluster grande, e o lote com centenas de alvos. O lote rodou só no Kubernetes local;
- namespace com `NetworkPolicy` no OpenShift, e o exemplo de [Fechar o caminho direto](#fechar-o-caminho-direto);
- a imagem construída no cluster usada a partir de outro namespace;
- a imagem em `arm64`: os testes rodaram com a de `amd64`.

## Testes

```bash
python3 -m unittest discover -s proxy-de-emergencia/testes -v
```

| Arquivo | O que confere |
|---|---|
| `testes/test_entrada.py` | A validação das variáveis e a expressão montada a partir dos caminhos |
| `testes/test_implantacao.py` | O script, com o `oc` de mentira de `testes/oc_de_mentira.py` |
| `testes/test_imagem.py` | A imagem, com o httpd de verdade e o backend de `testes/backend.py`. Precisa do `docker` ou do `podman`, e é pulado sem eles |
