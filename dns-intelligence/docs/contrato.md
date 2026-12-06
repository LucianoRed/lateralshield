# Contrato JSON do sensor DNS

O sensor envia uma amostra por captura, em JSON, para `POST /api/dns/metrics` do Mission Control. Este é o formato da versão 1 (`schema_version: 1`), produzido por `lateralshield-dns-sensor` e validado por `dns_validar()`, em `mission-control/web/dns.php`.

O formato nasceu de um experimento com `tcpdump` e `awk` em um nó OpenShift. Todos os campos daquele experimento continuam existindo, com o mesmo nome e o mesmo significado: a versão 1 só acrescenta campos.

## Exemplo

Saída de `lateralshield-dns-sensor amostra`, encurtada:

```json
{
  "schema_version": 1,
  "sample_id": "20261203T211706Z-c884acbf",
  "timestamp": "2026-12-03T21:17:06Z",
  "environment_id": "producao",
  "cluster_id": "cluster-exemplo",
  "sensor_id": "cluster-exemplo/no-exemplo-1",
  "sensor_version": "0.1.2",
  "platform": "openshift",
  "node": "no-exemplo-1",
  "capture_status": "ok",
  "capture_mode": "sampled",
  "interval_seconds": 60,
  "sample_seconds": 10,
  "capture_duration": 10.02,
  "interface": "any",
  "dns_servers": ["192.0.2.53"],
  "ports": ["53"],
  "excluded_suffixes": ["cluster.local", "in-addr.arpa", "ip6.arpa", "compute.internal"],
  "domain_method": "psl",
  "packets_captured": 19,
  "packets_received": 27,
  "packets_dropped": 0,
  "queries_seen": 19,
  "queries_excluded": 13,
  "queries_invalid": 0,
  "queries_duplicated": 0,
  "queries_tcp": 0,
  "total_queries": 6,
  "unique_domains": 1,
  "unique_fqdns": 3,
  "query_types": { "A": 3, "AAAA": 3 },
  "domains": {
    "exemplo.com.br": {
      "queries": 6,
      "unique_fqdns": 3,
      "unique_sources": 1,
      "max_label_length": 16,
      "max_name_length": 31,
      "query_types": { "A": 3, "AAAA": 3 },
      "hostnames": {
        "www.exemplo.com.br": 3,
        "teste-1796332630.exemplo.com.br": 2,
        "teste-1796332631.exemplo.com.br": 1
      },
      "sources": { "192.0.2.126": 6 },
      "details": [
        { "source": "192.0.2.126", "hostname": "www.exemplo.com.br", "queries": 3 },
        { "source": "192.0.2.126", "hostname": "teste-1796332630.exemplo.com.br", "queries": 2 },
        { "source": "192.0.2.126", "hostname": "teste-1796332631.exemplo.com.br", "queries": 1 }
      ]
    }
  },
  "omitted_domains": 0,
  "omitted_queries": 0,
  "limits_hit": [],
  "workloads": {
    "192.0.2.126": { "namespace": "loja", "pod": "vitrine-7d9f" }
  }
}
```

## Campos

### Identificação

| Campo | Tipo | Descrição |
|---|---|---|
| `schema_version` | inteiro | Versão do contrato. Ausente no formato experimental |
| `sample_id` | texto | Identificador da amostra, único por sensor: instante da captura e oito dígitos aleatórios. É a chave da idempotência |
| `timestamp` | texto | Início da captura, em UTC: `AAAA-MM-DDTHH:MM:SSZ` |
| `environment_id` | texto | Ambiente criado no Mission Control. Precisa ser o ambiente do token |
| `cluster_id` | texto | Cluster ou grupo de servidores dentro do ambiente. Pode ser vazio |
| `sensor_id` | texto | Identificador do sensor no ambiente. Padrão: `<cluster>/<nó>` |
| `sensor_version` | texto | Versão do sensor |
| `platform` | texto | `openshift`, `kubernetes` ou `linux` |
| `node` | texto | Nome do nó ou do servidor |

