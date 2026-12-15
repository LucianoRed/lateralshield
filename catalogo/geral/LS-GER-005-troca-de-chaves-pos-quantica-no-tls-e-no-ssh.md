---
id: LS-GER-005
titulo: Habilitar a troca de chaves pós-quântica no TLS e no SSH
tecnologia: geral
pilar: prevenir
beneficio: medio
impacto: medio
esforco: medio
versoes: RHEL 9.7 ou superior e RHEL 10.1 ou superior, incluindo o Apache httpd do RHEL à frente de aplicações de qualquer tecnologia; OpenShift 4.20 ou superior no plano de controle
status: rascunho
---

# LS-GER-005 — Habilitar a troca de chaves pós-quântica no TLS e no SSH

## Problema

Quem alcança uma posição de passagem na rede consegue gravar sessões TLS e SSH inteiras sem deixar sinal: um host invadido que desvia tráfego (ver [LS-RHEL-011](../rhel/LS-RHEL-011-parametros-de-rede-do-kernel.md)), uma porta espelhada, o enlace entre datacenters ou a internet. Hoje a gravação não serve para nada, porque a sessão está cifrada.

A chave de cada sessão, porém, é combinada por uma troca de chaves clássica (ECDH ou RSA), e essa troca poderá ser quebrada por um computador quântico de porte suficiente. Não se conhece nenhum hoje. O risco é o que foi gravado antes: quando a quebra for possível, quem guardou o tráfego decifra tudo de uma vez. É o que se chama de "gravar agora, decifrar depois".

O que sai de uma sessão decifrada é o que passou por ela:

- senhas, tokens de API, chaves e certificados que continuam valendo anos depois, porque ninguém os troca;
- o conteúdo de sessões administrativas por SSH, com tudo o que foi digitado e exibido;
- os dados da aplicação que precisam continuar em sigilo por muito tempo.

Uma credencial de longa duração tirada de uma gravação antiga abre o mesmo caminho de movimentação lateral que uma credencial roubada hoje.

O controle fica na categoria geral porque a medida não depende da aplicação: a troca de chaves é decidida pela política criptográfica do RHEL e pelo ponto em que o TLS termina, que costuma ser o Apache httpd ou o roteador do OpenShift, à frente de aplicações de qualquer tecnologia.

## Benefício

A sessão passa a combinar a chave por uma troca **híbrida**: a clássica (X25519) junto com a pós-quântica (ML-KEM, padronizada pelo NIST na FIPS 203). Para decifrar a gravação é preciso quebrar as duas. O tráfego gravado a partir da implantação deixa de ser um estoque de credenciais e dados à espera de um computador quântico.

Para a operação, a mudança é uma configuração da plataforma, sem alterar a aplicação: os clientes que ainda não conhecem a troca híbrida continuam conectando pela clássica, e a equipe passa a saber quais pontos do ambiente já negociam a troca nova e quais dependem de atualização.

```mermaid
flowchart TB
    subgraph antes["Antes: troca de chaves clássica"]
        direction LR
        c1["Cliente"] -->|"TLS ou SSH<br/>X25519"| s1["Servidor"]
        g1(["Quem grava o tráfego"]) -. "guarda a sessão" .-> f1["No futuro: sessão decifrada,<br/>credenciais e dados expostos"]
    end

    subgraph depois["Depois: troca de chaves híbrida"]
        direction LR
        c2["Cliente"] -->|"TLS 1.3 ou SSH<br/>X25519 + ML-KEM"| s2["Servidor"]
        g2(["Quem grava o tráfego"]) -. "guarda a sessão" .-> f2["No futuro: a gravação<br/>continua cifrada"]
    end
```

O benefício é médio, e não alto, por três motivos que precisam ficar claros para quem decide:

- o controle não fecha nenhum caminho de movimentação lateral que exista hoje. Ele protege contra um ataque futuro, e só o tráfego gravado **depois** da implantação;
- só a troca de chaves muda. A autenticação continua clássica: nenhuma autoridade certificadora pública emite certificados pós-quânticos por enquanto, segundo a Red Hat. Isso não afeta as gravações, porque quebrar um certificado no futuro não decifra uma sessão passada;
- a proteção só existe quando os dois lados da conexão negociam a troca híbrida.

