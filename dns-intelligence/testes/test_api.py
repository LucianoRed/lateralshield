"""Testes de integração da API do DNS Intelligence no Mission Control.

Sobe o Mission Control de verdade (php -S, com SQLite em arquivo temporário),
envia amostras produzidas pelo próprio sensor a partir das fixtures e confere
a ingestão, as heurísticas e as consultas do painel.

    python3 -m unittest discover -s dns-intelligence/testes -v
"""
import base64
import copy
import datetime
import http.server
import json
import os
import shutil
import socket
import ssl
import subprocess
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request

from apoio import RAIZ, WEB, analisar, dubles

SENHA = "senha-de-teste-123"


def php_com_sqlite():
    """Os testes precisam do PHP com SQLite. No CI (LS_DNS_EXIGIR_PHP) a falta é um erro, e não um teste pulado."""
    tem = False
    if shutil.which("php"):
        modulos = subprocess.run(["php", "-m"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, universal_newlines=True).stdout
        tem = "pdo_sqlite" in modulos.lower()
    if not tem and os.environ.get("LS_DNS_EXIGIR_PHP"):
        raise RuntimeError("os testes da API exigem o php com a extensão pdo_sqlite")
    return tem


PHP = php_com_sqlite()


def carimbo(minutos_atras=0):
    quando = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=minutos_atras)
    return quando.strftime("%Y-%m-%dT%H:%M:%SZ")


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

    def pedir(self, metodo, caminho, corpo=None, senha=SENHA, token=None, bruto=None, anonimo=False):
        """Devolve (código HTTP, JSON da resposta)."""
        dados = bruto if bruto is not None else (json.dumps(corpo).encode() if corpo is not None else None)
        pedido = urllib.request.Request(self.base + caminho, data=dados, method=metodo)
        pedido.add_header("Content-Type", "application/json")
        if token is not None:
            pedido.add_header("Authorization", "Bearer " + token)
        elif not anonimo:
            pedido.add_header("Authorization", "Basic " + base64.b64encode(f"admin:{senha}".encode()).decode())
            pedido.add_header("X-Requested-With", "LateralShield")
        try:
            with urllib.request.urlopen(pedido, timeout=30) as r:
                return r.status, json.loads(r.read() or b"null")
        except urllib.error.HTTPError as e:
            texto = e.read()
            try:
                return e.code, json.loads(texto)
            except ValueError:
                return e.code, {"bruto": texto.decode(errors="replace")}

    def ambiente(self, ident):
        codigo, r = self.pedir("POST", "/api/dns/ambientes", {"id": ident, "nome": "Ambiente " + ident})
        assert codigo == 201, r
        return r["token"]

    def parar(self):
        self.processo.terminate()
        self.processo.wait(timeout=10)
        self.pasta.cleanup()


def amostra(fixture, ident, minutos_atras=0, **extra):
    """Amostra produzida pelo sensor a partir de uma fixture, com identificação e horário próprios."""
    env = {"LS_DNS_AMOSTRA_ID": ident, "LS_DNS_AMOSTRA_TS": carimbo(minutos_atras)}
    env.update(extra)
    return analisar(fixture, env)


