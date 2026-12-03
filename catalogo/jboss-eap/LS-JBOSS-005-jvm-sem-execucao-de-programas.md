---
id: LS-JBOSS-005
titulo: Impedir que a JVM do JBoss execute shell e outros programas do sistema
tecnologia: jboss-eap
pilar: conter
beneficio: alto
impacto: medio
esforco: medio
versoes: JBoss EAP 7.x e 8.x sobre RHEL 8 (8.6 ou superior) e RHEL 9
status: rascunho
---

# LS-JBOSS-005 — Impedir que a JVM do JBoss execute shell e outros programas do sistema

## Problema

Quem explora um JBoss quase sempre passa a executar programas do sistema operacional a partir da JVM: um shell, `id`, `curl`, `wget`, `ssh`. É assim que o invasor reconhece o host, baixa ferramentas e parte para os vizinhos. Um servidor de aplicação saudável, depois de iniciado, raramente executa qualquer programa.

No PHP, o equivalente a esse bloqueio é a diretiva `disable_functions`. No Java, o mecanismo correspondente era o Security Manager, e ele não é mais um caminho viável:

- foi marcado para remoção no JDK 17 (JEP 411) e desativado de forma permanente no JDK 24 (JEP 486);
- no EAP 7 ele existe (`-secmgr`), mas exige declarar as permissões de cada aplicação (`permissions.xml`), o que é um projeto por aplicação e não um controle de baixo esforço.

Por isso este controle faz o bloqueio no sistema operacional, com o `fapolicyd` do RHEL: uma regra impede que **os executáveis do JDK, rodando com o usuário do JBoss, executem outros programas**. A aplicação não muda e o JBoss não é reconfigurado. Os scripts de partida continuam funcionando, porque quem executa a JVM é o shell, e não o contrário.

## Benefício

A falha que dá execução de comandos no JBoss deixa de entregar um shell. As cargas mais comuns, que chamam um interpretador ou uma ferramenta de rede, falham no primeiro passo, e o invasor fica restrito ao que consegue fazer por dentro da própria JVM.

Para a operação, cada tentativa vira um registro de bloqueio com o programa que a JVM tentou executar. Como um servidor de aplicação não deveria executar nada, o alerta tem pouquíssimos falsos positivos.

```mermaid
flowchart TB
    subgraph antes["Antes: a JVM executa qualquer programa do host"]
        direction LR
        inv1(["Invasor"]) --> j1["JVM do JBoss invadida"]
        j1 -->|"executa"| s1["Shell"]
        s1 --> f1["curl, wget, ssh, scripts"]
        f1 --> v1["Servidores vizinhos"]
    end

    subgraph depois["Depois: a JVM não executa programas"]
        direction LR
        inv2(["Invasor"]) --> j2["JVM do JBoss invadida"]
        j2 -. "bloqueado e registrado" .-> s2["Shell"]
        j2 -->|"continua"| b2["Banco e integrações da aplicação"]
    end
```

O controle não corrige a falha nem impede o que roda dentro da JVM (ver os limites em **Impacto operacional**). Ele se soma ao filtro de saída do [LS-JBOSS-002](LS-JBOSS-002-egress-por-usuario.md), que limita o que esse código consegue alcançar pela rede.

## Pré-requisitos

- RHEL 8.6 ou superior, ou RHEL 9, com o pacote `fapolicyd` disponível. O RHEL 7 não traz o `fapolicyd`: nele, mantenha a detecção do [LS-JBOSS-003](LS-JBOSS-003-auditoria-de-processos.md).
- O JBoss roda com usuário de sistema dedicado, e não como root. Obtenha o UID: `id -u jboss`.
- Acesso root ao servidor.
- [LS-JBOSS-003](LS-JBOSS-003-auditoria-de-processos.md) aplicado. Ele mostra o que o JBoss executa hoje e garante que há ao menos uma regra de auditoria carregada, condição para o `fapolicyd` gerar eventos de auditoria.
- Saber se o servidor já usa `fapolicyd`. Isso decide qual das duas formas de implementação se aplica.

## Avaliação

Descubra o usuário, o UID e o diretório do JDK em uso:

```bash
ps -o user=,pid=,cmd= -C java | grep -i jboss
readlink -f /proc/$(pgrep -o -u jboss java)/exe
```

O segundo comando devolve o caminho real da JVM, por exemplo um diretório abaixo de `/usr/lib/jvm/`. Anote o diretório: a regra usa esse prefixo.

Verifique se há bloqueio:

```bash
systemctl is-active fapolicyd
fapolicyd-cli --list | grep -E 'perm=execute.*uid='
```

