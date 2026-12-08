"""Testes do script de implantação (openshift/ls-proxy.sh) com um "oc" de mentira.

Conferem a lógica do script: o que ele recusa, o que cria, quando troca o
seletor do Service e quando o devolve. Não conferem o OpenShift: o
oc_de_mentira.py só imita as respostas da API.

    python3 -m unittest discover -s proxy-de-emergencia/testes -v
"""
import json
import os
import re
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent.parent
SCRIPT = RAIZ / "proxy-de-emergencia" / "openshift" / "ls-proxy.sh"
ENTRADA = RAIZ / "proxy-de-emergencia" / "imagem" / "ls-proxy"
ANOTACAO = "lateralshield/proxy-seletor-original"
SELETOR_PROXY = {"app.kubernetes.io/instance": "legado", "app.kubernetes.io/name": "ls-proxy"}


def servico(ns, nome, portas=None, seletor=None, **spec):
    corpo = {"type": "ClusterIP", "clusterIP": "192.0.2.10", "selector": seletor if seletor is not None else {"app": nome, "deploymentConfig": nome}}
    corpo["ports"] = portas or [{"port": 8080, "targetPort": 8080, "protocol": "TCP"}]
    corpo.update(spec)
    return {"apiVersion": "v1", "kind": "Service", "metadata": {"name": nome, "namespace": ns}, "spec": corpo}


def rota(ns, nome, para, terminacao=None, porta=None):
    spec = {"host": nome + ".apps.exemplo.com.br", "to": {"kind": "Service", "name": para}}
    if terminacao:
        spec["tls"] = {"termination": terminacao}
    if porta is not None:
        spec["port"] = {"targetPort": porta}
    return {"metadata": {"name": nome, "namespace": ns}, "spec": spec}


class Caso(unittest.TestCase):
    def setUp(self):
        self.pasta = tempfile.TemporaryDirectory()
        self.addCleanup(self.pasta.cleanup)
        base = Path(self.pasta.name)
        (base / "bin").mkdir()
        oc = base / "bin" / "oc"
        oc.write_text('#!/bin/sh\nexec "%s" "%s" "$@"\n' % (sys.executable, AQUI / "oc_de_mentira.py"))
        oc.chmod(oc.stat().st_mode | stat.S_IEXEC)
        self.arquivo = base / "estado.json"
        self.gravar({
            "servicos": {"loja/legado": servico("loja", "legado")},
            "deployments": {},
            "rotas": [rota("loja", "legado", "legado", "edge")],
            "politicas": [],
            "pods": [{"ns": "loja", "nome": "legado-1-abcde", "labels": {"app": "legado", "deploymentConfig": "legado"}}],
            "config": {},
            "registro": [],
        })
        self.env = {
            "PATH": "%s:%s" % (base / "bin", os.environ.get("PATH", "/usr/bin:/bin")),
            "LS_OC_ESTADO": str(self.arquivo),
            # Se o oc de verdade fosse chamado por engano, não encontraria cluster nenhum.
            "KUBECONFIG": "/nao/existe",
            "HOME": self.pasta.name,
            "LS_PROXY_ESPERA_REVERSAO": "0",
        }

    def gravar(self, estado):
        self.arquivo.write_text(json.dumps(estado))

    def estado(self):
        return json.loads(self.arquivo.read_text())

    def mudar(self, funcao):
        estado = self.estado()
        funcao(estado)
        self.gravar(estado)

    def rodar(self, *argumentos):
        r = subprocess.run(["bash", str(SCRIPT)] + list(argumentos), env=self.env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True, timeout=120)
        return r.returncode, r.stdout + r.stderr

    def legado(self):
        return self.estado()["servicos"]["loja/legado"]


