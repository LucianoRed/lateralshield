#!/bin/bash
# Proxy de emergência do LateralShield: coloca e retira o proxy entre um
# Service e o JBoss, em um namespace ou em uma lista deles.
#
#   ls-proxy.sh descobrir [-n <namespace>]
#   ls-proxy.sh aplicar   -n <namespace> -s <service> [-p <porta>] [opções]
#   ls-proxy.sh aplicar   -f <arquivo> [--paralelo N] [opções]
#   ls-proxy.sh reverter  -n <namespace> -s <service>
#   ls-proxy.sh reverter  -f <arquivo> [--paralelo N]
#   ls-proxy.sh situacao  [-n <namespace>]
#
# O que "aplicar" faz, nesta ordem, e só segue se o passo anterior deu certo:
#
#   1. cria o Service ls-origem-<service>, com o seletor atual do Service: é o
#      caminho direto até o JBoss, usado pelo proxy;
#   2. cria o Deployment ls-proxy-<service> e espera os pods ficarem prontos;
#   3. confere, de dentro de um pod do proxy, que ele alcança o JBoss;
#   4. guarda o seletor original em uma anotação do Service e troca o seletor
#      para os pods do proxy. É a única alteração em algo que já existia;
#   5. confere que o Service responde pelo proxy. Se não responder, devolve o
#      seletor original.
#
# A Route, o Deployment do JBoss e os pods do JBoss não são alterados.
# "reverter" devolve o seletor original e remove o que "aplicar" criou.
#
# Usa o "oc" (ou o "kubectl", se não houver "oc") com a sessão e o contexto
# atuais. Não precisa de mais nada: nem jq, nem Python. Funciona no Bash 3.2.
#
# Procedimento completo, limites e reversão à mão: proxy-de-emergencia/README.md
set -u

VERSAO="0.1.0"
IMAGEM_PADRAO="quay.io/ricardi/proxy-de-emergencia:${VERSAO}"
ANOTACAO="lateralshield/proxy-seletor-original"
SELETOR_PROXY_MARCA='"app.kubernetes.io/name":"ls-proxy"'

# Segundos de espera pelos pods do proxy e, na reversão, entre devolver o
# seletor e remover o proxy (tempo para o roteador deixar de usar os pods).
ESPERA_PRONTO="${LS_PROXY_ESPERA_PRONTO:-180}"
ESPERA_REVERSAO="${LS_PROXY_ESPERA_REVERSAO:-15}"

uso() {
  cat <<'EOF'
Proxy de emergência do LateralShield: coloca e retira o proxy entre um Service
e o JBoss, em um namespace ou em uma lista deles.

  ls-proxy.sh descobrir [-n <namespace>]
  ls-proxy.sh aplicar   -n <namespace> -s <service> [-p <porta>] [opções]
  ls-proxy.sh aplicar   -f <arquivo> [--paralelo N] [opções]
  ls-proxy.sh reverter  -n <namespace> -s <service>
  ls-proxy.sh reverter  -f <arquivo> [--paralelo N]
  ls-proxy.sh situacao  [-n <namespace>]

Opções de "aplicar":
  -p, --porta <porta>          porta do Service (número ou nome), quando ele tem mais de uma
      --modo <modo>            "bloquear" (padrão) ou "observar"
      --caminhos-extras <l>    caminhos negados além da lista padrão: "/a,/b/c"
      --imagem <imagem>        imagem do proxy (padrão: a variável LS_PROXY_IMAGEM ou a do projeto)
      --replicas <n>           pods do proxy, de 1 a 20 (padrão 2)
      --sem-afinidade          não prende cada pod do proxy a um pod do JBoss
Opções gerais:
  -f, --arquivo <arquivo>      lista de alvos: "namespace service [porta]" por linha
      --paralelo <n>           alvos tratados ao mesmo tempo, com -f (padrão 1)
      --simular                mostra o que seria feito, sem alterar nada
EOF
}

# --- Apoio -------------------------------------------------------------------

ALVO="-"
msg() { echo "[$ALVO] $*"; }
aviso() { echo "[$ALVO] AVISO: $*"; }
falha() { echo "[$ALVO] ERRO: $*" >&2; }
fatal() {
  echo "ls-proxy.sh: erro: $*" >&2
  exit 2
}

casa() {
  # casa <valor> <expressão regular>
  [[ "$1" =~ $2 ]]
}

