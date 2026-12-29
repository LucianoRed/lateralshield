"""Testes do sensor DNS: agregação, sufixos públicos, limites, configuração e envio.

A captura real exige privilégio e tráfego. Aqui o sensor lê fixtures, que são a
saída de texto do tcpdump gravada em contêiner (veja gerar_fixtures.sh), e nos
testes de envio o tcpdump e o timeout são substituídos por dublês.

    python3 -m unittest discover -s dns-intelligence/testes -v
"""
import http.server
import json
import os
import re
import shutil
import stat
import tempfile
import threading
import unittest
from pathlib import Path

from apoio import AWKS, FIXTURES, RAIZ, analisar, linhas, sensor

AWKS_REAIS = AWKS


def resumo(d):
    """O que não depende da captura: serve para comparar duas versões do tcpdump."""
    chaves = ("queries_seen", "queries_excluded", "queries_invalid", "queries_duplicated", "queries_tcp",
              "total_queries", "unique_domains", "unique_fqdns", "query_types", "domains")
    return {k: d[k] for k in chaves}


class Agregacao(unittest.TestCase):
    def test_trafego_normal(self):
        for awk in AWKS_REAIS:
            with self.subTest(awk=awk):
                d = analisar("normal-tcpdump-4.99", {"LS_DNS_AWK": awk})
                self.assertEqual(d["schema_version"], 1)
                self.assertEqual(d["capture_status"], "ok")
                self.assertEqual(d["domain_method"], "psl")
                self.assertEqual((d["packets_captured"], d["packets_received"], d["packets_dropped"]), (55, 110, 0))
                # 51 consultas vistas: 34 de sufixos internos, 1 retransmissão e 16 contadas.
                self.assertEqual(d["queries_seen"], 51)
                self.assertEqual(d["queries_excluded"], 34)
                self.assertEqual(d["queries_duplicated"], 1)
                self.assertEqual(d["queries_invalid"], 0)
                self.assertEqual(d["queries_tcp"], 1)
                self.assertEqual(d["total_queries"], 16)
                self.assertEqual(d["unique_domains"], 4)
                self.assertEqual(d["unique_fqdns"], 8)
                # O tcpdump 4.99.0 escreve o tipo 65 como "Type65": o sensor o conta como HTTPS.
                self.assertEqual(d["query_types"], {"A": 7, "AAAA": 6, "HTTPS": 1, "SRV": 1, "TXT": 1})
                # Os domínios saem em ordem de volume.
                self.assertEqual(list(d["domains"]), ["exemplo.com.br", "exemplo.org", "exemplo.co.uk", "exemplo.net"])
                br = d["domains"]["exemplo.com.br"]
                self.assertEqual((br["queries"], br["unique_fqdns"], br["unique_sources"]), (10, 3, 4))
                # O nome em caixa misturada conta como o mesmo nome.
                self.assertEqual(br["hostnames"], {"www.exemplo.com.br": 6, "api.exemplo.com.br": 3, "cdn.exemplo.com.br": 1})
                self.assertEqual(br["sources"], {"192.0.2.10": 5, "192.0.2.11": 2, "198.51.100.7": 2, "2001:db8::10": 1})
                self.assertIn({"source": "2001:db8::10", "hostname": "www.exemplo.com.br", "queries": 1}, br["details"])
                self.assertEqual(sum(p["queries"] for p in br["details"]), br["queries"])
                org = d["domains"]["exemplo.org"]
                self.assertEqual(org["query_types"], {"A": 1, "AAAA": 1, "SRV": 1, "TXT": 1})
                self.assertEqual(d["limits_hit"], [])

    def test_formato_do_tcpdump_antigo(self):
        """O tcpdump 4.9 (RHEL 8) não mostra a interface nem a direção: o resultado precisa ser o mesmo."""
        self.assertEqual(resumo(analisar("normal-tcpdump-4.9")), resumo(analisar("normal-tcpdump-4.99")))

    def test_muitos_nomes_distintos(self):
        for awk in AWKS_REAIS:
            with self.subTest(awk=awk):
                d = analisar("tunel-tcpdump-4.99", {"LS_DNS_AWK": awk})
                net = d["domains"]["exemplo.net"]
                self.assertEqual((net["queries"], net["unique_fqdns"], net["unique_sources"]), (141, 141, 2))
                self.assertEqual(net["max_label_length"], 32)
                self.assertEqual(net["query_types"], {"TXT": 93, "A": 48})
                # Os contadores são exatos, mas os exemplos guardados respeitam os limites.
                self.assertEqual(len(net["hostnames"]), 50)
                self.assertEqual(set(d["limits_hit"]), {"hostnames", "details"})
                # O que passou do limite de pares fica somado por origem, com o nome vazio.
                sobras = [p for p in net["details"] if p["hostname"] == ""]
                self.assertEqual(len(net["details"]), 100 + len(sobras))
                self.assertEqual(sum(p["queries"] for p in net["details"]), 141)
                self.assertEqual(d["total_queries"], 149)

    def test_captura_sem_consultas(self):
        d = analisar("vazio-tcpdump-4.99")
        self.assertEqual(d["capture_status"], "ok")
        self.assertEqual((d["packets_captured"], d["total_queries"], d["domains"]), (0, 0, {}))

    def test_json_compacto_e_formatado_sao_iguais(self):
        formatado = analisar("normal-tcpdump-4.99")
        compacto = analisar("normal-tcpdump-4.99", argumentos=["--compacto"])
        self.assertEqual(formatado, compacto)
        _, saida, _ = sensor(["analisar", str(FIXTURES / "normal-tcpdump-4.99.txt"), "--compacto"])
        self.assertEqual(saida.count("\n"), 1)

    def test_descartes_do_kernel_marcam_captura_parcial(self):
        with tempfile.TemporaryDirectory() as pasta:
            erros = Path(pasta) / "erros"
            erros.write_text("10 packets captured\n30 packets received by filter\n20 packets dropped by kernel\n")
            _, saida, _ = sensor(["analisar", "-", "--erros", str(erros)], entrada=linhas([("192.0.2.10", "A", "www.exemplo.com.br")]))
            d = json.loads(saida)
            self.assertEqual((d["capture_status"], d["packets_dropped"]), ("partial", 20))

    def test_estatisticas_no_singular(self):
        """Com um pacote só, o tcpdump escreve "1 packet captured": a amostra não pode virar falha."""
        with tempfile.TemporaryDirectory() as pasta:
            erros = Path(pasta) / "erros"
            erros.write_text("1 packet captured\n1 packet received by filter\n0 packets dropped by kernel\n")
            _, saida, _ = sensor(["analisar", "-", "--erros", str(erros)], entrada=linhas([("192.0.2.10", "A", "www.exemplo.com.br")]))
            d = json.loads(saida)
            self.assertEqual((d["capture_status"], d["packets_captured"], d["packets_received"], d["packets_dropped"]), ("ok", 1, 1, 0))

    def test_tipos_de_consulta_ficam_em_lista_fechada(self):
        """Quem consulta escolhe o tipo: 70 tipos diferentes não podem virar 70 entradas na amostra."""
        consultas = [("192.0.2.10", f"Type{1000 + i}", "www.exemplo.com.br") for i in range(70)]
        consultas += [("192.0.2.10", "NSAP_PTR", "www.exemplo.com.br"), ("192.0.2.10", "Type64", "www.exemplo.com.br"), ("192.0.2.10", "TXT", "www.exemplo.com.br")]
        entrada = linhas(consultas)
        # Consulta com classe fora do padrão, como o tcpdump a escreve.
        entrada += "12:00:02.000001 eth0  In  IP 192.0.2.10.41000 > 192.0.2.53.53: 900+ A (Class 5)? www.exemplo.com.br. (40)\n"
        for awk in AWKS_REAIS:
            with self.subTest(awk=awk):
                _, saida, _ = sensor(["analisar", "-"], {"LS_DNS_AWK": awk}, entrada=entrada)
                d = json.loads(saida)
                self.assertEqual(d["query_types"], {"OTHER": 72, "SVCB": 1, "TXT": 1})
                self.assertEqual(d["domains"]["exemplo.com.br"]["query_types"], {"OTHER": 72, "SVCB": 1, "TXT": 1})
                self.assertEqual((d["queries_seen"], d["total_queries"]), (74, 74))

    def test_nome_com_espaco_nao_vira_outro_dominio(self):
        """Um espaço dentro do rótulo cortaria o nome: a consulta conta como inválida, e não como um domínio falso."""
        entrada = linhas([("192.0.2.10", "A", "www.exemplo.com.br")])
        entrada += "12:00:02.000001 eth0  In  IP 192.0.2.10.41000 > 192.0.2.53.53: 900+ TXT? abc def.exemplo.net. (40)\n"
        entrada += "12:00:02.000002 eth0  In  IP 192.0.2.10.41001 > 192.0.2.53.53: 901+ [2q] A? a.exemplo.org. AAAA? a.exemplo.org. (60)\n"
        for awk in AWKS_REAIS:
            with self.subTest(awk=awk):
                _, saida, _ = sensor(["analisar", "-"], {"LS_DNS_AWK": awk}, entrada=entrada)
                d = json.loads(saida)
                self.assertEqual(sorted(d["domains"]), ["exemplo.com.br", "exemplo.org"])
                self.assertEqual((d["queries_seen"], d["queries_invalid"], d["total_queries"]), (3, 1, 2))

    def test_entrada_malformada(self):
        entrada = linhas([("192.0.2.10", "A", "www.exemplo.com.br")])
        entrada += "12:00:01.000001 eth0  In  IP 192.0.2.10.40001 > 192.0.2.53.53: 7+ A? nome\\032com\\\"aspas.exemplo.com.br. (40)\n"
        entrada += "12:00:01.000002 eth0  In  IP 192.0.2.10.40002 > 192.0.2.53.53: 8+ A? " + "a" * 300 + ".exemplo.com.br. (40)\n"
        entrada += "12:00:01.000003 eth0  In  IP 192.0.2.10.40003 > 192.0.2.53.53: 9+ NS? . (17)\n"
        entrada += "linha sem relação com DNS\n\x00\x01\x02 lixo binário ? ?\n"
        for awk in AWKS_REAIS:
            with self.subTest(awk=awk):
                codigo, saida, _ = sensor(["analisar", "-"], {"LS_DNS_AWK": awk}, entrada=entrada)
                self.assertEqual(codigo, 0)
                d = json.loads(saida)
                self.assertEqual((d["total_queries"], d["queries_invalid"]), (1, 2))
                self.assertEqual(list(d["domains"]), ["exemplo.com.br"])