class Aplicar(Caso):
    def test_caminho_feliz(self):
        codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 0, saida)
        estado = self.estado()
        svc = estado["servicos"]["loja/legado"]
        self.assertEqual(svc["spec"]["selector"], SELETOR_PROXY)
        self.assertEqual(json.loads(svc["metadata"]["annotations"][ANOTACAO]), {"app": "legado", "deploymentConfig": "legado"})
        # A porta do Service não muda: só o seletor.
        self.assertEqual(svc["spec"]["ports"], [{"port": 8080, "targetPort": 8080, "protocol": "TCP"}])

        origem = estado["servicos"]["loja/ls-origem-legado"]["spec"]
        self.assertEqual(origem["selector"], {"app": "legado", "deploymentConfig": "legado"})
        self.assertEqual(origem["sessionAffinity"], "ClientIP")
        self.assertEqual(origem["ports"], [{"name": "http", "protocol": "TCP", "port": 8080, "targetPort": 8080}])

        proxy = estado["deployments"]["loja/ls-proxy-legado"]["spec"]
        pod = proxy["template"]["spec"]
        conteiner = pod["containers"][0]
        self.assertEqual(proxy["replicas"], 2)
        self.assertEqual(proxy["strategy"]["rollingUpdate"]["maxUnavailable"], 0)
        self.assertEqual(proxy["template"]["metadata"]["labels"]["app.kubernetes.io/name"], "ls-proxy")
        self.assertEqual({v["name"]: v["value"] for v in conteiner["env"]}, {"LS_PROXY_BACKEND": "http://ls-origem-legado:8080", "LS_PROXY_PORTA": "8080", "LS_PROXY_MODO": "bloquear"})
        self.assertEqual(conteiner["ports"], [{"name": "http", "containerPort": 8080, "protocol": "TCP"}])
        # O que o perfil restrito de admissão exige, e mais a raiz somente leitura.
        self.assertIs(pod["securityContext"]["runAsNonRoot"], True)
        self.assertEqual(pod["securityContext"]["seccompProfile"], {"type": "RuntimeDefault"})
        self.assertIs(pod["automountServiceAccountToken"], False)
        self.assertEqual(conteiner["securityContext"], {"allowPrivilegeEscalation": False, "readOnlyRootFilesystem": True, "capabilities": {"drop": ["ALL"]}})
        self.assertIn("limits", conteiner["resources"])

    def test_a_imagem_padrao_leva_a_versao_do_script_de_entrada(self):
        versao = re.search(r'^LS_PROXY_VERSAO="([0-9.]+)"$', ENTRADA.read_text(), re.M).group(1)
        self.rodar("aplicar", "-n", "loja", "-s", "legado")
        imagem = self.estado()["deployments"]["loja/ls-proxy-legado"]["spec"]["template"]["spec"]["containers"][0]["image"]
        self.assertEqual(imagem, "quay.io/ricardi/proxy-de-emergencia:" + versao)

    def test_opcoes(self):
        self.env["LS_PROXY_IMAGEM"] = "registro.exemplo.com.br/seguranca/proxy:1"
        codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado", "--modo", "observar", "--caminhos-extras", "/app/admin,/x", "--replicas", "3", "--sem-afinidade")
        self.assertEqual(codigo, 0, saida)
        estado = self.estado()
        conteiner = estado["deployments"]["loja/ls-proxy-legado"]["spec"]["template"]["spec"]["containers"][0]
        variaveis = {v["name"]: v["value"] for v in conteiner["env"]}
        self.assertEqual(conteiner["image"], "registro.exemplo.com.br/seguranca/proxy:1")
        self.assertEqual(variaveis["LS_PROXY_MODO"], "observar")
        self.assertEqual(variaveis["LS_PROXY_CAMINHOS_EXTRAS"], "/app/admin,/x")
        self.assertEqual(estado["deployments"]["loja/ls-proxy-legado"]["spec"]["replicas"], 3)
        self.assertEqual(estado["servicos"]["loja/ls-origem-legado"]["spec"]["sessionAffinity"], "None")

    def test_simular_nao_altera_nada(self):
        codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado", "--simular")
        self.assertEqual(codigo, 0, saida)
        self.assertEqual(self.estado()["registro"], [])
        manifesto = json.loads(saida[saida.index("{\n"):saida.index("\n}\n") + 2])
        self.assertEqual([i["kind"] for i in manifesto["items"]], ["Service", "Deployment"])

    def test_pods_do_proxy_nao_ficam_prontos(self):
        self.mudar(lambda e: e["config"].update(pods_prontos=False))
        codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 1)
        self.assertIn("Nada foi desviado", saida)
        self.assertEqual(self.legado()["spec"]["selector"], {"app": "legado", "deploymentConfig": "legado"})
        self.assertNotIn("annotations", self.legado()["metadata"])

    def test_proxy_nao_alcanca_o_backend(self):
        for resposta in ("503", "502", "000", ""):
            with self.subTest(resposta=resposta):
                self.mudar(lambda e: e["config"].update(codigo_proxy=resposta))
                codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado")
                self.assertEqual(codigo, 1)
                self.assertIn("não alcançou o JBoss", saida)
                self.assertEqual(self.legado()["spec"]["selector"], {"app": "legado", "deploymentConfig": "legado"})
                self.assertFalse([c for c in self.estado()["registro"] if "patch" in c or "annotate" in c])

    def test_service_nao_responde_pelo_proxy_e_o_seletor_volta(self):
        self.mudar(lambda e: e["config"].update(codigo_servico="503"))
        codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 1)
        self.assertIn("O seletor original foi devolvido", saida)
        self.assertEqual(self.legado()["spec"]["selector"], {"app": "legado", "deploymentConfig": "legado"})
        self.assertEqual(self.legado()["metadata"]["annotations"], {})

    def test_aplicar_duas_vezes_preserva_o_seletor_original(self):
        self.assertEqual(self.rodar("aplicar", "-n", "loja", "-s", "legado")[0], 0)
        codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado", "--modo", "observar")
        self.assertEqual(codigo, 0, saida)
        self.assertIn("já aponta para o proxy", saida)
        self.assertEqual(json.loads(self.legado()["metadata"]["annotations"][ANOTACAO]), {"app": "legado", "deploymentConfig": "legado"})
        self.assertEqual(self.estado()["servicos"]["loja/ls-origem-legado"]["spec"]["selector"], {"app": "legado", "deploymentConfig": "legado"})
        self.assertEqual(self.legado()["spec"]["selector"], SELETOR_PROXY)

    def test_avisos(self):
        def preparar(e):
            e["pods"].append({"ns": "loja", "nome": "legado-1-fghij", "labels": {"app": "legado", "deploymentConfig": "legado"}})
            e["politicas"] = [
                {"metadata": {"name": "todos", "namespace": "loja"}, "spec": {"podSelector": {}}},
                {"metadata": {"name": "so-o-jboss", "namespace": "loja"}, "spec": {"podSelector": {"matchLabels": {"app": "legado"}}}},
            ]
        self.mudar(preparar)
        codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 0, saida)
        self.assertIn("AVISO: o JBoss tem 2 pods", saida)
        self.assertIn("AVISO: há NetworkPolicy para pods específicos ( so-o-jboss )", saida)