- `fapolicyd` inativo, ou nenhuma regra com o UID do JBoss: a JVM executa qualquer programa do host, **exposto**.
- Regra com `allow_log`: em observação, ainda sem bloqueio.
- Regra com `deny_log` ou `deny_audit`, com o UID e o diretório corretos: controle ativo.

Veja também o que a JVM executa hoje, pela auditoria do LS-JBOSS-003. Tudo o que aparecer fora da partida do serviço precisa ser entendido antes do bloqueio:

```bash
ausearch -k ls_jboss_exec -i --start this-month | grep -o 'exe=[^ ]*' | sort | uniq -c
```

## Implementação

**1. Decida o alcance do `fapolicyd` no servidor.**

O `fapolicyd` é um serviço de lista de permissão para o host inteiro. A política padrão dele vai muito além deste controle: nega a execução de binários que não vieram de pacote e também a **abertura** de arquivos de linguagens não confiáveis, entre eles os arquivos JAR. Um JBoss instalado por arquivo compactado em `/opt`, com as aplicações implantadas em tempo de execução, tende a parar de funcionar sob a política padrão.

- **O servidor já usa `fapolicyd`** e o JBoss funciona com ele: basta acrescentar o arquivo do passo 2.
- **O servidor não usa `fapolicyd`**: aplique a variante "somente este controle", descrita no passo 2. Adotar a lista de permissão completa no host é um projeto à parte, fora do escopo deste controle.

**2. Crie `/etc/fapolicyd/rules.d/15-lateralshield-jboss.rules` em modo de observação.**

Troque `1001` pelo UID do usuário do JBoss e `/usr/lib/jvm/` pelo diretório do JDK encontrado na avaliação, terminado em barra:

```
# LS-JBOSS-005: a JVM do JBoss nao executa programas do sistema
allow_log perm=execute uid=1001 dir=/usr/lib/jvm/ : all
```

A regra se lê assim: quando um executável do diretório do JDK, rodando com o UID do JBoss, pede para executar qualquer programa, permita e registre. O sujeito da regra é o programa que **chama**, e não o que é chamado. Por isso o shell de partida que inicia a JVM não é afetado.

As regras são avaliadas de cima para baixo e vale a primeira que casar. O número `15` põe o arquivo antes das regras padrão que liberam a execução de binários confiáveis.

Variante "somente este controle", para o servidor que não usa `fapolicyd`. Acrescente uma última linha ao mesmo arquivo:

```
# Somente este controle: nenhuma outra restricao do fapolicyd vale neste host
allow perm=any all : all
```

Com essa linha, nenhuma regra padrão é alcançada, e o `fapolicyd` passa a fazer uma única coisa no host. Não use a variante onde a lista de permissão completa já está em vigor: ela a desativaria.

**3. Instale, carregue e confira a ordem.**

```bash
dnf install fapolicyd
systemctl enable --now fapolicyd     # servidor que ainda não usava o serviço
fagenrules --check
fagenrules --load                    # servidor que já usava: recarrega as regras
fapolicyd-cli --list
```

Na saída do `fapolicyd-cli --list`, a regra do JBoss deve aparecer antes de qualquer `allow perm=execute`.

**4. Observe por pelo menos um ciclo completo de negócio**, incluindo rotinas noturnas, de fechamento e um reinício do JBoss:

```bash
journalctl -u fapolicyd --since '-7d' | grep 'dec=allow_log'
```

Cada linha traz o executável que chamou (`exe=`) e o programa executado (`path=`). Em operação normal não deve aparecer nada. O que aparecer e for legítimo vira exceção, em uma linha **acima** da regra geral, com o caminho exato do programa:

```
allow perm=execute uid=1001 dir=/usr/lib/jvm/ : path=/usr/bin/programa-legitimo
```

Libere exatamente a cadeia que o log mostrar. Se a JVM lançar o programa por meio de um auxiliar do próprio JDK, o auxiliar aparece no log antes do programa de destino, e os dois precisam de exceção. Nunca libere um interpretador (`sh`, `bash`, `python`, `perl`): a exceção anularia o controle.

**5. Passe para bloqueio.** Troque `allow_log` por `deny_log` na regra geral e recarregue:

```bash
fagenrules --load
fapolicyd-cli --list
```

## Validação

Confirme com um teste que só tenta executar `id` a partir de uma JVM, com o usuário do JBoss e o mesmo JDK. Exige JDK 11 ou superior; em JDK 8, compile a classe com `javac` antes.

```bash
cat > /tmp/LsTesteExec.java <<'EOF'
public class LsTesteExec {
    public static void main(String[] args) throws Exception {
        new ProcessBuilder("/usr/bin/id").inheritIO().start().waitFor();
    }
}
EOF
sudo -u jboss java /tmp/LsTesteExec.java
journalctl -u fapolicyd --since '-5min' | grep -E 'dec=(allow|deny)_log'
rm /tmp/LsTesteExec.java
```

