#!/usr/bin/env python3
"""Produz consultas DNS de teste e grava a saída real do tcpdump.

Roda dentro do contêiner de teste (veja gerar_fixtures.sh). As consultas vão
para um "servidor" que só recebe e descarta, em endereços das faixas de
documentação postos na interface de loopback: nada sai do contêiner.

Uso: gerar.py <cenario> <prefixo de saída> [--loopback]

Com --loopback usa só 127.0.0.0/8, o que dispensa NET_ADMIN: serve para testar
a captura em um contêiner restrito.
"""
import random
import socket
import struct
import subprocess
import sys
import threading
import time

TIPOS = {"A": 1, "PTR": 12, "TXT": 16, "AAAA": 28, "SRV": 33, "HTTPS": 65}
SERVIDOR4, SERVIDOR6 = "192.0.2.53", "2001:db8::53"
ORIGENS4 = ["192.0.2.10", "192.0.2.11", "198.51.100.7"]
ORIGEM6 = "2001:db8::10"


def consulta(ident, nome, tipo, edns=False):
    cabecalho = struct.pack("!HHHHHH", ident, 0x0100, 1, 0, 0, 1 if edns else 0)
    pergunta = b"".join(bytes([len(r)]) + r.encode("ascii") for r in nome.split(".")) + b"\0"
    pergunta += struct.pack("!HH", TIPOS[tipo], 1)
    opt = b"\0" + struct.pack("!HHIH", 41, 1232, 0, 0) if edns else b""
    return cabecalho + pergunta + opt


def sumidouro_udp(familia, endereco):
    s = socket.socket(familia, socket.SOCK_DGRAM)
    s.bind((endereco, 53))
    while True:
        s.recvfrom(4096)


def sumidouro_tcp(endereco):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind((endereco, 53))
    s.listen(8)
    while True:
        c, _ = s.accept()
        c.recv(4096)
        c.close()


class Emissor:
    def __init__(self, servidor4, servidor6):
        self.servidor4, self.servidor6, self.ident = servidor4, servidor6, 1000

    def udp(self, origem, nome, tipo="A", edns=False, repetir=1):
        v6 = ":" in origem
        s = socket.socket(socket.AF_INET6 if v6 else socket.AF_INET, socket.SOCK_DGRAM)
        s.bind((origem, 0))
        self.ident += 1
        for _ in range(repetir):  # a repetição simula a retransmissão do mesmo pacote
            s.sendto(consulta(self.ident, nome, tipo, edns), (self.servidor6 if v6 else self.servidor4, 53))
        s.close()
        time.sleep(0.004)

    def tcp(self, origem, nome, tipo="A"):
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.bind((origem, 0))
        s.connect((self.servidor4, 53))
        self.ident += 1
        dados = consulta(self.ident, nome, tipo)
        s.sendall(struct.pack("!H", len(dados)) + dados)
        time.sleep(0.05)
        s.close()


def com_busca(e, origem, nome, namespace="loja"):
    """Um pod com ndots:5 tenta primeiro os sufixos de busca, em A e AAAA."""
    for sufixo in (f".{namespace}.svc.cluster.local", ".svc.cluster.local", ".cluster.local", ".regiao-1.compute.internal", ""):
        e.udp(origem, nome + sufixo, "A")
        e.udp(origem, nome + sufixo, "AAAA")


def cenario_normal(e, origens, origem6):
    com_busca(e, origens[0], "www.exemplo.com.br")
    com_busca(e, origens[0], "api.exemplo.com.br")
    com_busca(e, origens[1], "www.exemplo.com.br", "estoque")
    com_busca(e, origens[1], "registro.exemplo.org", "estoque")
    e.udp(origens[1], "kubernetes.default.svc.cluster.local", "A")
    e.udp(origens[2], "WwW.Exemplo.COM.br", "A")  # caixa misturada: é o mesmo nome
    e.udp(origens[2], "pacotes.exemplo.co.uk", "A", edns=True)
    e.udp(origens[2], "_http._tcp.repositorio.exemplo.org", "SRV")
    e.udp(origens[2], "cdn.exemplo.com.br", "HTTPS", edns=True)
    e.udp(origens[2], "10.2.0.192.in-addr.arpa", "PTR")
    e.udp(origens[0], "api.exemplo.com.br", "A", repetir=2)  # retransmissão
    e.tcp(origens[2], "grande.exemplo.org", "TXT")
    if origem6:
        e.udp(origem6, "www.exemplo.com.br", "AAAA")
        e.udp(origem6, "ipv6.exemplo.net", "AAAA", edns=True)