@unittest.skipUnless(PHP, "php com pdo_sqlite não encontrado")
class Api(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = Servidor({"MC_DNS_AMOSTRAS_POR_MINUTO": "1000"})
        cls.token = cls.s.ambiente("laboratorio")
        pods = os.path.join(cls.s.pasta.name, "pods.tsv")
        with open(pods, "w") as f:
            f.write("192.0.2.10\tloja\tvitrine-7d9f\n192.0.2.11\testoque\tinventario-5c2b\n")
        cls.pods = pods
        cls.normal = amostra("normal-tcpdump-4.99", "amostra-normal-0001", 3, LS_DNS_PODS=pods)
        cls.tunel = amostra("tunel-tcpdump-4.99", "amostra-tunel-0001", 2, LS_DNS_PODS=pods, LS_DNS_NO="no-2")
        for a in (cls.normal, cls.tunel):
            codigo, r = cls.s.pedir("POST", "/api/dns/metrics", a, token=cls.token)
            assert codigo == 200, r

    @classmethod
    def tearDownClass(cls):
        cls.s.parar()

    def enviar(self, corpo, token=None, **k):
        return self.s.pedir("POST", "/api/dns/metrics", corpo, token=token or self.token, **k)

    # ------------------------------------------------------------ ingestão
    def test_token_ausente_ou_errado(self):
        self.assertEqual(self.s.pedir("POST", "/api/dns/metrics", self.normal, anonimo=True)[0], 401)
        self.assertEqual(self.enviar(self.normal, token="lsdns_" + "0" * 48)[0], 401)
        # A senha do painel não serve para enviar amostras.
        self.assertEqual(self.s.pedir("POST", "/api/dns/metrics", self.normal)[0], 401)

    def test_token_do_sensor_nao_le_nem_administra(self):
        for metodo, caminho in (("GET", "/api/dns/painel"), ("GET", "/api/estado"), ("GET", "/api/exportar.json"),
                                ("POST", "/api/dns/ambientes"), ("PUT", "/api/dns/config"), ("GET", "/api/dns/explorar")):
            with self.subTest(caminho=caminho):
                self.assertEqual(self.s.pedir(metodo, caminho, {} if metodo != "GET" else None, token=self.token)[0], 401)
        self.assertEqual(self.s.pedir("GET", "/api/dns/metrics", token=self.token)[0], 405)

    def test_amostra_repetida_nao_conta_duas_vezes(self):
        antes = self.s.pedir("GET", "/api/dns/painel?janela=1h")[1]["resumo"]["consultas"]
        codigo, r = self.enviar(self.normal)
        self.assertEqual((codigo, r.get("duplicada")), (200, True))
        self.assertEqual(self.s.pedir("GET", "/api/dns/painel?janela=1h")[1]["resumo"]["consultas"], antes)

    def test_token_de_outro_ambiente(self):
        outro = self.s.ambiente("outro-ambiente")
        codigo, r = self.enviar(self.normal, token=outro)
        self.assertEqual((codigo, r["erro"]), (403, "ambiente"))

    def test_json_invalido_e_tamanho(self):
        self.assertEqual(self.enviar(None, bruto=b"{isto nao e json")[0], 400)
        self.assertEqual(self.enviar(None, bruto=b'"texto"')[0], 400)
        self.assertEqual(self.enviar(None, bruto=b"{" + b" " * 1100000 + b"}")[0], 413)

    def test_validacao_rigorosa(self):
        def com(mudanca):
            a = copy.deepcopy(self.normal)
            a["sample_id"] = "amostra-invalida-01"
            mudanca(a)
            return a

        def nome_ruim(a):
            a["domains"]["<script>alert(1)</script>.exemplo.com.br"] = a["domains"].pop("exemplo.net")

        def detalhe_ruim(a):
            a["domains"]["exemplo.net"]["details"][0]["source"] = "192.0.2.300"

        def nome_com_sql(a):
            a["domains"]["exemplo.net"]["hostnames"] = {"x'; DROP TABLE mc_item; --.exemplo.net": 1}

        casos = {
            "nome de domínio": nome_ruim,
            "origem que não é IP": detalhe_ruim,
            "nome com SQL": nome_com_sql,
            "total negativo": lambda a: a.update(total_queries=-1),
            "total em texto": lambda a: a.update(total_queries="16"),
            "soma maior que o total": lambda a: a.update(total_queries=1),
            "timestamp": lambda a: a.update(timestamp="ontem"),
            "timestamp no futuro": lambda a: a.update(timestamp="2099-01-01T00:00:00Z"),
            "timestamp antigo": lambda a: a.update(timestamp="2020-01-01T00:00:00Z"),
            "status": lambda a: a.update(capture_status="executar"),
            "versão futura": lambda a: a.update(schema_version=99),
            "sample_id": lambda a: a.update(sample_id="../../etc/passwd"),
            "nó": lambda a: a.update(node="no 1; reboot"),
            "pod": lambda a: a.update(workloads={"192.0.2.10": {"namespace": "loja", "pod": "Vitrine<b>"}}),
            "domains em lista": lambda a: a.update(domains=["exemplo.com.br"]),
            "limite desconhecido": lambda a: a.update(limits_hit=["tudo"]),
        }
        for nome, mudanca in casos.items():
            with self.subTest(caso=nome):
                codigo, r = self.enviar(com(mudanca))
                self.assertEqual(codigo, 422, r)
        # Nada do que foi recusado ficou gravado, e as tabelas do painel continuam inteiras.
        self.assertEqual(self.s.pedir("GET", "/api/estado")[0], 200)
        d = self.s.pedir("GET", "/api/dns/painel?janela=1h")[1]
        self.assertNotIn("amostra-invalida-01", json.dumps(d))

    def test_tipos_em_excesso_nao_derrubam_a_amostra(self):
        """Cem tipos de consulta em um domínio: a amostra é gravada, e não recusada (o que cegaria o nó)."""
        s = Servidor({"MC_DNS_AMOSTRAS_POR_MINUTO": "1000"})
        try:
            token = s.ambiente("laboratorio")
            a = amostra("normal-tcpdump-4.99", "tipos-0001-aaaa", 2)
            a["domains"]["exemplo.com.br"]["query_types"] = {f"Type{1000 + i}": 1 for i in range(100)}
            a["query_types"] = {f"Type{1000 + i}": 1 for i in range(100)}
            self.assertEqual(s.pedir("POST", "/api/dns/metrics", a, token=token)[0], 200)
            self.assertEqual(s.pedir("GET", "/api/dns/painel?janela=1h")[1]["resumo"]["consultas"], 16)
        finally:
            s.parar()

    def test_o_que_ficou_fora_da_contagem_aparece(self):
        """Nomes fora do formato e capturas interrompidas não somem: o painel os conta."""
        s = Servidor({"MC_DNS_AMOSTRAS_POR_MINUTO": "1000"})
        try:
            token = s.ambiente("laboratorio")
            a = amostra("normal-tcpdump-4.99", "fora-0001-aaaa", 2)
            a.update(queries_invalid=500, limits_hit=["packets"], capture_status="partial")
            self.assertEqual(s.pedir("POST", "/api/dns/metrics", a, token=token)[0], 200)
            for janela in ("1h", "24h"):
                r = s.pedir("GET", "/api/dns/painel?janela=" + janela)[1]["resumo"]
                self.assertEqual((r["invalidas"], r["limitadas"], r["excluidas"]), (500, 1, 34), janela)
        finally:
            s.parar()

    def test_migracao_de_uma_instalacao_anterior(self):
        """Um banco criado pela primeira versão ganha as colunas novas sem perder o que tinha."""
        import sqlite3
        if sqlite3.sqlite_version_info < (3, 35):
            self.skipTest("o teste desfaz a migração com DROP COLUMN, que exige SQLite 3.35")
        s = Servidor({"MC_DNS_AMOSTRAS_POR_MINUTO": "1000"})
        try:
            token = s.ambiente("laboratorio")
            self.assertEqual(s.pedir("POST", "/api/dns/metrics", amostra("normal-tcpdump-4.99", "antes-0001-aaaa", 3), token=token)[0], 200)
            # Volta o banco ao esquema da versão 1: sem as colunas da migração 2.
            banco = sqlite3.connect(os.path.join(s.pasta.name, "mc.sqlite"))
            for sql in ("ALTER TABLE mc_dns_amostra DROP COLUMN invalidas", "ALTER TABLE mc_dns_hora DROP COLUMN invalidas",
                        "ALTER TABLE mc_dns_hora DROP COLUMN limitadas", "UPDATE mc_dns_config SET valor = '1' WHERE chave = 'esquema'"):
                banco.execute(sql)
            banco.commit()
            banco.close()
            self.assertEqual(s.pedir("POST", "/api/dns/metrics", amostra("normal-tcpdump-4.99", "depois-0001-aaaa", 2), token=token)[0], 200)
            r = s.pedir("GET", "/api/dns/painel?janela=1h")[1]["resumo"]
            self.assertEqual((r["consultas"], r["amostras"], r["invalidas"]), (32, 2, 0))
        finally:
            s.parar()

    def test_formato_experimental(self):
        """O JSON do primeiro experimento, sem schema_version, continua aceito."""
        antigo = {
            "timestamp": carimbo(4), "node": "no-experimental", "sample_seconds": 10, "total_queries": 6, "unique_domains": 1,
            "domains": {"exemplo.info": {"queries": 6, "unique_fqdns": 3,
                                         "hostnames": {"teste-1796332630.exemplo.info": 2, "teste-1796332631.exemplo.info": 1, "www.exemplo.info": 3},
                                         "sources": {"192.0.2.126": 6}}},
        }
        self.assertEqual(self.enviar(antigo)[0], 200)
        self.assertEqual(self.enviar(antigo)[1].get("duplicada"), True)
        e = self.s.pedir("GET", "/api/dns/explorar?janela=1h&ambiente=laboratorio&node=no-experimental&ns=-&origem=192.0.2.126&dominio=exemplo.info")[1]
        self.assertEqual(e["nivel"], "hostname")
        self.assertEqual({i["chave"]: int(i["consultas"]) for i in e["itens"]}["www.exemplo.info"], 3)

    def test_falha_de_captura_nao_some(self):
        a = amostra("vazio-tcpdump-4.99", "amostra-falha-0001", 1, LS_DNS_NO="no-com-falha")
        a.update(capture_status="failed", capture_error="tcpdump: any: You don't have permission to capture on that device",
                 packets_captured=None, packets_dropped=None)
        self.assertEqual(self.enviar(a)[0], 200)
        d = self.s.pedir("GET", "/api/dns/painel?janela=1h&node=no-com-falha")[1]
        self.assertEqual(d["situacao_sensores"], {"total": 1, "ativos": 0, "inativos": 0, "falha": 1})
        self.assertEqual((d["resumo"]["falhas"], d["resumo"]["consultas"], d["resumo"]["segundos"]), (1, 0, 0))
        self.assertIn("permission", d["sensores"][0]["ultimo_erro"])

    # ------------------------------------------------------------ painel
    def test_painel(self):
        codigo, d = self.s.pedir("GET", "/api/dns/painel?janela=1h&cluster=cluster-1")
        self.assertEqual(codigo, 200)
        r = d["resumo"]
        self.assertGreaterEqual(r["consultas"], 16 + 149)
        # Consultas por segundo observado: o total dividido pelos segundos de captura, e não pelo intervalo.
        self.assertAlmostEqual(r["qps"], r["consultas"] / r["segundos"], places=2)
        self.assertLess(r["cobertura_tempo"], 0.05)
        self.assertEqual(sum(p["consultas"] for p in d["serie"]), r["consultas"])
        # Um ponto por minuto; o primeiro e o último são minutos incompletos.
        self.assertIn(len(d["serie"]), (60, 61))
        dominios = {x["dominio"]: x for x in d["dominios"]}
        self.assertEqual(dominios["exemplo.net"]["consultas"], 142)
        self.assertEqual(d["rankings"]["pods"][0]["chave"], "vitrine-7d9f")
        self.assertEqual(d["rankings"]["namespaces"][0]["chave"], "loja")
        self.assertIn("no-2", [n["chave"] for n in d["rankings"]["nodes"]])
        # As séries por domínio e por carga vêm dos detalhes, somados a cada dez minutos.
        det = d["detalhe"]
        self.assertEqual(det["resolucao"], "10min")
        self.assertEqual(sum(det["dominio"]["exemplo.net"]), 142)
        self.assertIn("loja/vitrine-7d9f", det["carga"])
        self.assertEqual(len(det["rotulos"]), len(det["segundos"]))
        self.assertEqual(d["opcoes"]["ambientes"], ["laboratorio"])

    def test_heuristicas_sao_explicadas(self):
        d = self.s.pedir("GET", "/api/dns/painel?janela=24h")[1]
        suspeitos = {x["dominio"]: x for x in d["suspeitos"]}
        self.assertIn("exemplo.net", suspeitos)
        sinais = suspeitos["exemplo.net"]["sinais"]
        self.assertTrue({"fqdns", "entropia", "txt"} <= set(sinais), sinais)
        self.assertIn("141", sinais["fqdns"])
        # O tráfego comum não é marcado.
        self.assertNotIn("exemplo.com.br", suspeitos)
        self.assertNotIn("exemplo.org", suspeitos)
        self.assertGreaterEqual(d["resumo"]["suspeitas"], 141)

    def test_nomes_consultados_em_a_e_aaaa_continuam_sinalizados(self):
        """Um resolvedor comum consulta cada nome duas vezes, em A e AAAA: metade das consultas tem nome repetido."""
        s = Servidor({"MC_DNS_AMOSTRAS_POR_MINUTO": "1000"})
        try:
            token = s.ambiente("laboratorio")
            a = amostra("tunel-tcpdump-4.99", "dobrada-0001-aaaa", 5)
            net = a["domains"]["exemplo.net"]
            net["queries"] *= 2
            net["query_types"] = {"A": net["queries"] // 2, "AAAA": net["queries"] // 2}
            for mapa in (net["hostnames"], net["sources"]):
                for chave in mapa:
                    mapa[chave] *= 2
            for par in net["details"]:
                par["queries"] *= 2
            a["total_queries"] += net["queries"] // 2
            self.assertEqual(s.pedir("POST", "/api/dns/metrics", a, token=token)[0], 200)
            suspeitos = {x["dominio"]: x["sinais"] for x in s.pedir("GET", "/api/dns/painel?janela=24h")[1]["suspeitos"]}
            self.assertIn("fqdns", suspeitos["exemplo.net"])
            self.assertIn("50%", suspeitos["exemplo.net"]["fqdns"])
        finally:
            s.parar()

    def test_lista_de_permitidos_e_limites_configuraveis(self):
        original = self.s.pedir("GET", "/api/dns/config")[1]["config"]
        try:
            codigo, r = self.s.pedir("PUT", "/api/dns/config", {"permitidos": ["Exemplo.NET.", "nome invalido!"], "fqdn_minimo": 1, "retencao_detalhe": 100000})
            self.assertEqual(codigo, 200)
            self.assertEqual(r["config"]["permitidos"], ["exemplo.net"])
            self.assertEqual((r["config"]["fqdn_minimo"], r["config"]["retencao_detalhe"]), (2, 90))
            d = self.s.pedir("GET", "/api/dns/painel?janela=24h")[1]
            self.assertNotIn("exemplo.net", [x["dominio"] for x in d["suspeitos"]])
            self.assertTrue({x["dominio"]: x for x in d["dominios"]}["exemplo.net"]["permitido"])
        finally:
            self.s.pedir("PUT", "/api/dns/config", original)

    def test_drill_down(self):
        base = "/api/dns/explorar?janela=1h"
        e = self.s.pedir("GET", base)[1]
        self.assertEqual(e["nivel"], "cluster")
        e = self.s.pedir("GET", base + "&ambiente=laboratorio&cluster=cluster-1")[1]
        self.assertEqual(e["nivel"], "node")
        self.assertIn("no-1", [i["chave"] for i in e["itens"]])
        e = self.s.pedir("GET", base + "&ambiente=laboratorio&cluster=cluster-1&node=no-1")[1]
        self.assertEqual(e["nivel"], "namespace")
        self.assertEqual({i["chave"] for i in e["itens"]}, {"loja", "estoque", ""})
        e = self.s.pedir("GET", base + "&ambiente=laboratorio&cluster=cluster-1&node=no-1&ns=loja")[1]
        self.assertEqual((e["nivel"], e["itens"][0]["chave"]), ("carga", "vitrine-7d9f"))
        e = self.s.pedir("GET", base + "&ambiente=laboratorio&cluster=cluster-1&node=no-1&ns=loja&pod=vitrine-7d9f")[1]
        self.assertEqual(e["nivel"], "dominio")
        self.assertEqual({i["chave"]: int(i["consultas"]) for i in e["itens"]}, {"exemplo.com.br": 5})
        e = self.s.pedir("GET", base + "&ambiente=laboratorio&cluster=cluster-1&node=no-1&ns=loja&pod=vitrine-7d9f&dominio=exemplo.com.br")[1]
        self.assertEqual(e["nivel"], "hostname")
        self.assertEqual({i["chave"]: int(i["consultas"]) for i in e["itens"]}, {"api.exemplo.com.br": 3, "www.exemplo.com.br": 2})

    def test_detalhes_sao_somados_por_janela_e_limitados_a_exemplos(self):
        """Amostras repetidas não multiplicam as linhas, e um domínio com muitos nomes guarda só exemplos."""
        s = Servidor({"MC_DNS_AMOSTRAS_POR_MINUTO": "1000", "MC_DNS_EXEMPLOS": "10"})
        try:
            token = s.ambiente("laboratorio")
            base = "/api/dns/explorar?janela=24h&ambiente=laboratorio&cluster=cluster-1&node=no-1&ns=-&origem=192.0.2.10&dominio="
            for i in range(3):
                a = amostra("tunel-tcpdump-4.99", f"janela-{i:04d}-aaaa", 30)
                self.assertEqual(s.pedir("POST", "/api/dns/metrics", a, token=token)[0], 200)
            e = s.pedir("GET", base + "exemplo.net")[1]
            nomes = {i["chave"]: int(i["consultas"]) for i in e["itens"]}
            # Dez exemplos por amostra, que se repetem nas três; o restante fica somado, com o nome vazio.
            self.assertEqual(len(nomes), 11)
            self.assertEqual(sum(nomes.values()), 3 * 140)
            self.assertEqual(nomes[""], 3 * 130)
            self.assertEqual(s.pedir("GET", "/api/dns/painel?janela=24h")[1]["dominios"][0]["fqdns_max"], 141)
        finally:
            s.parar()

    def test_quem_consultou_um_dominio(self):
        e = self.s.pedir("GET", "/api/dns/explorar?janela=1h&ambiente=laboratorio&dominio=exemplo.net")[1]
        quem = {(q["node"], q["namespace"], q["pod"], q["origem"]): int(q["consultas"]) for q in e["quem"]}
        self.assertEqual(quem[("no-2", "loja", "vitrine-7d9f", "192.0.2.10")], 140)
        self.assertEqual(quem[("no-1", "", "", "2001:db8::10")], 1)

    def test_parametros_estranhos_sao_ignorados(self):
        codigo, d = self.s.pedir("GET", "/api/dns/painel?janela=1h%27%20OR%201=1&cluster=%27%3B%20DROP%20TABLE%20mc_dns_sensor%3B--&node[]=x")
        self.assertEqual(codigo, 200)
        self.assertEqual((d["janela"], d["filtro"]["cluster"], d["filtro"]["node"]), ("24h", "", ""))
        self.assertEqual(self.s.pedir("GET", "/api/dns/explorar?dominio=%27%20OR%20%271%27=%271")[0], 200)

    # ------------------------------------------------------------ marcadores e comparação
    def test_marcadores_e_comparacao(self):
        s = Servidor({"MC_DNS_AMOSTRAS_POR_MINUTO": "1000"})
        try:
            token = s.ambiente("producao")
            # Três horas atrás: tráfego com o padrão suspeito. Na última hora: só o tráfego normal.
            for i in range(3):
                a = amostra("tunel-tcpdump-4.99", f"antes-{i:04d}-aaaa", 180 + i, LS_DNS_AMBIENTE="producao")
                self.assertEqual(s.pedir("POST", "/api/dns/metrics", a, token=token)[0], 200)
            for i in range(3):
                a = amostra("normal-tcpdump-4.99", f"depois-{i:04d}-aaaa", 5 + i, LS_DNS_AMBIENTE="producao")
                self.assertEqual(s.pedir("POST", "/api/dns/metrics", a, token=token)[0], 200)
            meio = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=90)).strftime("%Y-%m-%d %H:%M:%S")
            codigo, r = s.pedir("POST", "/api/dns/marcos", {"ts": meio, "titulo": "Egress restrito no namespace loja", "controle": "LS-OCP-002", "ambiente": "producao"})
            self.assertEqual(codigo, 201)
            self.assertEqual(s.pedir("POST", "/api/dns/marcos", {"ts": "amanhã", "titulo": "x"})[0], 400)
            # Um controle registrado como aplicado no painel também vira marcador.
            self.assertEqual(s.pedir("PUT", "/api/item/LS-OCP-002", {"status": "aplicado"})[0], 200)
            marcos = s.pedir("GET", "/api/dns/painel?janela=24h")[1]["marcos"]
            self.assertEqual({m["origem"] for m in marcos}, {"manual", "painel"})
            c = s.pedir("GET", "/api/dns/comparar?horas=6&ts=" + meio.replace(" ", "%20"))[1]
            self.assertEqual(c["antes"]["resumo"]["consultas"], 3 * 149)
            self.assertEqual(c["depois"]["resumo"]["consultas"], 3 * 16)
            self.assertGreater(c["antes"]["resumo"]["suspeitas"], 0)
            self.assertEqual(c["depois"]["resumo"]["suspeitas"], 0)
            net = {d["dominio"]: d for d in c["dominios"]}["exemplo.net"]
            self.assertGreater(net["antes"], net["depois"])
            self.assertEqual(s.pedir("DELETE", f"/api/dns/marcos/{r['id']}")[0], 200)
            self.assertEqual(s.pedir("GET", "/api/dns/comparar?ts=errado")[0], 400)
        finally:
            s.parar()

    def test_regularidade_exige_cobertura(self):
        """Com amostras curtas e espaçadas, um domínio consultado sempre não é marcado como periódico."""
        s = Servidor({"MC_DNS_AMOSTRAS_POR_MINUTO": "1000"})
        try:
            token = s.ambiente("laboratorio")
            for i in range(14):
                a = amostra("normal-tcpdump-4.99", f"regular-{i:04d}-aaaa", i)
                self.assertEqual(s.pedir("POST", "/api/dns/metrics", a, token=token)[0], 200)
            self.assertEqual(s.pedir("GET", "/api/dns/painel?janela=24h")[1]["suspeitos"], [])
            # Baixando a exigência de cobertura, o mesmo tráfego passa a ser sinalizado, com a explicação.
            s.pedir("PUT", "/api/dns/config", {"beacon_cobertura": 0.01, "beacon_amostras": 5})
            suspeitos = {x["dominio"]: x["sinais"] for x in s.pedir("GET", "/api/dns/painel?janela=24h")[1]["suspeitos"]}
            self.assertIn("periodico", suspeitos["exemplo.co.uk"])
            self.assertIn("amostras", suspeitos["exemplo.co.uk"]["periodico"])
        finally:
            s.parar()

    # ------------------------------------------------------------ administração
    def test_ambientes_e_tokens(self):
        token = self.s.ambiente("temporario")
        self.assertRegex(token, r"^lsdns_[0-9a-f]{48}$")
        self.assertEqual(self.s.pedir("POST", "/api/dns/ambientes", {"id": "temporario"})[0], 409)
        self.assertEqual(self.s.pedir("POST", "/api/dns/ambientes", {"id": "com espaço"})[0], 400)
        lista = self.s.pedir("GET", "/api/dns/ambientes")[1]["ambientes"]
        # O token não volta em nenhuma listagem: só o hash fica guardado.
        self.assertNotIn(token, json.dumps(lista))
        a = amostra("normal-tcpdump-4.99", "amostra-temp-0001", 1, LS_DNS_AMBIENTE="temporario")
        self.assertEqual(self.enviar(a, token=token)[0], 200)
        novo = self.s.pedir("POST", "/api/dns/ambientes/temporario/token", {})[1]["token"]
        a["sample_id"] = "amostra-temp-0002"
        self.assertEqual(self.enviar(a, token=token)[0], 401)
        self.assertEqual(self.enviar(a, token=novo)[0], 200)
        codigo, r = self.s.pedir("DELETE", "/api/dns/ambientes/temporario")
        self.assertEqual((codigo, r["sensores"]), (200, 1))
        self.assertEqual(self.enviar(a, token=novo)[0], 401)
        self.assertNotIn("temporario", self.s.pedir("GET", "/api/dns/painel?janela=1h")[1]["opcoes"]["ambientes"])

    def test_painel_exige_cabecalho_contra_requisicao_forjada(self):
        pedido = urllib.request.Request(self.s.base + "/api/dns/ambientes", data=b'{"id": "forjado"}', method="POST")
        pedido.add_header("Authorization", "Basic " + base64.b64encode(f"admin:{SENHA}".encode()).decode())
        with self.assertRaises(urllib.error.HTTPError) as erro:
            urllib.request.urlopen(pedido, timeout=10)
        self.assertEqual(erro.exception.code, 403)

    def test_dados_dns_ficam_fora_da_copia_de_seguranca(self):
        codigo, copia = self.s.pedir("GET", "/api/exportar.json")
        self.assertEqual(codigo, 200)
        self.assertNotIn("exemplo.net", json.dumps(copia))
        estado = self.s.pedir("GET", "/api/estado")[1]
        self.assertTrue(estado["dns"])
        # Importar uma cópia apaga as respostas, mas não os dados nem a configuração do DNS Intelligence.
        self.assertEqual(self.s.pedir("POST", "/api/importar", copia)[0], 200)
        self.assertGreater(self.s.pedir("GET", "/api/dns/painel?janela=1h")[1]["resumo"]["consultas"], 0)


