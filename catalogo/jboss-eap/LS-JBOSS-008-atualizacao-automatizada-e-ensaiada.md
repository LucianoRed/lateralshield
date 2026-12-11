---
id: LS-JBOSS-008
titulo: Atualizar o JBoss EAP por procedimento automatizado e ensaiado, uma instância por vez
tecnologia: jboss-eap
pilar: prevenir
beneficio: alto
impacto: medio
esforco: medio
versoes: JBoss EAP 7.4 e 8.x em RHEL 8 e 9, instalados por ZIP, pelo instalador ou por RPM
status: rascunho
---

# LS-JBOSS-008 — Atualizar o JBoss EAP por procedimento automatizado e ensaiado, uma instância por vez

## Problema

O JBoss EAP é, quase sempre, a porta de entrada mais exposta do ambiente: atende a internet, roda código de terceiros e tem um histórico longo de falhas críticas. A Red Hat publica as correções em atualizações cumulativas, mas aplicá-las costuma ser um evento raro e manual:

- alguém baixa o pacote da atualização;
- para cada instância, alguém a retira do balanceador, para, atualiza, sobe e confere;
- a mudança espera uma janela, porque ninguém sabe ao certo o que a atualização muda na aplicação.

Com dezenas de instâncias, isso vira um projeto, e o JBoss fica semanas atrás da última correção.

Nesse intervalo, cada instância desatualizada é um ponto de entrada com a falha descrita em público. As instâncias vizinhas, com a mesma versão, são o passo seguinte do invasor.

Há um segundo problema, anterior a esse: versões sem suporte. O JBoss EAP 5 não recebe mais correções. O EAP 6 e o EAP 7.4 só recebem por contrato de suporte estendido (ELS): a manutenção do 7.x terminou em 30/06/2025. Nesses casos não há o que aplicar, e este controle não resolve.

## Benefício

A correção do JBoss EAP passa a chegar a todas as instâncias em horas:

- o procedimento é o mesmo em todas as instâncias;
- uma automação o executa uma instância por vez, sem tirar a aplicação do ar;
- o procedimento já foi ensaiado e autorizado antes da emergência.

Para o invasor, a janela em que uma falha publicada do EAP continua explorável cai para o tempo do rodízio, em todas as instâncias ao mesmo tempo. Para a operação, atualizar o JBoss deixa de ser um projeto: é a mesma rotina para cada atualização cumulativa, e por isso está pronta quando sai uma correção crítica. Manter o EAP na última atualização também é a condição para receber suporte: a Red Hat só fornece correções para a última versão menor, micro ou atualização cumulativa.

O controle não corrige a aplicação implantada no JBoss: falhas no código e nas bibliotecas do WAR ou do EAR dependem de uma nova versão da aplicação.

## Pré-requisitos

- **Uma versão que recebe correções.** EAP 8.x, ou EAP 6 e 7.4 com contrato de suporte estendido. Para o EAP 5, e para versões sem contrato, registre o controle como "não se aplica". Proteja a instância com os controles de contenção ([LS-JBOSS-002](LS-JBOSS-002-egress-por-usuario.md), [LS-JBOSS-005](LS-JBOSS-005-jvm-sem-execucao-de-programas.md), [LS-GER-002](../geral/LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md)) e trate a migração.
- **Saber como cada instância foi instalada:** pelo ZIP ou pelo instalador, ou por RPM. O jeito de atualizar é diferente, e o EAP instalado por RPM não pode ser atualizado pelo CLI.
- **Mais de uma instância atrás de um balanceador** (Apache httpd com `mod_proxy` ou `mod_cluster`), para atualizar uma enquanto as outras atendem. Com uma instância só, cada atualização é uma indisponibilidade curta, e o controle continua valendo.
- **A atualização ao alcance dos servidores:**
  - no EAP 8, o repositório online da Red Hat ou uma cópia do repositório Maven;
  - no EAP 7.4 por ZIP, o arquivo da atualização cumulativa, baixado do portal da Red Hat;
  - por RPM, o repositório do EAP no Satellite ou na rede de distribuição da Red Hat.
- **Uma instância de homologação** com a mesma instalação e a mesma aplicação.
- **Autorização prévia** do processo de mudanças para aplicar atualizações cumulativas que corrigem falhas críticas, com o prazo combinado.

## Avaliação

Os comandos abaixo só leem. `$JBOSS_HOME` é o diretório da instalação.

**1. Como a instância foi instalada:**

```bash
rpm -qf "$JBOSS_HOME/bin/standalone.sh"
```

Se o arquivo pertence a um pacote, a instalação é por RPM. Se não pertence, foi pelo ZIP ou pelo instalador.

**2. Em que nível de atualização ela está, e o que falta:**

| Instalação | Comando | O que mostra |
|---|---|---|
| EAP 8 (ZIP ou instalador) | `jboss-eap-installation-manager.sh history --dir "$JBOSS_HOME"` | As atualizações já aplicadas |
| EAP 8 (ZIP ou instalador) | `jboss-eap-installation-manager.sh update list --dir "$JBOSS_HOME"` | As atualizações disponíveis e ainda não aplicadas |
| EAP 7.4 (ZIP ou instalador) | `"$JBOSS_HOME/bin/jboss-cli.sh" "patch info"` | A versão e a atualização cumulativa aplicada |
| RPM | `dnf updateinfo list --security` | As atualizações de segurança pendentes, inclusive as do EAP |