### Captura

| Campo | Tipo | Descrição |
|---|---|---|
| `capture_status` | texto | `ok`: a captura funcionou, mesmo que sem consultas. `partial`: funcionou, mas o kernel descartou pacotes ou o limite de pacotes foi atingido. `failed`: não houve captura, ou a amostra anterior foi recusada pelo Mission Control e esta é só o aviso disso |
| `capture_error` | texto | Motivo da falha. Só aparece com `failed` |
| `capture_mode` | texto | `sampled` (captura curta a cada intervalo), `continuous` (uma captura atrás da outra) ou `manual` (comandos `amostra` e `analisar`) |
| `interval_seconds` | inteiro | Intervalo entre o início de duas capturas |
| `sample_seconds` | inteiro | Duração configurada da captura |
| `capture_duration` | número | Duração medida da captura, em segundos. É o divisor das taxas |
| `interface` | texto | Interface de captura |
| `dns_servers` | lista | Servidores DNS observados. Vazia quando todos os destinos são observados |
| `ports` | lista | Portas de destino observadas |
| `excluded_suffixes` | lista | Sufixos internos que ficaram fora da contagem |
| `domain_method` | texto | `psl`: domínios agrupados pela Public Suffix List. `fallback`: lista ausente, agrupados pelos dois últimos rótulos |
| `packets_captured`, `packets_received`, `packets_dropped` | inteiro ou `null` | Estatísticas do tcpdump: pacotes entregues, recebidos pelo filtro e descartados pelo kernel. `null` quando não houve captura |

**Zero consultas e falha de captura são coisas diferentes.** Uma amostra com `capture_status: "ok"` e `total_queries: 0` diz que o sensor olhou e não viu consultas. Uma amostra `failed` diz que ele não conseguiu olhar: ela também é enviada, para o painel mostrar o sensor como "com falha", e não como silencioso.

### Contagens

| Campo | Tipo | Descrição |
|---|---|---|
| `queries_seen` | inteiro | Consultas reconhecidas na captura, antes de qualquer filtro |
| `queries_excluded` | inteiro | Consultas a sufixos internos, à raiz e ao próprio Mission Control |
| `queries_invalid` | inteiro | Nomes fora do formato esperado, descartados |
| `queries_duplicated` | inteiro | O mesmo pacote visto mais de uma vez, descartado |
| `queries_tcp` | inteiro | Entre as contadas, as que vieram por TCP |
| `total_queries` | inteiro | Consultas contadas: `queries_seen` menos as três anteriores |
| `unique_domains`, `unique_fqdns` | inteiro | Domínios registráveis e nomes completos distintos na amostra. São exatos, mesmo quando os limites cortam as listas |
| `query_types` | objeto | Consultas por tipo de registro. O sensor conta pelo nome os tipos de uma lista fixa (`A`, `AAAA`, `TXT`…) e soma os demais em `OTHER`. O Mission Control lê no máximo 64 tipos por objeto e ignora o restante |

### Domínios

`domains` é um objeto em que a chave é o domínio registrável. Os domínios saem em ordem decrescente de consultas.

| Campo | Tipo | Descrição |
|---|---|---|
| `queries` | inteiro | Consultas ao domínio |
| `unique_fqdns` | inteiro | Nomes completos distintos. Exato |
| `unique_sources` | inteiro | IPs de origem distintos. Exato |
| `max_label_length` | inteiro | Maior rótulo do subdomínio, em caracteres, entre todos os nomes consultados |
| `max_name_length` | inteiro | Maior nome completo, em caracteres |
| `query_types` | objeto | Consultas por tipo de registro |
| `hostnames` | objeto | Consultas por nome completo. Até `LS_DNS_MAX_FQDNS` nomes, os mais consultados |
| `sources` | objeto | Consultas por IP de origem. Até `LS_DNS_MAX_ORIGENS` origens |
| `details` | lista | A associação entre origem e nome: `source`, `hostname` e `queries`. Até `LS_DNS_MAX_DETALHES` pares |