namespace_protegido() {
  case "$1" in
    default | openshift | openshift-* | kube-*) return 0 ;;
    *) return 1 ;;
  esac
}

# Lê tipo, IP, anotação e seletor do Service $SVC para SVC_TIPO, SVC_IP,
# SVC_ANOTACAO e SVC_SELETOR.
ler_servico() {
  local saida
  if ! saida="$("$CLI" -n "$NS" get service "$SVC" \
    -o jsonpath="{.spec.type}|{.spec.clusterIP}|{.metadata.annotations.${ANOTACAO}}|{.spec.selector}" 2>&1)"; then
    falha "não foi possível ler o Service: $saida"
    return 1
  fi
  IFS='|' read -r SVC_TIPO SVC_IP SVC_ANOTACAO SVC_SELETOR <<EOF
$saida
EOF
}

# Um seletor só é usado se vier como JSON e só com os caracteres que nomes e
# valores de rótulos aceitam. Versões antigas do oc mostram o mapa em outro
# formato ("map[...]"), que não serve: o script recusa.
seletor_valido() {
  casa "$1" '^\{("[A-Za-z0-9._/-]+":"[A-Za-z0-9._-]*",?)+\}$'
}

seletor_do_proxy() {
  printf '{"app.kubernetes.io/instance":"%s","app.kubernetes.io/name":"ls-proxy"}' "$SVC"
}

# Rotas do namespace que apontam para o Service: "nome|terminação|porta".
rotas_do_servico() {
  local saida
  saida="$("$CLI" -n "$NS" get routes.route.openshift.io \
    -o jsonpath='{range .items[*]}{.spec.to.name}|{.metadata.name}|{.spec.tls.termination}|{.spec.port.targetPort}{"\n"}{end}' 2> /dev/null)" || return 0
  printf '%s\n' "$saida" | awk -F'|' -v s="$SVC" '$1 == s { print $2 "|" $3 "|" $4 }'
}

# Escolhe a porta do Service para PORTA_NUMERO e PORTA_ALVO (o targetPort).
escolher_porta() {
  local portas total linha nome numero alvo protocolo pedida="$1" rotas achadas=""
  if ! portas="$("$CLI" -n "$NS" get service "$SVC" \
    -o jsonpath='{range .spec.ports[*]}{.name}|{.port}|{.targetPort}|{.protocol}{"\n"}{end}' 2>&1)"; then
    falha "não foi possível ler as portas do Service: $portas"
    return 1
  fi
  total="$(printf '%s\n' "$portas" | grep -c '|')"
  [ "$total" -ge 1 ] || { falha "o Service não tem portas"; return 1; }

  if [ -z "$pedida" ] && [ "$total" -gt 1 ]; then
    # Mais de uma porta: usa a que as rotas do Service apontam, se for uma só.
    rotas="$(rotas_do_servico | cut -d'|' -f3 | sort -u)"
    if [ -n "$rotas" ] && [ "$(printf '%s\n' "$rotas" | wc -l)" -eq 1 ]; then
      pedida="rota:$rotas"
    else
      falha "o Service tem $total portas: informe qual com -p (ou na terceira coluna do arquivo)"
      return 1
    fi
  fi

  while IFS='|' read -r nome numero alvo protocolo; do
    [ -n "$numero" ] || continue
    case "$pedida" in
      "") ;;
      # A porta de uma rota é o nome da porta do Service ou o número da porta do pod.
      rota:*) { [ "${pedida#rota:}" = "$nome" ] || [ "${pedida#rota:}" = "$alvo" ]; } || continue ;;
      *) { [ "$pedida" = "$nome" ] || [ "$pedida" = "$numero" ]; } || continue ;;
    esac
    achadas="${achadas}x"
    PORTA_NUMERO="$numero"
    PORTA_ALVO="$alvo"
    PORTA_PROTOCOLO="$protocolo"
  done <<EOF
