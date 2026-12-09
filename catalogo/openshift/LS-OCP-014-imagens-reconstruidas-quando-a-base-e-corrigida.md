---
id: LS-OCP-014
titulo: Reconstruir e reimplantar as imagens das aplicações quando a imagem base é corrigida
tecnologia: openshift
pilar: prevenir
beneficio: alto
impacto: medio
esforco: medio
versoes: OpenShift 4.x com builds por BuildConfig (documentação conferida nas versões 4.16, 4.18 e 4.20)
status: rascunho
---

# LS-OCP-014 — Reconstruir e reimplantar as imagens das aplicações quando a imagem base é corrigida

## Problema

A imagem de uma aplicação congela a imagem base do dia em que foi construída: o sistema operacional, o OpenSSL, a glibc e o Java que vieram da UBI ou da imagem do JBoss EAP naquele dia. Quando a Red Hat corrige uma falha nessa base, a imagem nova sai no catálogo, mas os pods em produção continuam rodando a antiga. Em geral, a imagem só é reconstruída na próxima mudança de código, e algumas aplicações passam meses sem mudança.

Enquanto isso, cada pod com a base vulnerável é um ponto de entrada com a falha descrita em público. E o que vale para um pod vale para todos os que usam a mesma base: o invasor que entrou por uma aplicação encontra a mesma falha nas vizinhas, alcançáveis pela rede de pods.

A Red Hat atualiza as imagens UBI a cada seis semanas, ou antes quando sai uma CVE de gravidade Critical ou Important. O que falta, quase sempre, é o caminho entre essa atualização e o pod em produção.

## Benefício

A correção da imagem base passa a chegar à produção sozinha, em horas: o OpenShift confere a imagem base a cada 15 minutos, reconstrói a imagem da aplicação quando ela muda e reimplanta os pods em rodízio. O tempo até a correção deixa de depender de alguém perceber a falha, abrir uma demanda e esperar a próxima mudança da aplicação.

Para o invasor, a janela em que uma falha já corrigida pela Red Hat continua explorável na imagem da aplicação cai de semanas para horas, e cai ao mesmo tempo em todas as aplicações que usam a mesma base. Para a operação, a correção vira rotina, sem mutirão a cada boletim: o mesmo fluxo que reconstrói a imagem a cada correção é o que vai ser usado na próxima falha crítica, e por isso já está testado quando ela chegar.

```mermaid
flowchart LR
    subgraph antes["Antes: a correção espera a próxima mudança da aplicação"]
        direction LR
        rh1["Red Hat publica a imagem base corrigida"] -.->|"semanas ou meses"| dev1["Alguém reconstrói a imagem"]
        dev1 --> prod1["Pods corrigidos"]
    end

    subgraph depois["Depois: a correção segue sozinha"]
        direction LR
        rh2["Red Hat publica a imagem base corrigida"] -->|"até 15 minutos"| is2["Image stream importa"]
        is2 -->|"gatilho"| bc2["Build da aplicação"]
        bc2 -->|"gatilho"| prod2["Pods substituídos em rodízio"]
    end
```

O controle corrige o que vem da imagem base. Falhas no código da aplicação e nas bibliotecas que ela traz (um `log4j` dentro do WAR, por exemplo) só são corrigidas com uma mudança da aplicação. Mas o caminho de build e implantação automática é o mesmo que essa mudança vai usar.

## Pré-requisitos

- **Builds feitas no OpenShift, por BuildConfig**, com estratégia Source ou Docker e a imagem base referenciada por um `ImageStreamTag` no campo `from` da estratégia.
  - Builds binárias (`oc start-build --from-dir`, `--from-file`) não são disparadas por gatilho: a documentação diz que é impossível disparar uma build binária automaticamente.
  - Com pipeline externo (Jenkins, GitLab CI, Tekton), o princípio é o mesmo, mas a reconstrução precisa ser disparada pelo pipeline. Este controle cobre só o que o OpenShift faz sozinho.
