# Proposta de trabalho para o cliente

Deck para apresentar o LateralShield a um cliente com o nome **RH Shield**, que é, por enquanto, o nome do projeto dentro da Red Hat (veja [AGENTS.md](../../AGENTS.md)). Fica em um único arquivo: [index.html](index.html). O objetivo da conversa é sair com a **avaliação somente leitura marcada**. A mensagem tem quatro partes: o cenário (com agentes de IA, o ataque ficou mais rápido e ganhou escala), o problema (um servidor invadido alcança tudo ao redor), o critério 80/20 (só entra o que tem alto impacto e baixo esforço) e o pouco que se pede do time do cliente.

Abra no navegador. Navegação: setas ← →, clique ou swipe. No slide 4, → avança os três estágios antes de trocar de slide.

O deck não traz preço, comparação com produtos nem posicionamento comercial, e deve continuar assim.

## Estrutura e roteiro

| # | Slide | O que dizer |
|---|---|---|
| 1 | Capa | Apresentar o nome, RH Shield, e as três ideias: alto benefício, baixo esforço, sem custo |
| 2 | O desafio | Ilustração em tela cheia, sem números: de um lado a onda de CVEs, do outro os agentes de IA lançados por um operador, e no meio a equipe com o escudo. Ler o título e passar ao próximo slide, que traz os números |
| 3 | O cenário | Um operador, um agente de IA, muitos alvos ao mesmo tempo. À esquerda a velocidade, à direita a escala. O ícone de informação de cada bloco abre a descrição do número e a fonte, para quando alguém perguntar. Fechar pela pergunta do último bloco: e depois de entrar, o que ele alcança? |
| 4 | O problema | A resposta à pergunta, em três estágios. 1: o alvo principal está protegido e a tentativa direta na porta pública é bloqueada. 2: o invasor testa a porta pública dos alvos secundários; dois bloqueiam, um cede, e pela porta interna dele chega ao alvo principal por trás. 3: com contenção, as portas internas deixam de abrir para o vizinho, o alvo fica fora de alcance e a tentativa vira alerta |
| 5 | O escudo | O slide de impacto, logo depois do problema. Dizer a frase do título e deixar a animação falar: os ataques chegam e param no escudo. Hardening proativo, nas soluções Red Hat que o cliente já usa, com o melhor retorno por hora de trabalho. O bloco em destaque é a promessa de prazo: ação em horas e dias, não em semanas e meses, e proteção ampliada em 14 dias. Os quatro termos de baixo (proativo, rápido, melhor ROI, sem custo) são o resumo do resto da apresentação. O logotipo da Red Hat fica no centro do escudo |
| 6 | Objetivos | Prevenir, conter e detectar, em 54 controles espalhados pelas quatro tecnologias (RHEL, OpenShift, JBoss EAP e Ansible Automation Platform) e pela categoria geral, que vale para aplicações de qualquer tecnologia: o isolamento de namespaces, o filtro no Apache httpd e a revisão do pipeline para acelerar as correções. Conter é o que costuma estar abandonado: bom perímetro e rede interna plana |
| 7 | Critério 80/20 | **O slide central.** Cada controle recebe três notas: benefício (quanto protege), impacto (o que a implantação pode quebrar ou mudar na rotina) e esforço (trabalho de implantar e manter). As colunas usam o pior entre impacto e esforço, que a metodologia chama de custo de implantação; o slide não usa essa palavra para não confundir com o "sem custo" da capa. "Impacto" aqui é sempre o de implantar, nunca o ganho de segurança. 20 dos 54 controles são prioridade 1. O único de impacto alto é opcional e só entra com justificativa |
| 8 | Impacto e esforço baixos | Os quatro critérios práticos da metodologia. Dois são de esforço (recurso nativo, reversão em um comando) e dois de impacto (0 ou 1 reinício, observação antes do bloqueio) |
| 9 | Cada controle | Todo controle do catálogo diz qual é o problema, qual o benefício e o que é preciso para aplicar. Exemplo real: LS-RHEL-001, SSH só de origens administrativas. À direita, os comandos do firewalld e o arquivo do sshd, tirados da seção Implementação do controle: mostrar que é recurso nativo e que o primeiro passo é reversível com um reload. Fechar lembrando que cada um traz também avaliação, implementação, validação, reversão e o alerta que gera |
| 10 | Isolamento do host | É o LS-RHEL-008: contenção do sistema operacional inteiro, não só do SSH, em três fases. Cada fase é uma política curta e só começa quando a anterior não traz surpresa. 1, observar: nada é bloqueado, e o inesperado vira registro, que é o mapa de quem fala com quem. 2, proteger a entrada: só as portas dos serviços ativos, e só das origens legítimas; primeiro em auditoria, depois bloqueando. 3, restringir a saída: o servidor só fala com redes e hosts mapeados. Frisar que a fase 1 não tem risco de quebra e que o isolamento se desfaz sem tocar nas outras regras do servidor |
| 11 | Prazo | Um ciclo: horas para avaliar, porque é só leitura; dias para observar e aplicar os controles de prioridade 1; depois verificar e recomeçar, porque a configuração de segurança se degrada com o tempo |
| 12 | Seu esforço | O cliente dá acesso de leitura, uma conversa de 20 perguntas e uma decisão. O resto fica do nosso lado |
| 13 | O que você recebe | O Mission Control mostra cada caminho do invasor, aberto ou fechado, e gera o plano de ação e o relatório |
| 14 | DNS Intelligence | Componente **opcional**, apresentado como complemento do painel do slide anterior. Um sensor passivo observa as consultas DNS nos nós do OpenShift e em servidores Linux: não bloqueia, não altera o DNS nem a rede e não guarda pacotes. Serve para três coisas: encontrar domínios com padrão de tunelamento e a carga que os consulta, comparar o antes e o depois de um controle, e acompanhar um incidente com captura contínua. Na imagem, apontar a carga `relatorios/batch` e o domínio marcado "com sinais", e dizer que é tráfego de teste. Um sinal é um indício a investigar, nunca a comprovação, e a falta de sinais não comprova um ambiente limpo |
| 15 | As pessoas | Segundo slide de impacto. Depois de mostrar o que se protege na tecnologia, virar para as pessoas: o elo mais frágil é humano, e a IA tornou o golpe mais convincente (e-mail sem erro, deepfake) e mais barato de escalar. A proposta é oferecer workshops práticos, um por produto (RHEL, OpenShift, JBoss EAP e Ansible), também sem custo. Não citar números: o slide não traz estatística |
| 16 | Limites | Dizer antes que o cliente pergunte: não impede toda invasão, não é certificação, não é produto |
| 17 | Encerramento | Três pedidos: data da avaliação, ponto focal e acesso de leitura |