class SufixosPublicos(unittest.TestCase):
    CASOS = {
        "a.b.exemplo.com.br": "exemplo.com.br",
        "exemplo.com.br": "exemplo.com.br",
        "x.y.exemplo.co.uk": "exemplo.co.uk",
        "www.exemplo.org": "exemplo.org",
        "www.ck": "www.ck",                      # exceção à regra *.ck
        "a.b.c.ck": "b.c.ck",                    # curinga *.ck
        "a.usuario.github.io": "usuario.github.io",  # sufixo da seção privada da lista
        "servidor.rede.interna": "rede.interna",     # sem regra: os dois últimos rótulos
        "sozinho": "sozinho",
        "a.b.xn--55qx5d.cn": "b.xn--55qx5d.cn",  # sufixo internacional, em punycode
    }

    def test_dominio_registravel(self):
        entrada = linhas([("192.0.2.10", "A", nome) for nome in self.CASOS])
        for awk in AWKS_REAIS:
            with self.subTest(awk=awk):
                _, saida, _ = sensor(["analisar", "-"], {"LS_DNS_AWK": awk}, entrada=entrada)
                d = json.loads(saida)
                obtido = {nome: dominio for dominio, item in d["domains"].items() for nome in item["hostnames"]}
                self.assertEqual(obtido, self.CASOS)

    def test_sem_a_lista_usa_os_dois_ultimos_rotulos(self):
        entrada = linhas([("192.0.2.10", "A", "a.b.exemplo.com.br"), ("192.0.2.10", "A", "www.exemplo.org")])
        _, saida, _ = sensor(["analisar", "-"], {"LS_DNS_PSL": "/nao/existe"}, entrada=entrada)
        d = json.loads(saida)
        self.assertEqual(d["domain_method"], "fallback")
        self.assertEqual(sorted(d["domains"]), ["com.br", "exemplo.org"])


