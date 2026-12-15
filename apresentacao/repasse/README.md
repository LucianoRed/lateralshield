# Repasse para TAMs e Consultores

Deck da sessão de repasse sobre como executar o projeto de ponta a ponta, da primeira conversa com o cliente até a entrega do relatório. Usa o nome **RH Shield**, que é, por enquanto, o nome do projeto dentro da Red Hat (veja [AGENTS.md](../../AGENTS.md)). Fica em um único arquivo: [index.html](index.html).

O objetivo da sessão é que cada participante saia capaz de **marcar e conduzir uma avaliação sozinho**. Foi montado para uma sessão de 1h30, em 2 de dezembro de 2026.

Abra no navegador. Navegação: setas ← →, clique ou swipe. No slide 5, um clique em um passo salta para o slide dele, e o botão "‹ O percurso" no cabeçalho volta ao mapa.

## Estrutura e roteiro

Os tempos somam 90 minutos e são os do convite.

| Bloco | # | Slide | O que dizer |
|---|---|---|---|
| | 1 | Capa | Do que trata a sessão: avaliar, aplicar e verificar |
| | 2 | Hoje | Os seis blocos e o resultado esperado: conduzir uma avaliação |
| 1 · 10 min | 3 | O método | A premissa é assumir o comprometimento. 54 controles em quatro tecnologias, mais a categoria geral, e três pilares. Conter é o que costuma estar abandonado |
| | 4 | Critério 80/20 | Três notas por controle: benefício (quanto protege), impacto (o que a implantação pode quebrar ou mudar na rotina) e esforço (trabalho de implantar e manter). A prioridade sai do benefício e do pior entre impacto e esforço. "Impacto" é sempre o de implantar, nunca o ganho de segurança. 80/20 é critério de entrada, e não uma promessa de redução de risco |
| 2 · 15 min | 5 | O percurso | **O slide central.** Os seis passos. Só no passo 5 os sistemas do cliente são alterados. Voltar a este slide ao fim de cada passo |
| | 6 | 1 · A conversa | O [deck de proposta](../cliente/README.md) termina em três pedidos: data, ponto focal e acesso de leitura |
| | 7 | 2 · O preparo | O que combinar antes do dia. Frisar que a avaliação de RHEL usa `sudo` para ler a configuração: "somente leitura" não é "sem privilégio", e o cliente precisa saber disso antes |
| 3 · 20 min | 8 | 3 · A avaliação | A ordem: logs centralizados primeiro, depois os playbooks (10 controles), depois os outros 30 pela seção Avaliação de cada controle. Mostrar os dois comandos |
| | 9 | 3 · As 20 perguntas | É uma conversa com quem vive a rotina. "Sim" exige evidência. O resultado é uma lista de lacunas com dono e prazo, sem nota |
| 4 · 15 min | 10 | 4 · Mission Control | Registrar a situação de cada controle, ler a topologia e gerar o plano de ação e o relatório. Bom momento para abrir o painel ao vivo, em modo local |
| 5 · 15 min | 11 | 5 · A aplicação | Prioridade 1 primeiro, auditoria antes do bloqueio, reversão testada. O exemplo é o LS-JBOSS-002, a única role de aplicação pronta |
| | 12 | 6 · A verificação | A avaliação se repete, porque a configuração se degrada. E o relato de quem executou é o que leva um controle de `rascunho` a `validado` |
| 6 · 15 min | 13 | Sala de crise | Para o cliente que já está em incidente: o guia de crise e as medidas de emergência, usados fora do ambiente afetado |
| | 14 | Papéis | O que se pede do cliente e o que fica do nosso lado. A divisão entre TAM e Consultor está em aberto |
| | 15 | Estado atual | Dizer com clareza: os 54 controles estão em rascunho, a automação não rodou em host real e o manifesto do Mission Control não foi aplicado em cluster |
| | 16 | A mensagem | O que dizer ao cliente e o que não prometer |
| | 17 | Encerramento | Três pedidos aos participantes: rodar no laboratório, escolher um cliente e devolver o resultado |

## Pendências antes de apresentar

