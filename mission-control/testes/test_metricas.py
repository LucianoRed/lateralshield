"""Testes de integração das métricas de sucesso do Mission Control.

Sobe o Mission Control de verdade (php -S, com SQLite em arquivo temporário),
cria métricas, envia valores com o token de cada uma e confere a ingestão, as
séries e a administração.

    python3 -m unittest discover -s mission-control/testes -v
"""
import base64
import datetime
import json
import os
import shutil
import socket
import subprocess
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent.parent
WEB = RAIZ / "mission-control" / "web"
SENHA = "senha-de-teste-123"


def php_com_sqlite():
    """Os testes precisam do PHP com SQLite. No CI (LS_MC_EXIGIR_PHP) a falta é um erro, e não um teste pulado."""
    tem = False
    if shutil.which("php"):
        modulos = subprocess.run(["php", "-m"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, universal_newlines=True).stdout
        tem = "pdo_sqlite" in modulos.lower()
    if not tem and os.environ.get("LS_MC_EXIGIR_PHP"):
        raise RuntimeError("os testes das métricas exigem o php com a extensão pdo_sqlite")
    return tem


PHP = php_com_sqlite()


def carimbo(minutos_atras=0, formato="%Y-%m-%dT%H:%M:%SZ"):
    quando = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=minutos_atras)
    return quando.strftime(formato)


