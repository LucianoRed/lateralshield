---
id: LS-RHEL-008
titulo: Isolar o servidor em três fases no firewall do host
tecnologia: rhel
pilar: conter
beneficio: alto
impacto: medio
esforco: medio
versoes: RHEL 7, 8 e 9
status: rascunho
---

# LS-RHEL-008 — Isolar o servidor em três fases no firewall do host

## Problema

Em redes internas, o firewall do host costuma estar desligado ou aberto demais, porque "já existe firewall no perímetro". O perímetro, porém, não enxerga o tráfego entre dois servidores do mesmo segmento: todo serviço que escuta em um servidor fica acessível a qualquer vizinho, e o servidor pode iniciar conexões para qualquer destino. Quem invade um servidor usa as duas coisas para se mover.

A partir do servidor invadido, o invasor:

- **Entra nos vizinhos.** Varre as portas dos outros servidores, e cada porta que responde é um caminho possível: um serviço sem autenticação, uma versão vulnerável, uma interface de administração com senha padrão.
- **Sai para onde quiser.** Baixa ferramentas, abre um canal de comando e controle, conecta-se a bancos e consoles de outras aplicações. Um servidor de aplicação precisa falar com poucos destinos, mas por padrão pode falar com todos.

Este controle usa o firewall do host para **isolar o sistema operacional inteiro**, e não só o SSH. Fechar tudo de uma vez quebra a aplicação, porque ninguém conhece de antemão todas as conexões legítimas. Por isso o isolamento é feito em três fases, e cada uma produz o mapa de que a seguinte precisa:

| Fase | Modo da política | Entrada | Saída | Bloqueia? |
|---|---|---|---|---|
| **1 · Observar** | `observe` | livre; o que não é esperado é registrado | livre; toda conexão nova é registrada | Nada |
| **2 · Proteger a entrada** | `protect_in` | só o que está na lista; o resto é registrado e recusado | livre; toda conexão nova é registrada | Entrada |
| **3 · Restringir a saída** | `restrict_out` | como na fase 2 | só para os destinos da lista; o resto é registrado e recusado | Entrada e saída |

O SSH administrativo tem controle próprio ([LS-RHEL-001](LS-RHEL-001-ssh-somente-de-origens-administrativas.md)), aplicado junto com a fase 2. Para o JBoss EAP há uma alternativa de saída mais fina, por usuário do processo ([LS-JBOSS-002](../jboss-eap/LS-JBOSS-002-egress-por-usuario.md)).

## Benefício

| Fase | O que passa a valer | O que o invasor perde |
|---|---|---|
| **1 · Observar** | Nada é bloqueado. Conexões inesperadas de entrada e toda conexão nova de saída ficam registradas | A varredura a partir de um vizinho invadido deixa de ser invisível |
| **2 · Proteger a entrada** | Só as portas dos serviços ativos respondem, e só às origens legítimas | Os serviços internos do servidor (banco, consoles, agentes) deixam de ser alcançáveis pelos vizinhos |
| **3 · Restringir a saída** | O servidor só inicia conexões para redes e hosts mapeados | O servidor invadido deixa de ser trampolim: não alcança outros servidores nem a internet |

Para a operação, cada fase entrega algo mesmo que o trabalho pare nela. A fase 1 dá visibilidade sem risco de quebra e produz o mapa de quem fala com quem. A fase 2 fecha a entrada com esse mapa na mão. A fase 3 contém o servidor mesmo que ele seja invadido. A política de cada fase vira a documentação das comunicações do servidor, e qualquer fase se desfaz sem tocar nas outras regras do host.

```mermaid
flowchart LR
    f1["Fase 1 · Observar<br/>nada é bloqueado"] -->|"mapa da entrada"| f2["Fase 2 · Proteger a entrada<br/>auditoria, depois bloqueio"]
    f2 -->|"mapa da saída"| f3["Fase 3 · Restringir a saída<br/>auditoria, depois bloqueio"]
```

