"""Um "oc" de mentira para os testes do ls-proxy.sh.

Guarda um namespace de brinquedo em um arquivo JSON (LS_OC_ESTADO) e responde
só aos comandos que o script usa: get com jsonpath, apply, patch, annotate,
delete, rollout e exec. Serve para exercitar a lógica do script sem cluster.
Não reproduz o OpenShift: o que só um cluster mostra está em "Estado", no
README do componente.

Estado:
  servicos, deployments   {"namespace/nome": objeto}
  rotas, politicas        [objeto]
  pods                    [{"ns": ..., "nome": ..., "labels": {...}}]
  config                  {"pods_prontos": bool, "codigo_proxy": "200", "codigo_servico": "200"}
  registro                comandos que alteram algo, na ordem em que chegaram
"""
import fcntl
import json
import os
import re
import sys

ESTADO = os.environ["LS_OC_ESTADO"]


# --- jsonpath, só o subconjunto usado pelo script -----------------------------

def caminho(expressao, contexto):
    valores = [contexto]
    i = 0
    while i < len(expressao):
        if expressao[i] == ".":
            j, nome = i + 1, ""
            while j < len(expressao) and expressao[j] not in ".[":
                if expressao[j] == "\\" and j + 1 < len(expressao):
                    nome += expressao[j + 1]
                    j += 2
                else:
                    nome += expressao[j]
                    j += 1
            if nome:
                valores = [v[nome] for v in valores if isinstance(v, dict) and nome in v]
            i = j
        elif expressao[i] == "[":
            j = expressao.index("]", i)
            dentro = expressao[i + 1:j]
            listas = [v for v in valores if isinstance(v, list)]
            if dentro == "*":
                valores = [x for v in listas for x in v]
            elif dentro.startswith("?("):
                m = re.match(r'\?\(@\.(\w+)=="([^"]*)"\)$', dentro)
                valores = [x for v in listas for x in v if isinstance(x, dict) and x.get(m.group(1)) == m.group(2)]
            else:
                valores = [v[int(dentro)] for v in listas if len(v) > int(dentro)]
            i = j + 1
        else:
            raise ValueError("jsonpath não suportado: " + expressao)
    return valores


def texto(valor):
    if isinstance(valor, bool):
        return "true" if valor else "false"
    if isinstance(valor, (dict, list)):
        # Como o kubectl: JSON compacto, com as chaves em ordem.
        return json.dumps(valor, separators=(",", ":"), sort_keys=True)
    return str(valor)


def jsonpath(modelo, raiz):
    partes = re.split(r"(\{[^{}]*\})", modelo)

    def render(inicio, contexto):
        saida, i = "", inicio
        while i < len(partes):
            p = partes[i]
            if not (p.startswith("{") and p.endswith("}")):
                saida += p
            else:
                dentro = p[1:-1].strip()
                if dentro == "end":
                    return saida, i
                if dentro.startswith("range "):
                    fim = i
                    for item in caminho(dentro[6:].strip(), contexto):
                        trecho, fim = render(i + 1, item)
                        saida += trecho
                    if fim == i:  # lista vazia: pula o corpo
                        _, fim = render(i + 1, {})
                    i = fim
                elif dentro.startswith('"'):
                    saida += json.loads(dentro)
                else:
                    saida += " ".join(texto(v) for v in caminho(dentro, contexto))
            i += 1
        return saida, i

    return render(0, raiz)[0]


# --- comandos -------------------------------------------------------------------

def casa(labels, seletor):
    return bool(seletor) and all(labels.get(k) == v for k, v in seletor.items())


def separar(argumentos):
    opcoes = {"ns": None, "todos": False, "rotulos": None, "saida": None, "p": None}
    posicionais, i = [], 0
    while i < len(argumentos):
        a = argumentos[i]
        if a == "--":
            posicionais.append(("--", argumentos[i + 1:]))
            break
        if a == "-n":
            opcoes["ns"] = argumentos[i + 1]
            i += 1
        elif a == "-A":
            opcoes["todos"] = True
        elif a == "-l":
            opcoes["rotulos"] = dict(par.split("=", 1) for par in argumentos[i + 1].split(","))
            i += 1
        elif a == "-o":
            opcoes["saida"] = argumentos[i + 1]
            i += 1
        elif a == "-p":
            opcoes["p"] = argumentos[i + 1]
            i += 1
        elif a in ("-f", "-c"):
            i += 1
        elif a.startswith("-"):
            pass
        else:
            posicionais.append(a)
        i += 1
    return opcoes, posicionais


def falhar(mensagem):
    sys.stderr.write(mensagem + "\n")
    sys.exit(1)