@unittest.skipUnless(PHP and shutil.which("openssl") and shutil.which("curl"), "php, openssl ou curl não encontrados")
class ExemploDeColeta(unittest.TestCase):
    """O exemplo de docs/sensor.md (exemplos/coleta-minima.sh) precisa continuar funcionando de ponta a ponta."""

    EXEMPLO = RAIZ / "dns-intelligence" / "exemplos" / "coleta-minima.sh"

    def test_coleta_minima_envia_por_https_e_a_api_aceita(self):
        recebidos = []

        class Recebedor(http.server.BaseHTTPRequestHandler):
            def do_POST(self):
                recebidos.append((self.headers.get("Authorization"), self.rfile.read(int(self.headers.get("Content-Length", 0)))))
                # Com o tamanho declarado, o curl não lê até o fim da conexão. Sem ele, o OpenSSL 3
                # trata o fechamento do servidor de teste como erro (o LibreSSL do macOS aceitava).
                corpo = b'{"ok": true}'
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(corpo)))
                self.end_headers()
                self.wfile.write(corpo)

            def log_message(self, *args):
                pass

        with tempfile.TemporaryDirectory() as pasta:
            # Um servidor HTTPS local, com certificado próprio: o curl do exemplo só aceita https e valida o certificado.
            chave, certificado = os.path.join(pasta, "chave.pem"), os.path.join(pasta, "cert.pem")
            subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=localhost",
                            "-addext", "subjectAltName=DNS:localhost", "-keyout", chave, "-out", certificado],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            servidor = http.server.HTTPServer(("127.0.0.1", 0), Recebedor)
            contexto = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            contexto.load_cert_chain(certificado, chave)
            servidor.socket = contexto.wrap_socket(servidor.socket, server_side=True)
            threading.Thread(target=servidor.serve_forever, daemon=True).start()
            token = os.path.join(pasta, "token")
            with open(token, "w") as f:
                f.write("lsdns_" + "b" * 48 + "\n")
            env = {"PATH": dubles(pasta, "normal-tcpdump-4.99"), "SERVIDOR_DNS": "192.0.2.53", "NO": "no-proprio", "TOKEN_ARQUIVO": token,
                   "URL": f"https://localhost:{servidor.server_address[1]}/api/dns/metrics", "CURL_CA_BUNDLE": certificado}
            try:
                r = subprocess.run(["bash", str(self.EXEMPLO)], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True, timeout=60)
                self.assertEqual(r.returncode, 0, r.stderr)
                # Sem o certificado da autoridade, o envio é recusado: o exemplo não desliga a validação.
                sem_ca = subprocess.run(["bash", str(self.EXEMPLO)], env={k: v for k, v in env.items() if k != "CURL_CA_BUNDLE"},
                                        stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True, timeout=60)
                self.assertNotEqual(sem_ca.returncode, 0)
            finally:
                servidor.shutdown()
                servidor.server_close()
        self.assertEqual(len(recebidos), 1)
        autorizacao, corpo = recebidos[0]
        self.assertEqual(autorizacao, "Bearer lsdns_" + "b" * 48)
        amostra_propria = json.loads(corpo)
        self.assertEqual(json.loads(r.stdout.splitlines()[0]), amostra_propria)
        self.assertEqual((amostra_propria["node"], amostra_propria["total_queries"]), ("no-proprio", 25))

        # A mensagem de recusa citada na documentação é a que a API devolve.
        # O que o exemplo produz é aceito pelo Mission Control de verdade, e aparece no painel.
        s = Servidor()
        try:
            destino = s.ambiente("coleta-propria")
            amostra_propria["timestamp"] = carimbo(2)
            self.assertEqual(s.pedir("POST", "/api/dns/metrics", amostra_propria, token=destino)[0], 200)
            self.assertEqual(s.pedir("POST", "/api/dns/metrics", amostra_propria, token=destino)[1].get("duplicada"), True)
            d = s.pedir("GET", "/api/dns/painel?janela=1h")[1]
            self.assertEqual(d["resumo"]["consultas"], 25)
            self.assertEqual(d["sensores"][0]["node"], "no-proprio")
            # Sem a lista de sufixos públicos, o painel avisa que o agrupamento é simplificado.
            self.assertEqual(d["fallback"], 1)
            ruim = dict(amostra_propria, domains={"nome invalido!": {"queries": 1}}, total_queries=1)
            codigo, r = s.pedir("POST", "/api/dns/metrics", ruim, token=destino)
            self.assertEqual((codigo, r["mensagem"]), (422, "Amostra recusada: nome de domínio inválido em domains."))
        finally:
            s.parar()

    def test_a_receita_do_documento_e_a_do_arquivo(self):
        """O trecho de tcpdump e awk em docs/sensor.md precisa ser o mesmo do exemplo testado."""
        exemplo = {linha.strip() for linha in self.EXEMPLO.read_text(encoding="utf-8").splitlines()}
        documento = (RAIZ / "dns-intelligence" / "docs" / "sensor.md").read_text(encoding="utf-8")
        inicio = documento.index("timeout --foreground -s INT \"$DURACAO\"")
        trecho = documento[inicio:documento.index("```", inicio)]
        diferentes = [linha for linha in trecho.splitlines()
                      if linha.strip() and not linha.strip().startswith("#") and linha.strip() not in exemplo
                      and "amostra.json" not in linha and "$(hostname)" not in linha and "nome vem da rede" not in linha]
        self.assertEqual(diferentes, [])


