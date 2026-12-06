#!/usr/bin/env bash
# Regenera as fixtures: a saída de texto real do tcpdump, gravada em contêiner.
#
#   dns-intelligence/testes/gerar_fixtures.sh            usa podman, ou docker se não houver podman
#   CONTEINER=docker dns-intelligence/testes/gerar_fixtures.sh
#
# As consultas são produzidas por gerar.py dentro do contêiner, entre endereços
# das faixas de documentação postos na interface de loopback: nada sai dele, e
# nenhum dado real entra nas fixtures. O contêiner precisa de NET_ADMIN só para
# criar esses endereços.
#
# Duas versões do tcpdump, porque o formato da linha muda entre elas:
#   4.99 (RHEL 9, UBI 9)  mostra a interface e a direção quando captura em "any"
#   4.9  (RHEL 8)         não mostra. O tcpdump não está nos repositórios da UBI 8;
#                         a fixture vem de uma reconstrução comunitária do RHEL 8.
#
# Depois de regenerar, rode os testes: os horários e as portas mudam, mas as
# contagens esperadas em test_sensor.py não podem mudar.
set -eu

AQUI="$(cd "$(dirname "$0")" && pwd)"
CONTEINER="${CONTEINER:-$(command -v podman > /dev/null 2>&1 && echo podman || echo docker)}"
OPCOES="--rm --cap-add NET_ADMIN --cap-add NET_RAW --sysctl net.ipv6.conf.all.disable_ipv6=0"

"$CONTEINER" build -q -t ls-teste-dns:ubi9 -f "$AQUI/Containerfile.teste" "$AQUI"
"$CONTEINER" build -q -t ls-teste-dns:el8 -f "$AQUI/Containerfile.teste" \
  --build-arg BASE=docker.io/library/almalinux:8-minimal \
  --build-arg PACOTES="tcpdump gawk python3 iproute findutils libcap util-linux" "$AQUI"

for cenario in normal tunel vazio; do
  # shellcheck disable=SC2086
  "$CONTEINER" run $OPCOES -v "$AQUI":/testes:ro -v "$AQUI/fixtures":/saida ls-teste-dns:ubi9 \
    python3 /testes/gerar.py "$cenario" "/saida/$cenario-tcpdump-4.99"
done
# shellcheck disable=SC2086
"$CONTEINER" run $OPCOES -v "$AQUI":/testes:ro -v "$AQUI/fixtures":/saida ls-teste-dns:el8 \
  python3 /testes/gerar.py normal /saida/normal-tcpdump-4.9

echo "Fixtures regeneradas em $AQUI/fixtures. Rode: python3 -m unittest discover -s dns-intelligence/testes"
