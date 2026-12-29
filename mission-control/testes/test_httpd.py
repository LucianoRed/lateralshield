"""Testes do reforço do Apache httpd do Mission Control, com a imagem de verdade.

Conferem as duas formas de instalar: a imagem do Containerfile e a ubi9/php-82
com os arquivos montados, como no manifesto do OpenShift. Os contêineres rodam
com usuário aleatório do grupo 0 e sem capabilities.

Precisam do docker ou do podman. Sem nenhum dos dois os testes são pulados; no
CI (LS_MC_EXIGIR_CONTEINER) a falta é um erro.

    python3 -m unittest discover -s mission-control/testes -v
"""
import http.client
import os
import re
import shutil
import subprocess
import time
import unittest
import uuid
from pathlib import Path

MC = Path(__file__).resolve().parent.parent
DESTINO = "/opt/app-root/etc/conf.d/zz-lateralshield.conf"


def ferramenta():
    for nome in ("docker", "podman"):
        if shutil.which(nome) and subprocess.run([nome, "info"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0:
            return nome
    if os.environ.get("LS_MC_EXIGIR_CONTEINER"):
        raise RuntimeError("os testes do httpd exigem o docker ou o podman em funcionamento")
    return None


CONTEINER = ferramenta()


def cmd(*argumentos, conferir=True):
    r = subprocess.run([CONTEINER] + list(argumentos), stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
    if conferir and r.returncode != 0:
        raise AssertionError("%s %s: %s" % (CONTEINER, " ".join(argumentos), r.stderr))
    return r


class Manifesto(unittest.TestCase):
    def test_deployment_monta_a_configuracao(self):
        base = (MC / "openshift" / "base.yaml").read_text(encoding="utf-8")
        self.assertRegex(base, r"mountPath: %s\n +subPath: zz-lateralshield\.conf\n" % re.escape(DESTINO))
        self.assertRegex(base, r"- name: httpd\n +configMap:\n +name: mission-control-httpd\n")


@unittest.skipUnless(CONTEINER, "docker ou podman não disponível")
class Httpd(unittest.TestCase):
    def iniciar(self, imagem, *opcoes):
        nome = "ls-teste-mc-httpd-" + uuid.uuid4().hex[:8]
        self.addCleanup(cmd, "rm", "-f", "-v", nome, conferir=False)
        cmd("run", "-d", "--name", nome, "-p", "127.0.0.1::8080", "-u", "1234567:0", "--cap-drop", "ALL", "-e", "PHP_CLEAR_ENV=OFF", *opcoes, imagem, "/usr/libexec/s2i/run")
        self.porta = int(cmd("port", nome, "8080/tcp").stdout.splitlines()[0].rsplit(":", 1)[1])
        for _ in range(150):
            try:
                if self.pedir("GET", "/healthz")[0] == 200:
                    return
            except (OSError, http.client.HTTPException):
                pass
            time.sleep(0.2)
        r = cmd("logs", nome, conferir=False)
        self.fail("o Mission Control não respondeu: " + r.stdout + r.stderr)

    def pedir(self, metodo, caminho):
        conexao = http.client.HTTPConnection("127.0.0.1", self.porta, timeout=10)
        try:
            conexao.request(metodo, caminho, headers={"Cookie": "marca=nao-devolver", "Authorization": "Basic bWFyY2E6bWFyY2E="})
            resposta = conexao.getresponse()
            return resposta.status, resposta.getheader("Server"), resposta.read().decode("utf-8", "replace")
        finally:
            conexao.close()

    def conferir(self):
        for caminho in ("/", "/healthz", "/api/estado", "/nao-existe"):
            codigo, servidor, corpo = self.pedir("TRACE", caminho)
            self.assertEqual(codigo, 405, caminho)
            self.assertEqual(servidor, "Apache")
            self.assertNotIn("nao-devolver", corpo)
            self.assertNotIn("bWFyY2E6bWFyY2E=", corpo)
        # O restante continua igual: a página exige autenticação.
        self.assertEqual(self.pedir("GET", "/")[0], 401)

    def test_arquivos_montados_como_no_manifesto(self):
        imagem = re.search(r"image: (\S*/ubi9/php-82\S*)", (MC / "openshift" / "base.yaml").read_text(encoding="utf-8")).group(1)
        self.iniciar(imagem, "-v", "%s:/opt/app-root/src:ro" % (MC / "web"), "-v", "%s:%s:ro" % (MC / "httpd" / "zz-lateralshield.conf", DESTINO))
        self.conferir()

    def test_imagem_do_containerfile(self):
        imagem = "ls-teste-mc-httpd:" + uuid.uuid4().hex[:8]
        self.addCleanup(cmd, "rmi", "-f", imagem, conferir=False)
        cmd("build", "-q", "-t", imagem, "-f", str(MC / "Containerfile"), str(MC))
        self.iniciar(imagem)
        self.conferir()


if __name__ == "__main__":
    unittest.main()