class Limites(unittest.TestCase):
    def test_limite_de_dominios(self):
        d = analisar("normal-tcpdump-4.99", {"LS_DNS_MAX_DOMINIOS": "1"})
        self.assertEqual(list(d["domains"]), ["exemplo.com.br"])
        self.assertEqual((d["omitted_domains"], d["omitted_queries"]), (3, 6))
        self.assertEqual((d["total_queries"], d["unique_domains"]), (16, 4))
        self.assertIn("domains", d["limits_hit"])

    def test_limite_de_origens(self):
        d = analisar("normal-tcpdump-4.99", {"LS_DNS_MAX_ORIGENS": "2", "LS_DNS_MAX_DETALHES": "1"})
        br = d["domains"]["exemplo.com.br"]
        self.assertEqual(br["sources"], {"192.0.2.10": 5, "192.0.2.11": 2})
        self.assertEqual(br["unique_sources"], 4)
        # Um par, duas sobras por origem e o restante sem origem: a soma não muda.
        self.assertEqual(sum(p["queries"] for p in br["details"]), 10)
        self.assertEqual(br["details"][-1]["source"], "")
        self.assertTrue({"sources", "details"} <= set(d["limits_hit"]))

    def test_limite_de_tamanho(self):
        _, saida, _ = sensor(["analisar", str(FIXTURES / "tunel-tcpdump-4.99.txt"), "--compacto"], {"LS_DNS_MAX_CARGA": "6000"})
        self.assertLessEqual(len(saida.encode()), 6000)
        d = json.loads(saida)
        self.assertIn("payload", d["limits_hit"])
        self.assertEqual(d["domains"]["exemplo.net"]["queries"], 141)

    def test_limite_de_tamanho_vale_mesmo_com_muitos_dominios(self):
        """Quando nem os limites mínimos cabem, vão só os totais: o tamanho configurado é um teto de verdade."""
        entrada = linhas([("192.0.2.10", "A", f"www.dominio-{i:04d}-{'x' * 40}.exemplo") for i in range(900)])
        _, saida, _ = sensor(["analisar", "-", "--compacto"], {"LS_DNS_MAX_CARGA": "4096", "LS_DNS_MAX_DOMINIOS": "5000"}, entrada=entrada)
        self.assertLessEqual(len(saida.encode()), 4096)
        d = json.loads(saida)
        self.assertEqual((d["total_queries"], d["unique_domains"], d["domains"]), (900, 900, {}))
        self.assertIn("payload", d["limits_hit"])

    def test_valores_invalidos_sao_recusados(self):
        for extra in ({"LS_DNS_DURACAO": "dez"}, {"LS_DNS_PORTAS": "53; rm -rf /"}, {"LS_DNS_SERVIDORES": "192.0.2.1 or port 80"},
                      {"LS_DNS_INTERFACE": "eth0 -w /tmp/x"}, {"LS_DNS_MODO": "outro"}, {"LS_DNS_DURACAO": "120", "LS_DNS_INTERVALO": "60"},
                      # Um nome no lugar do IP seria resolvido pelo tcpdump ao montar o filtro.
                      {"LS_DNS_SERVIDORES": "dead.beef"}, {"LS_DNS_SERVIDORES": "servidor.exemplo.com.br"},
                      # Opções do tcpdump que gravam pacotes, leem arquivos ou executam comandos.
                      {"LS_DNS_TCPDUMP_OPCOES": "-w /tmp/captura.pcap"}, {"LS_DNS_TCPDUMP_OPCOES": "-z /bin/sh"},
                      {"LS_DNS_TCPDUMP_OPCOES": "-p -r /etc/shadow"}, {"LS_DNS_TCPDUMP_OPCOES": "-Z"}, {"LS_DNS_TCPDUMP_OPCOES": "-B muito"},
                      # O awk é escolhido pelo nome: um caminho apontaria para outro programa.
                      {"LS_DNS_AWK": "/tmp/awk"}, {"LS_DNS_AWK": "sh"}):
            with self.subTest(extra=extra):
                codigo, _, erro = sensor(["analisar", "-"], extra, entrada="")
                self.assertEqual(codigo, 1)
                self.assertIn("ERRO", erro)


