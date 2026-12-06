# Segurança do DNS Intelligence

O sensor é um componente a mais dentro do ambiente que ele ajuda a proteger, e os dados que ele produz são sensíveis. Esta página diz o que ele pode fazer, o que foi feito para limitar isso e os riscos que sobram.

## O que o sensor é

- **Observação passiva.** Ele lê o tráfego DNS e envia um resumo. Não bloqueia consultas, não responde a elas e não altera o DNS, a rede nem o sistema operacional. Esta versão não tem bloqueio automático.
- **Sem pacotes guardados.** Não grava arquivos PCAP. A captura passa por um pipe para a agregação e some. Do tráfego ficam só os nomes consultados, os IPs de origem e as contagens.
- **Sem canal de comando.** O Mission Control não envia nada ao sensor além da resposta à amostra, e o sensor não executa nada do que recebe.

## Privilégios

### No OpenShift e no Kubernetes

| Item | Valor | Por quê |
|---|---|---|
| Usuário | UID 1001, sem root | Nenhuma etapa precisa de root |
| Modo privilegiado | Não | Proibido pela SCC |
| Capabilities | Todas removidas, só `NET_RAW` permitida | É o que abre o socket de captura |
| Rede | `hostNetwork` | É onde passam as consultas dos pods ao serviço DNS |
| Sistema de arquivos | Somente leitura | Os arquivos de trabalho ficam em volumes em memória |
| Volumes do nó (`hostPath`) | Nenhum | Proibidos pela SCC |
| PID e IPC do nó | Não | Proibidos pela SCC |
| Seccomp | `RuntimeDefault` | |
| API do cluster | `list` em `pods` | Associar o IP de origem ao pod |

**Como a capability chega ao tcpdump.** `NET_RAW` não é dada ao contêiner inteiro: ela está no binário do `tcpdump` (capability de arquivo). O Bash, o awk e o curl rodam sem nenhuma capability efetiva, e só o processo do `tcpdump` a recebe ao iniciar. Isso exige `allowPrivilegeEscalation: true`: com a elevação proibida, o kernel ignora capabilities de arquivo. O conjunto que pode ser obtido continua limitado a `NET_RAW`.

**`NET_ADMIN` não é necessário.** A captura em `any` funcionou só com `NET_RAW`, em contêiner e em um cluster OpenShift 4.22.

**O SELinux não confina este pod.** No cluster de teste, o processo do sensor rodou com o tipo `spc_t`, e não `container_t`, embora a SCC tenha atribuído um nível MCS ao pod. É o tipo sem confinamento que o OpenShift usou para este pod na rede do nó. Na prática, a contenção do sensor vem do usuário sem privilégio, da falta de capabilities, do sistema de arquivos somente leitura e do seccomp, e não do SELinux. Não foi testado se o mesmo vale em outras versões.

**Por que não root com menos privilégio.** A alternativa seria rodar como root e manter `allowPrivilegeEscalation: false`. Em teste, o `tcpdump` do RHEL recusou-se a capturar sem as capabilities `SETUID` e `SETGID`, porque ele sempre tenta trocar de usuário, e com elas a captura não terminava mais, porque sem `KILL` o root não consegue sinalizar o processo que trocou de usuário. Root com quatro capabilities é pior do que um usuário comum com uma.

### Riscos que sobram

- **`hostNetwork` com `NET_RAW` vê mais do que DNS.** Quem comprometer o contêiner do sensor pode abrir um socket de captura na rede do nó e ler tráfego que não esteja cifrado, além de forjar pacotes. O filtro de captura limita o que o sensor *lê*, e não o que um invasor dentro dele *poderia* ler. É o custo de qualquer sensor de rede: instale-o só onde a visibilidade compensa, e trate a imagem e o namespace `lateralshield-dns` como componentes de infraestrutura.
- **Listar pods mostra o cluster inteiro.** A permissão `list pods` não pode ser restrita ao nó pelo RBAC. O token da ServiceAccount, se roubado, revela nomes, namespaces, IPs e a especificação de todos os pods, inclusive variáveis de ambiente escritas diretamente nela. Não dá acesso a Secrets. Para dispensar a permissão, defina `LS_DNS_CORRELACAO` como `nao` e remova o ClusterRole: o painel passa a mostrar só os IPs.
- **O token do ambiente está em todos os nós.** Com ele é possível enviar amostras falsas para o ambiente, e nada mais. Troque-o em **Sensores e ajustes** se houver suspeita.
- **A imagem.** O sensor é pequeno e auditável, mas a imagem traz Bash, curl e jq. Use a imagem do seu registro, com a origem conferida.

### Em Linux convencional

