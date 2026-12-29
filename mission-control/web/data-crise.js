// Gerado por scripts/mission_control.py a partir de catalogo/ e docs/. Não edite manualmente.
Object.assign(window.LS_DADOS, {
 "aviso": "Gerado por scripts/mission_control.py a partir de catalogo/ e docs/. Não edite manualmente.",
 "incidentes": {
  "arquivo": "docs/recomendacoes-para-incidentes.md",
  "regras": "1. **Dono e prazo.** Toda medida é registrada com quem aplicou, quando, por quê e até quando vale. Medida de emergência sem prazo vira configuração permanente que ninguém sabe explicar.\n2. **Reversão conhecida antes de aplicar.** Se não se sabe desfazer, não é medida de emergência, é mudança de risco.\n3. **Registrar o que foi bloqueado.** Um bloqueio que não gera log tira da equipe a informação de que ela mais precisa.\n4. **Conter antes de limpar.** Remover o invasor de um servidor enquanto ele ainda alcança os outros só o avisa de que foi percebido.\n5. **Não confundir redução de ruído com contenção.** Algumas medidas abaixo apenas diminuem o volume de ataque; a tabela indica quais.",
  "itens": [
   {
    "id": "REC-01",
    "ancora": "aceitar-entrada-apenas-do-brasil-no-perímetro",
    "grupo": "Perímetro de rede",
    "titulo": "Aceitar entrada apenas do Brasil no perímetro",
    "link": "docs/recomendacoes-para-incidentes.md#aceitar-entrada-apenas-do-brasil-no-perímetro",
    "corpo": "**Quando usar.** O serviço atende essencialmente usuários no Brasil e o incidente envolve grande volume de origens no exterior: varredura, tentativa de senha em massa, exploração automatizada de uma falha recém-divulgada.\n\n**O que fazer.** No firewall de borda, WAF ou CDN, permitir a entrada nos serviços publicados apenas de endereços alocados ao Brasil e registrar o que for descartado. Aplicar no ponto mais externo que enxerga o endereço real do cliente: se há CDN ou proxy na frente, a regra precisa estar nele, porque o firewall atrás só vê os endereços do próprio CDN. Quando a borda é um host RHEL, o `firewalld` aceita conjuntos de endereços (`ipset`) como origem de uma zona.\n\n**Cuidados.**\n\n- **Não é contenção.** Um invasor determinado usa uma origem no Brasil (VPN, hospedagem local, máquina comprometida). A medida reduz volume e ganha tempo; não substitui corrigir a falha explorada.\n- **Não remove quem já entrou.** Atua só na entrada. Um invasor que já tem acesso interno, ou que usa conexões iniciadas de dentro para fora, não é afetado; para isso, veja [restringir a saída](docs/recomendacoes-para-incidentes.md#restringir-a-saída-dos-servidores-para-a-internet).\n- **Quebra integrações legítimas.** Antes de aplicar, liste o que chega de fora do país: gateways de pagamento, webhooks, monitoramento externo, provedores de e-mail, parceiros, usuários em viagem e equipes no exterior. Crie exceções explícitas para esses endereços.\n- **Geolocalização de IP é aproximada.** As bases erram, especialmente com operadoras móveis e provedores de nuvem. Espere alguns bloqueios indevidos e tenha um canal para o usuário reclamar.\n- **Não esquecer do IPv6.** Uma regra só para IPv4 deixa a outra metade aberta.\n- **A lista envelhece.** As alocações mudam; se a medida durar mais que alguns dias, a lista precisa de atualização automática.\n\n**Como desfazer.** Remover a regra de bloqueio por país e manter as exceções documentadas. Definir a data de revisão no momento da aplicação.",
    "curto": "Aceitar entrada apenas do Brasil",
    "efeito": "Menos origens conseguem alcançar os serviços publicados",
    "tipo": "Reduz ruído"
   },
   {
    "id": "REC-02",
    "ancora": "fechar-interfaces-administrativas-expostas-à-internet",
    "grupo": "Perímetro de rede",
    "titulo": "Fechar interfaces administrativas expostas à internet",
    "link": "docs/recomendacoes-para-incidentes.md#fechar-interfaces-administrativas-expostas-à-internet",
    "corpo": "**Quando usar.** Sempre que o incidente revelar SSH, consoles de gerenciamento, API ou console do OpenShift ou a interface do Ansible Automation Platform acessíveis diretamente da internet.\n\n**O que fazer.** Restringir essas portas no perímetro à VPN ou à rede administrativa. É a versão de emergência, feita na borda, do que os controles [LS-RHEL-001](catalogo/rhel/LS-RHEL-001-ssh-somente-de-origens-administrativas.md) e [LS-JBOSS-001](catalogo/jboss-eap/LS-JBOSS-001-interfaces-de-gerenciamento.md) fazem no próprio host.\n\n**Cuidados.** Confirmar antes que a equipe de resposta consegue entrar pelo caminho que vai sobrar. Pipelines e automações externas que usam a API do cluster param de funcionar.\n\n**Como desfazer.** Reabrir a regra anterior. Na prática, esta medida deveria se tornar permanente.",
    "curto": "Fechar interfaces administrativas expostas",
    "efeito": "Administração só por VPN ou rede administrativa",
    "tipo": "Contém"
   },
   {
    "id": "REC-03",
    "ancora": "restringir-a-saída-dos-servidores-para-a-internet",
    "grupo": "Perímetro de rede",
    "titulo": "Restringir a saída dos servidores para a internet",
    "link": "docs/recomendacoes-para-incidentes.md#restringir-a-saída-dos-servidores-para-a-internet",
    "corpo": "**Quando usar.** Há suspeita de que um servidor comprometido está recebendo comandos de fora ou enviando dados para fora.\n\n**O que fazer.** No perímetro, negar a saída direta dos segmentos de servidores para a internet, permitindo apenas os destinos necessários (proxy corporativo, repositórios de pacotes, serviços de parceiros) e registrando o restante. As tentativas registradas mostram quais outros servidores apresentam o mesmo comportamento.\n\n**Cuidados.** Atualizações de pacotes, consultas a serviços externos, envio de e-mail e validação de certificados podem parar. Aplicar primeiro em modo de registro, se o tempo permitir, para conhecer o tráfego legítimo.\n\n**Como desfazer.** Remover a regra de negação. Para tornar o controle permanente e mais fino, por processo, veja [LS-JBOSS-002](catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md).",
    "curto": "Restringir a saída para a internet",
    "efeito": "Dificulta comando remoto e saída de dados",
    "tipo": "Contém"
   },
   {
    "id": "REC-04",
    "ancora": "proteger-a-aplicação-vulnerável-com-um-proxy-reverso",
    "grupo": "Perímetro de rede",
    "titulo": "Proteger a aplicação vulnerável com um proxy reverso",
    "link": "docs/recomendacoes-para-incidentes.md#proteger-a-aplicação-vulnerável-com-um-proxy-reverso",
    "corpo": "**Quando usar.** A falha explorada está em uma aplicação que não será corrigida no tempo do incidente: legado que ninguém mais atualiza, versão sem suporte, correção que depende de fornecedor ou que ainda está em teste. E tirar a aplicação do ar não é uma opção.\n\n**O que fazer.** Colocar um proxy reverso entre os clientes e a aplicação e negar nele as requisições que alcançam a falha, registrando o que for negado. É uma correção virtual: a aplicação continua vulnerável, mas a falha deixa de ser alcançável por aquele caminho.\n\n- **Aproveitar o que já existe.** Se já há um Apache httpd à frente da aplicação, como o balanceador do JBoss EAP, a regra entra nele, sem servidor novo. O Apache httpd do RHEL e o do Red Hat JBoss Core Services trazem o `mod_proxy`, o `mod_rewrite` e o ModSecurity (no RHEL, pacotes `mod_security` e `mod_security_crs`).\n- **Fazer do proxy o único caminho.** A aplicação passa a aceitar conexões apenas do proxy, pelo firewall do host ([LS-RHEL-008](catalogo/rhel/LS-RHEL-008-firewalld-somente-o-necessario.md)) ou, no OpenShift, por `NetworkPolicy` ([LS-OCP-002](catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)). Sem isso, quem conhece o endereço da aplicação contorna o proxy.\n- **Analisar o payload do ataque antes de escrever a regra.** Copie dos logs as requisições do ataque: o log de acesso do proxy ou do roteador do OpenShift ([LS-OCP-003](catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md)), os logs do JBoss ([LS-JBOSS-004](catalogo/jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md)) e, quando a falha está no corpo da requisição, o log de auditoria do ModSecurity, que guarda o corpo. Compare com requisições legítimas ao mesmo caminho e procure o que só o ataque tem: o caminho, o método, o nome de um parâmetro, um cabeçalho, o tipo de conteúdo ou um trecho do corpo. A regra fica melhor quando nega essa característica estável, e não o texto exato do payload, que o invasor troca com facilidade. Procure a mesma característica nos logs antigos: ela mostra desde quando a falha vem sendo explorada e de quais origens. Para conferir a regra, envie uma requisição inofensiva com a mesma característica, e nunca o payload. No OpenShift, com o [proxy de emergência](proxy-de-emergencia/README.md), a regra entra pelo ConfigMap de regras adicionais.\n- **Começar pela regra mais simples.** Negar o caminho, o método ou o parâmetro vulnerável. Se a parte vulnerável não é usada (console esquecido, tela de administração, funcionalidade aposentada), negar por inteiro: uma regra de `mod_rewrite` ou de acesso por caminho resolve.\n- **Inspecionar o conteúdo só quando for preciso.** Se a falha está em uma funcionalidade em uso e depende do conteúdo da requisição (corpo, cabeçalhos, parâmetros), usar o ModSecurity com uma regra específica para a falha. O conjunto de regras genéricas (`mod_security_crs`) é complemento, não substituto. Enquanto não se sabe qual requisição alcança a falha, o [LS-GER-003](catalogo/geral/LS-GER-003-filtro-de-conteudo-com-modsecurity.md), opcional, traz um filtro genérico para POST com conteúdo parecido com comandos de shell.\n- **Observar antes de bloquear, se o tempo permitir.** O ModSecurity tem um modo que só registra (`SecRuleEngine DetectionOnly`), útil para medir os falsos positivos antes de negar.\n- **Mandar os logs para o destino central.** O log de acesso e o log de auditoria do proxy seguem para o syslog central ([LS-RHEL-002](catalogo/rhel/LS-RHEL-002-syslog-central.md)). As requisições negadas mostram quem continua tentando; a mesma busca nos logs antigos mostra desde quando a falha vem sendo explorada.\n- **No OpenShift,** o proxy é um `Deployment` posto entre o `Service` da aplicação e os pods dela. O [proxy de emergência](proxy-de-emergencia/README.md) do projeto faz isso com um comando, em um namespace ou em uma lista deles, e desfaz com outro: troca só o seletor do `Service`, sem reiniciar a aplicação. Está em rascunho: foi testado em um único cluster de laboratório. Há também o [Emergency Shield](docs/emergency-shield.md), de acesso restrito.\n\n**Cuidados.**\n\n- **Não corrige a falha.** A aplicação continua vulnerável para quem a alcança por outro caminho: um vizinho já comprometido, a rede interna, uma segunda rota esquecida.\n- **Não remove quem já entrou.** Se a falha já foi explorada, o servidor é tratado como comprometido: [isolar](docs/recomendacoes-para-incidentes.md#isolar-o-componente-suspeito-sem-desligá-lo), [preservar evidências](docs/recomendacoes-para-incidentes.md#preservar-evidências-antes-de-limpar) e [trocar credenciais](docs/recomendacoes-para-incidentes.md#trocar-credenciais-na-ordem-certa) continuam necessários.\n- **Regra que reconhece o ataque pode ser contornada.** Variações de codificação e de formato escapam de padrões de texto. Negar o caminho inteiro é mais confiável do que tentar distinguir a requisição maliciosa da legítima.\n- **Falsos positivos.** Regras genéricas bloqueiam uso legítimo, sobretudo em aplicações antigas. Tenha um canal para o usuário reclamar e registre cada exceção criada.\n- **TLS e endereço de origem mudam.** Para inspecionar, o proxy precisa terminar o TLS, e o certificado e a chave passam a existir nele. A aplicação passa a ver o endereço do proxy, não o do cliente: logs e regras por endereço na aplicação precisam considerar isso.\n- **O proxy é mais um componente exposto.** Precisa de atualização, de logs e de capacidade para o tráfego, e a aplicação fica indisponível se ele cair.\n- **O payload é evidência, e pode ser código malicioso.** Não abra em navegador, não execute e não cole em ferramentas on-line. Guarde junto com as demais evidências, com acesso restrito: ele pode conter credenciais e dados pessoais enviados pelo invasor ou pelos usuários.\n- **Correção virtual tende a virar definitiva.** Sem prazo e sem dono, a aplicação fica vulnerável para sempre atrás de uma regra que ninguém lembra por que existe.\n\n**Como desfazer.** Remover a regra, ou devolver o tráfego ao caminho direto, depois que a aplicação for corrigida, migrada ou aposentada, e depois de conferir a correção. Se o proxy for ficar, deixa de ser medida de emergência: registre o motivo, o dono e a data de revisão de cada regra, e siga o controle permanente equivalente, o [LS-GER-002](catalogo/geral/LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md).",
    "curto": "Proxy reverso à frente da aplicação vulnerável",
    "efeito": "A falha conhecida deixa de ser alcançável enquanto a correção não vem",
    "tipo": "Contém"
   },
   {
    "id": "REC-05",
    "ancora": "isolar-o-componente-suspeito-sem-desligá-lo",
    "grupo": "Contenção e evidências",
    "titulo": "Isolar o componente suspeito sem desligá-lo",
    "link": "docs/recomendacoes-para-incidentes.md#isolar-o-componente-suspeito-sem-desligá-lo",
    "corpo": "**Quando usar.** Um servidor, pod ou nó está sob suspeita e ainda não foi investigado.\n\n**O que fazer.** Cortar a comunicação do componente com o restante do ambiente e mantê-lo ligado. Desligar ou reinstalar apaga o conteúdo da memória e os processos em execução, que costumam ser a melhor evidência.\n\n- **Servidor RHEL ou JBoss EAP:** mover para uma rede de quarentena ou negar o tráfego no firewall ou no grupo de segurança, mantendo apenas o acesso da equipe de resposta.\n- **OpenShift:** isolar o namespace com uma `NetworkPolicy` de negação (ver [LS-OCP-002](catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)) e impedir novos agendamentos no nó suspeito (`oc adm cordon`). Apagar o pod destrói a evidência; prefira retirá-lo do tráfego e preservá-lo para análise.\n\n**Cuidados.** O isolamento derruba o serviço que o componente presta. A decisão entre disponibilidade e contenção é do negócio e precisa de um responsável definido.\n\n**Como desfazer.** Devolver o componente à rede original somente depois da análise e, de preferência, depois de reconstruí-lo a partir de fonte confiável.",
    "curto": "Isolar sem desligar",
    "efeito": "O componente suspeito para de alcançar os vizinhos e a evidência é mantida",
    "tipo": "Contém"
   },
   {
    "id": "REC-06",
    "ancora": "preservar-evidências-antes-de-limpar",
    "grupo": "Contenção e evidências",
    "titulo": "Preservar evidências antes de limpar",
    "link": "docs/recomendacoes-para-incidentes.md#preservar-evidências-antes-de-limpar",
    "corpo": "**Quando usar.** Antes de qualquer reinício, reinstalação, restauração de backup ou remoção de arquivos suspeitos.\n\n**O que fazer.**\n\n- Confirmar que os logs do componente já estão no destino central; se não estiverem, copiá-los para fora do host. Ver [LS-RHEL-002](catalogo/rhel/LS-RHEL-002-syslog-central.md), [LS-OCP-003](catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md) e [LS-JBOSS-004](catalogo/jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md).\n- Tirar um snapshot da máquina virtual ou do disco.\n- Aumentar a retenção dos logs no destino central enquanto durar a investigação, para que a rotação normal não apague o período de interesse.\n- Anotar horários no mesmo fuso em todos os registros.\n\n**Cuidados.** Snapshots e cópias de log contêm dados sensíveis e credenciais: guardar com acesso restrito e prazo de descarte.\n\n**Como desfazer.** Descartar as cópias ao final do prazo de retenção definido para o incidente.",
    "curto": "Preservar evidências",
    "efeito": "A investigação continua possível depois da limpeza",
    "tipo": "—"
   },
   {
    "id": "REC-07",
    "ancora": "trocar-credenciais-na-ordem-certa",
    "grupo": "Identidades e credenciais",
    "titulo": "Trocar credenciais na ordem certa",
    "link": "docs/recomendacoes-para-incidentes.md#trocar-credenciais-na-ordem-certa",
    "corpo": "**Quando usar.** Um componente comprometido tinha acesso a credenciais: senhas de datasource, chaves SSH, tokens de service account, credenciais guardadas no Ansible Automation Platform.\n\n**O que fazer.**\n\n1. **Conter primeiro.** Trocar a senha enquanto o invasor ainda lê o arquivo de configuração só entrega a senha nova.\n2. **Listar o que o componente alcançava.** Tudo o que estava legível para o processo ou usuário comprometido deve ser tratado como exposto, mesmo sem prova de uso.\n3. **Começar pelas credenciais de maior alcance:** contas administrativas, chaves de automação que entram em muitos servidores (ver [LS-AAP-001](catalogo/aap/LS-AAP-001-chave-de-automacao-restrita.md)), contas de serviço compartilhadas.\n4. **Encerrar sessões e tokens ativos**, não apenas trocar a senha: uma sessão aberta continua valendo depois da troca.\n\n**Cuidados.** Troca de credencial compartilhada derruba todos os sistemas que a usam. Mapear os consumidores antes e trocar de forma coordenada.\n\n**Como desfazer.** Não se desfaz: uma credencial exposta não volta a ser confiável.",
    "curto": "Trocar credenciais na ordem certa",
    "efeito": "Credenciais expostas deixam de valer",
    "tipo": "Contém"
   },
   {
    "id": "REC-08",
    "ancora": "desenhar-a-topologia-dos-ativos-envolvidos",
    "grupo": "Organização da resposta",
    "titulo": "Desenhar a topologia dos ativos envolvidos",
    "link": "docs/recomendacoes-para-incidentes.md#desenhar-a-topologia-dos-ativos-envolvidos",
    "corpo": "**Quando usar.** Logo no início, assim que houver um primeiro ativo confirmado ou suspeito. Sem um desenho, cada pessoa da equipe trabalha com um mapa diferente na cabeça, e as medidas de contenção são aplicadas no lugar errado ou deixam um caminho aberto.\n\n**O que fazer.** Desenhar apenas o que interessa ao incidente, não a rede inteira:\n\n- **os ativos confirmados e os suspeitos**, com marcação diferente para cada situação;\n- **o que cada um alcança**: bancos de dados, outros servidores, plano de controle do cluster, interfaces de gerenciamento, internet;\n- **o que alcança cada um**: por onde o invasor pode ter entrado e por onde a administração e a automação chegam;\n- **os pontos de bloqueio disponíveis** em cada caminho: firewall de borda, firewall entre segmentos, firewall do host, `NetworkPolicy`;\n- **as credenciais que atravessam o desenho**: chaves de automação, contas de serviço e senhas de datasource ligam ativos que a rede não liga;\n- **para onde vão os logs** de cada ativo.\n\nO desenho não precisa ser bonito: quadro branco fotografado ou um diagrama Mermaid como o do exemplo servem. Precisa ter data e hora e ser atualizado a cada descoberta, guardando as versões anteriores junto da linha do tempo.\n\n```mermaid\nflowchart LR\n    internet([\"Internet\"])\n    borda[\"Firewall de borda\"]\n\n    subgraph dmz[\"Segmento de aplicação\"]\n        jboss[\"JBoss EAP legado: COMPROMETIDO\"]\n        app2[\"Servidor de aplicação vizinho: SUSPEITO\"]\n    end\n\n    subgraph dados[\"Segmento de dados\"]\n        db[(\"Banco de dados da aplicação\")]\n    end\n\n    subgraph adm[\"Rede administrativa\"]\n        aap[\"Ansible Automation Platform\"]\n        syslog[\"Syslog central\"]\n    end\n\n    internet --> borda --> jboss\n    jboss -->|\"datasource\"| db\n    jboss -. \"SSH observado nos logs\" .-> app2\n    aap -->|\"chave de automação\"| jboss\n    aap -->|\"chave de automação\"| app2\n    jboss ==>|\"logs\"| syslog\n    app2 ==>|\"logs\"| syslog\n```\n\nLinhas contínuas são caminhos legítimos, tracejadas são movimentações observadas ou suspeitas e grossas são o envio de logs.\n\n**Cuidados.**\n\n- **O desenho é informação sensível.** Mostra exatamente o que está exposto: guardar fora do ambiente afetado e com acesso restrito à equipe de resposta.\n- **Desenhar o que se observa, não o que a documentação diz.** Diagramas de arquitetura antigos costumam estar desatualizados; conferir os caminhos com as regras de firewall e os logs reais.\n- **Separar fato de hipótese.** Um ativo marcado como comprometido sem evidência desvia a investigação; um marcado como limpo sem verificação é pior.\n- **Não publicar com dados reais.** Em relatos e contribuições para este projeto, trocar endereços e nomes por valores de exemplo.\n\n**Como desfazer.** Não há o que desfazer. Ao encerrar o incidente, a versão final vai para o relatório e as cópias de trabalho são descartadas. Os caminhos que apareceram no desenho e não deveriam existir são os candidatos a controle do [catálogo](catalogo/INDICE.md).",
    "curto": "Desenhar a topologia dos ativos envolvidos",
    "efeito": "Todos enxergam o mesmo mapa: o que foi atingido, o que está ao alcance e onde bloquear",
    "tipo": "—"
   },
   {
    "id": "REC-09",
    "ancora": "organizar-a-resposta",
    "grupo": "Organização da resposta",
    "titulo": "Organizar a resposta",
    "link": "docs/recomendacoes-para-incidentes.md#organizar-a-resposta",
    "corpo": "- **Um responsável pelo incidente**, com autoridade para decidir entre manter o serviço no ar e conter.\n- **Linha do tempo única**, com cada ação tomada, por quem e a que horas. É o que permite desfazer as medidas de emergência depois.\n- **Canal de comunicação fora do ambiente afetado.** Se o e-mail ou o chat corporativo podem estar comprometidos, a coordenação precisa de outro meio.\n- **Congelar mudanças não relacionadas.** Implantações e manutenções durante o incidente confundem a investigação e escondem o que o invasor fez.\n- **Obrigações de comunicação.** Envolver cedo as áreas jurídica e de privacidade: incidentes com dados pessoais podem exigir comunicação a autoridades e titulares em prazo definido.",
    "curto": "Organizar a resposta",
    "efeito": "Decisões registradas e comunicação fora do ambiente afetado",
    "tipo": "—"
   },
   {
    "id": "REC-10",
    "ancora": "encerrar-o-incidente",
    "grupo": "Organização da resposta",
    "titulo": "Encerrar o incidente",
    "link": "docs/recomendacoes-para-incidentes.md#encerrar-o-incidente",
    "corpo": "Para cada medida de emergência registrada na linha do tempo, decidir explicitamente:\n\n- **vira permanente**, e então passa a ser tratada como controle, com avaliação, validação e reversão (procure o equivalente no [catálogo](catalogo/INDICE.md) ou proponha um novo controle); ou\n- **é removida**, com data e responsável.\n\nDepois, rodar as avaliações do catálogo nos componentes envolvidos: o caminho que o invasor percorreu indica quais controles de contenção faltavam.",
    "curto": "Encerrar o incidente",
    "efeito": "Medidas temporárias viram controle permanente ou são removidas",
    "tipo": "—"
   }
  ]
 },
 "crise": {
  "arquivo": "docs/guia-de-crise.md",
  "como_usar": "1. **Abra o guia no primeiro sinal**, mesmo que ainda seja só suspeita. Fechar um alarme falso custa pouco; começar a registrar tarde custa a linha do tempo.\n2. **Uma pessoa registra.** Quem investiga e quem bloqueia não deve parar para escrever.\n3. **Use quatro situações:** `pendente`, `em andamento`, `feito` ou `não se aplica`. \"Não se aplica\" também é uma decisão, e merece uma linha dizendo por quê. O que não se resolve durante a crise não fica como pendente: ganha responsável e prazo e vai para o plano de ação. No Mission Control, é a situação `no plano de ação`.\n4. **Registre fato separado de hipótese, com horário** e sempre no mesmo fuso.\n5. **As seções não são fases estanques.** A contenção não espera o levantamento terminar: levantamento, coleta de evidências e bloqueios andam juntos. A única ordem que não se inverte é conter antes de limpar.\n6. **Use o guia fora do ambiente afetado.** Se o Mission Control está instalado em um cluster que faz parte do incidente, abra a página em modo local em uma estação fora dele, ou use o guia impresso.\n7. **Trate o registro como informação sensível.** Ele mostra o que está exposto: guarde com acesso restrito e não o publique com dados reais.",
  "secoes": [
   {
    "nome": "Abertura da sala de crise",
    "central": "Quem decide, quem faz o quê e por onde a equipe fala?",
    "itens": [
     {
      "id": "CRISE-01",
      "n": 1,
      "verificacao": "Há um responsável pelo incidente, com autoridade para decidir entre manter o serviço no ar e conter?",
      "registrar": "Nome, substituto e como acionar os dois",
      "porque": "Isolar um componente derruba o serviço que ele presta. Sem alguém que decida, a contenção espera uma reunião"
     },
     {
      "id": "CRISE-02",
      "n": 2,
      "verificacao": "Os papéis da sala estão distribuídos?",
      "registrar": "Quem investiga, quem aplica os bloqueios, quem fala com as outras áreas e quem registra",
      "porque": "Com todos investigando, ninguém contém e ninguém registra"
     },
     {
      "id": "CRISE-03",
      "n": 3,
      "verificacao": "O canal de comunicação da equipe está fora do ambiente afetado?",
      "registrar": "Qual canal está em uso e quem tem acesso a ele",
      "porque": "Se o e-mail ou o chat corporativo podem estar comprometidos, o invasor acompanha a resposta"
     },
     {
      "id": "CRISE-04",
      "n": 4,
      "verificacao": "Existe uma linha do tempo única, com uma pessoa responsável por mantê-la?",
      "registrar": "Onde ela fica. Cada ação entra com hora, autor e motivo",
      "porque": "É o que permite desfazer as medidas de emergência depois, e separar o que a equipe fez do que o invasor fez"
     },
     {
      "id": "CRISE-05",
      "n": 5,
      "verificacao": "As mudanças não relacionadas ao incidente foram congeladas?",
      "registrar": "Quem avisou as equipes e desde quando vale",
      "porque": "Implantações e manutenções durante o incidente confundem a investigação e escondem o que o invasor fez"
     },
     {
      "id": "CRISE-06",
      "n": 6,
      "verificacao": "As áreas jurídica, de privacidade e de comunicação foram avisadas?",
      "registrar": "Quem foi avisado e a que horas",
      "porque": "Incidentes com dados pessoais podem exigir comunicação a autoridades e titulares, com prazo. Quem conhece o prazo precisa saber cedo"
     }
    ]
   },
   {
    "nome": "Levantamento do incidente",
    "central": "O que aconteceu, por onde entrou e até onde chegou?",
    "itens": [
     {
      "id": "CRISE-07",
      "n": 7,
      "verificacao": "Quais são as evidências do incidente?",
      "registrar": "Descrição curta do que aconteceu ou do que se suspeita, separando fato de hipótese",
      "porque": "Sem uma descrição comum, cada pessoa da sala trabalha em um incidente diferente"
     },
     {
      "id": "CRISE-08",
      "n": 8,
      "verificacao": "Como e quando o incidente foi percebido?",
      "registrar": "Alerta, relato de usuário ou aviso de terceiro. Horário do primeiro sinal e do evento mais antigo já encontrado",
      "porque": "A distância entre os dois horários mostra por quanto tempo o invasor agiu sem ser visto, e até onde os logs precisam ser lidos"
     },
     {
      "id": "CRISE-09",
      "n": 9,
      "verificacao": "O incidente ainda está em andamento?",
      "registrar": "Atividade observada agora: conexões, processos, logins, mudanças de configuração",
      "porque": "Define a urgência da contenção"
     },
     {
      "id": "CRISE-10",
      "n": 10,
      "verificacao": "A origem é conhecida?",
      "registrar": "Endereços de origem, contas usadas e ponto de entrada provável: falha sem correção, credencial vazada ou serviço exposto",
      "porque": "Sem o ponto de entrada, o invasor volta pelo mesmo caminho depois da limpeza"
     },
     {
      "id": "CRISE-11",
      "n": 11,
      "verificacao": "Quais ativos estão envolvidos?",
      "registrar": "Servidores, pods, namespaces, clusters e contas, marcando o que é confirmado e o que é suspeito",
      "porque": "É a lista do que isolar e do que preservar. Ativo marcado como limpo sem verificação é pior do que ativo marcado como suspeito"
     },
     {
      "id": "CRISE-12",
      "n": 12,
      "verificacao": "Houve elevação de privilégio?",
      "registrar": "Indícios de uso de root, de `sudo`, de `cluster-admin`, de contêiner privilegiado ou de administrador do Ansible Automation Platform",
      "porque": "Com privilégio de administrador, os logs locais e a configuração do ativo deixam de ser confiáveis"
     },
     {
      "id": "CRISE-13",
      "n": 13,
      "verificacao": "Quais credenciais estavam ao alcance dos ativos envolvidos?",
      "registrar": "Senhas de datasource, chaves SSH, tokens de service account, Secrets e credenciais guardadas no Ansible Automation Platform",
      "porque": "Tudo o que estava legível para o processo comprometido deve ser tratado como exposto, mesmo sem prova de uso"
     },
     {
      "id": "CRISE-14",
      "n": 14,
      "verificacao": "Para onde o invasor pode ter se movido?",
      "registrar": "Um desenho dos ativos envolvidos: o que cada um alcança, o que alcança cada um e onde é possível bloquear",
      "porque": "[Desenhar a topologia](docs/recomendacoes-para-incidentes.md#desenhar-a-topologia-dos-ativos-envolvidos) evita bloquear no lugar errado ou deixar um caminho aberto"
     },
     {
      "id": "CRISE-15",
      "n": 15,
      "verificacao": "Há indício de acesso a dados ou de saída de dados?",
      "registrar": "Quais dados, se incluem dados pessoais, e o tráfego de saída observado",
      "porque": "Muda as obrigações de comunicação e a prioridade do bloqueio de saída"
     },
     {
      "id": "CRISE-16",
      "n": 16,
      "verificacao": "Qual é o impacto no negócio neste momento?",
      "registrar": "Serviços afetados, usuários atingidos e o que para de funcionar se os ativos forem isolados",
      "porque": "É a informação de que o responsável precisa para decidir entre disponibilidade e contenção"
     }
    ]
   },
   {
    "nome": "Coleta de evidências",
    "central": "O que precisa ser guardado antes que alguém reinicie ou limpe?",
    "itens": [
     {
      "id": "CRISE-17",
      "n": 17,
      "verificacao": "Os logs dos ativos envolvidos estão fora deles?",
      "registrar": "Onde estão. Se não estavam em um destino central, quem copiou, quando e para onde",
      "porque": "Um invasor com privilégio apaga os logs locais. Ver [LS-RHEL-002](catalogo/rhel/LS-RHEL-002-syslog-central.md), [LS-OCP-003](catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md), [LS-OCP-006](catalogo/openshift/LS-OCP-006-auditoria-da-api-fora-do-cluster.md), [LS-JBOSS-004](catalogo/jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md) e [LS-AAP-007](catalogo/aap/LS-AAP-007-logs-e-activity-stream-em-agregador.md)"
     },
     {
      "id": "CRISE-18",
      "n": 18,
      "verificacao": "A retenção dos logs cobre o período do incidente?",
      "registrar": "Retenção atual no destino central e até quando foi ampliada",
      "porque": "A rotação normal apaga o período de interesse enquanto a investigação ainda está em curso"
     },
     {
      "id": "CRISE-19",
      "n": 19,
      "verificacao": "Foi tirado um snapshot do disco ou da máquina virtual antes de qualquer reinício ou limpeza?",
      "registrar": "Ativo, horário e onde a cópia está guardada",
      "porque": "Depois da reinstalação ou da restauração de backup, não há mais o que analisar"
     },
     {
      "id": "CRISE-20",
      "n": 20,
      "verificacao": "O estado em execução foi registrado antes de isolar ou desligar?",
      "registrar": "Processos, conexões de rede, usuários conectados e tarefas agendadas de cada ativo, com horário",
      "porque": "Memória e processos em execução se perdem no reinício e costumam ser a melhor evidência"
     },
     {
      "id": "CRISE-21",
      "n": 21,
      "verificacao": "No OpenShift, os registros do período foram guardados e os pods suspeitos, preservados?",
      "registrar": "Log de auditoria da API, eventos e definição dos workloads suspeitos. O pod é retirado do tráfego, e não apagado",
      "porque": "Apagar o pod destrói a evidência, e os eventos do cluster são guardados por pouco tempo"
     },
     {
      "id": "CRISE-22",
      "n": 22,
      "verificacao": "As evidências estão fora do ambiente afetado, com acesso restrito?",
      "registrar": "Onde estão, quem tem acesso, e quem coletou cada item e quando",
      "porque": "Snapshots e logs contêm dados sensíveis e credenciais. Evidência sem registro de coleta perde valor em uma apuração formal. Ver [Preservar evidências](docs/recomendacoes-para-incidentes.md#preservar-evidências-antes-de-limpar)"
     }
    ]
   },
   {
    "nome": "Bloqueios e contenção",
    "central": "O que o invasor ainda alcança, e onde isso é cortado?",
    "itens": [
     {
      "id": "CRISE-23",
      "n": 23,
      "verificacao": "Os componentes suspeitos foram isolados sem ser desligados?",
      "registrar": "Ativo, como foi isolado e quem aprovou a indisponibilidade",
      "porque": "[Isolar sem desligar](docs/recomendacoes-para-incidentes.md#isolar-o-componente-suspeito-sem-desligá-lo) corta o caminho para os vizinhos e mantém a evidência"
     },
     {
      "id": "CRISE-24",
      "n": 24,
      "verificacao": "As interfaces administrativas expostas à internet foram fechadas?",
      "registrar": "O que estava exposto e o que foi restrito: SSH, consoles de gerenciamento, API e console do OpenShift, interface do Ansible Automation Platform",
      "porque": "[Fechar interfaces administrativas](docs/recomendacoes-para-incidentes.md#fechar-interfaces-administrativas-expostas-à-internet) tira do invasor o caminho mais direto de volta"
     },
     {
      "id": "CRISE-25",
      "n": 25,
      "verificacao": "A saída dos servidores para a internet foi restrita, e as tentativas estão sendo registradas?",
      "registrar": "Segmentos afetados, destinos liberados e onde ficam os registros de bloqueio",
      "porque": "[Restringir a saída](docs/recomendacoes-para-incidentes.md#restringir-a-saída-dos-servidores-para-a-internet) dificulta comando remoto e saída de dados, e as tentativas registradas mostram outros servidores com o mesmo comportamento"
     },
     {
      "id": "CRISE-26",
      "n": 26,
      "verificacao": "A entrada no perímetro foi reduzida ao necessário?",
      "registrar": "Regra aplicada, exceções criadas e data de revisão",
      "porque": "[Aceitar entrada apenas do Brasil](docs/recomendacoes-para-incidentes.md#aceitar-entrada-apenas-do-brasil-no-perímetro) reduz o volume e ganha tempo. Não contém quem já entrou"
     },
     {
      "id": "CRISE-27",
      "n": 27,
      "verificacao": "O payload do ataque foi analisado, e as requisições que o carregam estão bloqueadas no Apache httpd à frente da aplicação?",
      "registrar": "A requisição de ataque copiada dos logs, o que a distingue do uso legítimo (caminho, método, parâmetro, cabeçalho ou trecho do corpo), a regra criada no proxy e o teste que mostra a negação",
      "porque": "Enquanto a falha não é corrigida, a mesma requisição continua funcionando, para o invasor e para quem mais a conhecer. Ver [Proteger a aplicação vulnerável com um proxy reverso](docs/recomendacoes-para-incidentes.md#proteger-a-aplicação-vulnerável-com-um-proxy-reverso) e [LS-GER-002](catalogo/geral/LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md)"
     },
     {
      "id": "CRISE-28",
      "n": 28,
      "verificacao": "As contas e as sessões suspeitas foram bloqueadas?",
      "registrar": "Contas bloqueadas, sessões e tokens encerrados, e a que horas",
      "porque": "Uma sessão aberta continua valendo depois do bloqueio da conta ou da troca da senha"
     },
     {
      "id": "CRISE-29",
      "n": 29,
      "verificacao": "Cada bloqueio foi registrado com dono, prazo e forma de desfazer?",
      "registrar": "Uma entrada na linha do tempo por bloqueio",
      "porque": "Medida de emergência sem prazo vira configuração permanente que ninguém sabe explicar"
     },
     {
      "id": "CRISE-30",
      "n": 30,
      "verificacao": "A contenção foi conferida?",
      "registrar": "O teste que mostra que o ativo isolado não alcança mais os vizinhos, e o horário da última atividade suspeita observada",
      "porque": "Bloqueio aplicado no lugar errado dá a sensação de contenção com o caminho ainda aberto"
     }
    ]
   },
   {
    "nome": "Erradicação e credenciais",
    "central": "Por onde ele entrou e o que deixou para voltar?",
    "itens": [
     {
      "id": "CRISE-31",
      "n": 31,
      "verificacao": "O ponto de entrada foi fechado?",
      "registrar": "Falha corrigida, serviço retirado ou caminho contido, e como isso foi conferido",
      "porque": "Sem isso, o invasor volta pelo mesmo caminho. Se a correção não sai a tempo, [um proxy reverso à frente da aplicação](docs/recomendacoes-para-incidentes.md#proteger-a-aplicação-vulnerável-com-um-proxy-reverso) nega as requisições que alcançam a falha"
     },
     {
      "id": "CRISE-32",
      "n": 32,
      "verificacao": "As credenciais ao alcance foram trocadas, depois da contenção e começando pelas de maior alcance?",
      "registrar": "Lista das credenciais, ordem da troca e sessões encerradas",
      "porque": "[Trocar credenciais na ordem certa](docs/recomendacoes-para-incidentes.md#trocar-credenciais-na-ordem-certa): trocar a senha enquanto o invasor ainda lê o arquivo só entrega a senha nova"
     },
     {
      "id": "CRISE-33",
      "n": 33,
      "verificacao": "Foi procurado o que o invasor deixou para voltar?",
      "registrar": "Contas e chaves SSH novas, tarefas agendadas, regras de `sudo`, permissões e service accounts criadas no cluster, workloads desconhecidos e alterações em projetos e credenciais do Ansible Automation Platform",
      "porque": "Um acesso esquecido desfaz todo o trabalho de contenção"
     },
     {
      "id": "CRISE-34",
      "n": 34,
      "verificacao": "Os componentes comprometidos serão reconstruídos a partir de fonte confiável?",
      "registrar": "De onde vem a reconstrução: imagem, automação ou mídia de instalação, e quem conferiu a origem",
      "porque": "Não há como provar que um sistema invadido com privilégio de administrador foi limpo por completo"
     }
    ]
   },
   {
    "nome": "Voltar os serviços com segurança",
    "central": "O que precisa ser verdade para o serviço voltar?",
    "itens": [
     {
      "id": "CRISE-35",
      "n": 35,
      "verificacao": "O critério para voltar está definido e foi aprovado pelo responsável pelo incidente?",
      "registrar": "O que precisa ser verdade para o serviço voltar, e quem aprovou",
      "porque": "Sob pressão, o serviço volta antes de o caminho estar fechado"
     },
     {
      "id": "CRISE-36",
      "n": 36,
      "verificacao": "O backup usado é anterior ao comprometimento e foi conferido?",
      "registrar": "Data do backup, data do evento mais antigo encontrado e como a cópia foi conferida",
      "porque": "Restaurar um backup já comprometido devolve o acesso ao invasor"
     },
     {
      "id": "CRISE-37",
      "n": 37,
      "verificacao": "O caminho usado pelo invasor está fechado nos componentes que voltam?",
      "registrar": "Correção ou controle aplicado, e a avaliação que confirma",
      "porque": "Um componente reconstruído igual ao anterior tem a mesma falha. Procure o controle correspondente no [catálogo](catalogo/INDICE.md)"
     },
     {
      "id": "CRISE-38",
      "n": 38,
      "verificacao": "O retorno é gradual e com monitoramento reforçado?",
      "registrar": "Ordem de retorno, quem acompanha os logs e os alertas, e por quanto tempo",
      "porque": "Os primeiros dias depois do retorno mostram se sobrou algum acesso"
     },
     {
      "id": "CRISE-39",
      "n": 39,
      "verificacao": "As partes interessadas foram comunicadas?",
      "registrar": "Usuários, áreas de negócio e, quando exigido, autoridades e titulares de dados, com data",
      "porque": "As obrigações de comunicação podem ter prazo: confirme com a área jurídica"
     }
    ]
   },
   {
    "nome": "Encerramento",
    "central": "O que fica permanente, o que é removido e o que se aprende?",
    "itens": [
     {
      "id": "CRISE-40",
      "n": 40,
      "verificacao": "Cada medida de emergência foi tornada permanente ou removida?",
      "registrar": "A decisão, a data e o responsável, medida por medida",
      "porque": "Ver [Encerrar o incidente](docs/recomendacoes-para-incidentes.md#encerrar-o-incidente): a medida que fica passa a ser tratada como controle"
     },
     {
      "id": "CRISE-41",
      "n": 41,
      "verificacao": "O destino das evidências foi definido?",
      "registrar": "Prazo de retenção, responsável pela guarda e data de descarte",
      "porque": "Cópias de disco e de log esquecidas guardam credenciais e dados sensíveis sem dono"
     },
     {
      "id": "CRISE-42",
      "n": 42,
      "verificacao": "O relatório do incidente foi escrito?",
      "registrar": "Linha do tempo, causa, impacto e ações, cada uma com responsável e prazo",
      "porque": "É o que transforma o caminho percorrido pelo invasor em controle permanente"
     },
     {
      "id": "CRISE-43",
      "n": 43,
      "verificacao": "As avaliações do catálogo foram rodadas nos componentes envolvidos?",
      "registrar": "Controles avaliados e lacunas levadas ao plano de ação",
      "porque": "O caminho que o invasor percorreu indica quais controles de contenção e de detecção faltavam"
     }
    ]
   }
  ]
 },
 "mitigacao": {
  "arquivo": "docs/cves-criticas.md",
  "pagina": "docs/mitigacao-imediata.md",
  "lista_url": "https://raw.githubusercontent.com/LucianoRed/lateralshield/main/mission-control/cves-criticas.json",
  "gerada": "2026-12-23",
  "janela_dias": 60,
  "nota_minima": 9.5,
  "como_usar": "Para cada CVE da lista:\n\n1. **O ambiente tem o produto e o componente?** Se não tem, registre \"não se aplica\", com a evidência. Não ter o pacote instalado é uma evidência; \"achamos que não usamos\" não é.\n2. **Há correção publicada para a versão em uso?** Aplique, em homologação e depois em produção, pelo procedimento de atualização do produto.\n3. **Não há correção, ou ela não pode ser aplicada agora?** Aplique a mitigação indicada pela Red Hat na página da CVE e reduza o alcance com os controles do catálogo. Registre \"mitigado\": a falha continua lá.\n4. **Registre** a situação, o responsável e o prazo no Mission Control, na seção \"Mitigação imediata\". Os filtros por tecnologia, situação, correção e componente ajudam a dividir a lista entre as equipes.\n\n| Situação no ambiente | Quando usar |\n|---|---|\n| Não avaliado | Ninguém verificou ainda |\n| Exposto | O ambiente é afetado e não há correção nem mitigação aplicada |\n| Mitigado | Há uma medida de contorno aplicada, e a correção definitiva ainda falta |\n| Corrigido | A correção foi aplicada e conferida |\n| Não se aplica | O ambiente não tem o produto, a versão ou o componente afetado |\n\nO prazo de cada correção é decisão da organização. O que o pilar exige é que nenhuma CVE da lista fique sem situação, sem responsável e sem data.\n\nQuanto esse prazo pode ser curto depende do que existe antes da CVE aparecer. Três controles do catálogo tratam disso, para que a correção chegue à produção em horas, e não em dias: [LS-OCP-014](catalogo/openshift/LS-OCP-014-imagens-reconstruidas-quando-a-base-e-corrigida.md) reconstrói as imagens das aplicações quando a imagem base é corrigida, [LS-JBOSS-008](catalogo/jboss-eap/LS-JBOSS-008-atualizacao-automatizada-e-ensaiada.md) atualiza o JBoss EAP em rodízio e [LS-RHEL-013](catalogo/rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md) mantém pronta e ensaiada a correção de emergência dos servidores RHEL.\n\nUma CVE que sai da janela de 60 dias sem estar corrigida não deixa de ser um risco. O Mission Control continua mostrando o registro dela, e o lugar de acompanhá-la passa a ser o plano de ação.",
  "sem_correcao": "- **Leia a página da CVE no portal da Red Hat.** Quando existe uma medida de contorno, ela está descrita ali. Não aplique contornos de outras fontes sem conferir com essa página.\n- **Reduza o alcance com o que o catálogo já oferece.** Uma falha em uma aplicação web pode ser filtrada no proxy ([LS-GER-002](catalogo/geral/LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md)). Um servidor que não pode ser corrigido pode ter a entrada e a saída limitadas ([LS-RHEL-008](catalogo/rhel/LS-RHEL-008-firewalld-somente-o-necessario.md), [LS-JBOSS-002](catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md)), e um pod pode ser isolado por `NetworkPolicy` ([LS-OCP-002](catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)).\n- **Garanta que a tentativa seja vista.** Os logs do componente afetado precisam chegar ao destino central ([LS-RHEL-002](catalogo/rhel/LS-RHEL-002-syslog-central.md)).\n- **Dê prazo à mitigação.** Medida de contorno sem data de revisão vira configuração permanente na frente de um sistema que continua vulnerável.\n\nSe a falha já está sendo explorada no ambiente, o assunto deixa de ser mitigação: siga o [guia de crise](docs/guia-de-crise.md) e as [recomendações gerais para incidentes](docs/recomendacoes-para-incidentes.md).",
  "verificar": {
   "rhel": {
    "afetado": "`dnf updateinfo list --cve CVE-AAAA-NNNNN` lista as atualizações pendentes que corrigem a CVE. Saída vazia indica que o pacote não está instalado ou já está corrigido",
    "correcao": "`dnf upgrade --cve CVE-AAAA-NNNNN`, seguido do reinício do serviço ou do servidor quando o componente exigir"
   },
   "openshift": {
    "afetado": "`oc get clusterversion` mostra a versão do cluster. Compare com a versão corrigida informada no advisory",
    "correcao": "Atualização do cluster para uma versão que inclua a correção. `oc adm upgrade`, sem argumentos, mostra as atualizações disponíveis"
   },
   "jboss-eap": {
    "afetado": "Compare a versão e o nível de atualização da instalação com os informados no advisory. Em instalações por pacote RPM, o `dnf updateinfo` acima também se aplica",
    "correcao": "Atualização do EAP pelo método da instalação: pacotes RPM ou a ferramenta de atualização do produto"
   },
   "aap": {
    "afetado": "Compare a versão instalada da plataforma com a do advisory",
    "correcao": "Atualização da plataforma para a versão de manutenção que inclui a correção"
   }
  },
  "cves": [
   {
    "id": "CVE-2026-146213",
    "nota": 9.8,
    "publicada": "2026-12-16",
    "descricao": "kernel: kernel: Out-of-bounds memory write in NVMe over TCP target via header digest enabling",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": [
       "RHSA-2026:120680",
       "RHSA-2026:120186",
       "RHSA-2026:120187",
       "RHSA-2026:121034"
      ]
     },
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4",
       "OpenShift 5"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-146028",
    "nota": 9.8,
    "publicada": "2026-12-16",
    "descricao": "kernel: kernel: Security policy bypass via IPv6 fragment processing flaw",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 10"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 5"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-137554",
    "nota": 9.8,
    "publicada": "2026-12-16",
    "descricao": "389-ds-base: 389-ds-base: dynamic-certificate backend allows unauthenticated modification of the NSS certificate trust store",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 10.2 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:116552",
       "RHSA-2026:116551"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-155150",
    "nota": 9.9,
    "publicada": "2026-12-09",
    "descricao": "openshift4/topology-aware-lifecycle-manager-rhel8-operator: openshift4/topology-aware-lifecycle-manager-rhel9-operator: openshift5/topology-aware-lifecycle-man…",
    "tecnologias": [
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 4.12",
       "OpenShift 4.14",
       "OpenShift 4.16",
       "OpenShift 4.18",
       "OpenShift 4.19",
       "OpenShift 4.20",
       "OpenShift 4.21",
       "OpenShift 4.22",
       "OpenShift 5.0"
      ],
      "advisories": [
       "RHSA-2026:119603",
       "RHSA-2026:119604",
       "RHSA-2026:119742",
       "RHSA-2026:120175",
       "RHSA-2026:120553",
       "RHSA-2026:120180",
       "RHSA-2026:120608",
       "RHSA-2026:120684",
       "RHSA-2026:120864"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-155066",
    "nota": 9.9,
    "publicada": "2026-12-09",
    "descricao": "openshift4/o-cloud-manager-rhel9-operator: openshift5/o-cloud-manager-rhel9-operator: oran-o2ims: potential privilege escalation due to OLMv0 RBAC role aggrega…",
    "tecnologias": [
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 4.22",
       "OpenShift 5.0"
      ],
      "advisories": [
       "RHSA-2026:118210",
       "RHSA-2026:118192"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-151681",
    "nota": 9.9,
    "publicada": "2026-12-09",
    "descricao": "ansible-automation-platform/automation-portal-rhel9-operator: potential privilege escalation due to OLMv0 RBAC role aggregation",
    "tecnologias": [
     "aap"
    ],
    "grupos": [
     {
      "tecnologia": "aap",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "AAP 2"
      ],
      "advisories": []
     },
     {
      "tecnologia": "aap",
      "situacao": "Correção publicada",
      "produtos": [
       "AAP 2.2",
       "AAP 2.3",
       "AAP 2.4",
       "AAP 2.5",
       "AAP 2.6",
       "AAP 2.7"
      ],
      "advisories": [
       "RHSA-2026:118105",
       "RHSA-2026:118088",
       "RHSA-2026:118704",
       "RHSA-2026:118706",
       "RHSA-2026:118847",
       "RHSA-2026:118860"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-147933",
    "nota": 9.6,
    "publicada": "2026-12-09",
    "descricao": "chromium-browser: angle: Buffer overflow in ANGLE",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-147913",
    "nota": 9.6,
    "publicada": "2026-12-09",
    "descricao": "chromium-browser: angle: Use after free in ANGLE",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": [
       "RHSA-2026:115057",
       "RHSA-2026:115008"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-141887",
    "nota": 9.6,
    "publicada": "2026-12-08",
    "descricao": "chromium-browser: angle: Improper state validation in ANGLE",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-141885",
    "nota": 9.6,
    "publicada": "2026-12-08",
    "descricao": "chromium-browser: angle: Buffer overflow in ANGLE",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": [
       "RHSA-2026:115057",
       "RHSA-2026:115008"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-141877",
    "nota": 9.6,
    "publicada": "2026-12-08",
    "descricao": "chromium-browser: skia: Integer overflow in Skia",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": [
       "RHSA-2026:115057",
       "RHSA-2026:115008"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-141847",
    "nota": 9.6,
    "publicada": "2026-12-08",
    "descricao": "chromium-browser: skia: Use after free in Skia",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": [
       "RHSA-2026:115057",
       "RHSA-2026:115008"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-141729",
    "nota": 9.6,
    "publicada": "2026-12-08",
    "descricao": "chromium-browser: angle: Buffer overflow in ANGLE",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-141692",
    "nota": 9.6,
    "publicada": "2026-12-08",
    "descricao": "chromium-browser: angle: Out of bounds write in ANGLE",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": [
       "RHSA-2026:115057",
       "RHSA-2026:115008"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-141691",
    "nota": 9.6,
    "publicada": "2026-12-08",
    "descricao": "chromium-browser: angle: Use after free in ANGLE",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-141373",
    "nota": 9.9,
    "publicada": "2026-12-08",
    "descricao": "operator-framework-olm, k8s.io/client-go: operator-framework-olm: catalog-operator service account token disclosure via crafted owner references",
    "tecnologias": [
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 4.12",
       "OpenShift 4.14",
       "OpenShift 4.16",
       "OpenShift 4.17",
       "OpenShift 4.18",
       "OpenShift 4.19",
       "OpenShift 4.20",
       "OpenShift 4.21",
       "OpenShift 4.22",
       "OpenShift 5.0"
      ],
      "advisories": [
       "RHSA-2026:110674",
       "RHSA-2026:110672",
       "RHSA-2026:110673",
       "RHSA-2026:116567",
       "RHSA-2026:110671",
       "RHSA-2026:108662",
       "RHSA-2026:108661",
       "RHSA-2026:108660",
       "RHSA-2026:108659",
       "RHSA-2026:108005"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-137827",
    "nota": 9.8,
    "publicada": "2026-12-08",
    "descricao": "mod_http2: httpd: mod_http2: race condition in host name lookups can lead to heap corruption and possible RCE",
    "tecnologias": [
     "rhel",
     "jboss-eap"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 10.0 Extended Update Support",
       "RHEL 10.2 Extended Update Support",
       "RHEL 8",
       "RHEL 8.4 Advanced Mission Critical Update Support",
       "RHEL 8.4 Extended Update Support Long-Life Add-On",
       "RHEL 8.6 Advanced Mission Critical Update Support",
       "RHEL 8.6 Extended Update Support Long-Life Add-On",
       "RHEL 8.8 Telecommunications Update Service",
       "RHEL 8.8 Update Services for SAP Solutions",
       "RHEL 9",
       "RHEL 9.2 Update Services for SAP Solutions",
       "RHEL 9.4 Update Services for SAP Solutions",
       "RHEL 9.6 Extended Update Support",
       "RHEL 9.8 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:112930",
       "RHSA-2026:113732",
       "RHSA-2026:113684",
       "RHSA-2026:113680",
       "RHSA-2026:113783",
       "RHSA-2026:113785",
       "RHSA-2026:113768",
       "RHSA-2026:113232",
       "RHSA-2026:113683",
       "RHSA-2026:113681",
       "RHSA-2026:113766",
       "RHSA-2026:113682"
      ]
     },
     {
      "tecnologia": "jboss-eap",
      "situacao": "Correção publicada",
      "produtos": [
       "JBoss Core Services for RHEL 8",
       "JBoss Core Services 2.4.62.SP9"
      ],
      "advisories": [
       "RHSA-2026:115147",
       "RHSA-2026:115150"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-133354",
    "nota": 9.9,
    "publicada": "2026-12-08",
    "descricao": "openshift4/ose-operator-lifecycle-manager: openshift4/ose-operator-lifecycle-manager-rhel9: openshift5/ose-operator-lifecycle-manager-rhel9: rhoai/odh-rhel9-op…",
    "tecnologias": [
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 4.12",
       "OpenShift 4.14",
       "OpenShift 4.16",
       "OpenShift 4.17",
       "OpenShift 4.18",
       "OpenShift 4.19",
       "OpenShift 4.20",
       "OpenShift 4.21",
       "OpenShift 4.22",
       "OpenShift 5.0"
      ],
      "advisories": [
       "RHSA-2026:113735",
       "RHSA-2026:113727",
       "RHSA-2026:115936",
       "RHSA-2026:116567",
       "RHSA-2026:115817",
       "RHSA-2026:113701",
       "RHSA-2026:113687",
       "RHSA-2026:113696",
       "RHSA-2026:113671",
       "RHSA-2026:108005"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-126533",
    "nota": 9.9,
    "publicada": "2026-12-08",
    "descricao": "kubernetes: k8s.io/client-go: kubernetes: kube-controller-manager service account token disclosure via crafted owner references",
    "tecnologias": [
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4",
       "OpenShift 5"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 4.12",
       "OpenShift 4.14",
       "OpenShift 4.16",
       "OpenShift 4.17",
       "OpenShift 4.18",
       "OpenShift 4.19",
       "OpenShift 4.20",
       "OpenShift 4.21",
       "OpenShift 4.22",
       "OpenShift 5.0"
      ],
      "advisories": [
       "RHSA-2026:110674",
       "RHSA-2026:110672",
       "RHSA-2026:110673",
       "RHSA-2026:116567",
       "RHSA-2026:110671",
       "RHSA-2026:108662",
       "RHSA-2026:108661",
       "RHSA-2026:108660",
       "RHSA-2026:108659",
       "RHSA-2026:108005"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-143576",
    "nota": 9.8,
    "publicada": "2026-12-07",
    "descricao": "kernel: kernel: Connection state disruption via improper client port lookup in IPVS",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 7",
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4",
       "OpenShift 5"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-147386",
    "nota": 9.8,
    "publicada": "2026-12-04",
    "descricao": "wasmtime: Cranelift: various jump offsets could overflow at extreme ends of ranges.",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 10"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-147383",
    "nota": 9.8,
    "publicada": "2026-12-04",
    "descricao": "wasmtime: Cranelift spillslot offsets wrap for very large function frames",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 10"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-143289",
    "nota": 9.8,
    "publicada": "2026-12-03",
    "descricao": "kernel: kernel: Denial of Service via improper route query packet handling in multicast routing",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 7",
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4",
       "OpenShift 5"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-99891",
    "nota": 9.8,
    "publicada": "2026-11-30",
    "descricao": "kernel: kernel: ceph: Denial of Service via integer wrap in ceph_mdsmap_decode()",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10"
      ],
      "advisories": [
       "RHSA-2026:120680"
      ]
     },
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 7",
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4",
       "OpenShift 5"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-140094",
    "nota": 9.9,
    "publicada": "2026-11-30",
    "descricao": "openshift-apiserver: OpenShift: unauthorized TemplateInstance spec.requester.groups privilege escalation",
    "tecnologias": [
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4",
       "OpenShift 5"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 4.12",
       "OpenShift 4.14",
       "OpenShift 4.16",
       "OpenShift 4.17",
       "OpenShift 4.18",
       "OpenShift 4.19",
       "OpenShift 4.20",
       "OpenShift 4.21",
       "OpenShift 4.22",
       "OpenShift 5.0"
      ],
      "advisories": [
       "RHSA-2026:113735",
       "RHSA-2026:113727",
       "RHSA-2026:115936",
       "RHSA-2026:116567",
       "RHSA-2026:115817",
       "RHSA-2026:113701",
       "RHSA-2026:113687",
       "RHSA-2026:113696",
       "RHSA-2026:113671",
       "RHSA-2026:113676"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-139768",
    "nota": 9.8,
    "publicada": "2026-11-30",
    "descricao": "kernel: kernel: dlm: buffer overflow via negative length in dlm_search_rsb_tree",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 7",
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4",
       "OpenShift 5"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-139559",
    "nota": 9.8,
    "publicada": "2026-11-30",
    "descricao": "kernel: kernel: denial of service via crafted extension headers in IPv6 segment routing",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4",
       "OpenShift 5"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-139120",
    "nota": 9.8,
    "publicada": "2026-11-30",
    "descricao": "kernel: kernel: arbitrary code execution via race condition in blk-mq queue initialization",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 10.0 Extended Update Support",
       "RHEL 10.2 Extended Update Support",
       "RHEL 7 Extended Lifecycle Support",
       "RHEL 8.4 Advanced Mission Critical Update Support",
       "RHEL 8.4 Extended Update Support Long-Life Add-On",
       "RHEL 8.6 Advanced Mission Critical Update Support",
       "RHEL 8.6 Extended Update Support Long-Life Add-On",
       "RHEL 8.8 Telecommunications Update Service",
       "RHEL 8.8 Update Services for SAP Solutions",
       "RHEL 9",
       "RHEL 9.2 Update Services for SAP Solutions",
       "RHEL 9.4 Update Services for SAP Solutions",
       "RHEL 9.6 Extended Update Support",
       "RHEL 9.8 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:120680",
       "RHSA-2026:115933",
       "RHSA-2026:115014",
       "RHSA-2026:121394",
       "RHSA-2026:121396",
       "RHSA-2026:112703",
       "RHSA-2026:121398",
       "RHSA-2026:121298",
       "RHSA-2026:121034",
       "RHSA-2026:113779",
       "RHSA-2026:113827",
       "RHSA-2026:111509",
       "RHSA-2026:113830",
       "RHSA-2026:113828"
      ]
     },
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 8"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4",
       "OpenShift 5"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 4.14",
       "OpenShift 4.16",
       "OpenShift 4.17",
       "OpenShift 4.18",
       "OpenShift 4.19",
       "OpenShift 4.20",
       "OpenShift 4.21",
       "OpenShift 4.22",
       "OpenShift 5.0"
      ],
      "advisories": [
       "RHSA-2026:113726",
       "RHSA-2026:115935",
       "RHSA-2026:116565",
       "RHSA-2026:115812",
       "RHSA-2026:115060",
       "RHSA-2026:115054",
       "RHSA-2026:115044",
       "RHSA-2026:115013",
       "RHSA-2026:115074"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-115422",
    "nota": 9.8,
    "publicada": "2026-11-30",
    "descricao": "389-ds-base: 389-ds-base: VLV response metadata exposes protected LDAP attribute values",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 10.0 Extended Update Support",
       "RHEL 10.2 Extended Update Support",
       "RHEL 7 Extended Lifecycle Support",
       "RHEL 8",
       "RHEL 8.4 Advanced Mission Critical Update Support",
       "RHEL 8.4 Extended Update Support Long-Life Add-On",
       "RHEL 8.6 Advanced Mission Critical Update Support",
       "RHEL 8.6 Extended Update Support Long-Life Add-On",
       "RHEL 8.8 Telecommunications Update Service",
       "RHEL 8.8 Update Services for SAP Solutions",
       "RHEL 9",
       "RHEL 9.2 Update Services for SAP Solutions",
       "RHEL 9.4 Update Services for SAP Solutions",
       "RHEL 9.6 Extended Update Support",
       "RHEL 9.8 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:105345",
       "RHSA-2026:105336",
       "RHSA-2026:105343",
       "RHSA-2026:105342",
       "RHSA-2026:105341",
       "RHSA-2026:105337",
       "RHSA-2026:105335",
       "RHSA-2026:105340",
       "RHSA-2026:105344",
       "RHSA-2026:105334",
       "RHSA-2026:105697",
       "RHSA-2026:105698",
       "RHSA-2026:105346"
      ]
     },
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-108122",
    "nota": 9.8,
    "publicada": "2026-11-30",
    "descricao": "freeipa: freeipa: predictable all-zero NT hash accepted for Samba pass-the-hash authentication when NTHash generation is disabled",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 9"
      ],
      "advisories": [
       "RHSA-2026:105882",
       "RHSA-2026:105881"
      ]
     },
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 8"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-100017",
    "nota": 9.8,
    "publicada": "2026-11-30",
    "descricao": "kernel: kernel: Denial of Service via improper packet aggregation in Generic Receive Offload",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 10"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 5"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-136411",
    "nota": 9.8,
    "publicada": "2026-11-24",
    "descricao": "busybox: BusyBox through 1.38.0 tftpd Absolute Path Traversal via networking/tftp.c",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-116032",
    "nota": 9.8,
    "publicada": "2026-11-23",
    "descricao": "mod_perl: Apache Perl: Stack buffer overflow in Apache2::Module::loaded()",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-132825",
    "nota": 9.8,
    "publicada": "2026-11-19",
    "descricao": "ruby: ruby: Heap-based buffer overflow via string case conversion",
    "tecnologias": [
     "rhel",
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 10.0 Extended Update Support",
       "RHEL 10.2 Extended Update Support",
       "RHEL 8",
       "RHEL 8.4 Advanced Mission Critical Update Support",
       "RHEL 8.4 Extended Update Support Long-Life Add-On",
       "RHEL 8.6 Advanced Mission Critical Update Support",
       "RHEL 8.6 Extended Update Support Long-Life Add-On",
       "RHEL 8.8 Telecommunications Update Service",
       "RHEL 8.8 Update Services for SAP Solutions",
       "RHEL 9",
       "RHEL 9.2 Update Services for SAP Solutions",
       "RHEL 9.4 Update Services for SAP Solutions",
       "RHEL 9.6 Extended Update Support",
       "RHEL 9.8 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:102714",
       "RHSA-2026:102715",
       "RHSA-2026:103851",
       "RHSA-2026:103790",
       "RHSA-2026:104034",
       "RHSA-2026:102909",
       "RHSA-2026:102928",
       "RHSA-2026:103846",
       "RHSA-2026:103842",
       "RHSA-2026:103843",
       "RHSA-2026:102854",
       "RHSA-2026:102869",
       "RHSA-2026:102883",
       "RHSA-2026:104037",
       "RHSA-2026:103805",
       "RHSA-2026:104036",
       "RHSA-2026:103850",
       "RHSA-2026:104038",
       "RHSA-2026:103804",
       "RHSA-2026:103943",
       "RHSA-2026:104035"
      ]
     },
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 4.19",
       "OpenShift 4.20",
       "OpenShift 4.21",
       "OpenShift 4.22",
       "OpenShift 5.0"
      ],
      "advisories": [
       "RHSA-2026:113700",
       "RHSA-2026:113686",
       "RHSA-2026:113695",
       "RHSA-2026:113670",
       "RHSA-2026:113675"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-131054",
    "nota": 9.6,
    "publicada": "2026-11-17",
    "descricao": "chromium-browser: angle: Out of bounds write in ANGLE",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 8.4 Advanced Mission Critical Update Support",
       "RHEL 8.4 Extended Update Support Long-Life Add-On",
       "RHEL 8.6 Advanced Mission Critical Update Support",
       "RHEL 8.6 Extended Update Support Long-Life Add-On",
       "RHEL 8.8 Telecommunications Update Service",
       "RHEL 8.8 Update Services for SAP Solutions",
       "RHEL 9",
       "RHEL 9.2 Update Services for SAP Solutions",
       "RHEL 9.4 Update Services for SAP Solutions",
       "RHEL 9.6 Extended Update Support",
       "RHEL 9.8 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:102842",
       "RHSA-2026:121437",
       "RHSA-2026:120259",
       "RHSA-2026:120258",
       "RHSA-2026:102841",
       "RHSA-2026:107652",
       "RHSA-2026:107654",
       "RHSA-2026:107653",
       "RHSA-2026:107655"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-114938",
    "nota": 9.8,
    "publicada": "2026-11-17",
    "descricao": "OpenJDK: OpenJDK: remote code execution via memory corruption on x86-64 systems with AVX-512 VBMI",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 10.0 Extended Update Support",
       "RHEL 10.2 Extended Update Support",
       "RHEL 8",
       "RHEL 8.4 Advanced Mission Critical Update Support",
       "RHEL 8.4 Extended Update Support Long-Life Add-On",
       "RHEL 8.6 Advanced Mission Critical Update Support",
       "RHEL 8.6 Extended Update Support Long-Life Add-On",
       "RHEL 8.8 Telecommunications Update Service",
       "RHEL 8.8 Update Services for SAP Solutions",
       "RHEL 9",
       "RHEL 9.2 Update Services for SAP Solutions",
       "RHEL 9.4 Update Services for SAP Solutions",
       "RHEL 9.6 Extended Update Support",
       "RHEL 9.8 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:100568",
       "RHSA-2026:100572",
       "RHSA-2026:100563",
       "RHSA-2026:100567",
       "RHSA-2026:100564",
       "RHSA-2026:100571"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-126846",
    "nota": 9.6,
    "publicada": "2026-11-11",
    "descricao": "chromium-browser: skia: Use after free in Skia",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-119618",
    "nota": 9.8,
    "publicada": "2026-11-11",
    "descricao": "httpd:2.4/mod_http2: mod_http2: httpd: Remote code execution in mod_http2",
    "tecnologias": [
     "rhel",
     "jboss-eap"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10",
       "RHEL 10.0 Extended Update Support",
       "RHEL 10.2 Extended Update Support",
       "RHEL 9",
       "RHEL 9.4 Update Services for SAP Solutions",
       "RHEL 9.6 Extended Update Support",
       "RHEL 9.8 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:98978",
       "RHSA-2026:98953",
       "RHSA-2026:98979",
       "RHSA-2026:98981",
       "RHSA-2026:98968",
       "RHSA-2026:98954",
       "RHSA-2026:98982"
      ]
     },
     {
      "tecnologia": "jboss-eap",
      "situacao": "Correção publicada",
      "produtos": [
       "JBoss Core Services for RHEL 8",
       "JBoss Core Services 2.4.62.SP7"
      ],
      "advisories": [
       "RHSA-2026:100550",
       "RHSA-2026:100552"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-121229",
    "nota": 9.6,
    "publicada": "2026-11-03",
    "descricao": "chromium-browser: angle: Memory corruption in ANGLE",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-118348",
    "nota": 9.6,
    "publicada": "2026-10-27",
    "descricao": "chromium-browser: skia: Improper input validation in Skia",
    "tecnologias": [
     "rhel"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Fora do escopo de suporte",
      "produtos": [
       "RHEL 6",
       "RHEL 7"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 8.4 Advanced Mission Critical Update Support",
       "RHEL 8.4 Extended Update Support Long-Life Add-On",
       "RHEL 8.6 Advanced Mission Critical Update Support",
       "RHEL 8.6 Extended Update Support Long-Life Add-On",
       "RHEL 8.8 Telecommunications Update Service",
       "RHEL 8.8 Update Services for SAP Solutions",
       "RHEL 9",
       "RHEL 9.2 Update Services for SAP Solutions",
       "RHEL 9.4 Update Services for SAP Solutions",
       "RHEL 9.6 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:96080",
       "RHSA-2026:104848",
       "RHSA-2026:104849",
       "RHSA-2026:104850",
       "RHSA-2026:95194",
       "RHSA-2026:98455",
       "RHSA-2026:107652",
       "RHSA-2026:107654",
       "RHSA-2026:107653"
      ]
     }
    ]
   }
  ]
 },
 "shield": {
  "arquivo": "docs/emergency-shield.md",
  "resumo": "O Emergency Shield é uma solução de emergência da equipe do projeto para proteger aplicações no OpenShift contra ataques em andamento, enquanto a correção não sai.",
  "secoes": [
   {
    "titulo": "Resultado em teste",
    "corpo": "**Até 100% dos ataques detectados foram bloqueados**, depois da fase inicial do teste, e a aplicação não foi invadida em mais de 2 horas. Sem a solução, a mesma aplicação vulnerável foi invadida em testes com os mesmos objetivos.\n\nO número vem de um teste de invasão automatizado, feito pela equipe em laboratório em 25/12/2026 e pausado antes do fim. Não é garantia: o resultado depende da aplicação e do ataque."
   },
   {
    "titulo": "Como obter",
    "corpo": "A solução tem acesso restrito. Peça o acesso e as instruções de instalação à equipe do projeto.\n\nEla é uma medida temporária e não substitui a correção da aplicação. Para um filtro permanente, siga o [LS-GER-002](catalogo/geral/LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md)."
   }
  ]
 }
});
