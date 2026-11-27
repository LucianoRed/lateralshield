---
id: LS-RHEL-008
titulo: Isolar o servidor no firewall do host, com entrada e saída só para o necessário
tecnologia: rhel
pilar: conter
impacto: alto
esforco: medio
versoes: RHEL 7, 8 e 9 (fase 3 com firewalld exige firewalld 0.9 ou mais recente; no RHEL 7, variante com iptables)
status: rascunho
---

# LS-RHEL-008 — Isolar o servidor no firewall do host, com entrada e saída só para o necessário

## Problema

Em redes internas, o firewall do host costuma estar desligado ou aberto demais, porque "já existe firewall no perímetro". O perímetro, porém, não enxerga o tráfego entre dois servidores do mesmo segmento: todo serviço que escuta em um servidor fica acessível a qualquer vizinho, e o servidor pode iniciar conexões para qualquer destino. Quem invade um servidor usa as duas coisas para se mover.

A partir do servidor invadido, o invasor:

- **Entra nos vizinhos.** Varre as portas dos outros servidores, e cada porta que responde é um caminho possível: um serviço sem autenticação, uma versão vulnerável, uma interface de administração com senha padrão. Regras antigas pioram o quadro: a porta liberada para uma aplicação desativada continua aberta, à espera do próximo processo que a ocupe.
- **Sai do servidor invadido para onde quiser.** Baixa ferramentas, abre um canal de comando e controle, conecta-se a bancos e consoles de outras aplicações. Um servidor de aplicação precisa falar com poucos destinos, mas por padrão pode falar com todos.

Este controle trata o firewall do host como ferramenta de **contenção do sistema operacional inteiro**, e não só do SSH. O isolamento é feito em três fases, cada uma com menos risco de quebra que a seguinte:

1. **Enxergar:** registrar conexões a portas em que nenhum serviço escuta, sem bloquear nada. Uma varredura vinda de um vizinho invadido passa a deixar rastro.
2. **Fechar a entrada:** aceitar conexões só nas portas dos serviços ativos e, quando possível, só das origens legítimas.
3. **Fechar a saída:** o servidor só inicia conexões para redes e hosts mapeados (DNS, NTP, syslog central, repositórios, banco de dados, integrações).

O SSH tem controle próprio ([LS-RHEL-001](LS-RHEL-001-ssh-somente-de-origens-administrativas.md)), aplicado junto com a fase 2. Para o JBoss EAP há uma alternativa de saída mais fina, por usuário do processo ([LS-JBOSS-002](../jboss-eap/LS-JBOSS-002-egress-por-usuario.md)).

## Benefício

O servidor fica isolado no próprio sistema operacional, em três fases: a varredura vinda de um vizinho invadido deixa rastro; só as portas dos serviços ativos respondem, e só aos clientes legítimos; e, se ele for invadido, só alcança os destinos mapeados. Continua vulnerável, mas deixa de ser trampolim.

**Para o invasor:**

- **Depois da fase 1**, a varredura que ele faz a partir do servidor invadido deixa de ser invisível: cada vizinho registra as tentativas em portas sem serviço. É o alerta mais barato e mais confiável de movimentação lateral.
- **Depois da fase 2**, em cada vizinho ele enxerga apenas as portas que aquele vizinho realmente oferece a ele. Banco de dados e consoles deixam de responder a quem não é cliente legítimo, mesmo no mesmo segmento.
- **Depois da fase 3**, o servidor invadido não alcança o que não estava no mapa: outros servidores, a internet, o repositório de ferramentas do invasor. O servidor continua vulnerável, mas deixa de ser trampolim.

**Para a operação:** as regras viram a documentação de quem fala com quem, em entrada e saída. Cada fase pode ser parada e desfeita sem afetar as anteriores.

```mermaid
flowchart TB
    subgraph antes["Antes: tudo entra e tudo sai"]
        direction LR
        inv1(["Invasor"]) --> a1["Servidor A invadido"]
        a1 -->|"5432, 9090 e outras"| b1["Banco de dados"]
        a1 -->|"qualquer porta"| c1["Servidor C"]
        a1 -->|"download de ferramentas"| net1(["Internet"])
    end

    subgraph depois["Depois: entrada e saída só para o mapeado"]
        direction LR
        app["Servidor de aplicação"] -->|"5432"| b2["Banco de dados"]
        inv2(["Invasor"]) --> a2["Servidor A invadido"]
        a2 -. "saída bloqueada (fase 3)" .-> c2["Servidor C"]
        a2 -. "saída bloqueada (fase 3)" .-> net2(["Internet"])
        a2 -. "entrada negada no destino (fase 2)" .-> b2
        b2 ==>|"tentativa registrada (fase 1)"| alerta(["Alerta"])
    end
```