## Pré-requisitos

Versões com suporte nativo. O quadro junta o que a Red Hat documenta e o que foi conferido em contêineres UBI 9.9 e UBI 10.3:

| Plataforma | Troca híbrida no TLS e no SSH |
|---|---|
| RHEL 10.1 ou superior | Ligada por padrão em todas as políticas predefinidas |
| RHEL 10.0 | Só como prévia de tecnologia: atualize para a 10.1 ou superior |
| RHEL 9.7 ou superior | Disponível, mas desligada: é preciso aplicar a subpolítica `PQ` |
| RHEL 9.6 ou anterior e RHEL 8 | Sem a subpolítica: o caminho é atualizar a versão |
| OpenShift 4.20 ou superior | Plano de controle (API, kubelet) negocia sozinho com clientes que usam TLS 1.3 |

Além da versão:

- **Inventário dos pontos em que o TLS e o SSH terminam**, com a versão de cada um: servidores RHEL, Apache httpd à frente das aplicações, API e roteador do OpenShift, nós do Ansible Automation Platform. Comece pelos que atravessam redes que a empresa não controla e pelos que carregam segredos de longa duração.
- **TLS 1.3.** A troca híbrida não existe no TLS 1.2: uma conexão em TLS 1.2 é sempre clássica.
- **Um cliente com OpenSSL 3.5 para os testes**, como um RHEL 9.7 ou 10.1 em diante. Com OpenSSL mais antigo, o teste falha por causa do cliente, e não do servidor.
- **Sistema em modo FIPS:** confirme antes com a página de criptografia pós-quântica da Red Hat. As páginas consultadas divergem sobre o que é aceito nesse modo, e este controle não foi testado nele.
- Acesso root aos servidores para a implementação. A avaliação pelo lado do cliente não exige acesso ao servidor.

## Avaliação

**1. Em cada servidor RHEL, veja a versão e a política em vigor.**

```bash
cat /etc/redhat-release
update-crypto-policies --show
grep '^Groups' /etc/crypto-policies/back-ends/opensslcnf.config
grep -h '^KexAlgorithms' /etc/crypto-policies/back-ends/openssh*.config
```

As duas últimas linhas mostram o que a política entrega ao OpenSSL e ao OpenSSH, como cliente e como servidor.

- `X25519MLKEM768` no início de `Groups` e `mlkem768x25519-sha256` no início de `KexAlgorithms`: a política oferece a troca híbrida.
- Nenhum nome com `MLKEM` nas duas linhas: a política só oferece a troca clássica, **exposto**. É o resultado do RHEL 9 com a política `DEFAULT` e de qualquer versão com a subpolítica `NO-PQ`.
- A política diz o que as bibliotecas do sistema oferecem. Um serviço que fixa os próprios grupos ou protocolos na configuração não a segue: confira com o passo 2.

**2. De um cliente com OpenSSL 3.5, teste cada endereço TLS** pedindo só a troca híbrida:

```bash
openssl s_client -connect <servidor>:443 -groups X25519MLKEM768 </dev/null 2>&1 \
  | grep -E 'Negotiated TLS1.3 group|Protocol'
```

- `Negotiated TLS1.3 group: X25519MLKEM768`: o servidor negocia a troca híbrida.
- `Negotiated TLS1.3 group: <NULL>`, com um alerta de falha de handshake: o servidor não a oferece, **exposto**.

O teste abre uma conexão e a encerra, sem enviar nada à aplicação. Para a API do OpenShift, use a porta 6443 do endereço da API; a Red Hat descreve essa mesma verificação, que não foi repetida em cluster para este controle.

**3. Teste o SSH**, a partir de uma estação ou servidor que já tenha a troca híbrida:

```bash
ssh -v -o BatchMode=yes <servidor> true 2>&1 | grep 'kex: algorithm'
```

- `kex: algorithm: mlkem768x25519-sha256`: troca híbrida.
- `curve25519-sha256` ou outro nome sem `mlkem`: troca clássica, **exposto**. A linha aparece antes da autenticação, e por isso o teste funciona mesmo sem uma credencial válida.

No servidor, `sshd -T | grep -i '^kexalgorithms'`, como root, mostra o que o `sshd` aceita.