## Pendências antes de apresentar

- **Nome e aviso da capa**: o deck chama o trabalho de "RH Shield", põe o logotipo da Red Hat no escudo e diz que é sem custo, mas a capa mantém o aviso "Iniciativa comunitária independente · não é produto oficial Red Hat" e o slide 16 diz "Não é produto". Decida qual mensagem vale e alinhe os três pontos. Confirme também o uso do nome e da marca com quem responde por eles.

- **Ilustração do slide 2**: é uma imagem gerada por IA. O escudo traz uma versão redesenhada do logotipo da Red Hat, o que reforça a pendência acima sobre o uso da marca. Os IDs de CVE da onda não foram escolhidos: alguns não são de tecnologias Red Hat (CVE-2023-23397, do Outlook; CVE-2024-4577, do PHP no Windows), o CVE-2024-3094 (xz) não chegou ao RHEL e o CVE-2024-22965 provavelmente não existe (o Spring4Shell é o CVE-2022-22965). Se alguém perguntar, diga que a ilustração é decorativa; os CVEs que importam estão na [lista do pilar Mitigar](../../docs/cves-criticas.md). Para trocar, gere uma versão com escudo sem logotipo e sem IDs legíveis.
- **Cliente e data**: a capa mostra "Cliente e data a definir". Troque pelo que couber em uma reunião real, sem versionar nome de cliente: este repositório é público.
- **Prazo (slides 5 e 11)**: o slide 5 afirma "proteção ampliada em 14 dias". É um compromisso assumido diante do cliente, e não um número do catálogo: confirme que ele cabe no ambiente e no que foi combinado, e diga o que conta como "ampliada" (por exemplo, os controles de prioridade 1 aplicados). No slide 11, "horas" e "dias" são estimativa. O catálogo não traz tempos medidos, e os controles ainda estão em rascunho. Ajuste ao tamanho do ambiente ou mantenha a etiqueta de estimativa.
- **DNS Intelligence (slide 14)**: o componente está em rascunho. Foi testado em contêineres e em um único cluster OpenShift de laboratório, com dois nós; a imagem publicada pelo projeto serve para laboratório, e em produção o cliente constrói a dele. Leia o [Estado](../../dns-intelligence/README.md#estado) e as [limitações](../../dns-intelligence/docs/limitacoes.md) antes de apresentar, e tire o slide se a conversa não comportar um componente opcional.
- **Workshops (slide 15)**: o slide oferece um workshop por produto, sem custo, com um tema sugerido para cada um (RHEL: acesso, sudo e SSH; OpenShift: RBAC e Secrets; JBoss EAP: consoles e credenciais; Ansible: chaves de automação). Os temas são sugestão, tirada dos controles do catálogo, e o slide não diz formato, duração nem público. Defina antes de apresentar, ou esteja pronto para responder.
- **Divisão do trabalho (slide 12)**: a coluna "Nosso lado" pressupõe que a equipe que apresenta executa a avaliação e prepara os controles. Ajuste ao que for combinado.

## Fontes do slide 3

Os números do cenário vêm de relatórios públicos, citados como fonte e não como recomendação de produto. Foram conferidos em 27/11/2026 pela cobertura da imprensa especializada, e não pela leitura dos relatórios originais: **confira no original antes de apresentar**.

| Número | O que é | Fonte |
|---|---|---|
| 30 min, 27 s e 65% | Tempo médio de 2025 entre o acesso inicial e a movimentação lateral em ataques de crime digital, o caso mais rápido observado e a redução em relação a 2024 | CrowdStrike, Global Threat Report 2026, pela [ITPro](https://www.itpro.com/security/crowdstrike-says-ai-is-officially-supercharging-cyber-attacks-average-breakout-times-hit-just-29-minutes-in-2025-65-percent-faster-than-in-2024-and-some-attacks-take-just-seconds) |
| 81–90% e ≈ 30 | Parcela das operações executada pelo agente de IA e número de organizações visadas na campanha de espionagem detectada em setembro de 2025 | [Relatório da Anthropic](https://assets.anthropic.com/m/ec212e6566a0d47/original/Disrupting-the-first-reported-AI-orchestrated-cyber-espionage-campaign.pdf) de novembro de 2025, pelo [The Register](https://www.theregister.com/2025/11/13/chinese_spies_claude_attacks/) |
| 18 organizações | Operação de extorsão de dados conduzida por uma pessoa com um agente de código | [Relatório da Anthropic](https://www.anthropic.com/news/detecting-countering-misuse-aug-2025) de agosto de 2025 |

- A média varia conforme o fornecedor e o método: outro relatório de 2026, da ReliaQuest, fala em 34 minutos. Diga "cerca de meia hora" se alguém contestar o número exato.
- O relatório de novembro de 2025 foi questionado por pesquisadores por não trazer indicadores de comprometimento ([BleepingComputer](https://www.bleepingcomputer.com/news/security/anthropic-claims-of-claude-ai-automated-cyberattacks-met-with-doubt/amp/)). Apresente como "segundo o relatório".
- "O próprio agente" (bloco de baixo) não tem número: é a observação de que um agente de IA instalado no ambiente carrega credenciais e acesso à rede, como qualquer outro componente que pode ser invadido.
- Esses relatórios envelhecem depressa. Troque os números quando houver edição mais nova, e troque junto a descrição do bloco (o parágrafo `.tip` ao lado do número).

## Cuidados com a mensagem

- **80/20 é critério de entrada, não estatística.** Não prometa "80% do risco". O único número de resultado do trabalho é o do slide 13: na simulação do Mission Control, os 20 controles de prioridade 1 deixam 10 dos 30 caminhos do modelo de ameaça mitigados ou com alerta.
- **Esse número é do modelo, não do ambiente.** O slide marca "simulação" e a nota repete. No trabalho real, o painel mostra a situação registrada na avaliação.
- **DNS Intelligence não é detecção garantida.** O painel mostra amostras: as contagens são do que foi observado, e não o total do período. Não diga que o sensor "detecta invasões" nem que a ausência de sinais indica um ambiente limpo.
- **O slide 16 fica.** O catálogo está em validação de laboratório, e é isso que justifica observar, homologar e testar a reversão antes da produção.

## Manutenção

Os números vêm do catálogo e dos documentos. Atualize o deck quando eles mudarem:

| Slide | Número | Fonte |
|---|---|---|
| 3 | Números do cenário | Relatórios públicos: veja [Fontes do slide 3](#fontes-do-slide-3) |
| 5 | 14 dias | Prazo definido por quem apresenta. Não vem do catálogo nem de medição |
| 6 | 54 controles; 14, 30 e 10 por pilar; 13, 14, 6, 16 e 5 por tecnologia (a última é a categoria geral) | [catalogo/INDICE.md](../../catalogo/INDICE.md) |
| 7 | 20 de prioridade 1, 32 de prioridade 2, 1 de prioridade 3 (LS-GER-005), 1 opcional, de impacto alto (LS-GER-003) | benefício, impacto e esforço de cada controle em [catalogo/INDICE.md](../../catalogo/INDICE.md), pela matriz de [docs/metodologia.md](../../docs/metodologia.md) |
| 8 | Critérios de impacto e esforço baixos | [docs/metodologia.md](../../docs/metodologia.md) |
| 9 | Exemplo LS-RHEL-001: problema, benefício, pré-requisitos, comandos e arquivo de configuração (IPs da faixa de documentação 192.0.2.0/24) | [catalogo/rhel/LS-RHEL-001](../../catalogo/rhel/LS-RHEL-001-ssh-somente-de-origens-administrativas.md), seções Problema, Benefício, Pré-requisitos e Implementação |
| 10 | As três políticas (`observe`, `protect_in`, `restrict_out`), resumidas das políticas de exemplo do controle, com IPs das faixas de documentação, e os prefixos de registro `IR1-IN-NEW`, `IR1-OUT-NEW`, `IR2-IN-DENY` e `IR3-OUT-DENY`. **Não testado em laboratório** | [catalogo/rhel/LS-RHEL-008](../../catalogo/rhel/LS-RHEL-008-firewalld-somente-o-necessario.md) |
| 12 | 20 perguntas | [docs/avaliacao-de-processos.md](../../docs/avaliacao-de-processos.md) |
| 13 | 10 de 30 caminhos | [Mission Control](../../mission-control/README.md), topologia de ataque, botão "Com a prioridade 1 aplicada" |
| 14 | Os três usos do DNS Intelligence e a imagem do painel | [dns-intelligence/README.md](../../dns-intelligence/README.md) |

- A imagem do slide 13 é uma captura da topologia de ataque do Mission Control em modo local, na simulação "Com a prioridade 1 aplicada", recortada nas faixas de JBoss EAP e OpenShift e embutida no HTML. Para refazer: abra `mission-control/web/index.html#topologia`, escolha a simulação, capture a tela e troque o `src` da imagem.
- A imagem do slide 14 é uma captura da seção DNS Intelligence do Mission Control (visão geral, período de 1 hora), recortada nos gráficos por domínio e por carga e no ranking, e embutida no HTML. Os dados são **tráfego de teste**: consultas sintéticas entre endereços das faixas de documentação e domínios `exemplo.*`, agregadas pelo próprio sensor (`lateralshield-dns-sensor analisar`) e enviadas a um Mission Control local com SQLite. Uma das cargas de teste faz consultas TXT com nomes longos e aleatórios, para o painel mostrar um domínio com sinais. Para refazer, gere amostras com os auxiliares de `dns-intelligence/testes/` (`apoio.py` e a classe `Servidor` de `test_api.py`), abra `#dns`, capture a tela e troque o `src` da imagem. Nunca use captura de ambiente real.
- A ilustração do slide 2 está embutida no HTML como JPEG (1672×941, cerca de 430 KB). Para trocar, substitua o `src` da imagem `.arte-img`. O título fica na faixa escura de baixo; uma imagem nova precisa deixar essa faixa sem texto.
- O diagrama do slide 4 é próprio deste deck e mostra o caminho pelo vizinho: alvos secundários com porta pública e porta interna, escudo verde para o que foi bloqueado e círculo vermelho para o que foi invadido. Essas marcas usam cores próprias, fora da conversão de cores do template. O [deck do projeto](../index.html) tem uma versão mais simples, em dois estágios.
- O layout segue o template "Red Hat moderno": um slide, uma ideia; pouco texto. O CSS e o JavaScript são os do template; as adições, no fim do `<style>`, são as regras `.arte`, `.arte-img`, `.arte-veu` e `.arte-txt` (ilustração em tela cheia do slide 2), regras `.split.recebe` e `.shot` (imagens dos slides 13 e 14), `.techs` e `.tech` (tecnologias do slide 6), `.anat2`, `.anat-lados` e `.codebox` (exemplo do slide 9), `.fases` e `.fase` (isolamento do slide 10), `.ws` e as classes `.ws-*` (slides de impacto 5 e 15) e as do ícone de informação do slide 3 (`.info` e `.tip`). O ícone é um `<button>`, que a navegação do template já ignora: clicar nele não avança o slide.

## Estado

Conferido no Chrome, em 1600×900, slide a slide e nos três estágios do slide 4. No celular (390×844) foram conferidos os slides 3, 4, 5, 6, 7, 9, 10, 12 e 14; no 14, o terceiro bloco só aparece rolando a tela. O bloco de destaque do slide 5 foi conferido nos dois tamanhos. O diagrama do slide 4 foi desenhado para projetor: no celular ele aparece inteiro, mas os rótulos ficam pequenos. A descrição dos blocos do slide 3 foi conferida forçando a exibição por CSS, nas três posições do desktop e no celular; o gesto real de passar o mouse ou tocar não foi exercitado em um navegador aberto. O slide 2 foi conferido em 1600×900; no celular, a imagem é recortada no centro, no escudo. Não foi conferido em projetor, em Firefox nem em Safari.

## Marca

O deck usa o logotipo da Red Hat, que é marca registrada. O LateralShield é uma iniciativa comunitária independente e não é um produto oficial nem suportado pela Red Hat: o aviso está na capa. Confirme se o uso do logotipo é adequado ao contexto antes de apresentar ou distribuir o deck.
