"""Testes de integração da atualização da lista de CVEs do Mission Control.

Sobe o Mission Control de verdade (php -S, com SQLite em arquivo temporário),
instala listas pela API e pela consulta à Red Hat (simulada em um servidor local) e
confere a validação, a ordem das datas e o que não pode mudar: os registros e a
lista que veio com a instalação.

    python3 -m unittest discover -s mission-control/testes -v
"""
import base64
import copy
import datetime
import io
import json
import re
import sys
import threading
import unittest
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import zipfile
from unittest import mock

from test_metricas import PHP, RAIZ, SENHA, WEB, Servidor

sys.path.insert(0, str(RAIZ / "scripts"))
import cves_criticas  # noqa: E402
import mission_control  # noqa: E402

PUBLICADA = {"formato": "lateralshield-cves", "versao": 1,
             **{k: v for k, v in mission_control.ler_mitigacao().items() if k in ("gerada", "janela_dias", "nota_minima", "cves")}}
HOJE = datetime.datetime.now(datetime.timezone.utc).date()


def lista(dias=0, **campos):
    """Uma lista válida, com uma CVE fictícia, gerada há tantos dias."""
    data = (HOJE - datetime.timedelta(days=dias)).isoformat()
    base = {
        "formato": "lateralshield-cves", "versao": 1, "gerada": data, "janela_dias": 60, "nota_minima": 9.5,
        "cves": [{
            "id": "CVE-2099-0001", "nota": 9.8, "publicada": HOJE.isoformat(), "descricao": "componente: descrição de teste",
            "tecnologias": ["rhel"],
            "grupos": [{"tecnologia": "rhel", "situacao": "Correção publicada", "produtos": ["RHEL 9"], "advisories": ["RHSA-2099:0001"]}],
        }],
    }
    base.update(campos)
    return base


class Formato(unittest.TestCase):
    """O que o PHP e o workflow repetem do gerador precisa continuar igual."""

    def test_situacoes_iguais_as_do_gerador(self):
        php = (WEB / "cves.php").read_text(encoding="utf-8")
        bloco = re.search(r"const CVE_SITUACOES = \[(.*?)\];", php, re.S).group(1)
        self.assertEqual(re.findall(r"'([^']+)'", bloco), cves_criticas.SITUACOES)

    def test_workflow_grava_todos_os_arquivos_gerados(self):
        texto = (RAIZ / ".github" / "workflows" / "cves-criticas.yml").read_text(encoding="utf-8")
        gravados = re.search(r"git add (.+)", texto).group(1).split()
        for caminho in (mission_control.DADOS, mission_control.DADOS_CRISE, mission_control.MANIFESTO):
            self.assertIn(str(caminho.relative_to(RAIZ)), gravados)