def listar(estado, tipo, opcoes):
    ns = None if opcoes["todos"] else opcoes["ns"]
    if tipo in ("service", "deployment"):
        itens = list(estado["servicos" if tipo == "service" else "deployments"].values())
    elif tipo.startswith("routes"):
        if not estado["config"].get("tem_rotas", True):
            falhar('error: the server doesn\'t have a resource type "routes"')
        itens = estado["rotas"]
    elif tipo == "networkpolicy":
        itens = estado["politicas"]
    elif tipo.startswith("endpointslices"):
        servico = estado["servicos"].get("%s/%s" % (ns, opcoes["rotulos"]["kubernetes.io/service-name"]))
        seletor = (servico or {}).get("spec", {}).get("selector")
        pods = [p for p in estado["pods"] if p["ns"] == ns and casa(p["labels"], seletor)]
        return [{"endpoints": [{"targetRef": {"name": p["nome"]}} for p in pods]}]
    else:
        falhar("oc de mentira: tipo não suportado: " + tipo)
    itens = [o for o in itens if ns is None or o["metadata"].get("namespace") == ns]
    if opcoes["rotulos"] and not tipo.startswith("endpointslices"):
        itens = [o for o in itens if casa(o["metadata"].get("labels", {}), opcoes["rotulos"])]
    return itens


def executar(estado, argumentos):
    opcoes, pos = separar(argumentos)
    comando, ns = pos[0], opcoes["ns"]
    altera = comando in ("apply", "patch", "annotate", "delete") or (comando == "rollout" and pos[1] == "restart")
    if altera:
        estado["registro"].append(" ".join(str(a) for a in argumentos))

    if comando == "get":
        tipo = pos[1]
        if len(pos) > 2:
            colecao = estado["servicos" if tipo == "service" else "deployments"]
            objeto = colecao.get("%s/%s" % (ns, pos[2]))
            if objeto is None:
                falhar('Error from server (NotFound): %ss "%s" not found' % (tipo, pos[2]))
            raiz = objeto
        else:
            raiz = {"items": listar(estado, tipo, opcoes)}
        saida = opcoes["saida"] or ""
        if saida.startswith("jsonpath="):
            if estado["config"].get("oc_antigo") and saida.endswith("{.spec.selector}"):
                sys.stdout.write("ClusterIP|192.0.2.10||map[app:legado]")
            else:
                sys.stdout.write(jsonpath(saida[len("jsonpath="):], raiz))
        elif saida == "name":
            print("%s/%s" % (tipo, pos[2]))
        return

    if comando == "apply":
        for item in json.load(sys.stdin)["items"]:
            item["metadata"]["namespace"] = ns
            chave = "%s/%s" % (ns, item["metadata"]["name"])
            if item["kind"] == "Service":
                item["spec"].setdefault("clusterIP", "192.0.2.20")
                estado["servicos"][chave] = item
            elif item["kind"] == "Deployment":
                prontos = estado["config"].get("pods_prontos", True)
                item["status"] = {"readyReplicas": item["spec"]["replicas"] if prontos else 0}
                estado["deployments"][chave] = item
                nome = item["metadata"]["name"]
                estado["pods"] = [p for p in estado["pods"] if not (p["ns"] == ns and p["nome"].startswith(nome + "-"))]
                if prontos:
                    for n in range(item["spec"]["replicas"]):
                        estado["pods"].append({"ns": ns, "nome": "%s-abc%d" % (nome, n), "labels": item["spec"]["template"]["metadata"]["labels"]})
        return

    if comando == "rollout":
        if pos[1] == "status" and not estado["config"].get("pods_prontos", True):
            falhar("error: timed out waiting for the condition")
        return

    if comando == "exec":
        url = pos[-1][1][-1]
        qual = "codigo_proxy" if "127.0.0.1" in url else "codigo_servico"
        sys.stdout.write(estado["config"].get(qual, "200"))
        return

    servico = estado["servicos"].get("%s/%s" % (ns, pos[2])) if comando in ("patch", "annotate") else None
    if comando == "patch":
        if estado["config"].get("patch_falha"):
            falhar("Error from server (Forbidden)")
        for operacao in json.loads(opcoes["p"]):
            assert operacao["op"] == "replace" and operacao["path"] == "/spec/selector", operacao
            servico["spec"]["selector"] = operacao["value"]
        return

    if comando == "annotate":
        anotacoes = servico["metadata"].setdefault("annotations", {})
        for a in pos[3:]:
            if a.endswith("-"):
                anotacoes.pop(a[:-1], None)
            else:
                chave, valor = a.split("=", 1)
                anotacoes[chave] = valor
        return

    if comando == "delete":
        for alvo in pos[1:]:
            tipo, nome = alvo.split("/", 1)
            estado["servicos" if tipo == "service" else "deployments"].pop("%s/%s" % (ns, nome), None)
            if tipo == "deployment":
                estado["pods"] = [p for p in estado["pods"] if not (p["ns"] == ns and p["nome"].startswith(nome + "-"))]
        return

    falhar("oc de mentira: comando não suportado: " + comando)


def principal():
    with open(ESTADO + ".trava", "w") as trava:
        fcntl.flock(trava, fcntl.LOCK_EX)
        with open(ESTADO) as arquivo:
            estado = json.load(arquivo)
        try:
            executar(estado, sys.argv[1:])
        finally:
            with open(ESTADO, "w") as arquivo:
                json.dump(estado, arquivo)


if __name__ == "__main__":
    principal()