**4. Veja quanto do tráfego ainda chega em TLS 1.2.** O `ssl.conf` do pacote `mod_ssl` já registra o protocolo de cada requisição em `/var/log/httpd/ssl_request_log`:

```bash
awk '{print $4}' /var/log/httpd/ssl_request_log | sort | uniq -c
```

As linhas `TLSv1.2` são clientes que não vão usar a troca híbrida, qualquer que seja a configuração do servidor. O endereço de origem, no terceiro campo, diz quais são.

## Implementação

A troca híbrida é **oferecida com preferência, e não exigida**: o cliente que não a conhece continua negociando a clássica. É isso que permite implantar sem quebrar clientes antigos, e é também o limite do controle.

**1. Ordene o inventário.** Primeiro os endereços que atravessam a internet ou redes de terceiros, depois os que carregam credenciais administrativas (SSH, API do OpenShift, automação), por fim o tráfego interno entre aplicações.

**2. RHEL 10.1 ou superior: confirme que nada desligou o padrão.** Se a avaliação mostrou a subpolítica `NO-PQ` ou uma política própria sem os grupos híbridos, volte à política predefinida mantendo as outras subpolíticas em uso, e reinicie os serviços como no passo 4.

**3. RHEL 9.7 ou superior: aplique a subpolítica `PQ`.** Comece por um servidor de homologação. Mantenha a política que já estava em vigor e acrescente a subpolítica ao final:

```bash
update-crypto-policies --show          # anote o valor atual: é o que a reversão usa
update-crypto-policies --set DEFAULT:PQ
```

Se o valor anotado já tinha uma subpolítica, como `DEFAULT:NO-SHA1`, acrescente `:PQ` a ele em vez de substituí-lo.

No teste em UBI 9.9, a subpolítica colocou os grupos `X25519MLKEM768`, `SecP256r1MLKEM768` e `SecP384r1MLKEM1024` à frente dos clássicos no OpenSSL e o `mlkem768x25519-sha256` à frente no OpenSSH, e o SSH passou a negociá-lo. Segundo a Red Hat, o OpenSSH do RHEL 9.7 ainda não trazia essa troca: na 9.7 e na 9.8, que não foram testadas, confirme o SSH com o passo 3 da avaliação.

**4. Reinicie os serviços que usam TLS e SSH.** A política só é lida quando o processo inicia, e o próprio comando recomenda reiniciar o sistema. Para o Apache httpd, a recarga não basta: no teste, depois de uma recarga (`graceful`) o servidor continuou negociando só a troca clássica, e passou a negociar a híbrida depois da parada e partida.

```bash
systemctl restart httpd
systemctl restart sshd
```

Reiniciar o `sshd` não derruba as sessões já abertas. Sem janela para reiniciar o sistema, reinicie serviço por serviço e confira cada um com a avaliação.

**5. No Apache httpd, confirme que o site segue a política do sistema.** O `ssl.conf` do pacote traz `SSLCipherSuite PROFILE=SYSTEM`, e com ele o httpd negociou a troca híbrida no teste sem nenhuma diretiva a mais. Veja o que a configuração local mudou:

```bash
grep -rnE '^\s*(SSLProtocol|SSLCipherSuite|SSLOpenSSLConfCmd)' /etc/httpd/conf /etc/httpd/conf.d
```

Um `SSLProtocol` que deixa o TLS 1.3 de fora impede a troca híbrida, e um `SSLOpenSSLConfCmd` que fixa `Groups` ou `Curves` substitui a lista da política. Para aplicações que terminam o TLS no próprio servidor de aplicação, o httpd do RHEL à frente delas, o mesmo do [LS-GER-002](LS-GER-002-filtro-de-requisicoes-no-proxy-reverso.md), passa a ser o ponto em que a troca híbrida acontece. O trecho entre o httpd e a aplicação continua como estava.

Isso vale em especial para o JBoss EAP e outras aplicações Java: os grupos híbridos só entraram no TLS do JDK na versão 27 (JEP 527). Não foi possível confirmar se o Red Hat build of OpenJDK os levou para versões anteriores: confira a nota de versão do JDK em uso antes de contar com o TLS terminado no próprio JBoss.