- Em observação: o `id` executa e aparece uma linha `dec=allow_log`. Se não aparecer, a regra não está casando: revise o UID e o diretório do JDK antes de seguir.
- Em bloqueio: o Java termina com `IOException` de permissão negada e aparece uma linha `dec=deny_log`. O texto exato da exceção varia com a versão do JDK.

Depois, confirme que o JBoss reinicia normalmente, que a aplicação atende requisições e que os datasources estão conectados.

Repita o teste depois de atualizar ou trocar o JDK.

## Reversão

Para voltar à observação sem remover nada, troque `deny_log` por `allow_log` e recarregue. Para remover o controle:

```bash
rm /etc/fapolicyd/rules.d/15-lateralshield-jboss.rules
fagenrules --load
```

Se o `fapolicyd` foi instalado apenas para este controle, desative o serviço **antes** de remover o arquivo. Sem a linha da variante, a política padrão passaria a valer para o host inteiro:

```bash
systemctl disable --now fapolicyd
rm /etc/fapolicyd/rules.d/15-lateralshield-jboss.rules
```

Nenhuma das reversões exige reiniciar o JBoss.

## Impacto operacional

- **Aplicações que executam programas externos** (conversores de documentos, scripts, utilitários de imagem) param de funcionar em bloqueio, a menos que haja exceção. É para isso que serve o período de observação.
- **Opções da JVM que executam comandos**, como `-XX:OnOutOfMemoryError` e `-XX:OnError`, deixam de funcionar. Verifique `standalone.conf` e `domain.conf` antes do bloqueio.
- **Modo domínio**: o Host Controller inicia as JVMs dos servidores, ou seja, uma JVM executa outra. É preciso uma exceção para o próprio diretório do JDK, acima da regra geral: `allow perm=execute uid=1001 dir=/usr/lib/jvm/ : dir=/usr/lib/jvm/`.
- **A regra depende do diretório do JDK.** Se o JBoss passar a usar um JDK instalado em outro caminho, a regra deixa de casar sem nenhum erro. Repita a validação a cada troca de JDK.
- **O `fapolicyd` avalia as aberturas de arquivo do host inteiro**, e isso tem custo de desempenho, maior em cargas que abrem muitos arquivos. Meça em homologação antes da produção.
- **Se o serviço `fapolicyd` parar, o bloqueio deixa de valer.** Monitore o estado do serviço.
- **Limites conhecidos.** O controle bloqueia a execução de programas, e não o código que roda dentro da própria JVM: quem consegue executar código Java arbitrário ainda lê arquivos e abre conexões com as permissões do usuário do JBoss. Por isso ele se soma ao [LS-JBOSS-002](LS-JBOSS-002-egress-por-usuario.md) e não o substitui. Um invasor que escale privilégio para root no host contorna a regra.

## Detecção

Em bloqueio, cada tentativa gera dois registros:

- uma mensagem do `fapolicyd` no syslog, com `dec=deny_log`, o executável do JDK em `exe=` e o programa negado em `path=`;
- um evento de auditoria do tipo `FANOTIFY`, consultável com `ausearch -m fanotify`.

Trate qualquer `dec=deny_log` vindo da JVM do JBoss como **alerta de alta prioridade**: em um servidor que passou pelo período de observação, é uma tentativa de execução que a aplicação nunca faz. As duas mensagens precisam chegar ao destino central; veja o [LS-RHEL-002](../rhel/LS-RHEL-002-syslog-central.md) para o syslog e o [LS-JBOSS-003](LS-JBOSS-003-auditoria-de-processos.md) para o encaminhamento da auditoria.

Alerte também quando o serviço `fapolicyd` parar ou quando o arquivo de regras for alterado.

A combinação deste alerta com uma conexão bloqueada pelo [LS-JBOSS-002](LS-JBOSS-002-egress-por-usuario.md) no mesmo servidor é, na prática, confirmação de comprometimento.

## Referências

- Documentação do RHEL: *Security hardening* (Blocking and allowing applications by using fapolicyd; Adding custom allow and deny rules for fapolicyd).
- `fapolicyd.rules(5)`, `fapolicyd.conf(5)`, `fapolicyd-cli(8)`, `fagenrules(8)`.
- Documentação do JBoss EAP 7.4: *How to Configure Server Security* (Java security manager).
- OpenJDK: JEP 411, *Deprecate the Security Manager for Removal*; JEP 486, *Permanently Disable the Security Manager*.