class Configuracao(unittest.TestCase):
    def test_arquivo_e_lido_como_dado(self):
        with tempfile.TemporaryDirectory() as pasta:
            marca = Path(pasta) / "executado"
            conf = Path(pasta) / "dns-sensor.conf"
            conf.write_text(
                "# comentário\n"
                'LS_DNS_CLUSTER="do-arquivo"\n'
                "LS_DNS_DURACAO=\n"
                "LS_DNS_DURACAO=9\n"
                "LS_DNS_DURACAO=7\n"
                f"LS_DNS_NO=$(touch {marca})\n"
                f"touch {marca}\n"
                "OUTRA_VARIAVEL=1\n"
            )
            # LS_DNS_DURACAO vem do arquivo, onde vale a última ocorrência; LS_DNS_CLUSTER já está no
            # ambiente, que tem precedência.
            _, saida, _ = sensor(["analisar", "-"], {"LS_DNS_CONFIG": str(conf)}, entrada="")
            d = json.loads(saida)
            self.assertEqual(d["sample_seconds"], 7)
            self.assertEqual(d["cluster_id"], "cluster-1")
            self.assertFalse(marca.exists(), "o arquivo de configuração foi executado")
            self.assertEqual(d["node"], "no-1")

    def test_configuracao_ilegivel_e_erro(self):
        """Um arquivo que existe e não pode ser lido não pode virar execução com os valores padrão."""
        if os.geteuid() == 0:
            self.skipTest("o root lê qualquer arquivo")
        with tempfile.TemporaryDirectory() as pasta:
            conf = Path(pasta) / "dns-sensor.conf"
            conf.write_text("LS_DNS_DURACAO=7\n")
            conf.chmod(0)
            codigo, saida, erro = sensor(["analisar", "-"], {"LS_DNS_CONFIG": str(conf)}, entrada="")
            self.assertEqual((codigo, saida), (1, ""))
            self.assertIn("não foi possível ler a configuração", erro)

    def test_descoberta_pelo_resolv_conf(self):
        with tempfile.TemporaryDirectory() as pasta:
            resolv = Path(pasta) / "resolv.conf"
            resolv.write_text("search loja.svc.cluster.local svc.cluster.local cluster.local regiao-1.compute.internal\nnameserver 192.0.2.53\noptions ndots:5\n")
            entrada = linhas([("192.0.2.10", "A", "www.exemplo.com.br"), ("192.0.2.10", "A", "www.exemplo.com.br.regiao-1.compute.internal"),
                              ("192.0.2.10", "A", "api.loja.svc.cluster.local")])
            _, saida, _ = sensor(["analisar", "-"], {"LS_DNS_RESOLV": str(resolv), "LS_DNS_SERVIDORES": "auto", "LS_DNS_SUFIXOS_INTERNOS": "cluster.local", "LS_DNS_SUFIXOS_AUTO": "sim"}, entrada=entrada)
            d = json.loads(saida)
            self.assertEqual(d["dns_servers"], ["192.0.2.53"])
            self.assertIn("regiao-1.compute.internal", d["excluded_suffixes"])
            self.assertEqual((d["total_queries"], d["queries_excluded"]), (1, 2))
            _, saida, _ = sensor(["verificar"], {"LS_DNS_RESOLV": str(resolv), "LS_DNS_SERVIDORES": "auto"})
            self.assertIn("(dst host 192.0.2.53) and (dst port 53)", saida)

    def test_opcoes_inofensivas_do_tcpdump_sao_aceitas(self):
        codigo, saida, erro = sensor(["verificar"], {"LS_DNS_TCPDUMP_OPCOES": "-p --immediate-mode -B 4096 -Q in -Z tcpdump"})
        self.assertIn("Filtro:", saida, erro)

    def test_sufixo_de_busca_nao_pode_esconder_a_internet(self):
        """Um "search com" ou "search com.br" no resolv.conf excluiria todos os domínios abaixo dele."""
        with tempfile.TemporaryDirectory() as pasta:
            resolv = Path(pasta) / "resolv.conf"
            resolv.write_text("search com com.br svc.cluster.local interno.exemplo.com.br\nnameserver 192.0.2.53\n")
            entrada = linhas([("192.0.2.10", "A", "www.exemplo.com.br"), ("192.0.2.10", "A", "www.exemplo.com"), ("192.0.2.10", "A", "db.interno.exemplo.com.br")])
            _, saida, erro = sensor(["analisar", "-"], {"LS_DNS_RESOLV": str(resolv), "LS_DNS_SERVIDORES": "auto", "LS_DNS_SUFIXOS_INTERNOS": "", "LS_DNS_SUFIXOS_AUTO": "sim"}, entrada=entrada)
            d = json.loads(saida)
            self.assertEqual(d["excluded_suffixes"], ["svc.cluster.local", "interno.exemplo.com.br"])
            self.assertEqual((d["total_queries"], d["queries_excluded"]), (2, 1))
            self.assertIn("sufixo público", erro)
            self.assertIn("um rótulo só", erro)

    def test_linux_observa_todos_os_servidores_por_padrao(self):
        _, saida, _ = sensor(["verificar"], {"LS_DNS_PLATAFORMA": "linux", "LS_DNS_SERVIDORES": "todos", "LS_DNS_PORTAS": "53 5353"})
        self.assertIn("Filtro:            (dst port 53 or dst port 5353)", saida)

    def test_correlacao_com_pods(self):
        with tempfile.TemporaryDirectory() as pasta:
            pods = Path(pasta) / "pods.tsv"
            pods.write_text("192.0.2.10\tloja\tvitrine-7d9f\n192.0.2.99\toutro\tsem-consultas\n")
            d = analisar("normal-tcpdump-4.99", {"LS_DNS_PODS": str(pods)})
            self.assertEqual(d["workloads"], {"192.0.2.10": {"namespace": "loja", "pod": "vitrine-7d9f"}})


