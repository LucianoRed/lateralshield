# Metodologia

O LateralShield parte de uma premissa: **assuma o comprometimento**. Algum componente do ambiente será invadido em algum momento. A pergunta útil deixa de ser "como impedir toda invasão?" e passa a ser "o que o invasor consegue alcançar a partir daqui, e em quanto tempo eu percebo?".

## Os quatro pilares

Todo controle do catálogo pertence a um dos três primeiros pilares. O quarto, Mitigar, não tem controles: o conteúdo dele é uma lista viva de falhas críticas.

| Pilar | Pergunta que responde | Exemplos |
|---|---|---|
| **Prevenir** | Como reduzo a chance do comprometimento inicial? | Fechar consoles de gerenciamento, remover componentes não usados, exigir autenticação |
| **Conter** | Se este componente for invadido, o que ele consegue alcançar? | Filtro de saída por processo, NetworkPolicy, restrição de SSH entre servidores, credenciais com escopo mínimo |
| **Detectar** | Em quanto tempo eu percebo? | Log de conexões bloqueadas, auditoria de execução de processos, acessos fora do padrão a portas internas |
| **Mitigar** | Qual falha crítica recém-publicada ainda está aberta neste ambiente? | Corrigir ou contornar as [CVEs críticas da Red Hat](cves-criticas.md) dos últimos 60 dias |

Conter é o pilar que dá nome ao projeto e o que costuma estar mais abandonado: ambientes com bom perímetro e rede interna plana.

Prevenir, conter e detectar tratam da configuração do ambiente, que muda devagar. Mitigar trata do que muda toda semana: as falhas com nota CVSS igual ou superior a 9,5 que a Red Hat publicou nos últimos 60 dias e que afetam as tecnologias do projeto. A [mitigação imediata](mitigacao-imediata.md) explica o critério, como tratar cada CVE e o que fazer quando não há correção. O resultado não entra na prioridade 80/20 nem no nível de proteção, que continuam medindo só os controles.

Um bom controle de contenção quase sempre gera detecção de graça. Uma regra que bloqueia a saída do JBoss para a rede interna também registra a tentativa — e um servidor de aplicação tentando abrir SSH para o vizinho é um sinal de altíssima qualidade.

## Filtro 80/20

Cada controle recebe **três notas**. Elas respondem a perguntas diferentes e não se misturam:

| Nota | Pergunta que responde | Valores | Qual é o bom |
|---|---|---|---|
| **Benefício** (`beneficio`) | Quanto o controle protege? | `alto`, `medio`, `baixo` | Quanto **maior**, melhor |
| **Impacto** (`impacto`) | O que a implantação pode quebrar ou mudar na rotina? | `baixo`, `medio`, `alto` | Quanto **menor**, melhor |
| **Esforço** (`esforco`) | Quanto trabalho dá para implantar e manter? | `baixo`, `medio`, `alto` | Quanto **menor**, melhor |

"Impacto", neste projeto, é sempre o impacto de implantar o controle no ambiente. O ganho de segurança se chama benefício. Um controle de "alto impacto" é um controle arriscado de implantar, e não um controle que protege muito.

### O que cada nota mede

**Benefício** — quanto o controle reduz a capacidade de movimentação lateral ou o tempo até a detecção. É o resumo da seção **Benefício** do controle.

| Benefício | Quando usar |
|---|---|
| Alto | Fecha um caminho de movimentação lateral, protege credenciais de alto privilégio ou gera o sinal sem o qual a invasão passa despercebida |
| Médio | Dificulta o invasor ou melhora a investigação, mas não fecha um caminho sozinho |
| Baixo | Ganho pequeno ou restrito a poucos cenários |

**Impacto** — o risco de indisponibilidade e a mudança que a implantação causa em aplicações, integrações, usuários e times. É o resumo da seção **Impacto operacional** do controle.

| Impacto | Quando usar |
|---|---|
| Baixo | Não interrompe aplicações nem muda a rotina. O que pode parar é conhecido antes, pela avaliação do controle, e a implantação exige no máximo um reinício |
| Médio | Pode parar integrações, rotinas ou acessos que ninguém mapeou, ou muda a forma de trabalhar de um time. Pede período de observação, homologação ou janela |
| Alto | Indisponibilidade provável mesmo com preparação, ou mudança na rotina de toda a organização |

