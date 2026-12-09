---
id: LS-RHEL-013
titulo: Manter pronta e ensaiada uma correção de emergência aplicada em rodízio por automação
tecnologia: rhel
pilar: prevenir
beneficio: alto
impacto: medio
esforco: medio
versoes: RHEL 8 e 9, com Ansible Automation Platform 2.x ou ansible-core
status: rascunho
---

# LS-RHEL-013 — Manter pronta e ensaiada uma correção de emergência aplicada em rodízio por automação

## Problema

Quando a Red Hat publica a correção de uma falha crítica, o pacote corrigido fica disponível no mesmo dia. Em muitos ambientes, ele só chega aos servidores dias ou semanas depois:

- a correção é aplicada à mão, servidor por servidor;
- ninguém sabe ao certo quais servidores têm o pacote afetado;
- o repositório interno ainda não recebeu a errata;
- a mudança espera a janela mensal;
- ninguém sabe o que acontece com a aplicação quando o servidor reinicia.

Nesse intervalo, cada servidor sem a correção é um ponto de entrada com a falha descrita em público. E o invasor que já entrou por um servidor usa a mesma falha para alcançar os vizinhos que ainda não foram corrigidos: a falha conhecida é o caminho mais barato de movimentação lateral.

A demora raramente é técnica. Ela vem de não ter, antes da emergência, o procedimento, a automação e a autorização para aplicar a correção em todos os servidores de uma vez.

## Benefício

A correção de uma falha crítica passa a chegar a todos os servidores RHEL em horas, e não em dias:

- um único job aplica o advisory em rodízio, reinicia o que precisa e confere os serviços;
- o job para sozinho se algo der errado no primeiro lote;
- quem aplica escolhe o advisory e o grupo de servidores, e não precisa improvisar o procedimento no meio da crise.

Para o invasor, a janela em que a falha publicada continua explorável cai para o tempo do job, e cai ao mesmo tempo em todos os servidores. Para a operação, a correção de emergência deixa de ser um mutirão. É um procedimento conhecido, com registro de cada execução, que já foi ensaiado antes de ser necessário. A mesma automação serve à correção de rotina.

```mermaid
flowchart LR
    subgraph antes["Antes: correção à mão, servidor por servidor"]
        direction LR
        rh1["Red Hat publica a correção"] -.->|"descobrir onde, pedir a janela, aplicar um por um"| s1["Servidores corrigidos em dias ou semanas"]
    end

    subgraph depois["Depois: job pronto, ensaiado e pré-autorizado"]
        direction LR
        rh2["Red Hat publica a correção"] --> obs2["Job em observação: quais servidores precisam"]
        obs2 --> lote2["Primeiro servidor, depois lotes"]
        lote2 -->|"falha"| para2["Rodízio para"]
        lote2 -->|"serviços no ar"| s2["Todos corrigidos em horas"]
    end
```

O controle não escolhe o que corrigir nem decide o prazo: isso vem da [mitigação imediata](../../docs/mitigacao-imediata.md) e do processo da organização. Ele faz com que, decidido, aplicar leve horas.

## Pré-requisitos

- **O pacote corrigido ao alcance dos servidores.**
  - Com acesso à rede de distribuição da Red Hat, a errata está disponível no dia da publicação.
  - Com Red Hat Satellite, uma errata só pode ser aplicada se estiver na versão da Content View do ambiente do servidor. É preciso publicar e promover a Content View, ou fazer uma atualização incremental com a errata, antes de rodar o job. Esse passo também precisa estar ensaiado.
- **Um inventário com todos os servidores RHEL**, agrupado de forma que o rodízio respeite as aplicações. Os nós de um mesmo cluster ou balanceador não podem ser corrigidos todos no mesmo lote.
- **Ansible Automation Platform** (ou `ansible-core`), com credencial de máquina que tenha `sudo` nos servidores.
- **Uma autorização prévia** do processo de mudanças da organização para usar o job em correções de segurança críticas, como mudança padrão ou emergencial, com o prazo combinado.
- O pacote que fornece o `dnf needs-restarting` nos servidores. Nos testes do projeto, no RHEL 9, ele veio do `python3-dnf-plugins-core`.

## Avaliação

**1. Onde a correção está pendente.** Em cada servidor, só com leitura:

```bash
dnf updateinfo list --security
dnf updateinfo list --advisory RHSA-AAAA:NNNN
dnf history list | head -5
```

O primeiro lista as atualizações de segurança pendentes. O segundo mostra se um advisory específico se aplica ao servidor. O terceiro mostra quando o servidor recebeu atualizações pela última vez.

**2. Se existe o caminho rápido.** Pergunte e confira:

- Existe um playbook, ou job template no AAP, que aplica um advisory em todos os servidores, em lotes? Quando foi a última execução?
- Ele foi usado em um ensaio, em homologação, com reinício?
- O processo de mudanças aceita esse job em uma correção crítica, sem esperar a janela mensal?
- Com Satellite: quanto tempo leva para uma errata nova chegar à Content View dos servidores de produção?