class Servidor:
    """Um Mission Control em php -S, com banco próprio."""

    def __init__(self, extra=None):
        self.pasta = tempfile.TemporaryDirectory()
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.porta = s.getsockname()[1]
        env = dict(os.environ, MC_SQLITE=os.path.join(self.pasta.name, "mc.sqlite"), PHP_CLI_SERVER_WORKERS="4")
        env.pop("MC_DB_HOST", None)
        env.update(extra or {})
        self.processo = subprocess.Popen(["php", "-S", f"127.0.0.1:{self.porta}", "index.php"], cwd=WEB, env=env,
                                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.base = f"http://127.0.0.1:{self.porta}"
        for _ in range(100):
            try:
                urllib.request.urlopen(self.base + "/healthz", timeout=2)
                break
            except (urllib.error.URLError, ConnectionError):
                time.sleep(0.1)
        else:
            raise RuntimeError("o servidor PHP não respondeu")
        self.pedir("POST", "/api/senha", {"atual": "redhat", "nova": SENHA}, senha="redhat")

    def pedir(self, metodo, caminho, corpo=None, senha=SENHA, token=None, bruto=None, anonimo=False, forjada=False):
        """Devolve (código HTTP, JSON da resposta). Resposta que não é JSON volta em {"bruto": texto}."""
        dados = bruto if bruto is not None else (json.dumps(corpo).encode() if corpo is not None else None)
        pedido = urllib.request.Request(self.base + caminho, data=dados, method=metodo)
        pedido.add_header("Content-Type", "application/json")
        if token is not None:
            pedido.add_header("Authorization", "Bearer " + token)
        elif not anonimo:
            pedido.add_header("Authorization", "Basic " + base64.b64encode(f"admin:{senha}".encode()).decode())
            if not forjada:
                pedido.add_header("X-Requested-With", "LateralShield")
        try:
            with urllib.request.urlopen(pedido, timeout=30) as r:
                codigo, texto = r.status, r.read()
        except urllib.error.HTTPError as e:
            codigo, texto = e.code, e.read()
        try:
            return codigo, json.loads(texto or b"null")
        except ValueError:
            return codigo, {"bruto": texto.decode(errors="replace")}

    def metrica(self, nome, **campos):
        codigo, r = self.pedir("POST", "/api/metricas", dict(campos, nome=nome))
        assert codigo == 201, r
        return r["id"], r["token"]

    def enviar(self, ident, token, valor, **extra):
        return self.pedir("POST", "/api/metricas/coleta", dict(extra, id_metrica=ident, valor=valor), token=token)

    def parar(self):
        self.processo.terminate()
        self.processo.wait(timeout=10)
        self.pasta.cleanup()


@unittest.skipUnless(PHP, "php com pdo_sqlite não está disponível")
class Metricas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = Servidor()

    @classmethod
    def tearDownClass(cls):
        cls.s.parar()

    def test_criar_exige_so_o_nome(self):
        codigo, r = self.s.pedir("POST", "/api/metricas", {"nome": "Pods com nome xyz no cluster"})
        self.assertEqual(codigo, 201, r)
        self.assertEqual(r["id"], "pods-com-nome-xyz-no-cluster")
        self.assertRegex(r["token"], r"^lsmet_[0-9a-f]{48}$")
        # O mesmo nome de novo: o identificador ganha um número, em vez de recusar.
        codigo, outro = self.s.pedir("POST", "/api/metricas", {"nome": "Pods com nome xyz no cluster"})
        self.assertEqual((codigo, outro["id"]), (201, "pods-com-nome-xyz-no-cluster-2"))
        self.assertNotEqual(r["token"], outro["token"])
        codigo, r = self.s.pedir("POST", "/api/metricas", {"nome": "Correções críticas: tempo até aplicar (média)"})
        self.assertEqual(r["id"], "correcoes-criticas-tempo-ate-aplicar-media")

    def test_criar_recusa_o_que_nao_serve(self):
        self.assertEqual(self.s.pedir("POST", "/api/metricas", {"nome": "   "})[0], 400)
        self.assertEqual(self.s.pedir("POST", "/api/metricas", {})[0], 400)
        for ident in ("Com Maiúscula", "-comeca-com-hifen", "tem espaço", "a/b", "coleta", "marcos", "x" * 65):
            self.assertEqual(self.s.pedir("POST", "/api/metricas", {"nome": "Teste", "id": ident})[0], 400, ident)
        self.assertEqual(self.s.pedir("POST", "/api/metricas", {"nome": "Teste", "melhor": "tanto faz"})[0], 400)
        self.s.metrica("Repetida", id="repetida")
        self.assertEqual(self.s.pedir("POST", "/api/metricas", {"nome": "Outra", "id": "repetida"})[0], 409)

    def test_o_token_nao_fica_no_banco_nem_volta_nas_consultas(self):
        ident, token = self.s.metrica("Segredo", id="segredo")
        codigo, lista = self.s.pedir("GET", "/api/metricas")
        self.assertEqual(codigo, 200)
        self.assertNotIn(token, json.dumps(lista))
        self.assertNotIn("token_hash", json.dumps(lista))
        self.assertNotIn(token, json.dumps(self.s.pedir("GET", "/api/metricas/segredo/serie")[1]))
        with open(os.path.join(self.s.pasta.name, "mc.sqlite"), "rb") as banco:
            self.assertNotIn(token.encode(), banco.read())

    def test_enviar_e_ler(self):
        ident, token = self.s.metrica("Pods xyz", id="pods-xyz", unidade="pods", melhor="menor")
        codigo, r = self.s.enviar(ident, token, 12)
        self.assertEqual(codigo, 200, r)
        self.assertEqual((r["ok"], r["id_metrica"], r["valor"]), (True, "pods-xyz", 12))
        self.assertRegex(r["data_hora"], r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
        codigo, d = self.s.pedir("GET", "/api/metricas/pods-xyz/serie?janela=24h")
        self.assertEqual(codigo, 200, d)
        self.assertEqual(d["metrica"]["unidade"], "pods")
        self.assertEqual(d["resumo"]["n"], 1)
        self.assertEqual(d["resumo"]["ultimo"]["valor"], 12)
        self.assertEqual(d["serie"]["resolucao"], "bruto")
        self.assertEqual(d["serie"]["pontos"][0][1:], [12, 12, 12, 1])
        self.assertEqual(d["recentes"][0]["valor"], 12)
        lista = self.s.pedir("GET", "/api/metricas?janela=24h")[1]
        meu = [m for m in lista["metricas"] if m["id"] == "pods-xyz"][0]
        self.assertEqual(meu["ultimo"]["valor"], 12)
        self.assertEqual(meu["resumo"]["n"], 1)

    def test_valores_decimais_e_negativos(self):
        ident, token = self.s.metrica("Decimais", id="decimais")
        self.assertEqual(self.s.enviar(ident, token, 3.5, data_hora=carimbo(3))[0], 200)
        self.assertEqual(self.s.enviar(ident, token, -2, data_hora=carimbo(2))[0], 200)
        self.assertEqual(self.s.enviar(ident, token, 0, data_hora=carimbo(1))[0], 200)
        d = self.s.pedir("GET", "/api/metricas/decimais/serie?janela=24h")[1]
        self.assertEqual([p[1] for p in d["serie"]["pontos"]], [3.5, -2, 0])
        self.assertEqual((d["resumo"]["minimo"], d["resumo"]["maximo"], d["resumo"]["media"]), (-2, 3.5, 0.5))

    def test_token_ausente_ou_errado(self):
        ident, token = self.s.metrica("Fechada", id="fechada")
        corpo = {"id_metrica": ident, "valor": 1}
        self.assertEqual(self.s.pedir("POST", "/api/metricas/coleta", corpo, anonimo=True)[0], 401)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/coleta", corpo, token="lsmet_" + "0" * 48)[0], 401)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/coleta", corpo, token="curto")[0], 401)
        # A senha do painel não serve para enviar valores.
        self.assertEqual(self.s.pedir("POST", "/api/metricas/coleta", corpo)[0], 401)

    def test_token_de_outra_metrica(self):
        a, token_a = self.s.metrica("Métrica A", id="metrica-a")
        b, token_b = self.s.metrica("Métrica B", id="metrica-b")
        codigo, r = self.s.enviar(b, token_a, 1)
        self.assertEqual((codigo, r["erro"]), (403, "metrica"))
        self.assertEqual(self.s.pedir("GET", "/api/metricas/metrica-b/serie")[1]["resumo"]["n"], 0)

    def test_o_token_nao_le_nem_administra(self):
        ident, token = self.s.metrica("Só envia", id="so-envia")
        for metodo, caminho in (("GET", "/api/metricas"), ("GET", "/api/metricas/so-envia/serie"), ("GET", "/api/metricas/so-envia/exportar.csv"),
                                ("DELETE", "/api/metricas/so-envia"), ("POST", "/api/metricas/so-envia/token"), ("GET", "/api/estado"), ("GET", "/api/exportar.json")):
            self.assertEqual(self.s.pedir(metodo, caminho, token=token)[0], 401, caminho)

    def test_validacao_rigorosa(self):
        ident, token = self.s.metrica("Validação", id="validacao")
        for valor in ("12", True, None, [1], {"x": 1}, 1e300):
            codigo, r = self.s.enviar(ident, token, valor)
            self.assertEqual((codigo, r.get("erro")), (422, "invalido"), valor)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/coleta", {"valor": 1}, token=token)[0], 422)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/coleta", {"id_metrica": ident}, token=token)[0], 422)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/coleta", [ident, 1], token=token)[0], 400)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/coleta", token=token, bruto=b"{isto nao e json")[0], 400)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/coleta", token=token, bruto=b" " * 5000)[0], 413)
        self.assertEqual(self.s.pedir("GET", "/api/metricas/coleta", token=token)[0], 405)
        for quando in ("ontem", "2026-01-31 12:00:00", "2026-02-31T12:00:00Z", "2026-01-31T25:00:00Z", 1798000000, carimbo(-60), "2001-01-01T00:00:00Z"):
            codigo, r = self.s.enviar(ident, token, 1, data_hora=quando)
            self.assertEqual((codigo, r.get("erro")), (422, "invalido"), quando)
        self.assertEqual(self.s.pedir("GET", "/api/metricas/validacao/serie")[1]["resumo"]["n"], 0)

    def test_data_hora_com_deslocamento_e_reenvio(self):
        ident, token = self.s.metrica("Horários", id="horarios")
        agora = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0) - datetime.timedelta(hours=2)
        local = agora.astimezone(datetime.timezone(datetime.timedelta(hours=-3)))
        com_deslocamento = local.strftime("%Y-%m-%dT%H:%M:%S") + "-03:00"
        codigo, r = self.s.enviar(ident, token, 7, data_hora=com_deslocamento)
        self.assertEqual((codigo, r["data_hora"]), (200, agora.strftime("%Y-%m-%dT%H:%M:%SZ")), r)
        # O mesmo instante de novo, agora em UTC: corrige o valor, e não conta duas vezes.
        self.assertEqual(self.s.enviar(ident, token, 9, data_hora=agora.strftime("%Y-%m-%dT%H:%M:%SZ"))[0], 200)
        d = self.s.pedir("GET", "/api/metricas/horarios/serie?janela=24h")[1]
        self.assertEqual(d["resumo"]["n"], 1)
        self.assertEqual(d["serie"]["pontos"], [[agora.strftime("%Y-%m-%d %H:%M:%S"), 9, 9, 9, 1]])

    def test_agrupamento_por_dia_e_periodo(self):
        ident, token = self.s.metrica("Por dia", id="por-dia")
        hoje = datetime.datetime.now(datetime.timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        esperado = []
        for dias, valores in ((3, (10, 20, 30)), (2, (8, 12)), (1, (4,))):
            dia = hoje - datetime.timedelta(days=dias)
            for n, valor in enumerate(valores):
                self.assertEqual(self.s.enviar(ident, token, valor, data_hora=(dia + datetime.timedelta(hours=1 + n)).strftime("%Y-%m-%dT%H:%M:%SZ"))[0], 200)
            esperado.append([dia.strftime("%Y-%m-%d 00:00:00"), sum(valores) / len(valores), min(valores), max(valores), len(valores)])
        d = self.s.pedir("GET", "/api/metricas/por-dia/serie?janela=7d&agrupar=dia")[1]
        self.assertEqual(d["serie"], {"resolucao": "dia", "pontos": esperado})
        self.assertEqual(d["resumo"]["n"], 6)
        self.assertEqual((d["resumo"]["primeiro"]["valor"], d["resumo"]["ultimo"]["valor"]), (10, 4))
        # Período escolhido à mão: só o dia do meio.
        de = (hoje - datetime.timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S").replace(" ", "%20")
        ate = (hoje - datetime.timedelta(days=1, seconds=1)).strftime("%Y-%m-%d %H:%M:%S").replace(" ", "%20")
        d = self.s.pedir("GET", f"/api/metricas/por-dia/serie?de={de}&ate={ate}")[1]
        self.assertEqual((d["periodo"]["janela"], d["resumo"]["n"], d["resumo"]["media"]), ("periodo", 2, 10))
        # O período anterior, de mesma duração, é o dia de antes.
        self.assertEqual(d["anterior"], {"n": 3, "media": 20})
        self.assertEqual(self.s.pedir("GET", f"/api/metricas/por-dia/serie?de={ate}&ate={de}")[0], 400)
        # Em "tudo" não há período anterior.
        d = self.s.pedir("GET", "/api/metricas/por-dia/serie?janela=tudo")[1]
        self.assertEqual((d["resumo"]["n"], d["anterior"]), (6, None))

    def test_muitos_valores_sao_agrupados_sozinhos(self):
        # Um limite alto por minuto, para o teste conseguir enviar a série inteira.
        s = Servidor({"MC_METRICAS_POR_MINUTO": "100000"})
        try:
            ident, token = s.metrica("Volumosa", id="volumosa")
            inicio = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0) - datetime.timedelta(hours=30)
            for n in range(1700):
                self.assertEqual(s.enviar(ident, token, n % 10, data_hora=(inicio + datetime.timedelta(minutes=n)).strftime("%Y-%m-%dT%H:%M:%SZ"))[0], 200)
            d = s.pedir("GET", "/api/metricas/volumosa/serie?janela=7d")[1]
            self.assertEqual(d["resumo"]["n"], 1700)
            self.assertEqual(d["serie"]["resolucao"], "hora")
            self.assertLessEqual(len(d["serie"]["pontos"]), 31)
            self.assertEqual(sum(p[4] for p in d["serie"]["pontos"]), 1700)
            # A miniatura da lista usa ainda menos pontos.
            lista = s.pedir("GET", "/api/metricas?janela=7d")[1]
            self.assertLessEqual(len(lista["metricas"][0]["serie"]["pontos"]), 120)
        finally:
            s.parar()

    def test_parametros_estranhos_sao_ignorados(self):
        ident, token = self.s.metrica("Parâmetros", id="parametros")
        self.s.enviar(ident, token, 1)
        codigo, d = self.s.pedir("GET", "/api/metricas/parametros/serie?janela=%27%20OR%201=1&agrupar=semana%3B--")
        self.assertEqual((codigo, d["periodo"]["janela"], d["agrupar"]), (200, "30d", "auto"))
        self.assertEqual(self.s.pedir("GET", "/api/metricas/nao-existe/serie")[0], 404)
        self.assertEqual(self.s.pedir("GET", "/api/metricas/parametros/outra-coisa")[0], 404)

    def test_editar_trocar_o_token_e_excluir(self):
        ident, token = self.s.metrica("Ciclo", id="ciclo")
        self.assertEqual(self.s.enviar(ident, token, 5)[0], 200)
        codigo, r = self.s.pedir("PUT", "/api/metricas/ciclo", {"nome": "Ciclo de vida", "unidade": "h", "melhor": "menor", "descricao": "Horas até corrigir"})
        self.assertEqual((codigo, r["metrica"]["nome"], r["metrica"]["unidade"], r["metrica"]["melhor"]), (200, "Ciclo de vida", "h", "menor"))
        self.assertEqual(self.s.pedir("PUT", "/api/metricas/ciclo", {"nome": ""})[0], 400)
        # Editar só um campo mantém os demais.
        self.assertEqual(self.s.pedir("PUT", "/api/metricas/ciclo", {"unidade": "horas"})[1]["metrica"]["nome"], "Ciclo de vida")
        codigo, novo = self.s.pedir("POST", "/api/metricas/ciclo/token", {})
        self.assertEqual(codigo, 200)
        self.assertEqual(self.s.enviar(ident, token, 6)[0], 401)
        self.assertEqual(self.s.enviar(ident, novo["token"], 6, data_hora=carimbo(5))[0], 200)
        self.assertEqual(self.s.pedir("GET", "/api/metricas/ciclo/serie")[1]["resumo"]["n"], 2)
        self.assertEqual(self.s.pedir("DELETE", "/api/metricas/ciclo")[0], 200)
        self.assertEqual(self.s.pedir("GET", "/api/metricas/ciclo/serie")[0], 404)
        self.assertEqual(self.s.enviar(ident, novo["token"], 7)[0], 401)
        # Criada de novo com o mesmo identificador, começa vazia.
        self.s.metrica("Ciclo", id="ciclo")
        self.assertEqual(self.s.pedir("GET", "/api/metricas/ciclo/serie?janela=tudo")[1]["resumo"]["n"], 0)

    def test_remover_um_valor(self):
        ident, token = self.s.metrica("Engano", id="engano")
        self.s.enviar(ident, token, 1, data_hora=carimbo(10))
        self.s.enviar(ident, token, 999999, data_hora=carimbo(5))
        errado = self.s.pedir("GET", "/api/metricas/engano/serie")[1]["recentes"][0]
        self.assertEqual(errado["valor"], 999999)
        codigo, r = self.s.pedir("DELETE", "/api/metricas/engano/pontos?ts=" + errado["ts"].replace(" ", "%20"))
        self.assertEqual((codigo, r["removidos"]), (200, 1))
        self.assertEqual(self.s.pedir("GET", "/api/metricas/engano/serie")[1]["resumo"]["maximo"], 1)
        self.assertEqual(self.s.pedir("DELETE", "/api/metricas/engano/pontos?ts=ontem")[0], 400)

    def test_marcadores(self):
        ident, token = self.s.metrica("Com marcador", id="com-marcador")
        self.s.metrica("Sem marcador", id="sem-marcador")
        quando = carimbo(60, "%Y-%m-%d %H:%M:%S")
        codigo, proprio = self.s.pedir("POST", "/api/metricas/marcos", {"ts": quando, "controle": "LS-OCP-002", "metrica": ident})
        self.assertEqual(codigo, 201, proprio)
        codigo, geral = self.s.pedir("POST", "/api/metricas/marcos", {"ts": quando, "titulo": "Janela de mudança"})
        self.assertEqual(codigo, 201, geral)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/marcos", {"ts": quando})[0], 400)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/marcos", {"ts": "ontem", "titulo": "x"})[0], 400)
        self.assertEqual(self.s.pedir("POST", "/api/metricas/marcos", {"ts": quando, "titulo": "x", "metrica": "nao-existe"})[0], 404)
        titulos = lambda ident: sorted(m["titulo"] for m in self.s.pedir("GET", f"/api/metricas/{ident}/serie")[1]["marcos"])
        self.assertEqual(titulos("com-marcador"), ["Janela de mudança", "LS-OCP-002 aplicado"])
        self.assertEqual(titulos("sem-marcador"), ["Janela de mudança"])
        self.assertEqual(self.s.pedir("DELETE", f"/api/metricas/marcos/{geral['id']}")[0], 200)
        self.assertEqual(titulos("sem-marcador"), [])
        # Excluir a métrica leva junto o marcador que era só dela.
        self.s.pedir("DELETE", "/api/metricas/com-marcador")
        self.assertEqual([m for m in self.s.pedir("GET", "/api/metricas")[1]["marcos"] if m["metrica"] == "com-marcador"], [])

    def test_csv(self):
        ident, token = self.s.metrica("Planilha", id="planilha")
        base = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0) - datetime.timedelta(hours=3)
        for n, valor in enumerate((1, 2.5, 3)):
            self.s.enviar(ident, token, valor, data_hora=(base + datetime.timedelta(hours=n)).strftime("%Y-%m-%dT%H:%M:%SZ"))
        codigo, r = self.s.pedir("GET", "/api/metricas/planilha/exportar.csv")
        self.assertEqual(codigo, 200)
        linhas = r["bruto"].strip().split("\n")
        self.assertEqual(linhas[0], "id_metrica,data_hora,valor")
        self.assertEqual(linhas[1:], [f"planilha,{(base + datetime.timedelta(hours=n)).strftime('%Y-%m-%dT%H:%M:%SZ')},{v}" for n, v in enumerate(("1", "2.5", "3"))])

    def test_painel_exige_cabecalho_contra_requisicao_forjada(self):
        self.assertEqual(self.s.pedir("POST", "/api/metricas", {"nome": "Forjada"}, forjada=True)[0], 403)
        self.s.metrica("Alvo", id="alvo")
        self.assertEqual(self.s.pedir("DELETE", "/api/metricas/alvo", forjada=True)[0], 403)
        self.assertEqual(self.s.pedir("GET", "/api/metricas/alvo/serie")[0], 200)

    def test_metricas_ficam_fora_da_copia_de_seguranca(self):
        ident, token = self.s.metrica("Fora da cópia", id="fora-da-copia")
        self.s.enviar(ident, token, 42)
        codigo, copia = self.s.pedir("GET", "/api/exportar.json")
        self.assertEqual(codigo, 200)
        self.assertNotIn("fora-da-copia", json.dumps(copia))
        # Importar sobrescreve a avaliação, e não as métricas.
        self.assertEqual(self.s.pedir("POST", "/api/importar", copia)[0], 200)
        self.assertEqual(self.s.pedir("GET", "/api/metricas/fora-da-copia/serie")[1]["resumo"]["n"], 1)

    def test_a_pagina_carrega_a_secao(self):
        codigo, r = self.s.pedir("GET", "/metricas.js")
        self.assertEqual(codigo, 200)
        self.assertIn("LS_METRICAS", r["bruto"])
        self.assertIn('id="s-metricas"', self.s.pedir("GET", "/")[1]["bruto"])
        self.assertTrue(self.s.pedir("GET", "/api/estado")[1]["metricas"])

    def test_limite_de_valores_por_minuto(self):
        s = Servidor({"MC_METRICAS_POR_MINUTO": "3"})
        try:
            ident, token = s.metrica("Limitada", id="limitada")
            codigos = [s.enviar(ident, token, n, data_hora=carimbo(n + 1))[0] for n in range(5)]
            self.assertEqual(codigos, [200, 200, 200, 429, 429])
            # O limite é por métrica: outra continua recebendo.
            outra, token_outra = s.metrica("Outra", id="outra")
            self.assertEqual(s.enviar(outra, token_outra, 1)[0], 200)
        finally:
            s.parar()

    def test_componente_desligado(self):
        s = Servidor({"MC_METRICAS": "off"})
        try:
            self.assertFalse(s.pedir("GET", "/api/estado")[1]["metricas"])
            self.assertEqual(s.pedir("GET", "/api/metricas")[0], 404)
            self.assertEqual(s.pedir("POST", "/api/metricas", {"nome": "Desligada"})[0], 404)
            # Sem o componente, o endereço de envio não aceita token nenhum.
            self.assertEqual(s.pedir("POST", "/api/metricas/coleta", {"id_metrica": "x", "valor": 1}, token="lsmet_" + "0" * 48)[0], 401)
        finally:
            s.parar()

    def test_instalacao_sem_os_arquivos_do_componente(self):
        # O Mission Control precisa funcionar sem metricas.php e metricas.js.
        with tempfile.TemporaryDirectory() as pasta:
            copia = os.path.join(pasta, "web")
            shutil.copytree(WEB, copia, ignore=shutil.ignore_patterns("metricas.*"))
            original = Servidor.__init__.__globals__["WEB"]
            Servidor.__init__.__globals__["WEB"] = copia
            try:
                s = Servidor()
            finally:
                Servidor.__init__.__globals__["WEB"] = original
            try:
                estado = s.pedir("GET", "/api/estado")[1]
                self.assertFalse(estado["metricas"])
                self.assertEqual(s.pedir("GET", "/")[0], 200)
                self.assertEqual(s.pedir("GET", "/api/metricas")[0], 404)
            finally:
                s.parar()


if __name__ == "__main__":
    unittest.main()
