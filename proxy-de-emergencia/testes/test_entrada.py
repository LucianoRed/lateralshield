"""Testes do script de entrada da imagem (imagem/ls-proxy), no modo "validar".

Não precisam de contêiner nem do httpd: conferem a validação das variáveis e a
expressão regular montada a partir da lista de caminhos.

    python3 -m unittest discover -s proxy-de-emergencia/testes -v
"""
import os
import re
import subprocess
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent.parent
ENTRADA = RAIZ / "proxy-de-emergencia" / "imagem" / "ls-proxy"


def validar(**variaveis):
    """Roda "ls-proxy validar" só com as variáveis dadas e devolve (código, saída, erro)."""
    env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin")}
    env.update(variaveis)
    r = subprocess.run(["bash", str(ENTRADA), "validar"], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True, timeout=30)
    return r.returncode, r.stdout, r.stderr


def expressao(**variaveis):
    variaveis.setdefault("LS_PROXY_BACKEND", "http://aplicacao:8080")
    codigo, saida, erro = validar(**variaveis)
    if codigo != 0:
        raise AssertionError(erro)
    # O httpd usa PCRE. O que a expressão usa tem o mesmo significado no "re" do Python.
    return re.compile(saida.split("expressao=", 1)[1].strip())


class Variaveis(unittest.TestCase):
    def test_padroes(self):
        codigo, saida, _ = validar(LS_PROXY_BACKEND="http://aplicacao:8080")
        self.assertEqual(codigo, 0)
        self.assertIn("backend=http://aplicacao:8080 porta=8080 modo=bloquear caminhos=6 tempo_limite=300s log=tudo", saida)

    def test_backend_obrigatorio(self):
        codigo, _, erro = validar()
        self.assertEqual(codigo, 64)
        self.assertIn("LS_PROXY_BACKEND", erro)

    def test_backends_aceitos(self):
        for backend in ("http://app", "http://app:8080", "http://ls-origem-app.projeto.svc.cluster.local:8080", "http://192.0.2.10:8080"):
            with self.subTest(backend=backend):
                self.assertEqual(validar(LS_PROXY_BACKEND=backend)[0], 0)

    def test_backends_recusados(self):
        recusados = (
            "https://app:8443", "app:8080", "http://app:8080/", "http://app:8080/caminho", "http://app:0", "http://app:70000",
            "http://app name", "http://app;id", "http://$(id)", "http://app\"\nInclude /tmp/x", "http://-app", "http://a..b", "ajp://app:8009",
        )
        for backend in recusados:
            with self.subTest(backend=backend):
                self.assertEqual(validar(LS_PROXY_BACKEND=backend)[0], 64)

    def test_listas_fechadas_e_numeros(self):
        base = {"LS_PROXY_BACKEND": "http://app:8080"}
        invalidas = (
            {"LS_PROXY_MODO": "desligado"}, {"LS_PROXY_LOG": "nada"}, {"LS_PROXY_PORTA": "80"}, {"LS_PROXY_PORTA": "8080 -D X"},
            {"LS_PROXY_PORTA": "70000"}, {"LS_PROXY_TEMPO_LIMITE": "0"}, {"LS_PROXY_TEMPO_LIMITE": "5000"}, {"LS_PROXY_TEMPO_LIMITE": "dez"},
        )
        for extra in invalidas:
            with self.subTest(extra=extra):
                self.assertEqual(validar(**dict(base, **extra))[0], 64)
        codigo, saida, _ = validar(LS_PROXY_MODO="observar", LS_PROXY_LOG="regras", LS_PROXY_PORTA="08081", LS_PROXY_TEMPO_LIMITE="60", **base)
        self.assertEqual(codigo, 0)
        self.assertIn("porta=8081 modo=observar", saida)
        self.assertIn("tempo_limite=60s log=regras", saida)

    def test_caminhos_recusados(self):
        for caminhos in ("jmx-console", "/", "/a/../b", "/a/./b", "/a b\"", "/a(b|c)", "/a.*", "/a;b", "/a%2fb", "/a$"):
            with self.subTest(caminhos=caminhos):
                self.assertEqual(validar(LS_PROXY_BACKEND="http://app:8080", LS_PROXY_CAMINHOS_EXTRAS=caminhos.replace(" ", ","))[0], 64)

    def test_comando_desconhecido(self):
        r = subprocess.run(["bash", str(ENTRADA), "outro"], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        self.assertEqual(r.returncode, 64)


class Expressao(unittest.TestCase):
    def test_lista_padrao(self):
        e = expressao()
        negados = (
            "/jmx-console", "/jmx-console/", "/jmx-console/HtmlAdaptor", "/JMX-Console/x", "/web-console/Invoker", "/admin-console/",
            "/invoker/JMXInvokerServlet", "/invoker/EJBInvokerServlet", "/jbossmq-httpil/HTTPServerILServlet", "/jbossws/services",
            # Formas com parâmetro de caminho.
            "/jmx-console;a=b/x", "/jmx-console;jsessionid=1", "/;a/jmx-console/x", "/.;a/jmx-console", "/;a/;b/invoker/x",
        )
        for caminho in negados:
            with self.subTest(caminho=caminho):
                self.assertTrue(e.search(caminho))
        livres = ("/", "/app/", "/app/jmx-console/x", "/jmx-consolex", "/jmx-console.jsp", "/invokers", "/app/;jsessionid=ABC", "/app/x.jsp;jsessionid=ABC")
        for caminho in livres:
            with self.subTest(caminho=caminho):
                self.assertFalse(e.search(caminho))

    def test_extras_com_mais_de_um_segmento(self):
        e = expressao(LS_PROXY_CAMINHOS_EXTRAS="/app/admin, /relatorios/exportar.do")
        for caminho in ("/app/admin", "/app/admin/x", "/app;v=1/admin", "/app/;x/admin/", "/APP/Admin", "/relatorios/exportar.do", "/jmx-console"):
            with self.subTest(caminho=caminho):
                self.assertTrue(e.search(caminho))
        for caminho in ("/app", "/app/administracao", "/outra/app/admin", "/relatorios/exportarXdo"):
            with self.subTest(caminho=caminho):
                self.assertFalse(e.search(caminho))

    def test_lista_substituida_e_lista_vazia(self):
        e = expressao(LS_PROXY_CAMINHOS="/so-este")
        self.assertTrue(e.search("/so-este/x"))
        self.assertFalse(e.search("/jmx-console"))
        codigo, saida, _ = validar(LS_PROXY_BACKEND="http://app:8080", LS_PROXY_CAMINHOS="")
        self.assertEqual(codigo, 0)
        self.assertIn("caminhos=0", saida)
        self.assertIn("expressao=(?!)", saida)


if __name__ == "__main__":
    unittest.main()