```mermaid
flowchart TB
    subgraph antes["Antes: tudo entra e tudo sai"]
        direction LR
        inv1(["Invasor"]) --> a1["Servidor A invadido"]
        a1 -->|"qualquer porta"| b1["Servidor B"]
        a1 -->|"download de ferramentas"| net1(["Internet"])
    end

    subgraph depois["Depois da fase 3 nos dois servidores"]
        direction LR
        inv2(["Invasor"]) --> a2["Servidor A invadido"]
        a2 -. "saída recusada em A (fase 3)" .-> net2(["Internet"])
        a2 -. "entrada recusada em B (fase 2)" .-> b2["Servidor B"]
        a2 ==>|"IR3-OUT-DENY"| alerta(["Alerta"])
        b2 ==>|"IR2-IN-DENY"| alerta
    end
```

## Pré-requisitos

- **Syslog central funcionando** ([LS-RHEL-002](LS-RHEL-002-syslog-central.md)). As três fases se apoiam nos registros: sem eles a fase 1 não produz mapa e as fases 2 e 3 não geram alerta.
- **Acesso de console fora de banda.** Um erro nas fases 2 ou 3 pode cortar o acesso remoto.
- **Comandos `iptables`, `iptables-save` e `iptables-restore`** no servidor, e o serviço `atd` ativo, para o rollback automático.
- **firewalld inativo no servidor.** Um reload do firewalld pode apagar regras carregadas diretamente com `iptables`. Onde ele estiver ativo, use a variante descrita ao final da implementação.
- **Uma lista inicial**, mesmo incompleta, do que o servidor oferece e do que ele precisa alcançar. As fases 1 e 2 completam o que faltar.
- Fora do escopo: nós do OpenShift e hosts que executam contêineres ou máquinas virtuais, em que as regras são gerenciadas por outras ferramentas (veja **Impacto operacional**).

## Avaliação

Somente leitura. Primeiro, em que fase o servidor está:

```bash
systemctl is-active firewalld
iptables -S INPUT
iptables -S OUTPUT
iptables -S IR_IN
iptables -S IR_OUT
```

| O que aparece | Situação |
|---|---|
| `INPUT` e `OUTPUT` com política `ACCEPT`, sem regras, e as chains `IR_IN` e `IR_OUT` não existem | **Sem isolamento**: tudo entra e tudo sai, sem registro |
| `IR_IN` termina em um `LOG` com prefixo `IR1-IN-NEW` | **Fase 1**: observa, não bloqueia |
| `IR_IN` termina em um `LOG` com prefixo `IR2-IN-AUDIT` ou `IR3-IN-AUDIT` | Fase 2 ou 3 **em auditoria**: registra o que seria recusado, ainda não bloqueia |
| `IR_IN` termina em `LOG` com `IR2-IN-DENY` seguido de `REJECT` ou `DROP`, e `IR_OUT` termina em `LOG` com `IR2-OUT-NEW` | **Fase 2**: entrada protegida, saída livre e registrada |
| `IR_OUT` termina em um `LOG` com prefixo `IR3-OUT-AUDIT` | Fase 3 **em auditoria**: a saída ainda não é bloqueada |
| `IR_OUT` termina em `LOG` com `IR3-OUT-DENY` seguido de `REJECT` ou `DROP` | **Fase 3**: servidor isolado na entrada e na saída |

As chains `IR_IN` e `IR_OUT` só valem se estiverem ligadas: a saída de `iptables -S INPUT` precisa ter `-j IR_IN`, e a de `iptables -S OUTPUT`, `-j IR_OUT`.

Depois, o que o servidor oferece e com quem ele fala hoje. É a lista inicial da política:

```bash
ss -tulnp                          # portas em escuta e processos
ss -tnp state established          # conexões abertas agora, nos dois sentidos
grep -c 'IR[123]-' /var/log/messages
```

Outros indicadores de exposição:

- Regras de entrada liberadas para qualquer origem, para algo que só alguns clientes usam.
- Porta liberada sem nenhum processo escutando nela (compare com `ss -tulnp`): regra obsoleta.
- Processo escutando em todas as interfaces (`0.0.0.0` ou `[::]`) quando só atende conexões locais.
- Em servidor com firewalld ativo: interface na zona `trusted`, zona com `target: ACCEPT`, ou `firewall-cmd --get-log-denied` em `off`.

## Implementação

Siga as fases em ordem. Cada fase só começa quando a anterior rodou um ciclo completo da aplicação (fechamento de mês, backup, rotinas noturnas) sem surpresa. Os exemplos usam endereços de documentação: substitua pelos do ambiente.