@unittest.skipUnless(PHP, "php com pdo_sqlite não está disponível")
class Atualizacao(unittest.TestCase):
    def setUp(self):
        self.s = Servidor()
        self.addCleanup(self.s.parar)

    def em_uso(self):
        return self.s.pedir("GET", "/api/estado")[1]["cves"]

    def test_lista_publicada_e_aceita_sem_mudanca(self):
        self.assertIsNone(self.em_uso())
        codigo, r = self.s.pedir("PUT", "/api/cves", PUBLICADA)
        self.assertEqual(codigo, 200, r)
        self.assertEqual(r["lista"]["cves"], PUBLICADA["cves"])
        self.assertEqual(r["atualizado_por"], "admin")
        self.assertEqual(self.em_uso(), r)

    def test_lista_mais_antiga_e_recusada(self):
        self.assertEqual(self.s.pedir("PUT", "/api/cves", lista())[0], 200)
        codigo, r = self.s.pedir("PUT", "/api/cves", lista(dias=1))
        self.assertEqual((codigo, r["erro"]), (409, "lista_antiga"))
        antes_da_embutida = (datetime.date.fromisoformat(PUBLICADA["gerada"]) - datetime.timedelta(days=1)).isoformat()
        self.assertEqual(self.s.pedir("PUT", "/api/cves", lista(gerada=antes_da_embutida))[0], 409)
        self.assertEqual(self.em_uso()["lista"]["gerada"], HOJE.isoformat())

    def test_registros_continuam_e_a_importacao_nao_apaga_a_lista(self):
        antiga = PUBLICADA["cves"][0]["id"]
        self.s.pedir("PUT", "/api/item/" + antiga, {"status": "exposto", "responsavel": "Equipe"})
        self.s.pedir("PUT", "/api/cves", lista())
        self.assertEqual(self.s.pedir("GET", "/api/estado")[1]["itens"][antiga]["status"], "exposto")
        copia = self.s.pedir("GET", "/api/exportar.json")[1]
        self.assertNotIn("cves", copia)
        self.assertEqual(self.s.pedir("POST", "/api/importar", copia)[0], 200)
        self.assertEqual(self.em_uso()["lista"]["cves"][0]["id"], "CVE-2099-0001")

    def test_relatorio_usa_a_lista_instalada(self):
        self.s.pedir("PUT", "/api/cves", lista())
        pedido = urllib.request.Request(self.s.base + "/api/relatorio.xlsx")
        pedido.add_header("Authorization", "Basic " + base64.b64encode(f"admin:{SENHA}".encode()).decode())
        with urllib.request.urlopen(pedido, timeout=30) as r:
            planilha = zipfile.ZipFile(io.BytesIO(r.read()))
        texto = "".join(planilha.read(n).decode("utf-8") for n in planilha.namelist() if n.endswith(".xml"))
        self.assertIn("CVE-2099-0001", texto)
        self.assertNotIn(PUBLICADA["cves"][0]["id"], texto)

    def test_recusas_nao_alteram_nada(self):
        def com(caminho, valor):
            x = copy.deepcopy(lista())
            alvo = x["cves"][0]
            for passo in caminho[:-1]:
                alvo = alvo[passo]
            alvo[caminho[-1]] = valor
            return x

        cve = lista()["cves"][0]
        casos = {
            "outro formato": lista(formato="lateralshield-mission-control"),
            "versão futura": lista(versao=2),
            "data no futuro": lista(dias=-3),
            "data inexistente": lista(gerada="2026-02-30"),
            "cves ausente": lista(cves=None),
            "cve repetida": lista(cves=[cve, cve]),
            "identificador": com(["id"], "CVE-2099-1<script>"),
            "identificador com quebra": com(["id"], "CVE-2099-0001\n"),
            "nota": com(["nota"], 11),
            "descrição": com(["descricao"], ["x"]),
            "tecnologia": com(["tecnologias"], ["geral"]),
            "sem grupos": com(["grupos"], []),
            "situação": com(["grupos", 0, "situacao"], "Resolvido"),
            "produto": com(["grupos", 0, "produtos"], [1]),
            "advisory": com(["grupos", 0, "advisories"], ['"><img src=x>']),
        }
        for nome, corpo in casos.items():
            with self.subTest(nome):
                self.assertEqual(self.s.pedir("PUT", "/api/cves", corpo)[0], 400)
        self.assertEqual(self.s.pedir("PUT", "/api/cves", bruto=b"{")[0], 400)
        self.assertEqual(self.s.pedir("PUT", "/api/cves", bruto=b" " * 1_000_001)[0], 413)
        self.assertIsNone(self.em_uso())

    def test_exige_senha_e_cabecalho(self):
        self.assertEqual(self.s.pedir("PUT", "/api/cves", lista(), anonimo=True)[0], 401)
        self.assertEqual(self.s.pedir("PUT", "/api/cves", lista(), forjada=True)[0], 403)
        self.assertIsNone(self.em_uso())


