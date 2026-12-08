"""Testes da imagem do proxy de emergência, com o httpd de verdade.

Constroem a imagem, sobem um backend de teste (backend.py) e o proxy em uma
rede própria e conferem o que o proxy nega, o que repassa e o que registra.
O proxy roda como no OpenShift: usuário aleatório do grupo 0, sem capabilities
e com a raiz somente leitura.

Precisam do docker ou do podman. Sem nenhum dos dois os testes são pulados; no
CI (LS_PROXY_EXIGIR_CONTEINER) a falta é um erro.

    python3 -m unittest discover -s proxy-de-emergencia/testes -v
"""
import http.client
import json
import os
import shutil
import socket
import subprocess
import time
import unittest
import uuid
from pathlib import Path

AQUI = Path(__file__).resolve().parent
COMPONENTE = AQUI.parent


def ferramenta():
    for nome in ("docker", "podman"):
        if shutil.which(nome) and subprocess.run([nome, "info"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0:
            return nome
    if os.environ.get("LS_PROXY_EXIGIR_CONTEINER"):
        raise RuntimeError("os testes da imagem exigem o docker ou o podman em funcionamento")
    return None


CONTEINER = ferramenta()
SUFIXO = uuid.uuid4().hex[:8]
IMAGEM = "ls-teste-proxy:" + SUFIXO
REDE = "ls-teste-proxy-" + SUFIXO
BACKEND = "ls-teste-backend-" + SUFIXO


def cmd(*argumentos, conferir=True):
    r = subprocess.run([CONTEINER] + list(argumentos), stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
    if conferir and r.returncode != 0:
        raise AssertionError("%s %s: %s" % (CONTEINER, " ".join(argumentos), r.stderr))
    return r


def setUpModule():
    if not CONTEINER:
        return
    cmd("build", "-q", "-t", IMAGEM, "-f", str(COMPONENTE / "Containerfile"), str(COMPONENTE))
    cmd("network", "create", REDE)
    cmd("run", "-d", "--name", BACKEND, "--network", REDE, "-v", "%s:/backend.py:ro" % (AQUI / "backend.py"), "--entrypoint", "python3", IMAGEM, "/backend.py", "8080")


def tearDownModule():
    if not CONTEINER:
        return
    cmd("rm", "-f", BACKEND, conferir=False)
    cmd("network", "rm", REDE, conferir=False)
    cmd("rmi", "-f", IMAGEM, conferir=False)


class Proxy:
    """Um proxy em contêiner, apontado para o backend de teste."""

    def __init__(self, **variaveis):
        self.nome = "ls-teste-proxy-%s-%s" % (SUFIXO, uuid.uuid4().hex[:6])
        variaveis.setdefault("LS_PROXY_BACKEND", "http://%s:8080" % BACKEND)
        argumentos = ["run", "-d", "--name", self.nome, "--network", REDE, "-p", "127.0.0.1::8080", "-u", "1234567:0", "--cap-drop", "ALL", "--read-only", "--security-opt", "no-new-privileges", "--tmpfs", "/run/ls-proxy:mode=0777"]
        for nome, valor in variaveis.items():
            argumentos += ["-e", "%s=%s" % (nome, valor)]
        cmd(*(argumentos + [IMAGEM]))
        self.porta = int(cmd("port", self.nome, "8080/tcp").stdout.splitlines()[0].rsplit(":", 1)[1])
        for _ in range(100):
            try:
                if self.pedir("/_pronto")[0] == 200:
                    return
            except OSError:
                pass
            time.sleep(0.2)
        raise AssertionError("o proxy não respondeu: " + self.logs())

    def pedir(self, caminho, metodo="GET", corpo=None, cabecalhos=None):
        """Envia o caminho como está, sem normalizar. Devolve (código, cabeçalhos, corpo)."""
        conexao = http.client.HTTPConnection("127.0.0.1", self.porta, timeout=30)
        try:
            conexao.request(metodo, caminho, body=corpo, headers=cabecalhos or {})
            resposta = conexao.getresponse()
            return resposta.status, {k.lower(): v for k, v in resposta.getheaders()}, resposta.read()
        finally:
            conexao.close()

    def codigo(self, caminho, **extra):
        return self.pedir(caminho, **extra)[0]

    def logs(self):
        r = cmd("logs", self.nome, conferir=False)
        return r.stdout + r.stderr

    def remover(self):
        cmd("rm", "-f", self.nome, conferir=False)


NEGADOS = (
    "/jmx-console", "/jmx-console/", "/jmx-console/HtmlAdaptor", "/jmx-console?acao=x", "/web-console/Invoker", "/admin-console/",
    "/invoker/JMXInvokerServlet", "/invoker/EJBInvokerServlet", "/invoker/readonly", "/jbossmq-httpil/HTTPServerILServlet", "/jbossws/services",
    # Outras formas de escrever o mesmo caminho.
    "/JMX-Console/x", "/%6Amx-console/x", "/%6a%6d%78-console", "//jmx-console/x", "/./jmx-console/x", "/app/../jmx-console/x", "/app/%2e%2e/jmx-console/",
    # Parâmetros de caminho, que servidores baseados em Tomcat descartam.
    "/jmx-console;a=b/x", "/;a/jmx-console/x", "/.;a/jmx-console/x", "/jmx-console%3Ba/x",
)
TRAVESSIAS = ("/app/..;/jmx-console/x", "/app/..;a=b/web-console/", "/app/..;/outro/", "/%2e%2e%3b/jmx-console", "/app/..%3B/x")
LIVRES = (
    "/", "/app/", "/app/pagina.jsp?a=1&b=%2Fjmx-console", "/app/jmx-console/x", "/jmx-consolex", "/app/;jsessionid=ABC123", "/app/x.jsp;jsessionid=ABC123?a=1",
    "/app/a%20b/c", "/app/arquivo.v2;versao=3",
)


@unittest.skipUnless(CONTEINER, "sem docker ou podman em funcionamento")
class Bloquear(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.proxy = Proxy(LS_PROXY_CAMINHOS_EXTRAS="/app/admin")
        cls.addClassCleanup(cls.proxy.remover)

    def test_caminhos_negados(self):
        for caminho in NEGADOS + TRAVESSIAS + ("/app/admin", "/app/admin/usuarios", "/app;v=1/admin/x"):
            with self.subTest(caminho=caminho):
                self.assertEqual(self.proxy.codigo(caminho), 403)

    def test_negado_em_qualquer_metodo(self):
        for metodo in ("POST", "HEAD", "PUT", "DELETE", "OPTIONS"):
            with self.subTest(metodo=metodo):
                self.assertEqual(self.proxy.codigo("/jmx-console/HtmlAdaptor", metodo=metodo, corpo=b"a=1" if metodo in ("POST", "PUT") else None), 403)

    def test_caminhos_livres(self):
        for caminho in LIVRES:
            with self.subTest(caminho=caminho):
                codigo, _, corpo = self.proxy.pedir(caminho)
                self.assertEqual(codigo, 200)
                # O backend recebe o caminho como o cliente escreveu.
                self.assertEqual(json.loads(corpo)["caminho"], caminho)

    def test_codificacao_dupla_nao_e_decodificada_duas_vezes(self):
        codigo, _, corpo = self.proxy.pedir("/%256Amx-console/")
        self.assertEqual(codigo, 200)
        self.assertEqual(json.loads(corpo)["caminho"], "/%256Amx-console/")

    def test_barra_codificada_nao_passa(self):
        self.assertEqual(self.proxy.codigo("/jmx-console%2Fx"), 404)
        self.assertEqual(self.proxy.codigo("/app%2Fx"), 404)

    def test_repasse_transparente(self):
        cabecalhos = {"Host": "aplicacao.exemplo.com.br", "X-Forwarded-For": "203.0.113.9", "X-Forwarded-Proto": "https", "Cookie": "JSESSIONID=abc"}
        codigo, _, corpo = self.proxy.pedir("/app/entrar", metodo="POST", corpo=b"usuario=a&senha=b", cabecalhos=cabecalhos)
        recebido = json.loads(corpo)
        self.assertEqual(codigo, 200)
        self.assertEqual(recebido["metodo"], "POST")
        self.assertEqual(recebido["corpo"], "usuario=a&senha=b")
        self.assertEqual(recebido["cabecalhos"]["host"], "aplicacao.exemplo.com.br")
        # O proxy não acrescenta o próprio endereço nem cabeçalhos seus.
        self.assertEqual(recebido["cabecalhos"]["x-forwarded-for"], "203.0.113.9")
        self.assertEqual(recebido["cabecalhos"]["x-forwarded-proto"], "https")
        self.assertEqual(recebido["cabecalhos"]["cookie"], "JSESSIONID=abc")
        for acrescentado in ("x-forwarded-host", "x-forwarded-server", "via"):
            self.assertNotIn(acrescentado, recebido["cabecalhos"])

    def test_metodos_e_corpo_grande(self):
        for metodo in ("PUT", "DELETE", "PATCH", "OPTIONS"):
            with self.subTest(metodo=metodo):
                self.assertEqual(self.proxy.codigo("/app/recurso", metodo=metodo), 200)
        corpo = b"a" * 3000000
        codigo, _, resposta = self.proxy.pedir("/app/envio", metodo="POST", corpo=corpo)
        self.assertEqual(codigo, 200)
        self.assertEqual(len(json.loads(resposta)["corpo"]), len(corpo))

    def test_trace_desligado(self):
        self.assertEqual(self.proxy.codigo("/app/", metodo="TRACE"), 405)

    def test_cabecalhos_da_resposta(self):
        for caminho, esperado in (("/app/", 200), ("/_erro", 500), ("/jmx-console/", 403)):
            with self.subTest(caminho=caminho):
                codigo, cabecalhos, _ = self.proxy.pedir(caminho)
                self.assertEqual(codigo, esperado)
                # O backend de teste responde "Server: JBoss-EAP/7" e "X-Powered-By: Undertow/1".
                self.assertEqual(cabecalhos["server"], "Apache")
                self.assertNotIn("x-powered-by", cabecalhos)

    def test_conjunto_de_caracteres_nao_e_alterado(self):
        codigo, cabecalhos, corpo = self.proxy.pedir("/_latin1")
        self.assertEqual(codigo, 200)
        self.assertEqual(cabecalhos["content-type"], "text/html")
        self.assertEqual(corpo, "<p>ação</p>".encode("iso-8859-1"))

    def test_websocket(self):
        with socket.create_connection(("127.0.0.1", self.proxy.porta), timeout=15) as s:
            s.sendall(b"GET /_eco-ws HTTP/1.1\r\nHost: aplicacao.exemplo.com.br\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGVzdGU=\r\nSec-WebSocket-Version: 13\r\n\r\n")
            resposta = b""
            while b"\r\n\r\n" not in resposta:
                resposta += s.recv(4096)
            self.assertTrue(resposta.startswith(b"HTTP/1.1 101"), resposta)
            s.sendall(b"pelo-tunel")
            self.assertEqual(s.recv(4096), b"pelo-tunel")

    def test_registro(self):
        marca = uuid.uuid4().hex
        self.proxy.pedir("/jmx-console/" + marca, cabecalhos={"X-Forwarded-For": "203.0.113.9"})
        self.proxy.pedir("/app/..;/" + marca)
        self.proxy.pedir("/app/" + marca)
        time.sleep(1)
        linhas = [l for l in self.proxy.logs().splitlines() if marca in l]
        acesso = [l for l in linhas if l.startswith("ls-proxy ")]
        self.assertEqual(len(acesso), 3)
        self.assertRegex(acesso[0], r'xff="203\.0\.113\.9" .* status=403 .* regra=caminho modo=bloquear$')
        self.assertRegex(acesso[1], r"status=403 .* regra=travessia modo=bloquear$")
        self.assertRegex(acesso[2], r"status=200 .* regra=- modo=bloquear$")
        self.assertEqual(len([l for l in linhas if "AH01630: client denied by server configuration" in l]), 2)

    def test_imagem_sem_setuid_e_configuracao_protegida(self):
        r = cmd("run", "--rm", "-u", "1234567:0", "--entrypoint", "/bin/bash", IMAGEM, "-c",
                'find / -xdev -type f -perm /6000 2>/dev/null; getcap -r / 2>/dev/null; for f in /etc/ls-proxy/httpd.conf /etc/ls-proxy/regras /usr/local/bin/ls-proxy; do [ -w "$f" ] && echo "gravavel: $f"; done; id -u')
        self.assertEqual(r.stdout.strip(), "1234567")


@unittest.skipUnless(CONTEINER, "sem docker ou podman em funcionamento")
class Observar(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.proxy = Proxy(LS_PROXY_MODO="observar", LS_PROXY_LOG="regras", LS_PROXY_TEMPO_LIMITE="2")
        cls.addClassCleanup(cls.proxy.remover)

    def test_nada_e_negado_e_so_as_regras_sao_registradas(self):
        marca = uuid.uuid4().hex
        for caminho in ("/jmx-console/" + marca, "/app/..;/" + marca, "/app/" + marca):
            self.assertEqual(self.proxy.codigo(caminho), 200)
        time.sleep(1)
        linhas = [l for l in self.proxy.logs().splitlines() if marca in l]
        self.assertEqual(len(linhas), 2)
        self.assertRegex(linhas[0], r"status=200 .* regra=caminho modo=observar$")
        self.assertRegex(linhas[1], r"status=200 .* regra=travessia modo=observar$")

    def test_tempo_limite(self):
        inicio = time.time()
        self.assertEqual(self.proxy.codigo("/_lento?s=6"), 502)
        self.assertLess(time.time() - inicio, 5)


@unittest.skipUnless(CONTEINER, "sem docker ou podman em funcionamento")
class Inicio(unittest.TestCase):
    def test_configuracao_invalida_nao_inicia(self):
        for variaveis in ({"LS_PROXY_BACKEND": ""}, {"LS_PROXY_BACKEND": "https://x:8443"}, {"LS_PROXY_MODO": "nenhum"}):
            with self.subTest(variaveis=variaveis):
                argumentos = ["run", "--rm", "-e", "LS_PROXY_BACKEND=http://x:8080"]
                for nome, valor in variaveis.items():
                    argumentos += ["-e", "%s=%s" % (nome, valor)]
                r = cmd(*(argumentos + [IMAGEM]), conferir=False)
                self.assertEqual(r.returncode, 64)
                self.assertIn("ls-proxy: erro:", r.stderr)

    def test_regra_adicional_montada(self):
        regra = AQUI / "regra-de-teste.conf"
        nome = "ls-teste-proxy-%s-regra" % SUFIXO
        cmd("run", "-d", "--name", nome, "--network", REDE, "-p", "127.0.0.1::8080", "-u", "1234567:0", "--cap-drop", "ALL", "--read-only", "--tmpfs", "/run/ls-proxy:mode=0777",
            "-v", "%s:/etc/ls-proxy/regras/teste.conf:ro" % regra, "-e", "LS_PROXY_BACKEND=http://%s:8080" % BACKEND, IMAGEM)
        self.addCleanup(cmd, "rm", "-f", nome, conferir=False)
        porta = int(cmd("port", nome, "8080/tcp").stdout.splitlines()[0].rsplit(":", 1)[1])

        def codigo(caminho, metodo="GET"):
            for _ in range(100):
                conexao = http.client.HTTPConnection("127.0.0.1", porta, timeout=10)
                try:
                    conexao.request(metodo, caminho)
                    return conexao.getresponse().status
                except OSError:
                    time.sleep(0.2)
                finally:
                    conexao.close()
            raise AssertionError("o proxy não respondeu")

        self.assertEqual(codigo("/app/ok"), 200)
        self.assertEqual(codigo("/aplicacao/relatorios/exportar"), 403)
        self.assertEqual(codigo("/aplicacao/%72elatorios/exportar/x"), 403)
        self.assertEqual(codigo("/aplicacao/relatorios/ver"), 200)
        self.assertEqual(codigo("/jmx-console/"), 403)
        self.assertEqual(codigo("/aplicacao/relatorios/ver", "DELETE"), 403)
        self.assertEqual(codigo("/app/ok", "DELETE"), 200)


if __name__ == "__main__":
    unittest.main()