**A soma de `details` é sempre igual a `queries`.** O que passa do limite de pares é somado por origem em uma entrada com `hostname` vazio, e o que passa do limite de origens, em uma entrada com `source` e `hostname` vazios. Assim o total por origem continua certo mesmo quando os nomes foram cortados.

### Limites e cargas

| Campo | Tipo | Descrição |
|---|---|---|
| `omitted_domains`, `omitted_queries` | inteiro | Domínios que passaram de `LS_DNS_MAX_DOMINIOS` e as consultas deles. Continuam contados em `total_queries` e `unique_domains` |
| `limits_hit` | lista | Limites atingidos na amostra: `packets`, `domains`, `hostnames`, `sources`, `details` e `payload` |
| `workloads` | objeto | Pod de cada IP de origem, no momento da captura: `namespace` e `pod`. Só no Kubernetes e no OpenShift, para os pods do próprio nó. IPs sem pod conhecido não aparecem |

A associação entre IP e pod é registrada na captura e gravada junto de cada detalhe: se o IP for reaproveitado por outro pod depois, o histórico não muda.

## Envio

```
POST /api/dns/metrics
Authorization: Bearer <token do ambiente>
Content-Type: application/json
```

| Resposta | Significado | O que o sensor faz |
|---|---|---|
| `200` | Amostra gravada. Com `"duplicada": true`, ela já tinha sido recebida | Segue |
| `400`, `413`, `422` | JSON inválido, grande demais ou fora do contrato | Descarta a amostra, registra o motivo e envia uma amostra mínima, com `capture_status: "failed"`, para o painel mostrar a recusa. Não tenta de novo |
| `401`, `403` | Token ausente, inválido ou de outro ambiente | Descarta e registra |
| `429` | Mais amostras por minuto do que o permitido para o sensor | Tenta de novo, com espera crescente |
| `5xx`, sem resposta | Mission Control indisponível | Tenta de novo, até `LS_DNS_TENTATIVAS`. Depois, guarda no buffer, se houver |

- **Idempotência.** O par sensor e `sample_id` é único. Reenviar uma amostra, por nova tentativa ou pelo buffer, não a conta duas vezes.
- **Relógio.** Amostras com `timestamp` mais de dez minutos no futuro, ou anteriores à retenção dos detalhes, são recusadas.
- **Tamanho.** O sensor mantém o JSON abaixo de `LS_DNS_MAX_CARGA` (512 KiB), reduzindo os limites de cardinalidade se for preciso; nesse caso `limits_hit` traz `payload`. Se nem assim couber, vão só os totais, com `domains` vazio. O Mission Control recusa acima de `MC_DNS_MAX_CARGA` (1 MiB).

## Formato experimental

O JSON do primeiro experimento, sem `schema_version`, continua aceito:

```json
{
  "timestamp": "2026-12-03T21:17:06Z",
  "node": "no-exemplo-1",
  "sample_seconds": 10,
  "total_queries": 6,
  "unique_domains": 1,
  "domains": {
    "exemplo.com.br": {
      "queries": 6,
      "unique_fqdns": 3,
      "hostnames": { "www.exemplo.com.br": 3 },
      "sources": { "192.0.2.126": 6 }
    }
  }
}
```

O que falta nele é deduzido assim:

- o ambiente é o do token, e o sensor é identificado pelo `node`;
- o identificador da amostra é calculado a partir do nó, do horário e do total, o que mantém a idempotência;
- a captura é tratada como bem-sucedida, com a duração igual a `sample_seconds`;
- com **uma** origem no domínio, cada nome é associado a ela. Com **várias**, os nomes são gravados sem origem: o formato não diz quem consultou o quê.

## Evolução

- Campos novos e opcionais entram sem mudar a versão.
- Remover um campo, ou mudar o tipo ou o significado de um existente, exige um novo `schema_version`. O Mission Control recusa versões que não conhece, em vez de interpretar o que não entende.
