# Automação

Playbooks e roles Ansible para avaliar e aplicar controles do LateralShield em tecnologias Red Hat. Funcionam com `ansible-core` na linha de comando e como projeto no Ansible Automation Platform.

Execute os comandos a partir desta pasta (`automacao/`).

## Avaliação (somente leitura)

Os playbooks de avaliação não alteram os sistemas. Para cada controle, informam se o ambiente está exposto.

| Playbook | Controles | Alvo |
|---|---|---|
| `playbooks/avaliar_rhel_jboss.yml` | LS-RHEL-001, LS-RHEL-002, LS-JBOSS-001, LS-JBOSS-002, LS-JBOSS-003, LS-JBOSS-004, LS-JBOSS-005, LS-AAP-001 | Hosts RHEL, com ou sem JBoss EAP |
| `playbooks/avaliar_openshift.yml` | LS-OCP-001, LS-OCP-002, LS-OCP-003 | Cluster OpenShift, via `oc` autenticado |

```bash
ansible-playbook -i inventario/meu-inventario.yml playbooks/avaliar_rhel_jboss.yml

ansible-playbook playbooks/avaliar_openshift.yml -e ls_ocp_api_int=api-int.cluster.exemplo.com.br
```

O teste do LS-OCP-001 mede a exposição **a partir do host que executa o playbook**. Rode de um host que não seja nó do cluster, em cada rede que interessa.

## Aplicação

| Playbook | Controle | Observações |
|---|---|---|
| `playbooks/aplicar_jboss_egress.yml` | [LS-JBOSS-002](../catalogo/jboss-eap/LS-JBOSS-002-egress-por-usuario.md) | RHEL 8 e 9. Começa em modo de auditoria |
| `playbooks/aplicar_rhel_correcao.yml` | [LS-RHEL-013](../catalogo/rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md) e, nas instalações por RPM, [LS-JBOSS-008](../catalogo/jboss-eap/LS-JBOSS-008-atualizacao-automatizada-e-ensaiada.md) | RHEL 8 e 9. Começa em modo de observação, que só lista o que seria aplicado. Aplica em rodízio e para na primeira falha |

Sequência recomendada para o LS-JBOSS-002:

```bash
# 1. Auditoria: registra as conexões fora da lista, sem bloquear
ansible-playbook -i inventario/meu-inventario.yml playbooks/aplicar_jboss_egress.yml

# 2. Depois de completar a lista de destinos a partir dos logs: bloqueio
ansible-playbook -i inventario/meu-inventario.yml playbooks/aplicar_jboss_egress.yml \
  -e ls_jboss_egress_modo=bloquear

# Reversão
ansible-playbook -i inventario/meu-inventario.yml playbooks/aplicar_jboss_egress.yml \
  -e ls_jboss_egress_estado=ausente
```

As variáveis estão documentadas em [roles/jboss_egress/defaults/main.yml](roles/jboss_egress/defaults/main.yml) e exemplificadas em [inventario/exemplo.yml](inventario/exemplo.yml).

Sequência recomendada para o LS-RHEL-013, com o advisory da página da CVE no portal da Red Hat:

```bash
# 1. Observação: lista, em cada servidor, os pacotes que o advisory traria
ansible-playbook -i inventario/meu-inventario.yml playbooks/aplicar_rhel_correcao.yml \
  -e '{"ls_rhel_correcao_advisories": ["RHSA-AAAA:NNNN"]}'

# 2. Aplicação em rodízio (um servidor, depois 10% e 25% por vez), conferindo os serviços
ansible-playbook -i inventario/meu-inventario.yml playbooks/aplicar_rhel_correcao.yml \
  -e ls_rhel_correcao_modo=aplicar \
  -e '{"ls_rhel_correcao_advisories": ["RHSA-AAAA:NNNN"], "ls_rhel_correcao_servicos": ["httpd.service"]}'

# Reversão: desfaz a transação do dnf registrada pela última aplicação
ansible-playbook -i inventario/meu-inventario.yml playbooks/aplicar_rhel_correcao.yml \
  -e ls_rhel_correcao_modo=desfazer
```

As variáveis estão documentadas em [roles/rhel_correcao/defaults/main.yml](roles/rhel_correcao/defaults/main.yml). O grupo padrão é `rhel`; outro grupo entra com `-e ls_rhel_correcao_alvo=<grupo>`, e os lotes com `-e '{"ls_rhel_correcao_lotes": [1, "50%"]}'`.

## Estado

A automação foi verificada com `ansible-playbook --syntax-check`, `ansible-lint` e `yamllint`. Na role `rhel_correcao`, as expressões que montam o filtro do `dnf`, leem o número da transação e validam os advisories foram conferidas à parte; a execução contra um RHEL não. **Ainda não foi executada contra hosts reais** — faz parte da validação em laboratório prevista no [roadmap](../docs/roadmap.md). Use primeiro em ambiente de teste.