$portas
EOF
  if [ "${#achadas}" -ne 1 ]; then
    falha "porta \"${pedida#rota:}\" não encontrada no Service (ou encontrada mais de uma vez)"
    return 1
  fi
  if [ "$total" -gt 1 ]; then
    aviso "o Service tem $total portas e o proxy atende só a $PORTA_NUMERO: as demais deixam de responder por este Service"
  fi
  [ "$PORTA_PROTOCOLO" = "TCP" ] || { falha "a porta $PORTA_NUMERO não é TCP"; return 1; }
  if casa "$PORTA_ALVO" '^[0-9]+$'; then
    PROXY_PORTA="$PORTA_ALVO"
    PROXY_PORTA_NOME="http"
    PORTA_ALVO_JSON="$PORTA_ALVO"
    [ "$PORTA_ALVO" -ge 1024 ] || { falha "a porta do pod ($PORTA_ALVO) é menor que 1024, e o proxy não roda como root"; return 1; }
  elif casa "$PORTA_ALVO" '^[a-z0-9-]{1,15}$'; then
    # O Service aponta para uma porta pelo nome: o proxy declara o mesmo nome.
    PROXY_PORTA="8080"
    PROXY_PORTA_NOME="$PORTA_ALVO"
    PORTA_ALVO_JSON="\"$PORTA_ALVO\""
  else
    falha "porta de destino inesperada: \"$PORTA_ALVO\""
    return 1
  fi
}

# Manifesto do que "aplicar" cria: o Service de origem e o Deployment do proxy.
# $1 é o seletor original, em JSON.
manifesto() {
  local seletor="$1" afinidade="ClientIP" extras=""
  [ "$AFINIDADE" = "sim" ] || afinidade="None"
  [ -z "$CAMINHOS_EXTRAS" ] || extras=",
              {\"name\": \"LS_PROXY_CAMINHOS_EXTRAS\", \"value\": \"$CAMINHOS_EXTRAS\"}"
  cat <<EOF
{
  "apiVersion": "v1",
  "kind": "List",
  "items": [
    {
      "apiVersion": "v1",
      "kind": "Service",
      "metadata": {
        "name": "ls-origem-$SVC",
        "labels": {
          "app.kubernetes.io/name": "ls-proxy-origem",
          "app.kubernetes.io/instance": "$SVC",
          "app.kubernetes.io/part-of": "lateralshield"
        }
      },
      "spec": {
        "type": "ClusterIP",
        "selector": $seletor,
        "sessionAffinity": "$afinidade",
        "ports": [
          {"name": "http", "protocol": "TCP", "port": $PORTA_NUMERO, "targetPort": $PORTA_ALVO_JSON}
        ]
      }
    },
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": {
        "name": "ls-proxy-$SVC",
        "labels": {
          "app.kubernetes.io/name": "ls-proxy",
          "app.kubernetes.io/instance": "$SVC",
          "app.kubernetes.io/part-of": "lateralshield"
        }
      },
      "spec": {
        "replicas": $REPLICAS,
        "strategy": {"type": "RollingUpdate", "rollingUpdate": {"maxUnavailable": 0, "maxSurge": 1}},
        "selector": {
          "matchLabels": {"app.kubernetes.io/name": "ls-proxy", "app.kubernetes.io/instance": "$SVC"}
        },
        "template": {
          "metadata": {
            "labels": {
              "app.kubernetes.io/name": "ls-proxy",
              "app.kubernetes.io/instance": "$SVC",
              "app.kubernetes.io/part-of": "lateralshield"
            }
          },
          "spec": {
            "automountServiceAccountToken": false,
            "enableServiceLinks": false,
            "terminationGracePeriodSeconds": 40,
            "securityContext": {"runAsNonRoot": true, "seccompProfile": {"type": "RuntimeDefault"}},
            "affinity": {
              "podAntiAffinity": {
                "preferredDuringSchedulingIgnoredDuringExecution": [
                  {
                    "weight": 100,
                    "podAffinityTerm": {
                      "topologyKey": "kubernetes.io/hostname",
                      "labelSelector": {
                        "matchLabels": {"app.kubernetes.io/name": "ls-proxy", "app.kubernetes.io/instance": "$SVC"}
                      }
                    }
                  }
                ]
              }
            },
            "containers": [
              {
                "name": "proxy",
                "image": "$IMAGEM",
                "imagePullPolicy": "IfNotPresent",
                "args": ["executar"],
                "env": [
                  {"name": "LS_PROXY_BACKEND", "value": "http://ls-origem-$SVC:$PORTA_NUMERO"},
                  {"name": "LS_PROXY_PORTA", "value": "$PROXY_PORTA"},
                  {"name": "LS_PROXY_MODO", "value": "$MODO"}$extras
                ],
                "ports": [{"name": "$PROXY_PORTA_NOME", "containerPort": $PROXY_PORTA, "protocol": "TCP"}],
                "readinessProbe": {"tcpSocket": {"port": $PROXY_PORTA}, "periodSeconds": 5},
                "livenessProbe": {"tcpSocket": {"port": $PROXY_PORTA}, "initialDelaySeconds": 10, "periodSeconds": 20},
                "lifecycle": {"preStop": {"exec": {"command": ["/usr/bin/sleep", "5"]}}},
                "resources": {
                  "requests": {"cpu": "50m", "memory": "64Mi"},
                  "limits": {"cpu": "500m", "memory": "256Mi"}
                },
                "securityContext": {
                  "allowPrivilegeEscalation": false,
                  "readOnlyRootFilesystem": true,
                  "capabilities": {"drop": ["ALL"]}
                },
                "volumeMounts": [
                  {"name": "execucao", "mountPath": "/run/ls-proxy"},
                  {"name": "regras", "mountPath": "/etc/ls-proxy/regras", "readOnly": true}
                ]
              }
            ],
            "volumes": [
              {"name": "execucao", "emptyDir": {"medium": "Memory", "sizeLimit": "8Mi"}},
              {"name": "regras", "configMap": {"name": "ls-proxy-regras", "optional": true}}
            ]
          }
        }
      }
    }
  ]
}
EOF
}