@unittest.skipUnless(shutil.which("jq"), "jq não encontrado")
class Pods(unittest.TestCase):
    def test_lista_de_pods_da_api(self):
        """A resposta da API vira "IP, namespace, pod"; pods na rede do nó e nomes fora do padrão ficam de fora."""
        def pod(namespace, nome, ips, rede_do_no=False):
            return {"metadata": {"namespace": namespace, "name": nome}, "spec": {"hostNetwork": rede_do_no},
                    "status": {"podIPs": [{"ip": ip} for ip in ips]}}
        lista = {"kind": "PodList", "items": [
            pod("loja", "vitrine-7d9f", ["192.0.2.10", "2001:db8::10"]),
            pod("openshift-dns", "dns-default-abcde", ["192.0.2.53"]),
            pod("openshift-sdn", "na-rede-do-no", ["198.51.100.1"], rede_do_no=True),
            pod("loja", "ainda-sem-ip", []),
            pod("loja", "nome\tcom\ttabulacao", ["192.0.2.66"]),
            {"metadata": {"namespace": "loja", "name": "sem-status"}, "spec": {}},
        ]}
        codigo, saida, _ = sensor(["extrair-pods"], entrada=json.dumps(lista))
        self.assertEqual(codigo, 0)
        self.assertEqual(saida.splitlines(), ["192.0.2.10\tloja\tvitrine-7d9f", "192.0.2.53\topenshift-dns\tdns-default-abcde", "2001:db8::10\tloja\tvitrine-7d9f"])
        self.assertEqual(sensor(["extrair-pods"], entrada="isto não é JSON")[1], "")