**3. O último caso real.** Pegue a última CVE crítica que afetou o RHEL no ambiente, por exemplo uma da [lista da mitigação imediata](../../docs/cves-criticas.md). Compare a data do advisory com a data em que o último servidor recebeu a correção. O `dnf history` de cada servidor mostra essa data.

Como interpretar:

- **Exposto:** não existe automação para aplicar a correção, ou ela nunca foi executada, ou o último caso real levou mais de alguns dias.
- **Parcial:** a automação existe, mas cobre só parte dos servidores, nunca foi ensaiada com reinício ou depende de uma janela de mudança.
- **Aplicado:** a automação cobre todos os servidores, foi ensaiada, está autorizada para emergências e o último caso real levou horas.

## Implementação

A automação está em [automacao/roles/rhel_correcao](../../automacao/roles/rhel_correcao), com o playbook [aplicar_rhel_correcao.yml](../../automacao/playbooks/aplicar_rhel_correcao.yml). O que ela faz em cada servidor, na ordem:

1. lista o que o filtro escolhido traria (`dnf updateinfo list`);
2. aplica, com `dnf upgrade --advisory=<advisory>`, ou com `--security` para todas as atualizações de segurança;
3. guarda o número da transação do dnf, usado pela reversão;
4. reinicia quando o `dnf needs-restarting -r` indica;
5. confere que os serviços informados voltaram e que a correção não ficou pendente.

O play usa `serial: [1, '10%', '25%']` e `max_fail_percentage: 0`: um servidor primeiro, depois lotes de 10% e de 25%. Uma falha em qualquer servidor para o rodízio antes do lote seguinte.

**1. Observe.** No modo padrão, `observar`, o playbook não altera nada: mostra, servidor por servidor, os pacotes que o advisory traria.

```bash
cd automacao
ansible-playbook playbooks/aplicar_rhel_correcao.yml \
  -e '{"ls_rhel_correcao_advisories": ["RHSA-AAAA:NNNN"]}'
```

**2. Aplique, primeiro em homologação.** Informe os serviços que precisam estar no ar depois:

```bash
ansible-playbook playbooks/aplicar_rhel_correcao.yml -l homologacao \
  -e ls_rhel_correcao_modo=aplicar \
  -e '{"ls_rhel_correcao_advisories": ["RHSA-AAAA:NNNN"], "ls_rhel_correcao_servicos": ["httpd.service"]}'
```

As variáveis estão descritas em [defaults/main.yml](../../automacao/roles/rhel_correcao/defaults/main.yml). O advisory de cada produto está na página da CVE no portal da Red Hat. O módulo `ansible.builtin.dnf` não filtra por advisory nem por CVE, só por `security`, e por isso a role chama o `dnf` diretamente.

**3. Crie o job template no AAP.**

- Use o playbook como job template, com um survey que pergunta os advisories (`ls_rhel_correcao_advisories`) e o modo.
- Marque o campo Limit como "Prompt on launch", para escolher o grupo de servidores.
- O campo Job type aceita "Check", que roda o playbook em modo de verificação. O modo `observar` da role já cumpre esse papel, sem depender dele.
- Para exigir uma aprovação antes da produção, coloque o job em um workflow com um nó de aprovação depois da homologação. A aprovação também precisa caber no prazo.
- Configure notificações de início, sucesso e falha.

**4. Ensaie.** Rode o job completo em homologação com uma correção real, com reinício, pelo menos uma vez por trimestre ou a cada mudança relevante no inventário. Registre a duração. É o ensaio que mostra o que quebra quando o servidor reinicia: um serviço que não sobe sozinho, um ponto de montagem manual, uma aplicação que exige ordem de partida.

**5. Combine a autorização.** Registre no processo de mudanças da organização que este job, para advisories de gravidade crítica, é uma mudança já autorizada, com o prazo em horas. Sem isso, o controle está implantado e a correção continua esperando a janela.

## Validação

Em homologação:

1. Escolha um advisory de segurança que ainda esteja pendente nos servidores (`dnf updateinfo list --security`).
2. Rode o playbook em `observar` e confira que a lista bate com a do passo 1.
3. Rode em `aplicar` e confira, no resultado, a ordem dos lotes, o reinício quando necessário e a verificação dos serviços.
4. Em cada servidor, confirme que o advisory não está mais pendente: `dnf updateinfo list --advisory <advisory>` deve voltar vazio.
5. Pare de propósito um dos serviços de `ls_rhel_correcao_servicos` em um servidor do segundo lote e rode de novo com outro advisory. O job deve falhar nesse servidor e não seguir para o lote seguinte.
6. Confirme com os responsáveis pelas aplicações que elas continuam funcionando.

Anote a duração total: é a resposta à pergunta "em quanto tempo corrigimos todos os servidores?".

O que foi testado pelo projeto: a sintaxe e o `ansible-lint` do playbook e as expressões da role. **A execução da role contra um RHEL ainda não foi testada**: o filtro por advisory, o registro da transação, a reversão e o reinício dependem de teste em laboratório.