# Faz uma requisição a partir de um pod do proxy e mostra o código HTTP.
codigo_por_dentro() {
  "$CLI" -n "$NS" exec "deploy/ls-proxy-$SVC" -c proxy -- \
    curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$1" 2> /dev/null
}

resposta_serve() {
  # 502, 503 e 504 são as respostas do próprio proxy quando não alcança o backend.
  case "$1" in
    "" | 000 | 502 | 503 | 504) return 1 ;;
    *) return 0 ;;
  esac
}

trocar_seletor() {
  "$CLI" -n "$NS" patch service "$SVC" --type=json \
    -p "[{\"op\":\"replace\",\"path\":\"/spec/selector\",\"value\":$1}]" > /dev/null
}

# Nomes dos pods que o Service alcança agora.
pods_do_servico() {
  "$CLI" -n "$NS" get endpointslices.discovery.k8s.io -l "kubernetes.io/service-name=$SVC" \
    -o jsonpath='{range .items[*]}{range .endpoints[*]}{.targetRef.name}{"\n"}{end}{end}' 2> /dev/null
}

# --- aplicar -----------------------------------------------------------------

aplicar_um() {
  local original codigo tentativa pods rotas linha existia_origem="nao" existia_proxy="nao"
  ALVO="$NS/$SVC"

  if namespace_protegido "$NS"; then
    falha "namespace da plataforma: o proxy não é aplicado em default, openshift* e kube-*"
    return 1
  fi
  casa "$SVC" '^[a-z0-9]([a-z0-9-]{0,51}[a-z0-9])?$' || { falha "nome de Service inválido ou com mais de 53 caracteres"; return 1; }
  case "$SVC" in
    ls-origem-* | ls-proxy-*) falha "este Service foi criado pelo próprio proxy"; return 1 ;;
  esac

  ler_servico || return 1
  [ "$SVC_TIPO" != "ExternalName" ] || { falha "Service do tipo ExternalName não tem pods atrás"; return 1; }
  [ "$SVC_IP" != "None" ] || { falha "Service sem IP (headless): os clientes falam direto com os pods, e o proxy não entra no caminho"; return 1; }
  { [ -n "$SVC_SELETOR" ] && [ "$SVC_SELETOR" != "{}" ]; } || { falha "o Service não tem seletor"; return 1; }
  seletor_valido "$SVC_SELETOR" || { falha "seletor em formato inesperado: \"$SVC_SELETOR\". Use um oc mais novo, que mostre o seletor em JSON"; return 1; }

  case "$SVC_SELETOR" in
    *"$SELETOR_PROXY_MARCA"*)
      # Já desviado: o seletor original está na anotação ou no Service de origem.
      original="$SVC_ANOTACAO"
      if [ -z "$original" ]; then
        original="$("$CLI" -n "$NS" get service "ls-origem-$SVC" -o jsonpath='{.spec.selector}' 2> /dev/null)"
      fi
      seletor_valido "$original" || { falha "o Service já aponta para o proxy, e o seletor original não foi encontrado na anotação $ANOTACAO nem em ls-origem-$SVC"; return 1; }
      msg "o Service já aponta para o proxy: atualizando o proxy"
      ;;
    *)
      original="$SVC_SELETOR"
      pods="$(pods_do_servico | grep -c .)"
      if [ "$pods" -gt 1 ] && [ "$AFINIDADE" = "sim" ]; then
        aviso "o JBoss tem $pods pods: cada pod do proxy fica preso a um deles, e a carga se concentra em até $REPLICAS. Se a aplicação replica a sessão ou não guarda sessão, use --sem-afinidade"
      fi
      ;;
  esac

  rotas="$(rotas_do_servico)"
  while IFS='|' read -r linha codigo _; do
    case "$codigo" in
      passthrough | reencrypt)
        falha "a rota \"$linha\" é $codigo: o TLS vai até o pod, e este proxy só fala HTTP"
        return 1
        ;;
    esac
  done <<EOF