class Recusas(Caso):
    def recusa(self, trecho, *argumentos):
        codigo, saida = self.rodar("aplicar", *argumentos)
        self.assertEqual(codigo, 1, saida)
        self.assertIn(trecho, saida)
        self.assertEqual(self.estado()["registro"], [])

    def test_namespaces_da_plataforma(self):
        for ns in ("default", "openshift", "openshift-console", "kube-system"):
            with self.subTest(ns=ns):
                self.recusa("namespace da plataforma", "-n", ns, "-s", "legado")

    def test_service_inexistente(self):
        self.recusa("não foi possível ler o Service", "-n", "loja", "-s", "outro")

    def test_tipos_de_service(self):
        self.mudar(lambda e: e["servicos"].update({
            "loja/ping": servico("loja", "ping", clusterIP="None"),
            "loja/externo": servico("loja", "externo", seletor={}, type="ExternalName"),
            "loja/sem-seletor": servico("loja", "sem-seletor", seletor={}),
            "loja/udp": servico("loja", "udp", portas=[{"port": 53, "targetPort": 5353, "protocol": "UDP"}]),
            "loja/baixa": servico("loja", "baixa", portas=[{"port": 80, "targetPort": 80, "protocol": "TCP"}]),
        }))
        self.recusa("headless", "-n", "loja", "-s", "ping")
        self.recusa("ExternalName", "-n", "loja", "-s", "externo")
        self.recusa("não tem seletor", "-n", "loja", "-s", "sem-seletor")
        self.recusa("não é TCP", "-n", "loja", "-s", "udp")
        self.recusa("menor que 1024", "-n", "loja", "-s", "baixa")
        self.recusa("criado pelo próprio proxy", "-n", "loja", "-s", "ls-origem-legado")

    def test_rota_com_tls_ate_o_pod(self):
        for terminacao in ("passthrough", "reencrypt"):
            with self.subTest(terminacao=terminacao):
                self.mudar(lambda e: e.update(rotas=[rota("loja", "legado", "legado", terminacao)]))
                self.recusa("o TLS vai até o pod", "-n", "loja", "-s", "legado")

    def test_seletor_em_formato_antigo(self):
        self.mudar(lambda e: e["config"].update(oc_antigo=True))
        self.recusa("seletor em formato inesperado", "-n", "loja", "-s", "legado")

    def test_argumentos_invalidos(self):
        casos = (
            ("aplicar", "-n", "loja"), ("aplicar", "-n", "Loja;id", "-s", "legado"), ("aplicar", "-n", "loja", "-s", "legado", "--modo", "desligar"),
            ("aplicar", "-n", "loja", "-s", "legado", "--imagem", "img\"x"), ("aplicar", "-n", "loja", "-s", "legado", "--caminhos-extras", '/a","x":"y'),
            ("aplicar", "-n", "loja", "-s", "legado", "--replicas", "0"), ("aplicar", "-n", "loja", "-s", "legado", "-f", "x"), ("outro",), ("aplicar", "-n"),
        )
        for argumentos in casos:
            with self.subTest(argumentos=argumentos):
                codigo, _ = self.rodar(*argumentos)
                self.assertEqual(codigo, 2)
                self.assertEqual(self.estado()["registro"], [])


