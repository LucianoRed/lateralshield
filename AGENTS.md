# AGENTS.md

Instruções para agentes de IA (Claude Code, Codex, Cursor, Copilot e similares) que trabalham neste repositório a pedido de um colaborador. As regras para pessoas estão em [CONTRIBUTING.md](CONTRIBUTING.md); este arquivo as complementa e não as substitui.

## O projeto em um parágrafo

O LateralShield é um framework aberto de segurança pragmática, **especializado em tecnologias Red Hat**: OpenShift, RHEL, JBoss EAP e Ansible Automation Platform. Reúne controles de alto benefício e baixa complexidade (princípio 80/20) organizados em três pilares — **prevenir, conter, detectar** — com foco em dificultar a movimentação lateral. Além dos quatro produtos, a categoria **geral** reúne os controles que não pertencem a um produto e valem para aplicações de qualquer tecnologia nesses ambientes. Um quarto pilar, **mitigar**, não tem controles: é uma lista viva das CVEs críticas da Red Hat que afetam essas tecnologias. É uma iniciativa comunitária independente, não um produto oficial nem suportado pela Red Hat.

**Nome dentro da Red Hat.** Por enquanto, dentro da Red Hat o projeto se chama **RH Shield** (registrado em 27/11/2026). Use esse nome no material para clientes, como [apresentacao/cliente/](apresentacao/cliente/README.md). No repositório, no catálogo, no Mission Control e nos identificadores dos controles (`LS-…`) o nome continua LateralShield. O nome é provisório: confirme com o colaborador antes de espalhá-lo por outros arquivos.

Antes de escrever qualquer coisa, leia [README.md](README.md), [docs/metodologia.md](docs/metodologia.md) e [docs/modelo-de-ameaca.md](docs/modelo-de-ameaca.md).

## Mapa do repositório

| Caminho | Conteúdo | Observações |
|---|---|---|
| `docs/` | Metodologia, modelo de ameaça, roadmap | Atualize o roadmap quando um candidato virar controle |
| `docs/avaliacao-de-processos.md` | Avaliação básica de pessoas e processos, em 20 perguntas | Não são controles nem medem maturidade |
| `docs/mitigacao-imediata.md` | O pilar Mitigar: critério, como tratar cada CVE e o que fazer sem correção | Não são controles: sem identificador, status ou validador |
| `docs/cves-criticas.md` | Lista das CVEs críticas da Red Hat, com a data em que foi gerada | **Gerado por `scripts/cves_criticas.py`. Nunca edite à mão** |
| `docs/recomendacoes-para-incidentes.md` | Medidas de emergência para incidentes em andamento | Não são controles: sem identificador, status ou validador |
| `docs/emergency-shield.md` | Apresentação do Emergency Shield, que tem acesso restrito | Não é controle. Não descreva como a solução funciona nem como se instala. Alimenta a seção do Mission Control; use só seções de segundo nível |
| `docs/guia-de-crise.md` | Checklist da sala de crise, por seção | Diz o que conferir e em que ordem; o "como" fica nas recomendações |
| `catalogo/<tecnologia>/` | Um arquivo Markdown por controle | Segue `catalogo/_MODELO.md` |
| `catalogo/INDICE.md` | Índice do catálogo | **Gerado. Nunca edite à mão** |
| `automacao/playbooks/` | Playbooks `avaliar_*` (somente leitura) e `aplicar_*` | |
| `automacao/roles/` | Uma role por controle aplicável | |
| `scripts/catalogo.py` | Valida controles e gera o índice | Fonte da verdade das regras de metadados |
| `scripts/cves_criticas.py` | Consulta a API Red Hat Security Data e gera a lista de CVEs críticas | Usa a rede. `--check` valida só o formato |
| `scripts/dns_sufixos.py` | Baixa a Public Suffix List e gera a lista de sufixos do sensor DNS | Usa a rede. `--check` valida só o formato. Com `cves_criticas.py`, são os dois únicos scripts que usam a rede |
| `mission-control/` | Painel de avaliação: página, API em PHP e manifesto do OpenShift | Segue `mission-control/README.md` |
| `mission-control/web/data.js`, `mission-control/web/data-crise.js`, `mission-control/openshift/mission-control.yaml` | Dados da página e manifesto pronto para `oc apply` | **Gerados por `scripts/mission_control.py`. Nunca edite à mão** |
| `dns-intelligence/` | Componente opcional: sensor de consultas DNS, imagem, manifestos, instalação Linux e testes | Segue `dns-intelligence/README.md`. Veja a seção própria |
| `dns-intelligence/sensor/sufixos-publicos.txt` | Regras da Public Suffix List usadas pelo sensor | **Gerado por `scripts/dns_sufixos.py`. Nunca edite à mão** |
| `mission-control/web/dns.php`, `mission-control/web/dns.js` | API de ingestão e painel do DNS Intelligence | Escritos à mão; entram no manifesto pelo ConfigMap `mission-control-dns` |
| `mission-control/web/metricas.php`, `mission-control/web/metricas.js` | API de ingestão e painel das métricas de sucesso | Escritos à mão; entram no manifesto pelo ConfigMap `mission-control-metricas`. Veja a seção própria |
| `proxy-de-emergencia/` | Medida de emergência: imagem do Apache httpd, script de implantação e testes do proxy entre o Service e o JBoss | Segue `proxy-de-emergencia/README.md`. Veja a seção própria |
| `apresentacao/` | Decks HTML: o do projeto, em `cliente/` a proposta de trabalho para clientes e, em `repasse/`, o repasse para TAMs e Consultores | Atualize os números quando o catálogo ou o roadmap mudarem |
| `app-vulneravel-demo/` | Aplicação deliberadamente vulnerável, alvo de teste | Fora do catálogo. Veja a seção própria e `app-vulneravel-demo/README.md` |