$rotas
EOF

  escolher_porta "$PORTA" || return 1

  if [ "$SIMULAR" = "sim" ]; then
    msg "simulação: nada foi alterado. Seria aplicado:"
    manifesto "$original"
    msg "e depois, com o proxy pronto e alcançando o backend:"
    echo "  $CLI -n $NS annotate service $SVC --overwrite '$ANOTACAO=$original'"
    echo "  $CLI -n $NS patch service $SVC --type=json -p '[{\"op\":\"replace\",\"path\":\"/spec/selector\",\"value\":$(seletor_do_proxy)}]'"
    return 0
  fi

  # Política de rede com seletor de pods pode valer para o JBoss e não para o proxy.
  pods="$("$CLI" -n "$NS" get networkpolicy \
    -o jsonpath='{range .items[*]}{.metadata.name}|{.spec.podSelector}{"\n"}{end}' 2> /dev/null | awk -F'|' '$2 != "{}" && $1 != "" { printf "%s ", $1 }')"
  [ -z "$pods" ] || aviso "há NetworkPolicy para pods específicos ( $pods): confirme que o roteador alcança os pods do proxy"

  "$CLI" -n "$NS" get service "ls-origem-$SVC" -o name > /dev/null 2>&1 && existia_origem="sim"
  "$CLI" -n "$NS" get deployment "ls-proxy-$SVC" -o name > /dev/null 2>&1 && existia_proxy="sim"

  msg "criando ls-origem-$SVC e ls-proxy-$SVC (porta $PORTA_NUMERO, modo $MODO)"
  if ! manifesto "$original" | "$CLI" -n "$NS" apply -f - > /dev/null; then
    falha "o manifesto não foi aceito. Nada foi desviado"
    return 1
  fi
  # O httpd resolve o nome do backend uma vez: se o Service de origem foi
  # recriado, os pods antigos do proxy ainda apontam para o IP anterior.
  if [ "$existia_origem" = "nao" ] && [ "$existia_proxy" = "sim" ]; then
    "$CLI" -n "$NS" rollout restart "deployment/ls-proxy-$SVC" > /dev/null
  fi
  if ! "$CLI" -n "$NS" rollout status "deployment/ls-proxy-$SVC" --timeout="${ESPERA_PRONTO}s" > /dev/null 2>&1; then
    falha "os pods do proxy não ficaram prontos em ${ESPERA_PRONTO}s. Nada foi desviado. Veja: $CLI -n $NS get pods -l app.kubernetes.io/instance=$SVC,app.kubernetes.io/name=ls-proxy"
    return 1
  fi

  codigo="$(codigo_por_dentro "http://127.0.0.1:$PROXY_PORTA/")"
  if ! resposta_serve "$codigo"; then
    falha "o proxy não alcançou o JBoss (resposta \"${codigo:-nenhuma}\"). Nada foi desviado. Causas comuns: NetworkPolicy, JBoss parado ou porta que não é HTTP"
    return 1
  fi
  msg "o proxy alcança o JBoss (HTTP $codigo)"

  case "$SVC_SELETOR" in
    *"$SELETOR_PROXY_MARCA"*) ;;
    *)
      if ! "$CLI" -n "$NS" annotate service "$SVC" --overwrite "$ANOTACAO=$original" > /dev/null; then
        falha "não foi possível guardar o seletor original. Nada foi desviado"
        return 1
      fi
      if ! trocar_seletor "$(seletor_do_proxy)"; then
        falha "não foi possível trocar o seletor. Nada foi desviado"
        return 1
      fi
      ;;
  esac

  # O Service precisa responder pelo proxy. Se não responder, volta ao que era.
  tentativa=0
  while :; do
    tentativa=$((tentativa + 1))
    pods="$(pods_do_servico | grep -v "^ls-proxy-$SVC-" | grep -c .)"
    codigo="$(codigo_por_dentro "http://$SVC:$PORTA_NUMERO/")"
    if [ "$pods" -eq 0 ] && resposta_serve "$codigo"; then
      break
    fi
    if [ "$tentativa" -ge 10 ]; then
      trocar_seletor "$original" && "$CLI" -n "$NS" annotate service "$SVC" "$ANOTACAO-" > /dev/null
      falha "o Service não respondeu pelo proxy (resposta \"${codigo:-nenhuma}\"). O seletor original foi devolvido"
      return 1
    fi
    sleep 2
  done

  msg "pronto: $SVC -> ls-proxy-$SVC -> ls-origem-$SVC -> JBoss (HTTP $codigo pelo Service)"
  msg "para desfazer: $0 reverter -n $NS -s $SVC"
}

