"""Backend de teste do proxy de emergência.

Faz o papel do JBoss: responde a qualquer requisição com um JSON que mostra o
que chegou (método, caminho, cabeçalhos e corpo), para os testes conferirem o
que o proxy repassou. Não é um JBoss e não reproduz como ele interpreta o
caminho.

Caminhos especiais:
  /_lento?s=N     espera N segundos antes de responder
  /_latin1        página em ISO-8859-1, sem conjunto de caracteres no cabeçalho
  /_erro          resposta 500
  /_eco-ws        aceita a troca de protocolo (101) e devolve os bytes recebidos
"""
import json
import os
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NOME = os.environ.get("BACKEND_NOME", "backend")


class Tratador(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "JBoss-EAP/7"
    sys_version = ""

    def log_message(self, formato, *argumentos):  # silencioso
        pass

    def _responder(self, codigo, corpo, tipo="application/json"):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(corpo)))
        self.send_header("X-Powered-By", "Undertow/1")
        self.send_header("X-Backend", NOME)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(corpo)

    def _tratar(self):
        tamanho = int(self.headers.get("Content-Length") or 0)
        corpo = self.rfile.read(tamanho) if tamanho else b""
        caminho = self.path.split("?", 1)[0]

        if caminho == "/_eco-ws" and self.headers.get("Upgrade", "").lower() == "websocket":
            self.send_response(101, "Switching Protocols")
            self.send_header("Upgrade", "websocket")
            self.send_header("Connection", "Upgrade")
            self.end_headers()
            self.close_connection = True
            while True:
                dados = self.connection.recv(4096)
                if not dados:
                    return
                self.connection.sendall(dados)
        if caminho == "/_lento":
            time.sleep(float(self.path.split("s=", 1)[1]))
        if caminho == "/_latin1":
            self._responder(200, "<p>ação</p>".encode("iso-8859-1"), "text/html")
            return
        resposta = {
            "backend": NOME,
            "metodo": self.command,
            "caminho": self.path,
            "cabecalhos": {k.lower(): v for k, v in self.headers.items()},
            "corpo": corpo.decode("latin-1"),
        }
        self._responder(500 if caminho == "/_erro" else 200, json.dumps(resposta).encode())

    do_GET = do_POST = do_PUT = do_DELETE = do_HEAD = do_OPTIONS = do_PATCH = _tratar


if __name__ == "__main__":
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    ThreadingHTTPServer(("0.0.0.0", porta), Tratador).serve_forever()