**Esforço** — o trabalho e a complexidade de implantar e de manter o controle. O risco de quebrar algo não entra aqui: ele é o impacto.

| Esforço | Quando usar |
|---|---|
| Baixo | Usa recurso nativo já instalado, é configurado em poucos passos, por um time só, e a reversão é um comando |
| Médio | Exige migração gradual, ajuste em aplicações, imagens ou playbooks, coordenação com outros times ou um componente a mais para manter |
| Alto | É um projeto: muda arquitetura, exige reescrever aplicações ou implantar uma plataforma nova |

### Como as três notas viram prioridade

O impacto e o esforço são os dois custos de implantar um controle. A prioridade usa **o pior dos dois**, chamado aqui de **custo de implantação**: um controle simples de configurar que pode derrubar uma integração não é barato, e um controle sem risco que exige meses de trabalho também não.

| Impacto e esforço | Custo de implantação |
|---|---|
| Os dois são baixos | **Baixo** |
| Pelo menos um é médio, e nenhum é alto | **Médio** |
| Pelo menos um é alto | **Alto** |

Na prática, um controle de custo baixo usa recurso nativo já instalado e tem reversão em um comando (esforço), não exige reinício da aplicação ou exige apenas um, e pode ser aplicado em modo de observação antes de bloquear (impacto).

A prioridade sai do benefício e do custo de implantação:

| | Custo baixo | Custo médio | Custo alto |
|---|---|---|---|
| **Benefício alto** | Prioridade 1 | Prioridade 2 | Só com justificativa: [controle opcional](#controles-opcionais) |
| **Benefício médio** | Prioridade 2 | Prioridade 3 | Fora do catálogo |
| **Benefício baixo** | Prioridade 3 | Fora do catálogo | Fora do catálogo |

Três exemplos:

| Benefício | Impacto | Esforço | Custo de implantação | Resultado |
|---|---|---|---|---|
| Alto | Baixo | Baixo | Baixo | Prioridade 1 |
| Alto | Médio | Baixo | Médio, pelo impacto | Prioridade 2 |
| Médio | Baixo | Médio | Médio, pelo esforço | Prioridade 3 |

O custo de implantação não é uma nota do controle: ele é calculado a partir das outras duas. O [índice do catálogo](../catalogo/INDICE.md) mostra as três notas e a prioridade de cada controle, e o validador recusa a combinação que fica fora do catálogo.

Um controle com impacto médio continua valendo a pena quando o benefício é alto. O que a nota pede é cuidado na implantação: modo de observação antes do bloqueio, homologação e a reversão à mão.

### Controles opcionais

Um controle de benefício alto e custo de implantação alto só entra no catálogo com justificativa, e entra como **controle opcional**. Ele não faz parte da linha de base: é aplicado apenas quando a situação descrita na justificativa existe no ambiente, como um incidente em andamento.

- A justificativa fica no cabeçalho do controle, no campo `justificativa`, e diz quando o controle vale a pena. O validador recusa a combinação sem esse campo, e recusa o campo em qualquer outra combinação.
- A nota de benefício é a da situação que justifica o controle. Fora dela o benefício é menor, e o controle deve dizer isso na seção **Benefício**.
- Um controle opcional não tem prioridade: aparece como "opcional" no [índice do catálogo](../catalogo/INDICE.md) e não entra no nível de proteção do [Mission Control](../mission-control/README.md).
- Onde a situação não existe, o controle é registrado como "não se aplica".

O [LS-JBOSS-007](../catalogo/jboss-eap/LS-JBOSS-007-filtro-de-conteudo-com-modsecurity.md) é o exemplo: um filtro genérico de conteúdo no proxy, que barra uso legítimo com facilidade e só se justifica durante um incidente.

## Anatomia de um controle

Todo controle segue o [modelo](../catalogo/_MODELO.md) e responde, nesta ordem:

1. **Problema** — o que está exposto e como isso ajuda a movimentação lateral.
2. **Benefício** — o que muda para o invasor e para a operação depois da implementação. Justifica a nota de benefício.
3. **Pré-requisitos** — versões, acessos e informações necessárias.
4. **Avaliação** — como verificar, sem alterar nada, se o ambiente está exposto.
5. **Implementação** — passos reproduzíveis, preferindo modo de observação antes do bloqueio.
6. **Validação** — como confirmar que o controle funciona e que a aplicação continua funcionando.
7. **Reversão** — como desfazer rapidamente.
8. **Impacto operacional** — o que pode quebrar e o que muda na rotina. Justifica a nota de impacto.
9. **Detecção** — que sinal o controle gera e onde procurá-lo.
10. **Referências** — documentação oficial e fontes.

Um controle sem validação e reversão não entra no catálogo.

### O benefício precisa estar explícito

Todo controle declara, logo depois do problema, o benefício de implementá-lo. Quem decide aplicar um controle precisa entender em um minuto o que ganha, antes de ler qualquer comando. A seção deve:

- descrever o resultado, e não a configuração: o que o invasor deixa de conseguir e o que a operação passa a ter;
- ser concreta e proporcional — sem promessas como "elimina o risco";
- incluir um diagrama de antes e depois quando o controle muda quem pode falar com quem. O [LS-RHEL-001](../catalogo/rhel/LS-RHEL-001-ssh-somente-de-origens-administrativas.md) é a referência.

## A primeira verificação: os logs saem do servidor?

Antes de qualquer outro controle, verifique se o ambiente encaminha logs para um destino central. É a ação mais importante da avaliação inicial, por dois motivos:

- log que fica só no host invadido pode ser apagado pelo invasor;
- os controles de contenção deste catálogo geram alertas nos logs. Sem um destino central, ninguém os vê.

O encaminhamento por syslog é simples de implantar e tem controle próprio em cada camada:

| Camada | Controle |
|---|---|
| Sistema operacional | [LS-RHEL-002](../catalogo/rhel/LS-RHEL-002-syslog-central.md) |
| Ingress do OpenShift | [LS-OCP-003](../catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md) |
| API do OpenShift (auditoria) | [LS-OCP-006](../catalogo/openshift/LS-OCP-006-auditoria-da-api-fora-do-cluster.md) |
| JBoss EAP | [LS-JBOSS-004](../catalogo/jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md) |
| Ansible Automation Platform | [LS-AAP-007](../catalogo/aap/LS-AAP-007-logs-e-activity-stream-em-agregador.md) |

## Processos: quem sustenta os controles?

Configuração não se mantém sozinha. Um controle precisa de alguém que o aplique, de alguém que leia o alerta que ele gera e de alguém que decida o que fazer quando o alerta é real. A [avaliação básica de processos](avaliacao-de-processos.md) verifica isso em 20 perguntas, organizadas em cinco blocos: resposta a incidentes, segurança e políticas, operação, monitoramento e detecção, e desenvolvimento.

Ela não é um controle e não mede maturidade. O resultado é uma lista curta de lacunas com responsável e prazo, tratadas pelo mesmo critério 80/20: o menor passo que muda a resposta.

## Ciclo de adoção

1. **Avaliar** — rodar as avaliações do catálogo e registrar a exposição atual, começando pela existência de syslog central. Fazer também a [avaliação básica de processos](avaliacao-de-processos.md) e conferir a lista da [mitigação imediata](mitigacao-imediata.md), que não espera o restante do ciclo.
2. **Priorizar** — ordenar por prioridade 80/20 e pelo que o [modelo de ameaça](modelo-de-ameaca.md) indica como caminho mais provável.
3. **Observar** — aplicar em modo de auditoria quando o controle permitir, e coletar o comportamento legítimo.
4. **Aplicar** — bloquear, em homologação e depois em produção, com a reversão testada.
5. **Verificar** — repetir a avaliação periodicamente; configuração de segurança se degrada com o tempo. A lista da mitigação imediata é revista a cada atualização, e não a cada ciclo.

## Relação com outros referenciais

O LateralShield não substitui CIS Benchmarks, guias STIG, o Compliance Operator ou o OpenSCAP. Esses referenciais são amplos e voltados a conformidade. O LateralShield é estreito e voltado a um resultado: dificultar a movimentação lateral com poucas medidas de alto retorno. Quando um controle coincide com um item desses referenciais, o controle cita a referência.