**6. No OpenShift, use o que a plataforma já faz e acompanhe o restante.** Segundo a página de criptografia pós-quântica da Red Hat para o OpenShift:

- do 4.20 em diante, a API e o kubelet negociam a troca híbrida sozinhos, sem mudança de perfil, com clientes que usam TLS 1.3 e também a conhecem. Um `oc` ou `kubectl` antigo negocia a clássica sem avisar: atualize as ferramentas das estações e dos pipelines;
- o roteador (Ingress) só é dado como capaz do 4.22 em diante, e com configuração manual. O procedimento não foi confirmado para este controle: siga a página da Red Hat e não o deduza do que vale para o RHEL;
- a comunicação com o etcd continua clássica, e o tráfego direto entre pods depende do que cada aplicação traz na própria imagem.
**7. No Ansible Automation Platform**, as conexões SSH com os servidores gerenciados seguem o OpenSSH das duas pontas: valem os passos 2 a 4 nos nós de execução e nos servidores. A Red Hat informa que o TLS da interface web e da API ainda está em desenvolvimento.

**8. Estenda aos demais servidores**, na ordem do inventário, e registre os que ficaram de fora por versão: RHEL 8 e RHEL 9.6 ou anterior entram no plano de atualização.

**9. Troque os segredos de longa duração que trafegaram antes.** O que já foi gravado continua gravado, e nenhuma configuração muda isso. O que tira o valor da gravação é a credencial deixar de valer: senhas de contas de serviço, tokens e chaves que nunca foram trocados.

Não use a política `FUTURE` para "reforçar" o controle. Nos arquivos de política do RHEL 10.3, ela só lista os grupos híbridos, sem os clássicos: um cliente que não conhece a troca híbrida deixa de conectar.

## Validação

Repita a avaliação depois de reiniciar os serviços:

- o passo 2 devolve `Negotiated TLS1.3 group: X25519MLKEM768` em cada endereço TLS tratado;
- o passo 3 devolve `kex: algorithm: mlkem768x25519-sha256` no SSH.

Confirme que os clientes antigos continuam atendidos, pedindo só a troca clássica e depois só o TLS 1.2:

```bash
openssl s_client -connect <servidor>:443 -groups X25519 </dev/null 2>&1 | grep -E 'Peer Temp Key|Protocol'
openssl s_client -connect <servidor>:443 -tls1_2 </dev/null 2>&1 | grep -E 'Peer Temp Key|Protocol'
```

As duas devem conectar e mostrar `Peer Temp Key: X25519`. No teste em UBI 9.9 e UBI 10.3, o mesmo httpd atendeu os três tipos de cliente.

Teste as integrações em que o servidor é o **cliente**: chamadas a APIs externas, ao banco de dados, ao provedor de identidade e a serviços atrás de balanceadores ou de inspeção de TLS. É nelas que aparece o risco descrito em **Impacto operacional**. Confirme com os responsáveis pelas aplicações que rotinas agendadas e integrações continuam funcionando.

## Reversão

No RHEL 9, volte à política anotada no passo 3 da implementação. No RHEL 10, onde a troca híbrida é o padrão, desligue-a com a subpolítica `NO-PQ`:

```bash
update-crypto-policies --set DEFAULT          # RHEL 9: o valor anotado antes da mudança
update-crypto-policies --set DEFAULT:NO-PQ    # RHEL 10
systemctl restart httpd
systemctl restart sshd
```

Depois da reversão e do reinício, o teste do passo 2 da avaliação volta a falhar e o servidor negocia `X25519`. As duas formas foram testadas em contêiner. A reversão não altera a aplicação nem os certificados.

## Impacto operacional