## Pré-requisitos

- Para cada servidor, o mapa de comunicação:
  - **entrada:** portas que ele oferece, protocolo e origens legítimas;
  - **saída:** destinos que ele precisa alcançar (DNS, NTP, syslog central, repositórios ou Satellite, Identity Management, banco de dados, filas, APIs). A fase 1 e o modo de observação da fase 3 completam o que faltar.
- Syslog central funcionando ([LS-RHEL-002](LS-RHEL-002-syslog-central.md)): os registros das três fases só servem se chegarem a ele. O destino do syslog é o primeiro item da lista de saída.
- Acesso de console fora de banda. Um erro na fase 2 ou 3 pode cortar o acesso remoto.
- firewalld ativo. Para a fase 3 com firewalld, versão 0.9 ou mais recente, que traz os objetos de política (`firewall-cmd --version`). Servidores sem firewalld, ou com RHEL 7, usam a variante com iptables descrita ao final da implementação.
- Fora do escopo: nós do OpenShift e hosts que executam contêineres ou máquinas virtuais. Neles as regras são gerenciadas por outras ferramentas (veja **Impacto operacional**).

## Avaliação

Somente leitura. Estado do firewall:

```bash
systemctl is-active firewalld
firewall-cmd --version
firewall-cmd --get-default-zone
firewall-cmd --get-active-zones
firewall-cmd --list-all-zones | grep -A14 '(active)'
firewall-cmd --get-log-denied
firewall-cmd --get-policies        # firewalld 0.9 ou mais recente
nft list ruleset | head -50        # RHEL 8 e 9; no RHEL 7: iptables -S
```

O que o servidor oferece (entrada) e com quem ele fala (saída):

```bash
ss -tulnp                          # portas em escuta e processos
ss -tnp state established          # conexões abertas agora, nos dois sentidos
```

Indicadores de exposição:

- firewalld inativo, sem outro filtro no host: **sem contenção**, nem de entrada nem de saída.
- Interface na zona `trusted`, ou zona com `target: ACCEPT`: tudo é aceito.
- `LogDenied` em `off`: as negações acontecem sem deixar rastro.
- Serviços ou portas liberados sem `sources`, para algo que só alguns clientes usam.
- Porta liberada no firewall sem nenhum processo escutando nela (compare com `ss -tulnp`): regra obsoleta.
- Serviços padrão que ninguém usa, como `cockpit` e `dhcpv6-client` na zona `public`.
- Processo escutando em todas as interfaces (`0.0.0.0` ou `[::]`) quando só atende conexões locais.
- Nenhuma política com `HOST` como zona de entrada (`firewall-cmd --info-policy=<nome>`): a saída é livre. É o padrão do firewalld.

## Implementação

Siga as fases em ordem. Cada fase só começa quando a anterior rodou um ciclo completo da aplicação (fechamento de mês, backup, rotinas noturnas) sem surpresa. Os exemplos usam endereços de documentação: substitua pelos do mapa de comunicação.

### Fase 1 — Enxergar: registrar varreduras sem bloquear nada

**1.1. Ligar o registro de pacotes negados pelo firewalld.** O comando recarrega o firewall e descarta alterações feitas só em tempo de execução, por isso vem antes de qualquer outra mudança:

```bash
firewall-cmd --set-log-denied=unicast
```

Se a zona já recusa o que não está liberado, isso basta para enxergar varreduras. Se o host está aberto (firewalld inativo, zona `trusted`, ou muitas portas liberadas), siga com 1.2.

**1.2. Registrar conexões novas a portas sem serviço**, em uma tabela nftables própria, separada da do firewalld e só em memória (RHEL 8 e 9; no RHEL 7, use a variante com iptables). A cadeia tem política `accept` e a regra só registra: nada é bloqueado. Na lista, coloque as portas que o servidor oferece de fato (saída de `ss -tulnp`); aqui, 22 e 443:

```bash
nft add table inet ls_observacao
nft add chain inet ls_observacao entrada '{ type filter hook input priority 10 ; policy accept ; }'
nft add rule inet ls_observacao entrada iifname "lo" accept
nft 'add rule inet ls_observacao entrada ct state new tcp dport != { 22, 443 } limit rate 20/minute log prefix "LS-VARREDURA: "'
```

O limite de taxa impede que uma varredura grande encha o log. Cada mensagem traz origem, destino e porta.

**1.3. Observar** por um ciclo completo:

```bash
journalctl -k --since "1 day ago" | grep -E 'LS-VARREDURA: |_(REJECT|DROP): '
```

Separe o que for cliente legítimo esquecido (entra no mapa da fase 2) do que for varredura (investigue a origem: pode já ser um host comprometido).

### Fase 2 — Fechar a entrada: só as portas dos serviços ativos

**2.1. Desligar o que não é usado.** A melhor regra de firewall é não ter o serviço escutando: `systemctl disable --now <servico>` para o que a avaliação mostrou sem uso.

**2.2. Restringir em tempo de execução**, sem `--permanent`. Se algo der errado, `firewall-cmd --reload` ou uma reinicialização desfazem:

```bash
# conferir que a zona padrão recusa o que não está liberado
firewall-cmd --zone=public --get-target            # esperado: default

# remover o que é aberto a todos e não precisa ser
firewall-cmd --zone=public --remove-service=cockpit
firewall-cmd --zone=public --remove-port=8080/tcp

# serviço oferecido a todos os clientes
firewall-cmd --zone=public --add-service=https

# serviço interno liberado só para os clientes legítimos
firewall-cmd --zone=public --add-rich-rule='rule family="ipv4" source address="192.0.2.30/32" port port="5432" protocol="tcp" accept'
```

Não remova o `ssh` aqui sem antes aplicar o [LS-RHEL-001](LS-RHEL-001-ssh-somente-de-origens-administrativas.md), que trata esse caso.

**2.3. Observar** as negações por um ciclo completo e procurar origens legítimas que ficaram de fora:

```bash
journalctl -k --since "1 hour ago" | grep -E '_(REJECT|DROP): '
```

O prefixo exato das mensagens do firewalld varia com a versão e com o backend; confirme o padrão no servidor antes de montar filtros e alertas.

**2.4. Tornar permanente** e retirar a observação da fase 1, que deixou de ser necessária (o `LogDenied` continua registrando):

```bash
firewall-cmd --runtime-to-permanent
nft delete table inet ls_observacao
```

### Fase 3 — Fechar a saída: só redes e hosts mapeados

A saída é onde o controle mais contém e onde mais pode quebrar. Por isso começa sempre em observação.

**3.1. Observar a saída**, de novo em uma tabela nftables própria e só em memória. A regra registra conexões novas para destinos fora do mapa e não bloqueia nada. No exemplo, o mapa é: DNS e NTP em `198.51.100.53`, syslog central em `198.51.100.20`, repositórios em `198.51.100.80`, rede dos bancos `203.0.113.0/24`:

```bash
nft add table inet ls_observacao
nft add chain inet ls_observacao saida '{ type filter hook output priority 10 ; policy accept ; }'
nft add rule inet ls_observacao saida oifname "lo" accept
nft add rule inet ls_observacao saida ct state established,related accept
nft 'add rule inet ls_observacao saida ct state new ip daddr != { 198.51.100.53, 198.51.100.20, 198.51.100.80, 203.0.113.0/24 } limit rate 20/minute log prefix "LS-SAIDA-OBS: "'
```

Acompanhe por um ciclo completo (`journalctl -k | grep 'LS-SAIDA-OBS: '`). Cada mensagem é um destino que a aplicação usa e não está no mapa, ou uma conexão que não deveria existir. Ajuste o mapa e recrie a regra até o log ficar em silêncio na operação normal.

**3.2. Bloquear com uma política do firewalld.** A política vale para o tráfego que nasce no próprio host (zona de entrada `HOST`) e vai para qualquer zona (`ANY`). O alvo `REJECT` recusa o que não estiver liberado, e as regras ricas liberam o mapa:

```bash
firewall-cmd --permanent --new-policy ls-saida
firewall-cmd --permanent --policy ls-saida --add-ingress-zone HOST
firewall-cmd --permanent --policy ls-saida --add-egress-zone ANY
firewall-cmd --permanent --policy ls-saida --add-rich-rule='rule family="ipv4" destination address="198.51.100.53/32" service name="dns" accept'
firewall-cmd --permanent --policy ls-saida --add-rich-rule='rule family="ipv4" destination address="198.51.100.53/32" service name="ntp" accept'
firewall-cmd --permanent --policy ls-saida --add-rich-rule='rule family="ipv4" destination address="198.51.100.20/32" port port="514" protocol="tcp" accept'
firewall-cmd --permanent --policy ls-saida --add-rich-rule='rule family="ipv4" destination address="198.51.100.80/32" service name="https" accept'
firewall-cmd --permanent --policy ls-saida --add-rich-rule='rule family="ipv4" destination address="203.0.113.0/24" port port="5432" protocol="tcp" accept'
firewall-cmd --permanent --policy ls-saida --set-target REJECT
firewall-cmd --reload
nft delete table inet ls_observacao
```

Como o `--reload` aplica tudo de uma vez, tenha o console fora de banda aberto e uma janela de mudança. Confirme em laboratório, na versão do firewalld em uso, que respostas a conexões de entrada (por exemplo, a sessão SSH ativa) continuam funcionando com a política aplicada.

Se o servidor usa IPv6, repita as regras com `family="ipv6"` e os endereços correspondentes, ou a saída IPv6 fica bloqueada.

### Variante sem firewalld (RHEL 7 ou hosts com iptables próprio)

Mesmas três fases com `iptables`. As regras ficam só em memória, e uma reinicialização desfaz até a validação. Não misture com o firewalld ativo no mesmo host. Inclua no início das cadeias as regras que já existem e que devem continuar valendo.

```bash
# Fase 1: só registra conexões a portas sem serviço
iptables -I INPUT -p tcp --syn -m multiport ! --dports 22,443 \
  -m limit --limit 20/min -j LOG --log-prefix "LS-VARREDURA: "

# Fase 2: entrada só nas portas dos serviços ativos
iptables -A INPUT -i lo -j ACCEPT
iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A INPUT -p tcp -s 192.0.2.10 --dport 22 -j ACCEPT        # SSH só do bastion (LS-RHEL-001)
iptables -A INPUT -p tcp --dport 443 -j ACCEPT                     # serviço ativo
iptables -A INPUT -m limit --limit 20/min -j LOG --log-prefix "LS-ENTRADA-NEGADA: "
iptables -A INPUT -j DROP

# Fase 3: saída só para redes e hosts mapeados
iptables -A OUTPUT -o lo -j ACCEPT
iptables -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A OUTPUT -d 198.51.100.53 -p udp --dport 53 -j ACCEPT    # DNS
iptables -A OUTPUT -d 198.51.100.53 -p udp --dport 123 -j ACCEPT   # NTP
iptables -A OUTPUT -d 198.51.100.20 -p tcp --dport 514 -j ACCEPT   # syslog central
iptables -A OUTPUT -d 198.51.100.80 -p tcp --dport 443 -j ACCEPT   # repositórios
iptables -A OUTPUT -d 203.0.113.0/24 -p tcp --dport 5432 -j ACCEPT # rede dos bancos
iptables -A OUTPUT -m limit --limit 20/min -j LOG --log-prefix "LS-SAIDA-NEGADA: "
iptables -A OUTPUT -j DROP                                         # só depois de observar o LOG acima
```

Na fase 3, rode primeiro sem a última linha: o `LOG` faz o papel da observação. Para tornar permanente, use o mecanismo de persistência do host (por exemplo, `iptables-save` com o serviço `iptables` do pacote `iptables-services`).

Em escala, a role `firewall` das RHEL System Roles aplica zonas, serviços e regras ricas com Ansible; confirme na versão disponível se ela já trata políticas antes de usá-la na fase 3.

## Validação

- **Fase 1:** de outro servidor do mesmo segmento, uma conexão a uma porta sem serviço gera a mensagem `LS-VARREDURA:` (ou a negação do firewalld) no log do kernel do destino e no syslog central.
- **Fase 2:** `firewall-cmd --list-all` mostra apenas os serviços e as regras previstos. De um cliente legítimo, a aplicação funciona. De outro servidor do mesmo segmento, a conexão à porta restrita falha e aparece no log do destino.
- **Fase 3:** `firewall-cmd --info-policy=ls-saida` mostra as regras previstas e o alvo `REJECT`. A aplicação funciona de ponta a ponta, incluindo DNS, NTP, envio de logs e atualização de pacotes. Uma conexão do próprio servidor para um destino fora do mapa falha e é registrada, por exemplo: `timeout 3 bash -c '</dev/tcp/192.0.2.99/22'`.
- Depois de uma reinicialização em janela, as regras permanentes continuam e as tabelas de observação não voltam.