# --- reverter ----------------------------------------------------------------

reverter_um() {
  local original
  ALVO="$NS/$SVC"

  ler_servico || return 1
  case "$SVC_SELETOR" in
    *"$SELETOR_PROXY_MARCA"*)
      original="$SVC_ANOTACAO"
      if [ -z "$original" ]; then
        original="$("$CLI" -n "$NS" get service "ls-origem-$SVC" -o jsonpath='{.spec.selector}' 2> /dev/null)"
      fi
      seletor_valido "$original" || { falha "seletor original não encontrado na anotação $ANOTACAO nem em ls-origem-$SVC. Nada foi alterado"; return 1; }
      if [ "$SIMULAR" = "sim" ]; then
        msg "simulação: nada foi alterado. Seria executado:"
        echo "  $CLI -n $NS patch service $SVC --type=json -p '[{\"op\":\"replace\",\"path\":\"/spec/selector\",\"value\":$original}]'"
        echo "  $CLI -n $NS delete deployment/ls-proxy-$SVC service/ls-origem-$SVC"
        return 0
      fi
      if ! trocar_seletor "$original"; then
        falha "não foi possível devolver o seletor original. Nada foi removido"
        return 1
      fi
      msg "seletor original devolvido: o Service volta a apontar direto para o JBoss"
      msg "aguardando ${ESPERA_REVERSAO}s para o roteador deixar de usar o proxy"
      sleep "$ESPERA_REVERSAO"
      ;;
    *)
      msg "o Service não aponta para o proxy: só a limpeza será feita"
      [ "$SIMULAR" != "sim" ] || return 0
      ;;
  esac

  [ -z "$SVC_ANOTACAO" ] || "$CLI" -n "$NS" annotate service "$SVC" "$ANOTACAO-" > /dev/null
  if ! "$CLI" -n "$NS" delete "deployment/ls-proxy-$SVC" "service/ls-origem-$SVC" --ignore-not-found > /dev/null; then
    falha "o tráfego já está no caminho direto, mas a remoção do proxy falhou. Remova à mão: $CLI -n $NS delete deployment/ls-proxy-$SVC service/ls-origem-$SVC"
    return 1
  fi
  msg "pronto: ls-proxy-$SVC e ls-origem-$SVC removidos"
}

# --- situacao e descobrir ------------------------------------------------------

situacao() {
  local onde proxies servicos ns svc prontos desejados imagem modo linha desviado
  if [ -n "$NS" ]; then onde="-n $NS"; else onde="-A"; fi
  # shellcheck disable=SC2086  # $onde são duas palavras de propósito
  proxies="$("$CLI" get deployment $onde -l app.kubernetes.io/name=ls-proxy \
    -o jsonpath='{range .items[*]}{.metadata.namespace}|{.metadata.labels.app\.kubernetes\.io/instance}|{.status.readyReplicas}|{.spec.replicas}|{.spec.template.spec.containers[0].env[?(@.name=="LS_PROXY_MODO")].value}|{.spec.template.spec.containers[0].image}{"\n"}{end}')" || fatal "não foi possível listar os Deployments"
  # shellcheck disable=SC2086
  servicos="$("$CLI" get service $onde \
    -o jsonpath='{range .items[*]}{.metadata.namespace}|{.metadata.name}|{.spec.selector}{"\n"}{end}')" || fatal "não foi possível listar os Services"

  if [ -z "$proxies" ]; then
    echo "Nenhum proxy de emergência encontrado."
    return 0
  fi
  printf '%-30s %-30s %-9s %-7s %-9s %s\n' NAMESPACE SERVICE DESVIADO PRONTOS MODO IMAGEM
  while IFS='|' read -r ns svc prontos desejados modo imagem; do
    [ -n "$ns" ] || continue
    linha="$(printf '%s\n' "$servicos" | awk -F'|' -v n="$ns" -v s="$svc" '$1 == n && $2 == s')"
    case "$linha" in
      "") desviado="sem-svc" ;;
      *"$SELETOR_PROXY_MARCA"*) desviado="sim" ;;
      *) desviado="NAO" ;;
    esac
    printf '%-30s %-30s %-9s %-7s %-9s %s\n' "$ns" "$svc" "$desviado" "${prontos:-0}/$desejados" "${modo:-bloquear}" "$imagem"
  done <<EOF
