# Mitigação imediata

Prevenir, conter e detectar tratam da configuração do ambiente, que muda devagar. O quarto pilar, **Mitigar**, trata do que muda toda semana: as falhas críticas que a Red Hat acabou de publicar. A pergunta que ele responde é: **qual falha crítica recém-publicada ainda está aberta neste ambiente?**

Três diferenças em relação aos outros pilares:

- **Não é feito de controles.** O conteúdo é uma lista de CVEs, sem identificador `LS-…`, status ou validador. Cada CVE entra, é tratada e sai.
- **A lista é viva.** Ela é gerada a partir da fonte oficial da Red Hat e envelhece em dias. Uma lista antiga dá falsa tranquilidade.
- **O resultado não entra no nível de proteção.** O nível do [Mission Control](../mission-control/README.md) continua medindo só a cobertura dos controles do catálogo.

## O critério

Uma CVE entra na lista quando atende, ao mesmo tempo, às quatro condições:

| Condição | Valor | Por quê |
|---|---|---|
| Fonte | Publicada pela Red Hat, com a nota dada pela Red Hat | A nota da Red Hat considera como o componente é compilado e usado nos produtos dela, e pode ser diferente da nota de outras bases |
| Idade | Publicada nos últimos 60 dias | Janela escolhida pelo projeto: recente o bastante para a correção ainda faltar em muitos ambientes |
| Gravidade | Nota CVSS v3 igual ou superior a 9,5 | Mantém a lista curta o bastante para ser tratada inteira |
| Escopo | Afeta RHEL, OpenShift Container Platform, JBoss EAP (incluindo o JBoss Core Services) ou Ansible Automation Platform | São as tecnologias do projeto |

O corte é estreito de propósito, pelo mesmo princípio 80/20 do catálogo: poucas falhas, as mais graves, tratadas sem exceção. Ele **não substitui** o processo regular de atualização nem a gestão de vulnerabilidades do ambiente. Falhas com nota menor, falhas mais antigas e software de outros fornecedores continuam precisando de correção pelo processo normal.

## A lista

A lista atual está em [cves-criticas.md](cves-criticas.md), com a data em que foi gerada, os produtos afetados e os advisories de correção. Ela é gerada por `scripts/cves_criticas.py`, que consulta a API pública Red Hat Security Data, e nunca é editada à mão.

Uma CVE pode aparecer com mais de uma situação, uma por produto:

| Situação | O que significa |
|---|---|
| Correção publicada | Existe um advisory com a correção para aquele produto |
| Afetado, sem correção publicada | A Red Hat confirma que o produto é afetado e a correção ainda não saiu |
| Em investigação | A Red Hat ainda está avaliando se o produto é afetado |
| Correção adiada, Sem correção prevista | A Red Hat não planeja corrigir aquele produto agora |
| Fora do escopo de suporte | O produto está em uma fase do ciclo de vida que não recebe essa correção |

As três últimas situações são as mais importantes para ambientes legados: a falha existe e a correção não virá por atualização. O caminho é a mitigação, descrita abaixo, ou a migração.

## Como usar

Para cada CVE da lista:

1. **O ambiente tem o produto e o componente?** Se não tem, registre "não se aplica", com a evidência. Não ter o pacote instalado é uma evidência; "achamos que não usamos" não é.
2. **Há correção publicada para a versão em uso?** Aplique, em homologação e depois em produção, pelo procedimento de atualização do produto.
3. **Não há correção, ou ela não pode ser aplicada agora?** Aplique a mitigação indicada pela Red Hat na página da CVE e reduza o alcance com os controles do catálogo. Registre "mitigado": a falha continua lá.
4. **Registre** a situação, o responsável e o prazo no Mission Control, na seção "Mitigação imediata". Os filtros por tecnologia, situação, correção e componente ajudam a dividir a lista entre as equipes.

| Situação no ambiente | Quando usar |
|---|---|
| Não avaliado | Ninguém verificou ainda |
| Exposto | O ambiente é afetado e não há correção nem mitigação aplicada |
| Mitigado | Há uma medida de contorno aplicada, e a correção definitiva ainda falta |
| Corrigido | A correção foi aplicada e conferida |
| Não se aplica | O ambiente não tem o produto, a versão ou o componente afetado |

O prazo de cada correção é decisão da organização. O que o pilar exige é que nenhuma CVE da lista fique sem situação, sem responsável e sem data.

Quanto esse prazo pode ser curto depende do que existe antes da CVE aparecer. Três controles do catálogo tratam disso, para que a correção chegue à produção em horas, e não em dias: [LS-OCP-014](../catalogo/openshift/LS-OCP-014-imagens-reconstruidas-quando-a-base-e-corrigida.md) reconstrói as imagens das aplicações quando a imagem base é corrigida, [LS-JBOSS-008](../catalogo/jboss-eap/LS-JBOSS-008-atualizacao-automatizada-e-ensaiada.md) atualiza o JBoss EAP em rodízio e [LS-RHEL-013](../catalogo/rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md) mantém pronta e ensaiada a correção de emergência dos servidores RHEL.

