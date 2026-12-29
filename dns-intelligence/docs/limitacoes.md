# Limitações, amostragem e overhead

O DNS Intelligence troca precisão por simplicidade: um script, uma captura curta e um resumo. Esta página diz o que ele não vê, como ler os números e quanto ele custa.

## O que o sensor não vê

| Fora do alcance | Consequência |
|---|---|
| **DNS sobre HTTPS e DNS sobre TLS** | Consultas cifradas, na porta 443 ou 853, não são vistas. Uma carga que usa um resolvedor DoH público fala com fora sem aparecer aqui |
| **Consultas a servidores não observados** | No OpenShift o padrão é observar só o serviço DNS do cluster. Um pod que consulta um resolvedor externo diretamente, contornando o DNS do cluster, não aparece. Para ver esse tráfego, use `LS_DNS_SERVIDORES=todos`, sabendo que as consultas encaminhadas pelo CoreDNS passam a contar também |
| **Portas que não são a 53** | Só as portas de `LS_DNS_PORTAS` |
| **Respostas** | O sensor conta consultas. Não vê respostas, `NXDOMAIN` nem o tamanho do que voltou |
| **O que acontece entre duas amostras** | Com 10 segundos a cada 60, cinco sextos do tempo não são observados |
| **Pods na rede do nó** | Compartilham o IP do nó: aparecem com o IP, sem pod associado |
| **Nós sem sensor** | Nós sem o rótulo `lateralshield.dns/sensor=sim`, que é o padrão, sem a tolerância necessária ou com o sensor em falha |
| **Canais que não são DNS** | HTTP, ICMP, armazenamento em nuvem e qualquer outro |

Por isso **a ausência de consultas suspeitas não comprova que uma invasão foi erradicada**. O painel mostra o que foi visto, e não o que aconteceu.

O que fica fora desta versão e pode ser avaliado depois: respostas `NXDOMAIN`, consultas diretas que contornam o DNS do cluster, DNS sobre TLS e DNS sobre HTTPS.

## Limitações do parser

O sensor não decodifica pacotes: ele lê o texto que o `tcpdump` escreve. Isso o mantém pequeno e tem consequências:

- **Depende do formato de texto do tcpdump.** Foi conferido com as versões 4.9 e 4.99, que escrevem a linha de formas diferentes. Uma versão futura que mude o formato exige ajuste; os testes com fixtures existem para detectar isso.
- **DNS sobre TCP.** O `tcpdump` só mostra a consulta quando ela cabe inteira em um segmento e vem no início dele, o que é o caso comum. Uma consulta dividida entre segmentos não é contada. Os segmentos de controle da conexão são ignorados.
- **Só a primeira pergunta** de cada pacote é contada. Pacotes com mais de uma pergunta são raros.
- **Tipos de registro em lista fixa.** São contados pelo nome os tipos comuns (`A`, `AAAA`, `CNAME`, `MX`, `NS`, `PTR`, `SOA`, `SRV`, `TXT`, `HTTPS`, `SVCB`, `CAA`, `NAPTR`, `DS`, `DNSKEY` e `ANY`). Qualquer outro, e as consultas com classe fora do padrão, entram como `OTHER`.
- **Nomes com espaço.** O tcpdump escreve o espaço como está, o que cortaria o nome. Essas consultas são contadas como inválidas, e não atribuídas ao pedaço lido.
- **Nomes com caracteres fora de `a-z`, `0-9`, `-` e `_`** são descartados e somados em `queries_invalid`. Isso inclui nomes com bytes arbitrários, que o tcpdump escreve com escape. O painel mostra essa soma e avisa quando ela passa de 5% do que foi visto: é também uma forma de [esconder consultas](seguranca.md#como-um-workload-pode-se-esconder-do-sensor).
- **Caixa.** Os nomes são convertidos para minúsculas: `WwW.Exemplo.COM.br` e `www.exemplo.com.br` são o mesmo nome.
- **Duplicidades.** Com a captura em `any`, o mesmo pacote pode aparecer em mais de uma interface. O sensor descarta o que tiver a mesma origem, porta, identificador de consulta, tipo e nome dentro da amostra. Uma retransmissão legítima tem esses mesmos campos e também é descartada.
- **Uma interface por sensor**: `any` ou uma interface nomeada.

### Domínio registrável

Os nomes são agrupados pelo domínio registrável, com a [Public Suffix List](https://publicsuffix.org): `a.b.exemplo.com.br` vai para `exemplo.com.br`. A lista inclui a seção privada, de modo que `cliente.github.io` é um domínio próprio, e não parte de `github.io`.

- A lista é a da data em que `sufixos-publicos.txt` foi gerado. Sufixos criados depois caem na regra geral, dos dois últimos rótulos.
- **Sem a lista**, o sensor agrupa sempre pelos dois últimos rótulos: `exemplo.com.br` vira `com.br`, junto com todos os outros domínios `.com.br`. A amostra sai com `domain_method: "fallback"` e o painel avisa. É um modo de emergência: os rankings e as heurísticas por domínio perdem o sentido para sufixos de mais de um nível.
- Domínios internos sem sufixo público (`servidor.rede.interna`) são agrupados pelos dois últimos rótulos.

### Sufixos internos

No OpenShift e no Kubernetes ficam fora da contagem `cluster.local`, as zonas de resolução reversa e os **sufixos de busca do `resolv.conf` do pod**. Sem isso, cada nome externo consultado por um pod apareceria várias vezes, uma para cada sufixo que o resolvedor tenta antes.

O efeito colateral: se o domínio de busca dos nós for o domínio da própria organização (`exemplo.com.br`), **todas as consultas a ele ficam fora**, e não só as tentativas do resolvedor. As consultas excluídas são contadas em `queries_excluded`, e a lista de sufixos vai em cada amostra, em `excluded_suffixes`. Para manter o domínio na contagem, defina `LS_DNS_SUFIXOS_AUTO` como `nao` e informe os sufixos em `LS_DNS_SUFIXOS_INTERNOS`.

## Como ler os números

**As contagens são de amostras, e não do período.** Seis consultas em uma amostra de 10 segundos não são "seis consultas por minuto", nem "trinta e seis": são seis consultas em 10 segundos observados. O painel segue três regras:

- as taxas são **consultas por segundo observado**: consultas divididas pelos segundos de captura, e não pelo tempo do relógio;
- as contagens levam a palavra "observadas";
- a **cobertura** diz quanto do período foi de fato capturado. Com o padrão, perto de 17%.

O que a amostragem favorece e o que ela perde:

| Comportamento | Com 10 s a cada 60 s |
|---|---|
| Tráfego constante (tunelamento em andamento, sinalização frequente) | Aparece em quase toda amostra |
| Rajada curta (uma exfiltração de segundos) | Pode cair inteira entre duas amostras |
| Evento raro (uma consulta por hora) | Aparece em uma fração pequena das horas |

Para acompanhar um incidente, use a [captura contínua](../README.md#durante-um-incidente-captura-contínua).

**Limites de cardinalidade.** Os contadores (`total_queries`, `unique_fqdns`, as consultas e os nomes distintos de cada domínio) são exatos. As listas não: por domínio, o sensor envia os nomes e os pares mais consultados, até o limite, e soma o restante. Os rankings de hostnames, IPs, pods e namespaces vêm dessas listas.

**Resolução no tempo.** O volume é guardado por amostra durante a retenção curta. Os detalhes (quem consultou qual nome) são somados em janelas de 10 minutos, e os agregados por domínio, por hora. As heurísticas avaliam cada domínio por hora.

## Heurísticas

Cada heurística é uma regra simples, com limite ajustável em **Sensores e ajustes**. Um domínio com sinal é um candidato a investigação, e não um veredito.

| Sinal | Regra | Falso positivo comum |
|---|---|---|
| Volume alto | Consultas por segundo observado acima do limite | Domínio muito usado pela aplicação |
| Muitos nomes distintos | Muitos nomes diferentes em uma amostra, e a maior parte das consultas com nome diferente | CDNs e serviços que põem um identificador no nome |
| Subdomínio longo | Um rótulo acima do limite de caracteres | Nomes gerados por serviços de nuvem |
| Aparência aleatória | Entropia alta em um rótulo de 16 caracteres ou mais | Identificadores e hashes em nomes legítimos |
| Consultas TXT em volume | Muitas consultas TXT, e a maior parte das consultas do domínio | Validação de e-mail e de certificados |
| Domínio novo, várias origens | Visto pela primeira vez há pouco e já consultado por várias origens | Uma implantação nova |
| Consultas regulares | Presente em quase todas as amostras, com pouco volume e poucas origens | Qualquer verificação periódica |
| Crescimento repentino | Taxa várias vezes acima da média do restante do período | Um pico de uso |

- **"Muitos nomes distintos"** usa por padrão a proporção de 0,4, e não um valor perto de 1: um resolvedor comum consulta cada nome duas vezes, em A e AAAA, e metade das consultas tem o nome repetido. Foi o que se viu no teste em cluster.
- **A entropia** é calculada sobre os nomes que chegam ao Mission Control, que são exemplos, e não todos. Com dados em hexadecimal ela fica perto do limite padrão: o sinal "muitos nomes distintos" é mais confiável para tunelamento.
- **"Domínio novo"** só é avaliado quando já existe histórico anterior ao período de comparação. Nas primeiras horas de uso, tudo seria novo.
- **"Consultas regulares"** só é avaliado quando pelo menos metade da hora foi capturada, o que na prática exige a captura contínua. Com amostras curtas e espaçadas não há resolução para medir regularidade: qualquer domínio consultado com frequência pareceria periódico.
- **"Crescimento repentino"** precisa de pelo menos seis intervalos com dados no período escolhido: horas, ou dias nos períodos de 30 e 90 dias.
- A **lista de permitidos** tira um domínio, e os subdomínios dele, da marcação. Ele continua nos rankings.
- Mudar um limite vale também para o histórico: as heurísticas são avaliadas na consulta, sobre os agregados guardados.

## Overhead

### No nó ou no servidor

Medido em contêiner, em uma máquina de desenvolvimento (ARM64, imagem UBI 9, amostra de 10 segundos). **Servem de ordem de grandeza, e não de garantia**: repita a medição no seu ambiente.

| Situação | CPU por amostra | Memória de pico | Pacotes descartados |
|---|---|---|---|
| Sem consultas | 0,13 s | 7 MiB | 0 |
| 20 mil consultas (o limite padrão de pacotes) | 0,4 s | 11 MiB | 0 |
| Pior caso: 20 mil consultas, todas com nomes distintos de 253 caracteres | não medido | 98 MiB, contando os arquivos de trabalho em memória | não se aplica (entrada gravada) |
| 30 mil consultas em rajada, limite elevado para 100 mil | 0,6 s | 13 MiB | 0 |

No modo padrão, uma amostra por minuto, isso é menos de 1% de uma CPU. Em um cluster OpenShift 4.22 de laboratório, cada sensor ocupou 2 MiB de memória e até 9 millicores, sem descartar pacotes, com um pod de teste fazendo cerca de 150 consultas por segundo. A captura contínua multiplica o custo pela razão entre o tempo capturado e o intervalo.

O sensor se protege de três formas:

- **limite de pacotes** (`LS_DNS_MAX_PACOTES`): ao atingi-lo, a captura termina antes do tempo e a amostra sai como parcial. Limita CPU e memória durante uma enxurrada;
- **limites de cardinalidade e de tamanho** do JSON;
- **limites do contêiner** (192 MiB e 200 millicores) ou da unidade do systemd (128 MiB e 20% de uma CPU). No uso comum o sensor ocupa poucos MiB; o limite existe para o pior caso;
- **limpeza de restos**: se uma execução for morta à força, o diretório de trabalho dela é removido na execução seguinte.

O sensor não está no caminho das consultas: se ele falhar, o DNS continua funcionando. A captura copia os pacotes que passam pelo filtro; em um nó com volume muito alto de DNS, observe a coluna de pacotes descartados.

### Como medir

Em um nó ou servidor de **laboratório**:

```bash
# 1. Linha de base: CPU e memória do nó sem o sensor, por alguns minutos.

# 2. Uma amostra isolada, com o consumo do processo e dos filhos.
sudo /usr/bin/time -v lateralshield-dns-sensor amostra --compacto > /tmp/amostra.json
#    "User time" + "System time" é a CPU; "Maximum resident set size", a memória de pico.

# 3. O que a amostra diz da própria captura.
python3 -c "import json; d = json.load(open('/tmp/amostra.json')); print({k: d[k] for k in ('capture_status', 'capture_duration', 'packets_captured', 'packets_dropped', 'total_queries', 'limits_hit')})"
```

No OpenShift, com o sensor já instalado:

```bash
oc adm top pods -n lateralshield-dns                 # CPU e memória de cada sensor
oc -n lateralshield-dns get pods -o wide             # reinícios: um sensor reiniciando bateu no limite de memória
```

E no painel, em **Visão geral**: pacotes descartados e amostras parciais.

Critérios para considerar o overhead aceitável: nenhum pacote descartado em operação normal, nenhum reinício por memória e CPU do sensor abaixo de 1% de um núcleo no modo padrão. Se a captura descartar pacotes, reduza a duração ou limite a interface antes de aumentar os limites.

Para produzir carga de teste em laboratório, `testes/gerar.py carga` envia 30 mil consultas a um destino no loopback, dentro de um contêiner. Não o aponte para um servidor DNS real.

### No Mission Control

| Tabela | Uma linha por | Retenção padrão |
|---|---|---|
| `mc_dns_amostra` | amostra | 7 dias |
| `mc_dns_detalhe` | sensor, janela de 10 minutos, domínio, nome, origem e pod | 7 dias |
| `mc_dns_hora` | sensor e hora | 90 dias |
| `mc_dns_dominio` | sensor, hora e domínio | 90 dias |

A tabela que cresce é a de detalhes. Em um MySQL 8.0 de teste, com 500 mil linhas sintéticas, cada linha ocupou cerca de **0,7 KiB**, somando os índices. Para estimar:

```
linhas por dia ≈ sensores × 144 × combinações distintas de nome, origem e pod por janela de 10 minutos
espaço dos detalhes ≈ linhas por dia × dias de retenção × 0,7 KiB
```

Um nó cujos pods fazem 50 combinações distintas a cada 10 minutos gera 7.200 linhas por dia: perto de 35 MiB em 7 dias. Vinte nós assim ocupam cerca de 700 MiB só com os detalhes.

**O volume padrão do Mission Control, de 1 Gi, serve para poucos nós.** Antes de instalar o sensor em um cluster inteiro, aumente o volume do MySQL ou reduza a retenção dos detalhes em **Sensores e ajustes**. Os agregados por domínio também crescem: uma linha por sensor, hora e domínio, guardada por 90 dias.

O que contém o crescimento durante um tunelamento, quando cada consulta tem um nome novo:

- o sensor envia no máximo `LS_DNS_MAX_DETALHES` pares por domínio em cada amostra;
- o Mission Control guarda no máximo `MC_DNS_EXEMPLOS` nomes por domínio em cada amostra, e soma o restante por origem;
- os contadores do domínio continuam exatos, e é neles que as heurísticas se apoiam.

A ingestão de uma amostra levou perto de 15 ms no ambiente de teste, e o painel respondeu em menos de um segundo com 1.600 amostras de 5 sensores. Não houve teste com dezenas de sensores nem com meses de histórico.