def cenario_tunel(e, origens, origem6):
    """Muitos nomes distintos, longos e de aparência aleatória sob um mesmo domínio: o padrão que as heurísticas procuram."""
    gerador = random.Random(20261203)
    for _ in range(4):
        e.udp(origens[1], "www.exemplo.com.br", "A")
        e.udp(origens[1], "www.exemplo.com.br", "AAAA")
    for i in range(140):
        rotulos = ["%032x" % gerador.getrandbits(128) for _ in range(2)]
        e.udp(origens[0], ".".join(rotulos) + ".t.exemplo.net", "TXT" if i % 3 else "A")
    e.udp(origens[2], "status.exemplo.net", "A")


def cenario_vazio(e, origens, origem6):
    time.sleep(1)


def cenario_carga(e, origens, origem6):
    """Volume alto, para medir o consumo do sensor: 30 mil consultas a 400 nomes de 20 domínios, o mais rápido possível."""
    soquetes = []
    for origem in origens:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.bind((origem, 0))
        soquetes.append(s)
    nomes = ["servico-%02d.dominio-%02d.exemplo.com.br" % (i % 20, i % 20) if i % 2 else "api-%03d.exemplo-%02d.test" % (i, i % 20) for i in range(400)]
    for i in range(30000):
        soquetes[i % len(soquetes)].sendto(consulta(i % 65536, nomes[i % len(nomes)], "A"), (e.servidor4, 53))


CENARIOS = {"normal": cenario_normal, "tunel": cenario_tunel, "vazio": cenario_vazio, "carga": cenario_carga}


def main():
    cenario, prefixo = sys.argv[1], sys.argv[2]
    loopback = "--loopback" in sys.argv
    if loopback:
        servidor4, servidor6, origens, origem6 = "127.0.0.53", None, ["127.0.0.10", "127.0.0.11", "127.0.0.12"], None
    else:
        servidor4, servidor6, origens, origem6 = SERVIDOR4, SERVIDOR6, ORIGENS4, ORIGEM6
        for endereco in [SERVIDOR4] + ORIGENS4:
            subprocess.run(["ip", "addr", "add", endereco + "/32", "dev", "lo"], check=False, stderr=subprocess.DEVNULL)
        for endereco in (SERVIDOR6, ORIGEM6):
            subprocess.run(["ip", "-6", "addr", "add", endereco + "/128", "dev", "lo"], check=False, stderr=subprocess.DEVNULL)
        time.sleep(2.5)  # o endereço IPv6 novo só pode ser usado depois da detecção de duplicidade
    threading.Thread(target=sumidouro_udp, args=(socket.AF_INET, servidor4), daemon=True).start()
    threading.Thread(target=sumidouro_tcp, args=(servidor4,), daemon=True).start()
    if servidor6:
        threading.Thread(target=sumidouro_udp, args=(socket.AF_INET6, servidor6), daemon=True).start()
    time.sleep(0.3)

    emissor = Emissor(servidor4, servidor6)
    if prefixo == "-":  # só produz o tráfego: quem captura é o próprio sensor
        time.sleep(float(sys.argv[3]) if len(sys.argv) > 3 and not sys.argv[3].startswith("--") else 2)
        CENARIOS[cenario](emissor, origens, origem6)
        return 0

    destinos = " or ".join("dst host " + s for s in (servidor4, servidor6) if s)
    # O mesmo comando que o sensor usa.
    comando = ["timeout", "--foreground", "-s", "INT", "6", "tcpdump", "-i", "any", "-nn", "-l", "-s", "0",
               "-Z", "root", f"({destinos}) and (dst port 53)"]
    with open(prefixo + ".txt", "wb") as saida, open(prefixo + ".err", "wb") as erros:
        captura = subprocess.Popen(comando, stdout=saida, stderr=erros)
        time.sleep(2)
        CENARIOS[cenario](emissor, origens, origem6)
        captura.wait()
    return 0


if __name__ == "__main__":
    sys.exit(main())
