<p align="center">
  <img src="images/logo_lateral_shield_low.png" alt="LateralShield — Segurança pragmática para tecnologias Red Hat. Prevenir, Conter, Detectar." width="640">
</p>

# LateralShield

**Segurança pragmática para tecnologias Red Hat.**

**Prevenir. Conter. Detectar. Mitigar.**

*Assuma o comprometimento. Contenha o impacto.*

O LateralShield é um projeto open source que reúne tecnologias, métodos, processos, recomendações e automações simples de implementar para prevenir ataques, conter movimentações laterais, detectar atividades suspeitas e mitigar de imediato as falhas críticas recém-publicadas em ambientes baseados em soluções Red Hat.

Inspirado no princípio 80/20, busca identificar medidas de alto benefício e baixa complexidade, capazes de melhorar significativamente a postura de segurança sem exigir grandes projetos ou investimentos.

> O LateralShield é uma iniciativa comunitária independente. **Não é um produto oficial nem suportado pela Red Hat.** Red Hat, OpenShift, RHEL, JBoss e Ansible são marcas da Red Hat, Inc., citadas aqui apenas para identificar as tecnologias protegidas.

## O problema

A maioria dos incidentes graves não termina no primeiro servidor invadido. O atacante entra por um ponto fraco — um JBoss EAP legado que não pode ser atualizado, uma credencial vazada, um pod vulnerável — e a partir dali se move para dentro: banco de dados, outros servidores, o plano de controle do cluster.

Dois exemplos que motivaram o projeto:

- **JBoss EAP legado.** Há servidores que não podem ser atualizados no curto prazo. Se não é possível impedir toda invasão, é possível impedir que o processo do JBoss abra conexões para qualquer destino além do banco de dados que ele realmente usa. Ver [LS-JBOSS-002](catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md).
- **OpenShift.** O Machine Config Server (portas 22623/22624) entrega a configuração Ignition dos nós sem autenticação para quem alcançar a porta na rede local. Ver [LS-OCP-001](catalogo/openshift/LS-OCP-001-machine-config-server.md).

## O propósito das proteções

O diagrama mostra a ideia central: um componente foi invadido, e as proteções decidem o que ele consegue alcançar a partir dali. O caminho de que a aplicação precisa continua aberto; os demais são bloqueados, e cada tentativa bloqueada vira um alerta.

```mermaid
flowchart LR
    invasor(["Invasor"])

    subgraph entrada["Componente comprometido"]
        jboss["JBoss EAP legado"]
        pod["Pod de aplicação"]
        chave["Chave de automação vazada"]
    end

    subgraph alvos["O que o invasor tenta alcançar"]
        db[("Banco de dados da própria aplicação")]
        rhel["Outros servidores RHEL via SSH"]
        mgmt["Consoles de gerenciamento de outros JBoss"]
        mcs["Machine Config Server do OpenShift"]
        ns["Pods de outros namespaces"]
    end

    alerta(["Alerta para a equipe de segurança"])

    invasor --> jboss
    invasor --> pod
    invasor --> chave

    jboss -->|"permitido: caminho legítimo"| db
    jboss -. "bloqueado: LS-JBOSS-002 e LS-RHEL-001" .-> rhel
    jboss -. "bloqueado: LS-JBOSS-001 e LS-JBOSS-002" .-> mgmt
    jboss -. "bloqueado: LS-OCP-001" .-> mcs
    pod -. "bloqueado: LS-OCP-002" .-> ns
    chave -. "bloqueado: LS-AAP-001" .-> rhel

    jboss ==>|"comandos suspeitos: LS-JBOSS-003"| alerta
    alvos ==>|"tentativas bloqueadas são registradas"| alerta
```

Linhas contínuas são tráfego permitido, linhas tracejadas são tentativas de movimentação lateral bloqueadas e linhas grossas são sinais de detecção.

| Pilar | Papel no diagrama | Controles |
|---|---|---|
| **Prevenir** | Dificulta a invasão inicial e fecha o que não deveria estar exposto | [LS-JBOSS-001](catalogo/jboss-eap/LS-JBOSS-001-interfaces-de-gerenciamento.md) |
| **Conter** | Bloqueia os caminhos tracejados: o componente invadido só alcança o que realmente usa | [LS-JBOSS-002](catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md), [LS-RHEL-001](catalogo/rhel/LS-RHEL-001-ssh-somente-de-origens-administrativas.md), [LS-OCP-001](catalogo/openshift/LS-OCP-001-machine-config-server.md), [LS-OCP-002](catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md), [LS-AAP-001](catalogo/aap/LS-AAP-001-chave-de-automacao-restrita.md) |
| **Detectar** | Transforma cada tentativa bloqueada e cada comando anômalo em alerta | [LS-RHEL-002](catalogo/rhel/LS-RHEL-002-syslog-central.md), [LS-OCP-003](catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md), [LS-JBOSS-003](catalogo/jboss-eap/LS-JBOSS-003-auditoria-de-processos.md), [LS-JBOSS-004](catalogo/jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md) e os registros de bloqueio dos controles de contenção |

