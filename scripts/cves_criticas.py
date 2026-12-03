#!/usr/bin/env python3
"""Gera docs/cves-criticas.md, a lista do pilar Mitigar.

Consulta a API pública Red Hat Security Data e guarda as CVEs que atendem aos
três critérios de docs/mitigacao-imediata.md: publicadas na janela, com nota
CVSS v3 da Red Hat igual ou superior ao mínimo e que afetam uma das quatro
tecnologias do projeto.

Uso:
    python3 scripts/cves_criticas.py                 consulta a API e regenera a lista
    python3 scripts/cves_criticas.py --se-mudou 7    só regrava se a lista mudou ou tem mais de 7 dias
    python3 scripts/cves_criticas.py --check         valida o formato do arquivo, sem usar a rede

Depois de regenerar a lista, rode python3 scripts/mission_control.py.
"""
import datetime
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ARQUIVO = RAIZ / "docs" / "cves-criticas.md"

API = "https://access.redhat.com/hydra/rest/securitydata"
PAGINA_CVE = "https://access.redhat.com/security/cve/"
PAGINA_ERRATA = "https://access.redhat.com/errata/"
JANELA_DIAS = 60
NOTA_MINIMA = 9.5
# A API não trata o valor exato do filtro de nota de forma previsível (em teste, pedir 9.6
# deixou de fora as CVEs com nota 9,6). Por isso a consulta pede com folga e o corte é feito aqui.
NOTA_CONSULTA = 9.0
POR_PAGINA = 500

# Tecnologia do projeto -> expressão que reconhece o nome do produto na API.
PRODUTOS = {
    "rhel": r"Red Hat Enterprise Linux \d",
    "openshift": r"Red Hat OpenShift Container Platform \d",
    "jboss-eap": r"Red Hat JBoss Enterprise Application Platform|(Red Hat )?JBoss Core Services",
    "aap": r"Red Hat Ansible Automation Platform",
}
NOMES = {"rhel": "RHEL", "openshift": "OpenShift", "jboss-eap": "JBoss EAP", "aap": "AAP"}
CORRIGIDO = "Correção publicada"
# Situação informada pela Red Hat para produtos sem correção publicada.
SEM_CORRECAO = {
    "Affected": "Afetado, sem correção publicada",
    "Under investigation": "Em investigação",
    "Fix deferred": "Correção adiada",
    "Will not fix": "Sem correção prevista",
    "Out of support scope": "Fora do escopo de suporte",
}
SITUACOES = [CORRIGIDO] + list(SEM_CORRECAO.values())

RE_CVE = re.compile(r"CVE-\d{4}-\d{4,}")
RE_ADVISORY = re.compile(r"RH[SBE]A-\d{4}:\d+")
CABECALHO_LISTA = "| CVE | Nota | Publicada | Componente e descrição | Tecnologias |"
CABECALHO_PRODUTOS = "| Tecnologia | Produto | Situação | Advisory |"


def falhar(mensagem):
    print(f"ERRO {mensagem}")
    sys.exit(1)


def limpar(texto, maximo=160):
    """Texto vindo da API, reduzido ao que cabe com segurança em uma célula de tabela Markdown."""
    texto = re.sub(r"[\x00-\x1f|`*\[\]<>\\]", " ", str(texto or ""))
    texto = re.sub(r"\s+", " ", texto).strip()
    return texto if len(texto) <= maximo else texto[: maximo - 1].rstrip() + "…"


def buscar(caminho, parametros=None):
    url = f"{API}/{caminho}" + ("?" + urllib.parse.urlencode(parametros) if parametros else "")
    pedido = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "lateralshield-cves"})
    for tentativa in range(3):
        try:
            with urllib.request.urlopen(pedido, timeout=60) as resposta:
                dados = json.loads(resposta.read().decode("utf-8"))
            # Às vezes a API devolve o JSON dentro de uma string JSON.
            return json.loads(dados) if isinstance(dados, str) else dados
        except (urllib.error.URLError, TimeoutError, ValueError) as erro:
            if tentativa == 2:
                falhar(f"consulta à API da Red Hat falhou ({url}): {erro}")
            time.sleep(2 * (tentativa + 1))
    return None


def tecnologia_de(produto):
    for tec, expressao in PRODUTOS.items():
        if re.match(expressao, produto or ""):
            return tec
    return None