class Portas(Caso):
    def setUp(self):
        super().setUp()
        portas = [
            {"name": "8080-tcp", "port": 80, "targetPort": "http", "protocol": "TCP"},
            {"name": "8443-tcp", "port": 8443, "targetPort": 8443, "protocol": "TCP"},
            {"name": "8778-tcp", "port": 8778, "targetPort": 8778, "protocol": "TCP"},
        ]
        self.mudar(lambda e: e["servicos"].update({"loja/legado": servico("loja", "legado", portas=portas)}))

    def conferir_porta_por_nome(self):
        estado = self.estado()
        conteiner = estado["deployments"]["loja/ls-proxy-legado"]["spec"]["template"]["spec"]["containers"][0]
        # O Service aponta para a porta "http" dos pods: o proxy declara o mesmo nome.
        self.assertEqual(conteiner["ports"], [{"name": "http", "containerPort": 8080, "protocol": "TCP"}])
        self.assertEqual(conteiner["env"][0]["value"], "http://ls-origem-legado:80")
        self.assertEqual(estado["servicos"]["loja/ls-origem-legado"]["spec"]["ports"], [{"name": "http", "protocol": "TCP", "port": 80, "targetPort": "http"}])

    def test_varias_portas_sem_rota_exige_a_porta(self):
        self.mudar(lambda e: e.update(rotas=[]))
        codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 1)
        self.assertIn("tem 3 portas", saida)
        self.assertEqual(self.estado()["registro"], [])

    def test_porta_informada_por_numero_ou_nome(self):
        for porta in ("80", "8080-tcp"):
            with self.subTest(porta=porta):
                self.mudar(lambda e: e.update(rotas=[], deployments={}))
                codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado", "-p", porta)
                self.assertEqual(codigo, 0, saida)
                self.assertIn("as demais deixam de responder", saida)
                self.conferir_porta_por_nome()

    def test_porta_vem_da_rota(self):
        for alvo in ("8080-tcp", "http"):
            with self.subTest(alvo=alvo):
                self.mudar(lambda e: e.update(rotas=[rota("loja", "legado", "legado", "edge", alvo)], deployments={}))
                codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado")
                self.assertEqual(codigo, 0, saida)
                self.conferir_porta_por_nome()

    def test_porta_inexistente(self):
        codigo, saida = self.rodar("aplicar", "-n", "loja", "-s", "legado", "-p", "9999")
        self.assertEqual(codigo, 1)
        self.assertIn("não encontrada", saida)


