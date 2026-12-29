"""Testes de integração da atualização da lista de CVEs do Mission Control.

Sobe o Mission Control de verdade (php -S, com SQLite em arquivo temporário),
instala listas pela API e confere a validação, a ordem das datas e o que não
pode mudar: os registros e a lista que veio com a instalação.

    python3 -m unittest discover -s mission-control/testes -v
"""
import base64
import copy
import datetime
import io
import json
import re
import sys
import unittest
import urllib.request
import zipfile

from test_metricas import PHP, RAIZ, SENHA, WEB, Servidor

sys.path.insert(0, str(RAIZ / "scripts"))
import cves_criticas  # noqa: E402
import mission_control  # noqa: E402

PUBLICADA = json.loads((RAIZ / "mission-control" / "cves-criticas.json").read_text(encoding="utf-8"))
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
        for caminho in (mission_control.DADOS, mission_control.DADOS_CRISE, mission_control.LISTA_CVES, mission_control.MANIFESTO):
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


if __name__ == "__main__":
    unittest.main()
