---
id: LS-GER-004
titulo: Revisar o pipeline de entrega para que uma correção de segurança chegue à produção em horas
tecnologia: geral
pilar: prevenir
beneficio: alto
impacto: medio
esforco: medio
versoes: Qualquer pipeline de CI/CD que entregue aplicações em RHEL, JBoss EAP ou OpenShift (a revisão não depende da ferramenta)
status: rascunho
---

# LS-GER-004 — Revisar o pipeline de entrega para que uma correção de segurança chegue à produção em horas

## Problema

Quando a Red Hat publica a correção de uma falha, na imagem base, no JBoss EAP ou em um pacote do RHEL, ou quando sai a versão corrigida de uma biblioteca, o tempo até a correção chegar à produção raramente depende da correção. Depende do caminho de entrega da empresa:

- o pipeline só roda quando há mudança de código, e aplicações sem mudança passam meses sem ser reconstruídas;
- a imagem base e as bibliotecas estão fixadas em versões que ninguém atualiza;
- os testes são manuais, e cada entrega espera uma rodada de homologação;
- a correção de segurança segue o mesmo fluxo de aprovação de uma funcionalidade nova, com comitê e janela de mudança;
- não há como voltar atrás com rapidez, e por isso ninguém tem coragem de entregar depressa.

Enquanto a correção não chega, cada aplicação com a falha é um ponto de entrada descrito em público. E uma falha que existe em uma aplicação costuma existir em todas as que usam a mesma base ou a mesma biblioteca: o invasor que entra por uma encontra o mesmo caminho nas vizinhas.

O controle fica na categoria geral porque o pipeline é o mesmo para as aplicações de todas as tecnologias, e porque não depende da ferramenta de CI/CD que a empresa usa. Os controles [LS-OCP-014](../openshift/LS-OCP-014-imagens-reconstruidas-quando-a-base-e-corrigida.md), [LS-JBOSS-008](../jboss-eap/LS-JBOSS-008-atualizacao-automatizada-e-ensaiada.md) e [LS-RHEL-013](../rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md) cobrem a parte que cada plataforma faz sozinha. Este cobre o caminho da aplicação, que passa pelo pipeline.

## Benefício

O tempo entre a correção publicada e a aplicação corrigida em produção cai de semanas para horas, e passa a ser conhecido e medido. Para o invasor, a janela em que uma falha já corrigida continua explorável fica curta, e fecha ao mesmo tempo em todas as aplicações que compartilham a base ou a biblioteca.

Para a operação, a correção de segurança deixa de ser um mutirão: ela segue um caminho expresso, combinado com antecedência, que reconstrói, testa e promove a aplicação sem mudança de código e com reversão em um passo. É o mesmo caminho que vai ser usado na próxima falha crítica, e por isso já está ensaiado quando ela chegar.

```mermaid
flowchart LR
    subgraph antes["Antes: a correção espera o fluxo normal"]
        direction LR
        c1["Correção publicada"] -.->|"semanas"| m1["Mudança de código<br/>e comitê"]
        m1 -.->|"dias"| h1["Homologação manual"]
        h1 --> p1["Produção"]
    end

    subgraph depois["Depois: caminho expresso, sem mudança de código"]
        direction LR
        c2["Correção publicada"] -->|"gatilho ou disparo manual"| b2["Reconstrução<br/>com a base corrigida"]
        b2 -->|"testes automáticos"| h2["Homologação"]
        h2 -->|"mudança padrão<br/>pré-aprovada"| p2["Produção"]
        p2 -. "reversão em um passo" .-> h2
    end
```

O controle não corrige falhas no código da aplicação: essas exigem uma mudança de código, que passa a usar o mesmo caminho rápido.

## Pré-requisitos

- **Acesso de leitura às definições do pipeline** e ao histórico de execuções da ferramenta de CI/CD.
- **Acesso de leitura ao registro de imagens** usado pelas aplicações e, nas aplicações fora de contêiner, ao repositório de artefatos.
- **Uma pessoa da equipe de desenvolvimento e uma da gestão de mudanças** para a revisão. Parte das respostas não está no código: está no processo.
- A lista das aplicações críticas, para começar por elas.
- `skopeo`, disponível no repositório AppStream do RHEL 8 e 9, para conferir as datas das imagens.

## Avaliação

