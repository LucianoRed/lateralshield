"""Testes de integração da prioridade do plano de ação do Mission Control.

    python3 -m unittest discover -s mission-control/testes -v
"""
import base64
import io
import os
import sqlite3
import unittest
import urllib.request
import zipfile

from test_metricas import PHP, SENHA, Servidor


@unittest.skipUnless(PHP, "php com pdo_sqlite não está disponível")
class Plano(unittest.TestCase):
    def setUp(self):
        self.s = Servidor()
        self.addCleanup(self.s.parar)

    def gravar(self, ident, **campos):
        return self.s.pedir("PUT", "/api/item/" + ident, campos)

    def itens(self):
        return self.s.pedir("GET", "/api/estado")[1]["itens"]

    def baixar(self, caminho):
        pedido = urllib.request.Request(self.s.base + caminho)
        pedido.add_header("Authorization", "Basic " + base64.b64encode(f"admin:{SENHA}".encode()).decode())
        with urllib.request.urlopen(pedido, timeout=30) as r:
            return r.read()

    def test_vale_para_qualquer_tipo_de_item(self):
        casos = {"LS-RHEL-001": "exposto", "PROC-01": "nao", "CVE-2099-0001": "exposto"}
        for ident, status in casos.items():
            with self.subTest(ident):
                codigo, r = self.gravar(ident, status=status, prioridade_plano="media")
                self.assertEqual((codigo, r["item"]["prioridade_plano"]), (200, "media"))
        self.assertEqual(self.gravar("ACAO-TESTE1", titulo="Ação", prioridade_plano="alta")[0], 200)
        self.assertEqual(self.itens()["ACAO-TESTE1"]["prioridade_plano"], "alta")

    def test_opcional_e_de_lista_fechada(self):
        self.assertEqual(self.gravar("LS-RHEL-001", status="exposto")[1]["item"]["prioridade_plano"], "")
        for valor in ("urgente", "ALTA", 1, ["alta"], True):
            with self.subTest(valor=valor):
                self.assertEqual(self.gravar("LS-RHEL-001", status="exposto", prioridade_plano=valor)[0], 400)
        self.assertEqual(self.itens()["LS-RHEL-001"]["prioridade_plano"], "")

    def test_volta_na_importacao_e_aceita_copia_antiga(self):
        self.gravar("LS-RHEL-001", status="exposto", prioridade_plano="baixa")
        copia = self.s.pedir("GET", "/api/exportar.json")[1]
        self.gravar("LS-RHEL-001", status="exposto", prioridade_plano="alta")
        self.assertEqual(self.s.pedir("POST", "/api/importar", copia)[0], 200)
        self.assertEqual(self.itens(), copia["itens"])
        del copia["itens"]["LS-RHEL-001"]["prioridade_plano"]
        self.assertEqual(self.s.pedir("POST", "/api/importar", copia)[0], 200)
        self.assertEqual(self.itens()["LS-RHEL-001"]["prioridade_plano"], "")

    def test_relatorios_saem_na_ordem_da_prioridade(self):
        self.gravar("CVE-2099-0001", status="exposto")
        self.gravar("LS-RHEL-001", status="exposto", prioridade_plano="baixa")
        self.gravar("PROC-01", status="nao", prioridade_plano="media")
        self.gravar("ACAO-TESTE1", titulo="Trocar o cabo", prioridade_plano="alta")
        planilha = zipfile.ZipFile(io.BytesIO(self.baixar("/api/relatorio.xlsx")))
        plano = planilha.read("xl/worksheets/sheet2.xml").decode("utf-8")
        posicoes = [plano.index(x) for x in ("Prioridade no plano", "Trocar o cabo", "Pergunta 1", "LS-RHEL-001", "CVE-2099-0001")]
        self.assertEqual(posicoes, sorted(posicoes))
        self.assertTrue(self.baixar("/api/relatorio.pdf").startswith(b"%PDF"))

    def test_banco_de_uma_versao_anterior_ganha_a_coluna(self):
        self.gravar("LS-RHEL-001", status="exposto", nota="fica")
        with sqlite3.connect(os.path.join(self.s.pasta.name, "mc.sqlite")) as banco:
            banco.execute("ALTER TABLE mc_item DROP COLUMN prioridade_plano")
        item = self.itens()["LS-RHEL-001"]
        self.assertEqual((item["nota"], item["prioridade_plano"]), ("fica", ""))


if __name__ == "__main__":
    unittest.main()