### A política

Cada fase é descrita por uma **política**: um arquivo curto, em YAML ou JSON, que diz o modo da fase, o que o servidor oferece (`inbound`) e o que ele precisa alcançar (`outbound`). A política é o que se revisa e se versiona. As regras de firewall são a tradução dela, linha a linha, e aparecem em cada fase.

| Campo | Valores | O que faz |
|---|---|---|
| `mode` | `observe`, `protect_in`, `restrict_out` | A fase: 1, 2 ou 3 |
| `audit` | `true`, `false` | Nas fases 2 e 3, `true` só registra o que seria recusado. É o primeiro passo de cada uma |
| `deny_action` | `reject`, `drop` | `reject` responde na hora e a aplicação falha rápido, o que facilita o diagnóstico; `drop` descarta em silêncio |
| `syslog_servers` | lista de IPs | Destino dos logs. A saída para ele é sempre liberada e nunca registrada |
| `inbound` | lista de `{proto, ports, sources}` | Conexões de entrada esperadas. Sem `sources`, vale para qualquer origem |
| `outbound` | lista de `{proto, ports, destinations, log}` | Destinos de saída conhecidos. `log: false` para tráfego conhecido e ruidoso, como DNS e NTP. Sem `proto` e `ports`, vale tudo para aquele destino |
| `log` | `{rate, burst, dedupe}` | Limite de registros (padrão `10/second`, rajada de 50). `dedupe: true` limita por origem ou destino e porta |

Origens e destinos são IPs ou redes, nunca nomes. Cada item aceita até 15 portas.

Todas as regras ficam em duas chains próprias, `IR_IN` e `IR_OUT`, ligadas no início de `INPUT` e de `OUTPUT`. As outras regras do servidor não são alteradas, e remover o isolamento é apagar essas duas chains.

### Como carregar uma fase

O procedimento é o mesmo nas três fases. Salve as regras da fase em um arquivo (aqui, `/root/ir-fw/fase.v4`) e:

```bash
mkdir -p /root/ir-fw && chmod 700 /root/ir-fw

# 1. validar as regras sem aplicar
iptables-restore --noflush --test < /root/ir-fw/fase.v4

# 2. salvar o estado atual e agendar o rollback automático
iptables-save > /root/ir-fw/backup.v4
echo 'iptables-restore < /root/ir-fw/backup.v4' | at now + 5 minutes

# 3. carregar IR_IN e IR_OUT de uma vez, sem tocar nas outras regras
iptables-restore --noflush < /root/ir-fw/fase.v4

# 4. ligar as chains em INPUT e OUTPUT (só na primeira vez)
iptables -S INPUT  | grep -q -- '-j IR_IN'  || iptables -I INPUT 1 -j IR_IN
iptables -S OUTPUT | grep -q -- '-j IR_OUT' || iptables -I OUTPUT 1 -j IR_OUT

# 5. abrir uma sessão SSH NOVA. Funcionou? Cancelar o rollback
atq
atrm <número do job>
```

Se a sessão nova não abrir, não faça nada: em cinco minutos o rollback devolve as regras anteriores. Passar de uma fase para a seguinte é repetir o procedimento com o arquivo da nova fase, que substitui o conteúdo das duas chains.

As regras ficam só em memória. Um reboot ou um `service iptables restart` as remove, o que serve de segunda rede de proteção até a fase ser validada. Para manter depois disso, veja **Tornar permanente**.

### Fase 1 — Observar (`mode: observe`)

**Objetivo:** enxergar sem quebrar nada. Nenhuma conexão é bloqueada. A fase produz o mapa de entrada da fase 2 e já mostra varreduras vindas de vizinhos.

| Conexão | O que acontece | Registro |
|---|---|---|
| Entrada que está em `inbound` | Passa | Nenhum |
| Qualquer outra entrada nova | Passa | `IR1-IN-NEW` |
| Saída para `syslog_servers` e para itens com `log: false` | Passa | Nenhum |
| Saída para os demais itens de `outbound` | Passa | `IR1-OUT-OK` |
| Qualquer outra saída nova | Passa | `IR1-OUT-NEW`, com o usuário do processo |

Política de exemplo, para um servidor de aplicação:

```yaml
ir_fw:
  mode: observe
  syslog_servers: [198.51.100.50]
  inbound:
    - {proto: tcp, ports: [8080, 8443], comment: "aplicação (tráfego esperado, sem registro)"}
    # a porta 22 fica de fora de propósito: todo SSH que chega é registrado
  outbound:
    - {proto: udp, ports: [53], destinations: [198.51.100.2], log: false}    # DNS, sem registro
    - {proto: udp, ports: [123], destinations: [198.51.100.3], log: false}   # NTP, sem registro
```

Regras que essa política gera:

```text
*filter
:IR_IN - [0:0]
:IR_OUT - [0:0]
# --- entrada
-A IR_IN -i lo -j RETURN
-A IR_IN -m state --state ESTABLISHED,RELATED -j RETURN
-A IR_IN -p tcp -m multiport --dports 8080,8443 -j RETURN
-A IR_IN -m state --state NEW -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR1-IN-NEW " --log-level 4
# --- saída
-A IR_OUT -o lo -j RETURN
-A IR_OUT -m state --state ESTABLISHED,RELATED -j RETURN
-A IR_OUT -d 198.51.100.50 -j RETURN
-A IR_OUT -d 198.51.100.2 -p udp -m multiport --dports 53 -j RETURN
-A IR_OUT -d 198.51.100.3 -p udp -m multiport --dports 123 -j RETURN
-A IR_OUT -m state --state NEW -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR1-OUT-NEW " --log-level 4 --log-uid
COMMIT
```

Todas as regras terminam em `RETURN` ou `LOG`: o pacote sempre volta para as regras normais do servidor, e por isso nada muda no tráfego.

**Como acompanhar:**

```bash
# entrada inesperada: quantas vezes, de que origem, em que protocolo e porta
sed -n 's/.*IR1-IN-NEW.* SRC=\([^ ]*\).* PROTO=\([^ ]*\).* DPT=\([^ ]*\).*/\1 \2 \3/p' /var/log/messages | sort | uniq -c | sort -rn | head -30

# saída: quantas vezes, para que destino, em que protocolo e porta
sed -n 's/.*IR1-OUT-NEW.* DST=\([^ ]*\).* PROTO=\([^ ]*\).* DPT=\([^ ]*\).*/\1 \2 \3/p' /var/log/messages | sort | uniq -c | sort -rn | head -30
```

**Quando avançar:** depois de um ciclo completo da aplicação, toda origem que aparece em `IR1-IN-NEW` foi classificada. As legítimas (balanceador, monitoração, backup, pares do cluster) entram no `inbound` da fase 2, com `sources`. As demais são investigadas: uma origem interna tentando várias portas pode já ser um host comprometido.

### Fase 2 — Proteger a entrada (`mode: protect_in`)

**Objetivo:** o servidor só aceita conexões nas portas dos serviços ativos, e só das origens legítimas. A saída continua livre e registrada, e esse registro é o mapa da fase 3.

| Conexão | Com `audit: true` | Com `audit: false` |
|---|---|---|
| Entrada que está em `inbound` | Passa | Aceita |
| Qualquer outra entrada | Passa, com registro `IR2-IN-AUDIT` | **Recusada**, com registro `IR2-IN-DENY` |
| Saída para os itens de `outbound` | Passa (`IR2-OUT-OK`, ou sem registro com `log: false`) | Igual |
| Qualquer outra saída nova | Passa, com registro `IR2-OUT-NEW` | Igual |

Política de exemplo:

```yaml
ir_fw:
  mode: protect_in
  audit: false            # comece com true: registra IR2-IN-AUDIT sem bloquear
  deny_action: reject
  syslog_servers: [198.51.100.50]
  inbound:
    - {proto: tcp, ports: [8080, 8443], sources: [192.0.2.16/28]}     # balanceador
    - {proto: tcp, ports: [22], sources: [192.0.2.10]}                # bastion (LS-RHEL-001)
    - {proto: tcp, ports: [7600, 57600], sources: [192.0.2.64/26]}    # pares do cluster (JGroups)
    - {proto: icmp, sources: [198.51.100.0/24]}                       # ping da monitoração
  outbound:
    - {proto: udp, ports: [53], destinations: [198.51.100.2], log: false}
    - {proto: udp, ports: [123], destinations: [198.51.100.3], log: false}
```