**1. Meça o tempo atual.** Para as três últimas correções de segurança relevantes (um boletim da Red Hat, uma imagem base atualizada, uma biblioteca com falha), anote a data de publicação da correção e a data em que ela chegou à produção em cada aplicação crítica. O maior intervalo é a janela real de exposição.

**2. Compare a imagem em produção com a base.** Nas aplicações em contêiner, a data de criação da imagem em produção mais antiga que a da imagem base atual indica que a última correção da base não foi incorporada:

```bash
skopeo inspect --format '{{.Created}}' docker://registry.access.redhat.com/ubi9/ubi:latest
skopeo inspect --format '{{.Created}}' docker://<registro>/<aplicacao>:<tag-em-producao>
```

No OpenShift, o `oc get pods -n <namespace> -o jsonpath='{..imageID}'` mostra o digest que está de fato rodando. Troque a primeira imagem pela base que a aplicação usa. Para o JBoss EAP e o RHEL fora de contêiner, use a avaliação do [LS-JBOSS-008](../jboss-eap/LS-JBOSS-008-atualizacao-automatizada-e-ensaiada.md) e do [LS-RHEL-013](../rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md).

**3. Revise o pipeline** com a equipe, item a item. Nenhum dos itens exige alterar nada:

| # | O que conferir | Exposto quando |
|---|---|---|
| 1 | O pipeline pode ser disparado sem mudança de código, para reconstruir a aplicação com a base e as bibliotecas atuais | Só roda com um commit novo |
| 2 | Existe reconstrução automática quando a imagem base muda, ou ao menos periódica | A aplicação só é reconstruída quando alguém lembra |
| 3 | A imagem base e as bibliotecas são referenciadas por versão controlada, e há uma rotina que propõe a atualização | Versões fixadas há meses, sem ninguém responsável por atualizar |
| 4 | Testes automáticos rodam a cada execução e impedem a promoção quando falham | A confiança para entregar depende de teste manual |
| 5 | A mesma imagem ou o mesmo artefato é promovido entre ambientes, sem reconstruir em cada um | Cada ambiente reconstrói, e o que vai à produção não é o que foi testado |
| 6 | Existe um caminho expresso para correção de segurança, combinado com a gestão de mudanças (por exemplo, uma mudança padrão pré-aprovada para reconstrução sem mudança de código) | A correção espera o comitê e a janela comuns |
| 7 | A versão anterior fica guardada e volta em um passo | Voltar atrás exige reconstruir ou intervenção manual |
| 8 | A verificação de vulnerabilidades do pipeline tem dono e distingue o que já tem correção | Relatório sem dono, ou que bloqueia tudo e por isso é ignorado |
| 9 | Existe uma meta de tempo por gravidade, e ela é medida | Ninguém sabe quanto tempo uma correção leva |

Os itens 1, 4, 6 e 7 são os que mais pesam: sem eles, não há como entregar em horas com segurança.

## Implementação

A revisão não depende da ferramenta de CI/CD, e este controle não traz sintaxe de nenhuma. Os passos dizem o que o pipeline precisa fazer; a equipe escolhe como, na ferramenta que já usa.

**1. Registre a linha de base.** O tempo medido no passo 1 da avaliação e a tabela do passo 3 preenchida, por aplicação crítica. É o que vai mostrar o ganho depois.

**2. Defina a meta com o cliente.** Um tempo máximo entre a correção publicada e a produção, por gravidade (por exemplo, para as falhas Critical e Important da Red Hat). A meta é do negócio, e não deste controle: o que importa é que ela exista e seja medida.

**3. Permita a reconstrução sem mudança de código** (itens 1 e 2). Um disparo manual que reconstrói com a base e as bibliotecas atuais e, quando a ferramenta permitir, um disparo automático quando a imagem base muda. Nas builds feitas no próprio OpenShift, o gatilho de imagem do [LS-OCP-014](../openshift/LS-OCP-014-imagens-reconstruidas-quando-a-base-e-corrigida.md) faz isso. Comece pela reconstrução periódica em homologação, sem promover: é o modo de observação deste controle, e mostra o que quebra antes de qualquer mudança em produção.

**4. Garanta os testes que dão confiança** (item 4). Um teste de fumaça depois da implantação em homologação, cobrindo as funções principais, é o mínimo. O pipeline não promove quando ele falha.