## Reversão

Cada fase se desfaz sem mexer nas outras.

**Fase 1** (só em memória):

```bash
nft delete table inet ls_observacao
firewall-cmd --set-log-denied=off      # se também quiser desligar o registro de negações
```

**Fase 2:** antes de tornar permanente, `firewall-cmd --reload`. Depois, recoloque o que foi removido e recarregue:

```bash
firewall-cmd --permanent --zone=public --add-port=8080/tcp
firewall-cmd --reload
```

**Fase 3:** remova a política e recarregue. A saída volta a ser livre:

```bash
firewall-cmd --permanent --delete-policy ls-saida
firewall-cmd --reload
```

**Variante com iptables:** reinicie o servidor antes de tornar permanente, ou apague as regras acrescentadas com `iptables -D <cadeia> <número>` (`iptables -L --line-numbers` mostra a numeração).

## Impacto operacional

- **Fase 1:** sem risco de quebra. O registro pode ser volumoso em redes com muito tráfego de descoberta; o `unicast` exclui broadcast e multicast, e o limite de taxa protege o log.
- **Fase 2:** integrações que ninguém documentou param: monitoramento, backup, replicação, balanceadores verificando a saúde do serviço. A observação existe para encontrá-las.
- **Fase 3:** é a que mais quebra, e às vezes só dias depois: renovação de certificados, envio de e-mail, atualização de pacotes, agentes de monitoramento e backup que iniciam a conexão, chamadas a APIs externas, resolução de nomes por um segundo servidor DNS. Destinos que mudam de IP (serviços em nuvem, CDNs) não cabem bem em lista de endereços: prefira um proxy de saída mapeado como destino único.
- Serviços com portas dinâmicas (NFS em configurações antigas, alguns agentes) exigem fixar as portas ou usar o serviço predefinido do firewalld.
- Hosts que executam contêineres, máquinas virtuais ou que são nós do OpenShift têm regras gerenciadas por outras ferramentas. Não aplique este controle neles sem entender essa interação; no OpenShift, a contenção equivalente é feita por NetworkPolicy ([LS-OCP-002](../openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)).
- As listas de origem e de destino precisam acompanhar a troca de IPs. Guarde-as como código (inventário Ansible), não só no servidor.

## Detecção

As três fases geram mensagens no log do kernel, com interface, origem, destino e porta. Encaminhe ao destino central ([LS-RHEL-002](LS-RHEL-002-syslog-central.md)) e alerte para:

- **Fase 1 e 2:** uma mesma origem interna registrada em várias portas, ou em vários servidores, em poucos minutos (`LS-VARREDURA:` ou negações do firewalld): varredura a partir de um host comprometido.
- **Fase 2:** servidor de aplicação tentando portas de administração (SSH, consoles, banco de dados de outra aplicação) em servidores com os quais nunca falou.
- **Fase 3:** qualquer negação de saída (`LS-SAIDA-NEGADA:` na variante iptables, ou a negação registrada pelo firewalld para a política) depois do período de observação. Um servidor mapeado não tenta destinos novos; quando tenta, é mudança não comunicada ou invasão em andamento. Destinos na internet e portas de administração interna merecem prioridade.

Recargas do firewalld, remoção de políticas e mudanças de regra fora de janela também merecem alerta: desligar o firewall é um dos primeiros passos de quem obteve privilégio. O [LS-RHEL-003](LS-RHEL-003-auditd-identidade-sudo-e-modulos.md) registra quem executou o comando.

## Referências

- Documentação do RHEL: *Configuring firewalls and packet filters* (Using and configuring firewalld; Working with firewalld zones; Using policy objects to filter traffic between different zones; Log for denied packets; Getting started with nftables).
- Documentação do RHEL: *Automating system administration by using RHEL System Roles* (role `firewall`).
- `firewall-cmd(1)`, `firewalld.richlanguage(5)`, `firewalld.policies(5)`, `firewalld.conf(5)`, `nft(8)`, `iptables-extensions(8)`.