Regras que essa política gera, com `audit: false`:

```text
*filter
:IR_IN - [0:0]
:IR_OUT - [0:0]
# --- entrada
-A IR_IN -i lo -j ACCEPT
-A IR_IN -m state --state ESTABLISHED,RELATED -j ACCEPT
-A IR_IN -m state --state INVALID -j DROP
-A IR_IN -s 192.0.2.16/28 -p tcp -m multiport --dports 8080,8443 -j ACCEPT
-A IR_IN -s 192.0.2.10 -p tcp -m multiport --dports 22 -j ACCEPT
-A IR_IN -s 192.0.2.64/26 -p tcp -m multiport --dports 7600,57600 -j ACCEPT
-A IR_IN -s 198.51.100.0/24 -p icmp -j ACCEPT
-A IR_IN -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR2-IN-DENY " --log-level 4
-A IR_IN -j REJECT --reject-with icmp-host-prohibited
# --- saída
-A IR_OUT -o lo -j RETURN
-A IR_OUT -m state --state ESTABLISHED,RELATED -j RETURN
-A IR_OUT -d 198.51.100.50 -j RETURN
-A IR_OUT -d 198.51.100.2 -p udp -m multiport --dports 53 -j RETURN
-A IR_OUT -d 198.51.100.3 -p udp -m multiport --dports 123 -j RETURN
-A IR_OUT -m state --state NEW -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR2-OUT-NEW " --log-level 4 --log-uid
COMMIT
```

Com `audit: true`, os `ACCEPT` da entrada viram `RETURN`, a regra de `INVALID` some e as duas últimas linhas da entrada viram um único `LOG` com prefixo `IR2-IN-AUDIT`.

Três cuidados:

- **Nunca bloqueie sem liberar a porta 22** para a origem administrativa: é a trava contra perder o acesso. A origem é a mesma do [LS-RHEL-001](LS-RHEL-001-ssh-somente-de-origens-administrativas.md).
- **Com o bloqueio ligado, a política passa a ser a regra de entrada inteira.** Como `IR_IN` fica no início de `INPUT`, o que ela aceita é aceito e o que ela não lista é recusado, antes de qualquer outra regra do servidor.
- **Desligue o que não é usado.** A melhor regra é não ter o serviço escutando: `systemctl disable --now <servico>`.

**Passos:** carregue com `audit: true`, acompanhe `IR2-IN-AUDIT` por um ciclo completo e acrescente ao `inbound` o que for legítimo. Quando o registro ficar em silêncio na operação normal, carregue com `audit: false`.

**Quando avançar:** a aplicação funciona de ponta a ponta com o bloqueio ligado, e os destinos que aparecem em `IR2-OUT-NEW` estão todos classificados. Os legítimos formam o `outbound` da fase 3.

### Fase 3 — Restringir a saída (`mode: restrict_out`)

**Objetivo:** o servidor só inicia conexões para redes e hosts mapeados. Se for invadido, não alcança os vizinhos nem a internet. É a fase que mais contém e a que mais pode quebrar.

| Conexão | Com `audit: true` | Com `audit: false` |
|---|---|---|
| Entrada | Como na fase 2 (`IR3-IN-AUDIT`) | Como na fase 2 (`IR3-IN-DENY`) |
| Saída para `syslog_servers` e para itens com `log: false` | Passa, sem registro | Igual |
| Saída para os demais itens de `outbound` | Passa, com registro `IR3-OUT-OK` | Igual |
| Qualquer outra saída | Passa, com registro `IR3-OUT-AUDIT` | **Recusada**, com registro `IR3-OUT-DENY` e o usuário do processo |

Política de exemplo:

```yaml
ir_fw:
  mode: restrict_out
  audit: false            # comece com true: registra IR3-OUT-AUDIT sem bloquear
  deny_action: reject
  syslog_servers: [198.51.100.50]
  inbound:                # a mesma lista da fase 2
    - {proto: tcp, ports: [8080, 8443], sources: [192.0.2.16/28]}
    - {proto: tcp, ports: [22], sources: [192.0.2.10]}
    - {proto: tcp, ports: [7600, 57600], sources: [192.0.2.64/26]}
    - {proto: icmp, sources: [198.51.100.0/24]}
  outbound:
    - {proto: udp, ports: [53], destinations: [198.51.100.2], log: false}            # DNS
    - {proto: tcp, ports: [53], destinations: [198.51.100.2], log: false}            # DNS sobre TCP
    - {proto: udp, ports: [123], destinations: [198.51.100.3], log: false}           # NTP
    - {proto: tcp, ports: [1521], destinations: [203.0.113.0/25]}                    # banco de dados
    - {proto: tcp, ports: [389, 636], destinations: [198.51.100.10, 198.51.100.11]}  # LDAP
    - {proto: tcp, ports: [7600, 57600], destinations: [192.0.2.64/26]}              # pares do cluster
    - {destinations: [203.0.113.128/25]}                                             # rede de integração, qualquer porta
```

A mesma política pode ser escrita em JSON, com os mesmos campos.

Regras de saída que essa política gera (a entrada é igual à da fase 2, com o prefixo `IR3-IN-DENY`):

```text
-A IR_OUT -o lo -j RETURN
-A IR_OUT -m state --state ESTABLISHED,RELATED -j RETURN
-A IR_OUT -d 198.51.100.50 -j RETURN
-A IR_OUT -d 198.51.100.2 -p udp -m multiport --dports 53 -j RETURN
-A IR_OUT -d 198.51.100.2 -p tcp -m multiport --dports 53 -j RETURN
-A IR_OUT -d 198.51.100.3 -p udp -m multiport --dports 123 -j RETURN
-A IR_OUT -d 203.0.113.0/25 -p tcp -m multiport --dports 1521 -m state --state NEW -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR3-OUT-OK " --log-level 4 --log-uid
-A IR_OUT -d 203.0.113.0/25 -p tcp -m multiport --dports 1521 -j RETURN
-A IR_OUT -d 198.51.100.10 -p tcp -m multiport --dports 389,636 -m state --state NEW -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR3-OUT-OK " --log-level 4 --log-uid
-A IR_OUT -d 198.51.100.10 -p tcp -m multiport --dports 389,636 -j RETURN
-A IR_OUT -d 198.51.100.11 -p tcp -m multiport --dports 389,636 -m state --state NEW -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR3-OUT-OK " --log-level 4 --log-uid
-A IR_OUT -d 198.51.100.11 -p tcp -m multiport --dports 389,636 -j RETURN
-A IR_OUT -d 192.0.2.64/26 -p tcp -m multiport --dports 7600,57600 -m state --state NEW -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR3-OUT-OK " --log-level 4 --log-uid
-A IR_OUT -d 192.0.2.64/26 -p tcp -m multiport --dports 7600,57600 -j RETURN
-A IR_OUT -d 203.0.113.128/25 -m state --state NEW -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR3-OUT-OK " --log-level 4 --log-uid
-A IR_OUT -d 203.0.113.128/25 -j RETURN
-A IR_OUT -m limit --limit 10/second --limit-burst 50 -j LOG --log-prefix "IR3-OUT-DENY " --log-level 4 --log-uid
-A IR_OUT -j REJECT --reject-with icmp-host-prohibited
```

Com `audit: true`, as duas últimas linhas viram um único `LOG` com prefixo `IR3-OUT-AUDIT`.

Três cuidados:

- **Não esqueça de DNS, NTP, LDAP, banco, filas, pares do cluster e repositórios** (Satellite). O que não estiver em `outbound` para de funcionar.
- **Nunca bloqueie com `outbound` vazio**: até a resolução de nomes pararia.
- **O destino do syslog fica em `syslog_servers`**, e não em `outbound`: assim o envio dos registros nunca é bloqueado nem gera registro de si mesmo.

**Passos:** carregue com `audit: true` e acompanhe `IR3-OUT-AUDIT` por um ciclo completo. Cada linha é um destino que a aplicação usa e não está no mapa, ou uma conexão que não deveria existir. Quando o registro ficar em silêncio na operação normal, carregue com `audit: false`.

### Tornar permanente

Só depois de a fase rodar validada, e com o rollback já cancelado:

```bash
service iptables save
```

O comando depende do pacote `iptables-services`. Sem persistência, as regras somem no próximo reboot.