- **Divisão entre TAM e Consultor (slide 14)**: o slide marca "a definir". Defina quem conduz cada passo, ou trate a pergunta na sessão.
- **Canal para devolver o resultado (slides 12 e 17)**: os slides pedem o relato de quem executou, mas não dizem por onde ele chega. Combine o canal: issue no repositório, pull request ou outro.
- **Nome, marca e aviso (slide 16)**: a pendência é a mesma do [deck do cliente](../cliente/README.md#pendências-antes-de-apresentar). O slide marca "a definir".
- **Demonstração ao vivo**: o deck não traz demonstração. Os blocos 3 e 4 ficam melhores com o terminal e o Mission Control abertos; os comandos do slide 8 ainda não foram executados contra hosts reais.

## Manutenção

Os números vêm do catálogo e dos documentos. Atualize o deck quando eles mudarem:

| Slide | Número | Fonte |
|---|---|---|
| 3 | 54 controles; 13, 14, 6, 16 e 5 por tecnologia (a última é a categoria geral); 14, 30 e 10 por pilar | [catalogo/INDICE.md](../../catalogo/INDICE.md) |
| 4 | 20 de prioridade 1, 32 de prioridade 2, 1 de prioridade 3 (LS-GER-005), 1 opcional | [catalogo/INDICE.md](../../catalogo/INDICE.md), pela matriz de [docs/metodologia.md](../../docs/metodologia.md) |
| 6 | Os três pedidos | Encerramento do [deck do cliente](../cliente/index.html) |
| 7 | Uso de `sudo` e de `oc` nas avaliações | `become: true` em `automacao/playbooks/avaliar_rhel_jboss.yml` e o cabeçalho de `automacao/playbooks/avaliar_openshift.yml` |
| 8 | 11 controles com playbook de avaliação (8 e 3) e 40 sem; os dois comandos | [automacao/README.md](../../automacao/README.md) |
| 9 | 20 perguntas e a numeração dos cinco blocos | [docs/avaliacao-de-processos.md](../../docs/avaliacao-de-processos.md) |
| 10 | Formatos do relatório em cada forma de uso | [mission-control/README.md](../../mission-control/README.md) |
| 11 | Sequência do LS-JBOSS-002 e o fato de ser a única role de aplicação | [automacao/README.md](../../automacao/README.md) |
| 12 e 15 | 54 em rascunho, nenhum validado nem em produção | [catalogo/INDICE.md](../../catalogo/INDICE.md); significado dos status em [CONTRIBUTING.md](../../CONTRIBUTING.md) |
| 13 | 43 itens em 7 seções; 10 medidas de emergência | [docs/guia-de-crise.md](../../docs/guia-de-crise.md) e [docs/recomendacoes-para-incidentes.md](../../docs/recomendacoes-para-incidentes.md) |
| 15 | Estado da automação e do Mission Control | Seções "Estado" de [automacao/README.md](../../automacao/README.md) e de [mission-control/README.md](../../mission-control/README.md) |

- O slide 15 é o primeiro a envelhecer: quando um controle for validado, a automação rodar em laboratório ou o manifesto for aplicado em um cluster, atualize também as notas dos slides 8 e 11.
- A imagem do slide 10 é a mesma do slide 12 do deck do cliente: a topologia de ataque do Mission Control em modo local, na simulação "Com a prioridade 1 aplicada". O [README daquele deck](../cliente/README.md#manutenção) diz como refazê-la.
- O layout segue o template "Red Hat moderno". O arquivo partiu do deck do cliente, e por isso traz o CSS acrescentado lá (`.techs`, `.anat2`, `.codebox`, `.shot` e outros). A única adição deste deck é a regra `.agenda-grid.three`, no fim do `<style>`.

## Estado

Conferido no Chrome, em 1600×900, nos 17 slides. No celular (390×844) foram conferidos os slides 2, 8, 12 e 16: funcionam com rolagem, mas o diagrama do slide 12 foi desenhado para projetor e fica pequeno. A navegação pelo mapa do slide 5 não foi exercitada em um navegador aberto, só a presença do botão de volta nos seis slides de destino. Não foi conferido em projetor, em Firefox nem em Safari.

## Marca

O deck usa o logotipo da Red Hat, que é marca registrada. O LateralShield é uma iniciativa comunitária independente e não é um produto oficial nem suportado pela Red Hat. Este deck é de uso interno e não traz o aviso na capa: se for distribuído fora da Red Hat, acrescente o aviso e confirme o uso do logotipo.
