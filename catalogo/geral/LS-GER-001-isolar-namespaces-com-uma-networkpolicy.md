---
id: LS-GER-001
titulo: Isolar todos os namespaces de aplicação com uma única NetworkPolicy
tecnologia: geral
pilar: conter
beneficio: alto
impacto: medio
esforco: baixo
versoes: OpenShift 4.x com OVN-Kubernetes, para aplicações de qualquer tecnologia (JBoss EAP, Tomcat, PHP, Node.js, Python e outras)
status: rascunho
---

# LS-GER-001 — Isolar todos os namespaces de aplicação com uma única NetworkPolicy

## Problema

Sem NetworkPolicy, a rede de pods do OpenShift é plana: qualquer pod alcança qualquer outro pod de qualquer namespace. Não importa a tecnologia da aplicação invadida, seja um JBoss EAP, um Tomcat, uma aplicação em PHP, em Node.js ou um produto de terceiros: a partir dela, o invasor fala diretamente com o banco de dados, o cache e as APIs internas de todas as outras aplicações do cluster.

O conjunto completo de políticas por aplicação ([LS-OCP-002](../openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)) exige conhecer as dependências de cada uma, e por isso costuma ficar para depois. Enquanto isso, o cluster inteiro continua com a rede plana.

O controle fica na categoria geral porque não depende da tecnologia da aplicação: é a mesma política para todo namespace de aplicação, aplicada de uma vez.

## Benefício

Com uma política só, igual em todos os namespaces de aplicação, cada namespace passa a aceitar conexões apenas dos próprios pods, do roteador do OpenShift, dos componentes de rede do host e do monitoramento. Um pod invadido deixa de alcançar os bancos, caches e APIs internas dos outros namespaces, mesmo que eles não tenham autenticação.

Para a operação, o alcance de um incidente passa a ser um namespace, e não o cluster inteiro. A política é a mesma em todo lugar, o que a torna fácil de aplicar, conferir e desfazer, e de colocar no modelo de projeto para que namespaces novos já nasçam isolados.

```mermaid
flowchart TB
    subgraph antes["Antes: rede de pods plana"]
        direction LR
        inv1(["Pod invadido<br/>namespace loja"]) -->|"conecta"| db1["Banco<br/>namespace financeiro"]
        inv1 -->|"conecta"| api1["API interna<br/>namespace rh"]
        rt1["Roteador"] --> inv1
    end

    subgraph depois["Depois: cada namespace aceita só o próprio namespace e a plataforma"]
        direction LR
        inv2(["Pod invadido<br/>namespace loja"]) -. "negado" .-> db2["Banco<br/>namespace financeiro"]
        inv2 -. "negado" .-> api2["API interna<br/>namespace rh"]
        rt2["Roteador"] --> inv2
        rt2 --> api2
    end
```

A política trata só a **entrada**. Ela não impede um pod invadido de sair para a internet ou para a rede dos nós (ver **Impacto operacional**).

## Pré-requisitos

- OpenShift 4.x com o provedor de rede OVN-Kubernetes, o padrão desde o OpenShift 4.12.
- Permissão para criar `NetworkPolicy` nos namespaces de aplicação e, para o modelo de projeto, permissão de administração do cluster.
- A lista dos namespaces de aplicação. Namespaces da plataforma (`openshift-*`, `kube-*`, `default`) ficam de fora.
- Saber quais namespaces recebem chamadas de outros namespaces. Sem essa informação, comece por um namespace de homologação e observe.

## Avaliação

Liste os namespaces de aplicação sem nenhuma NetworkPolicy:

```bash
for ns in $(oc get ns -o jsonpath='{.items[*].metadata.name}'); do
  case "$ns" in openshift*|kube-*|default) continue ;; esac
  [ "$(oc get networkpolicy -n "$ns" --no-headers 2>/dev/null | wc -l)" -eq 0 ] && echo "$ns"
done
```

Todo namespace listado aceita conexões de qualquer pod do cluster: **exposto**.

Veja também quais namespaces já têm a política deste controle:

```bash
oc get networkpolicy -A --field-selector metadata.name=ls-isolar-namespace
```

E confira que os namespaces da plataforma têm os rótulos que a política usa. Sem eles, a política bloqueia o roteador ou o monitoramento:

```bash
oc get ns -l policy-group.network.openshift.io/ingress
oc get ns -l policy-group.network.openshift.io/host-network
oc get ns openshift-monitoring openshift-user-workload-monitoring
```

## Implementação

**1. Crie o arquivo da política.** Ela não leva `namespace`: o mesmo arquivo serve para todos.

```yaml
# ls-isolar-namespace.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: ls-isolar-namespace
spec:
  podSelector: {}
  policyTypes:
    - Ingress
  ingress:
    # 1. Pods do próprio namespace
    - from:
        - podSelector: {}
    # 2. Roteador do OpenShift
    - from:
        - namespaceSelector:
            matchLabels:
              policy-group.network.openshift.io/ingress: ""
    # 3. Componentes que usam a rede do host
    - from:
        - namespaceSelector:
            matchLabels:
              policy-group.network.openshift.io/host-network: ""
    # 4. Monitoramento da plataforma
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: openshift-monitoring
    # 5. Monitoramento das aplicações (user workload monitoring)
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: openshift-user-workload-monitoring
```

