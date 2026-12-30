# Mission Control

Painel de avaliação do LateralShield: uma página única, com menu fixo à esquerda, que transforma o [catálogo](../catalogo/INDICE.md) e a [avaliação básica de processos](../docs/avaliacao-de-processos.md) em um checklist. Para cada controle e cada pergunta, registra-se a situação no ambiente, o responsável, o prazo e a evidência. No fim, sai um relatório em PDF e uma planilha Excel.

| Seção | Conteúdo |
|---|---|
| **Visão geral** | O nível de proteção, os marcos, gráficos por pilar, tecnologia e prioridade, a primeira verificação (logs centralizados), as perguntas de processo por onde começar e os próximos passos |
| **Topologia de ataque** | Desenho animado dos caminhos de movimentação lateral do [modelo de ameaça](../docs/modelo-de-ameaca.md): cada caminho aparece aberto, parcial ou mitigado conforme a situação dos seus controles |
| **Controles** | Os controles do catálogo, com filtros por tecnologia, pilar, prioridade e situação. Cada um abre com o problema, o benefício e os comandos de avaliação, que são somente leitura |
| **Matriz 80/20** | As três notas de cada controle (benefício, impacto e esforço) e a matriz de benefício × custo de implantação, com a cor de cada controle indicando a situação registrada |
| **Mitigação imediata** | O quarto pilar: as [CVEs críticas da Red Hat](../docs/cves-criticas.md) dos últimos 60 dias que afetam as tecnologias do projeto, com os produtos afetados, os advisories, a situação no ambiente, o responsável e o prazo de cada uma, com filtros e [atualização da lista](#lista-de-cves) pela própria página. Ver [mitigação imediata](../docs/mitigacao-imediata.md) |
| **Processos** | As perguntas de pessoas e processos, com resposta `sim`, `parcial` ou `não`. Sem nota e sem nível de maturidade |
| **Plano de ação** | Itens do guia de crise marcados como `no plano de ação`, CVEs críticas expostas ou apenas mitigadas, controles expostos ou em implantação, perguntas com resposta `não` ou `parcial` e [itens acrescentados manualmente](#itens-manuais-do-plano-de-ação), com prioridade, responsável, prazo, [ordenação e filtros](#prioridade-e-ordem-do-plano-de-ação) e destaque para o que venceu |
| **Sala de crise** | O [guia de crise](../docs/guia-de-crise.md) como checklist marcável, com situação, responsável e registro por item, e o texto completo das [recomendações gerais para incidentes](../docs/recomendacoes-para-incidentes.md), sem sair da página |
| **Emergency Shield** | O que é o [Emergency Shield](../docs/emergency-shield.md), o resultado em teste e como pedir acesso. Nada é registrado nesta seção |
| **DNS Intelligence** | Opcional: o que os sensores DNS observaram nos ambientes, com rankings, navegação de cluster a hostname, domínios com sinais de comportamento suspeito e comparação de antes e depois de um controle. Ver [DNS Intelligence](../dns-intelligence/README.md) |
| **Métricas de sucesso** | Opcional: números que a própria equipe define e envia por uma API, com um token por métrica, para acompanhar em gráficos se os controles estão dando resultado. Ver [Métricas de sucesso](#métricas-de-sucesso) |
| **Relatório e dados** | Relatório em PDF e Excel, cópia de segurança em JSON (exportar e importar) e troca de senha |

A situação registrada aqui é a do **ambiente avaliado**. Ela não muda o status do controle no catálogo, que continua `rascunho` até a validação em laboratório.

## Nível de proteção

A visão geral mostra um índice de 0 a 100 e um nível de 1 a 5, para acompanhar a evolução do ambiente e mostrar o que mais vale aplicar em seguida.

- O índice é a parcela dos controles aplicáveis que já está aplicada, com peso 3, 2 e 1 para as prioridades 1, 2 e 3 da matriz 80/20.
- Controle `não avaliado`, `exposto` ou `em implantação` conta como não aplicado. Controle marcado como `não se aplica` sai da conta.
- Quando o ambiente não usa uma tecnologia, o botão "Categoria não se aplica", ao lado do nome dela na seção Controles, marca todos os controles da categoria de uma vez, inclusive os que um filtro esconde. A situação que cada um tinha é substituída, depois de uma confirmação; responsável, prazo e observações ficam. "Voltar a avaliar a categoria" devolve todos a `não avaliado`. O registro é por controle: um controle novo que entrar no catálogo nessa categoria aparece como `não avaliado`. As CVEs da mitigação imediata não são alteradas.
- Os [controles opcionais](../docs/metodologia.md#controles-opcionais) não entram no índice nem no marco "Tudo avaliado": só se aplicam quando a justificativa registrada no controle existe no ambiente. Eles aparecem na lista com o rótulo "Opcional" e têm filtro próprio.
- Os níveis começam em 0, 20, 40, 65 e 90 pontos: Inicial, Básico, Intermediário, Avançado e Consolidado. As faixas são uma convenção do painel, e não uma escala de mercado.
- As perguntas de processo e as CVEs da mitigação imediata **não entram** no índice. As perguntas continuam sem nota.

O índice mede a cobertura do catálogo no ambiente, a partir do que foi registrado. **Não é certificação nem garantia de segurança**, e não aparece no relatório em PDF e Excel.

## Topologia de ataque

O desenho parte de cinco pontos de entrada já invadidos e mostra até onde o invasor chega. Cada linha da tabela "Como o catálogo responde" do [modelo de ameaça](../docs/modelo-de-ameaca.md) é um caminho:

| Situação do caminho | Quando |
|---|---|
| Mitigado, ou com alerta | Todos os controles aplicáveis do caminho estão aplicados |
| Parcial | Há controle aplicado ou em implantação, mas não todos |
| Aberto, ou sem alerta | Nenhum aplicado e ao menos um exposto |
| Não avaliado | Nenhum controle do caminho foi avaliado |

Um clique em um escudo ou em um sinal de detecção abre os controles do caminho, e a situação pode ser registrada ali mesmo. Os botões "Com a prioridade 1 aplicada" e seguintes simulam o resultado sem gravar nada.

O desenho reflete a situação registrada, e não um teste do ambiente: não há varredura nem verificação automática.

## Prioridade e ordem do plano de ação

Cada linha do plano, de qualquer origem, pode receber uma prioridade da equipe: `alta`, `média` ou `baixa`. Ela é escolhida na própria tabela e fica guardada com o item.

- O plano sai na ordem dessa prioridade, na página, na visão geral e nos relatórios. O que não tem prioridade fica no fim. Entre iguais, vale a ordem de origem: guia de crise, CVEs, controles pela prioridade 80/20, perguntas e itens manuais.
- Um clique no título de uma coluna ordena por ela, e outro inverte. Os filtros mostram uma prioridade, o que venceu e o que está sem responsável ou sem prazo. A ordem escolhida e os filtros valem só para quem está olhando, enquanto a página está aberta, e não mudam os relatórios.
- A prioridade do plano **não altera** a prioridade 80/20, que vem do catálogo e aparece na coluna "80/20", nem entra no nível de proteção.
- Um item que sai do plano mantém a prioridade, e volta com ela se for reaberto. "Zerar para um novo incidente" limpa a dos itens do guia de crise.

## Itens manuais do plano de ação

O plano de ação aceita itens que não vêm do catálogo, das perguntas, das CVEs nem do guia de crise: uma ação combinada em reunião, uma pendência de outro time, um passo que depende de compra ou de contrato. O campo "Novo item", no alto da seção, cria o item a partir de uma frase que diz o que precisa ser feito.

- O item manual tem os mesmos campos de um controle: situação, responsável, prazo e observações, com a data e o autor da última alteração. O texto do item pode ser corrigido depois.
- As situações são `pendente`, `em andamento` e `feito`. Enquanto não está feito, o item aparece na tabela do plano, depois dos demais, e conta como vencido quando o prazo passa. Feito, ele sai da tabela e continua na lista "Itens acrescentados manualmente", como registro.
- "Remover do plano" apaga o item e o que foi registrado nele, depois de uma confirmação. Só os itens manuais podem ser removidos.
- Os itens manuais **não entram** no nível de proteção, que mede só os controles do catálogo, e não têm prioridade 80/20.
- Eles entram na cópia de segurança em JSON e nos relatórios: abertos, no plano de ação; todos, na seção "Itens acrescentados manualmente ao plano" do PDF e na planilha `Itens manuais` do Excel.
- Uma medida permanente e específica de uma tecnologia Red Hat não é um item manual: é candidata a controle do catálogo.

## Sala de crise

A seção tem duas abas. **Guia de crise** é o checklist: cada item recebe uma situação (`pendente`, `em andamento`, `no plano de ação`, `feito` ou `não se aplica`), um responsável e um registro do que foi apurado ou feito. **Medidas de emergência** traz as recomendações completas, com quando usar, o que fazer, cuidados e como desfazer.

- "Imprimir o registro" gera o registro da crise pela impressão do navegador, que também salva em PDF. Na instalação com servidor, a planilha Excel traz a aba `Guia de crise`. O relatório em PDF do servidor cobre só a avaliação do ambiente.
- A situação `no plano de ação` serve para o que não se resolve durante a crise: o item passa a abrir o plano de ação, na página e nos relatórios, com o responsável e o prazo registrados nele.
- "Zerar para um novo incidente" limpa a situação e os registros do guia, e tira do plano de ação os itens que estavam nele. Imprima ou exporte antes.
- O guia guarda um incidente por vez.
- **Use o guia fora do ambiente afetado.** Se o cluster onde o Mission Control está instalado faz parte do incidente, abra `web/index.html` em uma estação fora dele, ou use o guia impresso.

## DNS Intelligence

A seção só existe na instalação com servidor e só mostra dados depois que um [sensor DNS](../dns-intelligence/README.md) é instalado. Sem sensores, o restante do Mission Control não muda.

- Os sensores enviam amostras para `POST /api/dns/metrics`, pela mesma rota do painel, com um **token por ambiente** criado em "Sensores e ajustes". O token só envia amostras: não lê nem altera nada, e a senha do painel não serve para enviar.
- Os dados ficam em tabelas próprias (`mc_dns_*`), no mesmo banco. Eles **não entram** na cópia de segurança em JSON nem nos relatórios, e importar uma cópia não os apaga.
- O volume padrão do MySQL, de 1 Gi, serve para poucos nós. Antes de instalar o sensor em um cluster inteiro, veja o dimensionamento em [limitações e overhead](../dns-intelligence/docs/limitacoes.md#no-mission-control).
- Os nomes consultados são informação sensível: podem revelar fornecedores, serviços internos e até o dado levado para fora em um tunelamento. O acesso é o do usuário único do painel.
- Para desligar o componente, defina `MC_DNS=off` no Deployment. As demais variáveis estão no [README do componente](../dns-intelligence/README.md#configuração-do-mission-control).

## Métricas de sucesso

Medir se um controle deu resultado depende do ambiente: para uma equipe, o sinal é ter menos pods com um certo nome; para outra, menos contas com privilégio, menos alertas por dia ou menos horas até aplicar uma correção. A seção recebe **qualquer número** que a equipe escolher e mostra a evolução dele no tempo. Ela só existe na instalação com servidor.

Uma métrica precisa só de um **nome**. Ao criá-la, a página gera o identificador (a partir do nome, ou o que for informado) e um **token**, mostrado uma única vez. A partir daí, cada valor é um `POST`:

```bash
curl -sS -X POST 'https://<endereço do Mission Control>/api/metricas/coleta' \
  -H 'Authorization: Bearer <token da métrica>' \
  -H 'Content-Type: application/json' \
  -d '{"id_metrica": "pods-xyz", "valor": 12}'
```

| Campo | Obrigatório | Conteúdo |
|---|---|---|
| `id_metrica` | sim | O identificador da métrica. Precisa ser o da métrica dona do token |
| `valor` | sim | Um número JSON, inteiro ou decimal, sem aspas |
| `data_hora` | não | O instante da medição, como `2026-01-31T12:00:00Z` (UTC) ou com o deslocamento, como `2026-01-31T09:00:00-03:00`. Sem o campo, vale o instante em que o servidor recebeu o valor |

| Resposta | Quando |
|---|---|
| `200` | Valor gravado. O corpo devolve o identificador, o instante em UTC e o valor |
| `400` | O corpo não é um objeto JSON |
| `401` | Token ausente ou inválido |
| `403` | O token é de outra métrica |
| `413` | Corpo vazio ou maior que 4096 bytes |
| `422` | Falta um campo, o valor não é um número ou a data é inválida, está no futuro ou é anterior à retenção |
| `429` | Mais valores por minuto do que o limite da métrica. Tente de novo depois do tempo indicado em `Retry-After` |

- O token **só envia valores da própria métrica**: não lê dados, não altera nada e não serve para outra métrica. A senha do painel não serve para enviar. No banco fica apenas o hash do token; se ele for perdido, "Trocar o token" gera outro e invalida o anterior. O botão "Copiar comando", na lista, copia o `curl` com o token enquanto ele está na tela. Depois disso, pergunta se deve gerar um token novo ou copiar o comando com `<token>` no lugar.
- Há um valor por métrica e por instante: reenviar o mesmo `data_hora` **corrige** o valor, e não conta duas vezes. Isso também permite carregar um histórico, dentro da retenção.
- O painel mostra, por métrica, o último valor, a média, o mínimo e o máximo do período, e a comparação com o **período anterior de mesma duração**. Os períodos prontos vão de 24 horas a 1 ano, e há o período escolhido à mão. A série aparece como chegou enquanto couber no gráfico; acima disso é agrupada por minuto, hora, dia ou mês, com a faixa entre o mínimo e o máximo. Os agrupamentos por dia e por mês seguem o UTC.
- "O que é melhor" (`menor`, `maior` ou indiferente) define quando a variação é chamada de melhora. Sem isso, o painel diz só que o número subiu ou desceu.
- Um **marcador** registra quando algo mudou, como a aplicação de um controle do catálogo, e aparece no gráfico. A tabela "Antes e depois" compara a média dos dois lados de cada marcador. A diferença mostra que o número mudou junto com a mudança, **e não que ela foi a causa**.
- Os dados ficam em tabelas próprias (`mc_met_*`), no mesmo banco. Eles **não entram** na cópia de segurança em JSON nem nos relatórios, e importar uma cópia não os apaga. Cada métrica tem o botão "Baixar todos os valores (CSV)".
- Para desligar o componente, defina `MC_METRICAS=off` no Deployment. Sem `metricas.php` e `metricas.js`, o restante do Mission Control funciona como antes.

| Variável | Padrão | Efeito |
|---|---|---|
| `MC_METRICAS` | `on` | `off` desliga a seção e a API |
| `MC_METRICAS_POR_MINUTO` | `60` | Valores aceitos por minuto, por métrica |
| `MC_METRICAS_RETENCAO_DIAS` | `730` | Dias que os valores ficam guardados. Valores com `data_hora` anterior a isso são recusados |
| `MC_METRICAS_MAX_CARGA` | `4096` | Tamanho máximo do corpo de um envio, em bytes |

O envio pode partir de onde for mais fácil: um `curl` em um CronJob, uma tarefa de playbook, um passo de pipeline. Guarde o token em um Secret ou no cofre da ferramenta, e não no texto do script. O valor é o que quem envia informar: o Mission Control não confere de onde ele veio nem se está certo.

## Três formas de usar

> Para subir e testar rapidamente na sua máquina com Podman ou Docker (via build local ou imagem do Quay.io), veja [EXECUTAR-LOCAL.md](EXECUTAR-LOCAL.md).

### 1. Abrir o arquivo no navegador

Abra [web/index.html](web/index.html). Não há build nem servidor. As respostas ficam guardadas **só naquele navegador**. O relatório sai pela impressão do navegador ("Salvar como PDF") e a planilha em CSV. O arquivo JSON exportado pode ser importado depois em uma instalação com servidor.

### 2. Instalar no OpenShift

```bash
oc new-project lateralshield
oc apply -f https://raw.githubusercontent.com/LucianoRed/lateralshield/main/mission-control/openshift/mission-control.yaml
oc get route mission-control
```

Ou, a partir de uma cópia do repositório, troque o endereço por `mission-control/openshift/mission-control.yaml`.

O manifesto não fixa o projeto: os recursos são criados no projeto atual do `oc`, ou no indicado com `-n <projeto>` em cada comando. O `oc new-project` cria o projeto e já entra nele, e `lateralshield` é só o nome sugerido. Para instalar em um projeto que já existe, troque o primeiro comando por `oc project <projeto>`.

> **Use um projeto só para o Mission Control.** A política de entrada negada por padrão do manifesto vale para todos os pods do projeto. Em um projeto com outras aplicações, elas deixariam de receber conexões.

O manifesto cria no projeto:

- a aplicação, na imagem `ubi9/php-82`, **sem etapa de build**: a página e o código chegam por ConfigMaps;
- um MySQL (`rhel9/mysql-80`) com volume persistente de 1 Gi;
- uma rota somente HTTPS;
- NetworkPolicies no padrão do [LS-OCP-002](../catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md): entrada negada por padrão, liberada do roteador de ingress para a aplicação e da aplicação para o banco.

Pré-requisitos:

- permissão para criar projetos (`oc new-project`). Se o projeto já existir, basta ser administrador dele;
- uma StorageClass padrão;
- acesso do cluster a `registry.redhat.io` e a `registry.access.redhat.com`. Em clusters desconectados, espelhe as duas imagens e ajuste os campos `image`.

Para trocar a senha do banco antes de instalar, edite [openshift/base.yaml](openshift/base.yaml) e regenere o manifesto (veja [Manutenção](#manutenção)). Não escreva `namespace:` nos recursos do `base.yaml`: o gerador recusa, para que o manifesto continue servindo a qualquer projeto.

#### Atualizar uma instalação

Entre no projeto da instalação, aplique o manifesto de novo e reinicie a aplicação:

```bash
oc project <projeto-da-instalação>
oc apply -f https://raw.githubusercontent.com/LucianoRed/lateralshield/main/mission-control/openshift/mission-control.yaml
oc rollout restart deploy/mission-control
oc rollout status deploy/mission-control
```

- Os comandos agem no projeto atual do `oc`. Aplicado em outro projeto, o manifesto cria uma segunda instalação, vazia, em vez de atualizar a existente. `oc project`, sem argumentos, mostra o projeto atual.
- As respostas ficam no banco e não são afetadas. Só o Deployment `mission-control` reinicia: o MySQL, o volume e a senha do `admin` continuam como estavam.
- Quando uma versão nova precisa de uma coluna a mais no banco, a aplicação a acrescenta sozinha no primeiro acesso, sem alterar os registros que já existem. Foi assim com o texto dos itens manuais e com a prioridade do plano de ação.
- A página e o código chegam por ConfigMaps, que o pod relê sozinho em cerca de um minuto. O reinício garante que a versão nova entre de imediato, e é obrigatório quando a configuração do httpd muda.
- Para aplicar uma versão que ainda não está na `main` do GitHub, use o arquivo de uma cópia do repositório: `oc apply -f mission-control/openshift/mission-control.yaml`.
- Depois, recarregue a página no navegador.
- O rodapé do menu diz onde as respostas estão: "Servidor" e "banco MySQL" nesta instalação. "Modo local" significa que elas estão só naquele navegador.
- Se uma gravação falhar durante o reinício, a página avisa em uma faixa vermelha e tenta de novo sozinha. Enquanto o servidor não responde, ela mostra "Servidor indisponível" em vez de abrir vazia.

### 3. Executar em um contêiner

```bash
podman build -t lateralshield-mission-control mission-control/
podman run -d --name mission-control -p 8080:8080 \
  -v mission-control-dados:/dados lateralshield-mission-control
```

Nessa forma as respostas ficam em um arquivo SQLite no volume `/dados`. Sem `MC_DB_HOST` e sem `MC_SQLITE`, a aplicação usa um arquivo temporário, que se perde com o contêiner, e avisa disso na visão geral. Para usar um MySQL externo, defina `MC_DB_HOST`, `MC_DB_PORT`, `MC_DB_NAME`, `MC_DB_USER` e `MC_DB_PASSWORD`. A autenticação Basic envia a senha a cada requisição: publique o contêiner atrás de HTTPS.

## Acesso

- Usuário inicial `admin`, senha inicial `redhat`.
- **A troca da senha é exigida no primeiro acesso.** Enquanto a senha inicial não for trocada, a aplicação não mostra nem grava respostas. A nova senha precisa ter pelo menos 10 caracteres.
- A senha fica no banco na forma de hash. A senha inicial do Secret `mission-control-admin` só vale na primeira execução.
- Depois da troca, o navegador pode pedir a senha de novo: informe a nova.

Para voltar à senha inicial quando ela for esquecida, apague o usuário no banco, a partir do projeto da instalação. Ele é recriado no acesso seguinte, e a troca volta a ser exigida. As respostas não são afetadas.

```bash
oc exec deploy/mission-control-mysql -- /bin/sh -c \
  'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u "$MYSQL_USER" -h 127.0.0.1 "$MYSQL_DATABASE" -e "DELETE FROM mc_usuario"'
```

## Relatório

| Formato | Conteúdo |
|---|---|
| PDF | Dados da avaliação, resumo por tecnologia, primeira verificação, plano de ação, itens acrescentados manualmente ao plano, mitigação imediata, controles por tecnologia e perguntas de processo |
| Excel (`.xlsx`) | Planilhas `Resumo`, `Plano de ação`, `Itens manuais`, `Mitigação imediata`, `Controles`, `Processos` e `Guia de crise`, com filtro e cabeçalho fixo |
| JSON | Cópia de segurança completa do que foi registrado. Ver [Cópia de segurança](#cópia-de-segurança) |

O relatório mostra onde o ambiente é mais frágil. **Guarde-o com acesso restrito** e não o versione com dados reais.

## Lista de CVEs

O próprio Mission Control consulta a [API Red Hat Security Data](https://docs.redhat.com/en/documentation/red_hat_security_data_api/1.0/html/red_hat_security_data_api/index), que é pública e não pede credencial, e guarda o resultado no banco:

| Quando | O que acontece |
|---|---|
| **Uma vez por dia, sozinho** | Na primeira vez em que alguém abre o painel no dia (em UTC), o servidor consulta a Red Hat. Sem ninguém usando o painel, não há consulta |
| **Consultar a Red Hat agora** | O botão, na seção "Mitigação imediata", faz a mesma consulta na hora |
| **Importar arquivo** | Para ambientes isolados: instala uma lista salva com **Salvar em arquivo** em outro Mission Control, que tenha acesso à internet |

- O pod precisa de saída HTTPS para `access.redhat.com`. Atrás de um proxy, defina `HTTPS_PROXY` e `NO_PROXY` no Deployment. Sem esse acesso, o painel avisa que a consulta falhou e continua com a lista que tem; a que veio no manifesto é o ponto de partida.
- A consulta leva só o critério (data, nota e identificador das CVEs). Nenhum dado da avaliação sai do ambiente. A Red Hat recebe o endereço IP de saída do cluster, como em qualquer acesso.
- O critério é o de [docs/mitigacao-imediata.md](../docs/mitigacao-imediata.md), e o resultado é o mesmo de `scripts/cves_criticas.py`: um teste compara os dois.
- Se uma parte da consulta falhar, nada muda: a lista não é gravada pela metade.
- O servidor valida cada campo, na consulta e na importação. A validação confere a forma, e não a origem: importe só um arquivo de origem conhecida.
- Vale sempre a lista mais recente. Uma lista mais antiga que a em uso é recusada.
- Os registros não mudam. Uma CVE que sai da lista com registro continua em "Fora da janela, com registro".
- A lista vale para todos os usuários e para os relatórios em PDF e Excel. Ela não faz parte da cópia de segurança em JSON, e a importação da cópia não a apaga.
- Em modo local não há servidor para consultar: use "Importar arquivo". A lista fica guardada no navegador.

| Variável | Padrão | Efeito |
|---|---|---|
| `MC_CVES_API` | `https://access.redhat.com/hydra/rest/securitydata` | Endereço da API, para quem usa um espelho interno. `off` desliga a consulta |

Os filtros da seção (tecnologia, situação no ambiente, correção, componente e busca por texto) se combinam e mudam só o que aparece na tela, e não o relatório. "Com produto sem correção" mostra as CVEs em que ao menos um produto afetado não tem correção publicada; com uma tecnologia escolhida, só os produtos dela são considerados. O componente é o começo da descrição dada pela Red Hat.

## Cópia de segurança

O botão **Exportar JSON**, em "Relatório e dados", baixa a cópia completa do que foi registrado: os dados da avaliação (organização, ambiente, responsável, início e observações) e, para cada controle, pergunta, item do guia de crise, CVE e item manual do plano de ação, a situação, o responsável, o prazo, as observações e a data e o autor da última alteração. O item manual leva também o seu texto.

O botão **Importar JSON** restaura uma cópia. Antes de gravar, a página mostra o que o arquivo contém e o que será apagado, e só continua depois do botão **Sobrescrever dados**:

- importar **apaga tudo o que está registrado** e grava o conteúdo do arquivo. Não é uma mesclagem e não há como desfazer: o próprio aviso oferece baixar antes a cópia atual;
- a data e o autor de cada registro voltam como estavam no arquivo;
- o arquivo inteiro é validado antes de qualquer alteração. Se uma situação ou uma data for inválida, nada é gravado;
- itens que não existem nesta versão do catálogo são ignorados, e o aviso informa quantos. Registros de CVEs que já saíram da lista e itens manuais do plano de ação são mantidos;
- usuários e senhas **não** fazem parte do arquivo: a cópia restaura a avaliação, e não o acesso.

A cópia vale entre os dois modos: um arquivo exportado no navegador, em modo local, pode ser importado no servidor, e o contrário. Ela contém a lista de lacunas do ambiente: guarde com o mesmo cuidado do relatório.

## Cuidados

- A instalação padrão usa senhas conhecidas: a do `admin`, trocada no primeiro acesso, e a do banco, que só é alcançável pelo pod da aplicação. Em ambiente compartilhado, troque a do banco antes de instalar.
- Há um único usuário, e todas as pessoas com a senha veem e alteram tudo.
- `oc delete -f` com o manifesto remove a aplicação e o volume do banco, e `oc delete project lateralshield` remove tudo. Exporte o JSON antes.

## Manutenção

Estes arquivos são **gerados** e não devem ser editados à mão:

| Arquivo | Gerado a partir de |
|---|---|
| `web/data.js` | `catalogo/`, `docs/avaliacao-de-processos.md`, a tabela de logs de `docs/metodologia.md` e a tabela de caminhos de `docs/modelo-de-ameaca.md` |
| `web/data-crise.js` | `docs/guia-de-crise.md`, `docs/recomendacoes-para-incidentes.md`, `docs/cves-criticas.md`, `docs/mitigacao-imediata.md` e `docs/emergency-shield.md`. Fica separado de `data.js` só para caber nos ConfigMaps; a página carrega os dois |
| `openshift/mission-control.yaml` | `openshift/base.yaml` e os arquivos de `web/` e `httpd/`, em oito ConfigMaps: página e código, relatório, dados, dados da sala de crise, lista de CVEs, DNS Intelligence, métricas de sucesso e configuração do httpd |

```bash
python3 scripts/mission_control.py           # regenera todos
python3 scripts/mission_control.py --check   # falha se estiverem desatualizados (usado no CI)
```

Rode o script sempre que um controle, uma pergunta, a lista de CVEs críticas ou um arquivo de `web/` ou `httpd/` mudar. A lista de CVEs é regenerada antes, por `python3 scripts/cves_criticas.py`, que consulta a API pública da Red Hat; a página avisa quando a lista instalada tem mais de dez dias. Uma lista nova chega às instalações pela própria página, como descrito em [Lista de CVEs](#lista-de-cves). Para levar as demais mudanças a uma instalação, veja [Atualizar uma instalação](#atualizar-uma-instalação).

| Arquivo | Papel |
|---|---|
| `web/index.html` | A página. Funciona sozinha, com `data.js` e `data-crise.js` |
| `web/index.php` | Autenticação, API e roteamento. Todas as requisições passam por ele |
| `web/relatorio.php` | Geração do PDF e da planilha, sem bibliotecas externas |
| `web/cves.php` | Lista de CVEs: validação, tabela `mc_cves` e escolha da lista em vigor |
| `web/cves.js` | Lista de CVEs: a seção "Mitigação imediata", com os filtros e a atualização |
| `web/dns.php` | DNS Intelligence: ingestão das amostras, migrações das tabelas `mc_dns_*`, heurísticas e consultas do painel. Opcional: sem ele, o `index.php` segue funcionando |
| `web/dns.js` | DNS Intelligence: a seção da página. Carregado pelo `index.html` quando existe |
| `web/metricas.php` | Métricas de sucesso: criação das métricas e dos tokens, ingestão dos valores, migrações das tabelas `mc_met_*` e consultas do painel. Opcional: sem ele, o `index.php` segue funcionando |
| `web/metricas.js` | Métricas de sucesso: a seção da página. Carregado pelo `index.html` quando existe |
| `testes/test_metricas.py` | Testes de integração da API das métricas, com o servidor PHP local e SQLite |
| `testes/test_cves.py` | Testes de integração da atualização da lista de CVEs, com o servidor PHP local e SQLite |
| `web/.htaccess` | Encaminha tudo para o `index.php` |
| `httpd/zz-lateralshield.conf` | Reforço do Apache httpd: desliga o método `TRACE`, que o httpd responderia sem autenticação, e omite as versões no cabeçalho `Server` |
| `testes/test_httpd.py` | Testes do reforço do httpd, com a imagem de verdade (exigem docker ou podman) |
| `openshift/base.yaml` | Secrets, MySQL, Deployment, Service, Route e NetworkPolicies |
| `Containerfile` | Imagem única, para uso fora do OpenShift |

Os caminhos da topologia vêm do modelo de ameaça, mas a posição de cada um no desenho fica em `TOPO`, no `web/index.html`: cada linha da tabela é ligada a uma aresta ou a um sinal por um dos seus controles. Uma linha nova que não for incluída em `TOPO` aparece na tabela de caminhos e nas contagens, mas não no desenho.

Para desenvolver sem contêiner: `cd mission-control/web && php -S 127.0.0.1:8080 index.php` (usa SQLite em um arquivo temporário).

## Estado

Testado em contêineres locais, com a imagem `ubi9/php-82` e um MySQL 8.0, simulando o usuário sem privilégio do OpenShift: autenticação, troca de senha, gravação, relatórios e importação. O MySQL do teste foi a imagem comunitária equivalente (`quay.io/sclorg/mysql-80-c9s`), e não a `rhel9/mysql-80` do manifesto.

O nível de proteção, os gráficos, a topologia e a sala de crise foram conferidos no Chrome, em modo local; a gravação dos itens do guia e a planilha foram testadas com o servidor PHP local e SQLite. Não foram conferidos em Firefox nem em Safari.

A situação `no plano de ação` do guia de crise (página, PDF e planilha), o aviso de alteração não salva e a tela de servidor indisponível foram conferidos no Chrome, contra a imagem `ubi9/php-82` e o MySQL 8.0 em contêineres locais, parando a aplicação durante uma gravação. Nesse mesmo arranjo, as respostas continuaram no banco depois de recriar o contêiner da aplicação.

A seção de mitigação imediata, o plano de ação e os relatórios com CVEs, e a cópia de segurança (exportar, aviso de sobrescrita, restauração com data e autor, recusa de arquivos inválidos) foram conferidos no Chrome e pela API, contra a imagem `ubi9/php-82` e o MySQL 8.0 em contêineres locais, e também em modo local. A lista de CVEs foi gerada com uma consulta real à API da Red Hat.

A consulta das CVEs direto na API da Red Hat (automática, pelo botão e sem internet), a importação e os filtros foram conferidos no Chrome, contra a imagem `ubi9/php-82` e o MySQL 8.0 em contêineres locais, com a API de verdade. Os testes automatizados usam uma API simulada e comparam o resultado com o de `scripts/cves_criticas.py`. A consulta a partir de um cluster OpenShift e atrás de um proxy não foi conferida.

A seção DNS Intelligence foi conferida no Chrome e pela API, contra a imagem `ubi9/php-82` e o MySQL 8.0 em contêineres locais, com amostras enviadas pelo sensor de verdade (em contêiner e sob o systemd) e com amostras derivadas das fixtures. Os testes automatizados da API rodam com o servidor PHP local e SQLite. Não foi conferida com dezenas de sensores nem com meses de histórico.

Os itens manuais do plano de ação (criar, editar, concluir, remover, relatórios e cópia de segurança) foram conferidos no Chrome e pela API, em modo local, com o servidor PHP local e SQLite e contra a imagem `ubi9/php-82` e o MySQL 8.0 em contêineres locais. Nos dois bancos, a coluna nova foi acrescentada a tabelas no formato da versão anterior, com os registros preservados; no MySQL, o banco tinha sido criado pela própria versão anterior. Não foram conferidos em um cluster OpenShift nem com o `rhel9/mysql-80` do manifesto.

As métricas de sucesso (criar, enviar, validação, tokens, séries agrupadas, comparação com o período anterior, marcadores, CSV, remoção e componente desligado) têm testes automatizados, que rodam com o servidor PHP local e SQLite. A seção foi conferida no Chromium e pela API contra a imagem `ubi9/php-82` e um MariaDB 11 em contêineres locais, com cerca de 1.200 valores enviados pela API. Não foi conferida em Firefox nem em Safari, com centenas de métricas ou com anos de histórico.

Em um cluster de laboratório (ROSA, OpenShift 4.22), a atualização de uma instalação existente criou as tabelas `mc_met_*` no `rhel9/mysql-80` sem afetar as respostas guardadas, e o envio pela rota HTTPS foi conferido com uma métrica temporária: valor aceito com e sem `data_hora`, e recusado com o token de outra métrica, com valor em texto e sem token. A seção da página não foi conferida no navegador contra esse cluster.

O reforço do httpd (`TRACE` desligado e cabeçalho `Server` sem versões) tem testes automatizados contra a `ubi9/php-82`, com o arquivo montado como no manifesto e pela imagem do `Containerfile`. A montagem do ConfigMap em um cluster OpenShift não foi conferida.

O manifesto foi aplicado em um cluster de laboratório (ROSA, OpenShift 4.22) para **atualizar** uma instalação existente: os três ConfigMaps foram lidos pelo pod, a rota HTTPS respondeu, a aplicação continuou falando com o `rhel9/mysql-80` sob as NetworkPolicies e as respostas guardadas no volume não foram afetadas. Uma instalação do zero com esta versão do manifesto, e outras versões do OpenShift, não foram conferidas.
