#!/usr/bin/env python3
"""Gera os arquivos derivados do Mission Control.

A partir do catálogo, dos documentos e da lista de CVEs críticas, gera:

    mission-control/web/data.js                     dados exibidos pela página (catálogo,
                                                    processos e ameaças)
    mission-control/web/data-crise.js               dados da sala de crise (incidentes,
                                                    guia de crise, mitigação imediata e
                                                    Emergency Shield)
    mission-control/cves-criticas.json              lista de CVEs que uma instalação baixa,
                                                    ou importa, para se atualizar
    mission-control/openshift/mission-control.yaml  manifesto pronto para "oc apply"

Uso:
    python3 scripts/mission_control.py           gera os quatro arquivos
    python3 scripts/mission_control.py --check   falha se algum estiver desatualizado
"""
import json
import posixpath
import re
import sys
from pathlib import Path

import catalogo
import cves_criticas

RAIZ = Path(__file__).resolve().parent.parent
MC = RAIZ / "mission-control"
WEB = MC / "web"
DADOS = WEB / "data.js"
DADOS_CRISE = WEB / "data-crise.js"
# Chaves de LS_DADOS que vão para data-crise.js. A divisão existe só para caber
# nos ConfigMaps: a página e a API juntam os dois arquivos em um objeto só.
CHAVES_CRISE = ("incidentes", "crise", "mitigacao", "shield")
BASE = MC / "openshift" / "base.yaml"
# A lista de CVEs em um arquivo só: é o que a página baixa, ou importa, para se atualizar.
LISTA_CVES = MC / "cves-criticas.json"
MANIFESTO = MC / "openshift" / "mission-control.yaml"

# Endereço público do repositório, usado nos links da página quando ela roda em servidor.
REPOSITORIO = "https://github.com/LucianoRed/lateralshield"

LISTA_CVES_URL = REPOSITORIO.replace("github.com", "raw.githubusercontent.com") + "/main/mission-control/cves-criticas.json"

NOMES_CURTOS = {"openshift": "OpenShift", "rhel": "RHEL", "jboss-eap": "JBoss EAP", "aap": "AAP", "geral": "Geral"}

# Um ConfigMap aplicado com "oc apply" guarda uma cópia de si mesmo em uma anotação
# limitada a 262144 bytes. Por isso os arquivos são divididos em mais de um ConfigMap.
CONFIGMAPS = {
    "mission-control-web": ["index.html", "index.php", ".htaccess"],
    # Relatório em PDF e Excel: separado só para caber no limite.
    "mission-control-relatorio": ["relatorio.php"],
    "mission-control-dados": ["data.js"],
    "mission-control-dados-crise": ["data-crise.js"],
    # Seção "Mitigação imediata": a lista de CVEs, os filtros e a atualização.
    "mission-control-cves": ["cves.php", "cves.js"],
    # DNS Intelligence, componente opcional: API de ingestão e painel.
    "mission-control-dns": ["dns.php", "dns.js"],
    # Métricas de sucesso, componente opcional: API de ingestão e painel.
    "mission-control-metricas": ["metricas.php", "metricas.js"],
    # Configuração do Apache httpd. Não faz parte da página: é montada à parte.
    "mission-control-httpd": ["zz-lateralshield.conf"],
}
# Arquivos dos ConfigMaps que não ficam em mission-control/web/.
FORA_DA_WEB = {"zz-lateralshield.conf": MC / "httpd" / "zz-lateralshield.conf"}
LIMITE_CONFIGMAP = 200_000


def falhar(mensagem):
    print(f"ERRO {mensagem}")
    sys.exit(1)


def links_para_raiz(texto, arquivo):
    """Reescreve links relativos de um arquivo para caminhos a partir da raiz do repositório."""
    pasta = posixpath.dirname(arquivo)

    def trocar(m):
        alvo = m.group(2)
        if re.match(r"[a-z]+:", alvo):
            return m.group(0)
        caminho, _, ancora = alvo.partition("#")
        caminho = posixpath.normpath(posixpath.join(pasta, caminho)) if caminho else arquivo
        return f"]({caminho}{'#' + ancora if ancora else ''})"

    return re.sub(r"(\])\(([^)\s]+)\)", trocar, texto)