- **Um ambiente para receber a correção primeiro**, como um projeto de homologação com a mesma aplicação, ou ao menos testes automatizados na build.
- **Aplicações que aceitam reinício em rodízio:** mais de uma réplica, `readinessProbe` configurada e estratégia `RollingUpdate`. Sem isso, cada correção vira uma pequena indisponibilidade.
- **Acesso do cluster ao registro da imagem base.**
  - `registry.access.redhat.com` não exige autenticação. A documentação usa essa origem no exemplo de importação agendada.
  - `registry.redhat.io` exige credencial. A documentação orienta um Secret do tipo `kubernetes.io/dockerconfigjson` no projeto, ou importar no namespace `openshift`. Não foi confirmado se a importação em um projeto de aplicação usa o pull secret global do cluster: confira no seu ambiente.
- Permissão de edição nos projetos das aplicações.

## Avaliação

Os comandos abaixo só leem.

**1. Qual imagem base cada build usa, e se tem gatilho de mudança de imagem:**

```bash
oc get bc -A -o jsonpath='{range .items[*]}{.metadata.namespace}{"\t"}{.metadata.name}{"\t"}{.spec.strategy.type}{"\t"}{.spec.strategy.sourceStrategy.from.kind}{.spec.strategy.dockerStrategy.from.kind}:{.spec.strategy.sourceStrategy.from.name}{.spec.strategy.dockerStrategy.from.name}{"\t"}{.spec.triggers[*].type}{"\n"}{end}'
```

- `from` do tipo `ImageStreamTag` e `ImageChange` entre os gatilhos: a build é refeita quando a base muda.
- `from` do tipo `DockerImage`, ou sem `ImageChange`: a build só é refeita à mão.
- Estratégia `Source` ou `Docker` com origem binária (`.spec.source.type` igual a `Binary`): sem gatilho possível.

**2. Se a imagem base é conferida periodicamente.** Para cada image stream de base encontrada no passo 1:

```bash
oc -n <projeto> get imagestream <base> -o jsonpath="{range .spec.tags[*]}Tag: {.name}{'\t'}Scheduled: {.importPolicy.scheduled}{'\n'}{end}"
```

`Scheduled: true` indica importação periódica. Vazio ou `false`: a image stream só muda quando alguém importa à mão, e o gatilho da build nunca dispara.

**3. Se o Deployment é reimplantado quando a imagem da aplicação muda:**

```bash
oc get deploy -A -o jsonpath='{range .items[*]}{.metadata.namespace}{"\t"}{.metadata.name}{"\t"}{.metadata.annotations.image\.openshift\.io/triggers}{"\n"}{end}'
```

Sem a anotação `image.openshift.io/triggers`, a imagem nova é construída, mas os pods continuam com a antiga até um `oc rollout`.

**4. Quando foi a última vez que a cadeia rodou:**

```bash
oc -n <projeto> get bc <aplicacao> -o jsonpath='{range .status.imageChangeTriggers[*]}{.from.name}{"\t"}{.lastTriggerTime}{"\n"}{end}'
oc -n <projeto> get imagestream <base> -o jsonpath='{range .status.tags[*]}{.tag}{"\t"}{.items[0].created}{"\n"}{end}'
```

O primeiro mostra quando a build foi disparada por mudança de imagem. O segundo, quando entrou a imagem base mais recente.

**5. O último caso real.** Pergunte à equipe pela última correção crítica de uma imagem base Red Hat: quando a imagem corrigida saiu e quando os pods de produção passaram a rodá-la. É a medida que este controle muda.

Como interpretar:

- **Exposto:** a cadeia está interrompida em qualquer ponto. Pode ser a base sem importação periódica, a build sem `ImageChange` ou o Deployment sem gatilho. Nesses casos, a correção depende de uma ação manual.
- **Parcial:** a cadeia existe em homologação, mas a produção depende de uma promoção manual sem prazo, ou só parte das aplicações tem a cadeia.
- **Aplicado:** a cadeia completa existe para as aplicações em produção, e o último caso real levou horas.

## Implementação

Faça por aplicação, começando por homologação. Os nomes abaixo são de exemplo.

**1. Crie a image stream da imagem base, com importação periódica.** No projeto da aplicação:

```bash
oc -n <projeto> tag registry.access.redhat.com/ubi9/openjdk-17:<etiqueta> openjdk-17:<etiqueta> --scheduled
```

- Use uma etiqueta que a Red Hat atualiza a cada correção da mesma versão, e não uma fixa em uma compilação. A página da imagem no Red Hat Ecosystem Catalog mostra as etiquetas e quais delas acompanham as correções.
- O intervalo de importação é de 15 minutos, para o cluster inteiro, e não é configurável.
- Em cluster com nós de mais de uma arquitetura, importe a lista de manifestos completa, com `--import-mode=PreserveOriginal`. O padrão (`Legacy`) importa só uma arquitetura.

