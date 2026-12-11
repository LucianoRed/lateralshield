# Catálogo de controles

O catálogo reúne os controles do LateralShield para tecnologias Red Hat. Cada controle é um arquivo Markdown com cabeçalho de metadados e as seções definidas na [metodologia](../docs/metodologia.md).

**[Ver o índice completo](INDICE.md)** (gerado por `python3 scripts/catalogo.py`).

## Organização

| Pasta | Tecnologia | Prefixo |
|---|---|---|
| [openshift/](openshift/) | Red Hat OpenShift | `LS-OCP-` |
| [rhel/](rhel/) | Red Hat Enterprise Linux | `LS-RHEL-` |
| [jboss-eap/](jboss-eap/) | Red Hat JBoss EAP | `LS-JBOSS-` |
| [aap/](aap/) | Red Hat Ansible Automation Platform | `LS-AAP-` |
| [geral/](geral/) | Geral: controles que valem para aplicações de qualquer tecnologia nos ambientes Red Hat | `LS-GER-` |

## Metadados

| Campo | Valores |
|---|---|
| `id` | Prefixo da tecnologia e número sequencial, igual ao início do nome do arquivo |
| `titulo` | Título curto |
| `tecnologia` | `openshift`, `rhel`, `jboss-eap`, `aap`, `geral` |
| `pilar` | `prevenir`, `conter`, `detectar` |
| `beneficio` | `alto`, `medio`, `baixo`: quanto o controle protege. Quanto maior, melhor |
| `impacto` | `baixo`, `medio`, `alto`: o que a implantação pode quebrar ou mudar na rotina. Quanto menor, melhor |
| `esforco` | `baixo`, `medio`, `alto`: trabalho de implantar e manter. Quanto menor, melhor |
| `justificativa` | Só nos controles opcionais, de benefício alto e impacto ou esforço alto: quando o controle vale a pena. Ver [controles opcionais](../docs/metodologia.md#controles-opcionais) |
| `versoes` | Texto livre com as versões aplicáveis |
| `status` | `rascunho`, `validado`, `em-producao` |

A prioridade sai do benefício e do custo de implantação, que é a pior nota entre impacto e esforço. As definições estão no [filtro 80/20 da metodologia](../docs/metodologia.md#filtro-8020).

Para propor um controle, copie [_MODELO.md](_MODELO.md) e siga o [guia de contribuição](../CONTRIBUTING.md).
