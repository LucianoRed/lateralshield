# Segurança do DNS Intelligence

O sensor é um componente a mais dentro do ambiente que ele ajuda a proteger, roda com privilégio de rede e produz dados sensíveis. Esta página é para o time de segurança que vai decidir se ele entra: diz o que ele pode fazer, o que limita isso, **os riscos que sobram** e o que foi de fato verificado.

Não existe sensor de rede sem risco. O que esta página pretende é que a decisão seja tomada sabendo qual é ele. Se o risco não for aceitável, [há formas de coletar os mesmos dados com menos privilégio ou sem instalar nada](sensor.md#formas-de-rodar).

- [Resumo](#resumo)
- [O que o sensor é](#o-que-o-sensor-é)
- [Privilégios](#privilégios)
- [Riscos que sobram](#riscos-que-sobram)
- [Entradas não confiáveis](#entradas-não-confiáveis)
- [Como um workload pode se esconder do sensor](#como-um-workload-pode-se-esconder-do-sensor)
- [Credenciais e trânsito](#credenciais-e-trânsito)
- [O Mission Control](#o-mission-control)
- [Privacidade](#privacidade)
- [O que foi verificado](#o-que-foi-verificado)
- [Lista de conferência](#lista-de-conferência)

## Resumo

| Pergunta | Resposta |
|---|---|
| Roda como root? | No OpenShift e no Kubernetes, não: UID 1001. Em Linux com systemd, sim, com quatro capabilities e as demais retiradas |
| É privilegiado? | Não. Sem `privileged`, sem `hostPath`, sem PID ou IPC do nó |
| Que privilégio tem? | A rede do nó (`hostNetwork`) e a capability `NET_RAW`, só no binário do tcpdump |
| Qual é o maior risco? | Quem conseguir executar comandos dentro do contêiner pode usar o tcpdump para ler outro tráfego da rede do nó, e alcança o que só a rede do nó alcança |
| Dados da rede viram comando? | Não foi encontrado nenhum caminho, em duas revisões do código, uma delas feita sem conhecer as conclusões da outra |
| Pode ser enganado? | Sim. Um workload pode esconder consultas do sensor de várias formas. O sensor é um instrumento de visibilidade, e não uma barreira |
| Guarda pacotes? | Não |
| Foi testado em produção? | Não. Em contêineres e em um cluster de laboratório |

## O que o sensor é

- **Observação passiva.** Ele lê o tráfego DNS e envia um resumo. Não bloqueia consultas, não responde a elas e não altera o DNS, a rede nem o sistema operacional. Esta versão não tem bloqueio automático.
- **Sem pacotes guardados.** Não grava arquivos PCAP. A captura passa por um pipe para a agregação e some. Do tráfego ficam só os nomes consultados, os IPs de origem e as contagens.
- **Sem canal de comando.** O Mission Control não envia nada ao sensor além da resposta à amostra, e o sensor não executa nada do que recebe.
- **Auditável.** Um script Bash de perto de mil linhas, sem binário próprio e sem código baixado em execução. [O sensor em detalhe](sensor.md) mostra cada comando que ele roda.

## Privilégios

### No OpenShift e no Kubernetes

| Item | Valor | Por quê |
|---|---|---|
| Usuário | UID 1001, fixado pela SCC | Nenhuma etapa precisa de root |
| Modo privilegiado | Não | Proibido pela SCC |
| Capabilities | Todas removidas, só `NET_RAW` permitida | É o que abre o socket de captura |
| Rede | `hostNetwork` | É onde passam as consultas dos pods ao serviço DNS |
| Sistema de arquivos | Somente leitura | Os arquivos de trabalho ficam em volumes em memória |
| Volumes do nó (`hostPath`) | Nenhum | Proibidos pela SCC |
| PID e IPC do nó | Não | Proibidos pela SCC |
| Seccomp | `RuntimeDefault` | |
| API do cluster | `list` em `pods` | Associar o IP de origem ao pod |

**Como a capability chega ao tcpdump.** `NET_RAW` não é dada ao contêiner inteiro: ela está no binário do `tcpdump` (capability de arquivo). O Bash, o awk e o curl, que tratam os dados vindos da rede, rodam sem nenhuma capability efetiva. Só o processo do tcpdump a recebe, ao iniciar.

**Por que `allowPrivilegeEscalation: true`.** Com a elevação proibida, o kernel ignora capabilities de arquivo, e o tcpdump não captura. Para que isso não abra outra porta, a imagem é construída **sem nenhum outro binário com setuid, setgid ou capability de arquivo**: a imagem base traz alguns (`mount`, `umount`, `newuidmap` e outros), o build os remove e falha se sobrar algum além do tcpdump. O conjunto de capabilities que um processo do contêiner pode obter continua limitado a `NET_RAW`.

**`NET_ADMIN` não é necessário.** A captura em `any` funcionou só com `NET_RAW`, em contêiner e em um cluster OpenShift 4.22.

**Por que não root com menos privilégio.** A alternativa seria rodar como root e manter `allowPrivilegeEscalation: false`. Em teste, o `tcpdump` do RHEL recusou-se a capturar sem as capabilities `SETUID` e `SETGID`, porque como root ele sempre tenta trocar de usuário, e com elas a captura não terminava mais, porque sem `KILL` o root não consegue sinalizar o processo que trocou de usuário. Root com quatro capabilities é pior do que um usuário comum com uma.

**O SELinux não confina este pod.** No cluster de teste, o processo do sensor rodou com o tipo `spc_t`, e não `container_t`, embora a SCC tenha atribuído um nível MCS ao pod. É o tipo sem confinamento que o OpenShift usou para este pod na rede do nó. Na prática, a contenção do sensor vem do usuário sem privilégio, da falta de capabilities, do sistema de arquivos somente leitura e do seccomp, e não do SELinux. Não foi testado se o mesmo vale em outras versões.

### Em Linux convencional

O serviço roda como **root**. A unidade do systemd restringe o que esse root pode fazer:

- `CapabilityBoundingSet`: só `NET_RAW`, `SETUID`, `SETGID` e `KILL`. As três últimas existem porque o tcpdump troca para um usuário sem privilégio depois de abrir a captura, e o `timeout` precisa encerrá-lo. Em teste, o processo do tcpdump rodou com o UID 72 e sem nenhuma capability efetiva;
- `NoNewPrivileges`, `SystemCallFilter=@system-service`, `ProtectSystem=strict` (sistema de arquivos somente leitura), `ProtectHome`, `PrivateTmp`, `PrivateDevices`, `RestrictAddressFamilies`, `RestrictSUIDSGID` e as proteções de kernel, relógio e nome do host;
- `MemoryMax=128M` e `CPUQuota=20%`.

O que essas restrições não tiram: o root do serviço ainda lê os arquivos do sistema que o root lê, fora `/home` e `/root`, e com `KILL`, `SETUID` e `SETGID` pode sinalizar processos de outros usuários e assumir o UID deles. Isso só importa se o próprio sensor for comprometido.

Uma variação **sem root**, com usuário dinâmico e a configuração entregue como credencial do systemd, foi tentada e **não passou no teste**: no ambiente de teste o systemd não entregou a configuração ao serviço. Ela não foi incluída. É a melhoria mais clara que falta em Linux.

Com o **cron** nenhuma dessas restrições existe: o sensor roda como root comum. Use o timer do systemd sempre que houver.

## Riscos que sobram

Em ordem de importância. Todos supõem que alguém já conseguiu executar comandos **dentro** do sensor, ou alterar a configuração dele.

**1. Leitura de outro tráfego da rede do nó.** O filtro de captura limita o que o sensor lê, e não o que o tcpdump *pode* ler. Quem executar comandos no contêiner pode chamá-lo com outro filtro e ver o tráfego não cifrado que passa pelas interfaces do nó, inclusive o de outros pods. Ele não consegue forjar pacotes: só o tcpdump tem a capability, e o tcpdump não envia. É o custo de qualquer sensor de rede, e o motivo de o sensor rodar sem root, sem escrita e com poucos binários.

**2. O que a rede do nó alcança.** Em `hostNetwork`, o contêiner alcança serviços que só escutam no próprio nó e, em nuvem, o endereço de metadados da instância, que pode entregar credenciais do papel do nó. O contêiner tem o `curl`. Onde o provedor permite, restrinja o acesso aos metadados nos nós.

**3. Quem altera o namespace controla o sensor.** Quem pode editar o ConfigMap, o Secret ou o DaemonSet de `lateralshield-dns` pode apontar o envio para outro servidor, trocar a imagem ou criar um pod com a mesma ServiceAccount, que herda a SCC. Trate o namespace como infraestrutura e restrinja a escrita nele. As variáveis de configuração que poderiam virar execução de comando (o awk e as opções extras do tcpdump) só aceitam valores de uma lista fechada.

**4. A imagem.** O manifesto aponta para a imagem que o projeto publica, `quay.io/ricardi/dns-sensor`, construída pelo GitHub Actions a partir do `Containerfile` da `main`. Ela existe para a instalação funcionar em laboratório sem um passo de construção, e traz um risco de cadeia de suprimentos que precisa ser decidido, e não herdado: quem controla a conta do Quay.io ou o workflow do projeto controla o conteúdo de um pod que roda na rede dos nós escolhidos por quem usa o manifesto como veio. A imagem não é assinada, e as etiquetas podem ser regravadas. Em produção, a imagem deve vir do registro do próprio cliente, construída no processo dele; se a publicada for usada, fixe-a pelo resumo (`@sha256:`), depois de conferir o conteúdo. A imagem base é a UBI 9, referenciada por etiqueta no `Containerfile`: fixe o resumo dela no seu processo de build se a sua política exigir.

**5. Listar pods mostra o cluster inteiro.** A permissão `list pods` não pode ser restrita ao nó pelo RBAC. O token da ServiceAccount, se roubado, revela nomes, namespaces, IPs e a especificação de todos os pods, inclusive variáveis de ambiente escritas diretamente nela. Não dá acesso a Secrets. [Dá para rodar sem essa permissão](sensor.md#2-daemonset-sem-acesso-à-api-do-cluster): o painel passa a mostrar só os IPs.

**6. O token do ambiente está em todos os nós com sensor.** Com ele é possível enviar amostras falsas para o ambiente, e nada mais. Troque-o em **Sensores e ajustes** se houver suspeita.

**7. O admission do namespace.** O namespace leva os rótulos de admissão `privileged`, necessários para `hostNetwork` e `NET_RAW`. No OpenShift, a SCC continua limitando o que cada pod pode pedir. Em Kubernetes sem OpenShift não há SCC: só o RBAC impede que outro pod, nesse namespace, seja criado com privilégio total.

**8. Sobra depois da remoção.** Apagar só o namespace deixa a SCC, o ClusterRole e o ClusterRoleBinding. Remova com os dois arquivos de `openshift/`, como no [README](../README.md#remoção).

## Entradas não confiáveis

O sensor trata dados escolhidos por terceiros. O caminho de cada um:

| Entrada | Quem controla | O que o sensor faz com ela |
|---|---|---|
| Pacotes destinados à porta 53 | Qualquer workload do nó | O tcpdump os converte em texto, com os bytes de controle escapados. O awk extrai origem, tipo e nome, e só aceita o nome com formato de nome DNS e o tipo de uma lista fixa. O resultado vai para arquivos no diretório de trabalho. Nada disso passa por shell, linha de comando ou nome de arquivo |
| Resposta do Mission Control | Quem controlar o servidor, com um certificado válido | Só o código HTTP decide o que o sensor faz. O corpo tem tamanho limitado e vai para o log sem caracteres de controle, cortado |
| Resposta da API do cluster | A API | O `jq` extrai IP, namespace e nome, que passam por validação de formato |
| `/etc/resolv.conf` | Quem administra o nó | Os servidores precisam ter forma de IP. Um sufixo de busca só é excluído da contagem se tiver mais de um rótulo e não for um sufixo público |
| Configuração | Quem administra o sensor | Lida linha a linha, como dado. Interface, portas, servidores, o awk e as opções do tcpdump são validados antes de chegar a uma linha de comando |

O próprio tcpdump interpreta pacotes hostis, e analisadores de pacote já tiveram falhas. Por isso ele roda com o mínimo: no contêiner, como usuário comum, só com `NET_RAW`, sem escrita em disco e sob seccomp; em Linux, ele mesmo abandona o root logo depois de abrir a captura. Mantenha o pacote do tcpdump atualizado, reconstruindo a imagem.

## Como um workload pode se esconder do sensor

Um sensor passivo e por amostragem pode ser contornado. Quem controla um workload consegue:

- **usar um canal que o sensor não vê**: DNS sobre HTTPS, um resolvedor externo consultado diretamente, ou qualquer protocolo que não seja DNS;
- **consultar pouco**, ou entre uma amostra e outra;
- **usar nomes fora do formato de nome DNS** (com `=`, `+`, `/` ou espaços nos rótulos). O sensor não os conta em nenhum domínio. Ele os soma como inválidos, e o painel avisa quando a parcela é alta;
- **encher a janela de captura**: uma enxurrada de consultas atinge o limite de pacotes e encurta o que é observado. A amostra sai marcada como parcial, e o painel conta as amostras interrompidas;
- **tunelar sob uma zona de resolução reversa** (`in-addr.arpa`, `ip6.arpa`), que por padrão fica fora da contagem. Só é possível para quem tem uma zona reversa delegada. Para contar essas zonas, retire-as de `LS_DNS_SUFIXOS_INTERNOS`.

Dois desvios desse tipo foram corrigidos depois de uma revisão independente: um workload conseguia fazer o Mission Control **recusar todas as amostras do nó**, enviando consultas com dezenas de tipos de registro diferentes, e conseguia **registrar as próprias consultas em domínios falsos**, pondo um espaço no nome. Hoje os tipos vêm de uma lista fixa, um nome com espaço é contado como inválido e, quando uma amostra é recusada, o sensor avisa o painel em vez de se calar.

A conclusão prática: **a ausência de sinais no painel não comprova que não há tunelamento**. O DNS Intelligence aumenta o custo de se esconder e dá visibilidade do caso comum. Os controles de contenção do [catálogo](../../catalogo/INDICE.md), que restringem para onde um workload pode falar, são o que impede o canal.

## Credenciais e trânsito

- **Um token por ambiente**, gerado pelo Mission Control com 192 bits aleatórios. No banco fica só o hash; o token aparece uma vez, na criação.
- O token **só envia amostras**: não lê o painel, não exporta dados e não acessa nenhum outro endereço da API. A senha do painel, por sua vez, não serve para enviar amostras.
- No OpenShift o token fica em um Secret montado como arquivo, e não em variável de ambiente. Em Linux, em `/etc/lateralshield/dns-sensor.token`, com permissão `0600`.
- O sensor entrega o token ao curl pela entrada padrão, para ele não aparecer na lista de processos, e não o escreve em log nem na saída de `verificar`.
- **HTTPS com validação do certificado**, sempre: não há `-k` no código, redirecionamentos não são seguidos e o arquivo de configuração pessoal do curl é ignorado. O sensor recusa endereços `http://`. A opção `LS_DNS_PERMITIR_HTTP` existe só para teste local e gera um aviso a cada execução.
- O **buffer local** é opcional e desligado por padrão. Quando ligado, fica em diretório `0700` do próprio usuário (um atalho ou um diretório de outro usuário é recusado), com arquivos `0600` e quantidade limitada. Os arquivos contêm os nomes consultados.

## O Mission Control

- **Validação rigorosa da entrada.** Cada campo da amostra tem tipo, formato e limite. Nomes de domínio e de host só passam se tiverem o formato de um nome DNS; IPs, se forem IPs. Uma amostra com um desses campos inválido é recusada inteira.
- **Nomes são dados não confiáveis.** Um nome consultado é escolhido por quem faz a consulta, inclusive um invasor. Eles entram no banco só por consultas parametrizadas, saem na página sempre escapados e nunca vão para o log do servidor.
- **Limites.** Tamanho da amostra, domínios e detalhes por amostra, amostras por minuto de cada sensor e sensores por ambiente. Veja a tabela no [README](../README.md#configuração-do-mission-control).
- **Idempotência** pelo identificador da amostra.
- **O endereço de ingestão fica exposto na rota** do Mission Control, sem a senha do painel: ele exige o token do ambiente e recusa todo o resto. Enquanto nenhum ambiente for criado, nada é aceito. Para fechá-lo, `MC_DNS=off`.
- **Acesso aos dados.** Todas as consultas do painel exigem o usuário do Mission Control. O Mission Control tem **um único usuário**: quem tem a senha vê todos os ambientes e todos os detalhes. Não há perfis nem separação por ambiente.
- **Retenção limitada**: 7 dias para os detalhes e 90 para os agregados, por padrão. A limpeza roda sozinha, no máximo uma vez por hora.

## Privacidade

Os nomes consultados dizem muito: quais serviços uma aplicação usa, que fornecedores a organização tem e, durante um tunelamento, **o próprio dado que está sendo levado para fora**, codificado no subdomínio. Trate o banco do Mission Control, o buffer do sensor e qualquer captura de tela do painel como informação sensível.

- O sensor guarda o nome consultado, o IP de origem e a contagem. Não guarda respostas nem o conteúdo de nenhum outro tráfego.
- Os dados do DNS Intelligence não entram na cópia de segurança em JSON nem nos relatórios do Mission Control.
- Para um domínio com muitos nomes distintos, o Mission Control guarda só alguns exemplos por amostra (`MC_DNS_EXEMPLOS`), e não todos.
- Em ambientes com dados pessoais, o IP de origem de uma estação pode identificar uma pessoa. O sensor foi pensado para nós de cluster e servidores, e não para estações de trabalho.

## O que foi verificado

| O quê | Como |
|---|---|
| Nenhuma entrada da rede, do servidor ou da API chega a um comando | Leitura do código em duas revisões, uma delas independente, que rastreou o fluxo de cada entrada. Testes automatizados com nomes hostis, respostas hostis e configurações maliciosas |
| Privilégio efetivo no cluster | Em um cluster OpenShift 4.22: SCC que admitiu o pod, UID, capabilities do processo e a capability do tcpdump, lidos de dentro do pod |
| Captura só com `NET_RAW` | Em contêiner restrito e no cluster |
| Imagem sem outros binários privilegiados | O build falha se houver algum; conferido na imagem construída |
| Unidade do systemd | Coleta real em um contêiner com systemd 252: o tcpdump rodou com outro UID, sem capabilities efetivas e sob o filtro de chamadas de sistema |
| Pior caso de memória | 20 mil consultas, todas com nomes distintos de 253 caracteres, na imagem do sensor: pico de 98 MiB, sem estouro |
| Validação da API | Testes automatizados com JSON malformado, nomes com HTML e SQL, token ausente, errado e de outro ambiente |

O que **não** foi verificado:

- **nenhum teste de intrusão** e nenhuma revisão por um especialista de fora do projeto. As duas revisões do código foram feitas com ferramentas de IA, a pedido do colaborador que mantém o sensor. Elas não substituem a avaliação do time de segurança de quem vai rodá-lo;
- a SCC atual, com o usuário fixado em 1001, e a imagem sem binários setuid **não foram reaplicadas no cluster** depois dessas mudanças. O teste em cluster foi com a versão anterior de ambas;
- o comportamento em outras versões do OpenShift, em Kubernetes sem OpenShift e sob carga de produção;
- o serviço sem root em Linux, que não passou no teste e ficou de fora;
- a instalação com cron.

## Lista de conferência

Para quem vai aprovar o sensor em um ambiente:

1. Leia o [script do sensor](../sensor/lateralshield-dns-sensor) e [o que ele executa](sensor.md#o-que-roda-passo-a-passo).
2. Não use em produção a imagem para a qual o manifesto aponta sem decidir isso: construa a imagem no seu processo, a partir do `Containerfile`, publique-a no seu registro e troque o campo `image`. Referencie-a pelo resumo.
3. Compare a [SCC](../openshift/scc.yaml) com as do seu cluster: `oc get scc hostnetwork-v2 restricted-v2 -o yaml`.
4. Decida se a permissão de listar pods é aceitável. Se não for, [rode sem ela](sensor.md#2-daemonset-sem-acesso-à-api-do-cluster).
5. Instale primeiro em um cluster de teste e rode os comandos de [como conferir no seu ambiente](sensor.md#como-conferir-no-seu-ambiente).
6. Restrinja quem pode escrever no namespace `lateralshield-dns`.
7. Em nuvem, confira se os nós restringem o acesso aos metadados da instância.
8. Escolha os nós que recebem o rótulo `lateralshield.dns/sensor=sim`, e comece por poucos: sem ele, o sensor não é instalado. Quem pode alterar rótulos de nós pode instalar ou remover o sensor de um nó.
9. Defina quem acessa o Mission Control: os dados do DNS Intelligence são visíveis a quem tem a senha.
10. Combine a retenção dos dados e quem pode pedir a remoção deles.
11. Registre como desligar: `oc -n lateralshield-dns delete daemonset dns-sensor`.

Se algum destes pontos não puder ser atendido, considere a coleta [sob demanda](sensor.md#4-sob-demanda-sem-instalar-nada) ou com um [script próprio](sensor.md#coleta-por-conta-própria).