## Reversão

Para desfazer a última correção aplicada pela role em um grupo de servidores:

```bash
ansible-playbook playbooks/aplicar_rhel_correcao.yml -l <grupo> -e ls_rhel_correcao_modo=desfazer
```

A role lê o número da transação gravado em `/var/lib/lateralshield/rhel-correcao.json`, roda `dnf history undo` com ele e reinicia se for preciso. À mão, em um servidor:

```bash
dnf history list | head -5
dnf history undo <número da transação>
```

Desfazer uma correção de segurança reabre a falha. Use só quando a correção quebrou uma aplicação, e trate a falha reaberta com a medida de contorno da página da CVE e com os controles de contenção, como na [mitigação imediata](../../docs/mitigacao-imediata.md#quando-não-há-correção).

O `dnf history undo` depende de a versão anterior do pacote ainda estar disponível no repositório. Com Satellite, confira se a Content View mantém a versão antiga.

Para remover o controle, apague o job template e o workflow do AAP. Nada fica instalado nos servidores além do arquivo de registro.

## Impacto operacional

O impacto é **médio**.

- **Reinícios.** Correções do kernel, da glibc e do systemd exigem reinício. Sem aplicações redundantes ou sem um ensaio que mostre como elas voltam, o rodízio vira indisponibilidade.
- **O `needs-restarting -r` erra.** A Red Hat documenta casos em que ele não indica reinício depois de atualizar o kernel ou o systemd, e casos em que continua indicando depois do reinício. Para correções do kernel, reinicie de qualquer forma, ou confira com `uname -r` depois.
- **Serviços que não reiniciam sozinhos.** Uma atualização de biblioteca sem reinício do servidor deixa processos antigos usando a versão vulnerável. O `dnf needs-restarting -s` lista os serviços afetados.
- **Muda a rotina de mudanças.** O controle só funciona com uma autorização prévia para correções críticas. Sem ela, a automação fica pronta e espera a janela.
- **Repositório interno.** Com Satellite, publicar e promover a errata é um passo a mais, e pode ser a parte mais lenta do caminho.
- **A automação ganha poder.** O job aplica pacotes e reinicia servidores em todo o ambiente. A credencial e o acesso ao job template precisam dos controles do AAP: [LS-AAP-003](../aap/LS-AAP-003-administrador-somente-break-glass.md), [LS-AAP-009](../aap/LS-AAP-009-credenciais-por-finalidade-e-ambiente.md) e [LS-AAP-011](../aap/LS-AAP-011-credenciais-com-propriedade-central.md).

## Detecção

- **Cada execução fica registrada no AAP**, com quem iniciou, os advisories, os servidores de cada lote e o resultado. As notificações de falha avisam quando o rodízio parou. O activity stream e os logs do AAP precisam chegar ao agregador central ([LS-AAP-007](../aap/LS-AAP-007-logs-e-activity-stream-em-agregador.md)).
- **Cada transação fica no `dnf history`** de cada servidor, e o reinício aparece no journal. Esses registros precisam chegar ao syslog central ([LS-RHEL-002](LS-RHEL-002-syslog-central.md)).
- **O sinal que importa é a ausência:** um advisory crítico publicado há mais tempo que o prazo combinado e ainda pendente em algum servidor. A verificação periódica é o modo `observar` do mesmo playbook, agendado no AAP, com o advisory das CVEs abertas da [lista da mitigação imediata](../../docs/cves-criticas.md).
- **Uma execução do job fora de uma correção conhecida** é uma mudança no ambiente inteiro e precisa ser explicada.

## Referências

- Documentação do RHEL 8 e 9: *Managing and monitoring security updates* (`dnf updateinfo`, `dnf update --advisory`, `dnf update --security` e `dnf needs-restarting`).
- [Red Hat — needs-restarting](https://access.redhat.com/solutions/27943) e o artigo sobre os casos em que o `needs-restarting -r` não indica reinício depois de atualizar o kernel ou o systemd (https://access.redhat.com/node/7041375).
- Documentação do Ansible: módulo [`ansible.builtin.dnf`](https://docs.ansible.com/ansible/latest/collections/ansible/builtin/dnf_module.html), módulo [`ansible.builtin.reboot`](https://docs.ansible.com/ansible/latest/collections/ansible/builtin/reboot_module.html), [estratégias e `serial`](https://docs.ansible.com/ansible/latest/playbook_guide/playbooks_strategies.html) e [tratamento de erros e `max_fail_percentage`](https://docs.ansible.com/ansible/latest/playbook_guide/playbooks_error_handling.html).
- Documentação do Red Hat Ansible Automation Platform 2.5 e 2.6, *Using automation execution*: job templates, surveys, workflows com nó de aprovação e notificações.
- Documentação do Red Hat Satellite, *Managing content*: errata e Content Views, incluindo a atualização incremental.
- Documentação do Red Hat Insights: avaliação de vulnerabilidades dos sistemas RHEL e planos de remediação.