**5. Promova o mesmo artefato** (item 5). A imagem ou o pacote testado em homologação é o que vai à produção, referenciado pelo digest ou pela versão exata.

**6. Combine o caminho expresso com a gestão de mudanças** (item 6). Uma reconstrução sem mudança de código, que passou nos testes automáticos, pode ser registrada como mudança padrão, com aprovação prévia e responsável definido, fora da janela comum quando a gravidade pedir. Escreva quem aprova, em quanto tempo, e o que torna uma correção elegível.

**7. Deixe a reversão pronta** (item 7). A versão anterior continua no registro, e o comando de volta está escrito. No OpenShift, para um `Deployment`, é `oc rollout undo deployment/<nome> -n <namespace>`.

**8. Ensaie** (ver **Validação**) e repita a medição do passo 1. Comece pelas aplicações críticas e estenda às demais.

## Validação

Faça um ensaio em uma aplicação crítica, de preferência fora de um incidente:

- dispare o caminho expresso como se uma correção da imagem base tivesse saído, sem mudança de código;
- meça o tempo até a aplicação estar em produção com a imagem nova, e compare com a meta do passo 2 da implementação;
- confira que os testes automáticos rodaram e que a promoção levou o mesmo digest testado em homologação;
- execute a reversão e meça o tempo de volta.

O controle está ativo quando o ensaio fica dentro da meta, sem passo manual fora do que foi combinado, e quando a comparação do passo 2 da avaliação não mostra imagem em produção mais antiga que a base corrigida além do prazo da meta.

## Reversão

As mudanças no pipeline ficam versionadas junto com ele: reverter é voltar a definição anterior. Para suspender só a reconstrução automática, desligue o disparo automático e mantenha o manual. O caminho expresso é um acordo com a gestão de mudanças: ele pode ser suspenso por decisão de quem o aprovou, sem alterar nada no pipeline.

Nenhuma reversão mexe nas aplicações em produção.

## Impacto operacional

- **Mais execuções do pipeline.** A reconstrução periódica ou por gatilho consome capacidade da ferramenta de CI/CD, espaço no registro de imagens e tempo de homologação.
- **A base nova pode quebrar a aplicação.** Uma atualização da imagem base ou de uma biblioteca pode mudar comportamento. É por isso que a reconstrução começa em homologação e só é promovida depois dos testes.
- **Testes instáveis travam o caminho.** Um teste que falha ao acaso impede a promoção e ensina a equipe a ignorar o resultado. Ele precisa ser corrigido, e não contornado.
- **Mudança de processo.** O caminho expresso exige acordo com a gestão de mudanças e com os donos das aplicações. Sem esse acordo, a parte técnica fica pronta e a correção continua esperando a janela.
- **Reinício das aplicações.** Toda entrega reinicia a aplicação. Aplicações sem réplicas ou sem reinício em rodízio têm uma pequena indisponibilidade a cada correção.

## Detecção

O controle gera dois sinais:

- **Execução do caminho expresso**, registrada pela ferramenta de CI/CD, com o motivo (a correção que a disparou), o resultado dos testes e quem aprovou. Os registros de execução precisam chegar ao destino central, como os demais logs ([LS-RHEL-002](../rhel/LS-RHEL-002-syslog-central.md) para os servidores, [LS-OCP-006](../openshift/LS-OCP-006-auditoria-da-api-fora-do-cluster.md) para o cluster).
- **Imagem em produção mais antiga que a base corrigida além da meta**, pela comparação do passo 2 da avaliação, repetida periodicamente. É o alerta de que a correção não chegou: o pipeline falhou, a promoção travou ou a aplicação ficou fora do caminho expresso.

Uma falha do caminho expresso em uma correção de segurança deve acionar o responsável pela aplicação, e não apenas ficar registrada na ferramenta.

## Referências

- NIST SP 800-40 Rev. 4, *Guide to Enterprise Patch Management Planning: Preventive Maintenance for Technology* (2022).
- NIST SP 800-218, *Secure Software Development Framework (SSDF)*.
- Documentação do OpenShift Container Platform: *Builds* (Triggering and modifying builds) e *Deployments* (rollback).
- Página de manual `skopeo-inspect(1)`.
- [Avaliação básica de processos](../../docs/avaliacao-de-processos.md), pergunta 18.