class Recebedor(http.server.BaseHTTPRequestHandler):
    """Mission Control de mentira: responde com os códigos da fila e guarda o que recebeu."""
    respostas, recebidos = [], []

    def do_POST(self):
        corpo = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        Recebedor.recebidos.append((self.headers.get("Authorization"), json.loads(corpo)))
        codigo = Recebedor.respostas.pop(0) if Recebedor.respostas else 200
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"ok": true}')

    def log_message(self, *args):
        pass


class Envio(unittest.TestCase):
    """Captura com dublês de tcpdump e timeout, e envio para um servidor local."""

    @classmethod
    def setUpClass(cls):
        cls.servidor = http.server.HTTPServer(("127.0.0.1", 0), Recebedor)
        threading.Thread(target=cls.servidor.serve_forever, daemon=True).start()
        cls.pasta = tempfile.TemporaryDirectory()
        base = Path(cls.pasta.name)
        (base / "bin").mkdir()
        fixture = FIXTURES / "normal-tcpdump-4.99"
        dubles = {
            "tcpdump": f'#!/bin/sh\nif [ -n "$TCPDUMP_FALHA" ]; then echo "tcpdump: any: You don\'t have permission to capture on that device" >&2; exit 1; fi\n'
                       f'if [ -n "$TCPDUMP_UM_PACOTE" ]; then head -n 1 {fixture}.txt; printf "1 packet captured\\n1 packet received by filter\\n0 packets dropped by kernel\\n" >&2; exit 0; fi\n'
                       f'cat {fixture}.txt\ncat {fixture}.err >&2\n',
            # Roda o comando e devolve 124, como o timeout faz quando o tempo acaba.
            "timeout": '#!/bin/sh\nwhile [ "$1" != "tcpdump" ]; do shift; done\n"$@" || exit $?\nexit 124\n',
        }
        for nome, texto in dubles.items():
            arquivo = base / "bin" / nome
            arquivo.write_text(texto)
            arquivo.chmod(arquivo.stat().st_mode | stat.S_IEXEC)
        cls.env = {
            "PATH": f"{base / 'bin'}:{os.environ.get('PATH', '')}",
            "LS_DNS_AMOSTRA_ID": "", "LS_DNS_AMOSTRA_TS": "",
            "LS_DNS_URL": f"http://127.0.0.1:{cls.servidor.server_address[1]}/api/dns/metrics",
            "LS_DNS_PERMITIR_HTTP": "sim", "LS_DNS_TOKEN": "lsdns_" + "a" * 48,
            "LS_DNS_JITTER": "0", "LS_DNS_ESPERA": "1", "LS_DNS_DIR_EXECUCAO": str(base / "run"),
            "LS_DNS_BUFFER_DIR": str(base / "buffer"),
        }

    @classmethod
    def tearDownClass(cls):
        cls.servidor.shutdown()
        cls.pasta.cleanup()

    def setUp(self):
        Recebedor.respostas, Recebedor.recebidos = [], []

    def test_coleta_e_envia(self):
        codigo, _, erro = sensor(["coletar"], self.env)
        self.assertEqual(codigo, 0, erro)
        self.assertEqual(len(Recebedor.recebidos), 1)
        autorizacao, d = Recebedor.recebidos[0]
        self.assertEqual(autorizacao, "Bearer lsdns_" + "a" * 48)
        self.assertEqual((d["capture_status"], d["capture_mode"], d["total_queries"]), ("ok", "sampled", 16))
        self.assertEqual((d["environment_id"], d["sensor_id"], d["packets_captured"]), ("laboratorio", "cluster-1/no-1", 55))
        self.assertRegex(d["sample_id"], r"^\d{8}T\d{6}Z-[0-9a-f]{8}$")

    def test_captura_de_um_pacote_so_nao_e_falha(self):
        """Regressão vista em cluster: uma captura com um único pacote era enviada como falha."""
        codigo, _, erro = sensor(["coletar"], dict(self.env, TCPDUMP_UM_PACOTE="1"))
        self.assertEqual(codigo, 0, erro)
        d = Recebedor.recebidos[0][1]
        self.assertEqual((d["capture_status"], d["packets_captured"], d["queries_seen"]), ("ok", 1, 1))
        self.assertNotIn("captura falhou", erro)

    def test_falha_de_captura_tambem_e_enviada(self):
        codigo, _, erro = sensor(["coletar"], dict(self.env, TCPDUMP_FALHA="1"))
        self.assertEqual(codigo, 0)
        d = Recebedor.recebidos[0][1]
        self.assertEqual((d["capture_status"], d["total_queries"], d["packets_captured"]), ("failed", 0, None))
        self.assertIn("permission", d["capture_error"])
        self.assertIn("captura falhou", erro)

    def test_tenta_de_novo_depois_de_erro_temporario(self):
        Recebedor.respostas = [503, 200]
        codigo, _, _ = sensor(["coletar"], self.env)
        self.assertEqual(codigo, 0)
        self.assertEqual(len(Recebedor.recebidos), 2)
        self.assertEqual(Recebedor.recebidos[0][1]["sample_id"], Recebedor.recebidos[1][1]["sample_id"])

    def test_recusa_definitiva_nao_e_repetida_e_vira_aviso(self):
        """Uma amostra recusada não é reenviada, mas o sensor avisa: o painel não pode ficar em silêncio."""
        Recebedor.respostas = [422]
        codigo, _, erro = sensor(["coletar"], self.env)
        self.assertEqual(codigo, 1)
        self.assertEqual(len(Recebedor.recebidos), 2)
        self.assertIn("recusada", erro)
        original, aviso = Recebedor.recebidos[0][1], Recebedor.recebidos[1][1]
        self.assertEqual(original["capture_status"], "ok")
        self.assertEqual((aviso["capture_status"], aviso["total_queries"], aviso["domains"]), ("failed", 0, {}))
        self.assertIn("recusada pelo Mission Control (HTTP 422)", aviso["capture_error"])
        self.assertNotEqual(original["sample_id"], aviso["sample_id"])

    def test_recusa_por_token_nao_gera_aviso(self):
        Recebedor.respostas = [401]
        self.assertEqual(sensor(["coletar"], self.env)[0], 1)
        self.assertEqual(len(Recebedor.recebidos), 1)

    def test_resposta_hostil_nao_chega_inteira_ao_log(self):
        """O corpo da resposta vem de fora: sequências de controle e texto longo não vão para o log."""
        class Hostil(Recebedor):
            def do_POST(self):
                self.rfile.read(int(self.headers.get("Content-Length", 0)))
                self.send_response(403)
                self.end_headers()
                self.wfile.write(b"\x1b[2J\x1b]0;titulo\x07recusado " + b"x" * 5000)
        servidor = http.server.HTTPServer(("127.0.0.1", 0), Hostil)
        threading.Thread(target=servidor.serve_forever, daemon=True).start()
        try:
            env = dict(self.env, LS_DNS_URL=f"http://127.0.0.1:{servidor.server_address[1]}/api/dns/metrics")
            _, _, erro = sensor(["coletar"], env)
        finally:
            servidor.shutdown()
            servidor.server_close()
        self.assertIn("HTTP 403", erro)
        self.assertNotIn("\x1b", erro)
        self.assertNotIn("\x07", erro)
        self.assertLess(max(len(linha) for linha in erro.splitlines()), 400)

    def test_envia_um_arquivo_pronto(self):
        with tempfile.TemporaryDirectory() as pasta:
            arquivo = Path(pasta) / "amostra.json"
            arquivo.write_text(json.dumps({"timestamp": "2026-01-01T00:00:00Z", "node": "no-proprio", "sample_seconds": 10, "total_queries": 0, "domains": {}}))
            codigo, saida, erro = sensor(["enviar", str(arquivo)], dict(self.env, LS_DNS_AMBIENTE=""))
            self.assertEqual(codigo, 0, erro)
            self.assertIn("aceita", saida)
            autorizacao, d = Recebedor.recebidos[0]
            self.assertEqual((autorizacao, d["node"]), ("Bearer lsdns_" + "a" * 48, "no-proprio"))
            Recebedor.respostas = [422]
            self.assertEqual(sensor(["enviar", str(arquivo)], self.env)[0], 1)
            self.assertEqual(sensor(["enviar", str(Path(pasta) / "nao-existe.json")], self.env)[0], 1)

    def test_restos_de_execucoes_mortas_sao_removidos(self):
        with tempfile.TemporaryDirectory() as pasta:
            velho, novo, alheio = Path(pasta) / "ls-dns.velho", Path(pasta) / "ls-dns.novo", Path(pasta) / "outro.velho"
            for d in (velho, novo, alheio):
                d.mkdir()
                (d / "registros.tsv").write_text("x")
            antigo = os.path.getmtime(pasta) - 3 * 3600
            os.utime(velho, (antigo, antigo))
            os.utime(alheio, (antigo, antigo))
            self.assertEqual(sensor(["coletar"], dict(self.env, TMPDIR=pasta))[0], 0)
            self.assertFalse(velho.exists(), "o diretório de trabalho antigo não foi removido")
            self.assertTrue(novo.exists(), "um diretório recente pode ser de uma execução em andamento")
            self.assertTrue(alheio.exists(), "só os diretórios do próprio sensor podem ser removidos")

    def test_buffer_que_nao_e_do_usuario_e_recusado(self):
        with tempfile.TemporaryDirectory() as pasta:
            destino, atalho = Path(pasta) / "destino", Path(pasta) / "atalho"
            destino.mkdir()
            atalho.symlink_to(destino)
            Recebedor.respostas = [503]
            codigo, _, erro = sensor(["coletar"], dict(self.env, LS_DNS_TENTATIVAS="1", LS_DNS_BUFFER_DIR=str(atalho)))
            self.assertEqual(codigo, 1)
            self.assertIn("buffer recusado", erro)
            self.assertEqual(list(destino.iterdir()), [])
        self.assertFalse(list(Path(self.env["LS_DNS_BUFFER_DIR"]).glob("*.json")) if Path(self.env["LS_DNS_BUFFER_DIR"]).exists() else [])

    def test_buffer_limitado_e_reenviado(self):
        buffer = Path(self.env["LS_DNS_BUFFER_DIR"])
        env = dict(self.env, LS_DNS_TENTATIVAS="1", LS_DNS_BUFFER_MAX="2")
        for _ in range(3):
            Recebedor.respostas = [503]
            self.assertEqual(sensor(["coletar"], env)[0], 1)
        guardados = sorted(buffer.glob("*.json"))
        self.assertEqual(len(guardados), 2, "o buffer não respeitou o limite")
        self.assertEqual(stat.S_IMODE(buffer.stat().st_mode), 0o700)
        self.assertEqual(stat.S_IMODE(guardados[0].stat().st_mode), 0o600)
        Recebedor.recebidos = []
        self.assertEqual(sensor(["coletar"], env)[0], 0)
        self.assertEqual(len(Recebedor.recebidos), 3)
        self.assertEqual(list(buffer.glob("*.json")), [])

    def test_envio_exige_https_e_token(self):
        for extra in ({"LS_DNS_PERMITIR_HTTP": "nao"}, {"LS_DNS_TOKEN": ""}, {"LS_DNS_AMBIENTE": ""}, {"LS_DNS_TOKEN": 'x" --output /tmp/y'}):
            with self.subTest(extra=extra):
                codigo, _, erro = sensor(["coletar"], dict(self.env, **extra))
                self.assertEqual(codigo, 1)
                self.assertIn("ERRO", erro)
        self.assertEqual(Recebedor.recebidos, [])

    def test_token_nao_aparece_na_saida(self):
        _, saida, erro = sensor(["verificar"], self.env)
        self.assertNotIn("lsdns_", saida + erro)