def secoes(texto):
    """Devolve {título: corpo} das seções de segundo nível de um Markdown."""
    partes = re.split(r"^## (.+)$", texto, flags=re.M)
    return {partes[i].strip(): partes[i + 1].strip() for i in range(1, len(partes), 2)}


def primeiro_paragrafo(texto):
    return texto.split("\n\n", 1)[0].strip()


def ler_controles():
    controles = []
    for caminho in sorted(catalogo.CATALOGO.glob("*/*.md")):
        meta, erros = catalogo.ler_controle(caminho)
        if erros:
            falhar(f"{caminho.relative_to(RAIZ)}: catálogo inválido, rode python3 scripts/catalogo.py")
        arquivo = caminho.relative_to(RAIZ).as_posix()
        sec = secoes(caminho.read_text(encoding="utf-8"))
        controle = {
            "id": meta["id"],
            "titulo": meta["titulo"],
            "tecnologia": meta["tecnologia"],
            "pilar": meta["pilar"],
            # "beneficio", mais abaixo, é o texto da seção; a nota vai em "nota_beneficio".
            "nota_beneficio": meta["beneficio"],
            "impacto": meta["impacto"],
            "esforco": meta["esforco"],
            "custo": catalogo.custo(meta),
            "prioridade": catalogo.prioridade(meta),
            "versoes": meta["versoes"],
            "status": meta["status"],
            "arquivo": arquivo,
            "problema": links_para_raiz(primeiro_paragrafo(sec["Problema"]), arquivo),
            "beneficio": links_para_raiz(primeiro_paragrafo(sec["Benefício"]), arquivo),
            "avaliacao": links_para_raiz(sec["Avaliação"], arquivo),
        }
        # Controle opcional: sem prioridade, com a justificativa que diz quando ele vale a pena.
        if catalogo.opcional(meta):
            controle["opcional"] = True
            controle["justificativa"] = meta["justificativa"]
        controles.append(controle)
    ordem = list(catalogo.TECNOLOGIAS)
    controles.sort(key=lambda c: (ordem.index(c["tecnologia"]), c["id"]))
    return controles


def linhas_de_tabela(texto):
    """Devolve as linhas de dados de uma tabela Markdown, cada uma como lista de células."""
    linhas = []
    for linha in texto.splitlines():
        if not linha.startswith("|") or re.match(r"\|\s*-", linha):
            continue
        linhas.append([c.strip() for c in linha.strip().strip("|").split("|")])
    return linhas[1:]  # sem o cabeçalho


def ler_logs():
    """Controles de log por camada, da tabela 'Camada | Controle' da metodologia."""
    arquivo = "docs/metodologia.md"
    texto = (RAIZ / arquivo).read_text(encoding="utf-8")
    m = re.search(r"^\| Camada \| Controle \|\n(?:\|.*\n)+", texto, re.M)
    if not m:
        falhar(f"{arquivo}: tabela 'Camada | Controle' não encontrada")
    logs = []
    for camada, controle in linhas_de_tabela(m.group(0)):
        ident = re.search(r"LS-[A-Z]+-\d{3}", controle)
        if ident:
            logs.append({"camada": camada, "id": ident.group(0)})
    return logs