O `patch info` foi escrito na mesma forma do `patch apply` das notas da versão do EAP 7.4, sem conectar a um servidor. Confira em laboratório se ele funciona assim na sua instalação.

Compare o resultado com a última atualização publicada para a versão, que aparece nas notas da versão no portal da Red Hat.

**3. Se existe o caminho rápido.** Pergunte e confira:

- Existe um procedimento escrito e automatizado que atualiza todas as instâncias, uma por vez? Quando foi usado pela última vez?
- Ele inclui retirar a instância do balanceador e devolvê-la, e conferir a aplicação antes de seguir?
- O processo de mudanças aceita aplicá-lo em uma correção crítica, sem esperar a janela?

**4. O último caso real.** Compare a data de publicação da última atualização com correção de segurança crítica para o EAP em uso com a data em que a última instância de produção a recebeu.

Como interpretar:

- **Exposto:** as instâncias estão atrás da última atualização disponível e não há procedimento automatizado, ou o último caso real levou mais de alguns dias.
- **Parcial:** o procedimento existe, mas é manual, cobre só parte das instâncias ou depende de janela.
- **Aplicado:** todas as instâncias estão na última atualização, o procedimento é automatizado, foi ensaiado e o último caso real levou horas.
- **Não se aplica:** EAP 5, ou EAP 6 e 7.4 sem contrato de suporte estendido. A instância precisa dos controles de contenção e de um plano de migração.

## Implementação

**1. Faça o inventário.** Liste as instâncias com a versão, o método de instalação e o balanceador de que fazem parte. É a lista que a automação vai percorrer, e os grupos dela definem o rodízio.

**2. Deixe a atualização disponível dentro do ambiente,** antes de precisar dela: o acesso ao repositório da Red Hat, a cópia do repositório Maven do EAP 8, o local interno para os arquivos de atualização do 7.4 ou o repositório do EAP no Satellite.

**3. Escreva o procedimento de uma instância.** A sequência é a mesma para todos os métodos:

1. Retire a instância do balanceador e espere as requisições em andamento terminarem.
2. Pare a instância.
3. Aplique a atualização, com o comando do método de instalação (abaixo).
4. Inicie a instância e confira a versão e a aplicação.
5. Devolva a instância ao balanceador.

Os comandos de cada método:

- **EAP 8, ZIP ou instalador,** com a instância parada:

  ```bash
  jboss-eap-installation-manager.sh update perform --dir "$JBOSS_HOME"
  ```

  Para atualizar sem acesso à internet, o installation manager aceita um repositório local, com `--repositories` e `--offline`. Siga o formato do guia *Updating Red Hat JBoss EAP* da sua versão: ele não foi conferido pelo projeto.

- **EAP 7.4, ZIP ou instalador,** a partir de `$JBOSS_HOME`:

  ```bash
  bin/jboss-cli.sh "patch apply /caminho/jboss-eap-7.4.N-patch.zip"
  ```

  As notas da versão não dizem se a instância precisa estar parada. Parar antes, como no procedimento acima, é a forma conservadora. Em domínio gerenciado, atualize primeiro o domain controller.

- **RPM:** é uma atualização de pacotes do RHEL. O playbook do [LS-RHEL-013](../rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md) aplica o advisory do EAP uma instância por vez:

  ```bash
  cd automacao
  ansible-playbook playbooks/aplicar_rhel_correcao.yml \
    -e ls_rhel_correcao_alvo=jboss -e ls_rhel_correcao_modo=aplicar \
    -e '{"ls_rhel_correcao_advisories": ["RHSA-AAAA:NNNN"], "ls_rhel_correcao_lotes": [1], "ls_rhel_correcao_servicos": ["<serviço do JBoss>"]}'
  ```

  O playbook não retira a instância do balanceador. Arquivos de configuração alterados à mão não são substituídos pela atualização: a versão nova fica ao lado, com a extensão `.rpmnew`, para ser conferida.

**4. Automatize o rodízio.** No Ansible Automation Platform, um playbook com `serial: 1` por grupo de balanceador executa o procedimento acima instância por instância. Ele para se a aplicação não responder depois da atualização. Duas coleções podem servir de ponto de partida:

- `redhat.eap`, coleção certificada, disponível para clientes no Automation hub. Ela instala o EAP e aplica atualizações cumulativas do 7.x. Confira as variáveis na documentação da versão da coleção que você usar.
- `middleware_automation.wildfly`, da comunidade, sem suporte da Red Hat.

O projeto ainda não traz essa automação: o rodízio depende do balanceador de cada ambiente.

**5. Ensaie em homologação** a cada atualização cumulativa publicada, mesmo as que não trazem correção crítica. É o ensaio que mostra se a aplicação aceita a atualização e quanto tempo o rodízio leva.

