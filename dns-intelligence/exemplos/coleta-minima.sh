#!/usr/bin/env bash
# Coleta mínima de consultas DNS: tcpdump, awk e curl, em um arquivo só.
#
# Ponto de partida para quem prefere escrever o próprio coletor em vez de usar
# o sensor do LateralShield. Captura por alguns segundos, conta as consultas por
# domínio e envia o resultado ao Mission Control no formato mais simples que ele
# aceita (veja docs/contrato.md, "Formato experimental").
#
#   sudo SERVIDOR_DNS=192.0.2.53 ./coleta-minima.sh                    # só mostra o JSON
#   sudo SERVIDOR_DNS=192.0.2.53 URL=https://mission-control.apps.exemplo.com.br/api/dns/metrics \
#        TOKEN_ARQUIVO=/etc/lateralshield/dns-sensor.token ./coleta-minima.sh
#
# Precisa de root ou da capability CAP_NET_RAW, que é o que o tcpdump exige.
#
# O que este exemplo NÃO faz, e o sensor faz:
#   - agrupar pelo domínio registrável (aqui são sempre os dois últimos rótulos:
#     "exemplo.com.br" aparece como "com.br");
#   - descartar o mesmo pacote visto em mais de uma interface;
#   - limitar a memória durante uma enxurrada de consultas;
#   - distinguir captura sem consultas de falha de captura;
#   - associar o IP de origem ao pod, tentar de novo e guardar o que não enviou.
set -eu

SERVIDOR_DNS="${SERVIDOR_DNS:?informe em SERVIDOR_DNS o IP do servidor DNS a observar}"
DURACAO="${DURACAO:-10}"
NO="${NO:-$(hostname)}"
URL="${URL:-}"
TOKEN_ARQUIVO="${TOKEN_ARQUIVO:-}"

# 1. Captura e agregação. O tcpdump escreve uma linha por pacote; o awk guarda
#    só os contadores. Nenhum pacote vai para o disco.
#    O --foreground faz o timeout encerrar só o tcpdump, e não o awk.
JSON="$(
  timeout --foreground -s INT "$DURACAO" \
    tcpdump -i any -nn -l -s 0 "dst host $SERVIDOR_DNS and dst port 53" 2> /dev/null |
    awk -v instante="$(date -u +%Y-%m-%dT%H:%M:%SZ)" -v no="$NO" -v duracao="$DURACAO" '
      {
        origem = ""; nome = ""
        for (i = 1; i < NF; i++) {
          # Depois de "IP" ou "IP6" vem a origem, no formato endereço.porta.
          if (origem == "" && ($i == "IP" || $i == "IP6")) { origem = $(i + 1); sub(/[.][0-9]+$/, "", origem) }
          # O tipo da consulta termina em "?" (A?, AAAA?, TXT?), e o nome vem em seguida.
          else if ($i ~ /^[A-Za-z][A-Za-z0-9-]*[?]$/) { nome = tolower($(i + 1)); sub(/[.]$/, "", nome); break }
        }
        if (origem == "" || nome == "") next
        # O nome vem da rede e é escolhido por quem consulta: só passa o que tem formato de nome DNS.
        if (length(nome) > 253 || nome !~ /^[a-z0-9_-]+([.][a-z0-9_-]+)*$/ || origem !~ /^[0-9a-fA-F:.]+$/) next
        # Fora da contagem: os nomes internos do cluster e a resolução reversa.
        if (nome ~ /(^|[.])(cluster[.]local|in-addr[.]arpa|ip6[.]arpa)$/) next

        n = split(nome, rotulo, ".")
        dominio = (n >= 2 ? rotulo[n - 1] "." rotulo[n] : nome)
        total++
        consultas[dominio]++
        if (!((dominio, nome) in por_nome)) nomes[dominio]++
        por_nome[dominio, nome]++
        por_origem[dominio, origem]++
      }
      # Escreve {"chave": contagem, ...} com as chaves de um domínio, no máximo 50.
      function mapa(tabela, dominio,    k, parte, saida, quantos) {
        saida = ""; quantos = 0
        for (k in tabela) {
          split(k, parte, SUBSEP)
          if (parte[1] != dominio || quantos >= 50) continue
          saida = saida (quantos++ ? "," : "") "\"" parte[2] "\":" tabela[k]
        }
        return "{" saida "}"
      }
      END {
        for (d in consultas) dominios++
        printf "{\"timestamp\":\"%s\",\"node\":\"%s\",\"sample_seconds\":%d,\"total_queries\":%d,\"unique_domains\":%d,\"domains\":{", instante, no, duracao, total, dominios
        for (d in consultas) {
          if (escritos >= 300) break
          printf "%s\"%s\":{\"queries\":%d,\"unique_fqdns\":%d,\"hostnames\":%s,\"sources\":%s}", (escritos++ ? "," : ""), d, consultas[d], nomes[d], mapa(por_nome, d), mapa(por_origem, d)
        }
        print "}}"
      }'
)"

printf '%s\n' "$JSON"

# 2. Envio. O certificado do Mission Control é sempre validado (não use -k), e
#    o token vai em um arquivo de configuração do curl, e não na linha de
#    comando, para não aparecer na lista de processos.
if [ -n "$URL" ]; then
  printf '%s\n' "$JSON" |
    curl --fail --silent --show-error --max-time 15 --proto '=https' \
      --config <(printf 'header = "Authorization: Bearer %s"\n' "$(cat "$TOKEN_ARQUIVO")") \
      --header 'Content-Type: application/json' --data-binary @- "$URL"
  echo
fi