**2. Aplique em um namespace de homologação e observe.** A NetworkPolicy não tem modo de observação: ela bloqueia assim que é criada. Para ver o que passa a ser negado, ative antes o registro do OVN-Kubernetes no namespace (ver **Detecção**), aplique e acompanhe por um ciclo de uso da aplicação:

```bash
oc annotate namespace <namespace> k8s.ovn.org/acl-logging='{"deny": "alert"}'
oc apply -n <namespace> -f ls-isolar-namespace.yaml
```

Cada conexão legítima vinda de outro namespace que aparecer como negada vira uma política de permissão específica, no namespace de destino, selecionando a origem pelo rótulo `kubernetes.io/metadata.name: <origem>` e, de preferência, a porta. O [LS-OCP-002](../openshift/LS-OCP-002-networkpolicy-negacao-padrao.md) traz a forma.

**3. Aplique nos demais namespaces de aplicação**, em lotes, começando pelos que não recebem chamadas de outros namespaces:

```bash
for ns in <namespace-1> <namespace-2> <namespace-3>; do
  oc apply -n "$ns" -f ls-isolar-namespace.yaml
done
```

Evite aplicar em todos os namespaces de uma vez: um lote pequeno limita o que para se houver uma dependência não mapeada.

**4. Faça os namespaces novos nascerem isolados.** Inclua a política no modelo de projeto do cluster: gere o modelo com `oc adm create-bootstrap-project-template -o yaml`, acrescente a política à lista de objetos, crie o modelo no namespace `openshift-config` e aponte para ele o campo `spec.projectRequestTemplate` do recurso `project.config.openshift.io/cluster`. O procedimento completo está na documentação do OpenShift, em *Configuring project creation*.

Este controle é o primeiro passo. Depois dele, o [LS-OCP-002](../openshift/LS-OCP-002-networkpolicy-negacao-padrao.md) refina a entrada por aplicação, e o [LS-OCP-012](../openshift/LS-OCP-012-adminnetworkpolicy.md) trata a saída para a rede dos nós.

## Validação

A partir de um pod em **outro** namespace:

```bash
oc exec -n <outro-namespace> <pod> -- curl -s --max-time 5 http://<servico>.<namespace>.svc:<porta>/
```

Deve esgotar o tempo. Confira também que continuam funcionando:

- a rota pública da aplicação, pelo roteador;
- as chamadas entre pods do próprio namespace;
- as métricas da aplicação no monitoramento, se ela usa o user workload monitoring;
- as integrações com outros namespaces que foram liberadas no passo 2.

## Reversão

```bash
oc delete networkpolicy ls-isolar-namespace -n <namespace>
```

Para desfazer em todos os namespaces de uma vez:

```bash
oc delete networkpolicy -A --field-selector metadata.name=ls-isolar-namespace
```

Se a política entrou no modelo de projeto, retire-a também do modelo: senão, os namespaces novos continuam nascendo com ela. As políticas de permissão criadas no passo 2 podem ficar: sozinhas, elas não bloqueiam nada que a política removida não bloqueava.

## Impacto operacional

- **Chamadas entre namespaces que ninguém documentou vão parar.** É o risco principal. Aplique primeiro em homologação, em lotes, e tenha a reversão à mão.
- **Operadores e webhooks de admissão** que rodam em um namespace de aplicação recebem conexões do plano de controle. Confira antes de aplicar em namespaces com operadores instalados.
- **Monitoramento e coleta de logs de terceiros**, que rodam em outro namespace e buscam métricas nos pods, param até receberem uma política de permissão.
- **Só a entrada.** A política não limita a saída: um pod invadido continua alcançando a internet, a rede dos nós e os serviços de metadados de nuvem. A saída é tratada no [LS-OCP-012](../openshift/LS-OCP-012-adminnetworkpolicy.md).
- **Não substitui o LS-OCP-002.** Dentro do namespace, todos os pods continuam falando entre si. Em namespaces com várias aplicações, ou com um banco de dados ao lado da aplicação, o refinamento por aplicação do LS-OCP-002 continua necessário.

## Detecção

O OVN-Kubernetes registra as conexões negadas por NetworkPolicy quando o namespace tem a anotação de registro:

```bash
oc annotate namespace <namespace> k8s.ovn.org/acl-logging='{"deny": "alert"}'
```

Os eventos ficam no log de auditoria do OVN, em cada nó, e entram no fluxo de logs de auditoria do cluster, que precisa chegar ao destino central ([LS-OCP-006](../openshift/LS-OCP-006-auditoria-da-api-fora-do-cluster.md)).

Como tratar os alertas:

- **Negação logo depois da aplicação, de um namespace conhecido:** provável dependência legítima não mapeada. Crie a política de permissão.
- **Negação vinda de um namespace que nunca falou com o destino:** sinal direto de reconhecimento interno a partir de um pod invadido. Alta prioridade.

## Referências

- Documentação do OpenShift Container Platform: *Network policy* (About network policy; Configuring multitenant isolation with network policy; Defining a default network policy for projects).
- Documentação do OpenShift Container Platform: *Logging for egress firewall and network policy rules*.
- Documentação do OpenShift Container Platform: *Configuring project creation* (Modifying the template for new projects).