**6. Combine a autorização.** Registre no processo de mudanças da organização que este procedimento, para atualizações que corrigem falhas críticas, é uma mudança já autorizada, com o prazo em horas.

## Validação

Em homologação, a cada atualização cumulativa:

1. Rode o procedimento automatizado em todas as instâncias de homologação.
2. Confira a versão em cada uma, com os comandos da avaliação.
3. Confira que o balanceador continuou atendendo durante o rodízio, por exemplo com requisições contínuas à aplicação.
4. Confirme com os usuários da homologação que a aplicação continua funcionando.
5. Anote a duração total: é a resposta à pergunta "em quanto tempo corrigimos todos os JBoss?".

Em produção, depois da primeira execução real, compare a duração com a do ensaio.

## Reversão

Pelo método de instalação, com a instância fora do balanceador:

- **EAP 8:** com a instância parada, veja o histórico e volte ao estado anterior:

  ```bash
  jboss-eap-installation-manager.sh history --dir "$JBOSS_HOME"
  jboss-eap-installation-manager.sh revert perform --dir "$JBOSS_HOME" --revision <estado>
  ```

- **EAP 7.4, ZIP ou instalador:** desfaça a atualização cumulativa e reinicie:

  ```bash
  bin/jboss-cli.sh "patch rollback --patch-id=<id> --reset-configuration=false"
  ```

  O guia da Red Hat diz que o rollback se destina a ser usado logo depois de uma atualização com efeitos indesejados, e pede cuidado na escolha de `--reset-configuration`. Leia o guia antes de usar. O `patch info` mostra o `<id>`.

- **RPM:** `dnf history undo <número da transação>`, ou o modo `desfazer` do playbook do [LS-RHEL-013](../rhel/LS-RHEL-013-correcao-de-emergencia-pronta-e-ensaiada.md).

Voltar a versão anterior reabre a falha corrigida. Use só quando a atualização quebrou a aplicação, e proteja a instância enquanto isso com o filtro no proxy ([LS-GER-002](../geral/LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md)) e os controles de contenção.

Para remover o controle, desative o job da automação. Nada fica instalado nos servidores.

## Impacto operacional

O impacto é **médio**.

- **Cada instância reinicia.** Com balanceador e mais de uma instância, o serviço continua no ar, mas as sessões das instâncias reiniciadas se perdem se não forem replicadas.
- **A atualização pode mudar o comportamento.** Uma atualização cumulativa traz correções que podem afetar uma aplicação que dependia do comportamento antigo. É o motivo da homologação e do ensaio a cada atualização, e não só nas emergências.
- **Configuração alterada à mão.** Nas instalações por RPM, as configurações alteradas ficam com a versão nova ao lado (`.rpmnew`), para conferência.
- **Muda a rotina de mudanças.** Sem a autorização prévia, o procedimento está pronto e a atualização continua esperando a janela.
- **Versões antigas.** EAP 6 e 7.4 só recebem correções com contrato de suporte estendido, e o EAP 5 não recebe mais. Atualizar dentro da versão não substitui a migração.
- **A documentação da Red Hat não descreve o rodízio** com o balanceador. O procedimento é do ambiente, e por isso o ensaio é obrigatório.

## Detecção

- **A versão aparece no log de início.** Ao iniciar, o JBoss EAP registra a versão do produto na mensagem de servidor iniciado (`WFLYSRV0025`). Com os logs do JBoss no syslog central ([LS-JBOSS-004](LS-JBOSS-004-logs-do-jboss-em-syslog.md)), o destino central mostra que versão cada instância está rodando e desde quando.
- **Cada execução da automação fica registrada** no AAP, com as instâncias de cada passo e o resultado. As notificações de falha avisam quando o rodízio parou ([LS-AAP-007](../aap/LS-AAP-007-logs-e-activity-stream-em-agregador.md)).
- **O sinal que importa é a ausência:** uma instância que continua em uma versão anterior à última atualização com correção crítica, depois do prazo combinado. Uma consulta periódica no destino central, pela última mensagem de início de cada instância, mostra essas instâncias.

## Referências

- Documentação do JBoss EAP 8.0 e 8.1: *Updating Red Hat JBoss Enterprise Application Platform* (`jboss-eap-installation-manager.sh update list`, `update perform`, `history` e `revert perform`) e *Installation Methods*.
- Documentação do JBoss EAP 7.4: *Patching and Upgrading Guide* (`patch apply`, `patch info`, `patch history`, `patch rollback` e a ordem de atualização em domínio gerenciado) e *Installation Guide*, instalação por RPM.
- [Notas da versão do JBoss EAP 7.4 Update 12](https://access.redhat.com/articles/6999118), com o comando `patch apply`.
- [Red Hat JBoss Middleware — política de ciclo de vida](https://access.redhat.com/support/policy/updates/jboss_notes): correções só para a última versão menor, micro ou atualização cumulativa.
- [Red Hat Developers — Update and upgrade JBoss EAP with Ansible](https://developers.redhat.com/articles/2023/04/04/update-and-upgrade-jboss-eap-ansible), sobre a coleção `redhat.eap` e o rodízio com `serial`.