$proxies
EOF
  echo
  echo "DESVIADO \"NAO\": o proxy existe, mas o Service aponta direto para o JBoss, e o"
  echo "tráfego não passa pelo proxy. Ou o \"aplicar\" parou antes do desvio, ou o seletor"
  echo "foi devolvido por um operador, por GitOps ou à mão."
}

descobrir() {
  local onde rotas ns svc tls rota host
  if [ -n "$NS" ]; then onde="-n $NS"; else onde="-A"; fi
  # shellcheck disable=SC2086
  rotas="$("$CLI" get routes.route.openshift.io $onde \
    -o jsonpath='{range .items[*]}{.metadata.namespace}|{.spec.to.name}|{.spec.tls.termination}|{.metadata.name}|{.spec.host}{"\n"}{end}')" || fatal "não foi possível listar as rotas (este comando precisa de um cluster OpenShift)"
  echo "# Services publicados por rotas. Formato: namespace service [porta]"
  echo "# Revise antes de usar: a lista traz todas as rotas, e não só as de JBoss."
  echo "# Apague as linhas que não devem receber o proxy e use com: aplicar -f <arquivo>"
  printf '%s\n' "$rotas" | sort | while IFS='|' read -r ns svc tls rota host; do
    [ -n "$ns" ] || continue
    namespace_protegido "$ns" && continue
    case "$tls" in
      passthrough | reencrypt)
        echo "# sem suporte (rota $tls, TLS até o pod): $ns $svc  rota=$rota"
        continue
        ;;
    esac
    echo "$ns $svc    # rota=$rota host=$host tls=${tls:-nenhum}"
  done | awk '/^#/ { print; next } { chave = $1 " " $2 } !(chave in visto) { visto[chave] = 1; print }'
}

# --- Lote --------------------------------------------------------------------

# em_lote <função>: trata cada linha "namespace service [porta]" do arquivo.
em_lote() {
  local funcao="$1" pasta numero=0 ativos=0 primeiro=1 ns svc porta resto falhas=0 avisos=0 i
  [ -r "$ARQUIVO" ] || fatal "arquivo não encontrado: $ARQUIVO"
  pasta="$(mktemp -d)" || fatal "não foi possível criar a pasta temporária"

  mostrar() {
    # Mostra, na ordem do arquivo, a saída dos alvos já tratados.
    while [ "$primeiro" -le "$numero" ]; do
      cat "$pasta/$primeiro.saida"
      [ "$(cat "$pasta/$primeiro.codigo" 2> /dev/null)" = "0" ] || {
        falhas=$((falhas + 1))
        sed -n '1p' "$pasta/$primeiro.alvo" >> "$pasta/falhas"
      }
      avisos=$((avisos + $(grep -c 'AVISO:' "$pasta/$primeiro.saida")))
      primeiro=$((primeiro + 1))
    done
  }

  while read -r ns svc porta resto <&3; do
    case "$ns" in
      "" | \#*) continue ;;
    esac
    case "$porta" in
      \#*) porta="" ;;
    esac
    numero=$((numero + 1))
    echo "$ns $svc $porta" > "$pasta/$numero.alvo"
    if [ -z "$svc" ]; then
      echo "[$ns] ERRO: linha sem o nome do Service" > "$pasta/$numero.saida"
      echo 1 > "$pasta/$numero.codigo"
      continue
    fi
    (
      NS="$ns" SVC="$svc" PORTA="$porta"
      "$funcao" > "$pasta/$numero.saida" 2>&1 < /dev/null
      echo "$?" > "$pasta/$numero.codigo"
    ) &
    ativos=$((ativos + 1))
    if [ "$ativos" -ge "$PARALELO" ]; then
      wait
      ativos=0
      mostrar
    fi
  done 3< "$ARQUIVO"
  wait
  mostrar

  echo
  echo "Resumo: $numero alvos, $((numero - falhas)) concluídos, $falhas com erro, $avisos avisos."
  if [ "$falhas" -gt 0 ]; then
    echo "Alvos com erro (o tráfego deles segue pelo caminho em que estava):"
    sed 's/^/  /' "$pasta/falhas"
  fi
  rm -rf "$pasta"
  [ "$falhas" -eq 0 ]
}

