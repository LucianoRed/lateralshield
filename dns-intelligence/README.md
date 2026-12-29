# DNS Intelligence

Componente **opcional** do LateralShield que observa as consultas DNS dos ambientes e as mostra no [Mission Control](../mission-control/README.md): volume, domínios, quem consultou o quê e os padrões que merecem investigação.

Consultas DNS são um canal comum entre uma carga comprometida e um servidor externo, inclusive por tunelamento. O DNS Intelligence serve para três coisas:

- **encontrar** domínios com comportamento suspeito e as cargas que os consultam;
- **medir** o efeito dos controles de contenção, comparando o antes e o depois;
- **acompanhar** um incidente em andamento, com captura contínua.

É observação passiva: o sensor **não bloqueia nada**, não altera o DNS, a rede nem o sistema operacional, e não guarda pacotes. Sem o sensor instalado, o restante do LateralShield funciona como antes.

> **Estado: rascunho.** Testado em contêineres locais e em **um** cluster OpenShift 4.22 de laboratório, com dois nós. Veja [Estado](#estado) antes de instalar.

## Como funciona

```mermaid
flowchart LR
  subgraph no["Nó do OpenShift ou servidor Linux"]
    pods["Pods e processos"] -- "consulta DNS (porta 53)" --> dns["Serviço DNS"]
    sensor["Sensor<br/>tcpdump + awk"] -. "observa" .-> dns
  end
  sensor -- "JSON agregado, HTTPS + token" --> api["Mission Control<br/>POST /api/dns/metrics"]
  api --> banco[("Banco do<br/>Mission Control")]
  banco --> painel["Seção DNS Intelligence"]
```

1. A cada intervalo (padrão: 60 segundos), o sensor captura as consultas por alguns segundos (padrão: 10).
2. Ele agrega tudo em memória por domínio registrável (`exemplo.com.br`, e não `com.br`), usando a [Public Suffix List](https://publicsuffix.org) distribuída junto com ele.
3. Envia um resumo em JSON ao Mission Control, que o guarda no mesmo banco das respostas da avaliação.
4. A seção **DNS Intelligence** do painel mostra o resultado.

Por ser amostragem, os números são do que foi **observado**, e não o total do período. Leia [limitações](docs/limitacoes.md) antes de tirar conclusões.

| Caminho | Conteúdo |
|---|---|
| `sensor/lateralshield-dns-sensor` | O sensor: um script Bash, com a agregação em awk |
| `sensor/sufixos-publicos.txt` | Regras da Public Suffix List. **Gerado por `scripts/dns_sufixos.py`. Não edite à mão** |
| `sensor/dns-sensor.conf.exemplo` | Todas as variáveis de configuração, comentadas |
| `Containerfile` | Imagem do sensor, baseada na UBI 9 |
| `openshift/` | DaemonSet, ServiceAccount, RBAC e, para o OpenShift, a SCC |
| `linux/` | Instalador, desinstalador, unidades do systemd e alternativa com cron |
| `testes/` | Testes do sensor e da API, com fixtures da saída real do tcpdump |
| `exemplos/coleta-minima.sh` | A coleta inteira com `tcpdump`, `awk` e `curl`, em um arquivo: ponto de partida para um coletor próprio |
| `docs/` | [O sensor em detalhe](docs/sensor.md), [contrato JSON](docs/contrato.md), [segurança](docs/seguranca.md) e [limitações e overhead](docs/limitacoes.md) |
| `../mission-control/web/dns.php`, `dns.js` | API de ingestão e painel |

## Antes de instalar

O DaemonSet descrito abaixo é a forma sugerida, e não a única. [O sensor em detalhe](docs/sensor.md) mostra tudo o que ele executa e o privilégio de cada passo, e as alternativas: sem acesso à API do cluster, sob demanda e sem instalar nada, com a captura feita pelo procedimento do próprio cliente, ou com um [script próprio](docs/sensor.md#coleta-por-conta-própria) de `tcpdump` e `curl`. O Mission Control aceita qualquer amostra que siga o [contrato](docs/contrato.md), venha de onde vier.

Para o time de segurança, o caminho é [segurança](docs/seguranca.md) e a seção [como conferir no seu ambiente](docs/sensor.md#como-conferir-no-seu-ambiente).

## Instalação

### De onde vêm os arquivos

No OpenShift e no Kubernetes, os manifestos são aplicados direto do GitHub, pelo endereço completo: os comandos funcionam em qualquer diretório, sem uma cópia do repositório.

A construção da imagem e a instalação em Linux precisam dos arquivos. Os comandos que citam um caminho começado por `dns-intelligence/` são executados **na raiz de uma cópia do repositório**:

```bash
git clone https://github.com/LucianoRed/lateralshield.git
cd lateralshield
```

Em um servidor sem `git`, o mesmo conteúdo vem em um arquivo compactado:

```bash
curl -L https://github.com/LucianoRed/lateralshield/archive/refs/heads/main.tar.gz | tar xz
cd lateralshield-main
```

### 1. Criar o ambiente no Mission Control

Em **DNS Intelligence > Sensores e ajustes**, crie um ambiente (por exemplo `producao`). O Mission Control mostra o **token** do ambiente uma única vez: guarde-o. Todos os sensores do ambiente usam o mesmo token, que só serve para enviar amostras.

O Mission Control precisa estar instalado com servidor (OpenShift ou contêiner): no modo local, de arquivo aberto no navegador, a seção só informa que não está disponível.

### 2a. OpenShift

```bash
oc apply -f https://raw.githubusercontent.com/LucianoRed/lateralshield/main/dns-intelligence/openshift/dns-sensor.yaml
oc apply -f https://raw.githubusercontent.com/LucianoRed/lateralshield/main/dns-intelligence/openshift/scc.yaml

# O endereço do Mission Control, o ambiente do passo 1 e um nome para este cluster.
oc -n lateralshield-dns patch configmap dns-sensor-config --type merge \
  -p '{"data":{"LS_DNS_URL":"https://mission-control.apps.exemplo.com.br/api/dns/metrics","LS_DNS_AMBIENTE":"producao","LS_DNS_CLUSTER":"cluster-exemplo"}}'

# O token vem de um arquivo, para não ficar no histórico do terminal.
oc -n lateralshield-dns create secret generic dns-sensor-token --from-file=token=./token.txt

# Escolha os nós: o sensor só é instalado nos que têm este rótulo.
oc label node <nó> lateralshield.dns/sensor=sim

oc -n lateralshield-dns rollout status daemonset/dns-sensor
oc -n lateralshield-dns get pods -o wide
oc -n lateralshield-dns logs daemonset/dns-sensor
```

Os valores do ConfigMap `dns-sensor-config` que precisam ser trocados:

| Variável | Valor |
|---|---|
| `LS_DNS_URL` | Endereço da rota do Mission Control, terminado em `/api/dns/metrics`. Sempre `https://` |
| `LS_DNS_AMBIENTE` | O identificador criado no passo 1 |
| `LS_DNS_CLUSTER` | Um nome para este cluster, que aparece no painel |

- **Sem o rótulo, nenhum nó recebe o sensor.** O DaemonSet fica com zero pods, e o `rollout status` termina com sucesso assim mesmo: confira os pods com o `get pods`. Veja [Nós](#nós).
- **Os pods aguardam o Secret com o token.** Até ele existir, ficam em criação.
- **O ConfigMap é lido quando o pod inicia.** Depois de qualquer alteração nele com o sensor já instalado, execute `oc -n lateralshield-dns rollout restart daemonset/dns-sensor`.
- **A imagem já vem apontada** para a que o projeto publica, `quay.io/ricardi/dns-sensor`. Para laboratório não é preciso fazer nada. Para produção, veja [Imagem](#imagem), logo abaixo.
- **Para revisar ou editar os manifestos antes de aplicar**, baixe-os com `curl -LO <endereço>` e aplique o arquivo baixado, ou use os arquivos de `dns-intelligence/openshift/` em uma [cópia do repositório](#de-onde-vêm-os-arquivos). É também o caminho para aplicar uma versão que ainda não está na `main` do GitHub.

O que o manifesto faz e não faz:

- cria o namespace `lateralshield-dns`, uma ServiceAccount, o DaemonSet e uma SCC própria;
- o pod usa a rede do nó (`hostNetwork`) e uma única capability, `NET_RAW`. Roda **sem root** e **sem modo privilegiado**, com o sistema de arquivos somente leitura. Veja [segurança](docs/seguranca.md);
- o IP do serviço DNS do cluster é descoberto sozinho: com `dnsPolicy: ClusterFirstWithHostNet`, o `resolv.conf` do pod aponta para ele. Para fixar, defina `LS_DNS_SERVIDORES`;
- os sufixos de busca do `resolv.conf` do pod (`cluster.local`, `compute.internal` e semelhantes) ficam fora da contagem. Para acrescentar outros, use `LS_DNS_SUFIXOS_INTERNOS`;
- a única permissão na API do cluster é **listar pods**, para associar o IP de origem ao pod. Para dispensá-la, veja o comentário no manifesto;
- **não** altera os nós, o CoreDNS, o OVN nem a configuração de rede, e não usa CronJob: o próprio pod controla o intervalo.

#### Imagem

O manifesto aponta para a imagem que o projeto publica, para a instalação funcionar sem nenhum passo de construção:

| | |
|---|---|
| Endereço | `quay.io/ricardi/dns-sensor` |
| Etiquetas | A versão do sensor (a do manifesto), `latest` e `sha-<commit>` |
| Arquiteturas | `amd64` e `arm64` |
| Como é construída | Pelo workflow [`imagem-dns-sensor.yml`](../.github/workflows/imagem-dns-sensor.yml), no GitHub Actions, a partir do [`Containerfile`](Containerfile) da `main`, sempre que o sensor ou o `Containerfile` mudam |

Ela serve para laboratório e avaliação. O que pesar antes de usá-la em produção:

- quem controla a conta do Quay.io ou o workflow do projeto controla o conteúdo de um pod que roda na rede dos nós escolhidos;
- a imagem **não é assinada**, e as etiquetas podem ser regravadas: `0.1.2` hoje e `0.1.2` amanhã podem ser imagens diferentes;
- o projeto é comunitário, sem suporte e sem compromisso de atualização da imagem.

**Em produção, construa a imagem no seu processo** e publique-a no seu registro. Na raiz de uma [cópia do repositório](#de-onde-vêm-os-arquivos):

```bash
podman build -t registro.exemplo.com.br/lateralshield/dns-sensor:0.1.2 dns-intelligence/
podman push registro.exemplo.com.br/lateralshield/dns-sensor:0.1.2
oc -n lateralshield-dns set image daemonset/dns-sensor sensor=registro.exemplo.com.br/lateralshield/dns-sensor:0.1.2
```

Em qualquer dos casos, referencie a imagem pelo resumo (`@sha256:...`), e não pela etiqueta. O resumo de cada publicação do projeto aparece no resultado do workflow e na página da etiqueta, no Quay.io.

A imagem não acessa a internet em execução: a lista de sufixos públicos vai dentro dela. Em um cluster desconectado, espelhe-a ou construa-a no registro interno e troque o endereço com o `oc set image` acima.

Outra opção, sem registro externo, é construir a imagem no próprio cluster. Também na raiz de uma cópia do repositório, de onde o `--from-dir` envia a pasta `dns-intelligence`:

```bash
oc -n lateralshield-dns new-build --name dns-sensor --binary --strategy docker
oc -n lateralshield-dns patch bc dns-sensor --type merge \
  -p '{"spec":{"strategy":{"dockerStrategy":{"dockerfilePath":"Containerfile"}}}}'
oc -n lateralshield-dns start-build dns-sensor --from-dir dns-intelligence --follow
oc -n lateralshield-dns set image daemonset/dns-sensor \
  sensor=image-registry.openshift-image-registry.svc:5000/lateralshield-dns/dns-sensor:latest
```

A construção baixa a imagem base e os pacotes dos repositórios da UBI: o cluster precisa alcançar `registry.access.redhat.com` e `cdn-ubi.redhat.com`.

#### Certificado da rota

O sensor sempre valida o certificado do Mission Control, e não há opção para desligar isso.

**Na maioria das instalações este passo não é necessário.** Se a rota apresenta um certificado de autoridade pública, as autoridades que já vêm na imagem bastam: foi o caso do cluster de laboratório do projeto. Só siga adiante se o log do sensor mostrar erro de certificado no envio:

```bash
oc -n lateralshield-dns logs daemonset/dns-sensor | grep -i 'certificate'
# curl: (60) SSL certificate problem: unable to get local issuer certificate
```

**1. Descubra quem assinou o certificado da rota:**

```bash
ROTA=mission-control.apps.exemplo.com.br
echo | openssl s_client -connect "$ROTA:443" -servername "$ROTA" 2> /dev/null | openssl x509 -noout -issuer
```

| Emissor | De onde vem o arquivo `ca-da-rota.crt` |
|---|---|
| `CN=ingress-operator@...` | É o certificado padrão, gerado pelo próprio cluster. A autoridade está no cluster: comando abaixo |
| Uma autoridade da empresa | Peça o certificado da autoridade raiz, em formato PEM, a quem emitiu o certificado da rota |
| Uma autoridade pública | Não é preciso entregar nada. Se o erro continua, a causa é outra |

**2. Obtenha o certificado da autoridade.** Para o certificado padrão do cluster, ele fica no Secret `router-ca`, do Ingress Operator. O comando extrai só o certificado, e não a chave, e exige permissão de leitura nesse namespace:

```bash
oc -n openshift-ingress-operator get secret router-ca -o jsonpath='{.data.tls\.crt}' | base64 -d > ca-da-rota.crt
```

**3. Confira o arquivo antes de entregá-lo ao sensor:**

```bash
openssl x509 -in ca-da-rota.crt -noout -subject -enddate
curl --cacert ca-da-rota.crt -sS -o /dev/null -w '%{http_code}\n' "https://$ROTA/"
```

Qualquer código HTTP na resposta mostra que o certificado da rota foi aceito com essa autoridade. Um erro `curl: (60)` mostra que o arquivo não é a autoridade certa.

**4. Entregue o certificado ao sensor:**

```bash
oc -n lateralshield-dns create configmap dns-sensor-ca --from-file=ca.crt=./ca-da-rota.crt
oc -n lateralshield-dns patch configmap dns-sensor-config --type merge \
  -p '{"data":{"LS_DNS_CA":"/etc/lateralshield/ca/ca.crt"}}'
oc -n lateralshield-dns rollout restart daemonset/dns-sensor
```

Os passos 1 a 3 seguem a documentação da Red Hat e **não foram executados no teste do projeto**, em que a rota usava certificado de autoridade pública. O passo 4 também não foi testado em cluster: veja [Estado](#estado).

#### Nós

O sensor só roda nos nós Linux com o rótulo `lateralshield.dns/sensor=sim`. O rótulo é o que instala e o que remove o sensor de um nó, sem alterar o DaemonSet:

```bash
oc label node <nó> lateralshield.dns/sensor=sim                              # instala em um nó
oc label node -l node-role.kubernetes.io/worker lateralshield.dns/sensor=sim # instala em todos os workers de hoje
oc label node <nó> lateralshield.dns/sensor-                                 # remove do nó

oc get nodes -L lateralshield.dns/sensor                                     # mostra quais nós têm o rótulo
```

- **O valor precisa ser `sim`.** Com outro valor, o nó não recebe o sensor.
- **Um nó novo entra sem sensor**, inclusive o criado por escala automática. Para que ele já nasça com o rótulo, ponha-o nos rótulos de nó do MachineSet (`spec.template.spec.metadata.labels`). O MachineSet só vale para os nós criados depois.
- **O painel só mostra o que passa pelos nós escolhidos.** As consultas dos pods dos demais nós não aparecem, e o painel não sabe que esses nós existem.
- **Nós de controle** e outros nós com taint precisam do rótulo e também de uma tolerância, em `tolerations` no DaemonSet. O comentário do manifesto traz a dos nós de controle.
- **Para não depender do rótulo**, retire a linha `lateralshield.dns/sensor` do `nodeSelector`, em uma cópia do manifesto: o sensor passa a rodar em todos os nós Linux que aceitam pods comuns, inclusive nos novos.

**Atualização de uma instalação anterior ao rótulo.** O manifesto antigo instalava o sensor em todos os nós. Ponha o rótulo nos nós que devem continuar com ele **antes** de aplicar o manifesto novo: ao aplicá-lo, o sensor sai dos nós sem rótulo. Aplicar o manifesto também devolve o ConfigMap aos valores de exemplo: repita o `oc patch` da instalação e o `rollout restart`.

### 2b. Kubernetes

Aplique só o `dns-sensor.yaml`, sem a SCC, e troque a plataforma no ConfigMap:

```bash
kubectl apply -f https://raw.githubusercontent.com/LucianoRed/lateralshield/main/dns-intelligence/openshift/dns-sensor.yaml
kubectl -n lateralshield-dns patch configmap dns-sensor-config --type merge -p '{"data":{"LS_DNS_PLATAFORMA":"kubernetes"}}'
```

Os demais passos são os do OpenShift, inclusive o rótulo nos nós, com `kubectl` no lugar de `oc`. O namespace já leva os rótulos de admissão `privileged`, necessários para `hostNetwork` e `NET_RAW`. Em Kubernetes sem OpenShift, esta instalação só passou por [um teste em k3s](#estado), sem o envio.

### 2c. Linux convencional

Em RHEL, CentOS, Ubuntu e outras distribuições com Bash, `tcpdump`, `awk`, `timeout` e `curl`. O instalador copia arquivos das pastas `sensor/` e `linux/`, e por isso roda a partir de uma [cópia do repositório](#de-onde-vêm-os-arquivos) no próprio servidor:

```bash
git clone https://github.com/LucianoRed/lateralshield.git
cd lateralshield

sudo dns-intelligence/linux/instalar.sh           # copia os arquivos e mostra o que falta configurar
sudo vi /etc/lateralshield/dns-sensor.conf        # LS_DNS_URL e LS_DNS_AMBIENTE
sudo vi /etc/lateralshield/dns-sensor.token       # o token do ambiente (o arquivo já existe, com permissão 0600)

sudo lateralshield-dns-sensor verificar           # dependências e configuração em uso
sudo lateralshield-dns-sensor amostra             # captura uma amostra e mostra o JSON, sem enviar

sudo dns-intelligence/linux/instalar.sh           # de novo, para ativar o timer
```

- O **timer do systemd** é o mecanismo preferencial. O instalador ajusta o intervalo do timer ao `LS_DNS_INTERVALO` do arquivo: depois de mudar o intervalo, execute o instalador de novo.
- Para sistemas sem systemd, `instalar.sh --cron` instala `/etc/cron.d/lateralshield-dns-sensor`, com uma amostra por minuto.
- O instalador não instala pacotes: se faltar uma dependência, ele diz qual.
- O serviço roda como root, limitado pela unidade do systemd a quatro capabilities, um filtro de chamadas de sistema, 128 MiB de memória e 20% de uma CPU. Com o cron não há essas restrições. Veja [segurança](docs/seguranca.md#em-linux-convencional).

**Qual tráfego observar.** Em Linux o padrão é `LS_DNS_SERVIDORES=todos`: qualquer consulta destinada à porta 53, sem presumir a topologia. Em um servidor com **resolvedor local** (systemd-resolved, dnsmasq, unbound) isso contaria cada consulta duas vezes, a do aplicativo para o resolvedor e a do resolvedor para fora. O instalador detecta esse caso e grava `LS_DNS_SERVIDORES=auto`, que observa só os servidores do `/etc/resolv.conf`. As opções estão em [dns-sensor.conf.exemplo](sensor/dns-sensor.conf.exemplo).

## Uso

| Seção do painel | Para quê |
|---|---|
| **Visão geral** | Consultas por segundo observado, domínios e FQDNs distintos, sensores ativos, cobertura, pacotes descartados e consultas suspeitas. Gráficos de volume, por domínio e por carga, com os marcadores dos controles. Rankings |
| **Explorar** | Navegar de cluster a nó, namespace, pod, domínio e hostname. Escolhido um domínio, mostra todas as cargas que o consultaram |
| **Suspeitos** | Domínios com algum sinal, com a explicação e os números de cada um |
| **Antes e depois** | Comparar o mesmo tamanho de período antes e depois de um marcador |
| **Sensores e ajustes** | Ambientes e tokens, situação dos sensores, limites das heurísticas, lista de permitidos e retenção |

### Durante um incidente: captura contínua

```bash
# OpenShift
oc -n lateralshield-dns patch configmap dns-sensor-config --type merge \
  -p '{"data":{"LS_DNS_MODO":"continuo","LS_DNS_DURACAO":"60"}}'
oc -n lateralshield-dns rollout restart daemonset/dns-sensor

# Linux
sudo systemctl start lateralshield-dns-sensor-continuo
```

Para voltar, restaure `LS_DNS_MODO` para `amostrado` e `LS_DNS_DURACAO` para `10` (OpenShift), ou pare o serviço contínuo e inicie de novo `lateralshield-dns-sensor.timer` (Linux). A captura contínua consome mais CPU e ocupa mais espaço no banco: veja [limitações e overhead](docs/limitacoes.md).

### Medir o efeito de um controle

1. Deixe o sensor coletar por alguns dias antes de aplicar o controle.
2. Aplique o controle. Ao registrá-lo como `aplicado` no Mission Control, um marcador entra sozinho nos gráficos, com a data do registro. Se a aplicação aconteceu em outro momento, crie o marcador à mão em **Antes e depois**.
3. Em **Antes e depois**, escolha o marcador e o período.

Uma queda depois do controle é compatível com a contenção, mas não a comprova sozinha. Confira também o sinal do próprio controle, como descrito na seção **Detecção** dele.

## Remoção

```bash
# OpenShift e Kubernetes
# A primeira linha, só no OpenShift. A segunda remove o namespace, com o Secret do token.
oc delete -f https://raw.githubusercontent.com/LucianoRed/lateralshield/main/dns-intelligence/openshift/scc.yaml
oc delete -f https://raw.githubusercontent.com/LucianoRed/lateralshield/main/dns-intelligence/openshift/dns-sensor.yaml
# O rótulo que foi posto nos nós.
oc label node -l lateralshield.dns/sensor lateralshield.dns/sensor-

# Linux, na raiz da cópia do repositório
sudo dns-intelligence/linux/desinstalar.sh          # mantém a configuração e o token
sudo dns-intelligence/linux/desinstalar.sh --tudo   # remove também a configuração, o token e o buffer
```

Fora o rótulo, que a última linha do primeiro bloco retira, nada fica nos nós ou nos servidores. Os dados já enviados continuam no Mission Control até a retenção expirar. Para apagá-los antes, remova o sensor ou o ambiente em **Sensores e ajustes**.

Para desligar o componente no Mission Control, defina `MC_DNS=off` no Deployment: a seção some do menu e o endereço de ingestão deixa de existir. Os dados ficam no banco.

## Configuração do Mission Control

Variáveis de ambiente do Deployment `mission-control`, todas opcionais:

| Variável | Padrão | Efeito |
|---|---|---|
| `MC_DNS` | `on` | `off` desliga o componente |
| `MC_DNS_MAX_CARGA` | `1048576` | Tamanho máximo de uma amostra, em bytes |
| `MC_DNS_AMOSTRAS_POR_MINUTO` | `30` | Amostras aceitas por minuto de cada sensor |
| `MC_DNS_MAX_SENSORES` | `2000` | Sensores por ambiente |
| `MC_DNS_MAX_DOMINIOS` | `1000` | Domínios por amostra |
| `MC_DNS_MAX_DETALHES` | `20000` | Pares de origem e nome por amostra |
| `MC_DNS_EXEMPLOS` | `25` | Nomes guardados por domínio em cada amostra; o restante é somado por origem |

A retenção (7 dias para os detalhes, 90 para os agregados) e os limites das heurísticas ficam na própria página, em **Sensores e ajustes**.

Os dados do DNS Intelligence **não entram** na cópia de segurança em JSON nem nos relatórios em PDF e Excel do Mission Control, e importar uma cópia não os apaga.

## Manutenção

```bash
python3 -m unittest discover -s dns-intelligence/testes -v   # testes do sensor e da API (a API exige php com SQLite)
python3 scripts/dns_sufixos.py                               # atualiza a lista de sufixos públicos (usa a rede)
python3 scripts/dns_sufixos.py --check                       # valida o formato da lista, sem usar a rede
python3 scripts/mission_control.py                           # regenera o manifesto do Mission Control depois de mexer em dns.php ou dns.js
dns-intelligence/testes/gerar_fixtures.sh                    # regrava as fixtures, em contêiner
```

- As fixtures são a saída de texto **real** do tcpdump, capturada em contêiner com consultas entre endereços das faixas de documentação. Não ponha nelas capturas de ambientes reais.
- Ao mudar o JSON, atualize o [contrato](docs/contrato.md) e a validação em `dns_validar()`. Uma mudança incompatível exige um novo `schema_version`.
- Ao mudar as tabelas, acrescente uma migração numerada em `dns_migracoes()`: as já publicadas não mudam.
- A lista de sufixos públicos é da Mozilla Foundation e está sob a licença MPL 2.0, indicada no próprio arquivo.

## Estado

**Testado em um cluster de laboratório** (ROSA, OpenShift 4.22, OVN-Kubernetes, dois nós amd64 com RHCOS 9.8):

- os dois manifestos de `openshift/`: os pods foram admitidos pela SCC `lateralshield-dns-sensor` e rodaram com UID 1001, nenhuma capability efetiva, só `NET_RAW` no conjunto permitido e sistema de arquivos somente leitura;
- a captura no caminho real dos pods: amostras de 10 segundos, sem pacotes descartados, inclusive com um pod de teste fazendo cerca de 150 consultas por segundo;
- a descoberta do IP do serviço DNS e dos sufixos de busca pelo `resolv.conf` do pod, e a exclusão das tentativas do resolvedor;
- a associação entre IP de origem e pod, pela listagem de pods da API;
- a imagem construída no próprio cluster, com a capability do `tcpdump` preservada;
- o envio pela rota do Mission Control, com o certificado validado pelas autoridades do sistema, e a gravação no `rhel9/mysql-80`;
- consumo observado de cada sensor: 2 MiB de memória e até 9 millicores;
- 26 horas de operação contínua, sem reinício. Foi nesse período que apareceu um defeito que os testes curtos não mostravam: amostras com um único pacote eram enviadas como falha de captura. Corrigido na versão 0.1.1, com teste.

O teste em cluster foi com as versões 0.1.0 e 0.1.1. **A versão 0.1.2 não foi reaplicada lá**: ela traz a SCC com o usuário fixado, a imagem sem binários setuid, a listagem só de pods em execução e as correções da revisão de segurança, todas testadas só em contêiner.

O cluster de laboratório também não recebeu o manifesto que exige o rótulo nos nós: lá o sensor foi instalado em todos os nós, como era o padrão.

**Testado em um Kubernetes local** (k3s 1.31, dois nós em contêiner, `arm64`), com a imagem publicada pelo projeto:

- sem o rótulo, ou com outro valor, nenhum pod; com `lateralshield.dns/sensor=sim`, um pod no nó escolhido; sem o rótulo de novo, o pod sai;
- a atualização do manifesto anterior para o que exige o rótulo, e a dispensa do rótulo pelo `nodeSelector`;
- uma amostra capturada no nó escolhido, com as consultas de um pod de teste. O envio ao Mission Control não fez parte desse teste.

**Testado em contêineres locais:**

- o sensor, com `tcpdump` 4.99 (UBI 9) e 4.9 (reconstrução do RHEL 8), `gawk` 4.2 e 5.1, `mawk` 1.3.4 e o awk do macOS, em Bash 3.2 a 5.2;
- a captura real, na imagem do sensor, **sem root, só com `NET_RAW`** e com o sistema de arquivos somente leitura. `NET_ADMIN` não foi necessário;
- o ciclo completo: captura, envio e painel, com o Mission Control na imagem `ubi9/php-82` e um MySQL 8.0 (a imagem comunitária `quay.io/sclorg/mysql-80-c9s`), e também com SQLite;
- a instalação em Linux com systemd 252 (imagem `ubi9/ubi-init`), com as restrições da unidade em vigor, inclusive o filtro de chamadas de sistema;
- o pior caso de memória na imagem do sensor, e a imagem sem nenhum binário setuid ou com capability além do tcpdump, construída para `amd64` e `arm64`;
- o [exemplo de coleta mínima](exemplos/coleta-minima.sh), do `tcpdump` ao envio por HTTPS;
- o painel, no Chrome.

**Não testado, e depende de laboratório:**

- outras versões do OpenShift, outro plugin de rede e clusters com muitos nós: o teste foi em um cluster só, pequeno;
- o rótulo nos nós em um cluster OpenShift, e o rótulo posto pelo MachineSet;
- Kubernetes sem OpenShift, além do teste em k3s descrito acima;
- a imagem publicada pelo projeto, em OpenShift: o teste usou a imagem construída no próprio cluster;
- nós de controle com taint, e `tolerations` diferentes do padrão;
- a captura contínua, o certificado de uma autoridade interna (`LS_DNS_CA`) e a instalação em ambiente desconectado;
- a sonda que reinicia um sensor travado;
- a instalação em Ubuntu, CentOS e RHEL 7 e 8 (só os testes do sensor rodaram em Ubuntu 24.04 e em uma reconstrução do RHEL 8);
- o instalador com cron;
- volume real: os números de [overhead](docs/limitacoes.md#overhead) vêm de uma máquina de desenvolvimento;
- o painel em Firefox e Safari;
- o serviço sem root em Linux: foi tentado, não passou no teste e ficou de fora. Veja [segurança](docs/seguranca.md#em-linux-convencional);
- nenhum teste de intrusão. A [revisão de segurança](docs/seguranca.md#o-que-foi-verificado) foi de código, feita com ferramentas de IA.