class Imagem(unittest.TestCase):
    """O manifesto, o workflow que publica a imagem e a versão do sensor precisam andar juntos."""

    def test_manifesto_aponta_para_a_imagem_publicada_na_versao_do_sensor(self):
        _, versao, _ = sensor(["versao"])
        manifesto = (RAIZ / "dns-intelligence" / "openshift" / "dns-sensor.yaml").read_text(encoding="utf-8")
        imagens = re.findall(r"^\s+image:\s*(\S+)\s*$", manifesto, re.M)
        workflow = (RAIZ / ".github" / "workflows" / "imagem-dns-sensor.yml").read_text(encoding="utf-8")
        publicada = re.search(r"^\s+IMAGEM:\s*(\S+)\s*$", workflow, re.M)
        self.assertIsNotNone(publicada, "o workflow precisa declarar a imagem em IMAGEM")
        self.assertEqual(imagens, ["%s:%s" % (publicada.group(1), versao.strip())])

    def test_sensor_so_vai_para_nos_com_o_rotulo(self):
        manifesto = (RAIZ / "dns-intelligence" / "openshift" / "dns-sensor.yaml").read_text(encoding="utf-8")
        seletor = re.search(r"^      nodeSelector:\n((?:        \S.*\n)+)", manifesto, re.M)
        self.assertIsNotNone(seletor, "o DaemonSet precisa de nodeSelector")
        self.assertIn('        lateralshield.dns/sensor: "sim"\n', seletor.group(1))


if __name__ == "__main__":
    unittest.main()
