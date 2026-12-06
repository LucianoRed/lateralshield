#!/usr/bin/env python3
"""Gera dns-intelligence/sensor/sufixos-publicos.txt, a lista de sufixos do sensor DNS.

O sensor agrupa as consultas pelo domínio registrável (exemplo.com.br, e não
com.br). Para isso usa a Public Suffix List (https://publicsuffix.org),
distribuída junto com ele: o sensor não consulta a internet.

Este script reduz a lista ao que o sensor lê: uma regra por linha, sem
comentários e com os nomes internacionais convertidos para punycode, que é a
forma em que aparecem nas consultas DNS.

Uso:
    python3 scripts/dns_sufixos.py              baixa a lista de publicsuffix.org e regenera o arquivo
    python3 scripts/dns_sufixos.py <arquivo>    regenera a partir de uma cópia local da lista
    python3 scripts/dns_sufixos.py --check      valida o formato do arquivo gerado, sem usar a rede
"""
import re
import sys
import unicodedata
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ARQUIVO = RAIZ / "dns-intelligence" / "sensor" / "sufixos-publicos.txt"
ORIGEM = "https://publicsuffix.org/list/public_suffix_list.dat"

# Uma regra: rótulos em minúsculas, com "*." ou "!" opcionais na frente.
REGRA = re.compile(r"^(?:!|\*\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*$")
# Abaixo disto a lista veio truncada: em 2026 ela tem mais de 10 mil regras.
MINIMO_DE_REGRAS = 8000
# Regras que precisam existir: uma simples, uma de dois níveis, um curinga e uma exceção.
SENTINELAS = ["com", "com.br", "co.uk", "*.ck", "!www.ck"]


def falhar(mensagem):
    print(f"ERRO {mensagem}")
    sys.exit(1)


def rotulo_ascii(rotulo):
    """Converte um rótulo para a forma em que ele trafega no DNS."""
    if rotulo.isascii():
        return rotulo.lower()
    rotulo = unicodedata.normalize("NFC", rotulo).lower()
    try:
        return rotulo.encode("idna").decode("ascii")
    except UnicodeError:
        return "xn--" + rotulo.encode("punycode").decode("ascii")


def converter(texto):
    """Devolve (versão, regras) a partir do texto original da lista."""
    versao = re.search(r"^// VERSION: (\S+)", texto, re.M)
    regras, vistas = [], set()
    for linha in texto.splitlines():
        # A especificação da lista manda ler cada linha só até o primeiro espaço.
        linha = linha.strip().split(" ")[0]
        if not linha or linha.startswith("//"):
            continue
        prefixo = ""
        if linha.startswith("!"):
            prefixo, linha = "!", linha[1:]
        elif linha.startswith("*."):
            prefixo, linha = "*.", linha[2:]
        regra = prefixo + ".".join(rotulo_ascii(r) for r in linha.split("."))
        if not REGRA.match(regra):
            falhar(f"regra inesperada na lista de origem: {linha!r}")
        if regra not in vistas:
            vistas.add(regra)
            regras.append(regra)
    return (versao.group(1) if versao else "desconhecida"), regras


def validar(regras, origem):
    for regra in regras:
        if not REGRA.match(regra):
            falhar(f"{origem}: regra fora do formato: {regra!r}")
    if len(regras) < MINIMO_DE_REGRAS:
        falhar(f"{origem}: só {len(regras)} regras; a lista parece truncada")
    for sentinela in SENTINELAS:
        if sentinela not in regras:
            falhar(f"{origem}: falta a regra '{sentinela}'")


def montar(versao, regras):
    cabecalho = [
        "// GERADO por scripts/dns_sufixos.py. Não edite manualmente.",
        "// Regras da Public Suffix List (https://publicsuffix.org), sem comentários e com os nomes em punycode.",
        f"// Versão da lista de origem: {versao}",
        "//",
        "// This Source Code Form is subject to the terms of the Mozilla Public",
        "// License, v. 2.0. If a copy of the MPL was not distributed with this",
        "// file, You can obtain one at https://mozilla.org/MPL/2.0/.",
    ]
    return "\n".join(cabecalho + regras) + "\n"


def main():
    relativo = ARQUIVO.relative_to(RAIZ)
    if "--check" in sys.argv:
        if not ARQUIVO.exists():
            falhar(f"{relativo} não existe: rode python3 scripts/dns_sufixos.py")
        linhas = ARQUIVO.read_text(encoding="utf-8").splitlines()
        regras = [linha for linha in linhas if not linha.startswith("//")]
        validar(regras, relativo)
        print(f"OK {relativo}: {len(regras)} regras")
        return 0

    argumentos = [a for a in sys.argv[1:] if not a.startswith("--")]
    if argumentos:
        texto = Path(argumentos[0]).read_text(encoding="utf-8")
    else:
        pedido = urllib.request.Request(ORIGEM, headers={"User-Agent": "lateralshield-dns-sufixos"})
        with urllib.request.urlopen(pedido, timeout=60) as resposta:
            texto = resposta.read().decode("utf-8")
    versao, regras = converter(texto)
    validar(regras, "lista de origem")
    ARQUIVO.parent.mkdir(parents=True, exist_ok=True)
    ARQUIVO.write_text(montar(versao, regras), encoding="utf-8")
    print(f"OK {relativo}: {len(regras)} regras, versão {versao}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