def produtos_afetados(detalhe):
    """Devolve as linhas (tecnologia, produto, situação, advisories) de uma CVE, só das tecnologias do projeto."""
    corrigidos, pendentes = {}, {}
    for item in detalhe.get("affected_release") or []:
        tec = tecnologia_de(item.get("product_name"))
        advisory = str(item.get("advisory") or "")
        if tec and RE_ADVISORY.fullmatch(advisory):
            corrigidos.setdefault((tec, limpar(item["product_name"], 90)), set()).add(advisory)
    for item in detalhe.get("package_state") or []:
        tec = tecnologia_de(item.get("product_name"))
        situacao = SEM_CORRECAO.get(item.get("fix_state"))
        chave = (tec, limpar(item.get("product_name"), 90))
        if tec and situacao and chave not in corrigidos:
            pendentes.setdefault(chave, situacao)
    ordem = list(PRODUTOS)
    linhas = [(tec, produto, CORRIGIDO, sorted(avisos)) for (tec, produto), avisos in corrigidos.items()]
    linhas += [(tec, produto, situacao, []) for (tec, produto), situacao in pendentes.items()]
    return sorted(linhas, key=lambda l: (ordem.index(l[0]), l[1], l[2]))


def consultar(hoje):
    inicio = hoje - datetime.timedelta(days=JANELA_DIAS)
    candidatas, pagina = [], 1
    while True:
        lote = buscar("cve.json", {"after": inicio.isoformat(), "cvss3_score": NOTA_CONSULTA, "per_page": POR_PAGINA, "page": pagina})
        if not isinstance(lote, list):
            falhar("a API da Red Hat devolveu uma resposta inesperada para a lista de CVEs")
        candidatas += lote
        if len(lote) < POR_PAGINA:
            break
        pagina += 1

    cves = []
    for item in candidatas:
        ident = str(item.get("CVE") or "")
        try:
            nota = float(item.get("cvss3_score"))
        except (TypeError, ValueError):
            continue
        publicada = str(item.get("public_date") or "")[:10]
        if not RE_CVE.fullmatch(ident) or nota < NOTA_MINIMA or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", publicada):
            continue
        if publicada < inicio.isoformat():
            continue
        produtos = produtos_afetados(buscar(f"cve/{ident}.json"))
        time.sleep(0.2)
        if produtos:
            cves.append({
                "id": ident, "nota": nota, "publicada": publicada,
                "descricao": limpar(item.get("bugzilla_description")) or "Sem descrição na API", "produtos": produtos,
            })
    cves.sort(key=lambda c: (c["publicada"], c["id"]), reverse=True)
    return {"gerada": hoje.isoformat(), "inicio": inicio.isoformat(), "avaliadas": len(candidatas), "cves": cves}


def nota_br(nota):
    return f"{nota:.1f}".replace(".", ",")


def gerar(lista):
    cves = lista["cves"]
    linhas = [
        "# CVEs críticas da Red Hat",
        "",
        "<!-- Gerado por scripts/cves_criticas.py. Não edite manualmente. -->",
        "",
        "Lista do pilar [Mitigar](mitigacao-imediata.md): CVEs com nota CVSS v3 da Red Hat igual ou superior a "
        f"{nota_br(NOTA_MINIMA)}, publicadas nos últimos {JANELA_DIAS} dias, que afetam RHEL, OpenShift Container Platform, "
        "JBoss EAP (incluindo o JBoss Core Services) ou Ansible Automation Platform. A fonte é a "
        "[API Red Hat Security Data](https://docs.redhat.com/en/documentation/red_hat_security_data_api/1.0/html/red_hat_security_data_api/index); "
        "a página de cada CVE no portal da Red Hat é a referência completa e a que vale em caso de divergência.",
        "",
        f"- **Gerada em:** {lista['gerada']}",
        f"- **Janela:** de {lista['inicio']} a {lista['gerada']}",
        f"- **CVEs na lista:** {len(cves)}",
        "",
        "A lista é uma fotografia da data acima: a Red Hat publica e revisa CVEs todos os dias. "
        "Para atualizar, rode `python3 scripts/cves_criticas.py` e depois `python3 scripts/mission_control.py`.",
        "",
        "## Lista",
        "",
    ]
    if not cves:
        linhas += ["Nenhuma CVE atende aos critérios nesta data.", ""]
    else:
        linhas += [CABECALHO_LISTA, "|---|---|---|---|---|"]
        for c in cves:
            tecs = ", ".join(NOMES[t] for t in PRODUTOS if any(p[0] == t for p in c["produtos"]))
            linhas.append(f"| [{c['id']}]({PAGINA_CVE}{c['id']}) | {nota_br(c['nota'])} | {c['publicada']} | {c['descricao']} | {tecs} |")
        linhas += ["", "## Produtos afetados", ""]
        for c in cves:
            linhas += [f"### {c['id']}", "", CABECALHO_PRODUTOS, "|---|---|---|---|"]
            for tec, produto, situacao, avisos in c["produtos"]:
                links = ", ".join(f"[{a}]({PAGINA_ERRATA}{a})" for a in avisos) or "—"
                linhas.append(f"| {NOMES[tec]} | {produto} | {situacao} | {links} |")
            linhas.append("")
    return "\n".join(linhas).rstrip("\n") + "\n"


def celulas(linha):
    return [c.strip() for c in linha.strip().strip("|").split("|")]