- **Reinício dos serviços.** A política só vale para processos iniciados depois da mudança. O httpd precisa de parada e partida, com uma interrupção curta onde não há mais de uma instância.
- **A política vale para o servidor inteiro.** Todos os programas que usam as bibliotecas do sistema mudam juntos, como servidor e como cliente. Não há como aplicar a um serviço só pela política.
- **Primeira mensagem da conexão maior.** A parte pós-quântica acrescenta pouco mais de 1 kB ao início do handshake, que pode deixar de caber em um único pacote. Balanceadores, firewalls e equipamentos de inspeção antigos que não tratam essa mensagem dividida podem derrubar a conexão. O problema aparece quando o servidor RHEL é o cliente, em integrações que ninguém listou, e a avaliação não o mostra antes: é o que justifica a nota de impacto médio e a implantação a partir da homologação.
- **Inspeção de TLS no caminho.** Um equipamento que termina e reabre o TLS negocia o que ele próprio conhece. A conexão funciona, mas pode voltar a ser clássica em um dos trechos sem que ninguém perceba.
- **Atualização de versão.** Onde o RHEL é anterior à 9.7, o controle depende de uma atualização do sistema, que é um trabalho maior do que este controle.
- **Limites conhecidos.** O controle não protege o que foi gravado antes, as conexões em TLS 1.2, as conexões em que o outro lado não conhece a troca híbrida, nem os dados guardados em disco. A autenticação por certificado continua clássica. Não responde a nenhum ataque possível hoje: não substitui os controles de contenção do catálogo e não deve passar à frente deles.

## Detecção

O controle não gera alerta de ataque: gravar tráfego é uma ação passiva, que não deixa registro em nenhum dos lados. Os sinais são de cobertura e de regressão:

- **Política sem a troca híbrida**, pelo passo 1 da avaliação repetido periodicamente. Uma política que voltou a ser clássica, ou que ganhou a subpolítica `NO-PQ`, é uma regressão a investigar. A troca de política reescreve os arquivos de `/etc/crypto-policies`, que entram no relatório do [LS-RHEL-012](../rhel/LS-RHEL-012-integridade-de-arquivos-com-aide.md) quando o diretório está nas regras do AIDE.
- **Requisições em `TLSv1.2`** em `/var/log/httpd/ssl_request_log`, pelo passo 4 da avaliação. São os clientes que continuam sem a proteção, e a lista de quem precisa ser atualizado. O arquivo precisa chegar ao destino central, pelo encaminhamento do [LS-RHEL-002](../rhel/LS-RHEL-002-syslog-central.md); para as rotas do OpenShift, o registro equivalente é o do [LS-OCP-003](../openshift/LS-OCP-003-log-de-acesso-do-ingress-em-syslog.md).

Dois limites do registro, vistos no teste:

- o log do httpd mostra o protocolo e a cifra, mas não o grupo negociado. Não foi encontrada, no `mod_ssl` do httpd 2.4.63, uma variável que o registre: uma conexão em `TLSv1.3` pode ser híbrida ou clássica, e só o teste pelo lado do cliente distingue;
- o `sshd` só registra o algoritmo da troca de chaves no nível `DEBUG1`, que não é adequado para produção. Confira o SSH pelo passo 3 da avaliação.

## Referências

- NIST FIPS 203, *Module-Lattice-Based Key-Encapsulation Mechanism Standard* (2024).
- NIST IR 8547, *Transition to Post-Quantum Cryptography Standards* (2026).
- Red Hat, [Post-Quantum Cryptography at Red Hat](https://access.redhat.com/security/pqc): situação por produto, com as páginas do [RHEL](https://access.redhat.com/security/pqc/rhel), do [OpenShift](https://access.redhat.com/security/pqc/openshift) e do [Ansible Automation Platform](https://access.redhat.com/security/pqc/ansible).
- Documentação do RHEL 9 e do RHEL 10: *Security hardening* (Using system-wide cryptographic policies) e a página de manual `update-crypto-policies(8)`.
- Blog da Red Hat: [Prepare for a post-quantum future with RHEL 9.7](https://www.redhat.com/en/blog/prepare-post-quantum-future-rhel-97) e [What’s new in post-quantum cryptography in RHEL 10.1](https://www.redhat.com/en/blog/whats-new-post-quantum-cryptography-rhel-101).
- Blog da Red Hat: [A deeper look at post-quantum cryptography support in Red Hat OpenShift 4.20 control plane](https://www.redhat.com/en/blog/deeper-look-post-quantum-cryptography-support-red-hat-openshift-420-control-plane).
- OpenJDK, [JEP 527: Post-Quantum Hybrid Key Exchange for TLS 1.3](https://openjdk.org/jeps/527).
- Documentação do Apache HTTP Server 2.4: `mod_ssl` (`SSLProtocol`, `SSLCipherSuite`, `SSLOpenSSLConfCmd`).
