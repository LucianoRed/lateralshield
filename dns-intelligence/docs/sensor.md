# O sensor em detalhe

Esta página é para quem decide **se** e **como** o sensor DNS roda em um ambiente: o time de segurança, o time de plataforma e quem responde pela mudança. Ela mostra tudo o que o sensor executa, o privilégio que cada passo exige, as formas de rodá-lo com menos privilégio ou sem instalá-lo, e como coletar os mesmos dados com um script próprio.

O DaemonSet do [README](../README.md) é a forma sugerida, e não a única. Nada no Mission Control depende de como os dados foram coletados: ele aceita qualquer amostra que siga o [contrato](contrato.md).

- [O que o sensor faz e não faz](#o-que-o-sensor-faz-e-não-faz)
- [O que roda, passo a passo](#o-que-roda-passo-a-passo)
- [Privilégios, um por um](#privilégios-um-por-um)
- [Como conferir no seu ambiente](#como-conferir-no-seu-ambiente)
- [Formas de rodar](#formas-de-rodar)
- [Coleta por conta própria](#coleta-por-conta-própria)
- [Perguntas comuns do time de segurança](#perguntas-comuns-do-time-de-segurança)

## O que o sensor faz e não faz

| Faz | Não faz |
|---|---|
| Lê, por alguns segundos, os pacotes destinados à porta 53 dos servidores DNS observados | Não lê outro tráfego: o filtro de captura é aplicado no kernel, antes de o pacote chegar ao sensor |
| Conta as consultas por domínio, nome e IP de origem, em memória | Não grava pacotes: não há arquivo PCAP em nenhum momento |
| Lista os pods do próprio nó, para saber de qual pod é cada IP | Não lê Secrets, ConfigMaps nem qualquer outro recurso do cluster |
| Envia um resumo em JSON ao Mission Control, por HTTPS | Não recebe comandos: a resposta do Mission Control nunca é executada |
| Escreve arquivos de trabalho em um diretório temporário próprio | Não escreve no sistema de arquivos do nó, não altera o DNS, o CoreDNS, o OVN nem regras de rede |
| | Não bloqueia, não responde e não modifica consultas |

O sensor é um único script Bash, [`lateralshield-dns-sensor`](../sensor/lateralshield-dns-sensor), com perto de mil linhas, legível de ponta a ponta. Não há binário próprio nem código baixado em execução.

## O que roda, passo a passo

Um ciclo do sensor, na ordem em que acontece. Os valores entre `<>` vêm da configuração.

**1. Configuração.** Lê as variáveis `LS_DNS_*` do ambiente e, em Linux, de `/etc/lateralshield/dns-sensor.conf`. O arquivo é lido como dado, linha a linha: nenhuma linha é executada. Os valores que entram em linha de comando (interface, portas, endereços dos servidores) são validados antes, e o sensor para se algum estiver fora do formato.

**2. Destinos observados.** Com `LS_DNS_SERVIDORES=auto`, lê os `nameserver` de `/etc/resolv.conf`. No OpenShift, o `resolv.conf` do pod aponta para o serviço DNS do cluster.

**3. Captura.** Este é o único passo que exige privilégio:

```bash
timeout --foreground -s INT -k 5 <duração> \
  tcpdump -i <interface> -nn -l -s <tamanho> -c <máximo de pacotes> \
  '(dst host <servidor DNS>) and (dst port 53)'
```

- `-nn`: o tcpdump não resolve nomes nem portas. Ele não gera consultas DNS próprias.
- `-l`: saída de texto, linha a linha, para um pipe. Não há `-w`: nada é gravado como pacote.
- o filtro (`dst host ... and dst port 53`) é compilado e aplicado pelo kernel. Só os pacotes que casam com ele são copiados para o processo.
- `-c`: limite de pacotes por amostra. Ao atingi-lo, a captura termina antes do tempo.
- `timeout`: encerra a captura depois da duração configurada, com SIGINT, e a mata se ela não responder em cinco segundos.

**4. Agregação.** A saída de texto do tcpdump entra, por pipe, em um programa awk que guarda só contadores: consultas por domínio, por nome, por origem e por tipo. Os nomes que não têm formato de nome DNS são descartados nesse ponto, e os tipos de registro fora de uma lista fixa são somados como `OTHER`. O awk não executa comandos nem abre arquivos indicados pela entrada.

**5. Associação com pods** (só no Kubernetes e no OpenShift, e opcional). Uma chamada à API do cluster, com o token da ServiceAccount do sensor:

```
GET https://<API do cluster>/api/v1/pods?fieldSelector=spec.nodeName=<este nó>
```

Da resposta saem três campos por pod: IP, namespace e nome. O restante é descartado.

**6. JSON.** Um segundo programa awk escreve a amostra, aplicando os limites de cardinalidade e de tamanho. O formato está em [contrato.md](contrato.md).

**7. Envio.**

```bash
curl --config - --silent --show-error --proto =https --max-time <limite> --connect-timeout 5 \
  [--cacert <certificado da autoridade>] --header 'Content-Type: application/json' \
  --data-binary @<amostra.json> <endereço do Mission Control>
```

- `--proto =https`: só HTTPS. O certificado do servidor é sempre validado; não há `-k`. O arquivo de configuração pessoal do curl é ignorado (`-q`).
- o token vai pela entrada padrão do curl (`--config -`), e não na linha de comando, para não aparecer na lista de processos.
- redirecionamentos não são seguidos.
- da resposta, o sensor usa só o código HTTP. O corpo tem tamanho limitado, vai para um arquivo e, em caso de recusa, os primeiros caracteres aparecem no log, sem caracteres de controle.
- se o Mission Control recusar a amostra por formato ou tamanho, o sensor envia uma amostra mínima avisando da recusa: o painel mostra o sensor com falha, em vez de mostrá-lo sem consultas.

**8. Espera** até o próximo intervalo.

### Tudo o que o sensor abre

| | O quê |
|---|---|
| **Lê** | A configuração, o arquivo do token, `/etc/resolv.conf`, a lista de sufixos públicos e, no Kubernetes, o token e o certificado da ServiceAccount |
| **Escreve** | Um diretório temporário criado com `mktemp -d`, com permissão `0700`: a saída de erro do tcpdump, os contadores, a amostra em JSON e a resposta do envio. Mais dois arquivos vazios em `/run/lateralshield` (a trava e o sinal de vida). Se o buffer estiver ligado, as amostras não enviadas |
| **Conexões** | O socket de captura; HTTPS para o Mission Control; e, no Kubernetes, HTTPS para a API do cluster |
| **Processos** | `bash`, `timeout`, `tcpdump`, `awk`, `sort`, `curl`, `jq` e utilitários do coreutils (`date`, `sed`, `grep`, `od`, `mktemp`, `sleep`) |

No contêiner, o diretório temporário e `/run/lateralshield` são volumes em memória: nada vai para o disco do nó.

## Privilégios, um por um

### No OpenShift e no Kubernetes

| Privilégio | Para quê | Sem ele | O que ele permite a mais |
|---|---|---|---|
| `hostNetwork` | As consultas dos pods ao serviço DNS passam pela rede do nó. De dentro de um pod comum, o sensor só veria o próprio tráfego | Não há o que observar | O contêiner enxerga as interfaces do nó e alcança o que só o nó alcança: serviços que escutam só nele e, em nuvem, os metadados da instância |
| Capability `NET_RAW`, no binário do tcpdump | Abrir o socket de captura | O tcpdump falha com "You don't have permission to capture on that device" | Quem executar comandos no contêiner pode chamar o tcpdump com outro filtro e ler outro tráfego da rede do nó. Não dá para forjar pacotes: só o tcpdump tem a capability, e ele não envia |
| `allowPrivilegeEscalation: true` | O kernel só concede uma capability de arquivo quando a elevação não está proibida | O tcpdump inicia sem a capability e falha | Binários com setuid ou capability de arquivo passariam a valer dentro do contêiner. Por isso a imagem é construída sem nenhum outro: o build remove os que a imagem base traz e falha se sobrar algum |
| `list` em `pods`, no cluster inteiro | Saber de qual pod é cada IP de origem | O painel mostra só os IPs | Quem tiver o token da ServiceAccount lê a especificação de todos os pods |

E o que o sensor **não** tem: root, modo privilegiado, `NET_ADMIN`, `SYS_ADMIN`, PID ou IPC do nó, volumes do nó (`hostPath`), portas do nó e escrita no próprio sistema de arquivos. A SCC [`lateralshield-dns-sensor`](../openshift/scc.yaml) proíbe cada um deles e fixa o usuário em 1001.

Só o processo do tcpdump recebe `NET_RAW`. O Bash, o awk e o curl, que tratam os dados vindos da rede e falam com o Mission Control, rodam sem nenhuma capability efetiva.

### Em Linux convencional

O serviço roda como root, com o conjunto de capabilities limitado pela unidade do systemd:

| Capability | Para quê |
|---|---|
| `CAP_NET_RAW` | Abrir o socket de captura |
| `CAP_SETUID`, `CAP_SETGID` | O tcpdump troca para um usuário sem privilégio logo depois de abrir a captura |
| `CAP_KILL` | O `timeout` precisa encerrar o tcpdump, que nesse ponto já roda como outro usuário |

Somam-se `NoNewPrivileges`, um filtro de chamadas de sistema (`SystemCallFilter=@system-service`), sistema de arquivos somente leitura (`ProtectSystem=strict`), diretório temporário privado, restrição das famílias de socket e limites de memória e de CPU. Em teste, o processo do tcpdump rodou com outro usuário (UID 72) e sem capability efetiva.

O serviço em si continua sendo root: o que isso significa, e a tentativa de rodá-lo sem root, estão em [segurança](seguranca.md#em-linux-convencional). Com o cron essas restrições não existem.

## Como conferir no seu ambiente

Não é preciso confiar nesta página. Com o sensor instalado em um cluster de teste:

```bash
# Qual SCC admitiu cada pod: deve ser lateralshield-dns-sensor, e não privileged.
oc -n lateralshield-dns get pods -o custom-columns='POD:.metadata.name,SCC:.metadata.annotations.openshift\.io/scc'

# Usuário e capabilities do processo principal, e a capability do tcpdump.
oc -n lateralshield-dns exec <pod> -- sh -c 'id; grep -E "^Cap(Eff|Prm|Bnd)" /proc/1/status; getcap /usr/sbin/tcpdump'
```

No cluster de teste a saída foi:

```
uid=1001(1001) gid=0(root) groups=0(root)
CapPrm: 0000000000000000   CapEff: 0000000000000000   CapBnd: 0000000000002000
/usr/sbin/tcpdump cap_net_raw=ep
```

`CapEff` zerado quer dizer que o processo não tem capability nenhuma. `CapBnd` igual a `2000` quer dizer que a única que um processo do contêiner pode vir a obter é a de número 13, `NET_RAW`.

```bash
# O que a ServiceAccount pode fazer na API: só listar pods.
oc auth can-i --list --as=system:serviceaccount:lateralshield-dns:dns-sensor | grep -v -E 'selfsubject|/api|/openapi|/version|/healthz|/livez|/readyz|/\.well-known'
oc auth can-i list secrets --all-namespaces --as=system:serviceaccount:lateralshield-dns:dns-sensor   # deve responder "no"

# O que uma amostra contém, sem enviar nada: é exatamente o que sairia do nó.
oc -n lateralshield-dns exec <pod> -- lateralshield-dns-sensor amostra

# A configuração em uso, o filtro de captura montado e as dependências.
oc -n lateralshield-dns exec <pod> -- lateralshield-dns-sensor verificar
```

Os dois últimos comandos foram usados no teste em cluster; os dois de `oc auth can-i` são o caminho padrão do OpenShift e não foram executados lá.

Para auditar o que é enviado por mais tempo, deixe `LS_DNS_URL` vazio: o sensor passa a escrever cada amostra na saída padrão, em vez de enviá-la, e ela fica no log do pod.

## Formas de rodar

Da mais integrada à mais manual. Todas produzem o mesmo JSON.

| Forma | Privilégio que fica no ambiente | O que se perde | Quando faz sentido |
|---|---|---|---|
| **1. DaemonSet padrão** | Nos nós com o rótulo `lateralshield.dns/sensor=sim`: pod permanente com `hostNetwork` e `NET_RAW`; `list pods` | A visão dos nós sem o rótulo | Acompanhamento contínuo |
| **2. DaemonSet sem acesso à API** | Pod permanente com `hostNetwork` e `NET_RAW` | O nome do pod: o painel mostra só o IP | A permissão de listar pods não é aceita |
| **3. Em todos os nós** | O mesmo, em todos os nós Linux que aceitam pods comuns, inclusive nos que forem criados depois | Nada | A decisão de observar o cluster inteiro já foi tomada |
| **4. Sob demanda, sem instalar** | Nenhum permanente. Cada coleta usa uma sessão administrativa no nó | Histórico e automação: é uma fotografia | Investigação pontual; ambiente que não aceita o DaemonSet |
| **5. Captura do cliente, agregação à parte** | O do procedimento de captura que o cliente já tem | A automação | Já existe um processo aprovado para capturar tráfego |
| **6. Script próprio** | O que o script do cliente usar | O que o script não implementar | O cliente quer ter e manter o próprio coletor |
| **7. Linux com systemd ou cron** | Serviço como root, com capabilities limitadas | Associação com pods (não se aplica) | Servidores fora do cluster |

### 2. DaemonSet sem acesso à API do cluster

```bash
oc -n lateralshield-dns patch configmap dns-sensor-config --type merge -p '{"data":{"LS_DNS_CORRELACAO":"nao"}}'
oc delete clusterrolebinding lateralshield-dns-sensor
oc delete clusterrole lateralshield-dns-sensor
oc -n lateralshield-dns patch daemonset dns-sensor --type merge \
  -p '{"spec":{"template":{"spec":{"automountServiceAccountToken":false}}}}'
```

O pod deixa de ter token de ServiceAccount e qualquer permissão na API. Esta variação não foi testada em cluster.

### 3. Em todos os nós, sem rótulo

Por padrão o sensor só roda nos nós com o rótulo `lateralshield.dns/sensor=sim`, como descrito em [Nós](../README.md#nós). Para dispensar o rótulo:

```bash
oc -n lateralshield-dns patch daemonset dns-sensor --type merge \
  -p '{"spec":{"template":{"spec":{"nodeSelector":{"lateralshield.dns/sensor":null}}}}}'
```

Aplicar o manifesto de novo volta a exigir o rótulo.

### 4. Sob demanda, sem instalar nada

Uma pessoa com acesso administrativo ao nó roda a captura à mão, por alguns segundos, e leva o JSON para fora. Não fica pod, SCC, ServiceAccount nem token no cluster.

O comando é o da [coleta mínima](#o-mínimo-tcpdump-awk-e-json), em uma sessão de depuração do nó (`oc debug node/<nó>`). O envio pode ser feito de outra máquina, com o `curl` da [seção de envio](#enviar-uma-amostra-com-curl): o nó não precisa alcançar o Mission Control.

Dois cuidados:

- a sessão de depuração de um nó é **privilegiada**: tem muito mais poder do que o DaemonSet. A troca é entre um privilégio pequeno e permanente e um privilégio grande, eventual e nas mãos de uma pessoa;
- o comando de captura foi validado assim pelo colaborador, em um nó com OVN-Kubernetes. Como obter o `tcpdump` na sessão (a imagem de depuração ou o `toolbox`) varia com a versão do OpenShift e não foi conferido aqui.

### 5. Captura do cliente, agregação à parte

Se o ambiente já tem um procedimento aprovado para capturar tráfego, o sensor pode fazer só a agregação, **sem privilégio nenhum**, em qualquer máquina com Bash e awk:

```bash
# No nó ou servidor, pelo procedimento do cliente. O essencial: saída de TEXTO, e não -w.
timeout --foreground -s INT 10 tcpdump -i any -nn -l -s 0 \
  'dst host 192.0.2.53 and dst port 53' > consultas.txt 2> estatisticas.txt

# Em qualquer máquina, como usuário comum: agrega e mostra o JSON.
LS_DNS_PLATAFORMA=openshift LS_DNS_NO=no-exemplo-1 LS_DNS_CLUSTER=cluster-exemplo \
LS_DNS_AMOSTRA_TS=2026-12-03T21:17:06Z LS_DNS_DURACAO=10 \
  lateralshield-dns-sensor analisar consultas.txt --erros estatisticas.txt --compacto > amostra.json
```

- `LS_DNS_AMOSTRA_TS` é o instante em que a captura começou, em UTC, e `LS_DNS_DURACAO`, quantos segundos ela durou. Sem eles, a amostra é registrada com a hora da agregação.
- `consultas.txt` contém os nomes consultados e os IPs de origem: trate-o como sensível e apague-o depois de agregar.
- `amostra.json` pode ser inspecionado antes de sair do ambiente. Para enviá-lo, veja [enviar uma amostra](#enviar-uma-amostra-com-curl).

### 7. Linux com systemd ou cron

Descrito no [README](../README.md#2c-linux-convencional). Para rodar sem o serviço permanente, `lateralshield-dns-sensor amostra` faz uma coleta única e mostra o JSON.

### Sem captura de pacotes

Há quem não aceite captura de pacotes em nenhuma forma. Os mesmos dados podem vir de outra fonte, como o registro de consultas do próprio servidor DNS, convertido para o [contrato](contrato.md) por um script do cliente. Isso **não está implementado nem foi testado** neste projeto, e ligar o registro de consultas no DNS do cluster é uma alteração no ambiente, com custo próprio.

## Coleta por conta própria

Tudo o que o Mission Control precisa é de um JSON no formato do [contrato](contrato.md), enviado com o token do ambiente. O coletor pode ser qualquer um.

### O mínimo: tcpdump, awk e JSON

O arquivo [`exemplos/coleta-minima.sh`](../exemplos/coleta-minima.sh) faz a coleta inteira em menos de cem linhas, e é testado junto com o restante do projeto. Para baixá-lo sem uma cópia do repositório:

```bash
curl -LO https://raw.githubusercontent.com/LucianoRed/lateralshield/main/dns-intelligence/exemplos/coleta-minima.sh
```

O núcleo dele é este:

```bash
SERVIDOR_DNS=192.0.2.53   # o IP do servidor DNS a observar
DURACAO=10

timeout --foreground -s INT "$DURACAO" \
  tcpdump -i any -nn -l -s 0 "dst host $SERVIDOR_DNS and dst port 53" 2> /dev/null |
  awk -v instante="$(date -u +%Y-%m-%dT%H:%M:%SZ)" -v no="$(hostname)" -v duracao="$DURACAO" '
    {
      origem = ""; nome = ""
      for (i = 1; i < NF; i++) {
        # Depois de "IP" ou "IP6" vem a origem, no formato endereço.porta.
        if (origem == "" && ($i == "IP" || $i == "IP6")) { origem = $(i + 1); sub(/[.][0-9]+$/, "", origem) }
        # O tipo da consulta termina em "?" (A?, AAAA?, TXT?), e o nome vem em seguida.
        else if ($i ~ /^[A-Za-z][A-Za-z0-9-]*[?]$/) { nome = tolower($(i + 1)); sub(/[.]$/, "", nome); break }
      }
      if (origem == "" || nome == "") next
      # O nome vem da rede: só passa o que tem formato de nome DNS.
      if (length(nome) > 253 || nome !~ /^[a-z0-9_-]+([.][a-z0-9_-]+)*$/ || origem !~ /^[0-9a-fA-F:.]+$/) next
      if (nome ~ /(^|[.])(cluster[.]local|in-addr[.]arpa|ip6[.]arpa)$/) next

      n = split(nome, rotulo, ".")
      dominio = (n >= 2 ? rotulo[n - 1] "." rotulo[n] : nome)
      total++
      consultas[dominio]++
      if (!((dominio, nome) in por_nome)) nomes[dominio]++
      por_nome[dominio, nome]++
      por_origem[dominio, origem]++
    }
    function mapa(tabela, dominio,    k, parte, saida, quantos) {
      saida = ""; quantos = 0
      for (k in tabela) {
        split(k, parte, SUBSEP)
        if (parte[1] != dominio || quantos >= 50) continue
        saida = saida (quantos++ ? "," : "") "\"" parte[2] "\":" tabela[k]
      }
      return "{" saida "}"
    }
    END {
      for (d in consultas) dominios++
      printf "{\"timestamp\":\"%s\",\"node\":\"%s\",\"sample_seconds\":%d,\"total_queries\":%d,\"unique_domains\":%d,\"domains\":{", instante, no, duracao, total, dominios
      for (d in consultas) {
        if (escritos >= 300) break
        printf "%s\"%s\":{\"queries\":%d,\"unique_fqdns\":%d,\"hostnames\":%s,\"sources\":%s}", (escritos++ ? "," : ""), d, consultas[d], nomes[d], mapa(por_nome, d), mapa(por_origem, d)
      }
      print "}}"
    }' > amostra.json
```

O que cada parte do comando de captura faz:

| Trecho | Função |
|---|---|
| `timeout --foreground -s INT 10` | Encerra a captura depois de 10 segundos. Sem o `--foreground`, o `timeout` interrompe também o awk |
| `-i any` | Todas as interfaces. É onde aparecem as consultas dos pods, antes do encaminhamento ao CoreDNS |
| `-nn` | Não resolve nomes nem portas: o tcpdump não gera consultas próprias |
| `-l` | Entrega cada linha ao awk assim que ela é escrita |
| `-s 0` | Captura o pacote inteiro, para o nome consultado não vir cortado |
| `dst host ... and dst port 53` | Só as consultas destinadas ao servidor DNS. As respostas e o restante do tráfego ficam de fora |

O resultado, com uma consulta de exemplo:

```json
{"timestamp":"2026-12-03T21:17:06Z","node":"no-exemplo-1","sample_seconds":10,"total_queries":6,"unique_domains":1,
 "domains":{"com.br":{"queries":6,"unique_fqdns":3,
   "hostnames":{"www.exemplo.com.br":3,"teste-1796332630.exemplo.com.br":2,"teste-1796332631.exemplo.com.br":1},
   "sources":{"192.0.2.126":6}}}}
```

O domínio aparece como `com.br`, e não `exemplo.com.br`, porque o exemplo agrupa pelos dois últimos rótulos. É a diferença mais visível para o sensor, que usa a lista de sufixos públicos; as demais estão no cabeçalho do arquivo.

### Enviar uma amostra com curl

```bash
curl --silent --show-error --max-time 15 --write-out '\nHTTP %{http_code}\n' \
  --header "Authorization: Bearer $(cat /etc/lateralshield/dns-sensor.token)" \
  --header 'Content-Type: application/json' \
  --data-binary @amostra.json \
  https://mission-control.apps.exemplo.com.br/api/dns/metrics
```

A resposta de uma amostra aceita, e a de uma recusada:

```
{"ok":true,"amostra":"v0-3f1c..."}
HTTP 200

{"erro":"invalido","mensagem":"Amostra recusada: nome de domínio inválido em domains."}
HTTP 422
```

- **Não use `-k`.** O certificado do Mission Control deve ser validado. Se a rota usa uma autoridade interna, acrescente `--cacert <arquivo>`.
- Assim o token aparece na lista de processos pelo instante em que o curl roda. Em um servidor compartilhado, passe-o por arquivo de configuração, como faz o `coleta-minima.sh`.
- Com o sensor instalado e configurado, `lateralshield-dns-sensor enviar amostra.json` faz o mesmo, com novas tentativas e sem expor o token.
- Enviar duas vezes a mesma amostra não a conta duas vezes: a segunda resposta traz `"duplicada": true`.
- Os códigos de resposta e o que fazer com cada um estão em [contrato.md](contrato.md#envio).

O token vem de **DNS Intelligence > Sensores e ajustes**, no Mission Control. Ele só serve para enviar amostras.

### O que um coletor próprio precisa cuidar

O contrato diz o que o JSON deve conter. Estes pontos dizem o que o sensor aprendeu no caminho:

- **Trate o nome consultado como dado hostil.** Ele é escolhido por quem faz a consulta. Valide o formato antes de usá-lo e nunca o ponha em linha de comando, em nome de arquivo ou em `eval`. O Mission Control recusa a amostra inteira se um nome estiver fora do formato.
- **Não grave pacotes.** Use a saída de texto. Um arquivo PCAP de DNS em disco é um vazamento esperando acontecer.
- **Limite a memória.** Um tunelamento gera um nome novo por consulta. Sem um teto de pacotes ou de nomes, o coletor cresce junto.
- **Limite o JSON.** O Mission Control aceita até 1.000 domínios por amostra, 1.000 nomes e 1.000 origens por domínio, e 1 MiB no total.
- **Use a duração real da captura** em `sample_seconds`, ou em `capture_duration`. É o divisor das taxas do painel.
- **Diferencie "não vi nada" de "não consegui olhar".** Uma captura que falhou e uma captura sem consultas produzem o mesmo JSON vazio se o script não conferir o código de saída do tcpdump. O contrato tem `capture_status` para isso.
- **O tcpdump escreve "1 packet captured", no singular.** Quem lê as estatísticas dele precisa aceitar as duas formas. O sensor errou isso na primeira versão.
- **Fuso.** O `timestamp` é em UTC.
- **Um identificador por coletor.** No formato mínimo, o `node` identifica o sensor dentro do ambiente: dois coletores com o mesmo `node` se misturam.

## Perguntas comuns do time de segurança

**O sensor pode capturar outro tráfego?**
O sensor, não: o filtro é fixo, montado a partir de endereços e portas validados. Mas a capability `NET_RAW` é do binário do tcpdump, e quem conseguir executar comandos dentro do contêiner pode chamá-lo com outro filtro. É o risco principal, e está em [segurança](seguranca.md#riscos-que-sobram).

**Algum pacote é gravado?**
Não. O tcpdump escreve texto em um pipe, e o awk guarda contadores. Não há opção de configuração que ligue a gravação: as opções extras do tcpdump vêm de uma lista fechada, que não inclui as que gravam pacotes (`-w`), leem arquivos ou executam comandos (`-z`).

**O que sai do nó?**
O JSON da amostra, para o endereço configurado, e a chamada de listar pods, para a API do cluster. Nada mais. `lateralshield-dns-sensor amostra` mostra exatamente o conteúdo.

**E se o Mission Control for comprometido?**
Quem o controla lê os dados que os sensores enviaram. Não ganha acesso aos nós: o sensor não executa nada do que recebe, e só usa o código HTTP da resposta.

**E se o token do ambiente vazar?**
Dá para enviar amostras falsas para aquele ambiente, e só. Troque o token em **Sensores e ajustes**: o antigo para de valer na hora.

**Como desligar rápido?**
`oc -n lateralshield-dns delete daemonset dns-sensor` remove os pods e não deixa nada nos nós, além do rótulo. Para desligar um nó só, retire o rótulo dele: `oc label node <nó> lateralshield.dns/sensor-`. No Mission Control, `MC_DNS=off` fecha o endereço de ingestão.

**O sensor afeta o DNS se falhar?**
Não. Ele não está no caminho das consultas: lê uma cópia. Se o pod morrer, o DNS segue igual.

**Dá para rodar sem `hostNetwork`?**
Não para ver as consultas dos pods. Elas passam pela rede do nó, e um pod comum só enxerga o próprio tráfego.

**Dá para rodar sem `allowPrivilegeEscalation`?**
Só rodando como root com mais capabilities, o que em teste se mostrou pior. A explicação está em [segurança](seguranca.md#no-openshift-e-no-kubernetes).

**Quem pode usar a SCC?**
Só a ServiceAccount `dns-sensor`, no namespace `lateralshield-dns`, por um RoleBinding. A SCC não cita usuários nem grupos. Quem puder criar pods com essa ServiceAccount também a usa: restrinja a escrita no namespace.

**Um workload consegue enganar o sensor?**
Consegue se esconder dele, de várias formas, descritas em [segurança](seguranca.md#como-um-workload-pode-se-esconder-do-sensor). O sensor dá visibilidade; quem impede o canal são os controles de contenção.