O serviço roda como root, porque em um servidor não há quem conceda só a capability ao binário sem alterar o sistema. A unidade do systemd restringe o que esse root pode fazer:

- `CapabilityBoundingSet`: só `NET_RAW`, `SETUID`, `SETGID` e `KILL`. As três últimas existem porque o `tcpdump` troca para um usuário sem privilégio depois de abrir a captura, e o `timeout` precisa encerrá-lo;
- `NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome`, `PrivateTmp`, `PrivateDevices`, `RestrictAddressFamilies` e as demais proteções de kernel;
- `MemoryMax=128M` e `CPUQuota=20%`.

Com cron essas restrições não existem: o sensor roda como root comum. Prefira o timer.

O arquivo de configuração é lido **como dado**, linha a linha: nada nele é executado. Os valores que entram no filtro do tcpdump (servidores, portas, interface) são validados antes.

## Credenciais e trânsito

- **Um token por ambiente**, gerado pelo Mission Control com 192 bits aleatórios. No banco fica só o hash; o token aparece uma vez, na criação.
- O token **só envia amostras**: não lê o painel, não exporta dados e não acessa nenhum outro endereço da API. A senha do painel, por sua vez, não serve para enviar amostras.
- No OpenShift o token fica em um Secret montado como arquivo, e não em variável de ambiente. Em Linux, em `/etc/lateralshield/dns-sensor.token`, com permissão `0600`.
- O sensor entrega o token ao curl pela entrada padrão, para ele não aparecer na lista de processos, e não o escreve em log nem na saída de `verificar`.
- **HTTPS com validação do certificado**, sempre. O sensor recusa endereços `http://`. A opção `LS_DNS_PERMITIR_HTTP` existe só para teste local e gera um aviso a cada execução.
- O **buffer local** é opcional e desligado por padrão. Quando ligado, fica em diretório `0700`, com arquivos `0600` e quantidade limitada. Os arquivos contêm os nomes consultados.

## O Mission Control

- **Validação rigorosa da entrada.** Cada campo da amostra tem tipo, formato e limite. Nomes de domínio e de host só passam se tiverem o formato de um nome DNS; IPs, se forem IPs. Uma amostra com qualquer campo inválido é recusada inteira.
- **Nomes são dados não confiáveis.** Um nome consultado é escolhido por quem faz a consulta, inclusive um invasor. Eles entram no banco só por consultas parametrizadas, saem na página sempre escapados e nunca vão para o log do servidor.
- **Limites.** Tamanho da amostra, domínios e detalhes por amostra, amostras por minuto de cada sensor e sensores por ambiente. Veja a tabela em [README.md](../README.md#configuração-do-mission-control).
- **Idempotência** pelo identificador da amostra.
- **Acesso aos dados.** Todas as consultas do painel exigem o usuário do Mission Control. O Mission Control tem **um único usuário**: quem tem a senha vê todos os ambientes e todos os detalhes. Não há perfis nem separação por ambiente.
- **Retenção limitada**: 7 dias para os detalhes e 90 para os agregados, por padrão. A limpeza roda sozinha, no máximo uma vez por hora.

## Privacidade

Os nomes consultados dizem muito: quais serviços uma aplicação usa, que fornecedores a organização tem e, durante um tunelamento, **o próprio dado que está sendo levado para fora**, codificado no subdomínio. Trate o banco do Mission Control, o buffer do sensor e qualquer captura de tela do painel como informação sensível.

- O sensor guarda o nome consultado, o IP de origem e a contagem. Não guarda respostas nem o conteúdo de nenhum outro tráfego.
- Os dados do DNS Intelligence não entram na cópia de segurança em JSON nem nos relatórios do Mission Control.
- Para um domínio com muitos nomes distintos, o Mission Control guarda só alguns exemplos por amostra (`MC_DNS_EXEMPLOS`), e não todos.
- Em ambientes com dados pessoais, o IP de origem de uma estação pode identificar uma pessoa. O sensor foi pensado para nós de cluster e servidores, e não para estações de trabalho.

## O que o DNS Intelligence não garante

- **Um sinal não comprova comprometimento.** As heurísticas apontam padrões que merecem investigação. CDNs, telemetria e serviços de nuvem produzem padrões parecidos.
- **A ausência de sinais não comprova que uma invasão foi erradicada.** O sensor vê uma amostra do DNS tradicional, na porta 53, destinado aos servidores observados. Um invasor pode usar DNS sobre HTTPS, um resolvedor externo, um canal que não é DNS ou simplesmente consultar pouco. Veja [limitações](limitacoes.md).
- **Não substitui os logs centralizados.** O DNS Intelligence é um complemento. A primeira verificação de qualquer ambiente continua sendo a da [metodologia](../../docs/metodologia.md): os logs saem do servidor?