def candidata(numero, nota="9.8", dias=1, descricao="kernel: falha <b>de</b> `teste`"):
    return {"CVE": f"CVE-2099-{numero:04d}", "cvss3_score": nota, "bugzilla_description": descricao,
            "public_date": (HOJE - datetime.timedelta(days=dias)).isoformat() + "T00:00:00Z"}


def corrigido(produto, advisory):
    return {"product_name": produto, "advisory": advisory}


def pendente(produto, situacao):
    return {"product_name": produto, "fix_state": situacao}


class RedHatSimulada:
    """Um servidor local com o formato da API Red Hat Security Data."""

    CANDIDATAS = [
        candidata(1), candidata(2, "10.0", 2, "x" * 300), candidata(3, "9.4"), candidata(4, dias=90), candidata(5, None),
        candidata(6, descricao=None), candidata(7, descricao="openssl: só em produto de fora"),
    ]
    DETALHES = {
        "CVE-2099-0001": {
            "affected_release": [
                corrigido("Red Hat Enterprise Linux 9", "RHSA-2099:0002"), corrigido("Red Hat Enterprise Linux 9", "RHSA-2099:0001"),
                corrigido("Red Hat Enterprise Linux 10", "RHSA-2099:0001"), corrigido("Red Hat OpenShift Container Platform 4.18", "RHSA-2099:0003"),
                corrigido("Red Hat Enterprise Linux 8", "javascript:alert(1)"),
            ],
            "package_state": [
                pendente("Red Hat Enterprise Linux 9", "Affected"), pendente("Red Hat Enterprise Linux 7", "Will not fix"),
                pendente("Red Hat Enterprise Linux 8", "Not affected"), pendente("Red Hat Enterprise Linux AI", "Affected"),
            ],
        },
        "CVE-2099-0002": {"package_state": [
            pendente("Red Hat JBoss Core Services", "Under investigation"), pendente("Red Hat JBoss Enterprise Application Platform 8", "Fix deferred"),
            pendente("Red Hat Ansible Automation Platform 2", "Affected"),
        ]},
        "CVE-2099-0006": {"affected_release": [corrigido("JBoss Core Services on RHEL 8", "RHSA-2099:0004")], "package_state": None},
        "CVE-2099-0007": {"package_state": [pendente("Red Hat Ceph Storage 7", "Affected")]},
    }

    def __init__(self):
        self.candidatas, self.falhas, self.pedidos = list(self.CANDIDATAS), {}, []
        api = self

        class Tratador(BaseHTTPRequestHandler):
            def do_GET(self):
                url = urllib.parse.urlparse(self.path)
                nome = url.path.rsplit("/", 1)[1].removesuffix(".json")
                api.pedidos.append((nome, urllib.parse.parse_qs(url.query), dict(self.headers)))
                codigo = 200
                if api.falhas.get(nome):
                    api.falhas[nome] -= 1
                    codigo = 503
                corpo = json.dumps(api.candidatas if nome == "cve" else api.DETALHES[nome])
                if nome == "CVE-2099-0002":
                    corpo = json.dumps(corpo)  # a API às vezes devolve o JSON dentro de uma string
                self.send_response(codigo)
                self.end_headers()
                self.wfile.write(corpo.encode())

            def log_message(self, *args):
                pass

        self.servidor = ThreadingHTTPServer(("127.0.0.1", 0), Tratador)
        self.url = f"http://127.0.0.1:{self.servidor.server_port}/securitydata"
        threading.Thread(target=self.servidor.serve_forever, daemon=True).start()

    def parar(self):
        self.servidor.shutdown()
        self.servidor.server_close()