# --- Entrada -----------------------------------------------------------------

COMANDO="${1:-}"
[ -n "$COMANDO" ] || { uso; exit 2; }
shift

NS="" SVC="" PORTA="" ARQUIVO="" PARALELO="1" SIMULAR="nao"
MODO="bloquear" CAMINHOS_EXTRAS="" IMAGEM="${LS_PROXY_IMAGEM:-$IMAGEM_PADRAO}" REPLICAS="2" AFINIDADE="sim"

while [ "$#" -gt 0 ]; do
  case "$1" in
    -n | --namespace) NS="${2:-}"; shift ;;
    -s | --service) SVC="${2:-}"; shift ;;
    -p | --porta) PORTA="${2:-}"; shift ;;
    -f | --arquivo) ARQUIVO="${2:-}"; shift ;;
    --paralelo) PARALELO="${2:-}"; shift ;;
    --modo) MODO="${2:-}"; shift ;;
    --caminhos-extras) CAMINHOS_EXTRAS="${2:-}"; shift ;;
    --imagem) IMAGEM="${2:-}"; shift ;;
    --replicas) REPLICAS="${2:-}"; shift ;;
    --sem-afinidade) AFINIDADE="nao" ;;
    --simular) SIMULAR="sim" ;;
    -h | --help | ajuda) uso; exit 0 ;;
    *) fatal "opção desconhecida: $1" ;;
  esac
  shift || fatal "falta o valor da última opção"
done

case "$COMANDO" in
  -h | --help | ajuda) uso; exit 0 ;;
esac

# Tudo o que entra no manifesto ou em uma linha de comando tem formato conferido.
[ -z "$NS" ] || casa "$NS" '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$' || fatal "namespace inválido: $NS"
[ -z "$PORTA" ] || casa "$PORTA" '^[a-z0-9-]{1,63}$' || fatal "porta inválida: $PORTA"
case "$MODO" in
  bloquear | observar) ;;
  *) fatal "modo inválido: use \"bloquear\" ou \"observar\"" ;;
esac
[ -z "$CAMINHOS_EXTRAS" ] || casa "$CAMINHOS_EXTRAS" '^/[A-Za-z0-9._~/, -]*$' || fatal "caminhos extras inválidos: use \"/a,/b/c\""
casa "$IMAGEM" '^[A-Za-z0-9][A-Za-z0-9._/:@-]*$' || fatal "imagem inválida: $IMAGEM"
{ casa "$REPLICAS" '^[0-9]{1,2}$' && [ "$REPLICAS" -ge 1 ] && [ "$REPLICAS" -le 20 ]; } || fatal "réplicas: use um número de 1 a 20"
{ casa "$PARALELO" '^[0-9]{1,2}$' && [ "$PARALELO" -ge 1 ] && [ "$PARALELO" -le 32 ]; } || fatal "paralelo: use um número de 1 a 32"
casa "$ESPERA_PRONTO" '^[0-9]{1,4}$' || fatal "LS_PROXY_ESPERA_PRONTO inválida"
casa "$ESPERA_REVERSAO" '^[0-9]{1,3}$' || fatal "LS_PROXY_ESPERA_REVERSAO inválida"

if command -v oc > /dev/null 2>&1; then
  CLI="oc"
elif command -v kubectl > /dev/null 2>&1; then
  CLI="kubectl"
else
  fatal "é preciso ter o oc (ou o kubectl) no PATH"
fi

case "$COMANDO" in
  aplicar | reverter)
    if [ -n "$ARQUIVO" ]; then
      { [ -z "$NS" ] && [ -z "$SVC" ]; } || fatal "use -f ou -n e -s, não os dois"
      em_lote "${COMANDO}_um"
    else
      { [ -n "$NS" ] && [ -n "$SVC" ]; } || fatal "informe -n <namespace> e -s <service>, ou -f <arquivo>"
      "${COMANDO}_um"
    fi
    ;;
  situacao) situacao ;;
  descobrir) descobrir ;;
  *) fatal "comando desconhecido: $COMANDO (use descobrir, aplicar, reverter ou situacao)" ;;
esac