**2. Aponte a build para a image stream e ligue o gatilho.** Se a estratégia é Source:

```bash
oc -n <projeto> patch bc/<aplicacao> --type=merge \
  -p '{"spec":{"strategy":{"sourceStrategy":{"from":{"kind":"ImageStreamTag","name":"openjdk-17:<etiqueta>"}}}}}'
oc -n <projeto> set triggers bc/<aplicacao> --from-image=<projeto>/openjdk-17:<etiqueta>
```

Na estratégia Docker, o campo é `dockerStrategy.from`. O gatilho acompanha a image stream do `from` da estratégia. No YAML, ele fica assim:

```yaml
triggers:
  - type: ImageChange
    imageChange: {}
```

**3. Comece pela observação.** Nesta fase, só a build é automática: a imagem nova da aplicação é construída a cada correção da base e fica pronta na image stream da aplicação, mas a produção não muda sozinha. Acompanhe por um ou dois ciclos se as builds disparadas pela base terminam bem e se os testes passam.

**4. Ligue o reimplante automático,** primeiro em homologação:

```bash
oc -n <projeto> set triggers deploy/<aplicacao> --from-image=<aplicacao>:latest -c <contêiner>
```

O comando grava no Deployment a anotação `image.openshift.io/triggers`. O nome do contêiner precisa ser o do seu Deployment.

```yaml
metadata:
  annotations:
    image.openshift.io/triggers: '[{"from":{"kind":"ImageStreamTag","name":"<aplicacao>:latest"},"fieldPath":"spec.template.spec.containers[?(@.name==\"<contêiner>\")].image"}]'
```

Confira que os pods serão substituídos em rodízio:

```bash
oc -n <projeto> get deploy/<aplicacao> -o jsonpath='{.spec.replicas} {.spec.strategy.rollingUpdate.maxUnavailable} {.spec.template.spec.containers[*].readinessProbe.httpGet.path}{"\n"}'
```

**5. Leve para a produção.** Há duas formas:

- **Gatilho também em produção:** a correção chega sem intervenção. É o que dá o tempo em horas.
- **Promoção pré-aprovada:** a produção recebe a imagem validada em homologação por um comando, como `oc tag <projeto-homologacao>/<aplicacao>:latest <projeto-producao>/<aplicacao>:latest`. A promoção é tratada como mudança padrão, sem esperar janela. Escreva o prazo dela, em horas.

Nas duas formas, registre a reconstrução automática como mudança padrão no processo de mudanças da organização. Sem isso, a imagem fica pronta em minutos e espera dias por uma aprovação.

## Validação

Em homologação, sem esperar uma correção real:

1. Aponte a etiqueta da base para outro resumo da mesma imagem, por exemplo o anterior:

   ```bash
   oc -n <projeto> tag registry.access.redhat.com/ubi9/openjdk-17@sha256:<outro-resumo> openjdk-17:<etiqueta>
   ```

2. Confira que uma build começou e que a causa foi a mudança de imagem:

   ```bash
   oc -n <projeto> get builds --sort-by=.metadata.creationTimestamp | tail -3
   oc -n <projeto> get build <build> -o jsonpath='{range .spec.triggeredBy[*]}{.message}{"\n"}{end}'
   ```

3. Quando a build terminar, confira o reimplante em rodízio e o resumo da imagem nos pods:

   ```bash
   oc -n <projeto> rollout status deploy/<aplicacao>
   oc -n <projeto> get pods -l <rótulo-da-aplicação> -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.containerStatuses[0].imageID}{"\n"}{end}'
   ```

4. Volte a etiqueta para a origem normal, com o comando do passo 1 da implementação, incluindo `--scheduled`. O `oc tag` do passo 1 desta validação desliga a importação periódica.

Anote o tempo entre o passo 1 e o fim do passo 3: é o tempo que a próxima correção vai levar, somado a até 15 minutos de importação. Confirme com os usuários da homologação que a aplicação continua funcionando com a base nova.

## Reversão

Para parar o reimplante automático, mantendo as builds:

```bash
oc -n <projeto> annotate deploy/<aplicacao> image.openshift.io/triggers-
```