def ler_processos():
    arquivo = "docs/avaliacao-de-processos.md"
    texto = (RAIZ / arquivo).read_text(encoding="utf-8")
    sec = secoes(texto)

    centrais = {}
    for bloco, central, _ in linhas_de_tabela(sec.get("Resumo", "")):
        nome = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", bloco)
        centrais[nome] = central

    passos = {}
    interpretar = sec.get("Como interpretar o resultado", "")
    for linha in linhas_de_tabela(interpretar):
        if len(linha) != 2:
            continue
        m = re.search(r"\(([\d,\s]+)\)\s*$", linha[0])
        if not m:
            continue
        for n in re.findall(r"\d+", m.group(1)):
            passos[int(n)] = links_para_raiz(linha[1], arquivo)

    chave = []
    m = re.search(r"Comece pelas perguntas ([\d,\se]+?)\.", interpretar)
    if m:
        chave = [int(n) for n in re.findall(r"\d+", m.group(1))]

    blocos = []
    for nome, corpo in sec.items():
        if not re.search(r"^\| # \| Pergunta \|", corpo, re.M):
            continue
        perguntas = []
        for linha in linhas_de_tabela(corpo):
            if len(linha) != 4 or not linha[0].isdigit():
                falhar(f"{arquivo}: linha inesperada no bloco '{nome}': {linha}")
            n = int(linha[0])
            perguntas.append({
                "id": f"PROC-{n:02d}",
                "n": n,
                "pergunta": linha[1],
                "sim": links_para_raiz(linha[2], arquivo),
                "porque": links_para_raiz(linha[3], arquivo),
                "primeiro_passo": passos.get(n, ""),
            })
        blocos.append({"nome": nome, "central": centrais.get(nome, ""), "perguntas": perguntas})
    if not blocos:
        falhar(f"{arquivo}: nenhuma tabela de perguntas encontrada")
    return {"arquivo": arquivo, "chave": chave, "blocos": blocos}


def ancora(titulo):
    """Âncora que o GitHub gera para um título Markdown."""
    return re.sub(r"\s", "-", re.sub(r"[^\w\s-]", "", titulo.strip().lower()))


def ler_incidentes():
    """Medidas de emergência, com o texto completo de cada uma, para a página não depender de links externos."""
    arquivo = "docs/recomendacoes-para-incidentes.md"
    sec = secoes((RAIZ / arquivo).read_text(encoding="utf-8"))

    resumo = {}
    for linha in linhas_de_tabela(sec.get("Resumo", "")):
        m = re.match(r"\[([^\]]+)\]\(#([^)]+)\)", linha[0]) if len(linha) == 3 else None
        if not m:
            falhar(f"{arquivo}: linha inesperada no resumo: {linha}")
        resumo[m.group(2)] = {"curto": m.group(1), "efeito": linha[1], "tipo": linha[2]}

    itens = []
    for grupo, corpo in sec.items():
        partes = re.split(r"^### (.+)$", corpo, flags=re.M)
        for i in range(1, len(partes), 2):
            titulo = partes[i].strip()
            chave = ancora(titulo)
            if chave not in resumo:
                falhar(f"{arquivo}: a recomendação '{titulo}' não está na tabela de resumo")
            itens.append({
                "id": f"REC-{len(itens) + 1:02d}",
                "ancora": chave,
                "grupo": grupo,
                "titulo": titulo,
                "link": f"{arquivo}#{chave}",
                "corpo": links_para_raiz(partes[i + 1].strip(), arquivo),
                **resumo.pop(chave),
            })
    if resumo:
        falhar(f"{arquivo}: o resumo cita recomendações que não existem: {', '.join(resumo)}")
    if not itens:
        falhar(f"{arquivo}: nenhuma recomendação encontrada")
    regras = links_para_raiz(sec.get("Regras para qualquer medida de emergência", ""), arquivo)
    return {"arquivo": arquivo, "regras": regras, "itens": itens}


