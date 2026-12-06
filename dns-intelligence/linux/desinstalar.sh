#!/usr/bin/env bash
# Remove o sensor DNS do LateralShield de um servidor Linux.
#
#   sudo ./desinstalar.sh          remove o sensor e mantém a configuração e o token
#   sudo ./desinstalar.sh --tudo   remove também a configuração, o token e o buffer
#
# Os dados já enviados continuam no Mission Control até a retenção expirar ou
# o sensor ser removido em "DNS Intelligence > Sensores e ajustes".
set -eu

TUDO=0
for argumento in "$@"; do
  case "$argumento" in
    --tudo) TUDO=1 ;;
    -h | --help) sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Opção desconhecida: $argumento" >&2; exit 2 ;;
  esac
done

[ "$(id -u)" = "0" ] || { echo "Execute como root (sudo)." >&2; exit 1; }

if command -v systemctl > /dev/null 2>&1; then
  systemctl disable --now lateralshield-dns-sensor.timer 2> /dev/null || true
  systemctl stop lateralshield-dns-sensor.service lateralshield-dns-sensor-continuo.service 2> /dev/null || true
  rm -f /etc/systemd/system/lateralshield-dns-sensor.service \
    /etc/systemd/system/lateralshield-dns-sensor.timer \
    /etc/systemd/system/lateralshield-dns-sensor-continuo.service
  systemctl daemon-reload 2> /dev/null || true
fi
rm -f /etc/cron.d/lateralshield-dns-sensor
rm -f /usr/local/sbin/lateralshield-dns-sensor /usr/share/lateralshield/sufixos-publicos.txt
rmdir /usr/share/lateralshield 2> /dev/null || true
rm -rf /run/lateralshield

if [ "$TUDO" = "1" ]; then
  rm -f /etc/lateralshield/dns-sensor.conf /etc/lateralshield/dns-sensor.token /var/log/lateralshield-dns-sensor.log
  rmdir /etc/lateralshield 2> /dev/null || true
  rm -rf /var/lib/lateralshield
  echo "Sensor, configuração, token e o buffer em /var/lib/lateralshield removidos."
  echo "Se LS_DNS_BUFFER_DIR apontava para outro lugar, apague esse diretório: ele guarda os nomes consultados."
else
  echo "Sensor removido. A configuração e o token continuam em /etc/lateralshield (use --tudo para removê-los)."
fi