Uma CVE que sai da janela de 60 dias sem estar corrigida não deixa de ser um risco. O Mission Control continua mostrando o registro dela, e o lugar de acompanhá-la passa a ser o plano de ação.

## Como verificar em cada tecnologia

Todos os comandos abaixo são somente de leitura.

| Tecnologia | Como saber se o ambiente é afetado | Como a correção chega |
|---|---|---|
| RHEL | `dnf updateinfo list --cve CVE-AAAA-NNNNN` lista as atualizações pendentes que corrigem a CVE. Saída vazia indica que o pacote não está instalado ou já está corrigido | `dnf upgrade --cve CVE-AAAA-NNNNN`, seguido do reinício do serviço ou do servidor quando o componente exigir |
| OpenShift | `oc get clusterversion` mostra a versão do cluster. Compare com a versão corrigida informada no advisory | Atualização do cluster para uma versão que inclua a correção. `oc adm upgrade`, sem argumentos, mostra as atualizações disponíveis |
| JBoss EAP | Compare a versão e o nível de atualização da instalação com os informados no advisory. Em instalações por pacote RPM, o `dnf updateinfo` acima também se aplica | Atualização do EAP pelo método da instalação: pacotes RPM ou a ferramenta de atualização do produto |
| Ansible Automation Platform | Compare a versão instalada da plataforma com a do advisory | Atualização da plataforma para a versão de manutenção que inclui a correção |

No RHEL 7, o comando equivalente é `yum updateinfo list --cve`. Nos produtos em que a tabela não traz um comando, a página da CVE e o advisory são a referência: eles informam a versão corrigida de cada produto.

## Quando não há correção

- **Leia a página da CVE no portal da Red Hat.** Quando existe uma medida de contorno, ela está descrita ali. Não aplique contornos de outras fontes sem conferir com essa página.
- **Reduza o alcance com o que o catálogo já oferece.** Uma falha em uma aplicação web pode ser filtrada no proxy ([LS-GER-002](../catalogo/geral/LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md)). Um servidor que não pode ser corrigido pode ter a entrada e a saída limitadas ([LS-RHEL-008](../catalogo/rhel/LS-RHEL-008-firewalld-somente-o-necessario.md), [LS-JBOSS-002](../catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md)), e um pod pode ser isolado por `NetworkPolicy` ([LS-OCP-002](../catalogo/openshift/LS-OCP-002-networkpolicy-negacao-padrao.md)).
- **Garanta que a tentativa seja vista.** Os logs do componente afetado precisam chegar ao destino central ([LS-RHEL-002](../catalogo/rhel/LS-RHEL-002-syslog-central.md)).
- **Dê prazo à mitigação.** Medida de contorno sem data de revisão vira configuração permanente na frente de um sistema que continua vulnerável.

Se a falha já está sendo explorada no ambiente, o assunto deixa de ser mitigação: siga o [guia de crise](guia-de-crise.md) e as [recomendações gerais para incidentes](recomendacoes-para-incidentes.md).

## Como a lista é atualizada

**No Mission Control, sozinha.** O painel consulta a API pública da Red Hat uma vez por dia, quando alguém o abre, e também pelo botão **Consultar a Red Hat agora**, na seção "Mitigação imediata". Não é preciso aplicar o manifesto de novo. Em um ambiente sem acesso à internet, salve a lista em arquivo em outro Mission Control e use **Importar arquivo**. Os detalhes estão no [README do Mission Control](../mission-control/README.md#lista-de-cves).

**Neste repositório**, a lista de [cves-criticas.md](cves-criticas.md) é a que uma instalação nova traz de início:

```bash
python3 scripts/cves_criticas.py      # consulta a API da Red Hat e regenera docs/cves-criticas.md
python3 scripts/mission_control.py    # leva a lista para o manifesto do Mission Control
```

O workflow `.github/workflows/cves-criticas.yml` roda os dois comandos todos os dias e grava o resultado quando a lista muda, ou uma vez por semana para renovar a data. Nenhuma instalação depende dele para se atualizar.

As duas consultas usam o mesmo critério e só a API pública, sem credenciais, e não enviam nenhuma informação do ambiente.

## O que este pilar não é

- **Não é um scanner.** A lista diz quais falhas críticas existem nos produtos, e não quais servidores do ambiente estão afetados. Essa verificação é feita por quem opera o ambiente, com os comandos acima.
- **Não é uma garantia.** Uma CVE marcada como corrigida reflete o que foi registrado, e não um teste.
- **Não cobre tudo.** Falhas graves com nota abaixo do corte, ou em componentes fora das quatro tecnologias, não aparecem.

## Referências

- [Red Hat Security Data API — CVE](https://docs.redhat.com/en/documentation/red_hat_security_data_api/1.0/html/red_hat_security_data_api/cve)
- [Red Hat — classificação de gravidade das falhas de segurança](https://access.redhat.com/security/updates/classification)
- [Documentação do RHEL 9 — Managing and monitoring security updates](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html-single/managing_and_monitoring_security_updates/index)
- Documentação do OpenShift Container Platform: *Updating clusters*.
- [Metodologia do LateralShield](metodologia.md)