@unittest.skipUnless(PHP, "php com pdo_sqlite não encontrado")
class Opcoes(unittest.TestCase):
    def test_limite_de_amostras_por_minuto(self):
        s = Servidor({"MC_DNS_AMOSTRAS_POR_MINUTO": "3"})
        try:
            token = s.ambiente("laboratorio")
            codigos = [s.pedir("POST", "/api/dns/metrics", amostra("vazio-tcpdump-4.99", f"limite-{i:04d}-aaaa"), token=token)[0] for i in range(5)]
            self.assertEqual(codigos, [200, 200, 200, 429, 429])
        finally:
            s.parar()

    def test_componente_desligado(self):
        s = Servidor({"MC_DNS": "off"})
        try:
            self.assertFalse(s.pedir("GET", "/api/estado")[1]["dns"])
            self.assertEqual(s.pedir("GET", "/api/dns/painel")[0], 404)
            self.assertEqual(s.pedir("POST", "/api/dns/metrics", {}, token="lsdns_" + "0" * 48)[0], 401)
            # O restante do Mission Control continua funcionando.
            self.assertEqual(s.pedir("PUT", "/api/item/LS-OCP-002", {"status": "exposto"})[0], 200)
        finally:
            s.parar()


if __name__ == "__main__":
    unittest.main()