class Reverter(Caso):
    def test_devolve_o_seletor_e_remove_o_que_foi_criado(self):
        self.assertEqual(self.rodar("aplicar", "-n", "loja", "-s", "legado")[0], 0)
        codigo, saida = self.rodar("reverter", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 0, saida)
        estado = self.estado()
        self.assertEqual(self.legado()["spec"]["selector"], {"app": "legado", "deploymentConfig": "legado"})
        self.assertEqual(self.legado()["metadata"]["annotations"], {})
        self.assertEqual(list(estado["servicos"]), ["loja/legado"])
        self.assertEqual(estado["deployments"], {})
        # O seletor volta antes de o proxy ser removido.
        ordem = [c.split()[2] for c in estado["registro"]]
        self.assertLess(len(ordem) - 1 - ordem[::-1].index("patch"), ordem.index("delete"))

    def test_sem_a_anotacao_usa_o_service_de_origem(self):
        self.assertEqual(self.rodar("aplicar", "-n", "loja", "-s", "legado")[0], 0)
        self.mudar(lambda e: e["servicos"]["loja/legado"]["metadata"].update(annotations={}))
        codigo, saida = self.rodar("reverter", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 0, saida)
        self.assertEqual(self.legado()["spec"]["selector"], {"app": "legado", "deploymentConfig": "legado"})

    def test_sem_o_seletor_original_nao_altera_nada(self):
        self.assertEqual(self.rodar("aplicar", "-n", "loja", "-s", "legado")[0], 0)

        def apagar(e):
            e["servicos"]["loja/legado"]["metadata"]["annotations"] = {}
            del e["servicos"]["loja/ls-origem-legado"]
            e["registro"] = []
        self.mudar(apagar)
        codigo, saida = self.rodar("reverter", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 1)
        self.assertIn("Nada foi alterado", saida)
        self.assertEqual(self.estado()["registro"], [])

    def test_falha_ao_devolver_o_seletor_nao_remove_o_proxy(self):
        self.assertEqual(self.rodar("aplicar", "-n", "loja", "-s", "legado")[0], 0)
        self.mudar(lambda e: e["config"].update(patch_falha=True))
        codigo, saida = self.rodar("reverter", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 1)
        self.assertIn("Nada foi removido", saida)
        self.assertIn("loja/ls-proxy-legado", self.estado()["deployments"])

    def test_service_que_nao_aponta_para_o_proxy_so_limpa(self):
        self.mudar(lambda e: e["config"].update(codigo_proxy="503"))
        self.assertEqual(self.rodar("aplicar", "-n", "loja", "-s", "legado")[0], 1)
        self.assertIn("loja/ls-proxy-legado", self.estado()["deployments"])
        codigo, saida = self.rodar("reverter", "-n", "loja", "-s", "legado")
        self.assertEqual(codigo, 0, saida)
        self.assertEqual(self.estado()["deployments"], {})
        self.assertFalse([c for c in self.estado()["registro"] if "patch" in c])

    def test_simular(self):
        self.assertEqual(self.rodar("aplicar", "-n", "loja", "-s", "legado")[0], 0)
        self.mudar(lambda e: e.update(registro=[]))
        codigo, saida = self.rodar("reverter", "-n", "loja", "-s", "legado", "--simular")
        self.assertEqual(codigo, 0, saida)
        self.assertEqual(self.estado()["registro"], [])
        self.assertIn('"value":{"app":"legado","deploymentConfig":"legado"}', saida)