def ler_crise():
    """Guia de crise: seções e itens do checklist da sala de crise."""
    arquivo = "docs/guia-de-crise.md"
    sec = secoes((RAIZ / arquivo).read_text(encoding="utf-8"))

    centrais = {}
    for linha in linhas_de_tabela(sec.get("Resumo", "")):
        if len(linha) == 3:
            centrais[re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", linha[0])] = linha[1]

    blocos, esperado = [], 1
    for nome, corpo in sec.items():
        if not re.search(r"^\| # \| Verificação \|", corpo, re.M):
            continue
        itens = []
        for linha in linhas_de_tabela(corpo):
            if len(linha) != 4 or linha[0] != str(esperado):
                falhar(f"{arquivo}: linha inesperada na seção '{nome}' (esperado o item {esperado}): {linha}")
            itens.append({
                "id": f"CRISE-{esperado:02d}",
                "n": esperado,
                "verificacao": linha[1],
                "registrar": links_para_raiz(linha[2], arquivo),
                "porque": links_para_raiz(linha[3], arquivo),
            })
            esperado += 1
        if nome not in centrais:
            falhar(f"{arquivo}: a seção '{nome}' não está na tabela de resumo")
        blocos.append({"nome": nome, "central": centrais[nome], "itens": itens})
    if not blocos:
        falhar(f"{arquivo}: nenhuma tabela de itens encontrada")
    return {"arquivo": arquivo, "como_usar": links_para_raiz(sec.get("Como usar", ""), arquivo), "secoes": blocos}


def ler_shield():
    """Emergency Shield: apresentação e seções, na ordem do documento."""
    arquivo = "docs/emergency-shield.md"
    texto = (RAIZ / arquivo).read_text(encoding="utf-8")
    sec = secoes(texto)
    for titulo in ("Resultado em teste", "Como obter"):
        if not sec.get(titulo):
            falhar(f"{arquivo}: seção '{titulo}' ausente")
    # A página converte só Markdown simples: um subtítulo apareceria como texto.
    if re.search(r"^###", texto, re.M):
        falhar(f"{arquivo}: use só seções de segundo nível")
    return {
        "arquivo": arquivo,
        "resumo": primeiro_paragrafo(re.sub(r"\A# .+\n+", "", texto)),
        "secoes": [{"titulo": t, "corpo": links_para_raiz(c, arquivo)} for t, c in sec.items()],
    }


def ler_ameacas(controles):
    """Caminhos de movimentação lateral e os controles que respondem a cada um, do modelo de ameaça."""
    arquivo = "docs/modelo-de-ameaca.md"
    texto = (RAIZ / arquivo).read_text(encoding="utf-8")
    conhecidos = {c["id"] for c in controles}
    caminhos = []
    for linha in linhas_de_tabela(secoes(texto).get("Como o catálogo responde", "")):
        if len(linha) != 2:
            falhar(f"{arquivo}: linha inesperada na tabela de caminhos: {linha}")
        ids = re.findall(r"\[(LS-[A-Z]+-\d{3})\]", linha[1])
        if not ids:
            falhar(f"{arquivo}: caminho sem controle: {linha[0]}")
        for ident in ids:
            if ident not in conhecidos:
                falhar(f"{arquivo}: o caminho '{linha[0]}' cita {ident}, que não está no catálogo")
        caminhos.append({"caminho": linha[0], "controles": ids})
    if not caminhos:
        falhar(f"{arquivo}: tabela 'Como o catálogo responde' não encontrada")
    return {"arquivo": arquivo, "caminhos": caminhos}


# Nomes de produto como a Red Hat os publica -> forma curta mostrada na página.
PRODUTOS_CURTOS = [
    ("Red Hat Enterprise Linux", "RHEL"),
    ("Red Hat OpenShift Container Platform", "OpenShift"),
    ("Red Hat JBoss Enterprise Application Platform", "JBoss EAP"),
    ("Red Hat Ansible Automation Platform", "AAP"),
    ("Red Hat JBoss Core Services", "JBoss Core Services"),
]


def nome_curto_de_produto(produto):
    for longo, curto in PRODUTOS_CURTOS:
        if produto.startswith(longo):
            return curto + produto[len(longo):]
    return produto


def ler_mitigacao():
    """Pilar Mitigar: a lista gerada por scripts/cves_criticas.py e as orientações de docs/mitigacao-imediata.md."""
    arquivo, pagina = "docs/cves-criticas.md", "docs/mitigacao-imediata.md"
    if not (RAIZ / arquivo).exists():
        falhar(f"{arquivo} não existe: rode python3 scripts/cves_criticas.py")
    lista = cves_criticas.ler((RAIZ / arquivo).read_text(encoding="utf-8"), arquivo)
    ids = {nome: tec for tec, nome in cves_criticas.NOMES.items()}

    cves = []
    for c in lista["cves"]:
        grupos = {}
        for p in c["produtos"]:
            grupo = grupos.setdefault((p["tecnologia"], p["situacao"]), {
                "tecnologia": ids[p["tecnologia"]], "situacao": p["situacao"], "produtos": [], "advisories": [],
            })
            grupo["produtos"].append(nome_curto_de_produto(p["produto"]))
            grupo["advisories"] += [a for a in p["advisories"] if a not in grupo["advisories"]]
        cves.append({
            "id": c["id"], "nota": c["nota"], "publicada": c["publicada"], "descricao": c["descricao"],
            "tecnologias": [ids[t] for t in c["tecnologias"]], "grupos": list(grupos.values()),
        })

    sec = secoes((RAIZ / pagina).read_text(encoding="utf-8"))
    nomes = {nome: tec for tec, (nome, _) in catalogo.TECNOLOGIAS.items()}
    nomes.update({curto: tec for tec, curto in NOMES_CURTOS.items()})
    nomes["Ansible Automation Platform"] = "aap"
    verificar = {}
    for linha in linhas_de_tabela(sec.get("Como verificar em cada tecnologia", "")):
        if len(linha) != 3 or linha[0] not in nomes:
            falhar(f"{pagina}: linha inesperada na tabela de verificação por tecnologia: {linha}")
        verificar[nomes[linha[0]]] = {"afetado": links_para_raiz(linha[1], pagina), "correcao": links_para_raiz(linha[2], pagina)}
    # A categoria "geral" não é um produto: não tem CVEs nem linha na tabela.
    if set(verificar) != set(catalogo.PRODUTOS):
        falhar(f"{pagina}: a tabela de verificação precisa ter uma linha para cada produto ({', '.join(catalogo.PRODUTOS)})")
    for titulo in ("Como usar", "Quando não há correção"):
        if not sec.get(titulo):
            falhar(f"{pagina}: seção '{titulo}' ausente")
    return {
        "arquivo": arquivo, "pagina": pagina, "lista_url": LISTA_CVES_URL, "gerada": lista["gerada"],
        "janela_dias": cves_criticas.JANELA_DIAS, "nota_minima": cves_criticas.NOTA_MINIMA,
        "como_usar": links_para_raiz(sec["Como usar"], pagina),
        "sem_correcao": links_para_raiz(sec["Quando não há correção"], pagina),
        "verificar": verificar, "cves": cves,
    }


def gerar_dados():
    controles = ler_controles()
    dados = {
        "aviso": "Gerado por scripts/mission_control.py a partir de catalogo/ e docs/. Não edite manualmente.",
        "repositorio": REPOSITORIO,
        "tecnologias": [
            {"id": tec, "nome": nome, "curto": NOMES_CURTOS[tec]}
            for tec, (nome, _) in catalogo.TECNOLOGIAS.items()
        ],
        "controles": controles,
        "logs": ler_logs(),
        "processos": ler_processos(),
        "incidentes": ler_incidentes(),
        "crise": ler_crise(),
        "mitigacao": ler_mitigacao(),
        "shield": ler_shield(),
        "ameacas": ler_ameacas(controles),
    }
    # O mesmo conteúdo de data-crise.js, no formato que cves.php e cves.js validam.
    lista = {"formato": "lateralshield-cves", "versao": 1,
             **{k: dados["mitigacao"][k] for k in ("gerada", "janela_dias", "nota_minima", "cves")}}
    crise = {"aviso": dados["aviso"], **{k: dados.pop(k) for k in CHAVES_CRISE}}

    def js(obj):
        corpo = json.dumps(obj, ensure_ascii=False, indent=1)
        # "</" não pode aparecer cru dentro de um <script>.
        return corpo.replace("</", "<\\/")

    principal = "// " + dados["aviso"] + "\nwindow.LS_DADOS = " + js(dados) + ";\n"
    # Carregado depois de data.js: completa o mesmo objeto.
    complemento = "// " + dados["aviso"] + "\nObject.assign(window.LS_DADOS, " + js(crise) + ");\n"
    return principal, complemento, json.dumps(lista, ensure_ascii=False, indent=1) + "\n"


def bloco_yaml(nome, conteudo, recuo="    "):
    """Devolve o conteúdo como bloco literal YAML ('|')."""
    if "\t" in conteudo:
        falhar(f"{nome}: contém tabulação; use espaços")
    if not conteudo.endswith("\n") or conteudo.endswith("\n\n"):
        falhar(f"{nome}: o arquivo deve terminar com exatamente uma quebra de linha")
    linhas = conteudo[:-1].split("\n")
    if linhas[0][:1] in (" ", ""):
        falhar(f"{nome}: a primeira linha não pode ser vazia nem começar com espaço")
    for n, linha in enumerate(linhas, 1):
        if linha != linha.rstrip():
            falhar(f"{nome}:{n}: espaço no fim da linha")
    return "\n".join(recuo + linha if linha else "" for linha in linhas) + "\n"


def gerar_manifesto(gerados):
    base = BASE.read_text(encoding="utf-8")
    if not base.endswith("\n"):
        base += "\n"
    # O manifesto segue o projeto atual do oc. Um namespace fixo em parte dos
    # recursos separaria a aplicação dos ConfigMaps gerados aqui.
    if re.search(r"^ +namespace:", base, re.MULTILINE):
        falhar("mission-control/openshift/base.yaml: não fixe o namespace dos recursos")
    partes = [
        "# GERADO por scripts/mission_control.py. Não edite manualmente.\n"
        "# Fontes: mission-control/openshift/base.yaml, mission-control/web/ e mission-control/httpd/.\n"
        "#\n"
        "# Os recursos não fixam o namespace: vão para o projeto atual do oc.\n"
        "#\n"
        "#   oc new-project lateralshield\n"
        "#   oc apply -f mission-control/openshift/mission-control.yaml\n",
        base,
    ]
    for nome_cm, arquivos in CONFIGMAPS.items():
        cm = (
            "---\napiVersion: v1\nkind: ConfigMap\nmetadata:\n"
            f"  name: {nome_cm}\n"
            "  labels:\n    app.kubernetes.io/part-of: lateralshield-mission-control\ndata:\n"
        )
        tamanho = 0
        for arquivo in arquivos:
            conteudo = gerados.get(arquivo) or FORA_DA_WEB.get(arquivo, WEB / arquivo).read_text(encoding="utf-8")
            tamanho += len(conteudo.encode("utf-8"))
            cm += f"  {arquivo}: |\n" + bloco_yaml(arquivo, conteudo)
        if tamanho > LIMITE_CONFIGMAP:
            falhar(f"ConfigMap {nome_cm} com {tamanho} bytes: acima de {LIMITE_CONFIGMAP}, divida os arquivos")
        partes.append(cm)
    return "".join(partes)


def main():
    dados_js, crise_js, lista_json = gerar_dados()
    gerados = {DADOS.name: dados_js, DADOS_CRISE.name: crise_js}
    saidas = {DADOS: dados_js, DADOS_CRISE: crise_js, LISTA_CVES: lista_json, MANIFESTO: gerar_manifesto(gerados)}
    if "--check" in sys.argv:
        velhos = [c for c, t in saidas.items() if not c.exists() or c.read_text(encoding="utf-8") != t]
        for caminho in velhos:
            print(f"ERRO {caminho.relative_to(RAIZ)} desatualizado: rode python3 scripts/mission_control.py")
        if velhos:
            return 1
    else:
        for caminho, texto in saidas.items():
            caminho.write_text(texto, encoding="utf-8")
    print(f"OK Mission Control: {len(saidas)} arquivos gerados a partir do catálogo")
    return 0


if __name__ == "__main__":
    sys.exit(main())
