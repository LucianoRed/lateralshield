"""Apoio comum aos testes do DNS Intelligence."""
import json
import os
import shutil
import subprocess
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent.parent
SENSOR = RAIZ / "dns-intelligence" / "sensor" / "lateralshield-dns-sensor"
FIXTURES = Path(__file__).resolve().parent / "fixtures"
WEB = RAIZ / "mission-control" / "web"

# Implementações de awk presentes na máquina: o sensor precisa funcionar em todas.
AWKS = [a for a in ("awk", "gawk", "mawk", "original-awk") if shutil.which(a)]


def ambiente(extra=None):
    """Ambiente mínimo e previsível para o sensor: nada vem da máquina de quem roda o teste."""
    env = {
        "PATH": os.environ.get("PATH", "/usr/bin:/bin"),
        "LS_DNS_CONFIG": "/nao/existe",
        "LS_DNS_RESOLV": "/nao/existe",
        "LS_DNS_PLATAFORMA": "openshift",
        "LS_DNS_SERVIDORES": "192.0.2.53 2001:db8::53",
        "LS_DNS_SUFIXOS_INTERNOS": "cluster.local compute.internal in-addr.arpa ip6.arpa",
        "LS_DNS_SUFIXOS_AUTO": "nao",
        "LS_DNS_AMBIENTE": "laboratorio",
        "LS_DNS_CLUSTER": "cluster-1",
        "LS_DNS_NO": "no-1",
        "LS_DNS_AMOSTRA_ID": "20260101T000000Z-teste001",
        "LS_DNS_AMOSTRA_TS": "2026-01-01T00:00:00Z",
    }
    env.update(extra or {})
    return env


def sensor(argumentos, extra=None, entrada=None):
    """Roda o sensor e devolve (código de saída, saída padrão, saída de erro)."""
    env = ambiente(extra)
    comando = ["bash", str(SENSOR)] + list(argumentos)
    # stdout e stderr explícitos: o Python 3.6 do RHEL 8 não tem capture_output.
    r = subprocess.run(comando, env=env, input=entrada, stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True, timeout=120)
    return r.returncode, r.stdout, r.stderr


def analisar(fixture, extra=None, argumentos=()):
    """Agrega uma fixture e devolve o JSON já lido."""
    caminho = FIXTURES / (fixture + ".txt")
    comando = ["analisar", str(caminho)] + list(argumentos)
    erros = FIXTURES / (fixture + ".err")
    if erros.exists():
        comando += ["--erros", str(erros)]
    codigo, saida, erro = sensor(comando, extra)
    if codigo != 0:
        raise AssertionError(f"o sensor terminou com {codigo}: {erro}")
    return json.loads(saida)


def linhas(consultas):
    """Monta linhas no formato do tcpdump 4.99 a partir de (origem, tipo, nome)."""
    saida = []
    for n, (origem, tipo, nome) in enumerate(consultas, 1):
        ip = "IP6" if ":" in origem else "IP"
        destino = "2001:db8::53" if ":" in origem else "192.0.2.53"
        saida.append(f"12:00:00.{n:06d} eth0  In  {ip} {origem}.{40000 + n} > {destino}.53: {n}+ {tipo}? {nome}. (40)")
    return "\n".join(saida) + "\n"


def dubles(pasta, fixture):
    """Cria em <pasta>/bin um tcpdump e um timeout de mentira e devolve o PATH com eles na frente.

    O tcpdump escreve a fixture, e o timeout roda o comando e devolve 124, como o
    de verdade faz quando o tempo acaba. Servem para exercitar o caminho de
    captura sem privilégio e sem tráfego.
    """
    base = Path(pasta) / "bin"
    base.mkdir(exist_ok=True)
    origem = FIXTURES / fixture
    textos = {
        "tcpdump": f"#!/bin/sh\ncat {origem}.txt\ncat {origem}.err >&2\n",
        "timeout": '#!/bin/sh\nwhile [ "$1" != "tcpdump" ]; do shift; done\n"$@" || exit $?\nexit 124\n',
    }
    for nome, texto in textos.items():
        arquivo = base / nome
        arquivo.write_text(texto)
        arquivo.chmod(0o755)
    return f"{base}:{os.environ.get('PATH', '/usr/bin:/bin')}"