O diagrama mostra só uma parte do catálogo. O [índice](catalogo/INDICE.md) lista todos os controles de OpenShift, RHEL, JBoss EAP e Ansible Automation Platform, e os da categoria geral, com pilar e prioridade.

## Escopo tecnológico

| Tecnologia | Foco |
|---|---|
| **Red Hat OpenShift** | Infraestrutura do cluster, serviços internos, workloads, redes, identidades e interfaces administrativas |
| **Red Hat Enterprise Linux (RHEL)** | Hardening do sistema operacional, segmentação, controle de acesso, serviços e monitoramento |
| **Red Hat JBoss EAP** | Proteção de middleware, especialmente versões legadas que não podem ser atualizadas imediatamente |
| **Red Hat Ansible Automation Platform** | Automação de assessments, aplicação de controles e verificação de conformidade |
| **Geral** | Controles que não pertencem a um produto e valem para aplicações de qualquer tecnologia nos ambientes acima: isolamento de namespaces, filtro no Apache httpd à frente da aplicação e o pipeline de entrega das correções |

Outras tecnologias Red Hat podem entrar no escopo conforme a relevância dos riscos e a disponibilidade de contribuições. Ferramentas de terceiros são aceitas quando necessárias para proteger ambientes Red Hat, sem desviar o foco do projeto.

## Princípios

1. **Foco Red Hat** — problemas reais de segurança em ambientes que utilizam tecnologias Red Hat.
2. **Segurança 80/20** — o maior benefício de segurança com o menor impacto na operação e o menor esforço possíveis.
3. **Prevenir, Conter, Detectar e Mitigar** — todo controle pertence a um dos três primeiros pilares. O quarto trata das falhas críticas recém-publicadas, com uma lista viva em vez de controles.
4. **Simplicidade operacional** — funcionalidades nativas, configurações existentes e procedimentos reproduzíveis.
5. **Segurança na implementação** — todo controle documenta pré-requisitos, impactos, validação e reversão.
6. **Independência comercial** — sem conteúdo de vendas, posicionamento comercial ou geração de oportunidades.
7. **Colaboração aberta** — contribuições de qualquer profissional interessado.
8. **Português brasileiro** — toda a documentação pública em pt-BR.

## Como usar

