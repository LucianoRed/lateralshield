#!/usr/bin/env bash
# Instala o sensor DNS do LateralShield em um servidor Linux.
#
#   sudo ./instalar.sh            instala com o timer do systemd (preferencial)
#   sudo ./instalar.sh --cron     instala com o cron, para sistemas sem systemd
#
# Pode ser executado de novo depois de alterar a configuração ou atualizar o
# sensor: a configuração e o token existentes são preservados. Só copia
# arquivos e registra o timer; não instala pacotes nem altera o DNS do sistema.
set -eu

AQUI="$(cd "$(dirname "$0")" && pwd)"
SENSOR_DIR="$AQUI/../sensor"
BINARIO=/usr/local/sbin/lateralshield-dns-sensor
DADOS=/usr/share/lateralshield
CONFIG_DIR=/etc/lateralshield
CONFIG="$CONFIG_DIR/dns-sensor.conf"
TOKEN="$CONFIG_DIR/dns-sensor.token"
UNIDADES=/etc/systemd/system
CRON=/etc/cron.d/lateralshield-dns-sensor
MODO=systemd

for argumento in "$@"; do
  case "$argumento" in
    --cron) MODO=cron ;;
    -h | --help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Opção desconhecida: $argumento" >&2; exit 2 ;;
  esac
done

[ "$(id -u)" = "0" ] || { echo "Execute como root (sudo)." >&2; exit 1; }

faltam=""
for dependencia in bash tcpdump awk sort timeout curl; do
  command -v "$dependencia" > /dev/null 2>&1 || faltam="$faltam $dependencia"
done
if [ -n "$faltam" ]; then
  echo "Faltam dependências:$faltam" >&2
  echo "Instale-as com o gerenciador de pacotes do sistema (por exemplo: dnf install tcpdump curl) e execute de novo." >&2
  exit 1
fi
if [ "$MODO" = "systemd" ] && ! command -v systemctl > /dev/null 2>&1; then
  echo "systemctl não encontrado: use ./instalar.sh --cron." >&2
  exit 1
fi

install -d -m 0755 "$DADOS"
# O diretório pode já existir, criado por outro componente do LateralShield: as permissões dele são mantidas.
[ -d "$CONFIG_DIR" ] || install -d -m 0750 "$CONFIG_DIR"
install -m 0755 "$SENSOR_DIR/lateralshield-dns-sensor" "$BINARIO"
install -m 0644 "$SENSOR_DIR/sufixos-publicos.txt" "$DADOS/sufixos-publicos.txt"

if [ ! -e "$CONFIG" ]; then
  install -m 0600 "$SENSOR_DIR/dns-sensor.conf.exemplo" "$CONFIG"
  # Com resolvedor local, observar "todos" os destinos contaria cada consulta duas vezes.
  if grep -E -q '^nameserver[[:space:]]+(127\.|::1)' /etc/resolv.conf 2> /dev/null; then
    printf '\n# Definido pelo instalar.sh: este servidor usa um resolvedor local.\nLS_DNS_SERVIDORES=auto\n' >> "$CONFIG"
    echo "Resolvedor local detectado no /etc/resolv.conf: LS_DNS_SERVIDORES=auto foi gravado em $CONFIG."
  fi
  NOVA=1
else
  chmod 0600 "$CONFIG"
  NOVA=0
fi
if [ ! -e "$TOKEN" ]; then
  ( umask 077 && : > "$TOKEN" )
fi
chmod 0600 "$TOKEN"

valor() {
  sed -n "s/^$1=//p" "$CONFIG" | tail -n 1 | tr -d '"'"'"
}
INTERVALO="$(valor LS_DNS_INTERVALO)"
case "$INTERVALO" in '' | *[!0-9]*) INTERVALO=60 ;; esac
PRONTO=1
[ -n "$(valor LS_DNS_URL)" ] && [ -n "$(valor LS_DNS_AMBIENTE)" ] && [ -s "$TOKEN" ] || PRONTO=0

if [ "$MODO" = "systemd" ]; then
  rm -f "$CRON"
  for unidade in lateralshield-dns-sensor.service lateralshield-dns-sensor-continuo.service; do
    install -m 0644 "$AQUI/$unidade" "$UNIDADES/$unidade"
  done
  sed "s/^OnUnitActiveSec=.*/OnUnitActiveSec=${INTERVALO}s/" "$AQUI/lateralshield-dns-sensor.timer" > "$UNIDADES/lateralshield-dns-sensor.timer"
  chmod 0644 "$UNIDADES/lateralshield-dns-sensor.timer"
  systemctl daemon-reload
  if [ "$PRONTO" = "1" ]; then
    systemctl enable --now lateralshield-dns-sensor.timer
    echo "Timer ativo: uma amostra a cada $INTERVALO segundos."
  fi
else
  # O cron e o timer não podem ficar ativos juntos: seriam duas coletas por minuto.
  if command -v systemctl > /dev/null 2>&1; then
    systemctl disable --now lateralshield-dns-sensor.timer 2> /dev/null || true
  fi
  ( umask 077 && : >> /var/log/lateralshield-dns-sensor.log )
  chmod 0600 /var/log/lateralshield-dns-sensor.log
  install -m 0644 "$AQUI/lateralshield-dns-sensor.cron" "$CRON"
  if [ "$PRONTO" = "1" ]; then
    echo "Cron instalado em $CRON: uma amostra por minuto."
  else
    # Sem configuração, o cron fica instalado mas comentado, para não gerar erro a cada minuto.
    sed -i 's|^\* \* \* \* \* |#&|' "$CRON"
  fi
fi

echo "Sensor instalado em $BINARIO."
if [ "$PRONTO" = "0" ]; then
  cat << FIM

Falta configurar antes de ativar:
  1. Edite $CONFIG: LS_DNS_URL e LS_DNS_AMBIENTE.
  2. Grave o token do ambiente em $TOKEN (ele já existe, vazio e com permissão 0600).
  3. Confira com:  $BINARIO verificar
  4. Teste sem enviar:  $BINARIO amostra
  5. Execute este instalador de novo para ativar a coleta.
FIM
  [ "$NOVA" = "1" ] || true
fi