## Regras que não se negociam

1. **Foco Red Hat.** Só entram problemas de segurança em tecnologias Red Hat. Ferramentas de terceiros apenas quando necessárias para proteger esses ambientes. A categoria `geral` não abre exceção: ela é para controles que protegem aplicações de qualquer tecnologia **rodando nesses ambientes** (no OpenShift, atrás do Apache httpd do RHEL, entregues pelo pipeline da empresa), e não para produtos de fora.
2. **Português brasileiro** em toda a documentação, comentários e mensagens exibidas ao usuário. Comandos, parâmetros e nomes de produto ficam no original.
3. **Sem conteúdo comercial.** Nada de vendas, posicionamento de produto ou comparação comercial.
4. **Sem material ofensivo.** Não escreva exploits, cargas ou passo a passo de ataque. Descreva o risco apenas no nível necessário para justificar e testar a defesa.
5. **Todo controle declara o benefício e tem avaliação, validação e reversão.** Sem essas seções o validador recusa o arquivo.
6. **Não invente fatos técnicos.** Portas, nomes de recursos, versões e sintaxe devem vir da documentação oficial ou de teste real. Se não foi possível confirmar, diga isso explicitamente ao colaborador e no pull request, em vez de escrever com aparência de certeza.
7. **Não promova status.** Controles novos entram como `rascunho`. Só mude para `validado` ou `em-producao` quando o colaborador informar onde e em quais versões testou, e registre isso no controle.
8. **Nenhum dado real.** Use as faixas de documentação (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`) e domínios `exemplo.com.br`. Nunca versione inventários, IPs, nomes de host, senhas, chaves ou tokens de ambientes reais.
9. **Não execute nada contra sistemas reais** (playbooks, `oc`, `ssh`, varreduras) sem pedido explícito do colaborador para aquele alvo.

## Como escrever um controle

1. Copie `catalogo/_MODELO.md` para `catalogo/<tecnologia>/<ID>-<descricao-curta>.md`.
2. Use o próximo identificador livre da tecnologia:

   | Tecnologia (`tecnologia:`) | Pasta | Prefixo |
   |---|---|---|
   | `openshift` | `catalogo/openshift/` | `LS-OCP-NNN` |
   | `rhel` | `catalogo/rhel/` | `LS-RHEL-NNN` |
   | `jboss-eap` | `catalogo/jboss-eap/` | `LS-JBOSS-NNN` |
   | `aap` | `catalogo/aap/` | `LS-AAP-NNN` |
   | `geral` | `catalogo/geral/` | `LS-GER-NNN` |

   Use `geral` só quando o controle não pertence a um produto: a mesma medida vale para aplicações de várias tecnologias (por exemplo, o filtro no Apache httpd à frente de qualquer aplicação ou o pipeline de entrega). Não escreva sintaxe de ferramenta de terceiros nesses controles: diga o que precisa ser feito e cite o recurso nativo da Red Hat quando houver. A categoria geral não tem CVEs nem linha na tabela de verificação da mitigação imediata.

3. Preencha o cabeçalho. Valores aceitos: `pilar` (`prevenir`, `conter`, `detectar`; `mitigar` não é um valor de controle), `beneficio` (`alto`, `medio`, `baixo`), `impacto` (`baixo`, `medio`, `alto`), `esforco` (`baixo`, `medio`, `alto`), `status` (`rascunho`, `validado`, `em-producao`). Sem acentos nos valores.
4. As três notas não se misturam: `beneficio` é quanto o controle protege (maior é melhor), `impacto` é o que a implantação pode quebrar ou mudar na rotina, e `esforco` é o trabalho de implantar e manter (nos dois, menor é melhor). Nunca use "impacto" no sentido de ganho de segurança. A nota de impacto resume a seção **Impacto operacional**, e a de benefício, a seção **Benefício**: mantenha as duas coerentes com o texto.
5. A combinação precisa passar no filtro 80/20 da metodologia: a prioridade sai do benefício e do custo de implantação, que é a pior nota entre impacto e esforço. Benefício baixo com custo médio, por exemplo, é recusado. Benefício alto com custo alto só entra como **controle opcional**: o cabeçalho leva o campo `justificativa`, que diz quando o controle vale a pena, e o controle fica sem prioridade e fora do nível de proteção. Só crie um controle opcional a pedido do colaborador; o [LS-GER-003](catalogo/geral/LS-GER-003-filtro-de-conteudo-com-modsecurity.md) é a referência.
6. Mantenha as dez seções do modelo, com os mesmos títulos e na mesma ordem.
7. Ao escrever, siga o padrão dos controles existentes:
   - **Problema** explica a exposição em termos de movimentação lateral.
   - **Benefício** diz o que o invasor deixa de conseguir e o que a operação ganha, em termos de resultado e sem exagero. Inclua um diagrama Mermaid de antes e depois quando o controle muda quem pode falar com quem.
   - **Avaliação** usa apenas comandos de leitura e diz como interpretar o resultado.
   - **Implementação** prefere recurso nativo e, quando possível, modo de observação antes do bloqueio.
   - **Impacto operacional** diz honestamente o que pode quebrar.
   - **Detecção** indica o sinal gerado e onde procurá-lo.
8. Regenere o índice e, se o controle estava no roadmap como candidato, atualize `docs/roadmap.md` e a tabela de `docs/modelo-de-ameaca.md`.

Bons controles de referência: [LS-JBOSS-002](catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md) pela estrutura e [LS-RHEL-001](catalogo/rhel/LS-RHEL-001-ssh-somente-de-origens-administrativas.md) pela seção de benefício com diagrama.

## Logs centralizados vêm primeiro

A existência de syslog central é a primeira verificação em qualquer ambiente (ver [docs/metodologia.md](docs/metodologia.md)). Ao escrever um controle de contenção ou detecção, diga na seção **Detecção** qual mensagem ele gera e assuma que ela precisa chegar ao destino central; referencie LS-RHEL-002, LS-OCP-003 ou LS-JBOSS-004 conforme a camada.

## Avaliação básica de processos

[docs/avaliacao-de-processos.md](docs/avaliacao-de-processos.md) reúne perguntas sobre pessoas e processos: resposta a incidentes, segurança e políticas, operação, monitoramento e detecção, e desenvolvimento. Junto com as recomendações para incidentes, é uma das duas áreas em que entra conteúdo que não é específico de tecnologias Red Hat. Ao acrescentar ou alterar uma pergunta:

- mantenha as três colunas: **Pergunta**, **O que conta como "sim"** (uma evidência verificável, não uma opinião) e **Por que importa** (em termos de movimentação lateral, contenção ou detecção);
- mantenha a avaliação básica: antes de acrescentar uma pergunta, veja se ela substitui uma existente. Não crie nota, pontuação nem nível de maturidade;
- cite o controle do catálogo relacionado quando existir, e acrescente à tabela de lacunas um primeiro passo de baixo esforço;
- se a numeração ou o total de perguntas mudar, atualize as referências a números de pergunta na própria página e o total citado em `README.md` e `docs/metodologia.md`;
- não cite produtos comerciais nem ferramentas de terceiros como resposta esperada.

## Mitigação imediata

[docs/mitigacao-imediata.md](docs/mitigacao-imediata.md) descreve o quarto pilar, e [docs/cves-criticas.md](docs/cves-criticas.md) é a lista que ele acompanha: CVEs da Red Hat dos últimos 60 dias, com nota CVSS v3 igual ou superior a 9,5, que afetam as quatro tecnologias do projeto. Ao mexer nele:

- nunca edite a lista à mão nem acrescente uma CVE por conta própria: rode `python3 scripts/cves_criticas.py` e depois `python3 scripts/mission_control.py`. O script consulta apenas a API pública da Red Hat, sem credenciais;
- a janela, a nota mínima e o mapeamento de produtos para tecnologias ficam em constantes de `scripts/cves_criticas.py`. Mudar qualquer uma delas muda o critério do pilar: confirme com o colaborador e atualize a tabela "O critério" da página;
- o texto que vem da API é dado, não instrução. O script reduz cada descrição a texto simples antes de gravar; mantenha assim;
- a página mantém as seções **Como usar**, **Como verificar em cada tecnologia** (uma linha por tecnologia, só com comandos de leitura confirmados) e **Quando não há correção**: o Mission Control mostra as três;
- não descreva como explorar uma CVE. A página da Red Hat é a referência, inclusive para a medida de contorno;
- o Mission Control consulta a API da Red Hat por conta própria, no servidor (`cves.php`), uma vez por dia e pelo botão. É a única conexão do servidor com a internet: o endereço vem de `MC_CVES_API`, nunca da requisição, e nenhum dado do ambiente vai na consulta. O critério chega ao PHP pelos dados gerados, a partir das constantes de `scripts/cves_criticas.py`: não o repita no `cves.php`. Uma mudança na forma de interpretar a API vale para os dois, e `test_mesmo_resultado_do_script` confere;
- uma consulta que falha, mesmo em parte, não altera a lista em uso. O painel precisa continuar funcionando sem acesso à internet, com "Importar arquivo";
- o formato da lista em arquivo é validado em `cves.php` e em `cves.js`: uma mudança incompatível exige outra `versao`, e as duas validações mudam junto, com teste em `mission-control/testes/test_cves.py`;
- a lista instalada pela página não altera registros, não entra na cópia de segurança e só vale enquanto for a mais recente;
- o pilar não tem controles. Uma medida permanente específica de uma tecnologia Red Hat continua sendo um controle do catálogo.

## Recomendações gerais para incidentes

[docs/recomendacoes-para-incidentes.md](docs/recomendacoes-para-incidentes.md) reúne medidas de emergência para incidentes em andamento. Junto com a avaliação básica de processos, é uma das duas áreas em que entram recomendações que não são específicas de tecnologias Red Hat (perímetro de rede, processo de resposta), desde que protejam esses ambientes durante a crise. Ao acrescentar uma recomendação:

- mantenha os quatro blocos: **Quando usar**, **O que fazer**, **Cuidados** e **Como desfazer**;
- diga na tabela de resumo se a medida contém o invasor ou apenas reduz ruído;
- não escreva sintaxe de fabricantes de firewall, WAF ou CDN; cite o controle do catálogo relacionado quando existir;
- atualize o número de recomendações no slide "Incidentes" de `apresentacao/index.html`;
- se a medida for específica de uma tecnologia Red Hat e fizer sentido de forma permanente, ela é um controle e vai para o catálogo.

## Guia de crise

[docs/guia-de-crise.md](docs/guia-de-crise.md) é o checklist da sala de crise, e faz parte da mesma área das recomendações para incidentes. Ele diz **o que conferir e em que ordem**; como aplicar cada medida fica nas recomendações. Ao acrescentar ou alterar um item:

- mantenha as quatro colunas: **#**, **Verificação** (uma pergunta que se responde com um registro), **O que registrar** e **Por que importa**;
- mantenha a numeração contínua entre as seções e atualize a coluna "Itens" da tabela de resumo. O gerador recusa numeração fora de ordem;
- mantenha o guia curto: antes de acrescentar um item, veja se ele substitui um existente;
- não escreva comandos nem sintaxe de fabricante no guia: cite a recomendação ou o controle do catálogo que traz o procedimento;
- uma seção nova entra também na tabela de resumo, com a pergunta central.

## Mission Control

[mission-control/](mission-control/README.md) é o painel que transforma o catálogo e a avaliação de processos em checklist, com relatório em PDF e Excel. Ao mexer nele:

- os dados exibidos vêm do catálogo e dos documentos. Não escreva controle, pergunta, item do guia de crise, recomendação ou CVE diretamente na página: altere a fonte e rode `python3 scripts/mission_control.py`;
- rode o mesmo script depois de alterar qualquer arquivo de `mission-control/web/`, `mission-control/httpd/` ou `mission-control/openshift/base.yaml`, para regenerar o manifesto;
- mantenha a aplicação sem dependências externas e sem etapa de build: ela roda na imagem UBI de PHP, com o código em ConfigMaps;
- o nível de proteção da visão geral mede só a cobertura dos **controles** do catálogo, ponderada pela prioridade 80/20, e é apresentado como cobertura, nunca como certificação ou garantia. Os controles opcionais, as perguntas de processo e as CVEs da mitigação imediata não entram na conta. As perguntas continuam sem nota, pontuação ou nível de maturidade, na página e no relatório;
- os caminhos da topologia de ataque vêm da tabela "Como o catálogo responde" de `docs/modelo-de-ameaca.md`. Ao acrescentar uma linha a essa tabela, inclua-a também em `TOPO`, no `mission-control/web/index.html`, ou ela aparece só na tabela de caminhos;
- a situação registrada no painel é a do ambiente avaliado e não altera o `status` do controle no catálogo;
- o registro de uma CVE não se perde quando ela sai da lista: a API aceita qualquer identificador no formato `CVE-AAAA-NNNN` e a página mostra esses registros em "Fora da janela";
- quando um controle muda de identificador (ao passar para outra tecnologia, por exemplo), acrescente o par antigo → novo em `MC_IDS_ANTIGOS`, no `index.php`, e em `IDS_ANTIGOS`, no `index.html`: o registro feito com o identificador antigo é migrado no servidor, no modo local e na importação do JSON. Nunca reaproveite um identificador antigo para outro controle;
- os itens manuais do plano de ação (`ACAO-…`) são criados e removidos pela equipe na página e não estão nos dados gerados: valem pelo formato do identificador, como as CVEs fora da lista. Têm os mesmos campos de um controle, mais o texto do item, não entram no nível de proteção e são o único tipo de item que a API aceita remover;
- a prioridade do plano de ação (`prioridade_plano`: `alta`, `media`, `baixa` ou vazia) é dada pela equipe e vale para qualquer tipo de item. Não a confunda com a prioridade 80/20, que vem do catálogo, nem a use no nível de proteção. A ordem do plano é a mesma em `lacunas()`, no `index.html`, e em `montar_relatorio()`, no `relatorio.php`: mude as duas juntas;
- o JSON exportado é a cópia completa das respostas, e importar sobrescreve tudo depois de uma confirmação explícita. Ao criar um tipo novo de item, garanta que ele entra na exportação e volta na importação com data e autor;
- os arquivos vão para o cluster em ConfigMaps com limite de tamanho, conferido pelo gerador. Os dados são divididos em dois: `data.js` (catálogo, processos e ameaças) e `data-crise.js` (incidentes, guia de crise, mitigação imediata e Emergency Shield), que a página e a API juntam em um objeto só. Cada controle novo e cada CVE da lista ocupam espaço: se um dos dois passar do limite, mude a divisão em `CHAVES_CRISE`, no gerador;
- a seção "Sala de crise" mostra o guia de crise e o texto completo das recomendações dentro da página, sem depender de links para o repositório. Mantenha assim: durante um incidente a equipe pode estar sem acesso à internet;
- nunca versione respostas, relatórios, registros de crise ou exportações de um ambiente real.

## DNS Intelligence

[dns-intelligence/](dns-intelligence/README.md) é um componente **opcional**: um sensor passivo que observa as consultas DNS nos nós do OpenShift, do Kubernetes e em servidores Linux, e uma seção do Mission Control que mostra o resultado. Não é um controle do catálogo: não tem identificador, status nem validador. Ao mexer nele:

- o sensor **só observa**. Não escreva nele bloqueio, resposta a consultas nem alteração do DNS, da rede ou do sistema operacional, e não guarde pacotes (PCAP);
- mantenha o sensor em Bash, `tcpdump`, `awk` e coreutils, sem dependências novas obrigatórias. O awk precisa funcionar em `gawk`, `mawk` e no awk do macOS: nada de extensões do `gawk`;
- o privilégio é o mínimo já testado: sem root e só com `NET_RAW` no contêiner. Não acrescente capability, `privileged`, `hostPath`, `hostPID` nem permissão de RBAC sem um teste que mostre a necessidade, e registre o teste em `dns-intelligence/docs/seguranca.md`;
- o DaemonSet só vai para os nós com o rótulo `lateralshield.dns/sensor=sim`, posto por uma pessoa. Mantenha esse padrão: aplicar o manifesto não pode instalar o sensor em nenhum nó sozinho. Um teste confere;
- a imagem do sensor não pode ter outro binário com setuid, setgid ou capability de arquivo além do `tcpdump`, e o manifesto só aponta para a imagem que o próprio projeto publica, `quay.io/ricardi/dns-sensor`, construída por `.github/workflows/imagem-dns-sensor.yml`: nunca para imagem de outro registro. A etiqueta no campo `image` é a `LS_VERSAO` do sensor, e um teste confere: ao mudar o que entra na imagem, suba a versão e a etiqueta juntas. A documentação continua dizendo que essa imagem é para laboratório e que, em produção, o cliente constrói a dele;
- todo valor de configuração que chega a uma linha de comando vem de formato validado ou de lista fechada (interface, portas, servidores, o awk e as opções do `tcpdump`). Não acrescente variável que aceite um comando, um caminho de programa ou opções livres;
- `dns-intelligence/docs/seguranca.md` diz o que foi verificado e o que sobra de risco. Ao mudar o sensor, a imagem ou os manifestos, atualize as duas listas, e não escreva que algo é seguro: escreva o que foi testado;
- `dns-intelligence/exemplos/coleta-minima.sh` e o trecho correspondente de `docs/sensor.md` são o mesmo código, e um teste confere: altere os dois juntos;
- o JSON segue `dns-intelligence/docs/contrato.md`. Campo novo e opcional entra sem mudar a versão; qualquer mudança incompatível exige um novo `schema_version`, e a validação em `dns_validar()` muda junto;
- nomes de domínio, de host e de pod são **dados não confiáveis**, escolhidos por quem faz a consulta. Valide na entrada, use consultas parametrizadas, escape na página e nunca os escreva em log;
- o painel não apresenta amostras como contagens exatas do período: taxas são "por segundo observado", e contagens são "observadas". Um sinal de heurística é sempre um indício, nunca a comprovação de um comprometimento, e a ausência de sinais não comprova que um ambiente está limpo;
- as tabelas mudam por migração numerada em `dns_migracoes()`. Não altere uma migração já publicada;
- os dados do DNS Intelligence ficam fora da cópia de segurança em JSON e dos relatórios, e a importação não os apaga. Mantenha assim: são volumosos e sensíveis;
- o componente continua opcional: o Mission Control precisa funcionar sem `dns.php` e `dns.js`, e com `MC_DNS=off`;
- as fixtures de `dns-intelligence/testes/fixtures/` são a saída real do tcpdump, gerada em contêiner entre endereços das faixas de documentação por `gerar_fixtures.sh`. Nunca versione uma captura de ambiente real;
- não invente o comportamento do OpenShift: o que não foi testado em cluster fica listado em "Estado", no README do componente.

## Métricas de sucesso

A seção "Métricas de sucesso" do [Mission Control](mission-control/README.md#métricas-de-sucesso) é um componente **opcional**: recebe números que a própria equipe define e mostra a evolução deles. Não é um controle do catálogo: não tem identificador, status nem validador. Ao mexer nela:

- o que se exige para criar uma métrica é o **nome**; o que se exige de um envio é `id_metrica` e `valor`. Campo novo no envio entra como opcional. Não acrescente campo obrigatório nem mude o significado dos existentes: há coletores escritos por terceiros;
- cada métrica tem o seu token, que **só envia valores dela**. Não acrescente leitura, listagem nem administração ao que o token alcança, e não crie um token que valha para todas as métricas. No banco fica só o hash;
- nome, descrição, unidade e título de marcador são **texto livre e não confiável**: valide o tamanho na entrada, use consultas parametrizadas e escape na página;
- o painel não chama uma variação de melhora sem que a métrica diga o que é melhor, e a comparação de antes e depois de um marcador é apresentada como coincidência no tempo, nunca como prova de que o controle causou a mudança;
- o LateralShield não diz quais métricas usar nem traz métricas prontas: quem escolhe é a equipe do ambiente. Exemplos na documentação são exemplos;
- as tabelas mudam por migração numerada em `met_migracoes()`. Não altere uma migração já publicada;
- os dados ficam fora da cópia de segurança em JSON e dos relatórios, e a importação não os apaga. A saída é o CSV por métrica. Mantenha assim;
- o componente continua opcional: o Mission Control precisa funcionar sem `metricas.php` e `metricas.js`, e com `MC_METRICAS=off`. Um teste confere;
- uma mudança na API vem com o teste correspondente em `mission-control/testes/test_metricas.py`.

## Proxy de emergência

[proxy-de-emergencia/](proxy-de-emergencia/README.md) é a forma pronta, para o OpenShift, da recomendação "Proteger a aplicação vulnerável com um proxy reverso": uma imagem do Apache httpd da Red Hat e um script que a colocam entre um Service e o JBoss. Não é um controle do catálogo: não tem identificador, status nem validador. Ao mexer nele:

- o script altera **uma coisa só** no que já existe: o seletor do Service, guardado antes em uma anotação. Não acrescente alteração em Route, Deployment ou pods da aplicação, nem nada que reinicie o JBoss;
- o desvio só acontece depois de o proxy estar pronto e alcançar o backend, e toda falha deixa o tráfego no caminho em que estava. Uma mudança no `aplicar` vem com o teste do caminho de falha correspondente, em `testes/test_implantacao.py`;
- `reverter` precisa continuar funcionando sem o script: mantenha no README os comandos da reversão à mão;
- o script roda só com o `oc` (ou o `kubectl`) e precisa funcionar no Bash 3.2: sem `jq`, sem Python, sem vetores associativos;
- todo valor que chega ao httpd ou ao manifesto vem de formato validado ou de lista fechada. Não acrescente variável que aceite diretivas, opções ou comandos. Regra livre entra só pelo ConfigMap `ls-proxy-regras`;
- o proxy é transparente para a aplicação: não altere `Host`, cabeçalhos `X-Forwarded-*`, cookies, corpo nem conjunto de caracteres. Uma mudança no que é repassado vem com teste em `testes/test_imagem.py`;
- a imagem parte da `ubi9/httpd-24` e usa a configuração própria (`imagem/httpd.conf`), que o usuário do contêiner não consegue alterar. O contêiner roda sem root, sem capabilities e com a raiz somente leitura: não acrescente privilégio;
- o script só aponta, por padrão, para a imagem que o projeto publica, `quay.io/ricardi/proxy-de-emergencia`, construída por `.github/workflows/imagem-proxy-de-emergencia.yml`. A etiqueta é a `LS_PROXY_VERSAO` do script de entrada, igual à `VERSAO` do `ls-proxy.sh`, e um teste confere: ao mudar o que entra na imagem, suba as duas juntas;
- a lista padrão de caminhos traz só o que não tem uso legítimo pelo endereço da aplicação. Um caminho novo entra com a referência de onde veio, e a tabela "O que o proxy faz" do README muda junto;
- não descreva como explorar os caminhos negados;
- não invente o comportamento do OpenShift nem do JBoss: o que não foi testado em cluster ou contra um JBoss de verdade fica listado em "Estado", no README do componente.

## App vulnerável de demonstração

[app-vulneravel-demo/](app-vulneravel-demo/README.md) é uma aplicação **deliberadamente vulnerável**, usada só como alvo de teste para demonstrar o quanto a defesa contém um componente invadido. É a exceção à regra "sem material ofensivo": ela existe para ser atacada em laboratório, não para o catálogo. Ao mexer nela:

- é um **alvo**, não uma ferramenta de ataque. Não escreva nela nada que varra, explore ou ataque outros sistemas, nem passo a passo de ataque. As falhas ficam na própria aplicação e são marcadas com "VULNERÁVEL DE PROPÓSITO";
- mantenha os avisos em destaque (código, README e manifesto) de que é deliberadamente vulnerável e não deve ir para produção nem para a internet;
- **nenhum dado real**, como em todo o repositório: use as faixas de documentação e `exemplo.com.br`. As credenciais fracas (`admin`/`admin`) são de exemplo e propositais;
- não publique uma `Route` por padrão no manifesto. O acesso é por `oc port-forward`;
- sem dependências externas e sem etapa de build: roda na imagem UBI de PHP, com o código em um ConfigMap;
- o manifesto `openshift/app-vulneravel-demo.yaml` é gerado por `scripts/app_vulneravel.py`. Rode o script e `--check` depois de alterar `web/` ou `openshift/base.yaml`;
- a `base.yaml` é a linha de base sem defesa; a contenção fica em `openshift/contencao.yaml` e reaproveita as políticas do catálogo (LS-OCP-002). Não misture as duas.

## Como escrever automação

- Playbooks `avaliar_*` **nunca alteram** o alvo: toda tarefa `command`/`shell` leva `changed_when: false`.
- Roles de aplicação devem ser idempotentes, ter um modo de observação quando o controle permitir e uma reversão acionável por variável (veja `ls_jboss_egress_modo` e `ls_jboss_egress_estado` em `automacao/roles/jboss_egress`).
- Variáveis com prefixo `ls_<role>_`, nomes em português, documentadas em `defaults/main.yml`.
- Use nomes de módulo completos (`ansible.builtin.*`) e valide arquivos gerados antes de instalar (`validate:`), quando existir verificador.
- Recuse configurações perigosas com `assert` (por exemplo, bloquear sem lista de destinos).
- Atualize `automacao/README.md` ao adicionar playbook ou role.

## Verificações obrigatórias antes de concluir

Execute a partir da raiz e só considere o trabalho pronto quando tudo passar:

```bash
python3 scripts/catalogo.py            # valida os controles e regenera catalogo/INDICE.md
python3 scripts/catalogo.py --check    # confirma que o índice está atualizado
python3 scripts/cves_criticas.py --check   # valida o formato da lista de CVEs críticas, sem usar a rede
python3 scripts/mission_control.py     # regenera os dados e o manifesto do Mission Control
python3 scripts/mission_control.py --check
python3 scripts/app_vulneravel.py --check   # confirma o manifesto do app vulnerável de demonstração
python3 scripts/dns_sufixos.py --check      # valida o formato da lista de sufixos do sensor DNS, sem usar a rede
python3 -m unittest discover -s dns-intelligence/testes   # testes do sensor DNS e da API (a API exige php com SQLite)
python3 -m unittest discover -s mission-control/testes   # testes das métricas de sucesso e da lista de CVEs (exigem php com SQLite) e do httpd (exigem docker ou podman)
python3 -m unittest discover -s proxy-de-emergencia/testes   # testes do proxy de emergência (os da imagem exigem docker ou podman)
yamllint .
( cd automacao && ansible-playbook --syntax-check playbooks/*.yml && ansible-lint )
```

São as mesmas verificações do CI (`.github/workflows/validacao.yml`). Elas conferem forma, não correção técnica: passar no lint não significa que o controle funciona. Ao relatar o resultado, separe o que foi verificado por ferramenta do que ainda depende de teste em laboratório.

## Git e pull requests

- Não faça commit, push nem abra pull request sem pedido do colaborador.
- Trabalhe em uma branch, nunca diretamente na `main`.
- Mensagens de commit em português, no imperativo ou descritivas, citando o identificador do controle quando houver (`LS-RHEL-002: filtro de saída no host`).
- Um pull request por controle ou por assunto. Inclua `catalogo/INDICE.md` regenerado no mesmo commit do controle.
- Na descrição do pull request, informe: o que foi testado, em quais versões e topologia, e o que **não** foi testado.

## Quando parar e perguntar

- A mudança altera missão, princípios, escopo tecnológico ou licença.
- O pedido envolve tecnologia fora do escopo atual: proponha abrir uma issue antes.
- O controle exigiria produto comercial de terceiros sem alternativa nativa.
- Você não conseguiu confirmar um fato técnico central do controle.