Para parar a cadeia inteira, desligue a importação periódica, repetindo o `oc tag` do passo 1 sem `--scheduled`. A image stream deixa de mudar e a build deixa de ser disparada.

Se uma imagem reconstruída quebrou a aplicação, remova primeiro o gatilho do Deployment, como acima, e depois volte à versão anterior:

```bash
oc -n <projeto> rollout undo deploy/<aplicacao>
```

Sem remover o gatilho, o Deployment pode voltar para a imagem da image stream. Nenhuma das reversões exige reconstruir a aplicação.

## Impacto operacional

O impacto é **médio**.

- **Reimplante sem intervenção.** Os pods passam a ser trocados quando a base muda, o que pode acontecer em qualquer horário. Com mais de uma réplica e `readinessProbe`, o rodízio não interrompe o serviço, mas sessões em memória se perdem no pod substituído.
- **A base nova pode mudar o comportamento.** Uma correção da imagem base pode trazer uma versão menor nova do Java ou de uma biblioteca do sistema. É raro quebrar a aplicação, mas acontece: daí a observação, a homologação e os testes na build.
- **Carga de build.** Quando a Red Hat publica uma base nova, todas as aplicações que a usam são reconstruídas ao mesmo tempo. Em clusters com muitas aplicações, isso concentra uso de CPU e de registro.
- **Não cobre tudo.** Builds binárias, pipelines externos e imagens de fornecedores não entram na cadeia. As falhas no código e nas bibliotecas da aplicação também não.
- **Muda a rotina de mudanças.** A reconstrução automática precisa ser aceita como mudança padrão. Sem esse acordo, o controle produz imagens corrigidas que ninguém pode implantar.
- **Credencial do registro.** Imagens de `registry.redhat.io` exigem uma credencial no projeto, que precisa ser mantida.

## Detecção

O controle gera sinais de que a cadeia está funcionando, e o que importa é perceber quando ela para:

- **Build disparada pela base:** a build traz em `spec.triggeredBy` a causa e o ID da imagem que a disparou, e o BuildConfig guarda em `status.imageChangeTriggers[].lastTriggerTime` o horário do último disparo.
- **Importação com falha:** a image stream registra em `status.tags[].conditions` uma condição do tipo `ImportSuccess`, com o motivo e a mensagem. Credencial vencida ou registro inalcançável aparecem aqui, e a cadeia para sem outro aviso.
- **Build com falha:** uma build disparada pela base que falha deixa a aplicação com a falha aberta. Trate como alerta, e não como ruído de desenvolvimento.
- **Reimplante parado:** um Deployment que não termina o rodízio fica com a condição `Progressing` em falso depois do prazo de progresso.

A criação de builds e as mudanças nos Deployments passam pela API do cluster e ficam no log de auditoria, que precisa sair do cluster ([LS-OCP-006](LS-OCP-006-auditoria-da-api-fora-do-cluster.md)).

A verificação mais útil é periódica: comparar, por aplicação, o resumo da imagem base em uso com o mais recente da image stream. Uma aplicação com base mais antiga que a última correção da Red Hat está com a cadeia interrompida.

## Referências

- Documentação do OpenShift Container Platform 4.18, *Images*: "Managing image streams" (importação periódica com `oc tag --scheduled`, campo `importPolicy.scheduled`, `importMode`) e "Triggering updates on image stream changes" (anotação `image.openshift.io/triggers` e `oc set triggers deploy`).
- Documentação do OpenShift Container Platform 4.18, *Images*: "Image configuration", que lista `ScheduledImageImportMinimumIntervalSeconds` entre os parâmetros não configuráveis.
- Documentação do OpenShift Container Platform 4.18, *Builds using BuildConfig*: "Triggering and modifying builds" (gatilho `ImageChange`, `oc set triggers bc` e o limite das builds binárias).
- Documentação do OpenShift Container Platform 4.18, *Security and compliance*: "Container security", sobre reconstruir e substituir imagens com gatilhos em vez de corrigir contêineres em execução.
- Documentação do OpenShift Container Platform 4.18, *Registry*: autenticação no `registry.redhat.io` e importação de registros privados.
- [Red Hat Universal Base Image — política de atualização](https://access.redhat.com/support/policy/updates/ubi): cadência de seis semanas, ou antes para CVEs Critical e Important.
- [Red Hat — Container Health Index](https://access.redhat.com/articles/2803031).