1. Leia a [metodologia](docs/metodologia.md) e o [modelo de ameaça](docs/modelo-de-ameaca.md).
2. **Verifique primeiro se os logs saem dos servidores** para um syslog central ([LS-RHEL-002](catalogo/rhel/LS-RHEL-002-syslog-central.md), [LS-OCP-003](catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md), [LS-JBOSS-004](catalogo/jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md)). Sem isso, os alertas dos demais controles não chegam a ninguém.
3. Faça a [avaliação básica de processos](docs/avaliacao-de-processos.md): 20 perguntas para saber se há quem responda a incidentes, quem defina as políticas e quem leia os alertas.
4. Confira a [mitigação imediata](docs/mitigacao-imediata.md): a lista das [CVEs críticas da Red Hat](docs/cves-criticas.md) dos últimos 60 dias, com nota 9,5 ou mais, que afetam as tecnologias do projeto. Ela não espera o restante da avaliação.
5. Escolha controles no [catálogo](catalogo/INDICE.md), começando pelos de prioridade 1: benefício alto, com impacto e esforço baixos.
6. Rode a etapa de **avaliação** de cada controle antes de mudar qualquer coisa.
7. Aplique em laboratório ou homologação, valide e só então leve para produção. Todo controle traz a reversão.
8. Use a [automação Ansible](automacao/README.md) para repetir avaliação e aplicação em escala.
9. Registre a situação de cada controle, de cada pergunta e de cada CVE da lista no [Mission Control](mission-control/README.md), que guarda o checklist e emite o relatório em PDF e Excel. Ele abre direto no navegador ou é instalado no OpenShift: veja [Instalação do Mission Control](#instalação-do-mission-control).

Quer ver o que as cargas consultam no DNS, encontrar domínios com padrão de tunelamento e medir o efeito de um controle de contenção? O [DNS Intelligence](dns-intelligence/README.md) é um componente opcional: um sensor passivo nos nós e uma seção própria no Mission Control. Está em rascunho: foi testado em um único cluster de laboratório.

Quer acompanhar se os controles estão dando resultado? A seção [Métricas de sucesso](mission-control/README.md#métricas-de-sucesso) do Mission Control recebe qualquer número que a equipe escolher, com um token por métrica, e mostra a evolução em gráficos, com a comparação entre períodos e entre o antes e o depois de uma mudança.

Está com um incidente em andamento? O [guia de crise](docs/guia-de-crise.md) é um checklist para organizar a sala de crise, do levantamento do incidente à volta dos serviços. As [recomendações gerais para incidentes](docs/recomendacoes-para-incidentes.md) reúnem as medidas de emergência, como restringir a entrada no perímetro a endereços do Brasil, com os cuidados e a forma de desfazer cada uma. Os dois estão na seção "Sala de crise" do Mission Control, onde cada item do guia pode ser marcado e registrado.

Precisa barrar agora o `/jmx-console` e outros caminhos de um JBoss no OpenShift, sem reiniciar a aplicação? O [proxy de emergência](proxy-de-emergencia/README.md) coloca um Apache httpd entre o Service e o JBoss com um comando, em um namespace ou em uma lista deles, e retira com outro. Está em rascunho: foi testado em contêineres e em um único cluster OpenShift de laboratório, com um JBoss AS 6 de teste.

## Instalação do Mission Control

O [Mission Control](mission-control/README.md) é o painel que guarda o checklist dos controles e das perguntas de processo e emite o relatório. Para instalar no OpenShift, com um banco MySQL:

```bash
oc new-project lateralshield
oc apply -f https://raw.githubusercontent.com/LucianoRed/lateralshield/main/mission-control/openshift/mission-control.yaml
oc get route mission-control
```

O manifesto não fixa o projeto: tudo é criado no projeto atual do `oc`. O `oc new-project` cria o projeto e já entra nele, e `lateralshield` é só o nome sugerido. Use um projeto só para o Mission Control: o manifesto nega por padrão a entrada em todos os pods do projeto.

O último comando mostra o endereço da página. Entre com o usuário `admin` e a senha `redhat`: a troca da senha é exigida no primeiro acesso.

A partir de uma cópia do repositório, troque o endereço por `mission-control/openshift/mission-control.yaml`. Para usar sem instalar nada, abra [mission-control/web/index.html](mission-control/web/index.html) no navegador; nesse modo as respostas ficam só naquele navegador.

### Atualização

Para levar uma instalação existente à versão mais recente, entre no projeto em que ela está, aplique o manifesto de novo e reinicie a aplicação:

```bash
oc project <projeto-da-instalação>
oc apply -f https://raw.githubusercontent.com/LucianoRed/lateralshield/main/mission-control/openshift/mission-control.yaml
oc rollout restart deploy/mission-control
oc rollout status deploy/mission-control
```

Os comandos agem no projeto atual do `oc`. Aplicado em outro projeto, o manifesto cria uma segunda instalação, vazia, em vez de atualizar a existente.

As respostas ficam no banco e não são afetadas: só a aplicação reinicia, e o MySQL, o volume e a senha do `admin` continuam como estavam. Depois, recarregue a página no navegador.

Pré-requisitos, execução em contêiner fora do OpenShift e como recuperar a senha estão no [README do Mission Control](mission-control/README.md). O manifesto foi testado em contêineres locais e em um cluster OpenShift 4.22 de laboratório, na atualização de uma instalação existente.

## Estrutura do repositório

| Caminho | Conteúdo |
|---|---|
| [docs/](docs/) | Metodologia, modelo de ameaça, roadmap, avaliação básica de processos, mitigação imediata e lista de CVEs críticas, guia de crise e recomendações gerais para incidentes |
| [catalogo/](catalogo/) | Controles, um arquivo por controle, organizados por tecnologia |
| [automacao/](automacao/) | Playbooks e roles Ansible de avaliação e aplicação |
| [mission-control/](mission-control/) | Painel de avaliação: checklist dos controles e dos processos, plano de ação e relatório |
| [dns-intelligence/](dns-intelligence/) | Componente **opcional**: sensor passivo de consultas DNS para OpenShift, Kubernetes e Linux, com a seção "DNS Intelligence" no Mission Control |
| [proxy-de-emergencia/](proxy-de-emergencia/) | Medida de emergência: imagem do Apache httpd e script que colocam um proxy entre o Service e o JBoss no OpenShift, para negar caminhos como o `/jmx-console`, com reversão por comando |
| [app-vulneravel-demo/](app-vulneravel-demo/) | Aplicação **deliberadamente vulnerável**, alvo de teste para demonstrar a contenção. Separada do catálogo, para laboratório isolado |
| [scripts/](scripts/) | Validação do catálogo e geração do índice, da lista de CVEs críticas, dos arquivos do Mission Control e da lista de sufixos do sensor DNS |
| [apresentacao/](apresentacao/) | Deck de apresentação do projeto |

## Estado atual

Projeto em fase inicial. Os controles publicados estão com status `rascunho`: foram escritos a partir de documentação e experiência de campo, mas **ainda não passaram pela validação em laboratório** exigida pela metodologia. Teste antes de aplicar em produção. O [roadmap](docs/roadmap.md) lista o que vem a seguir.

## Contribuindo

Veja [CONTRIBUTING.md](CONTRIBUTING.md). Relatos de campo, correções e novos controles são bem-vindos.

## Licença

[Apache License 2.0](LICENSE).