def ler(texto, arquivo="docs/cves-criticas.md"):
    """Lê a lista gerada e falha com mensagem clara se o formato não for o esperado."""
    def campo(rotulo, expressao):
        m = re.search(rf"^- \*\*{rotulo}:\*\* {expressao}$", texto, re.M)
        if not m:
            falhar(f"{arquivo}: linha '{rotulo}' ausente ou fora do formato")
        return m

    gerada = campo("Gerada em", r"(\d{4}-\d{2}-\d{2})").group(1)
    inicio = campo("Janela", r"de (\d{4}-\d{2}-\d{2}) a (\d{4}-\d{2}-\d{2})").group(1)
    total = int(campo("CVEs na lista", r"(\d+)").group(1))

    secoes = re.split(r"^## (.+)$", texto, flags=re.M)
    secoes = {secoes[i].strip(): secoes[i + 1] for i in range(1, len(secoes), 2)}
    if "Lista" not in secoes:
        falhar(f"{arquivo}: seção 'Lista' ausente")

    cves, tecs_validas = {}, set(NOMES.values())
    for linha in secoes["Lista"].splitlines():
        if not linha.startswith("| [CVE-"):
            continue
        cel = celulas(linha)
        m = re.fullmatch(r"\[(CVE-\d{4}-\d{4,})\]\(" + re.escape(PAGINA_CVE) + r"\1\)", cel[0]) if len(cel) == 5 else None
        if not m or not re.fullmatch(r"\d{1,2},\d", cel[1]) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", cel[2]):
            falhar(f"{arquivo}: linha inesperada na lista: {linha}")
        tecs = [t.strip() for t in cel[4].split(",")]
        if not cel[3] or not set(tecs) <= tecs_validas:
            falhar(f"{arquivo}: descrição ou tecnologia inválida em {m.group(1)}")
        cves[m.group(1)] = {
            "id": m.group(1), "nota": float(cel[1].replace(",", ".")), "publicada": cel[2],
            "descricao": cel[3], "tecnologias": tecs, "produtos": [],
        }

    partes = re.split(r"^### (.+)$", secoes.get("Produtos afetados", ""), flags=re.M)
    for i in range(1, len(partes), 2):
        ident = partes[i].strip()
        if ident not in cves:
            falhar(f"{arquivo}: produtos de {ident}, que não está na lista")
        for linha in partes[i + 1].splitlines():
            if not linha.startswith("|") or linha.startswith("|---") or linha == CABECALHO_PRODUTOS:
                continue
            cel = celulas(linha)
            if len(cel) != 4 or cel[0] not in tecs_validas or cel[2] not in SITUACOES:
                falhar(f"{arquivo}: linha inesperada nos produtos de {ident}: {linha}")
            # Cada advisory aparece duas vezes na célula, no texto e no endereço do link: conta só o texto.
            avisos = RE_ADVISORY.findall(re.sub(r"\]\([^)]*\)", "]", cel[3]))
            cves[ident]["produtos"].append({"tecnologia": cel[0], "produto": cel[1], "situacao": cel[2], "advisories": avisos})
    for c in cves.values():
        if not c["produtos"]:
            falhar(f"{arquivo}: {c['id']} sem tabela de produtos afetados")
    if len(cves) != total:
        falhar(f"{arquivo}: o cabeçalho informa {total} CVEs e a lista tem {len(cves)}")
    return {"gerada": gerada, "inicio": inicio, "cves": list(cves.values())}


def assinatura(lista):
    """O que identifica o conteúdo da lista, sem a data em que foi gerada."""
    return [(c["id"], c["nota"], c["descricao"], [(p["tecnologia"], p["produto"], p["situacao"], p["advisories"]) for p in c["produtos"]])
            for c in lista["cves"]]


def main():
    if "--check" in sys.argv:
        if not ARQUIVO.exists():
            falhar("docs/cves-criticas.md não existe: rode python3 scripts/cves_criticas.py")
        lista = ler(ARQUIVO.read_text(encoding="utf-8"))
        print(f"OK lista de CVEs críticas: {len(lista['cves'])} CVEs, gerada em {lista['gerada']}")
        return 0

    hoje = datetime.datetime.now(datetime.timezone.utc).date()
    texto = gerar(consultar(hoje))
    nova = ler(texto)  # o que foi gerado precisa ser legível pelo próprio leitor
    if "--se-mudou" in sys.argv and ARQUIVO.exists():
        dias = int(sys.argv[sys.argv.index("--se-mudou") + 1])
        atual = ler(ARQUIVO.read_text(encoding="utf-8"))
        idade = (hoje - datetime.date.fromisoformat(atual["gerada"])).days
        if assinatura(atual) == assinatura(nova) and idade < dias:
            print(f"OK lista de CVEs críticas sem mudança ({len(nova['cves'])} CVEs, gerada há {idade} dias): arquivo mantido")
            return 0
    ARQUIVO.write_text(texto, encoding="utf-8")
    print(f"OK lista de CVEs críticas: {len(nova['cves'])} CVEs gravadas em docs/cves-criticas.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
