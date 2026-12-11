// Gerado por scripts/mission_control.py a partir de catalogo/ e docs/. Não edite manualmente.
window.LS_DADOS = {
 "aviso": "Gerado por scripts/mission_control.py a partir de catalogo/ e docs/. Não edite manualmente.",
 "repositorio": "https://github.com/LucianoRed/lateralshield",
 "tecnologias": [
  {
   "id": "openshift",
   "nome": "Red Hat OpenShift",
   "curto": "OpenShift"
  },
  {
   "id": "rhel",
   "nome": "Red Hat Enterprise Linux",
   "curto": "RHEL"
  },
  {
   "id": "jboss-eap",
   "nome": "Red Hat JBoss EAP",
   "curto": "JBoss EAP"
  },
  {
   "id": "aap",
   "nome": "Red Hat Ansible Automation Platform",
   "curto": "AAP"
  },
  {
   "id": "geral",
   "nome": "Geral",
   "curto": "Geral"
  }
 ],
 "controles": [
  {
   "id": "LS-OCP-001",
   "titulo": "Restringir o acesso ao Machine Config Server",
   "tecnologia": "openshift",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "OpenShift 4.x",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-001-machine-config-server.md",
   "problema": "O Machine Config Server (MCS) roda nos nós de plano de controle e atende nas portas **22623/TCP e 22624/TCP**, normalmente atrás do endereço `api-int`. Ele entrega a configuração Ignition a máquinas que estão entrando no cluster e, por isso, **não exige autenticação**: uma máquina nova ainda não tem identidade.",
   "beneficio": "O pull secret, o kubeconfig de bootstrap e os arquivos de configuração dos nós deixam de estar disponíveis para qualquer host da rede interna. Um invasor que comprometa um servidor vizinho ao cluster perde uma fonte de credenciais que hoje não exige nenhum esforço, e o cluster deixa de ser alcançável a partir de um incidente que começou fora dele.",
   "avaliacao": "A partir de um host que **não** é nó do cluster — repita de cada rede relevante (servidores, estações, VPN):\n\n```bash\ncurl -sk -o /dev/null -w '%{http_code}\\n' --max-time 5 \\\n  -H 'Accept: application/vnd.coreos.ignition+json;version=3.2.0' \\\n  https://api-int.<cluster>.<dominio>:22623/config/worker\n```\n\n- `200`: o MCS está acessível dessa origem. **Exposto.**\n- Tempo esgotado ou conexão recusada: a origem está bloqueada.\n\nTeste também o IP de cada nó de plano de controle diretamente, pois o balanceador pode estar protegido e os nós não.\n\nVerifique ainda se há segredos em MachineConfigs, pois eles são servidos pelo MCS:\n\n```bash\noc get machineconfig -o name\noc get machineconfig <nome> -o yaml   # procure senhas, chaves e tokens em arquivos e units\n```"
  },
  {
   "id": "LS-OCP-002",
   "titulo": "Aplicar NetworkPolicy de negação padrão nos namespaces de aplicação",
   "tecnologia": "openshift",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "baixo",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "OpenShift 4.x com OVN-Kubernetes",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md",
   "problema": "Sem NetworkPolicy, a rede de pods do OpenShift é plana: qualquer pod alcança qualquer outro pod de qualquer namespace. Um invasor que compromete uma aplicação pouco importante consegue falar diretamente com o banco de dados, o cache e as APIs internas de todas as outras.",
   "beneficio": "A invasão de uma aplicação fica restrita ao namespace dela. Bancos de dados, caches e APIs internas das demais aplicações deixam de ser alcançáveis a partir de um pod comprometido, mesmo que não tenham autenticação.",
   "avaliacao": "Liste os namespaces de aplicação sem nenhuma NetworkPolicy:\n\n```bash\nfor ns in $(oc get ns -o jsonpath='{.items[*].metadata.name}'); do\n  case \"$ns\" in openshift*|kube-*|default) continue ;; esac\n  [ \"$(oc get networkpolicy -n \"$ns\" --no-headers 2>/dev/null | wc -l)\" -eq 0 ] && echo \"$ns\"\ndone\n```\n\nTodo namespace listado aceita conexões de qualquer pod do cluster."
  },
  {
   "id": "LS-OCP-003",
   "titulo": "Enviar o log de acesso do ingress para um syslog central",
   "tecnologia": "openshift",
   "pilar": "detectar",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "OpenShift 4.5 ou superior",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md",
   "problema": "O ingress é a porta de entrada de quase todas as aplicações do cluster, e por padrão o roteador do OpenShift **não registra as requisições que atende**. Quando uma aplicação é invadida pela web, não há como responder às perguntas mais básicas: de onde veio a requisição, qual rota foi atingida, quando começou.",
   "beneficio": "Toda requisição que entra no cluster passa a ficar registrada fora dele, com origem, rota, código de resposta e horário. Depois de um incidente, é possível identificar a requisição que iniciou a invasão e quais outras aplicações receberam o mesmo tipo de tentativa.",
   "avaliacao": "```bash\noc get ingresscontroller -n openshift-ingress-operator \\\n  -o custom-columns='NOME:.metadata.name,LOG_DE_ACESSO:.spec.logging.access.destination.type'\n```\n\n- `<none>`: o roteador não registra acessos. **Sem detecção.**\n- `Container`: registra, mas apenas em um contêiner auxiliar dentro do cluster; só é útil se os logs do cluster forem coletados e enviados para fora.\n- `Syslog`: registra e envia para um destino externo."
  },
  {
   "id": "LS-OCP-004",
   "titulo": "Remover o usuário kubeadmin",
   "tecnologia": "openshift",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "OpenShift 4.x",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-004-remover-kubeadmin.md",
   "problema": "A instalação do OpenShift cria o usuário `kubeadmin`, com o papel `cluster-admin` e uma senha gerada uma única vez, gravada no diretório de instalação (`auth/kubeadmin-password`). É uma conta local e compartilhada: não passa pelo provedor de identidade, não tem segundo fator e não identifica a pessoa que a usou.",
   "beneficio": "A senha de instalação deixa de valer. Cópias antigas do arquivo `kubeadmin-password`, onde quer que estejam, passam a não servir para nada.",
   "avaliacao": "```bash\noc get secret kubeadmin -n kube-system --ignore-not-found -o name\noc get oauth cluster -o jsonpath='{range .spec.identityProviders[*]}{.name}{\"\\t\"}{.type}{\"\\n\"}{end}'\noc get clusterrolebindings -o json | jq -r '\n  .items[] | select(.roleRef.name == \"cluster-admin\") | .subjects[]? | \"\\(.kind)\\t\\(.name)\"' | sort -u\n```\n\n- O primeiro comando retorna `secret/kubeadmin`: o usuário de instalação ainda existe. **Exposto.**\n- O segundo não lista nenhum provedor de identidade: o `kubeadmin` é a única forma de entrar. Configure o provedor antes de qualquer outra coisa.\n- O terceiro precisa mostrar ao menos um usuário ou grupo nominal além de `system:masters`, `system:cluster-admins` e `system:admin`, que são vínculos padrão da plataforma.\n\nProcure também cópias do arquivo `auth/kubeadmin-password` no host de onde a instalação foi feita, em repositórios e em documentação interna."
  },
  {
   "id": "LS-OCP-005",
   "titulo": "Restringir o papel cluster-admin a poucas contas nominais",
   "tecnologia": "openshift",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "OpenShift 4.x",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-005-restringir-cluster-admin.md",
   "problema": "O papel `cluster-admin` permite qualquer ação em qualquer projeto: ler todos os Secrets, executar comandos em qualquer pod, criar workloads privilegiados nos nós e alterar a própria configuração de segurança do cluster. Com o tempo, ele se acumula: é concedido \"temporariamente\" a desenvolvedores, a contas de integração, a service accounts de ferramentas e a grupos inteiros do diretório.",
   "beneficio": "O número de credenciais capazes de entregar o cluster inteiro cai de dezenas para um punhado conhecido. A invasão de uma conta comum, de um pipeline ou de uma ferramenta passa a render apenas o que aquela conta precisa para trabalhar.",
   "avaliacao": "Liste todos os sujeitos vinculados ao papel `cluster-admin` em todo o cluster:\n\n```bash\noc get clusterrolebindings -o json | jq -r '\n  .items[] | select(.roleRef.name == \"cluster-admin\")\n  | .metadata.name as $vinculo\n  | .subjects[]? | \"\\($vinculo)\\t\\(.kind)\\t\\(.namespace // \"-\")\\t\\(.name)\"'\n```\n\nPara cada grupo listado, veja quem são os membros:\n\n```bash\noc get groups\n```\n\nComo interpretar:\n\n- `system:masters`, `system:cluster-admins` e `system:admin` são vínculos padrão da plataforma.\n- **Usuários** listados individualmente: confirme um a um se administram o cluster hoje.\n- **Grupos**: o risco é o tamanho do grupo. Um grupo amplo do diretório com `cluster-admin` equivale a dar o papel a todos os seus membros.\n- **Service accounts** fora dos namespaces `openshift-*` e `kube-*`: quase sempre são ferramentas (pipelines, GitOps, backup) que receberam mais do que precisam. O token de cada uma vale o cluster inteiro.\n- `kube:admin` ainda existente: veja [LS-OCP-004](catalogo/openshift/LS-OCP-004-remover-kubeadmin.md).\n\nUm vínculo local (`RoleBinding`) com o papel `cluster-admin` dá administração total apenas daquele namespace, e não do cluster. Ainda assim, vale revisar:\n\n```bash\noc get rolebindings -A -o json | jq -r '\n  .items[] | select(.roleRef.name == \"cluster-admin\")\n  | \"\\(.metadata.namespace)\\t\\(.metadata.name)\\t\\([.subjects[]?.name] | join(\",\"))\"'\n```"
  },
  {
   "id": "LS-OCP-006",
   "titulo": "Enviar o log de auditoria da API para fora do cluster",
   "tecnologia": "openshift",
   "pilar": "detectar",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "OpenShift 4.x com o operador Red Hat OpenShift Logging 5.x ou 6.x",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-006-auditoria-da-api-fora-do-cluster.md",
   "problema": "Tudo o que acontece no OpenShift passa pela API: quem leu um Secret, quem criou um vínculo de `cluster-admin`, quem abriu um terminal em um pod. O log de auditoria registra cada uma dessas requisições, mas por padrão ele fica apenas nos nós de control plane, em arquivos locais com rotação, e não é enviado a lugar nenhum.",
   "beneficio": "Cada requisição à API passa a ter uma cópia fora do cluster, em um destino que o invasor não controla. Depois de um incidente, é possível reconstruir o que uma conta ou um token comprometido fez: quais Secrets leu, o que criou, em quais pods entrou.",
   "avaliacao": "```bash\noc get apiserver cluster -o jsonpath='{.spec.audit.profile}{\"\\n\"}'\n\nfor api in observability.openshift.io logging.openshift.io; do\n  oc get \"clusterlogforwarders.$api\" -A -o json 2>/dev/null | jq -r '\n    .items[] | \"\\(.metadata.namespace)/\\(.metadata.name)\\t\"\n    + ([.spec.pipelines[]? | select((.inputRefs // []) | index(\"audit\")) | .outputRefs[]?] | join(\",\"))'\ndone\n```\n\n- Perfil `None`: a API não registra nada. **Sem auditoria.** Vazio ou `Default` é o padrão e registra os metadados de cada requisição.\n- Nenhum `ClusterLogForwarder` listado, ou segunda coluna vazia: o log de auditoria não sai dos nós de control plane. **Sem detecção.**\n- Saída listada: confira o tipo e o endereço (`oc get clusterlogforwarder <nome> -n <namespace> -o yaml`). Se o único destino for o armazenamento de logs do próprio cluster, o registro continua ao alcance de quem comprometer o cluster.\n\nO grupo de API do `ClusterLogForwarder` é `observability.openshift.io` no Logging 6.x e `logging.openshift.io` no Logging 5.x; o laço acima consulta os dois.\n\nPara confirmar que o log existe localmente, sem alterar nada:\n\n```bash\noc adm node-logs --role=master --path=kube-apiserver/\n```"
  },
  {
   "id": "LS-OCP-007",
   "titulo": "Alertar sobre mudanças em RBAC, SCC e Secrets",
   "tecnologia": "openshift",
   "pilar": "detectar",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "OpenShift 4.x",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-007-alertas-de-rbac-scc-e-secrets.md",
   "problema": "Dentro de um cluster, a movimentação lateral quase sempre passa por três tipos de objeto: o invasor lê **Secrets** para obter credenciais, altera **RBAC** para ampliar o próprio acesso ou criar persistência, e usa ou afrouxa uma **SCC** para sair do contêiner em direção ao nó.",
   "beneficio": "As poucas ações que mudam quem pode o quê no cluster deixam de passar despercebidas. Um novo vínculo com `cluster-admin`, uma SCC alterada ou uma listagem de Secrets por uma conta que nunca fez isso chegam à equipe em minutos, e não na investigação feita semanas depois.",
   "avaliacao": "Verifique primeiro se existem regras de alerta no destino central para os eventos da tabela da seção *Implementação*. Se o log de auditoria nem chega ao destino, o resultado é **sem detecção**.\n\nPara conhecer a linha de base antes de criar as regras, consulte o log local de um nó de control plane. O comando é somente leitura:\n\n```bash\noc adm node-logs <no-de-control-plane> --path=kube-apiserver/audit.log | jq -c '\n  select(.objectRef.apiGroup == \"rbac.authorization.k8s.io\"\n         and (.verb | IN(\"create\", \"update\", \"patch\", \"delete\")))\n  | [.requestReceivedTimestamp, .user.username, .verb,\n     .objectRef.resource, (.objectRef.namespace // \"-\"), .objectRef.name, .responseStatus.code]'\n```\n\nO resultado mostra quem altera RBAC hoje. Contas inesperadas na lista já são um achado. Repita trocando o filtro pelos demais eventos da tabela para medir o ruído de cada regra."
  },
  {
   "id": "LS-OCP-008",
   "titulo": "Reservar as SCCs privileged e anyuid a workloads justificados",
   "tecnologia": "openshift",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "OpenShift 4.11 ou superior",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-008-scc-privilegiadas-so-com-justificativa.md",
   "problema": "As Security Context Constraints (SCCs) decidem o que um pod pode pedir ao nó. Por padrão, um workload comum é admitido pela `restricted-v2`: sem root, sem capacidades, sem acesso ao host. O problema começa quando uma aplicação não sobe e alguém resolve com `oc adm policy add-scc-to-user anyuid` ou, pior, `privileged`.",
   "beneficio": "A invasão de uma aplicação comum fica presa ao contêiner. Sem SCC privilegiada, o invasor não tem root, não monta diretórios do host e não enxerga os processos do nó: o caminho do pod para o nó deixa de existir para a grande maioria dos workloads.",
   "avaliacao": "**1. Quais pods de aplicação rodam fora da SCC restrita.** A anotação `openshift.io/scc` de cada pod informa a SCC que o admitiu:\n\n```bash\noc get pods -A -o json | jq -r '\n  .items[]\n  | select(.metadata.namespace | test(\"^(openshift.*|kube-.*|default)$\") | not)\n  | [.metadata.namespace, .metadata.name, .spec.serviceAccountName,\n     (.metadata.annotations[\"openshift.io/scc\"] // \"-\")] | @tsv' \\\n  | grep -Ev '[[:space:]]restricted(-v2)?$'\n```\n\n**2. Quem pode usar as SCCs privilegiadas.**\n\n```bash\noc adm policy who-can use scc privileged\noc adm policy who-can use scc anyuid\noc get scc privileged anyuid hostaccess hostnetwork hostmount-anyuid \\\n  -o custom-columns='SCC:.metadata.name,USUARIOS:.users,GRUPOS:.groups'\noc get rolebindings,clusterrolebindings -A -o wide | grep 'system:openshift:scc:'\n```\n\nComo interpretar:\n\n- Cada pod listado no passo 1 é uma exceção. Sem um motivo conhecido, é um achado.\n- Service accounts chamadas `default` com SCC privilegiada dão o privilégio a **todos** os pods do namespace que não declaram outra conta. Veja [LS-OCP-010](catalogo/openshift/LS-OCP-010-service-account-dedicada-por-workload.md).\n- Grupos amplos (`system:authenticated`, `system:serviceaccounts`) com `use` em `anyuid` ou `privileged` anulam a proteção para o cluster inteiro.\n- Confira a sintaxe de `who-can` com `oc adm policy who-can --help` na versão do cliente em uso."
  },
  {
   "id": "LS-OCP-009",
   "titulo": "Executar contêineres sem root e sem hostNetwork, hostPath e hostPorts",
   "tecnologia": "openshift",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "OpenShift 4.11 ou superior",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-009-conteineres-sem-root-e-sem-acesso-ao-host.md",
   "problema": "O isolamento de um contêiner depende do que o pod pede ao nó. Quatro pedidos desfazem esse isolamento:",
   "beneficio": "O comprometimento de uma aplicação fica restrito ao contêiner e à rede de pods, onde os demais controles atuam. O invasor não tem root, não lê o sistema de arquivos do nó e não alcança serviços que escutam apenas na rede dos nós.",
   "avaliacao": "**1. Pods de aplicação que pedem acesso ao host ou root explícito:**\n\n```bash\noc get pods -A -o json | jq -r '\n  .items[]\n  | select(.metadata.namespace | test(\"^(openshift.*|kube-.*|default)$\") | not)\n  | . as $p\n  | [ (if .spec.hostNetwork then \"hostNetwork\" else empty end),\n      (if .spec.hostPID then \"hostPID\" else empty end),\n      (if .spec.hostIPC then \"hostIPC\" else empty end),\n      (if any(.spec.volumes[]?; .hostPath != null) then \"hostPath\" else empty end),\n      (if any(.spec.containers[].ports[]?; .hostPort != null) then \"hostPort\" else empty end),\n      (if any(.spec.containers[]; .securityContext.privileged == true) then \"privileged\" else empty end),\n      (if any(.spec.containers[];\n              (.securityContext.runAsUser // $p.spec.securityContext.runAsUser) == 0)\n       then \"runAsUser=0\" else empty end) ]\n  | select(length > 0)\n  | \"\\($p.metadata.namespace)/\\($p.metadata.name)\\t\\(join(\",\"))\"'\n```\n\n**2. Perfil de segurança de pods aplicado a cada namespace:**\n\n```bash\noc get namespaces -L pod-security.kubernetes.io/enforce \\\n  -L pod-security.kubernetes.io/audit -L pod-security.kubernetes.io/warn\n```\n\nComo interpretar:\n\n- Cada pod listado no passo 1 tem um caminho direto para o nó. Sem justificativa registrada, é um achado.\n- Um contêiner pode rodar como root **sem** declarar `runAsUser: 0`: basta ser admitido pela SCC `anyuid` e a imagem ter root como usuário padrão. Esses casos aparecem na avaliação de [LS-OCP-008](catalogo/openshift/LS-OCP-008-scc-privilegiadas-so-com-justificativa.md).\n- Namespace de aplicação com `enforce` em `privileged`, ou sem o rótulo: o cluster aceita ali qualquer pedido que as SCCs permitirem."
  },
  {
   "id": "LS-OCP-010",
   "titulo": "Usar uma service account dedicada por workload, com papéis mínimos",
   "tecnologia": "openshift",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "OpenShift 4.x",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-010-service-account-dedicada-por-workload.md",
   "problema": "Todo pod roda com uma service account, e o token dessa conta é montado dentro do contêiner por padrão. Quando o manifesto não declara nenhuma, o pod usa a conta `default` do namespace — a mesma para todos os workloads que também não declararam.",
   "beneficio": "O token obtido em um pod invadido passa a valer apenas o que aquele workload precisa — na maioria dos casos, nada, porque a maior parte das aplicações não fala com a API do cluster.",
   "avaliacao": "**1. Pods de aplicação usando a conta `default`:**\n\n```bash\noc get pods -A -o json | jq -r '\n  .items[]\n  | select(.metadata.namespace | test(\"^(openshift.*|kube-.*|default)$\") | not)\n  | select(.spec.serviceAccountName == \"default\")\n  | \"\\(.metadata.namespace)\\t\\(.metadata.name)\"'\n```\n\n**2. Papéis concedidos a contas `default` e a grupos de service accounts:**\n\n```bash\noc get rolebindings,clusterrolebindings -A -o json | jq -r '\n  .items[]\n  | select(any(.subjects[]?;\n        (.kind == \"ServiceAccount\" and .name == \"default\")\n        or (.kind == \"Group\" and (.name | startswith(\"system:serviceaccounts\")))))\n  | \"\\(.kind)\\t\\(.metadata.namespace // \"-\")\\t\\(.metadata.name)\\t\\(.roleRef.name)\"'\n```\n\n**3. O que uma conta específica consegue fazer:**\n\n```bash\noc auth can-i --list --as=system:serviceaccount:<namespace>:<conta> -n <namespace>\n```\n\nComo interpretar:\n\n- Pods com a conta `default` compartilham identidade. Isoladamente é uma fraqueza; somado a qualquer vínculo listado no passo 2, é **exposição**.\n- Vínculos para `default` com papéis como `edit`, `admin` ou `cluster-admin`, ou com SCCs (`system:openshift:scc:*`), valem para todos os pods do namespace.\n- Vínculos para os grupos `system:serviceaccounts` ou `system:serviceaccounts:<namespace>` valem para todas as contas, atuais e futuras. Os vínculos padrão `system:image-pullers`, `system:image-builders` e `system:deployers` de cada projeto são da plataforma.\n- No passo 3, uma aplicação que não usa a API deveria listar apenas as permissões básicas de descoberta."
  },
  {
   "id": "LS-OCP-011",
   "titulo": "Restringir o acesso a Secrets com RBAC",
   "tecnologia": "openshift",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "OpenShift 4.x",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-011-acesso-a-secrets-restrito-por-rbac.md",
   "problema": "Os Secrets de um namespace guardam o que o invasor procura para dar o próximo passo: senhas de banco de dados, chaves de API, certificados, credenciais de registries e tokens de outras contas. O conteúdo é apenas codificado em base64; quem tem permissão de leitura na API tem a credencial.",
   "beneficio": "A invasão de uma aplicação ou de uma conta comum deixa de render as credenciais das demais. Cada workload alcança apenas os Secrets de que precisa, e a maior parte das pessoas trabalha sem ler nenhum.",
   "avaliacao": "**1. Quem lê Secrets em um namespace, e em todos:**\n\n```bash\noc adm policy who-can get secrets -n <namespace>\noc adm policy who-can list secrets -n <namespace>\noc adm policy who-can list secrets --all-namespaces\n```\n\n**2. Papéis de cluster que dão leitura de Secrets:**\n\n```bash\noc get clusterroles -o json | jq -r '\n  .items[]\n  | select(any(.rules[]?;\n        ((.apiGroups // []) | (index(\"\") != null or index(\"*\") != null))\n        and ((.resources // []) | (index(\"secrets\") != null or index(\"*\") != null))\n        and ((.verbs // []) | (index(\"get\") != null or index(\"list\") != null\n                               or index(\"watch\") != null or index(\"*\") != null))))\n  | .metadata.name'\n```\n\n**3. Service accounts de aplicação com leitura de Secrets:**\n\n```bash\noc auth can-i list secrets --as=system:serviceaccount:<namespace>:<conta> -n <namespace>\n```\n\nComo interpretar:\n\n- No passo 1, grupos amplos (todos os desenvolvedores, `system:authenticated`, `system:serviceaccounts`) com leitura de Secrets são **exposição**. A consulta com `--all-namespaces` deveria listar apenas administradores do cluster e contas da plataforma. Confira as opções de `who-can` com `oc adm policy who-can --help` na versão do cliente em uso.\n- No passo 2, a lista inclui papéis da plataforma. O que importa é cruzá-la com os vínculos: quais desses papéis estão ligados a pessoas, grupos e contas de aplicação.\n- No passo 3, a resposta esperada para uma aplicação comum é `no`. Um pod não precisa de permissão na API para usar um Secret montado como volume ou injetado como variável."
  },
  {
   "id": "LS-OCP-012",
   "titulo": "Aplicar AdminNetworkPolicy para regras que o tenant não sobrescreve",
   "tecnologia": "openshift",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "baixo",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "OpenShift 4.16 ou superior com OVN-Kubernetes",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-012-adminnetworkpolicy.md",
   "problema": "A NetworkPolicy ([LS-OCP-002](catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)) pertence ao namespace. Quem administra o namespace pode criar uma política que libera tudo, ou apagar a de negação padrão — e um invasor com o token de uma conta com papel `admin` ou `edit` no namespace pode fazer o mesmo. A segmentação do cluster fica dependendo de cada time manter as próprias regras.",
   "beneficio": "As regras que protegem a infraestrutura passam a ser do cluster, e não do tenant. Um pod de aplicação invadido deixa de alcançar a rede dos nós e os metadados de nuvem, e nenhuma NetworkPolicy criada no namespace — por engano ou por um invasor — consegue reabrir esse caminho.",
   "avaliacao": "```bash\noc get network.config cluster -o jsonpath='{.status.networkType}{\"\\n\"}'\noc get adminnetworkpolicy\noc get baselineadminnetworkpolicy\n```\n\n- Tipo de rede diferente de `OVNKubernetes`: o recurso não está disponível.\n- Nenhuma AdminNetworkPolicy: toda a segmentação do cluster pode ser desfeita por quem administra um namespace, e a saída dos pods para a rede dos nós não tem restrição de cluster. **Exposto.**\n\nPara confirmar a exposição a partir de um pod de aplicação já existente, sem alterar nada, teste a porta do kubelet em um nó:\n\n```bash\noc exec -n <namespace> <pod> -- curl -sk -o /dev/null -w '%{http_code}\\n' --max-time 5 \\\n  https://<ip-de-um-no>:10250/healthz\n```\n\nQualquer código HTTP (o esperado é `401`, porque o kubelet exige autenticação), em vez de `000` por tempo esgotado, mostra que o pod alcança a rede dos nós."
  },
  {
   "id": "LS-OCP-013",
   "titulo": "Eliminar credenciais embutidas em manifestos, imagens e variáveis",
   "tecnologia": "openshift",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "OpenShift 4.x",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-013-sem-credenciais-embutidas.md",
   "problema": "Senhas, tokens e chaves acabam em lugares que não foram feitos para guardá-los: no campo `value` de uma variável de ambiente do Deployment, em um ConfigMap, em uma camada da imagem, no repositório Git que guarda os manifestos.",
   "beneficio": "O acesso de leitura a um namespace, a um registry ou a um repositório deixa de entregar credenciais. Para obter a senha do banco de dados, o invasor passa a precisar de permissão explícita sobre o Secret — um conjunto pequeno de identidades, controlado e auditado.",
   "avaliacao": "Os comandos mostram apenas **onde** há suspeita, sem exibir os valores.\n\n**1. Variáveis de ambiente com valor literal e nome de credencial:**\n\n```bash\noc get deployments,statefulsets,daemonsets,cronjobs -A -o json | jq -r '\n  .items[]\n  | select(.metadata.namespace | test(\"^(openshift.*|kube-.*|default)$\") | not)\n  | . as $w\n  | [.. | objects | select(has(\"containers\")) | .containers[], (.initContainers // [])[]]\n  | .[] | .name as $c | .env[]?\n  | select(.value != null and .value != \"\"\n           and (.name | test(\"PASS|PWD|SECRET|TOKEN|CREDENTIAL|API_?KEY|PRIVATE\"; \"i\")))\n  | \"\\($w.kind)\\t\\($w.metadata.namespace)/\\($w.metadata.name)\\t\\($c)\\t\\(.name)\"' | sort -u\n```\n\n**2. ConfigMaps com chaves ou conteúdo que parecem credenciais:**\n\n```bash\noc get configmaps -A -o json | jq -r '\n  .items[]\n  | select(.metadata.namespace | test(\"^(openshift.*|kube-.*|default)$\") | not)\n  | . as $cm | (.data // {}) | to_entries[]\n  | select((.key + \"\\n\" + .value)\n           | test(\"passw(or)?d\\\\s*[=:]|secret\\\\s*[=:]|token\\\\s*[=:]|BEGIN [A-Z ]*PRIVATE KEY\"; \"i\"))\n  | \"\\($cm.metadata.namespace)/\\($cm.metadata.name)\\t\\(.key)\"' | sort -u\n```\n\n**3. Imagens.** Para as imagens construídas internamente, liste os nomes das variáveis definidas e os comandos de construção:\n\n```bash\npodman image inspect --format '{{range .Config.Env}}{{println .}}{{end}}' <imagem> | cut -d= -f1\npodman history --no-trunc --format '{{.CreatedBy}}' <imagem> | grep -iE 'pass|secret|token|key' | cut -c1-120\n```\n\n**4. Repositórios.** Procure nos manifestos versionados, inclusive no histórico, objetos `kind: Secret` com dados e os mesmos padrões de nome dos passos 1 e 2.\n\nComo interpretar: cada linha é um candidato, e não uma confirmação — há falsos positivos (por exemplo, uma variável que guarda o caminho de um arquivo de senha). Toda credencial confirmada em claro deve ser considerada **exposta**: não há como saber quem já a leu."
  },
  {
   "id": "LS-OCP-014",
   "titulo": "Reconstruir e reimplantar as imagens das aplicações quando a imagem base é corrigida",
   "tecnologia": "openshift",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "OpenShift 4.x com builds por BuildConfig (documentação conferida nas versões 4.16, 4.18 e 4.20)",
   "status": "rascunho",
   "arquivo": "catalogo/openshift/LS-OCP-014-imagens-reconstruidas-quando-a-base-e-corrigida.md",
   "problema": "A imagem de uma aplicação congela a imagem base do dia em que foi construída: o sistema operacional, o OpenSSL, a glibc e o Java que vieram da UBI ou da imagem do JBoss EAP naquele dia. Quando a Red Hat corrige uma falha nessa base, a imagem nova sai no catálogo, mas os pods em produção continuam rodando a antiga. Em geral, a imagem só é reconstruída na próxima mudança de código, e algumas aplicações passam meses sem mudança.",
   "beneficio": "A correção da imagem base passa a chegar à produção sozinha, em horas: o OpenShift confere a imagem base a cada 15 minutos, reconstrói a imagem da aplicação quando ela muda e reimplanta os pods em rodízio. O tempo até a correção deixa de depender de alguém perceber a falha, abrir uma demanda e esperar a próxima mudança da aplicação.",
   "avaliacao": "Os comandos abaixo só leem.\n\n**1. Qual imagem base cada build usa, e se tem gatilho de mudança de imagem:**\n\n```bash\noc get bc -A -o jsonpath='{range .items[*]}{.metadata.namespace}{\"\\t\"}{.metadata.name}{\"\\t\"}{.spec.strategy.type}{\"\\t\"}{.spec.strategy.sourceStrategy.from.kind}{.spec.strategy.dockerStrategy.from.kind}:{.spec.strategy.sourceStrategy.from.name}{.spec.strategy.dockerStrategy.from.name}{\"\\t\"}{.spec.triggers[*].type}{\"\\n\"}{end}'\n```\n\n- `from` do tipo `ImageStreamTag` e `ImageChange` entre os gatilhos: a build é refeita quando a base muda.\n- `from` do tipo `DockerImage`, ou sem `ImageChange`: a build só é refeita à mão.\n- Estratégia `Source` ou `Docker` com origem binária (`.spec.source.type` igual a `Binary`): sem gatilho possível.\n\n**2. Se a imagem base é conferida periodicamente.** Para cada image stream de base encontrada no passo 1:\n\n```bash\noc -n <projeto> get imagestream <base> -o jsonpath=\"{range .spec.tags[*]}Tag: {.name}{'\\t'}Scheduled: {.importPolicy.scheduled}{'\\n'}{end}\"\n```\n\n`Scheduled: true` indica importação periódica. Vazio ou `false`: a image stream só muda quando alguém importa à mão, e o gatilho da build nunca dispara.\n\n**3. Se o Deployment é reimplantado quando a imagem da aplicação muda:**\n\n```bash\noc get deploy -A -o jsonpath='{range .items[*]}{.metadata.namespace}{\"\\t\"}{.metadata.name}{\"\\t\"}{.metadata.annotations.image\\.openshift\\.io/triggers}{\"\\n\"}{end}'\n```\n\nSem a anotação `image.openshift.io/triggers`, a imagem nova é construída, mas os pods continuam com a antiga até um `oc rollout`.\n\n**4. Quando foi a última vez que a cadeia rodou:**\n\n```bash\noc -n <projeto> get bc <aplicacao> -o jsonpath='{range .status.imageChangeTriggers[*]}{.from.name}{\"\\t\"}{.lastTriggerTime}{\"\\n\"}{end}'\noc -n <projeto> get imagestream <base> -o jsonpath='{range .status.tags[*]}{.tag}{\"\\t\"}{.items[0].created}{\"\\n\"}{end}'\n```\n\nO primeiro mostra quando a build foi disparada por mudança de imagem. O segundo, quando entrou a imagem base mais recente.\n\n**5. O último caso real.** Pergunte à equipe pela última correção crítica de uma imagem base Red Hat: quando a imagem corrigida saiu e quando os pods de produção passaram a rodá-la. É a medida que este controle muda.\n\nComo interpretar:\n\n- **Exposto:** a cadeia está interrompida em qualquer ponto. Pode ser a base sem importação periódica, a build sem `ImageChange` ou o Deployment sem gatilho. Nesses casos, a correção depende de uma ação manual.\n- **Parcial:** a cadeia existe em homologação, mas a produção depende de uma promoção manual sem prazo, ou só parte das aplicações tem a cadeia.\n- **Aplicado:** a cadeia completa existe para as aplicações em produção, e o último caso real levou horas."
  },
  {
   "id": "LS-RHEL-001",
   "titulo": "Aceitar SSH somente de origens administrativas",
   "tecnologia": "rhel",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-001-ssh-somente-de-origens-administrativas.md",
   "problema": "Em muitas redes, todo servidor aceita SSH de todo outro servidor. Somado a chaves privadas esquecidas, encaminhamento de agente e senhas reutilizadas, isso torna o SSH o principal meio de movimentação lateral em ambientes Linux: quem invade um servidor salta para os demais com as credenciais que encontrar.",
   "beneficio": "Um servidor invadido deixa de conseguir abrir SSH para os demais. Chaves privadas esquecidas, senhas reutilizadas e agentes encaminhados perdem o valor para o invasor, porque a porta simplesmente não responde a partir de outro servidor. O principal meio de movimentação lateral em ambientes Linux é fechado com uma regra de firewall por host.",
   "avaliacao": "```bash\nfirewall-cmd --list-all-zones | grep -B8 -E 'services:.*\\bssh\\b' | grep -E '^\\S|sources:|services:'\nsshd -T | grep -E '^(passwordauthentication|permitrootlogin|allowagentforwarding|allowtcpforwarding) '\nfind /root /home -maxdepth 3 -path '*/.ssh/*' -type f ! -name '*.pub' ! -name 'authorized_keys' ! -name 'known_hosts*' ! -name 'config' 2>/dev/null\n```\n\nIndicadores de exposição:\n\n- `ssh` liberado em uma zona sem `sources` definidos (aceita de qualquer origem).\n- `passwordauthentication yes`, `permitrootlogin yes`, `allowagentforwarding yes`.\n- Chaves privadas no servidor (terceiro comando): cada uma é uma credencial para outro sistema."
  },
  {
   "id": "LS-RHEL-002",
   "titulo": "Encaminhar os logs do sistema para um syslog central",
   "tecnologia": "rhel",
   "pilar": "detectar",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-002-syslog-central.md",
   "problema": "Log que fica apenas no servidor só serve enquanto o servidor é confiável. Quem invade um host e obtém privilégio apaga ou altera os registros locais, e a equipe fica sem saber por onde o invasor entrou, o que executou e para onde foi.",
   "beneficio": "Os registros passam a existir fora do alcance do invasor: mesmo que ele limpe o servidor, a cópia central permanece. A investigação de um incidente deixa de depender do host comprometido, e é possível reconstruir o caminho percorrido entre servidores a partir de um único lugar.",
   "avaliacao": "```bash\nsystemctl is-active rsyslog\ngrep -rEsh '^[^#]*(@@?[A-Za-z0-9\\[(]|omfwd)' /etc/rsyslog.conf /etc/rsyslog.d/ || echo \"sem encaminhamento configurado\"\n```\n\n- Nenhuma linha de encaminhamento: os logs existem apenas no servidor. **Sem detecção central.**\n- Havendo encaminhamento, confirme que ele funciona de fato: gere uma mensagem (`logger -t lateralshield teste`) e procure-a no destino. Configuração apontando para um servidor desativado é um achado comum."
  },
  {
   "id": "LS-RHEL-003",
   "titulo": "Auditar identidade, sudo e módulos de kernel com o auditd",
   "tecnologia": "rhel",
   "pilar": "detectar",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-003-auditd-identidade-sudo-e-modulos.md",
   "problema": "O `auditd` vem ativo no RHEL, mas quase sem regras. Sem regras, três ações típicas de quem já obteve privilégio em um servidor não deixam registro confiável:",
   "beneficio": "Cada mudança em contas, grupos, regras de `sudo` e módulos de kernel passa a gerar um evento com horário, usuário de origem da sessão e comando. Ações que quase nunca acontecem fora de uma janela de mudança viram alertas de alta precisão.",
   "avaliacao": "```bash\nsystemctl is-active auditd\nauditctl -s | grep -E '^(enabled|failure|lost|backlog)'\nauditctl -l\nauditctl -l | grep -cE '/etc/(passwd|shadow|group|sudoers)|init_module'\n```\n\n- `auditctl -l` retorna `No rules`: o audit está ligado, mas não registra nada do que interessa. **Sem detecção.**\n- O último comando conta as regras que cobrem identidade, `sudo` e módulos. Zero significa que esses eventos não são auditados.\n- `enabled 2` indica regras imutáveis: qualquer alteração só vale depois de reiniciar o host.\n- `lost` diferente de zero indica eventos descartados; revise `backlog_limit` antes de acrescentar regras."
  },
  {
   "id": "LS-RHEL-004",
   "titulo": "Bloquear o login de root e usar contas nominais com sudo",
   "tecnologia": "rhel",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-004-sem-login-de-root.md",
   "problema": "Quando a equipe administra os servidores entrando diretamente como `root`, a mesma credencial vale para várias pessoas e, quase sempre, para vários servidores. Quem obtém essa senha ou essa chave em um host — em um script, em um histórico de shell, em um backup — entra nos demais com privilégio total.",
   "beneficio": "A senha de `root` deixa de ser uma credencial que abre vários servidores. Para chegar a privilégio total, o invasor precisa comprometer a conta de uma pessoa específica, que tem autenticação própria e pode ser bloqueada sozinha, sem trocar senha em todo o ambiente.",
   "avaliacao": "```bash\npasswd -S root\nsshd -T | grep -E '^permitrootlogin '\nawk -F: '$3 == 0 {print $1}' /etc/passwd\ngrep -cvE '^\\s*(#|$)' /root/.ssh/authorized_keys 2>/dev/null\nlast -n 10 root\ngetent group wheel\ngrep -E '^\\s*auth\\s+required\\s+pam_wheel' /etc/pam.d/su || echo \"su liberado para qualquer usuário\"\n```\n\nIndicadores de exposição:\n\n- `passwd -S root` mostra senha utilizável (`PS`) e ninguém sabe dizer se ela é única deste servidor.\n- `permitrootlogin` diferente de `no`.\n- Mais de uma conta com UID 0.\n- Chaves em `/root/.ssh/authorized_keys`: cada uma é um login direto como `root`.\n- `last` mostra logins recentes de `root` vindos da rede.\n- Grupo `wheel` vazio, ou com contas genéricas e de serviço."
  },
  {
   "id": "LS-RHEL-005",
   "titulo": "Aplicar sudo de menor privilégio",
   "tecnologia": "rhel",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-005-sudo-de-menor-privilegio.md",
   "problema": "Regras de `sudo` crescem por conveniência. A conta do servidor de aplicação ganha `ALL` para que um script de deploy funcione; o time de suporte ganha `NOPASSWD: ALL` para não digitar senha; ninguém revisa depois.",
   "beneficio": "A invasão de uma conta de serviço fica restrita ao que essa conta faz. O invasor não vira `root` pelo `sudo`, não lê as credenciais das demais aplicações do servidor e precisa de outra falha para subir de privilégio — o que dá tempo à detecção.",
   "avaliacao": "```bash\nvisudo -c\ngrep -rEn '^[^#]*NOPASSWD' /etc/sudoers /etc/sudoers.d/\ngrep -rEn '^[^#]*=\\s*(\\([^)]*\\))?\\s*(NOPASSWD:\\s*)?ALL\\s*$' /etc/sudoers /etc/sudoers.d/\nsudo -l -U <conta>\n```\n\nIndicadores de exposição:\n\n- Conta de serviço (aplicação, banco de dados, monitoramento) com `ALL`, com ou sem senha.\n- `NOPASSWD` para contas usadas por pessoas.\n- Regras com curingas nos argumentos (`*`) ou com caminho relativo.\n- Comandos que permitem executar outros programas ou editar arquivos arbitrários: shells, interpretadores, editores, paginadores e gerenciadores de pacotes.\n- Scripts permitidos no `sudo` que a própria conta pode alterar. Confira o dono e as permissões do arquivo e dos diretórios acima dele."
  },
  {
   "id": "LS-RHEL-006",
   "titulo": "Manter o SELinux em modo enforcing",
   "tecnologia": "rhel",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-006-selinux-em-enforcing.md",
   "problema": "O SELinux vem em modo `enforcing` no RHEL, e em muitos ambientes foi colocado em `permissive` ou desativado no dia em que uma aplicação não funcionou — e nunca mais voltou.",
   "beneficio": "A invasão de um serviço deixa de dar ao invasor o alcance completo do usuário daquele serviço. Ler credenciais de outras aplicações, usar o servidor como ponto de partida para varreduras e instalar persistência ficam mais difíceis, e exigem uma segunda falha.",
   "avaliacao": "```bash\ngetenforce\ngrep -E '^SELINUX=' /etc/selinux/config\ngrep -oE '(selinux|enforcing)=[01]' /proc/cmdline\nsemanage permissive -l\nps -eZ | grep -E 'unconfined_service_t|initrc_t'\nausearch -m AVC,USER_AVC,SELINUX_ERR,USER_SELINUX_ERR -ts today | grep -c denied\n```\n\n- `Permissive` ou `Disabled`: **sem contenção**.\n- `Enforcing` agora, mas `SELINUX=permissive` no arquivo ou `enforcing=0` na linha de comando do kernel: volta a ficar exposto na próxima reinicialização.\n- Domínios listados por `semanage permissive -l`: serviços que escapam da política, um a um. Cada um precisa de dono e de justificativa.\n- Processos em `unconfined_service_t` ou `initrc_t`: serviços sem confinamento. Se algum deles escuta na rede, é o primeiro a tratar."
  },
  {
   "id": "LS-RHEL-007",
   "titulo": "Exigir chave ou MFA no SSH e restringir o acesso com AllowGroups",
   "tecnologia": "rhel",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-007-ssh-por-chave-ou-mfa-e-allowgroups.md",
   "problema": "Por padrão, toda conta com shell válido e senha pode entrar por SSH. Isso inclui contas de serviço, contas de aplicação, contas de teste esquecidas e qualquer usuário do diretório central que resolva no servidor.",
   "beneficio": "Uma senha roubada deixa de ser suficiente para abrir sessão: o servidor exige uma chave ou um segundo fator. E mesmo com a credencial certa, só entra quem pertence ao grupo de acesso; contas de serviço e contas esquecidas ficam de fora por construção.",
   "avaliacao": "```bash\nsshd -T | grep -E '^(passwordauthentication|kbdinteractiveauthentication|challengeresponseauthentication|pubkeyauthentication|authenticationmethods|permitemptypasswords|allowgroups|allowusers|denygroups|denyusers) '\nawk -F: '$7 !~ /(nologin|false)$/ {print $1}' /etc/passwd\njournalctl -u sshd --since \"30 days ago\" | grep -oE 'Accepted \\S+ for \\S+' | sort | uniq -c\n```\n\nIndicadores de exposição:\n\n- Nenhuma linha `allowgroups` ou `allowusers`: qualquer conta com shell entra.\n- `passwordauthentication yes` com `authenticationmethods any`: uma senha sozinha basta.\n- Contas de serviço com shell válido na saída do segundo comando.\n- O terceiro comando mostra quem entra de fato e por qual método. Contas que aparecem ali e não deveriam são achado; as demais formam a lista inicial do grupo.\n\nQuando há blocos `Match`, confira o resultado para um usuário específico com `sshd -T -C user=<usuario>,host=<nome>,addr=<ip-de-origem>`."
  },
  {
   "id": "LS-RHEL-008",
   "titulo": "Isolar o servidor em três fases no firewall do host",
   "tecnologia": "rhel",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-008-firewalld-somente-o-necessario.md",
   "problema": "Em redes internas, o firewall do host costuma estar desligado ou aberto demais, porque \"já existe firewall no perímetro\". O perímetro, porém, não enxerga o tráfego entre dois servidores do mesmo segmento: todo serviço que escuta em um servidor fica acessível a qualquer vizinho, e o servidor pode iniciar conexões para qualquer destino. Quem invade um servidor usa as duas coisas para se mover.",
   "beneficio": "| Fase | O que passa a valer | O que o invasor perde |\n|---|---|---|\n| **1 · Observar** | Nada é bloqueado. Conexões inesperadas de entrada e toda conexão nova de saída ficam registradas | A varredura a partir de um vizinho invadido deixa de ser invisível |\n| **2 · Proteger a entrada** | Só as portas dos serviços ativos respondem, e só às origens legítimas | Os serviços internos do servidor (banco, consoles, agentes) deixam de ser alcançáveis pelos vizinhos |\n| **3 · Restringir a saída** | O servidor só inicia conexões para redes e hosts mapeados | O servidor invadido deixa de ser trampolim: não alcança outros servidores nem a internet |",
   "avaliacao": "Somente leitura. Primeiro, em que fase o servidor está:\n\n```bash\nsystemctl is-active firewalld\niptables -S INPUT\niptables -S OUTPUT\niptables -S IR_IN\niptables -S IR_OUT\n```\n\n| O que aparece | Situação |\n|---|---|\n| `INPUT` e `OUTPUT` com política `ACCEPT`, sem regras, e as chains `IR_IN` e `IR_OUT` não existem | **Sem isolamento**: tudo entra e tudo sai, sem registro |\n| `IR_IN` termina em um `LOG` com prefixo `IR1-IN-NEW` | **Fase 1**: observa, não bloqueia |\n| `IR_IN` termina em um `LOG` com prefixo `IR2-IN-AUDIT` ou `IR3-IN-AUDIT` | Fase 2 ou 3 **em auditoria**: registra o que seria recusado, ainda não bloqueia |\n| `IR_IN` termina em `LOG` com `IR2-IN-DENY` seguido de `REJECT` ou `DROP`, e `IR_OUT` termina em `LOG` com `IR2-OUT-NEW` | **Fase 2**: entrada protegida, saída livre e registrada |\n| `IR_OUT` termina em um `LOG` com prefixo `IR3-OUT-AUDIT` | Fase 3 **em auditoria**: a saída ainda não é bloqueada |\n| `IR_OUT` termina em `LOG` com `IR3-OUT-DENY` seguido de `REJECT` ou `DROP` | **Fase 3**: servidor isolado na entrada e na saída |\n\nAs chains `IR_IN` e `IR_OUT` só valem se estiverem ligadas: a saída de `iptables -S INPUT` precisa ter `-j IR_IN`, e a de `iptables -S OUTPUT`, `-j IR_OUT`.\n\nDepois, o que o servidor oferece e com quem ele fala hoje. É a lista inicial da política:\n\n```bash\nss -tulnp                          # portas em escuta e processos\nss -tnp state established          # conexões abertas agora, nos dois sentidos\ngrep -c 'IR[123]-' /var/log/messages\n```\n\nOutros indicadores de exposição:\n\n- Regras de entrada liberadas para qualquer origem, para algo que só alguns clientes usam.\n- Porta liberada sem nenhum processo escutando nela (compare com `ss -tulnp`): regra obsoleta.\n- Processo escutando em todas as interfaces (`0.0.0.0` ou `[::]`) quando só atende conexões locais.\n- Em servidor com firewalld ativo: interface na zona `trusted`, zona com `target: ACCEPT`, ou `firewall-cmd --get-log-denied` em `off`."
  },
  {
   "id": "LS-RHEL-009",
   "titulo": "Registrar e revisar o uso de sudo",
   "tecnologia": "rhel",
   "pilar": "detectar",
   "nota_beneficio": "medio",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 2,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-009-uso-de-sudo-registrado-e-revisado.md",
   "problema": "O `sudo` já registra cada comando por padrão, mas esse registro costuma ter dois defeitos: fica só no servidor, onde quem virou `root` pode apagá-lo, e ninguém o lê.",
   "beneficio": "O uso de privilégio passa a ter um registro fora do alcance de quem o exerceu, e alguém olhando para ele em intervalo definido. Uma conta de serviço que usa `sudo` pela primeira vez, um administrador ativo de madrugada em servidores que não são seus, uma sequência de tentativas recusadas: tudo isso passa a ser visto em dias, e não descoberto na investigação de um incidente maior.",
   "avaliacao": "```bash\ngrep -rEn '^\\s*Defaults.*(syslog|logfile|log_input|log_output|iolog)' /etc/sudoers /etc/sudoers.d/\njournalctl -t sudo --since \"7 days ago\" | grep -c 'COMMAND='\njournalctl -t sudo --since \"7 days ago\" | grep -cE 'COMMAND=.*(/bin/(ba)?sh|/bin/su)\\b'\n```\n\n- `Defaults !syslog` ou equivalente: o registro foi desligado. **Sem detecção.**\n- Há comandos registrados localmente (segundo comando), mas eles não aparecem no destino central: o registro existe e pode ser apagado.\n- O terceiro comando conta as aberturas de shell de `root`. Se o número é alto e não há gravação de sessão (`log_output`), a maior parte da atividade privilegiada não está registrada.\n- Pergunte quem leu esses registros no último mês. \"Ninguém\" é o achado mais comum."
  },
  {
   "id": "LS-RHEL-010",
   "titulo": "Desabilitar core dumps e restringir o ptrace",
   "tecnologia": "rhel",
   "pilar": "conter",
   "nota_beneficio": "medio",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 2,
   "versoes": "RHEL 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-010-core-dumps-e-ptrace.md",
   "problema": "Credenciais não ficam só em arquivos. Elas estão na memória dos processos: a senha do banco de dados dentro do servidor de aplicação, chaves carregadas em um agente SSH, tokens de sessão, segredos lidos de um cofre na partida.",
   "beneficio": "Uma conta de serviço invadida deixa de conseguir ler a memória dos processos vizinhos, e o servidor deixa de acumular cópias de memória em disco. As credenciais que só existem em memória ficam fora do alcance de quem não é `root`.",
   "avaliacao": "```bash\nsysctl kernel.yama.ptrace_scope fs.suid_dumpable kernel.core_pattern\ngrep -Ehv '^\\s*(#|$)' /etc/systemd/coredump.conf /etc/systemd/coredump.conf.d/*.conf 2>/dev/null\ngrep -rEhs '^[^#]*\\bcore\\b' /etc/security/limits.conf /etc/security/limits.d/\nsystemctl show --property=DefaultLimitCORE\ngrep -i 'core file' /proc/<pid-do-servico>/limits\ncoredumpctl list --no-pager 2>/dev/null | tail -n 5\nls -la /var/lib/systemd/coredump/ 2>/dev/null\n```\n\nIndicadores de exposição:\n\n- `kernel.yama.ptrace_scope = 0`: qualquer processo se anexa a outro do mesmo usuário.\n- `fs.suid_dumpable` diferente de `0`: programas com privilégio elevado também geram core dump.\n- `kernel.core_pattern` apontando para o `systemd-coredump` sem `Storage=none` em `coredump.conf`: as cópias de memória são guardadas em `/var/lib/systemd/coredump/`.\n- Limite de core diferente de `0` para o processo de um serviço exposto (quinto comando), em geral por um `LimitCORE=` na unidade do serviço ou por um ajuste feito em uma depuração antiga.\n- Arquivos já existentes nesse diretório: verifique de quais processos são e remova-os depois de avaliar."
  },
  {
   "id": "LS-RHEL-011",
   "titulo": "Endurecer os parâmetros de rede do kernel",
   "tecnologia": "rhel",
   "pilar": "conter",
   "nota_beneficio": "medio",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 2,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-011-parametros-de-rede-do-kernel.md",
   "problema": "Alguns parâmetros de rede do kernel existem para roteadores e ficam ativos, ou acabam ativados, em servidores comuns. Em uma rede onde um vizinho já foi invadido, eles ajudam o invasor de duas formas:",
   "beneficio": "Um servidor comum deixa de servir de ponte entre redes e deixa de aceitar que um vizinho invadido redirecione seu tráfego. A segmentação definida nos firewalls de rede passa a valer também para os hosts com mais de uma interface.",
   "avaliacao": "```bash\nsysctl net.ipv4.ip_forward net.ipv6.conf.all.forwarding\nsysctl net.ipv4.conf.all.accept_redirects net.ipv4.conf.default.accept_redirects \\\n       net.ipv4.conf.all.secure_redirects net.ipv4.conf.all.send_redirects \\\n       net.ipv4.conf.all.accept_source_route net.ipv4.conf.all.rp_filter \\\n       net.ipv4.conf.all.log_martians \\\n       net.ipv6.conf.all.accept_redirects net.ipv6.conf.all.accept_source_route\nip -br addr\ngrep -rEs '^\\s*net\\.' /etc/sysctl.conf /etc/sysctl.d/ /usr/lib/sysctl.d/ /run/sysctl.d/\n```\n\nIndicadores de exposição:\n\n- `ip_forward = 1` (ou `forwarding = 1` no IPv6) em servidor que não é roteador nem executa contêineres ou máquinas virtuais. Com mais de uma interface (`ip -br addr`), é uma ponte entre redes.\n- `accept_redirects = 1`, `send_redirects = 1` ou `accept_source_route = 1`.\n- `rp_filter = 0`.\n- `log_martians = 0`: pacotes com origem impossível são descartados sem registro.\n\nO último comando mostra de onde vêm os valores atuais. Um valor diferente do que está nos arquivos indica mudança feita em tempo de execução por alguém ou por algum software."
  },
  {
   "id": "LS-RHEL-012",
   "titulo": "Verificar a integridade de arquivos com o AIDE",
   "tecnologia": "rhel",
   "pilar": "detectar",
   "nota_beneficio": "medio",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 2,
   "versoes": "RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-012-integridade-de-arquivos-com-aide.md",
   "problema": "Quem obtém privilégio em um servidor raramente se contenta com o acesso do momento. Para voltar depois e para capturar as credenciais de quem administra a máquina, o invasor altera o próprio sistema: troca um binário por uma versão modificada, acrescenta um módulo de autenticação, uma unidade do systemd, uma tarefa agendada, uma chave em `authorized_keys`.",
   "beneficio": "Alterações em binários, bibliotecas e arquivos de configuração do sistema passam a ser percebidas em até um dia, em vez de permanecerem por meses. A persistência do invasor, que depende de não ser notada, perde essa garantia.",
   "avaliacao": "```bash\nrpm -q aide\nls -l /var/lib/aide/\ngrep -rs 'aide' /etc/crontab /etc/cron.d/ /etc/cron.daily/ /etc/cron.weekly/ /var/spool/cron/ 2>/dev/null\nsystemctl list-timers --all 2>/dev/null | grep -i aide\n```\n\n- Pacote ausente, ou instalado sem `/var/lib/aide/aide.db.gz`: **sem detecção** de adulteração.\n- Base existente, mas sem agendamento: a verificação nunca roda.\n- Base com data muito antiga em servidor que recebe atualizações: toda verificação acusa centenas de diferenças, e ninguém mais lê o resultado."
  },
  {
   "id": "LS-RHEL-013",
   "titulo": "Manter pronta e ensaiada uma correção de emergência aplicada em rodízio por automação",
   "tecnologia": "rhel",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "RHEL 8 e 9, com Ansible Automation Platform 2.x ou ansible-core",
   "status": "rascunho",
   "arquivo": "catalogo/rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md",
   "problema": "Quando a Red Hat publica a correção de uma falha crítica, o pacote corrigido fica disponível no mesmo dia. Em muitos ambientes, ele só chega aos servidores dias ou semanas depois:",
   "beneficio": "A correção de uma falha crítica passa a chegar a todos os servidores RHEL em horas, e não em dias:",
   "avaliacao": "**1. Onde a correção está pendente.** Em cada servidor, só com leitura:\n\n```bash\ndnf updateinfo list --security\ndnf updateinfo list --advisory RHSA-AAAA:NNNN\ndnf history list | head -5\n```\n\nO primeiro lista as atualizações de segurança pendentes. O segundo mostra se um advisory específico se aplica ao servidor. O terceiro mostra quando o servidor recebeu atualizações pela última vez.\n\n**2. Se existe o caminho rápido.** Pergunte e confira:\n\n- Existe um playbook, ou job template no AAP, que aplica um advisory em todos os servidores, em lotes? Quando foi a última execução?\n- Ele foi usado em um ensaio, em homologação, com reinício?\n- O processo de mudanças aceita esse job em uma correção crítica, sem esperar a janela mensal?\n- Com Satellite: quanto tempo leva para uma errata nova chegar à Content View dos servidores de produção?\n\n**3. O último caso real.** Pegue a última CVE crítica que afetou o RHEL no ambiente, por exemplo uma da [lista da mitigação imediata](docs/cves-criticas.md). Compare a data do advisory com a data em que o último servidor recebeu a correção. O `dnf history` de cada servidor mostra essa data.\n\nComo interpretar:\n\n- **Exposto:** não existe automação para aplicar a correção, ou ela nunca foi executada, ou o último caso real levou mais de alguns dias.\n- **Parcial:** a automação existe, mas cobre só parte dos servidores, nunca foi ensaiada com reinício ou depende de uma janela de mudança.\n- **Aplicado:** a automação cobre todos os servidores, foi ensaiada, está autorizada para emergências e o último caso real levou horas."
  },
  {
   "id": "LS-JBOSS-001",
   "titulo": "Fechar as interfaces de gerenciamento do JBoss EAP para a rede",
   "tecnologia": "jboss-eap",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "JBoss EAP 5.x, 6.x, 7.x",
   "status": "rascunho",
   "arquivo": "catalogo/jboss-eap/LS-JBOSS-001-interfaces-de-gerenciamento.md",
   "problema": "As interfaces de gerenciamento do JBoss EAP permitem implantar aplicações e alterar a configuração do servidor, o que equivale a executar código no host. Em versões legadas, é comum estarem expostas para toda a rede interna, com credenciais fracas ou, no EAP 5, sem autenticação.",
   "beneficio": "O caminho mais simples para tomar um JBoss — implantar uma aplicação pelo console — deixa de existir para quem está na rede. Um servidor invadido não consegue mais usar o gerenciamento dos vizinhos para se espalhar, e ataques conhecidos contra consoles de versões legadas perdem o alvo, mesmo sem atualizar o produto.",
   "avaliacao": "No servidor:\n\n```bash\nss -tlnp | grep -E ':(9990|9993|9999|1098|1099|4444|4445|4446)\\s'\n```\n\nQualquer linha escutando em `0.0.0.0`, `*`, `[::]` ou em um IP de rede (diferente de `127.0.0.1`) indica interface exposta.\n\nNo EAP 5, verifique também os consoles implantados:\n\n```bash\nls $JBOSS_HOME/server/*/deploy | grep -E 'jmx-console|web-console|admin-console|management|http-invoker'\n```\n\nA partir de outro servidor da rede, confirme o que é alcançável:\n\n```bash\ncurl -s -o /dev/null -w '%{http_code}\\n' --max-time 5 http://<servidor>:9990/management\ncurl -s -o /dev/null -w '%{http_code}\\n' --max-time 5 http://<servidor>:8080/jmx-console/\n```"
  },
  {
   "id": "LS-JBOSS-002",
   "titulo": "Limitar as conexões de saída do processo JBoss ao estritamente necessário",
   "tecnologia": "jboss-eap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "JBoss EAP 5.x, 6.x, 7.x sobre RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md",
   "problema": "Um JBoss EAP legado que não pode ser atualizado precisa ser tratado como um servidor que **será** invadido. Quando isso acontece, o invasor herda tudo o que o processo Java pode fazer — e, por padrão, ele pode abrir conexões para qualquer endereço e porta da rede interna: SSH dos vizinhos, outros bancos de dados, consoles de gerenciamento, a API do OpenShift.",
   "beneficio": "Um JBoss invadido passa a alcançar apenas o que já alcançava legitimamente: o seu banco de dados e as suas integrações. Varredura da rede interna, SSH para servidores vizinhos, acesso a outros bancos e download de ferramentas a partir da internet deixam de funcionar para o invasor.",
   "avaliacao": "Confirme o usuário do processo e veja para onde ele se conecta hoje:\n\n```bash\nps -o user=,pid=,cmd= -C java | grep -i jboss\nss -tnp | grep java\n```\n\nSe não existe nenhuma regra de saída para esse usuário (`nft list ruleset | grep skuid` vazio), o processo pode alcançar toda a rede: **exposto**."
  },
  {
   "id": "LS-JBOSS-003",
   "titulo": "Auditar a execução de processos pelo usuário do JBoss",
   "tecnologia": "jboss-eap",
   "pilar": "detectar",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "JBoss EAP 5.x, 6.x, 7.x sobre RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/jboss-eap/LS-JBOSS-003-auditoria-de-processos.md",
   "problema": "Depois de explorar um JBoss, o invasor quase sempre executa comandos do sistema: um shell, `id`, `whoami`, `curl`, `wget`, `ssh`. Um servidor de aplicação saudável raramente faz isso depois de iniciado. Essa diferença é um sinal de detecção barato e de alta precisão, e na maioria dos ambientes ninguém o está coletando.",
   "beneficio": "A invasão de um JBoss passa a ser percebida no primeiro comando que o invasor executa, e não semanas depois, pelo dano causado. O alerta tem pouquíssimos falsos positivos, porque um servidor de aplicação em operação normal quase não executa programas.",
   "avaliacao": "```bash\nsystemctl is-active auditd\nauditctl -l | grep -E 'ls_jboss_exec' || echo \"sem regra de auditoria para o JBoss\"\n```\n\nSem regra, a execução de comandos pelo JBoss não deixa rastro: **sem detecção**."
  },
  {
   "id": "LS-JBOSS-004",
   "titulo": "Enviar os logs do JBoss EAP para um syslog central",
   "tecnologia": "jboss-eap",
   "pilar": "detectar",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "JBoss EAP 5.x, 6.x, 7.x sobre RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md",
   "problema": "O `server.log` de um JBoss registra erros de desserialização, implantações inesperadas, falhas de autenticação e exceções que costumam acompanhar uma tentativa de exploração. Esse arquivo fica no diretório do próprio servidor, pertence ao usuário do JBoss e pode ser apagado ou alterado por quem invadir o processo.",
   "beneficio": "O que o JBoss registra passa a ter uma cópia fora do servidor, que o invasor não alcança. A equipe consegue ver a tentativa de exploração enquanto ela acontece e, depois, reconstruir o incidente sem depender do host comprometido.",
   "avaliacao": "```bash\ngrep -rEsh 'imfile|server\\.log' /etc/rsyslog.conf /etc/rsyslog.d/ || echo \"rsyslog não lê o log do JBoss\"\n```\n\nNo EAP 6 e 7, verifique também se há um handler de syslog configurado:\n\n```bash\n$JBOSS_HOME/bin/jboss-cli.sh --connect --command='/subsystem=logging:read-children-names(child-type=syslog-handler)'\n```\n\nSem leitura pelo rsyslog e sem handler de syslog, o log do JBoss existe apenas no servidor: **sem detecção central**."
  },
  {
   "id": "LS-JBOSS-005",
   "titulo": "Impedir que a JVM do JBoss execute shell e outros programas do sistema",
   "tecnologia": "jboss-eap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "JBoss EAP 7.x e 8.x sobre RHEL 8 (8.6 ou superior) e RHEL 9",
   "status": "rascunho",
   "arquivo": "catalogo/jboss-eap/LS-JBOSS-005-jvm-sem-execucao-de-programas.md",
   "problema": "Quem explora um JBoss quase sempre passa a executar programas do sistema operacional a partir da JVM: um shell, `id`, `curl`, `wget`, `ssh`. É assim que o invasor reconhece o host, baixa ferramentas e parte para os vizinhos. Um servidor de aplicação saudável, depois de iniciado, raramente executa qualquer programa.",
   "beneficio": "A falha que dá execução de comandos no JBoss deixa de entregar um shell. As cargas mais comuns, que chamam um interpretador ou uma ferramenta de rede, falham no primeiro passo, e o invasor fica restrito ao que consegue fazer por dentro da própria JVM.",
   "avaliacao": "Descubra o usuário, o UID e o diretório do JDK em uso:\n\n```bash\nps -o user=,pid=,cmd= -C java | grep -i jboss\nreadlink -f /proc/$(pgrep -o -u jboss java)/exe\n```\n\nO segundo comando devolve o caminho real da JVM, por exemplo um diretório abaixo de `/usr/lib/jvm/`. Anote o diretório: a regra usa esse prefixo.\n\nVerifique se há bloqueio:\n\n```bash\nsystemctl is-active fapolicyd\nfapolicyd-cli --list | grep -E 'perm=execute.*uid='\n```\n\n- `fapolicyd` inativo, ou nenhuma regra com o UID do JBoss: a JVM executa qualquer programa do host, **exposto**.\n- Regra com `allow_log`: em observação, ainda sem bloqueio.\n- Regra com `deny_log` ou `deny_audit`, com o UID e o diretório corretos: controle ativo.\n\nVeja também o que a JVM executa hoje, pela auditoria do LS-JBOSS-003. Tudo o que aparecer fora da partida do serviço precisa ser entendido antes do bloqueio:\n\n```bash\nausearch -k ls_jboss_exec -i --start this-month | grep -o 'exe=[^ ]*' | sort | uniq -c\n```"
  },
  {
   "id": "LS-JBOSS-008",
   "titulo": "Atualizar o JBoss EAP por procedimento automatizado e ensaiado, uma instância por vez",
   "tecnologia": "jboss-eap",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "JBoss EAP 7.4 e 8.x em RHEL 8 e 9, instalados por ZIP, pelo instalador ou por RPM",
   "status": "rascunho",
   "arquivo": "catalogo/jboss-eap/LS-JBOSS-008-atualizacao-automatizada-e-ensaiada.md",
   "problema": "O JBoss EAP é, quase sempre, a porta de entrada mais exposta do ambiente: atende a internet, roda código de terceiros e tem um histórico longo de falhas críticas. A Red Hat publica as correções em atualizações cumulativas, mas aplicá-las costuma ser um evento raro e manual:",
   "beneficio": "A correção do JBoss EAP passa a chegar a todas as instâncias em horas:",
   "avaliacao": "Os comandos abaixo só leem. `$JBOSS_HOME` é o diretório da instalação.\n\n**1. Como a instância foi instalada:**\n\n```bash\nrpm -qf \"$JBOSS_HOME/bin/standalone.sh\"\n```\n\nSe o arquivo pertence a um pacote, a instalação é por RPM. Se não pertence, foi pelo ZIP ou pelo instalador.\n\n**2. Em que nível de atualização ela está, e o que falta:**\n\n| Instalação | Comando | O que mostra |\n|---|---|---|\n| EAP 8 (ZIP ou instalador) | `jboss-eap-installation-manager.sh history --dir \"$JBOSS_HOME\"` | As atualizações já aplicadas |\n| EAP 8 (ZIP ou instalador) | `jboss-eap-installation-manager.sh update list --dir \"$JBOSS_HOME\"` | As atualizações disponíveis e ainda não aplicadas |\n| EAP 7.4 (ZIP ou instalador) | `\"$JBOSS_HOME/bin/jboss-cli.sh\" \"patch info\"` | A versão e a atualização cumulativa aplicada |\n| RPM | `dnf updateinfo list --security` | As atualizações de segurança pendentes, inclusive as do EAP |\n\nO `patch info` foi escrito na mesma forma do `patch apply` das notas da versão do EAP 7.4, sem conectar a um servidor. Confira em laboratório se ele funciona assim na sua instalação.\n\nCompare o resultado com a última atualização publicada para a versão, que aparece nas notas da versão no portal da Red Hat.\n\n**3. Se existe o caminho rápido.** Pergunte e confira:\n\n- Existe um procedimento escrito e automatizado que atualiza todas as instâncias, uma por vez? Quando foi usado pela última vez?\n- Ele inclui retirar a instância do balanceador e devolvê-la, e conferir a aplicação antes de seguir?\n- O processo de mudanças aceita aplicá-lo em uma correção crítica, sem esperar a janela?\n\n**4. O último caso real.** Compare a data de publicação da última atualização com correção de segurança crítica para o EAP em uso com a data em que a última instância de produção a recebeu.\n\nComo interpretar:\n\n- **Exposto:** as instâncias estão atrás da última atualização disponível e não há procedimento automatizado, ou o último caso real levou mais de alguns dias.\n- **Parcial:** o procedimento existe, mas é manual, cobre só parte das instâncias ou depende de janela.\n- **Aplicado:** todas as instâncias estão na última atualização, o procedimento é automatizado, foi ensaiado e o último caso real levou horas.\n- **Não se aplica:** EAP 5, ou EAP 6 e 7.4 sem contrato de suporte estendido. A instância precisa dos controles de contenção e de um plano de migração."
  },
  {
   "id": "LS-AAP-001",
   "titulo": "Restringir a chave de automação aos nós de execução do AAP",
   "tecnologia": "aap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "Ansible Automation Platform 2.x; hosts gerenciados RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-001-chave-de-automacao-restrita.md",
   "problema": "O Ansible Automation Platform acessa os servidores gerenciados com uma credencial de máquina, em geral uma chave SSH de uma conta de serviço com `sudo`. A chave pública correspondente está em **todos** os servidores, quase sempre sem restrição.",
   "beneficio": "A credencial mais poderosa do ambiente deixa de funcionar fora do lugar onde deveria estar. Uma cópia da chave privada obtida em um backup, repositório ou estação passa a não servir para nada, porque os servidores só a aceitam a partir dos nós de execução do AAP.",
   "avaliacao": "Em um host gerenciado:\n\n```bash\ngrep -vE '^\\s*(#|$)' ~<conta-de-automacao>/.ssh/authorized_keys | grep -v 'from='\n```\n\nCada linha retornada é uma chave aceita de qualquer origem: **exposta**.\n\nNo AAP, verifique quantos inventários e ambientes usam a mesma credencial de máquina. Uma única credencial para produção e não produção amplia o alcance de qualquer vazamento."
  },
  {
   "id": "LS-AAP-002",
   "titulo": "Exigir MFA no provedor de identidade usado pelo AAP",
   "tecnologia": "aap",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "Ansible Automation Platform 2.4 e 2.5 ou superior, com autenticação externa",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-002-mfa-no-provedor-de-identidade.md",
   "problema": "O Ansible Automation Platform dispara jobs com credenciais que alcançam quase todos os servidores do ambiente. Quando o login na plataforma depende apenas de usuário e senha, uma senha obtida por phishing, reutilizada de outro serviço ou lida em uma estação comprometida basta para que o invasor execute automação privilegiada em nome de um operador.",
   "beneficio": "Uma senha vazada, sozinha, deixa de abrir o AAP. Para chegar à automação o invasor passa a precisar também do segundo fator do usuário. Phishing simples de senha e reutilização de senha de outro serviço deixam de ser suficientes.",
   "avaliacao": "1. Liste os métodos de autenticação ativos. No AAP 2.5 ou superior: **Access Management > Authentication Methods**. No AAP 2.4: **Settings > Authentication** do automation controller.\n2. Para cada método externo, verifique no provedor de identidade se a política aplicada à aplicação do AAP exige segundo fator.\n3. Faça o teste direto: entre com um usuário de teste que não tenha segundo fator cadastrado.\n\nInterpretação:\n\n- Só existe o método local, ou o login externo conclui sem pedir segundo fator: **exposto**.\n- O método externo é do tipo em que a senha é digitada na tela do próprio AAP (LDAP, por exemplo): o segundo fator depende do que o serviço de diretório oferece e, em geral, não é aplicado. Trate como exposto até provar o contrário.\n- MFA exigido só para alguns grupos: verifique se todos os usuários com acesso a credenciais e job templates de produção estão cobertos."
  },
  {
   "id": "LS-AAP-003",
   "titulo": "Reservar o System Administrator a contas de emergência",
   "tecnologia": "aap",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "Ansible Automation Platform 2.4 e 2.5 ou superior",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-003-administrador-somente-break-glass.md",
   "problema": "Um usuário do tipo System Administrator (no AAP 2.5 ou superior, **Ansible Automation Platform Administrator**) tem leitura e escrita sobre toda a instalação: todas as organizações, todos os inventários, todas as credenciais e todas as configurações. Com essa conta é possível executar qualquer comando em qualquer servidor gerenciado.",
   "beneficio": "O comprometimento da conta de um operador passa a dar ao invasor apenas o que aquele operador podia fazer: os job templates e inventários do time dele, e não a plataforma inteira.",
   "avaliacao": "No automation controller 2.4:\n\n```bash\ncurl -s -H \"Authorization: Bearer <token>\" \\\n  \"https://aap.exemplo.com.br/api/v2/users/?is_superuser=true\" | jq -r '.results[].username'\n```\n\nNo AAP 2.5 ou superior, os usuários passaram para a API do gateway (`/api/gateway/v1/users/`). O caminho mais seguro é a tela **Access Management > Users**, coluna **User type**. Contas migradas de versões anteriores podem aparecer como *Normal* e ainda assim ter administração de um serviço (Automation Execution, Automation Decisions ou Automation Content): abra o usuário para conferir.\n\nVerifique também se algum mapeamento do provedor de identidade concede privilégio de administrador a um grupo inteiro.\n\nInterpretação:\n\n- Mais administradores do que contas de emergência previstas (uma ou duas): **exposto**.\n- Usuários nominais de uso diário como administradores: **exposto**.\n- A conta `admin` usada por mais de uma pessoa, ou com `last_login` recente sem incidente registrado: **exposto**."
  },
  {
   "id": "LS-AAP-004",
   "titulo": "Restringir o acesso ao sistema operacional dos nós do AAP",
   "tecnologia": "aap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "Ansible Automation Platform 2.4 e 2.5 ou superior, instalado em RHEL 8 e 9 (RPM ou contêiner)",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-004-acesso-ao-so-dos-nos.md",
   "problema": "Os controles de acesso da interface do AAP não valem para quem entra no sistema operacional dos nós. Nesses servidores estão a chave que decifra as credenciais guardadas no banco, a senha do banco de dados e os certificados da plataforma. Esses arquivos ficam sem criptografia, porque os serviços precisam lê-los ao iniciar, e são protegidos apenas por permissões UNIX: `root` e a conta de serviço `awx` conseguem lê-los.",
   "beneficio": "O caminho para as credenciais da automação passa a ser um só: a interface e a API do AAP, com autenticação, papéis e registro. Comprometer uma conta comum de sistema operacional em um nó da plataforma deixa de dar acesso à chave e ao banco.",
   "avaliacao": "Em cada nó da plataforma (controller, banco de dados, hub, gateway, nós de execução):\n\n```bash\ngetent group wheel\ngrep -rEs '^[^#]*\\b(awx|postgres)\\b' /etc/sudoers /etc/sudoers.d/\nsudo -l -U awx\nsudo -l -U postgres\npasswd -S awx postgres\nls -l ~awx/.ssh/authorized_keys ~postgres/.ssh/authorized_keys 2>/dev/null\nawk -F: '$7 !~ /(nologin|false)$/ {print $1}' /etc/passwd\n```\n\nIndicadores de exposição:\n\n- Membros de `wheel`, ou de outro grupo com `sudo`, que não mantêm a plataforma.\n- Qualquer regra de `sudo` em que `awx` ou `postgres` aparecem: seja concedendo privilégio a essas contas, seja permitindo que outro usuário se torne uma delas (`(awx)`, `(postgres)`).\n- `awx` ou `postgres` com senha definida (o esperado em `passwd -S` é `LK`) ou com `authorized_keys`.\n- Contas com shell de login além das de serviço e das dos administradores.\n\nNa instalação em contêiner, os serviços rodam no Podman de um usuário dedicado, e os segredos da plataforma ficam nos Podman secrets desse usuário. Aplique as mesmas perguntas a essa conta."
  },
  {
   "id": "LS-AAP-005",
   "titulo": "Proteger a SECRET_KEY e manter cópia de segurança",
   "tecnologia": "aap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "Ansible Automation Platform 2.4 e 2.5 ou superior (os caminhos variam entre instalação RPM, em contêiner e por operador)",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-005-protecao-da-secret-key.md",
   "problema": "O automation controller guarda senhas, chaves SSH e tokens cifrados no banco de dados. A chave que cifra esses campos é a `SECRET_KEY`. Quem tem a chave e uma cópia do banco tem todas as credenciais que a automação usa, sem precisar passar pela interface.",
   "beneficio": "A cópia do banco e os backups deixam de ser, sozinhos, um caminho para as credenciais do ambiente: sem a chave, o conteúdo cifrado não serve ao invasor, e a chave passa a existir apenas onde precisa estar.",
   "avaliacao": "Instalação RPM, em cada nó do controller:\n\n```bash\nstat -c '%U:%G %a %n' /etc/tower/SECRET_KEY\nfind / -xdev -name 'SECRET_KEY*' -not -path '/proc/*' 2>/dev/null\n```\n\nInstalação em contêiner, com o usuário da instalação:\n\n```bash\npodman secret ls\nls -l ~/.local/share/containers/storage/secrets/filedriver/secretsdata.json\n```\n\nEm todos os casos, localize os arquivos de backup da plataforma e veja quem consegue lê-los.\n\nIndicadores de exposição:\n\n- O arquivo da chave legível por alguém além de `root` e da conta de serviço `awx`.\n- Cópias da chave fora do local original: diretórios pessoais, pastas do instalador, repositórios.\n- Backups em área compartilhada, sem criptografia, ou acessíveis a quem não administra a plataforma.\n- Ninguém sabe onde está a cópia de segurança da chave, ou ela só existe dentro dos próprios nós.\n\nNa instalação em contêiner, o arquivo dos Podman secrets guarda os valores em base64, e não cifrados. A proteção é a permissão do arquivo e o acesso à conta, tratados em [LS-AAP-004](catalogo/aap/LS-AAP-004-acesso-ao-so-dos-nos.md)."
  },
  {
   "id": "LS-AAP-006",
   "titulo": "Guardar as senhas do inventário de instalação em Ansible Vault",
   "tecnologia": "aap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "Ansible Automation Platform 2.4 e 2.5 ou superior, instalação RPM e em contêiner",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-006-senhas-do-instalador-em-vault.md",
   "problema": "O instalador do AAP recebe as senhas da plataforma como variáveis do arquivo de inventário: a do usuário `admin`, a do banco de dados, a do registro de imagens e as dos demais componentes. O exemplo de inventário da documentação traz essas variáveis em texto claro, e é assim que o arquivo costuma ficar.",
   "beneficio": "O inventário deixa de ser uma credencial. Ele pode ser versionado, copiado e revisado sem expor a plataforma, porque as senhas ficam em um arquivo cifrado à parte.",
   "avaliacao": "No diretório do instalador e em qualquer lugar onde o inventário esteja copiado:\n\n```bash\ngrep -nEi '^[^#]*(password|secret|token)[a-z_]*[[:space:]]*=' inventory\nhead -1 credentials.yml 2>/dev/null\ngit log --oneline -- inventory 2>/dev/null | head\n```\n\n- Variáveis de senha com valor no inventário: **exposto**. Exemplos de nomes: `admin_password`, `pg_password` e `registry_password` na instalação RPM; `controller_admin_password` e `gateway_admin_password` na instalação em contêiner. A lista completa varia por versão e por componente.\n- Arquivo de credenciais cuja primeira linha não começa com `$ANSIBLE_VAULT`: está em texto claro.\n- Inventário com senhas no histórico do Git: as senhas continuam expostas mesmo depois de removidas do arquivo atual."
  },
  {
   "id": "LS-AAP-007",
   "titulo": "Enviar os logs e o activity stream para um agregador central",
   "tecnologia": "aap",
   "pilar": "detectar",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "baixo",
   "custo": "baixo",
   "prioridade": 1,
   "versoes": "Ansible Automation Platform 2.4 e 2.5 ou superior",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-007-logs-e-activity-stream-em-agregador.md",
   "problema": "O AAP registra quem alterou o quê no **activity stream**: criação de usuários, mudanças em credenciais, concessão de papéis, alteração de job templates. Registra também cada job executado e os eventos de cada tarefa. Por padrão, tudo isso fica no banco de dados e nos arquivos da própria plataforma.",
   "beneficio": "O uso da automação passa a ter um registro fora do alcance de quem controla a plataforma. Depois de um incidente, é possível responder quais jobs rodaram, com quais credenciais, contra quais servidores e a pedido de quem, mesmo que o AAP tenha sido alterado.",
   "avaliacao": "No automation controller 2.4:\n\n```bash\ncurl -s -H \"Authorization: Bearer <token>\" \\\n  https://aap.exemplo.com.br/api/v2/settings/logging/ \\\n  | jq '{LOG_AGGREGATOR_ENABLED, LOG_AGGREGATOR_HOST, LOG_AGGREGATOR_TYPE, LOG_AGGREGATOR_LOGGERS}'\n```\n\nPela interface: **Settings > Logging settings** no AAP 2.4; **Settings > Automation Execution > Logging** no AAP 2.5 ou superior. Na 2.5 ou superior a API do controller fica atrás do gateway; confira o caminho na raiz `/api/` da instalação.\n\n- `LOG_AGGREGATOR_ENABLED` igual a `false`, ou sem host definido: **sem detecção central.**\n- `activity_stream` fora da lista de loggers: as alterações de configuração não saem da plataforma.\n- **Enable Activity Stream** desativado nas configurações de sistema: o registro nem sequer é gerado.\n- Configuração presente, mas apontando para um destino que não recebe: faça o teste da seção de validação."
  },
  {
   "id": "LS-AAP-008",
   "titulo": "Autenticar pelo IdP corporativo, sem contas locais compartilhadas",
   "tecnologia": "aap",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Ansible Automation Platform 2.4 (por componente) e 2.5 ou superior (platform gateway)",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-008-idp-corporativo-sem-contas-compartilhadas.md",
   "problema": "Contas locais do AAP têm vida própria: não seguem a política de senhas da empresa, não são desativadas quando a pessoa sai e não passam pelo segundo fator. Quando, além disso, são compartilhadas — o `admin` que o time inteiro conhece, o usuário `operador` usado por três turnos —, a senha circula em mensagens e planilhas, e o registro de quem fez o quê deixa de existir.",
   "beneficio": "O acesso ao AAP passa a seguir o ciclo de vida da identidade corporativa: quem sai da empresa ou muda de função perde o acesso no mesmo momento, e a política de senha e o segundo fator ([LS-AAP-002](catalogo/aap/LS-AAP-002-mfa-no-provedor-de-identidade.md)) valem para todos.",
   "avaliacao": "No automation controller 2.4:\n\n```bash\ncurl -s -H \"Authorization: Bearer <token>\" \\\n  \"https://aap.exemplo.com.br/api/v2/users/?page_size=200\" \\\n  | jq -r '.results[] | [.username, (.external_account // \"local\"), (.ldap_dn // \"\"), (.last_login // \"nunca\")] | @tsv'\n```\n\nNo AAP 2.5 ou superior, use **Access Management > Users** e **Access Management > Authentication Methods**. Os usuários ficam na API do gateway (`/api/gateway/v1/users/`).\n\nIndicadores de exposição:\n\n- Nenhum método de autenticação externo configurado.\n- Contas locais com nome genérico (`operador`, `suporte`, `ansible`, `deploy`) e login recente.\n- A conta `admin` com uso frequente.\n- Contas locais de pessoas que já não fazem parte do time."
  },
  {
   "id": "LS-AAP-009",
   "titulo": "Separar as credenciais por finalidade e ambiente",
   "tecnologia": "aap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Ansible Automation Platform 2.x; hosts gerenciados RHEL 7, 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-009-credenciais-por-finalidade-e-ambiente.md",
   "problema": "É comum existir no AAP uma única credencial de máquina, usada em todos os job templates: a mesma chave SSH, da mesma conta com `sudo`, vale em desenvolvimento, homologação e produção, para aplicar correções, publicar aplicações e coletar inventário.",
   "beneficio": "O alcance de uma credencial passa a ser o de um ambiente e de uma finalidade. Quem compromete a automação de desenvolvimento chega aos servidores de desenvolvimento, e não aos de produção. Uma chave vazada obriga a trocar um par de chaves em um grupo de servidores, e não em todos.",
   "avaliacao": "No AAP, liste as credenciais e veja em quantos job templates e ambientes cada uma é usada. Pela interface, em **Credentials**; no automation controller 2.4, pela API:\n\n```bash\ncurl -s -H \"Authorization: Bearer <token>\" \\\n  \"https://aap.exemplo.com.br/api/v2/job_templates/?page_size=200\" \\\n  | jq -r '.results[] | [.name, .summary_fields.inventory.name, ([.summary_fields.credentials[].name] | join(\",\"))] | @tsv'\n```\n\nEm um host de produção e em um de não produção, compare as chaves aceitas pela conta de automação:\n\n```bash\nssh-keygen -lf ~<conta-de-automacao>/.ssh/authorized_keys\n```\n\nIndicadores de exposição:\n\n- A mesma credencial de máquina em job templates de inventários de ambientes diferentes.\n- A mesma impressão digital de chave em hosts de produção e de não produção.\n- Uma única conta de automação, com `sudo` irrestrito, usada para todas as finalidades.\n- Credenciais de outros tipos (repositório de código, registro de imagens, nuvem) com privilégio de escrita onde só a leitura é necessária."
  },
  {
   "id": "LS-AAP-010",
   "titulo": "Segmentar a rede dos nós do AAP",
   "tecnologia": "aap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "baixo",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Ansible Automation Platform 2.4 e 2.5 ou superior, instalado em RHEL 8 e 9",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-010-segmentacao-de-rede-dos-nos.md",
   "problema": "Os nós do AAP expõem serviços que só interessam à própria plataforma: o PostgreSQL com as credenciais cifradas, a malha de automação (receptor) que distribui jobs e, no AAP 2.5 ou superior, o Redis. Quando esses servidores ficam em uma rede comum, qualquer host invadido da mesma rede pode tentar o banco de dados, a malha e o SSH dos nós.",
   "beneficio": "Um servidor invadido em outra parte do ambiente deixa de alcançar o banco de dados, a malha e o SSH da plataforma. O único serviço do AAP visível fora dos seus nós passa a ser a interface HTTPS, e apenas para as redes de onde os usuários realmente acessam.",
   "avaliacao": "Em cada nó:\n\n```bash\nss -tlnp\nfirewall-cmd --get-active-zones\nfirewall-cmd --list-all-zones | grep -E '^\\S|sources:|services:|ports:|rich rules:'\n```\n\nDe um servidor que **não** faz parte da plataforma, verifique o que responde:\n\n```bash\nfor porta in 22 443 5432 6379 27199; do\n  timeout 3 bash -c \"<\/dev/tcp/192.0.2.30/$porta\" 2>/dev/null && echo \"$porta aberta\"\ndone\n```\n\nInterpretação: de um servidor comum, o esperado é que nenhuma dessas portas responda. De uma estação de usuário, apenas a 443. Qualquer resposta em 5432, 6379 ou 27199 fora dos nós da plataforma é **exposição**."
  },
  {
   "id": "LS-AAP-011",
   "titulo": "Centralizar a propriedade das credenciais e conceder aos times apenas o papel Use",
   "tecnologia": "aap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Ansible Automation Platform 2.4 e 2.5 ou superior",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-011-credenciais-com-propriedade-central.md",
   "problema": "No AAP, quem administra uma credencial pode alterá-la, trocar o segredo, associá-la a outros job templates e conceder acesso a outras pessoas. Quando cada time cria e administra as próprias credenciais, ou quando elas pertencem a usuários individuais, ninguém sabe ao certo quantas credenciais com acesso a produção existem, quem pode usá-las e quem pode repassá-las.",
   "beneficio": "O número de contas capazes de alterar ou redistribuir credenciais cai para o do time da plataforma. Comprometer a conta de um operador dá ao invasor o uso das credenciais daquele time, nos job templates daquele time, mas não a capacidade de ampliar esse acesso nem de trocar segredos.",
   "avaliacao": "Pela interface, abra cada credencial e veja as abas de acesso de usuários e de times. No automation controller 2.4, pela API:\n\n```bash\n# credenciais sem organização (pertencem a usuários)\ncurl -s -H \"Authorization: Bearer <token>\" \\\n  \"https://aap.exemplo.com.br/api/v2/credentials/?organization__isnull=true\" | jq -r '.results[].name'\n\n# quem tem acesso a uma credencial, e com quais papéis\ncurl -s -H \"Authorization: Bearer <token>\" \\\n  \"https://aap.exemplo.com.br/api/v2/credentials/<id>/access_list/\" \\\n  | jq -r '.results[] | [.username, ([.summary_fields.direct_access[].role.name] | join(\",\"))] | @tsv'\n```\n\nNo AAP 2.5 ou superior, os nomes dos papéis e os caminhos da API mudam; use as abas de acesso da credencial e confira os caminhos na raiz `/api/` da instalação.\n\nIndicadores de exposição:\n\n- Credenciais sem organização, pertencentes a usuários individuais.\n- Papel de administração de credenciais nas mãos de usuários ou times fora do time da plataforma.\n- Papéis concedidos diretamente a usuários, e não a times.\n- Credenciais duplicadas com o mesmo segredo em organizações diferentes."
  },
  {
   "id": "LS-AAP-012",
   "titulo": "Publicar apenas o Platform Gateway como entrada",
   "tecnologia": "aap",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Ansible Automation Platform 2.5 ou superior",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-012-entrada-somente-pelo-gateway.md",
   "problema": "No AAP 2.5 ou superior, o Platform Gateway é o serviço que autentica, autoriza e serve a interface unificada. Controllers, private automation hub e Event-Driven Ansible continuam escutando HTTPS, mas esse acesso direto existe sobretudo para compatibilidade com instalações migradas da 2.4.",
   "beneficio": "Todo acesso humano e de integração à plataforma passa por um único ponto: o Platform Gateway. Contas locais órfãs, tokens de componente e papéis que só existem atrás do gateway deixam de ser alcançáveis a partir da rede externa à plataforma.",
   "avaliacao": "**1. Inventariar o que responde na 443** a partir de uma estação da rede de usuários (não de um nó da plataforma):\n\n```bash\nfor alvo in aap.exemplo.com.br controller.exemplo.com.br \\\n            hub.exemplo.com.br eda.exemplo.com.br; do\n  codigo=$(curl -sk -o /dev/null -w '%{http_code}' --connect-timeout 5 \"https://$alvo/\" || echo falha)\n  echo \"$alvo $codigo\"\ndone\n```\n\n**2. Conferir o balanceador e o DNS.** Liste os backends HTTPS e os registros que apontam para IPs de controller, hub ou EDA. Qualquer nome ainda usado por pessoas ou scripts, fora do FQDN do gateway, é entrada paralela.\n\n**3. Procurar URLs legadas em scripts e job templates** (variáveis de ambiente, cofres, inventários de automação) com caminhos como `/api/v2/` apontando para o host do controller, e não para o gateway.\n\nInterpretação: de fora da plataforma, só o FQDN do gateway (e, se houver, o balanceador à frente dele) deve responder. Resposta HTTPS de controller, hub ou EDA a partir da rede de usuários é **exposição**. Comunicação interna entre os próprios nós da plataforma na 443 é esperada e não conta como entrada externa."
  },
  {
   "id": "LS-AAP-013",
   "titulo": "Autenticar integrações com OAuth ou PAT do gateway",
   "tecnologia": "aap",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Ansible Automation Platform 2.5 ou superior",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-013-tokens-e-oauth-no-gateway.md",
   "problema": "Pipelines, portais e scripts costumam falar com o AAP usando usuário e senha de administrador (basic auth) ou tokens criados ainda no automation controller da 2.4. Tokens antigos do gateway e do controller chegaram a valer por mil anos; mesmo depois da correção que reduziu o padrão para um ano, esses tokens já emitidos mantêm a validade longa até serem revogados.",
   "beneficio": "Cada integração passa a ter um token próprio, criado no Platform Gateway, com escopo mínimo e dono definido. A senha de administrador deixa de circular em scripts, e tokens legados de componente ou de validade milenar deixam de abrir a API.",
   "avaliacao": "**1. Basic auth do gateway.** Em **Settings > Platform gateway**, confira se **Gateway basic auth enabled** está ativo. Se estiver, qualquer cliente ainda pode autenticar com usuário e senha na API do gateway.\n\n**2. Listar tokens e aplicações OAuth** em **Access Management > OAuth Applications** e, por usuário, na aba **Tokens**. Pela API do gateway (ajuste o token de avaliação):\n\n```bash\ncurl -s -H \"Authorization: Bearer <token>\" \\\n  \"https://aap.exemplo.com.br/api/gateway/v1/tokens/?page_size=200\" \\\n  | jq -r '.results[] | [.id, .user, .application, .scope, .expires] | @tsv'\n```\n\n**3. Procurar senhas e tokens em claro** em repositórios de automação, variáveis de CI e inventários (sem imprimir o segredo no terminal compartilhado).\n\nIndicadores de exposição:\n\n- Scripts com usuário `admin` (ou outro administrador) e senha via basic auth.\n- Tokens com data de expiração da ordem de séculos ou criados antes do patch que reduziu o padrão para um ano (documentação: tokens anteriores a esse patch no gateway/controller 2.4 mantêm validade de mil anos).\n- Token de conta com System Administrator usado por várias ferramentas.\n- Aplicações OAuth sem responsável conhecido."
  },
  {
   "id": "LS-AAP-014",
   "titulo": "Eliminar segredos de playbooks e extra_vars",
   "tecnologia": "aap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "baixo",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Ansible Automation Platform 2.4 e 2.5 ou superior",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-014-sem-segredos-em-playbooks-e-extra-vars.md",
   "problema": "Senhas, tokens e chaves acabam no lugar errado: no YAML do playbook, em `group_vars`, no campo Extra Variables do job template, em respostas de survey do tipo texto e em `extra_vars` passados na API de lançamento.",
   "beneficio": "O alcance de quem só lê projetos e jobs deixa de incluir senhas. Para usar o segredo, é preciso o papel de **Use** sobre uma credencial — conjunto pequeno, auditável e revogável.",
   "avaliacao": "Os passos mostram **onde** há suspeita, sem despejar o valor em tickets ou chats.\n\n**1. Extra Variables nos job templates** (automation controller / execution). Pela API, ajuste o host (gateway na 2.5 ou superior):\n\n```bash\ncurl -s -H \"Authorization: Bearer <token>\" \\\n  \"https://aap.exemplo.com.br/api/v2/job_templates/?page_size=200\" \\\n  | jq -r '\n    .results[]\n    | select(.extra_vars != null and .extra_vars != \"\" and .extra_vars != \"{}\")\n    | select(.extra_vars | test(\"passw|secret|token|api_?key|private_key|login\"; \"i\"))\n    | [.id, .name] | @tsv'\n```\n\n**2. Surveys.** Liste surveys cujo tipo de resposta não é `password` mas cujo nome ou variável sugere segredo, e surveys que ainda guardam valor padrão.\n\n**3. Repositórios dos projetos.** Nos clones usados pelo controller (ou no SCM), procure padrões em playbooks e vars — sem publicar o trecho completo:\n\n```bash\ngrep -RIn -E 'password:|passwd:|ansible_password:|api_token:|secret:' \\\n  --include='*.yml' --include='*.yaml' . | head\n```\n\n**4. Saída de jobs.** Em jobs recentes, procure tarefas sem `no_log` que exibem `ansible_password`, tokens ou conteúdo de cofres; e job templates de produção com verbosidade de debug.\n\nInterpretação: cada acerto é candidato. Segredo confirmado em claro no Git, em `extra_vars` ou em log de job deve ser tratado como **exposto**."
  },
  {
   "id": "LS-AAP-015",
   "titulo": "Exigir TLS verify-full nas conexões com o PostgreSQL",
   "tecnologia": "aap",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Ansible Automation Platform 2.5 ou superior, instalação RPM e em contêiner",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-015-tls-verify-full-no-postgresql.md",
   "problema": "O banco PostgreSQL do AAP guarda as credenciais de automação cifradas, a `SECRET_KEY` relacionada ao material criptográfico da plataforma e os registros de atividade. Por padrão, os componentes podem tentar conexão cifrada sem exigir verificação completa do certificado do servidor — e, na instalação RPM, o SSL no Postgres gerenciado pelo instalador chega desligado (`postgres_use_ssl` com padrão `false`).",
   "beneficio": "Gateway, controller, hub e Event-Driven Ansible só falam com o PostgreSQL autenticando o certificado do servidor (e, quando configurado, com certificado de cliente). Um serviço na rede que se passa pelo banco sem o certificado certo deixa de ser aceito.",
   "avaliacao": "**1. Inventário de instalação.** Confira as variáveis de segurança do banco.\n\nInstalação RPM — valores recomendados pela documentação de hardening:\n\n```text\npostgres_use_ssl=true\npg_sslmode=verify-full\nautomation_gateway_pg_sslmode=verify-full\nautomationcontroller_pg_sslmode=verify-full\nautomationhub_pg_sslmode=verify-full\nautomationedacontroller_pg_sslmode=verify-full\n```\n\nInstalação em contêiner — valores recomendados:\n\n```text\npostgresql_disable_tls=false\ngateway_pg_sslmode=verify-full\ncontroller_pg_sslmode=verify-full\nhub_pg_sslmode=verify-full\neda_pg_sslmode=verify-full\n```\n\nAusência de `postgres_use_ssl=true` (RPM) ou presença de `postgresql_disable_tls=true` (contêiner), e `sslmode` diferente de `verify-full` / `verify-ca` onde a política exige verificação, são **exposição**.\n\n**2. No servidor PostgreSQL**, confira se aceita só conexões SSL e qual é o certificado apresentado (ferramentas do próprio Postgres ou inspeção da configuração gerenciada pelo instalador). Não use um cliente qualquer da rede de aplicação: a porta 5432 não deve estar aberta para ela ([LS-AAP-010](catalogo/aap/LS-AAP-010-segmentacao-de-rede-dos-nos.md)).\n\n**3. Nos nós dos componentes**, inspecione a configuração de banco efetiva após a instalação (arquivos gerados pelo instalador) e confirme `sslmode` e caminhos de certificado — os caminhos exatos variam entre RPM, contêiner e operador; use o que a versão documentar."
  },
  {
   "id": "LS-AAP-016",
   "titulo": "Assinar e aprovar conteúdo no private automation hub",
   "tecnologia": "aap",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Ansible Automation Platform 2.5 ou superior com private automation hub",
   "status": "rascunho",
   "arquivo": "catalogo/aap/LS-AAP-016-assinatura-e-aprovacao-no-hub.md",
   "problema": "Collections e execution environments são o código que o AAP executa nos servidores gerenciados. Sem assinatura e sem aprovação no private automation hub, qualquer publicação — erro humano, conta de CI comprometida ou registro público espelhado sem curadoria — vira o próximo playbook privilegiado.",
   "beneficio": "Só entra em uso o conteúdo que a organização assinou e aprovou. Collections sem assinatura válida e imagens que não vêm do private hub deixam de ser o caminho silencioso para executar código em massa.",
   "avaliacao": "**1. Inventário de instalação do hub.** Verifique se o serviço de assinatura e a aprovação estão ligados. A documentação de conteúdo usa, entre outras:\n\n```text\nautomationhub_create_default_collection_signing_service=True\nautomationhub_auto_sign_collections=True\nautomationhub_require_content_approval=True\nautomationhub_collection_signing_service_key=/caminho/para/galaxy_signing_service.gpg\nautomationhub_collection_signing_service_script=/caminho/para/collection_signing.sh\n```\n\nNa instalação em contêiner, os nomes equivalentes começam com `hub_` (por exemplo `hub_collection_auto_sign`). Ausência de aprovação obrigatória ou de assinatura automática/manual operacionalizada é **exposição**.\n\n**2. Na interface.** Em **Automation Content > Collection Approvals**, confira se há fluxo de aprovação. Em **Automation Content > Signature Keys**, confira se existem chaves de collections e de containers. Em **Execution Environments**, veja se imagens de produção aparecem como assinadas.\n\n**3. Nos consumidores.** Nos hosts que instalam collections (incluindo builds de EE) e nos nós de execução:\n\n```bash\n# keyring usado pelo ansible-galaxy (exemplo; o caminho é o da organização)\ngpg --no-default-keyring --keyring ~/.ansible/pubring.kbx --list-keys\n```\n\nJob templates que apontam `registry.redhat.io`, `quay.io` ou registries fora do hub para EE de produção, sem política de assinatura no cliente de contêineres, são **exposição**."
  },
  {
   "id": "LS-GER-001",
   "titulo": "Isolar todos os namespaces de aplicação com uma única NetworkPolicy",
   "tecnologia": "geral",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "baixo",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "OpenShift 4.x com OVN-Kubernetes, para aplicações de qualquer tecnologia (JBoss EAP, Tomcat, PHP, Node.js, Python e outras)",
   "status": "rascunho",
   "arquivo": "catalogo/geral/LS-GER-001-isolar-namespaces-com-uma-networkpolicy.md",
   "problema": "Sem NetworkPolicy, a rede de pods do OpenShift é plana: qualquer pod alcança qualquer outro pod de qualquer namespace. Não importa a tecnologia da aplicação invadida, seja um JBoss EAP, um Tomcat, uma aplicação em PHP, em Node.js ou um produto de terceiros: a partir dela, o invasor fala diretamente com o banco de dados, o cache e as APIs internas de todas as outras aplicações do cluster.",
   "beneficio": "Com uma política só, igual em todos os namespaces de aplicação, cada namespace passa a aceitar conexões apenas dos próprios pods, do roteador do OpenShift, dos componentes de rede do host e do monitoramento. Um pod invadido deixa de alcançar os bancos, caches e APIs internas dos outros namespaces, mesmo que eles não tenham autenticação.",
   "avaliacao": "Liste os namespaces de aplicação sem nenhuma NetworkPolicy:\n\n```bash\nfor ns in $(oc get ns -o jsonpath='{.items[*].metadata.name}'); do\n  case \"$ns\" in openshift*|kube-*|default) continue ;; esac\n  [ \"$(oc get networkpolicy -n \"$ns\" --no-headers 2>/dev/null | wc -l)\" -eq 0 ] && echo \"$ns\"\ndone\n```\n\nTodo namespace listado aceita conexões de qualquer pod do cluster: **exposto**.\n\nVeja também quais namespaces já têm a política deste controle:\n\n```bash\noc get networkpolicy -A --field-selector metadata.name=ls-isolar-namespace\n```\n\nE confira que os namespaces da plataforma têm os rótulos que a política usa. Sem eles, a política bloqueia o roteador ou o monitoramento:\n\n```bash\noc get ns -l policy-group.network.openshift.io/ingress\noc get ns -l policy-group.network.openshift.io/host-network\noc get ns openshift-monitoring openshift-user-workload-monitoring\n```"
  },
  {
   "id": "LS-GER-002",
   "titulo": "Bloquear no Apache httpd as requisições que alcançam falhas de aplicações sem correção",
   "tecnologia": "geral",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Apache httpd 2.4 do RHEL 8 e 9 ou do Red Hat JBoss Core Services, à frente de qualquer aplicação HTTP (exemplos com JBoss EAP 5.x a 8.x)",
   "status": "rascunho",
   "arquivo": "catalogo/geral/LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md",
   "problema": "Todo ambiente antigo tem aplicações que ninguém consegue atualizar: o código-fonte se perdeu, o fornecedor deixou de existir, a versão do servidor de aplicação saiu de suporte ou a homologação leva meses. É comum em JBoss EAP, mas vale para qualquer aplicação web: Tomcat do JBoss Web Server, PHP, Node.js, Python ou um produto de terceiros publicado em servidor RHEL ou no OpenShift. Quando uma falha é descoberta em uma delas, por um boletim, um teste de invasão ou um incidente, a correção não chega a tempo. Às vezes não chega nunca.",
   "beneficio": "A requisição que alcança a falha é negada no proxy, antes de chegar à aplicação, e fica registrada. A aplicação continua vulnerável, mas deixa de ser explorável pelo caminho conhecido: é uma correção virtual, que compra o tempo necessário para corrigir, migrar ou aposentar o sistema.",
   "avaliacao": "No servidor do proxy, veja quais módulos estão carregados e quais regras já existem:\n\n```bash\nhttpd -M 2>/dev/null | grep -E 'proxy_module|rewrite_module|security2_module'\nrpm -q mod_security mod_security_crs\ngrep -rsnE '^\\s*(SecRuleEngine|SecRule |RewriteRule|ProxyPass |<Location)' /etc/httpd/conf /etc/httpd/conf.d /etc/httpd/modsecurity.d\n```\n\n- Nenhuma regra para os caminhos das aplicações do levantamento: a falha conhecida está alcançável, **exposto**.\n- `SecRuleEngine DetectionOnly`: o ModSecurity registra, mas não bloqueia.\n- `security2_module` ausente: só é possível negar por caminho, método e parâmetro simples.\n\nNo JBoss Core Services, o httpd fica em outro diretório: use o `httpd` e o diretório de configuração da instalação do produto.\n\nNo servidor da aplicação, veja se ela é alcançável sem passar pelo proxy. Para o JBoss EAP:\n\n```bash\nss -tlnp | grep java\n```\n\nPara outra tecnologia, troque `java` pelo nome do processo da aplicação. Porta de aplicação (no JBoss, 8080, 8443 ou a porta AJP 8009) escutando em `0.0.0.0`, `*`, `[::]` ou em um IP de rede só é aceitável se o firewall do host limitar a origem ao proxy. Confirme a partir de outro servidor da rede, que não seja o proxy:\n\n```bash\ncurl -s -o /dev/null -w '%{http_code}\\n' --max-time 5 http://<servidor-da-aplicacao>:<porta>/\n```\n\nQualquer resposta HTTP indica que o proxy pode ser contornado: **exposto**, mesmo com as regras no lugar."
  },
  {
   "id": "LS-GER-003",
   "titulo": "Bloquear com o ModSecurity requisições POST com conteúdo parecido com comandos de shell",
   "tecnologia": "geral",
   "pilar": "conter",
   "nota_beneficio": "alto",
   "impacto": "alto",
   "esforco": "medio",
   "custo": "alto",
   "prioridade": null,
   "versoes": "Apache httpd 2.4 com ModSecurity 2.9 do RHEL 8 e 9 ou do Red Hat JBoss Core Services, à frente de qualquer aplicação HTTP (exemplos com JBoss EAP 5.x a 8.x)",
   "status": "rascunho",
   "arquivo": "catalogo/geral/LS-GER-003-filtro-de-conteudo-com-modsecurity.md",
   "problema": "Quando uma aplicação web, em JBoss EAP ou em qualquer outra tecnologia, é explorada para executar comandos no servidor, o comando costuma chegar dentro da própria requisição, em um campo enviado por POST. Enquanto a falha não é localizada, o invasor continua usando o mesmo caminho: para manter o acesso, para trazer ferramentas e para alcançar os servidores vizinhos.",
   "beneficio": "O proxy passa a negar e a registrar as requisições POST cujos campos têm conteúdo parecido com um comando de shell, antes que cheguem à aplicação. O invasor perde o caminho mais direto para executar comandos enquanto a falha é localizada, e a equipe ganha tempo para escrever a regra específica do LS-GER-002 ou corrigir a aplicação.",
   "avaliacao": "No servidor do proxy, veja se o ModSecurity está carregado, em que modo e com quais limites e regras:\n\n```bash\nhttpd -M 2>/dev/null | grep -E 'proxy_module|security2_module'\nrpm -q mod_security mod_security_crs\ngrep -rsnE '^\\s*(SecRuleEngine|SecRequestBodyAccess|SecRequestBodyLimit|SecRequestBodyNoFilesLimit|SecRule .*ARGS)' /etc/httpd/conf.d /etc/httpd/modsecurity.d\n```\n\n- `security2_module` ausente: o proxy não inspeciona o conteúdo das requisições.\n- `SecRuleEngine DetectionOnly`: o ModSecurity registra, mas não bloqueia.\n- Nenhuma `SecRule` sobre `ARGS` ou `ARGS_POST`: não há filtro de conteúdo.\n\nVeja também quais caminhos recebem POST, para limitar a regra ao que precisa dela. O comando vale para os formatos `common` e `combined` do log de acesso:\n\n```bash\nawk '$6 == \"\\\"POST\" {print $7}' /var/log/httpd/access_log | cut -d'?' -f1 | sort | uniq -c | sort -rn | head -20\n```\n\nComo interpretar:\n\n- **Sem incidente e sem falha explorada:** a ausência do filtro não é exposição. Registre o controle como \"não se aplica\".\n- **Com incidente ou falha explorada, e sem filtro de conteúdo:** **exposto**.\n\nNo JBoss Core Services, o httpd fica em outro diretório: use o `httpd` e o diretório de configuração da instalação do produto.",
   "opcional": true,
   "justificativa": "Opcional. Só com incidente em andamento ou recente, ou com exploração ativa de uma falha para a qual ainda não há regra específica. Fora desses casos o benefício é baixo e o controle não se aplica"
  },
  {
   "id": "LS-GER-004",
   "titulo": "Revisar o pipeline de entrega para que uma correção de segurança chegue à produção em horas",
   "tecnologia": "geral",
   "pilar": "prevenir",
   "nota_beneficio": "alto",
   "impacto": "medio",
   "esforco": "medio",
   "custo": "medio",
   "prioridade": 2,
   "versoes": "Qualquer pipeline de CI/CD que entregue aplicações em RHEL, JBoss EAP ou OpenShift (a revisão não depende da ferramenta)",
   "status": "rascunho",
   "arquivo": "catalogo/geral/LS-GER-004-pipeline-revisado-para-correcao-rapida.md",
   "problema": "Quando a Red Hat publica a correção de uma falha, na imagem base, no JBoss EAP ou em um pacote do RHEL, ou quando sai a versão corrigida de uma biblioteca, o tempo até a correção chegar à produção raramente depende da correção. Depende do caminho de entrega da empresa:",
   "beneficio": "O tempo entre a correção publicada e a aplicação corrigida em produção cai de semanas para horas, e passa a ser conhecido e medido. Para o invasor, a janela em que uma falha já corrigida continua explorável fica curta, e fecha ao mesmo tempo em todas as aplicações que compartilham a base ou a biblioteca.",
   "avaliacao": "**1. Meça o tempo atual.** Para as três últimas correções de segurança relevantes (um boletim da Red Hat, uma imagem base atualizada, uma biblioteca com falha), anote a data de publicação da correção e a data em que ela chegou à produção em cada aplicação crítica. O maior intervalo é a janela real de exposição.\n\n**2. Compare a imagem em produção com a base.** Nas aplicações em contêiner, a data de criação da imagem em produção mais antiga que a da imagem base atual indica que a última correção da base não foi incorporada:\n\n```bash\nskopeo inspect --format '{{.Created}}' docker://registry.access.redhat.com/ubi9/ubi:latest\nskopeo inspect --format '{{.Created}}' docker://<registro>/<aplicacao>:<tag-em-producao>\n```\n\nNo OpenShift, o `oc get pods -n <namespace> -o jsonpath='{..imageID}'` mostra o digest que está de fato rodando. Troque a primeira imagem pela base que a aplicação usa. Para o JBoss EAP e o RHEL fora de contêiner, use a avaliação do [LS-JBOSS-008](catalogo/jboss-eap/LS-JBOSS-008-atualizacao-automatizada-e-ensaiada.md) e do [LS-RHEL-013](catalogo/rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md).\n\n**3. Revise o pipeline** com a equipe, item a item. Nenhum dos itens exige alterar nada:\n\n| # | O que conferir | Exposto quando |\n|---|---|---|\n| 1 | O pipeline pode ser disparado sem mudança de código, para reconstruir a aplicação com a base e as bibliotecas atuais | Só roda com um commit novo |\n| 2 | Existe reconstrução automática quando a imagem base muda, ou ao menos periódica | A aplicação só é reconstruída quando alguém lembra |\n| 3 | A imagem base e as bibliotecas são referenciadas por versão controlada, e há uma rotina que propõe a atualização | Versões fixadas há meses, sem ninguém responsável por atualizar |\n| 4 | Testes automáticos rodam a cada execução e impedem a promoção quando falham | A confiança para entregar depende de teste manual |\n| 5 | A mesma imagem ou o mesmo artefato é promovido entre ambientes, sem reconstruir em cada um | Cada ambiente reconstrói, e o que vai à produção não é o que foi testado |\n| 6 | Existe um caminho expresso para correção de segurança, combinado com a gestão de mudanças (por exemplo, uma mudança padrão pré-aprovada para reconstrução sem mudança de código) | A correção espera o comitê e a janela comuns |\n| 7 | A versão anterior fica guardada e volta em um passo | Voltar atrás exige reconstruir ou intervenção manual |\n| 8 | A verificação de vulnerabilidades do pipeline tem dono e distingue o que já tem correção | Relatório sem dono, ou que bloqueia tudo e por isso é ignorado |\n| 9 | Existe uma meta de tempo por gravidade, e ela é medida | Ninguém sabe quanto tempo uma correção leva |\n\nOs itens 1, 4, 6 e 7 são os que mais pesam: sem eles, não há como entregar em horas com segurança."
  }
 ],
 "logs": [
  {
   "camada": "Sistema operacional",
   "id": "LS-RHEL-002"
  },
  {
   "camada": "Ingress do OpenShift",
   "id": "LS-OCP-003"
  },
  {
   "camada": "API do OpenShift (auditoria)",
   "id": "LS-OCP-006"
  },
  {
   "camada": "JBoss EAP",
   "id": "LS-JBOSS-004"
  },
  {
   "camada": "Ansible Automation Platform",
   "id": "LS-AAP-007"
  }
 ],
 "processos": {
  "arquivo": "docs/avaliacao-de-processos.md",
  "chave": [
   1,
   14,
   15
  ],
  "blocos": [
   {
    "nome": "Resposta a incidentes",
    "central": "Se um servidor for invadido hoje, quem é acionado e quem decide?",
    "perguntas": [
     {
      "id": "PROC-01",
      "n": 1,
      "pergunta": "Existe um time ou uma pessoa responsável por responder a incidentes de segurança?",
      "sim": "Nomes, um substituto e um contato que funciona fora do horário comercial",
      "porque": "Sem responsável, as primeiras horas se perdem descobrindo quem deveria agir, e são elas que definem até onde o invasor chega",
      "primeiro_passo": "Nomear uma pessoa e um substituto, com contato fora do horário e autoridade para isolar um componente. O time vem depois"
     },
     {
      "id": "PROC-02",
      "n": 2,
      "pergunta": "Está definido quem decide entre manter o serviço no ar e conter?",
      "sim": "Um papel nomeado, com autoridade reconhecida pela área de negócio",
      "porque": "Isolar um componente derruba o serviço que ele presta. Sem alguém que decida, o isolamento espera uma reunião",
      "primeiro_passo": "Nomear uma pessoa e um substituto, com contato fora do horário e autoridade para isolar um componente. O time vem depois"
     },
     {
      "id": "PROC-03",
      "n": 3,
      "pergunta": "Existe um plano de resposta escrito, e ele já foi usado?",
      "sim": "Um documento que a equipe sabe localizar e a data do último simulado ou incidente real em que foi seguido",
      "porque": "Plano nunca exercitado falha nos detalhes: contato desatualizado, acesso que não funciona, canal que depende do ambiente afetado",
      "primeiro_passo": "Escrever uma página: quem acionar, quem decide, qual é o canal alternativo e onde estão os logs. As [recomendações gerais para incidentes](docs/recomendacoes-para-incidentes.md) servem de base"
     },
     {
      "id": "PROC-04",
      "n": 4,
      "pergunta": "Depois de um incidente, alguém registra o que aconteceu e o que muda?",
      "sim": "O relatório do último incidente, com ações, responsáveis e prazos",
      "porque": "É o que transforma o caminho percorrido pelo invasor em controle permanente",
      "primeiro_passo": ""
     }
    ]
   },
   {
    "nome": "Segurança e políticas",
    "central": "Quem define o que é aceitável e confere se está sendo cumprido?",
    "perguntas": [
     {
      "id": "PROC-05",
      "n": 5,
      "pergunta": "Existe um time ou uma pessoa de segurança que define as políticas e acompanha a aplicação?",
      "sim": "Um responsável nomeado e políticas escritas que a operação conhece e usa, como uma linha de base de configuração por plataforma",
      "porque": "Sem dono, cada equipe decide sozinha o que é aceitável, e o padrão do ambiente passa a ser o do servidor mais fraco",
      "primeiro_passo": "Nomear um responsável e adotar como primeira linha de base escrita os controles do catálogo já aplicados"
     },
     {
      "id": "PROC-06",
      "n": 6,
      "pergunta": "Alguém verifica periodicamente se as políticas estão sendo cumpridas?",
      "sim": "Uma verificação com data e resultado guardado, manual ou automatizada",
      "porque": "Configuração de segurança se degrada com o tempo. Os playbooks `avaliar_*` da [automação](automacao/README.md) servem a essa verificação para os controles do catálogo",
      "primeiro_passo": "Agendar a execução dos playbooks `avaliar_*` e guardar o resultado de cada rodada"
     },
     {
      "id": "PROC-07",
      "n": 7,
      "pergunta": "As exceções são registradas com dono, justificativa e prazo de revisão?",
      "sim": "Uma lista de exceções consultável, com data da última revisão",
      "porque": "Exceção sem registro vira exposição permanente. Exceção registrada, como um JBoss EAP legado que não pode ser atualizado, é candidata a controle de contenção ([LS-JBOSS-002](catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md))",
      "primeiro_passo": "Abrir uma lista com sistema, motivo, dono e data de revisão, começando pelos sistemas que não podem ser atualizados"
     },
     {
      "id": "PROC-08",
      "n": 8,
      "pergunta": "Existe um inventário dos sistemas, com um responsável por cada um?",
      "sim": "Uma lista atualizada em que cada servidor, cluster e aplicação tem dono",
      "porque": "Não se contém o que não se sabe que existe, e sistema sem dono é o que fica sem correção",
      "primeiro_passo": "Começar pelo que está exposto à internet e pelos pontos de controle central: Ansible Automation Platform e plano de controle do OpenShift"
     }
    ]
   },
   {
    "nome": "Operação",
    "central": "Quem opera as plataformas sabe mantê-las seguras?",
    "perguntas": [
     {
      "id": "PROC-09",
      "n": 9,
      "pergunta": "As equipes que operam as plataformas têm conhecimento de segurança, ou alguém a quem recorrer?",
      "sim": "Em cada plataforma (OpenShift, RHEL, JBoss EAP, Ansible Automation Platform), uma pessoa de referência em segurança ou um canal direto com o time de segurança",
      "porque": "É a operação que aplica e mantém os controles. Quem não entende por que uma regra existe a remove no primeiro chamado",
      "primeiro_passo": ""
     },
     {
      "id": "PROC-10",
      "n": 10,
      "pergunta": "Há um processo para acompanhar e aplicar correções de segurança, com prazo?",
      "sim": "Alguém acompanha os avisos de segurança do fornecedor, há prazo definido por severidade e a data da última rodada de correções é conhecida",
      "porque": "Vulnerabilidade sem correção é a primeira forma de entrada citada no [modelo de ameaça](docs/modelo-de-ameaca.md). O que permite corrigir em horas está em [LS-OCP-014](catalogo/openshift/LS-OCP-014-imagens-reconstruidas-quando-a-base-e-corrigida.md), [LS-JBOSS-008](catalogo/jboss-eap/LS-JBOSS-008-atualizacao-automatizada-e-ensaiada.md) e [LS-RHEL-013](catalogo/rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md)",
      "primeiro_passo": "Definir quem acompanha os avisos de segurança do fornecedor e um prazo para as correções de severidade crítica"
     },
     {
      "id": "PROC-11",
      "n": 11,
      "pergunta": "Os acessos administrativos são individuais e revisados?",
      "sim": "Contas nominais, remoção quando a pessoa sai ou muda de função e uma revisão com data",
      "porque": "Conta compartilhada e acesso esquecido são credenciais prontas para a movimentação lateral, e impedem saber quem fez o quê. Relacionado: [LS-RHEL-001](catalogo/rhel/LS-RHEL-001-ssh-somente-de-origens-administrativas.md) e [LS-AAP-001](catalogo/aap/LS-AAP-001-chave-de-automacao-restrita.md)",
      "primeiro_passo": ""
     },
     {
      "id": "PROC-12",
      "n": 12,
      "pergunta": "As mudanças em produção são registradas e revisadas por outra pessoa?",
      "sim": "Um registro consultável que inclui regras de firewall, permissões e acessos",
      "porque": "Durante um incidente, é o registro de mudanças que separa o que a equipe fez do que o invasor fez",
      "primeiro_passo": ""
     },
     {
      "id": "PROC-13",
      "n": 13,
      "pergunta": "A restauração de backup já foi testada?",
      "sim": "Um teste de restauração com data, e cópias que as credenciais do ambiente de produção não alcançam",
      "porque": "Backup acessível com as mesmas credenciais do ambiente invadido é apagado junto com ele",
      "primeiro_passo": ""
     }
    ]
   },
   {
    "nome": "Monitoramento e detecção",
    "central": "Alguém vê o alerta, e em quanto tempo?",
    "perguntas": [
     {
      "id": "PROC-14",
      "n": 14,
      "pergunta": "Os logs saem dos servidores para um destino central, com retenção definida?",
      "sim": "O encaminhamento funcionando em cada camada e um prazo de retenção escrito",
      "porque": "É a [primeira verificação](docs/metodologia.md#a-primeira-verificação-os-logs-saem-do-servidor) da metodologia: [LS-RHEL-002](catalogo/rhel/LS-RHEL-002-syslog-central.md), [LS-OCP-003](catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md) e [LS-JBOSS-004](catalogo/jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md)",
      "primeiro_passo": ""
     },
     {
      "id": "PROC-15",
      "n": 15,
      "pergunta": "Alguém é responsável por olhar os alertas, e em quanto tempo?",
      "sim": "Um nome ou uma escala, um tempo esperado até a primeira análise e a regra para fora do horário comercial",
      "porque": "Os controles de contenção geram sinais de alta qualidade. Sem destinatário, o bloqueio continua funcionando, mas a detecção se perde",
      "primeiro_passo": "Começar com poucos alertas, os de bloqueio dos controles de contenção, e um destinatário nomeado"
     },
     {
      "id": "PROC-16",
      "n": 16,
      "pergunta": "Cada alerta tem uma instrução do que fazer?",
      "sim": "Para os alertas dos controles já aplicados, uma instrução curta: o que significa, o que conferir e quem acionar",
      "porque": "Alerta sem instrução é ignorado ou escalado para a pessoa errada",
      "primeiro_passo": "Começar com poucos alertas, os de bloqueio dos controles de contenção, e um destinatário nomeado"
     }
    ]
   },
   {
    "nome": "Desenvolvimento",
    "central": "Quem escreve as aplicações sabe o que as expõe?",
    "perguntas": [
     {
      "id": "PROC-17",
      "n": 17,
      "pergunta": "As equipes de desenvolvimento recebem orientação de segurança?",
      "sim": "Treinamento ou material com data, voltado às linguagens e aos frameworks que a equipe realmente usa",
      "porque": "Falha na aplicação aparece em dois pontos de entrada do modelo de ameaça: o JBoss EAP legado e o pod de aplicação",
      "primeiro_passo": "Fazer uma sessão curta sobre as falhas já encontradas nas aplicações do próprio ambiente"
     },
     {
      "id": "PROC-18",
      "n": 18,
      "pergunta": "Dependências e imagens são verificadas quanto a vulnerabilidades conhecidas?",
      "sim": "Uma verificação automática no pipeline ou periódica, com alguém responsável por tratar o resultado",
      "porque": "Vulnerabilidade em biblioteca é um dos motivos pelos quais o pod de aplicação é ponto de entrada comum, e uma verificação sem dono só produz relatórios",
      "primeiro_passo": ""
     },
     {
      "id": "PROC-19",
      "n": 19,
      "pergunta": "Senhas, chaves e tokens ficam fora do código e dos repositórios?",
      "sim": "Segredos em cofre ou em recurso próprio da plataforma, e uma busca por segredos nos repositórios com data",
      "porque": "Credencial em repositório é lida por qualquer pessoa ou processo com acesso ao código, e liga sistemas que a rede não liga",
      "primeiro_passo": ""
     },
     {
      "id": "PROC-20",
      "n": 20,
      "pergunta": "A equipe de desenvolvimento sabe dizer com quais destinos cada aplicação precisa falar?",
      "sim": "Para cada aplicação, a lista de bancos de dados e integrações que ela usa",
      "porque": "É a informação que os controles de contenção exigem: a lista de destinos do [LS-JBOSS-002](catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md) e as regras do [LS-OCP-002](catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)",
      "primeiro_passo": ""
     }
    ]
   }
  ]
 },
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
    "corpo": "**Quando usar.** A falha explorada está em uma aplicação que não será corrigida no tempo do incidente: legado que ninguém mais atualiza, versão sem suporte, correção que depende de fornecedor ou que ainda está em teste. E tirar a aplicação do ar não é uma opção.\n\n**O que fazer.** Colocar um proxy reverso entre os clientes e a aplicação e negar nele as requisições que alcançam a falha, registrando o que for negado. É uma correção virtual: a aplicação continua vulnerável, mas a falha deixa de ser alcançável por aquele caminho.\n\n- **Aproveitar o que já existe.** Se já há um Apache httpd à frente da aplicação, como o balanceador do JBoss EAP, a regra entra nele, sem servidor novo. O Apache httpd do RHEL e o do Red Hat JBoss Core Services trazem o `mod_proxy`, o `mod_rewrite` e o ModSecurity (no RHEL, pacotes `mod_security` e `mod_security_crs`).\n- **Fazer do proxy o único caminho.** A aplicação passa a aceitar conexões apenas do proxy, pelo firewall do host ([LS-RHEL-008](catalogo/rhel/LS-RHEL-008-firewalld-somente-o-necessario.md)) ou, no OpenShift, por `NetworkPolicy` ([LS-OCP-002](catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)). Sem isso, quem conhece o endereço da aplicação contorna o proxy.\n- **Analisar o payload do ataque antes de escrever a regra.** Copie dos logs as requisições do ataque: o log de acesso do proxy ou do roteador do OpenShift ([LS-OCP-003](catalogo/openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md)), os logs do JBoss ([LS-JBOSS-004](catalogo/jboss-eap/LS-JBOSS-004-logs-do-jboss-em-syslog.md)) e, quando a falha está no corpo da requisição, o log de auditoria do ModSecurity, que guarda o corpo. Compare com requisições legítimas ao mesmo caminho e procure o que só o ataque tem: o caminho, o método, o nome de um parâmetro, um cabeçalho, o tipo de conteúdo ou um trecho do corpo. A regra fica melhor quando nega essa característica estável, e não o texto exato do payload, que o invasor troca com facilidade. Procure a mesma característica nos logs antigos: ela mostra desde quando a falha vem sendo explorada e de quais origens. Para conferir a regra, envie uma requisição inofensiva com a mesma característica, e nunca o payload. No OpenShift, com o [proxy de emergência](proxy-de-emergencia/README.md), a regra entra pelo ConfigMap de regras adicionais.\n- **Começar pela regra mais simples.** Negar o caminho, o método ou o parâmetro vulnerável. Se a parte vulnerável não é usada (console esquecido, tela de administração, funcionalidade aposentada), negar por inteiro: uma regra de `mod_rewrite` ou de acesso por caminho resolve.\n- **Inspecionar o conteúdo só quando for preciso.** Se a falha está em uma funcionalidade em uso e depende do conteúdo da requisição (corpo, cabeçalhos, parâmetros), usar o ModSecurity com uma regra específica para a falha. O conjunto de regras genéricas (`mod_security_crs`) é complemento, não substituto. Enquanto não se sabe qual requisição alcança a falha, o [LS-GER-003](catalogo/geral/LS-GER-003-filtro-de-conteudo-com-modsecurity.md), opcional, traz um filtro genérico para POST com conteúdo parecido com comandos de shell.\n- **Observar antes de bloquear, se o tempo permitir.** O ModSecurity tem um modo que só registra (`SecRuleEngine DetectionOnly`), útil para medir os falsos positivos antes de negar.\n- **Mandar os logs para o destino central.** O log de acesso e o log de auditoria do proxy seguem para o syslog central ([LS-RHEL-002](catalogo/rhel/LS-RHEL-002-syslog-central.md)). As requisições negadas mostram quem continua tentando; a mesma busca nos logs antigos mostra desde quando a falha vem sendo explorada.\n- **No OpenShift,** o proxy é um `Deployment` posto entre o `Service` da aplicação e os pods dela. O [proxy de emergência](proxy-de-emergencia/README.md) do projeto faz isso com um comando, em um namespace ou em uma lista deles, e desfaz com outro: troca só o seletor do `Service`, sem reiniciar a aplicação. Está em rascunho: foi testado em um único cluster de laboratório.\n\n**Cuidados.**\n\n- **Não corrige a falha.** A aplicação continua vulnerável para quem a alcança por outro caminho: um vizinho já comprometido, a rede interna, uma segunda rota esquecida.\n- **Não remove quem já entrou.** Se a falha já foi explorada, o servidor é tratado como comprometido: [isolar](docs/recomendacoes-para-incidentes.md#isolar-o-componente-suspeito-sem-desligá-lo), [preservar evidências](docs/recomendacoes-para-incidentes.md#preservar-evidências-antes-de-limpar) e [trocar credenciais](docs/recomendacoes-para-incidentes.md#trocar-credenciais-na-ordem-certa) continuam necessários.\n- **Regra que reconhece o ataque pode ser contornada.** Variações de codificação e de formato escapam de padrões de texto. Negar o caminho inteiro é mais confiável do que tentar distinguir a requisição maliciosa da legítima.\n- **Falsos positivos.** Regras genéricas bloqueiam uso legítimo, sobretudo em aplicações antigas. Tenha um canal para o usuário reclamar e registre cada exceção criada.\n- **TLS e endereço de origem mudam.** Para inspecionar, o proxy precisa terminar o TLS, e o certificado e a chave passam a existir nele. A aplicação passa a ver o endereço do proxy, não o do cliente: logs e regras por endereço na aplicação precisam considerar isso.\n- **O proxy é mais um componente exposto.** Precisa de atualização, de logs e de capacidade para o tráfego, e a aplicação fica indisponível se ele cair.\n- **O payload é evidência, e pode ser código malicioso.** Não abra em navegador, não execute e não cole em ferramentas on-line. Guarde junto com as demais evidências, com acesso restrito: ele pode conter credenciais e dados pessoais enviados pelo invasor ou pelos usuários.\n- **Correção virtual tende a virar definitiva.** Sem prazo e sem dono, a aplicação fica vulnerável para sempre atrás de uma regra que ninguém lembra por que existe.\n\n**Como desfazer.** Remover a regra, ou devolver o tráfego ao caminho direto, depois que a aplicação for corrigida, migrada ou aposentada, e depois de conferir a correção. Se o proxy for ficar, deixa de ser medida de emergência: registre o motivo, o dono e a data de revisão de cada regra, e siga o controle permanente equivalente, o [LS-GER-002](catalogo/geral/LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md).",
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
  "gerada": "2026-12-11",
  "janela_dias": 60,
  "nota_minima": 9.5,
  "como_usar": "Para cada CVE da lista:\n\n1. **O ambiente tem o produto e o componente?** Se não tem, registre \"não se aplica\", com a evidência. Não ter o pacote instalado é uma evidência; \"achamos que não usamos\" não é.\n2. **Há correção publicada para a versão em uso?** Aplique, em homologação e depois em produção, pelo procedimento de atualização do produto.\n3. **Não há correção, ou ela não pode ser aplicada agora?** Aplique a mitigação indicada pela Red Hat na página da CVE e reduza o alcance com os controles do catálogo. Registre \"mitigado\": a falha continua lá.\n4. **Registre** a situação, o responsável e o prazo no Mission Control, na seção \"Mitigação imediata\".\n\n| Situação no ambiente | Quando usar |\n|---|---|\n| Não avaliado | Ninguém verificou ainda |\n| Exposto | O ambiente é afetado e não há correção nem mitigação aplicada |\n| Mitigado | Há uma medida de contorno aplicada, e a correção definitiva ainda falta |\n| Corrigido | A correção foi aplicada e conferida |\n| Não se aplica | O ambiente não tem o produto, a versão ou o componente afetado |\n\nO prazo de cada correção é decisão da organização. O que o pilar exige é que nenhuma CVE da lista fique sem situação, sem responsável e sem data.\n\nQuanto esse prazo pode ser curto depende do que existe antes da CVE aparecer. Três controles do catálogo tratam disso, para que a correção chegue à produção em horas, e não em dias: [LS-OCP-014](catalogo/openshift/LS-OCP-014-imagens-reconstruidas-quando-a-base-e-corrigida.md) reconstrói as imagens das aplicações quando a imagem base é corrigida, [LS-JBOSS-008](catalogo/jboss-eap/LS-JBOSS-008-atualizacao-automatizada-e-ensaiada.md) atualiza o JBoss EAP em rodízio e [LS-RHEL-013](catalogo/rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md) mantém pronta e ensaiada a correção de emergência dos servidores RHEL.\n\nUma CVE que sai da janela de 60 dias sem estar corrigida não deixa de ser um risco. O Mission Control continua mostrando o registro dela, e o lugar de acompanhá-la passa a ser o plano de ação.",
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
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-133569",
    "nota": 9.8,
    "publicada": "2026-12-09",
    "descricao": "Unbound: Possible arbitrary code execution when jostling a DNS-over-QUIC stream",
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
     }
    ]
   },
   {
    "id": "CVE-2026-133557",
    "nota": 9.8,
    "publicada": "2026-12-09",
    "descricao": "unbound: Possible arbitrary code execution via the DNS-over-QUIC acknowledgment",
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
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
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
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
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
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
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
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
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
    "descricao": "mod_http2: mod_http2: race condition in host name lookups can lead to heap corruption and possible RCE",
    "tecnologias": [
     "rhel",
     "jboss-eap"
    ],
    "grupos": [
     {
      "tecnologia": "rhel",
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 10"
      ],
      "advisories": [
       "RHSA-2026:112930"
      ]
     },
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 8",
       "RHEL 9"
      ],
      "advisories": []
     },
     {
      "tecnologia": "jboss-eap",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "JBoss Core Services"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-133354",
    "nota": 9.9,
    "publicada": "2026-12-08",
    "descricao": "openshift4/ose-operator-lifecycle-manager-rhel9: OLMv0 role aggregation allows namespace-scoped users to escalate privileges through operator custom resources",
    "tecnologias": [
     "openshift"
    ],
    "grupos": [
     {
      "tecnologia": "openshift",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "OpenShift 4"
      ],
      "advisories": []
     },
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 5.0"
      ],
      "advisories": [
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
      "situacao": "Correção publicada",
      "produtos": [
       "RHEL 8.4 Advanced Mission Critical Update Support",
       "RHEL 8.4 Extended Update Support Long-Life Add-On",
       "RHEL 9.4 Update Services for SAP Solutions"
      ],
      "advisories": [
       "RHSA-2026:112703",
       "RHSA-2026:111509"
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
      "situacao": "Afetado, sem correção publicada",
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
       "RHEL 9",
       "RHEL 9.2 Update Services for SAP Solutions",
       "RHEL 9.4 Update Services for SAP Solutions",
       "RHEL 9.6 Extended Update Support",
       "RHEL 9.8 Extended Update Support"
      ],
      "advisories": [
       "RHSA-2026:102842",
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
   },
   {
    "id": "CVE-2026-113341",
    "nota": 9.6,
    "publicada": "2026-10-20",
    "descricao": "chromium-browser: skia: Memory corruption in Skia",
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
    "id": "CVE-2026-98432",
    "nota": 9.8,
    "publicada": "2026-10-15",
    "descricao": "kernel: ipv4: free inet_opt and ireq_opt after an RCU grace period",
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
       "RHSA-2026:93413",
       "RHSA-2026:98608",
       "RHSA-2026:94508",
       "RHSA-2026:100694",
       "RHSA-2026:100525",
       "RHSA-2026:93414",
       "RHSA-2026:93415",
       "RHSA-2026:94623",
       "RHSA-2026:94996",
       "RHSA-2026:94303",
       "RHSA-2026:100524",
       "RHSA-2026:93412",
       "RHSA-2026:97873",
       "RHSA-2026:100521",
       "RHSA-2026:94477",
       "RHSA-2026:94558",
       "RHSA-2026:100523",
       "RHSA-2026:94109",
       "RHSA-2026:100693",
       "RHSA-2026:94438",
       "RHSA-2026:100522"
      ]
     },
     {
      "tecnologia": "openshift",
      "situacao": "Correção publicada",
      "produtos": [
       "OpenShift 4.12",
       "OpenShift 4.13",
       "OpenShift 4.14",
       "OpenShift 4.15",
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
       "RHSA-2026:95416",
       "RHSA-2026:95745",
       "RHSA-2026:95508",
       "RHSA-2026:95755",
       "RHSA-2026:95229",
       "RHSA-2026:96282",
       "RHSA-2026:95104",
       "RHSA-2026:95523",
       "RHSA-2026:95377",
       "RHSA-2026:95408",
       "RHSA-2026:95346",
       "RHSA-2026:94537"
      ]
     }
    ]
   },
   {
    "id": "CVE-2026-97229",
    "nota": 9.8,
    "publicada": "2026-10-13",
    "descricao": "ruby: integer overflow issue in CI/CD regular expression compiler",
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
       "RHSA-2026:102714",
       "RHSA-2026:102715",
       "RHSA-2026:96233",
       "RHSA-2026:96235",
       "RHSA-2026:103851",
       "RHSA-2026:102534",
       "RHSA-2026:102909",
       "RHSA-2026:103846",
       "RHSA-2026:103842",
       "RHSA-2026:103843",
       "RHSA-2026:102869",
       "RHSA-2026:102883",
       "RHSA-2026:96067",
       "RHSA-2026:96068",
       "RHSA-2026:96120",
       "RHSA-2026:104037",
       "RHSA-2026:103805",
       "RHSA-2026:104036",
       "RHSA-2026:103848",
       "RHSA-2026:103850"
      ]
     },
     {
      "tecnologia": "rhel",
      "situacao": "Sem correção prevista",
      "produtos": [
       "RHEL 6"
      ],
      "advisories": []
     },
     {
      "tecnologia": "rhel",
      "situacao": "Afetado, sem correção publicada",
      "produtos": [
       "RHEL 7"
      ],
      "advisories": []
     }
    ]
   },
   {
    "id": "CVE-2026-110152",
    "nota": 9.6,
    "publicada": "2026-10-13",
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
   }
  ]
 },
 "ameacas": {
  "arquivo": "docs/modelo-de-ameaca.md",
  "caminhos": [
   {
    "caminho": "Saída irrestrita do JBoss",
    "controles": [
     "LS-JBOSS-002"
    ]
   },
   {
    "caminho": "JBoss invadido executa shell e ferramentas do host",
    "controles": [
     "LS-JBOSS-005"
    ]
   },
   {
    "caminho": "Interfaces de gerenciamento do JBoss expostas",
    "controles": [
     "LS-JBOSS-001"
    ]
   },
   {
    "caminho": "Falha conhecida em aplicação que não pode ser corrigida continua alcançável",
    "controles": [
     "LS-GER-002"
    ]
   },
   {
    "caminho": "Invasão do JBoss passa despercebida",
    "controles": [
     "LS-JBOSS-003",
     "LS-JBOSS-004"
    ]
   },
   {
    "caminho": "Ponto de entrada pela web não fica registrado",
    "controles": [
     "LS-OCP-003"
    ]
   },
   {
    "caminho": "Machine Config Server acessível",
    "controles": [
     "LS-OCP-001"
    ]
   },
   {
    "caminho": "Rede de pods plana",
    "controles": [
     "LS-OCP-002",
     "LS-GER-001",
     "LS-OCP-012"
    ]
   },
   {
    "caminho": "Contêiner com root, SCC privilegiada ou acesso ao host",
    "controles": [
     "LS-OCP-008",
     "LS-OCP-009"
    ]
   },
   {
    "caminho": "Token de service account e Secrets com alcance além do necessário",
    "controles": [
     "LS-OCP-010",
     "LS-OCP-011",
     "LS-OCP-013"
    ]
   },
   {
    "caminho": "Conta administrativa do OpenShift excessiva ou sem dono",
    "controles": [
     "LS-OCP-004",
     "LS-OCP-005"
    ]
   },
   {
    "caminho": "Ações na API do OpenShift passam despercebidas",
    "controles": [
     "LS-OCP-006",
     "LS-OCP-007"
    ]
   },
   {
    "caminho": "SSH livre entre servidores",
    "controles": [
     "LS-RHEL-001",
     "LS-RHEL-007"
    ]
   },
   {
    "caminho": "Root direto, contas compartilhadas e `sudo` amplo",
    "controles": [
     "LS-RHEL-004",
     "LS-RHEL-005"
    ]
   },
   {
    "caminho": "Serviço invadido sem confinamento no host",
    "controles": [
     "LS-RHEL-006",
     "LS-RHEL-010"
    ]
   },
   {
    "caminho": "Portas abertas além do necessário, saída irrestrita do host e host usado como roteador",
    "controles": [
     "LS-RHEL-008",
     "LS-RHEL-011"
    ]
   },
   {
    "caminho": "Invasor apaga os logs do host invadido",
    "controles": [
     "LS-RHEL-002"
    ]
   },
   {
    "caminho": "Ações privilegiadas e troca de binários passam despercebidas",
    "controles": [
     "LS-RHEL-003",
     "LS-RHEL-009",
     "LS-RHEL-012"
    ]
   },
   {
    "caminho": "Chave da automação aceita de qualquer origem",
    "controles": [
     "LS-AAP-001"
    ]
   },
   {
    "caminho": "Tomada do AAP por uma conta de usuário",
    "controles": [
     "LS-AAP-002",
     "LS-AAP-003",
     "LS-AAP-008",
     "LS-AAP-012"
    ]
   },
   {
    "caminho": "Token ou senha de integração com alcance de administrador",
    "controles": [
     "LS-AAP-013"
    ]
   },
   {
    "caminho": "Segredo no playbook, em `extra_vars` ou no log do job",
    "controles": [
     "LS-AAP-014"
    ]
   },
   {
    "caminho": "Extração das credenciais do AAP pelo sistema operacional, pelo banco ou pelo instalador",
    "controles": [
     "LS-AAP-004",
     "LS-AAP-005",
     "LS-AAP-006",
     "LS-AAP-010",
     "LS-AAP-015"
    ]
   },
   {
    "caminho": "Uma credencial do AAP abre todos os ambientes",
    "controles": [
     "LS-AAP-009",
     "LS-AAP-011"
    ]
   },
   {
    "caminho": "Conteúdo de automação adulterado no hub ou na EE",
    "controles": [
     "LS-AAP-016"
    ]
   },
   {
    "caminho": "Imagem da aplicação continua com a falha já corrigida na imagem base da Red Hat",
    "controles": [
     "LS-OCP-014"
    ]
   },
   {
    "caminho": "JBoss EAP continua com a falha já corrigida pela Red Hat",
    "controles": [
     "LS-JBOSS-008"
    ]
   },
   {
    "caminho": "Servidor RHEL continua com a falha já corrigida pela Red Hat",
    "controles": [
     "LS-RHEL-013"
    ]
   },
   {
    "caminho": "Correção da aplicação espera o fluxo normal do pipeline de entrega",
    "controles": [
     "LS-GER-004"
    ]
   },
   {
    "caminho": "Uso indevido do AAP passa despercebido",
    "controles": [
     "LS-AAP-007"
    ]
   }
  ]
 }
};