@unittest.skipUnless(PHP, "php com pdo_sqlite não está disponível")
class Consulta(unittest.TestCase):
    def setUp(self):
        self.api = RedHatSimulada()
        self.addCleanup(self.api.parar)
        self.s = Servidor({"MC_CVES_API": self.api.url})
        self.addCleanup(self.s.parar)

    def consultar(self, **corpo):
        return self.s.pedir("POST", "/api/cves/consultar", corpo or {"automatica": False})

    def em_uso(self):
        return self.s.pedir("GET", "/api/estado")[1]["cves"]

    def test_mesmo_resultado_do_script(self):
        """O painel e scripts/cves_criticas.py precisam chegar à mesma lista a partir das mesmas respostas."""
        codigo, r = self.consultar()
        self.assertEqual(codigo, 200, r)
        with mock.patch.object(cves_criticas, "API", self.api.url), mock.patch.object(cves_criticas.time, "sleep"):
            texto = cves_criticas.gerar(cves_criticas.consultar(HOJE))
        with mock.patch.object(cves_criticas, "ler", return_value=cves_criticas.ler(texto)):
            esperada = mission_control.ler_mitigacao()
        self.assertEqual([c["id"] for c in esperada["cves"]], ["CVE-2099-0006", "CVE-2099-0001", "CVE-2099-0002"])
        self.assertEqual(r["lista"]["cves"], esperada["cves"])
        self.assertEqual(r["lista"]["gerada"], HOJE.isoformat())
        self.assertEqual(r["atualizado_por"], "admin")
        self.assertEqual(self.em_uso(), r)

    def test_consulta_automatica_nao_leva_nada_do_ambiente(self):
        self.assertEqual(self.consultar(automatica=True)[1]["atualizado_por"], "consulta automática")
        for _, parametros, cabecalhos in self.api.pedidos:
            self.assertLessEqual(set(parametros), {"after", "cvss3_score", "per_page", "page"})
            self.assertLessEqual({c.lower() for c in cabecalhos}, {"host", "accept", "accept-encoding", "user-agent"})

    def test_falha_passageira_e_repetida(self):
        self.api.falhas = {"cve": 1, "CVE-2099-0001": 1}
        self.assertEqual(self.consultar()[0], 200)

    def test_falha_mantem_a_lista(self):
        self.assertEqual(self.consultar()[0], 200)
        antes = self.em_uso()
        self.api.falhas = {"CVE-2099-0001": 9}
        codigo, r = self.consultar()
        self.assertEqual((codigo, r["erro"]), (502, "consulta_falhou"))
        self.assertIn("HTTP 503", r["mensagem"])
        self.api.falhas, self.api.candidatas = {}, []
        self.assertEqual(self.consultar()[0], 502)
        self.assertEqual(self.em_uso(), antes)

    def test_registros_continuam(self):
        antiga = PUBLICADA["cves"][0]["id"]
        self.s.pedir("PUT", "/api/item/" + antiga, {"status": "exposto", "responsavel": "Equipe"})
        self.consultar()
        self.assertEqual(self.s.pedir("GET", "/api/estado")[1]["itens"][antiga]["status"], "exposto")

    def test_exige_senha_e_cabecalho(self):
        self.assertEqual(self.s.pedir("POST", "/api/cves/consultar", {}, anonimo=True)[0], 401)
        self.assertEqual(self.s.pedir("POST", "/api/cves/consultar", {}, forjada=True)[0], 403)
        self.assertEqual(self.api.pedidos, [])


@unittest.skipUnless(PHP, "php com pdo_sqlite não está disponível")
class ConsultaIndisponivel(unittest.TestCase):
    def test_desligada_e_sem_rede(self):
        for valor, ligada, esperado in (("off", False, 409), ("file:///etc/passwd", False, 409), ("http://127.0.0.1:1", True, 502)):
            with self.subTest(valor):
                s = Servidor({"MC_CVES_API": valor})
                self.addCleanup(s.parar)
                self.assertEqual(s.pedir("GET", "/api/estado")[1]["cves_consulta"], ligada)
                self.assertEqual(s.pedir("POST", "/api/cves/consultar", {"automatica": True})[0], esperado)


if __name__ == "__main__":
    unittest.main()