Se o servidor usa IPv6, repita cada fase com `ip6tables-restore`, usando os endereços IPv6 das mesmas origens e destinos. Nas fases 2 e 3, o ICMPv6 precisa ser aceito (`-p ipv6-icmp`), ou a descoberta de vizinhos para de funcionar. Isolar só o IPv4 deixa o IPv6 aberto.

### Variante com firewalld ativo

Em servidor com firewalld, um reload pode apagar as regras carregadas diretamente com `iptables`. Aplique as mesmas três fases pelo próprio firewalld. Esta variante ainda não foi testada em laboratório.

| Fase | Com firewalld |
|---|---|
| 1 · Observar | `firewall-cmd --set-log-denied=unicast` registra o que a zona já recusa. Não há equivalente direto ao registro de toda conexão nova de saída |
| 2 · Proteger a entrada | A zona só com os serviços necessários, e regras ricas para restringir as origens. Aplique primeiro sem `--permanent`, observe e depois use `firewall-cmd --runtime-to-permanent` |
| 3 · Restringir a saída | Uma política do firewalld (versão 0.9 ou mais recente) com `HOST` como zona de entrada, `ANY` como zona de saída e alvo `REJECT`, com uma regra rica por destino liberado |

```bash
# fase 2: serviço interno liberado só para os clientes legítimos
firewall-cmd --zone=public --remove-service=cockpit
firewall-cmd --zone=public --add-rich-rule='rule family="ipv4" source address="192.0.2.16/28" port port="8443" protocol="tcp" accept'

# fase 3: saída só para os destinos mapeados
firewall-cmd --permanent --new-policy ir-saida
firewall-cmd --permanent --policy ir-saida --add-ingress-zone HOST
firewall-cmd --permanent --policy ir-saida --add-egress-zone ANY
firewall-cmd --permanent --policy ir-saida --add-rich-rule='rule family="ipv4" destination address="198.51.100.2/32" service name="dns" accept'
firewall-cmd --permanent --policy ir-saida --add-rich-rule='rule family="ipv4" destination address="203.0.113.0/25" port port="1521" protocol="tcp" accept'
firewall-cmd --permanent --policy ir-saida --set-target REJECT
firewall-cmd --reload
```

## Validação

- **Fase 1:** a aplicação funciona como antes. De outro servidor do mesmo segmento, uma conexão a uma porta fora de `inbound` é aceita ou recusada como já era, e gera `IR1-IN-NEW` no log do destino e no syslog central.
- **Fase 2:** de uma origem listada, a aplicação e o SSH funcionam. De outro servidor do mesmo segmento, a conexão a qualquer porta é recusada e gera `IR2-IN-DENY`. O servidor continua alcançando seus destinos, e cada destino novo gera `IR2-OUT-NEW`.
- **Fase 3:** a aplicação funciona de ponta a ponta, incluindo DNS, NTP, autenticação, banco e envio de logs. Uma conexão do próprio servidor para um destino fora do mapa falha e gera `IR3-OUT-DENY`, por exemplo: `timeout 3 bash -c '</dev/tcp/192.0.2.200/22'`.
- Em qualquer fase, `iptables -S IR_IN` e `iptables -S IR_OUT` mostram as regras previstas, e a tabela da seção **Avaliação** confirma a fase.
- Depois de tornar permanente, as regras continuam após uma reinicialização em janela.

## Reversão

**Voltar uma fase:** carregue o arquivo da fase anterior, pelo mesmo procedimento. Para parar de bloquear sem perder os registros, carregue a mesma fase com `audit: true`.

**Remover o isolamento inteiro.** As demais regras do servidor não são tocadas:

```bash
iptables -D INPUT -j IR_IN
iptables -D OUTPUT -j IR_OUT
iptables -F IR_IN && iptables -X IR_IN
iptables -F IR_OUT && iptables -X IR_OUT
```

**Voltar ao estado de antes da última carga:** `iptables-restore < /root/ir-fw/backup.v4`.

Se as regras já foram tornadas permanentes, rode `service iptables save` depois da remoção. Sem acesso remoto, os mesmos comandos valem pelo console; se as regras não foram tornadas permanentes, um reboot também as remove.

**Variante com firewalld:** `firewall-cmd --reload` antes de tornar permanente; depois, `firewall-cmd --permanent --delete-policy ir-saida` e `firewall-cmd --reload`.