class LoteESituacao(Caso):
    def setUp(self):
        super().setUp()

        def preparar(e):
            for nome in ("a", "b", "c"):
                e["servicos"]["loja/" + nome] = servico("loja", nome)
                e["pods"].append({"ns": "loja", "nome": nome + "-1", "labels": {"app": nome, "deploymentConfig": nome}})
            e["servicos"]["loja/ping"] = servico("loja", "ping", clusterIP="None")
        self.mudar(preparar)
        self.lista = Path(self.pasta.name) / "alvos.txt"
        self.lista.write_text("# namespace service [porta]\nloja a\nloja b 8080\n\nloja c   # comentário\nloja ping\nloja nao-existe\nso-o-namespace\n")

    def test_lote_em_paralelo(self):
        for paralelo in ("1", "4"):
            with self.subTest(paralelo=paralelo):
                self.rodar("reverter", "-f", str(self.lista))
                codigo, saida = self.rodar("aplicar", "-f", str(self.lista), "--paralelo", paralelo)
                self.assertEqual(codigo, 1, saida)
                self.assertIn("Resumo: 6 alvos, 3 concluídos, 3 com erro", saida)
                for nome in ("a", "b", "c"):
                    self.assertEqual(self.estado()["servicos"]["loja/" + nome]["spec"]["selector"]["app.kubernetes.io/name"], "ls-proxy")
                # A saída sai na ordem do arquivo, mesmo em paralelo.
                posicoes = [saida.index("[loja/%s]" % n) for n in ("a", "b", "c", "ping", "nao-existe")]
                self.assertEqual(posicoes, sorted(posicoes))

    def test_reverter_em_lote(self):
        self.rodar("aplicar", "-f", str(self.lista), "--paralelo", "3")
        self.lista.write_text("loja a\nloja b\nloja c\n")
        codigo, saida = self.rodar("reverter", "-f", str(self.lista), "--paralelo", "3")
        self.assertEqual(codigo, 0, saida)
        self.assertIn("Resumo: 3 alvos, 3 concluídos, 0 com erro", saida)
        for nome in ("a", "b", "c"):
            self.assertEqual(self.estado()["servicos"]["loja/" + nome]["spec"]["selector"], {"app": nome, "deploymentConfig": nome})
        self.assertEqual(self.estado()["deployments"], {})

    def test_situacao(self):
        self.rodar("aplicar", "-n", "loja", "-s", "a", "--modo", "observar")
        self.rodar("aplicar", "-n", "loja", "-s", "b")
        # O seletor de "b" é devolvido por fora, como faria um operador.
        self.mudar(lambda e: e["servicos"]["loja/b"]["spec"].update(selector={"app": "b"}))
        codigo, saida = self.rodar("situacao")
        self.assertEqual(codigo, 0, saida)
        linhas = {l.split()[1]: l.split() for l in saida.splitlines() if l.startswith("loja ")}
        self.assertEqual(linhas["a"][2:5], ["sim", "2/2", "observar"])
        self.assertEqual(linhas["b"][2:5], ["NAO", "2/2", "bloquear"])

    def test_descobrir(self):
        self.mudar(lambda e: e.update(rotas=[
            rota("loja", "a", "a", "edge"), rota("loja", "a-outra", "a"), rota("loja", "c", "c", "passthrough"),
            rota("openshift-console", "console", "console", "reencrypt"), rota("vendas", "b", "b"),
        ]))
        codigo, saida = self.rodar("descobrir")
        self.assertEqual(codigo, 0, saida)
        alvos = [l.split("#")[0].split() for l in saida.splitlines() if l and not l.startswith("#")]
        self.assertEqual(alvos, [["loja", "a"], ["vendas", "b"]])
        self.assertIn("# sem suporte (rota passthrough, TLS até o pod): loja c", saida)
        self.assertNotIn("openshift-console", saida)

    def test_descobrir_sem_rotas_no_cluster(self):
        self.mudar(lambda e: e["config"].update(tem_rotas=False))
        codigo, saida = self.rodar("descobrir")
        self.assertEqual(codigo, 2)
        self.assertIn("precisa de um cluster OpenShift", saida)


if __name__ == "__main__":
    unittest.main()