## Impacto operacional

- **Fase 1:** sem risco de quebra. O custo é o volume de registros: o limite padrão é de 10 por segundo. Em servidores com muito tráfego, marque o que é conhecido com `log: false` ou use `dedupe: true`.
- **Fase 2:** integrações que ninguém documentou param: monitoramento, backup, replicação, balanceadores verificando a saúde do serviço. A fase 1 e o passo de auditoria existem para encontrá-las.
- **Fase 3:** é a que mais quebra, e às vezes só dias depois: renovação de certificados, envio de e-mail, atualização de pacotes, agentes que iniciam a conexão, chamadas a APIs externas, um segundo servidor DNS. Destinos que mudam de IP (serviços em nuvem, CDNs) não cabem em lista de endereços: prefira um proxy de saída, mapeado como destino único.
- Serviços com portas dinâmicas (NFS em configurações antigas, alguns agentes) exigem fixar as portas.
- Hosts que executam contêineres, máquinas virtuais ou que são nós do OpenShift têm regras gerenciadas por outras ferramentas. Não aplique este controle neles; no OpenShift, a contenção equivalente é feita por NetworkPolicy ([LS-OCP-002](../openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)).
- As listas de origem e de destino precisam acompanhar a troca de IPs. Guarde as políticas como código, uma por tipo de servidor.

## Detecção

Cada fase gera mensagens no log do kernel (em `/var/log/messages`), com interface, origem, destino e porta. As de saída trazem também o usuário do processo (`UID=`). Encaminhe ao destino central ([LS-RHEL-002](LS-RHEL-002-syslog-central.md)):

| Prefixo | Fase | Significado | O que fazer |
|---|---|---|---|
| `IR1-IN-NEW` | 1 | Entrada nova fora do esperado | Classificar: vira item de `inbound` ou investigação |
| `IR1-OUT-NEW`, `IR2-OUT-NEW` | 1 e 2 | Saída nova para destino não mapeado | Classificar: vira item de `outbound` ou investigação |
| `IR1-OUT-OK`, `IR2-OUT-OK`, `IR3-OUT-OK` | 1, 2 e 3 | Saída nova para destino mapeado | Trilha de auditoria; não alerta |
| `IR2-IN-AUDIT`, `IR3-IN-AUDIT` | 2 e 3, em auditoria | Entrada que seria recusada | Ajustar a política antes de ligar o bloqueio |
| `IR3-OUT-AUDIT` | 3, em auditoria | Saída que seria recusada | Ajustar a política antes de ligar o bloqueio |
| `IR2-IN-DENY`, `IR3-IN-DENY` | 2 e 3 | Entrada recusada | **Alerta** |
| `IR3-OUT-DENY` | 3 | Saída recusada | **Alerta de prioridade alta** |

Alerte para:

- uma mesma origem interna em `IR1-IN-NEW`, `IR2-IN-DENY` ou `IR3-IN-DENY` em várias portas, ou em vários servidores, em poucos minutos: varredura a partir de um host comprometido;
- servidor de aplicação recusado em portas de administração (SSH, consoles, banco de outra aplicação) de servidores com os quais nunca falou;
- qualquer `IR3-OUT-DENY` depois do período de auditoria. Um servidor mapeado não tenta destinos novos; quando tenta, é mudança não comunicada ou invasão em andamento. O `UID=` diz qual usuário iniciou a conexão.

Remoção das chains `IR_IN` e `IR_OUT`, ou mudança de regra fora de janela, também merece alerta: desligar o firewall é um dos primeiros passos de quem obteve privilégio. O [LS-RHEL-003](LS-RHEL-003-auditd-identidade-sudo-e-modulos.md) registra quem executou o comando.

## Referências

- Documentação do RHEL: *Configuring firewalls and packet filters* (Using and configuring firewalld; Using policy objects to filter traffic between different zones; Log for denied packets).
- `iptables(8)`, `iptables-restore(8)`, `iptables-extensions(8)` (módulos `state`, `multiport`, `limit` e `hashlimit`; alvos `LOG` e `REJECT`), `at(1)`.
- `firewall-cmd(1)`, `firewalld.richlanguage(5)`, `firewalld.policies(5)`.
