# CVEs críticas da Red Hat

<!-- Gerado por scripts/cves_criticas.py. Não edite manualmente. -->

Lista do pilar [Mitigar](mitigacao-imediata.md): CVEs com nota CVSS v3 da Red Hat igual ou superior a 9,5, publicadas nos últimos 60 dias, que afetam RHEL, OpenShift Container Platform, JBoss EAP (incluindo o JBoss Core Services) ou Ansible Automation Platform. A fonte é a [API Red Hat Security Data](https://docs.redhat.com/en/documentation/red_hat_security_data_api/1.0/html/red_hat_security_data_api/index); a página de cada CVE no portal da Red Hat é a referência completa e a que vale em caso de divergência.

- **Gerada em:** 2026-12-12
- **Janela:** de 2026-10-13 a 2026-12-12
- **CVEs na lista:** 32

A lista é uma fotografia da data acima: a Red Hat publica e revisa CVEs todos os dias. Para atualizar, rode `python3 scripts/cves_criticas.py` e depois `python3 scripts/mission_control.py`.

## Lista

| CVE | Nota | Publicada | Componente e descrição | Tecnologias |
|---|---|---|---|---|
| [CVE-2026-147933](https://access.redhat.com/security/cve/CVE-2026-147933) | 9,6 | 2026-12-09 | chromium-browser: angle: Buffer overflow in ANGLE | RHEL |
| [CVE-2026-147913](https://access.redhat.com/security/cve/CVE-2026-147913) | 9,6 | 2026-12-09 | chromium-browser: angle: Use after free in ANGLE | RHEL |
| [CVE-2026-133569](https://access.redhat.com/security/cve/CVE-2026-133569) | 9,8 | 2026-12-09 | Unbound: Possible arbitrary code execution when jostling a DNS-over-QUIC stream | OpenShift |
| [CVE-2026-133557](https://access.redhat.com/security/cve/CVE-2026-133557) | 9,8 | 2026-12-09 | unbound: Possible arbitrary code execution via the DNS-over-QUIC acknowledgment | OpenShift |
| [CVE-2026-141887](https://access.redhat.com/security/cve/CVE-2026-141887) | 9,6 | 2026-12-08 | chromium-browser: angle: Improper state validation in ANGLE | RHEL |
| [CVE-2026-141885](https://access.redhat.com/security/cve/CVE-2026-141885) | 9,6 | 2026-12-08 | chromium-browser: angle: Buffer overflow in ANGLE | RHEL |
| [CVE-2026-141877](https://access.redhat.com/security/cve/CVE-2026-141877) | 9,6 | 2026-12-08 | chromium-browser: skia: Integer overflow in Skia | RHEL |
| [CVE-2026-141847](https://access.redhat.com/security/cve/CVE-2026-141847) | 9,6 | 2026-12-08 | chromium-browser: skia: Use after free in Skia | RHEL |
| [CVE-2026-141729](https://access.redhat.com/security/cve/CVE-2026-141729) | 9,6 | 2026-12-08 | chromium-browser: angle: Buffer overflow in ANGLE | RHEL |
| [CVE-2026-141692](https://access.redhat.com/security/cve/CVE-2026-141692) | 9,6 | 2026-12-08 | chromium-browser: angle: Out of bounds write in ANGLE | RHEL |
| [CVE-2026-141691](https://access.redhat.com/security/cve/CVE-2026-141691) | 9,6 | 2026-12-08 | chromium-browser: angle: Use after free in ANGLE | RHEL |
| [CVE-2026-141373](https://access.redhat.com/security/cve/CVE-2026-141373) | 9,9 | 2026-12-08 | operator-framework-olm, k8s.io/client-go: operator-framework-olm: catalog-operator service account token disclosure via crafted owner references | OpenShift |
| [CVE-2026-137827](https://access.redhat.com/security/cve/CVE-2026-137827) | 9,8 | 2026-12-08 | mod_http2: httpd: mod_http2: race condition in host name lookups can lead to heap corruption and possible RCE | RHEL, JBoss EAP |
| [CVE-2026-133354](https://access.redhat.com/security/cve/CVE-2026-133354) | 9,9 | 2026-12-08 | openshift4/ose-operator-lifecycle-manager: openshift4/ose-operator-lifecycle-manager-rhel9: openshift5/ose-operator-lifecycle-manager-rhel9: OLMv0 role aggrega… | OpenShift |
| [CVE-2026-126533](https://access.redhat.com/security/cve/CVE-2026-126533) | 9,9 | 2026-12-08 | kubernetes: k8s.io/client-go: kubernetes: kube-controller-manager service account token disclosure via crafted owner references | OpenShift |
| [CVE-2026-140094](https://access.redhat.com/security/cve/CVE-2026-140094) | 9,9 | 2026-11-30 | openshift-apiserver: OpenShift: unauthorized TemplateInstance spec.requester.groups privilege escalation | OpenShift |
| [CVE-2026-139120](https://access.redhat.com/security/cve/CVE-2026-139120) | 9,8 | 2026-11-30 | kernel: kernel: arbitrary code execution via race condition in blk-mq queue initialization | RHEL, OpenShift |
| [CVE-2026-115422](https://access.redhat.com/security/cve/CVE-2026-115422) | 9,8 | 2026-11-30 | 389-ds-base: 389-ds-base: VLV response metadata exposes protected LDAP attribute values | RHEL |
| [CVE-2026-108122](https://access.redhat.com/security/cve/CVE-2026-108122) | 9,8 | 2026-11-30 | freeipa: freeipa: predictable all-zero NT hash accepted for Samba pass-the-hash authentication when NTHash generation is disabled | RHEL |
| [CVE-2026-136411](https://access.redhat.com/security/cve/CVE-2026-136411) | 9,8 | 2026-11-24 | busybox: BusyBox through 1.38.0 tftpd Absolute Path Traversal via networking/tftp.c | RHEL |
| [CVE-2026-116032](https://access.redhat.com/security/cve/CVE-2026-116032) | 9,8 | 2026-11-23 | mod_perl: Apache Perl: Stack buffer overflow in Apache2::Module::loaded() | RHEL |
| [CVE-2026-132825](https://access.redhat.com/security/cve/CVE-2026-132825) | 9,8 | 2026-11-19 | ruby: ruby: Heap-based buffer overflow via string case conversion | RHEL |
| [CVE-2026-131054](https://access.redhat.com/security/cve/CVE-2026-131054) | 9,6 | 2026-11-17 | chromium-browser: angle: Out of bounds write in ANGLE | RHEL |
| [CVE-2026-114938](https://access.redhat.com/security/cve/CVE-2026-114938) | 9,8 | 2026-11-17 | OpenJDK: OpenJDK: remote code execution via memory corruption on x86-64 systems with AVX-512 VBMI | RHEL |
| [CVE-2026-126846](https://access.redhat.com/security/cve/CVE-2026-126846) | 9,6 | 2026-11-11 | chromium-browser: skia: Use after free in Skia | RHEL |
| [CVE-2026-119618](https://access.redhat.com/security/cve/CVE-2026-119618) | 9,8 | 2026-11-11 | httpd:2.4/mod_http2: mod_http2: httpd: Remote code execution in mod_http2 | RHEL, JBoss EAP |
| [CVE-2026-121229](https://access.redhat.com/security/cve/CVE-2026-121229) | 9,6 | 2026-11-03 | chromium-browser: angle: Memory corruption in ANGLE | RHEL |
| [CVE-2026-118348](https://access.redhat.com/security/cve/CVE-2026-118348) | 9,6 | 2026-10-27 | chromium-browser: skia: Improper input validation in Skia | RHEL |
| [CVE-2026-113341](https://access.redhat.com/security/cve/CVE-2026-113341) | 9,6 | 2026-10-20 | chromium-browser: skia: Memory corruption in Skia | RHEL |
| [CVE-2026-98432](https://access.redhat.com/security/cve/CVE-2026-98432) | 9,8 | 2026-10-15 | kernel: ipv4: free inet_opt and ireq_opt after an RCU grace period | RHEL, OpenShift |
| [CVE-2026-97229](https://access.redhat.com/security/cve/CVE-2026-97229) | 9,8 | 2026-10-13 | ruby: integer overflow issue in CI/CD regular expression compiler | RHEL |
| [CVE-2026-110152](https://access.redhat.com/security/cve/CVE-2026-110152) | 9,6 | 2026-10-13 | chromium-browser: angle: Buffer overflow in ANGLE | RHEL |

## Produtos afetados

### CVE-2026-147933

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |

### CVE-2026-147913

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |

### CVE-2026-133569

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-133557

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-141887

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |

### CVE-2026-141885

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |

### CVE-2026-141877

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |

### CVE-2026-141847

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |

### CVE-2026-141729

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |

### CVE-2026-141692

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |

### CVE-2026-141691

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |

### CVE-2026-141373

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4.12 | Correção publicada | [RHSA-2026:110674](https://access.redhat.com/errata/RHSA-2026:110674) |
| OpenShift | Red Hat OpenShift Container Platform 4.14 | Correção publicada | [RHSA-2026:110672](https://access.redhat.com/errata/RHSA-2026:110672) |
| OpenShift | Red Hat OpenShift Container Platform 4.16 | Correção publicada | [RHSA-2026:110673](https://access.redhat.com/errata/RHSA-2026:110673) |
| OpenShift | Red Hat OpenShift Container Platform 4.18 | Correção publicada | [RHSA-2026:110671](https://access.redhat.com/errata/RHSA-2026:110671) |
| OpenShift | Red Hat OpenShift Container Platform 4.19 | Correção publicada | [RHSA-2026:108662](https://access.redhat.com/errata/RHSA-2026:108662) |
| OpenShift | Red Hat OpenShift Container Platform 4.20 | Correção publicada | [RHSA-2026:108661](https://access.redhat.com/errata/RHSA-2026:108661) |
| OpenShift | Red Hat OpenShift Container Platform 4.21 | Correção publicada | [RHSA-2026:108660](https://access.redhat.com/errata/RHSA-2026:108660) |
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:108659](https://access.redhat.com/errata/RHSA-2026:108659) |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:108005](https://access.redhat.com/errata/RHSA-2026:108005) |

### CVE-2026-137827

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:112930](https://access.redhat.com/errata/RHSA-2026:112930) |
| RHEL | Red Hat Enterprise Linux 10.2 Extended Update Support | Correção publicada | [RHSA-2026:113684](https://access.redhat.com/errata/RHSA-2026:113684) |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:113680](https://access.redhat.com/errata/RHSA-2026:113680) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:113232](https://access.redhat.com/errata/RHSA-2026:113232) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:113683](https://access.redhat.com/errata/RHSA-2026:113683) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:113681](https://access.redhat.com/errata/RHSA-2026:113681) |
| RHEL | Red Hat Enterprise Linux 9.8 Extended Update Support | Correção publicada | [RHSA-2026:113682](https://access.redhat.com/errata/RHSA-2026:113682) |
| JBoss EAP | Red Hat JBoss Core Services | Afetado, sem correção publicada | — |

### CVE-2026-133354

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:108005](https://access.redhat.com/errata/RHSA-2026:108005) |

### CVE-2026-126533

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 4.12 | Correção publicada | [RHSA-2026:110674](https://access.redhat.com/errata/RHSA-2026:110674) |
| OpenShift | Red Hat OpenShift Container Platform 4.14 | Correção publicada | [RHSA-2026:110672](https://access.redhat.com/errata/RHSA-2026:110672) |
| OpenShift | Red Hat OpenShift Container Platform 4.16 | Correção publicada | [RHSA-2026:110673](https://access.redhat.com/errata/RHSA-2026:110673) |
| OpenShift | Red Hat OpenShift Container Platform 4.18 | Correção publicada | [RHSA-2026:110671](https://access.redhat.com/errata/RHSA-2026:110671) |
| OpenShift | Red Hat OpenShift Container Platform 4.19 | Correção publicada | [RHSA-2026:108662](https://access.redhat.com/errata/RHSA-2026:108662) |
| OpenShift | Red Hat OpenShift Container Platform 4.20 | Correção publicada | [RHSA-2026:108661](https://access.redhat.com/errata/RHSA-2026:108661) |
| OpenShift | Red Hat OpenShift Container Platform 4.21 | Correção publicada | [RHSA-2026:108660](https://access.redhat.com/errata/RHSA-2026:108660) |
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:108659](https://access.redhat.com/errata/RHSA-2026:108659) |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:108005](https://access.redhat.com/errata/RHSA-2026:108005) |

### CVE-2026-140094

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-139120

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 7 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:112703](https://access.redhat.com/errata/RHSA-2026:112703) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:112703](https://access.redhat.com/errata/RHSA-2026:112703) |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:111509](https://access.redhat.com/errata/RHSA-2026:111509) |
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-115422

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:105345](https://access.redhat.com/errata/RHSA-2026:105345) |
| RHEL | Red Hat Enterprise Linux 10.0 Extended Update Support | Correção publicada | [RHSA-2026:105336](https://access.redhat.com/errata/RHSA-2026:105336) |
| RHEL | Red Hat Enterprise Linux 10.2 Extended Update Support | Correção publicada | [RHSA-2026:105343](https://access.redhat.com/errata/RHSA-2026:105343) |
| RHEL | Red Hat Enterprise Linux 6 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 7 Extended Lifecycle Support | Correção publicada | [RHSA-2026:105342](https://access.redhat.com/errata/RHSA-2026:105342) |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:105341](https://access.redhat.com/errata/RHSA-2026:105341) |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:105337](https://access.redhat.com/errata/RHSA-2026:105337) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:105337](https://access.redhat.com/errata/RHSA-2026:105337) |
| RHEL | Red Hat Enterprise Linux 8.6 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:105335](https://access.redhat.com/errata/RHSA-2026:105335) |
| RHEL | Red Hat Enterprise Linux 8.6 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:105335](https://access.redhat.com/errata/RHSA-2026:105335) |
| RHEL | Red Hat Enterprise Linux 8.8 Telecommunications Update Service | Correção publicada | [RHSA-2026:105340](https://access.redhat.com/errata/RHSA-2026:105340) |
| RHEL | Red Hat Enterprise Linux 8.8 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:105340](https://access.redhat.com/errata/RHSA-2026:105340) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:105344](https://access.redhat.com/errata/RHSA-2026:105344) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:105334](https://access.redhat.com/errata/RHSA-2026:105334) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:105697](https://access.redhat.com/errata/RHSA-2026:105697) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:105698](https://access.redhat.com/errata/RHSA-2026:105698) |
| RHEL | Red Hat Enterprise Linux 9.8 Extended Update Support | Correção publicada | [RHSA-2026:105346](https://access.redhat.com/errata/RHSA-2026:105346) |

### CVE-2026-108122

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:105882](https://access.redhat.com/errata/RHSA-2026:105882) |
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:105881](https://access.redhat.com/errata/RHSA-2026:105881) |

### CVE-2026-136411

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |

### CVE-2026-116032

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |

### CVE-2026-132825

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:102714](https://access.redhat.com/errata/RHSA-2026:102714), [RHSA-2026:102715](https://access.redhat.com/errata/RHSA-2026:102715) |
| RHEL | Red Hat Enterprise Linux 10.0 Extended Update Support | Correção publicada | [RHSA-2026:103851](https://access.redhat.com/errata/RHSA-2026:103851) |
| RHEL | Red Hat Enterprise Linux 10.2 Extended Update Support | Correção publicada | [RHSA-2026:103790](https://access.redhat.com/errata/RHSA-2026:103790), [RHSA-2026:104034](https://access.redhat.com/errata/RHSA-2026:104034) |
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:102909](https://access.redhat.com/errata/RHSA-2026:102909), [RHSA-2026:102928](https://access.redhat.com/errata/RHSA-2026:102928) |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:103846](https://access.redhat.com/errata/RHSA-2026:103846) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:103846](https://access.redhat.com/errata/RHSA-2026:103846) |
| RHEL | Red Hat Enterprise Linux 8.6 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:103842](https://access.redhat.com/errata/RHSA-2026:103842) |
| RHEL | Red Hat Enterprise Linux 8.6 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:103842](https://access.redhat.com/errata/RHSA-2026:103842) |
| RHEL | Red Hat Enterprise Linux 8.8 Telecommunications Update Service | Correção publicada | [RHSA-2026:103843](https://access.redhat.com/errata/RHSA-2026:103843) |
| RHEL | Red Hat Enterprise Linux 8.8 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:103843](https://access.redhat.com/errata/RHSA-2026:103843) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:102854](https://access.redhat.com/errata/RHSA-2026:102854), [RHSA-2026:102869](https://access.redhat.com/errata/RHSA-2026:102869), [RHSA-2026:102883](https://access.redhat.com/errata/RHSA-2026:102883) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:104037](https://access.redhat.com/errata/RHSA-2026:104037) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:103805](https://access.redhat.com/errata/RHSA-2026:103805), [RHSA-2026:104036](https://access.redhat.com/errata/RHSA-2026:104036) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:103850](https://access.redhat.com/errata/RHSA-2026:103850), [RHSA-2026:104038](https://access.redhat.com/errata/RHSA-2026:104038) |
| RHEL | Red Hat Enterprise Linux 9.8 Extended Update Support | Correção publicada | [RHSA-2026:103804](https://access.redhat.com/errata/RHSA-2026:103804), [RHSA-2026:103943](https://access.redhat.com/errata/RHSA-2026:103943), [RHSA-2026:104035](https://access.redhat.com/errata/RHSA-2026:104035) |

### CVE-2026-131054

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:102842](https://access.redhat.com/errata/RHSA-2026:102842) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:102841](https://access.redhat.com/errata/RHSA-2026:102841) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:107652](https://access.redhat.com/errata/RHSA-2026:107652) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:107654](https://access.redhat.com/errata/RHSA-2026:107654) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:107653](https://access.redhat.com/errata/RHSA-2026:107653) |
| RHEL | Red Hat Enterprise Linux 9.8 Extended Update Support | Correção publicada | [RHSA-2026:107655](https://access.redhat.com/errata/RHSA-2026:107655) |

### CVE-2026-114938

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:100568](https://access.redhat.com/errata/RHSA-2026:100568), [RHSA-2026:100572](https://access.redhat.com/errata/RHSA-2026:100572) |
| RHEL | Red Hat Enterprise Linux 10.0 Extended Update Support | Correção publicada | [RHSA-2026:100568](https://access.redhat.com/errata/RHSA-2026:100568) |
| RHEL | Red Hat Enterprise Linux 10.2 Extended Update Support | Correção publicada | [RHSA-2026:100568](https://access.redhat.com/errata/RHSA-2026:100568), [RHSA-2026:100572](https://access.redhat.com/errata/RHSA-2026:100572) |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:100563](https://access.redhat.com/errata/RHSA-2026:100563), [RHSA-2026:100567](https://access.redhat.com/errata/RHSA-2026:100567) |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:100563](https://access.redhat.com/errata/RHSA-2026:100563) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:100563](https://access.redhat.com/errata/RHSA-2026:100563) |
| RHEL | Red Hat Enterprise Linux 8.6 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:100563](https://access.redhat.com/errata/RHSA-2026:100563) |
| RHEL | Red Hat Enterprise Linux 8.6 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:100563](https://access.redhat.com/errata/RHSA-2026:100563) |
| RHEL | Red Hat Enterprise Linux 8.8 Telecommunications Update Service | Correção publicada | [RHSA-2026:100563](https://access.redhat.com/errata/RHSA-2026:100563) |
| RHEL | Red Hat Enterprise Linux 8.8 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:100563](https://access.redhat.com/errata/RHSA-2026:100563) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:100564](https://access.redhat.com/errata/RHSA-2026:100564), [RHSA-2026:100567](https://access.redhat.com/errata/RHSA-2026:100567), [RHSA-2026:100571](https://access.redhat.com/errata/RHSA-2026:100571) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:100564](https://access.redhat.com/errata/RHSA-2026:100564) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:100564](https://access.redhat.com/errata/RHSA-2026:100564), [RHSA-2026:100567](https://access.redhat.com/errata/RHSA-2026:100567) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:100564](https://access.redhat.com/errata/RHSA-2026:100564), [RHSA-2026:100567](https://access.redhat.com/errata/RHSA-2026:100567) |
| RHEL | Red Hat Enterprise Linux 9.8 Extended Update Support | Correção publicada | [RHSA-2026:100564](https://access.redhat.com/errata/RHSA-2026:100564), [RHSA-2026:100567](https://access.redhat.com/errata/RHSA-2026:100567), [RHSA-2026:100571](https://access.redhat.com/errata/RHSA-2026:100571) |

### CVE-2026-126846

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |

### CVE-2026-119618

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:98978](https://access.redhat.com/errata/RHSA-2026:98978) |
| RHEL | Red Hat Enterprise Linux 10.0 Extended Update Support | Correção publicada | [RHSA-2026:98953](https://access.redhat.com/errata/RHSA-2026:98953) |
| RHEL | Red Hat Enterprise Linux 10.2 Extended Update Support | Correção publicada | [RHSA-2026:98979](https://access.redhat.com/errata/RHSA-2026:98979) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:98981](https://access.redhat.com/errata/RHSA-2026:98981) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:98968](https://access.redhat.com/errata/RHSA-2026:98968) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:98954](https://access.redhat.com/errata/RHSA-2026:98954) |
| RHEL | Red Hat Enterprise Linux 9.8 Extended Update Support | Correção publicada | [RHSA-2026:98982](https://access.redhat.com/errata/RHSA-2026:98982) |
| JBoss EAP | JBoss Core Services for RHEL 8 | Correção publicada | [RHSA-2026:100550](https://access.redhat.com/errata/RHSA-2026:100550) |
| JBoss EAP | Red Hat JBoss Core Services 2.4.62.SP7 | Correção publicada | [RHSA-2026:100552](https://access.redhat.com/errata/RHSA-2026:100552) |

### CVE-2026-121229

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |

### CVE-2026-118348

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:96080](https://access.redhat.com/errata/RHSA-2026:96080) |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:104848](https://access.redhat.com/errata/RHSA-2026:104848) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:104848](https://access.redhat.com/errata/RHSA-2026:104848) |
| RHEL | Red Hat Enterprise Linux 8.6 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:104849](https://access.redhat.com/errata/RHSA-2026:104849) |
| RHEL | Red Hat Enterprise Linux 8.6 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:104849](https://access.redhat.com/errata/RHSA-2026:104849) |
| RHEL | Red Hat Enterprise Linux 8.8 Telecommunications Update Service | Correção publicada | [RHSA-2026:104850](https://access.redhat.com/errata/RHSA-2026:104850) |
| RHEL | Red Hat Enterprise Linux 8.8 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:104850](https://access.redhat.com/errata/RHSA-2026:104850) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:95194](https://access.redhat.com/errata/RHSA-2026:95194), [RHSA-2026:98455](https://access.redhat.com/errata/RHSA-2026:98455) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:107652](https://access.redhat.com/errata/RHSA-2026:107652) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:107654](https://access.redhat.com/errata/RHSA-2026:107654) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:107653](https://access.redhat.com/errata/RHSA-2026:107653) |

### CVE-2026-113341

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |

### CVE-2026-98432

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:93413](https://access.redhat.com/errata/RHSA-2026:93413), [RHSA-2026:98608](https://access.redhat.com/errata/RHSA-2026:98608) |
| RHEL | Red Hat Enterprise Linux 10.0 Extended Update Support | Correção publicada | [RHSA-2026:94508](https://access.redhat.com/errata/RHSA-2026:94508) |
| RHEL | Red Hat Enterprise Linux 10.2 Extended Update Support | Correção publicada | [RHSA-2026:100694](https://access.redhat.com/errata/RHSA-2026:100694) |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:100525](https://access.redhat.com/errata/RHSA-2026:100525), [RHSA-2026:93414](https://access.redhat.com/errata/RHSA-2026:93414), [RHSA-2026:93415](https://access.redhat.com/errata/RHSA-2026:93415) |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:94623](https://access.redhat.com/errata/RHSA-2026:94623) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:94623](https://access.redhat.com/errata/RHSA-2026:94623) |
| RHEL | Red Hat Enterprise Linux 8.6 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:94996](https://access.redhat.com/errata/RHSA-2026:94996) |
| RHEL | Red Hat Enterprise Linux 8.6 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:94996](https://access.redhat.com/errata/RHSA-2026:94996) |
| RHEL | Red Hat Enterprise Linux 8.8 Telecommunications Update Service | Correção publicada | [RHSA-2026:94303](https://access.redhat.com/errata/RHSA-2026:94303) |
| RHEL | Red Hat Enterprise Linux 8.8 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:100524](https://access.redhat.com/errata/RHSA-2026:100524), [RHSA-2026:94303](https://access.redhat.com/errata/RHSA-2026:94303) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:93412](https://access.redhat.com/errata/RHSA-2026:93412), [RHSA-2026:97873](https://access.redhat.com/errata/RHSA-2026:97873) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:100521](https://access.redhat.com/errata/RHSA-2026:100521), [RHSA-2026:94477](https://access.redhat.com/errata/RHSA-2026:94477), [RHSA-2026:94558](https://access.redhat.com/errata/RHSA-2026:94558) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:100523](https://access.redhat.com/errata/RHSA-2026:100523), [RHSA-2026:94109](https://access.redhat.com/errata/RHSA-2026:94109) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:100693](https://access.redhat.com/errata/RHSA-2026:100693), [RHSA-2026:94438](https://access.redhat.com/errata/RHSA-2026:94438) |
| RHEL | Red Hat Enterprise Linux 9.8 Extended Update Support | Correção publicada | [RHSA-2026:100522](https://access.redhat.com/errata/RHSA-2026:100522) |
| OpenShift | Red Hat OpenShift Container Platform 4.12 | Correção publicada | [RHSA-2026:95416](https://access.redhat.com/errata/RHSA-2026:95416) |
| OpenShift | Red Hat OpenShift Container Platform 4.13 | Correção publicada | [RHSA-2026:95745](https://access.redhat.com/errata/RHSA-2026:95745) |
| OpenShift | Red Hat OpenShift Container Platform 4.14 | Correção publicada | [RHSA-2026:95508](https://access.redhat.com/errata/RHSA-2026:95508) |
| OpenShift | Red Hat OpenShift Container Platform 4.15 | Correção publicada | [RHSA-2026:95755](https://access.redhat.com/errata/RHSA-2026:95755) |
| OpenShift | Red Hat OpenShift Container Platform 4.16 | Correção publicada | [RHSA-2026:95229](https://access.redhat.com/errata/RHSA-2026:95229) |
| OpenShift | Red Hat OpenShift Container Platform 4.17 | Correção publicada | [RHSA-2026:96282](https://access.redhat.com/errata/RHSA-2026:96282) |
| OpenShift | Red Hat OpenShift Container Platform 4.18 | Correção publicada | [RHSA-2026:95104](https://access.redhat.com/errata/RHSA-2026:95104) |
| OpenShift | Red Hat OpenShift Container Platform 4.19 | Correção publicada | [RHSA-2026:95523](https://access.redhat.com/errata/RHSA-2026:95523) |
| OpenShift | Red Hat OpenShift Container Platform 4.20 | Correção publicada | [RHSA-2026:95377](https://access.redhat.com/errata/RHSA-2026:95377) |
| OpenShift | Red Hat OpenShift Container Platform 4.21 | Correção publicada | [RHSA-2026:95408](https://access.redhat.com/errata/RHSA-2026:95408) |
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:95346](https://access.redhat.com/errata/RHSA-2026:95346) |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:94537](https://access.redhat.com/errata/RHSA-2026:94537) |

### CVE-2026-97229

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:102714](https://access.redhat.com/errata/RHSA-2026:102714), [RHSA-2026:102715](https://access.redhat.com/errata/RHSA-2026:102715), [RHSA-2026:96233](https://access.redhat.com/errata/RHSA-2026:96233), [RHSA-2026:96235](https://access.redhat.com/errata/RHSA-2026:96235) |
| RHEL | Red Hat Enterprise Linux 10.0 Extended Update Support | Correção publicada | [RHSA-2026:103851](https://access.redhat.com/errata/RHSA-2026:103851) |
| RHEL | Red Hat Enterprise Linux 6 | Sem correção prevista | — |
| RHEL | Red Hat Enterprise Linux 7 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:102534](https://access.redhat.com/errata/RHSA-2026:102534), [RHSA-2026:102909](https://access.redhat.com/errata/RHSA-2026:102909) |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:103846](https://access.redhat.com/errata/RHSA-2026:103846) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:103846](https://access.redhat.com/errata/RHSA-2026:103846) |
| RHEL | Red Hat Enterprise Linux 8.6 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:103842](https://access.redhat.com/errata/RHSA-2026:103842) |
| RHEL | Red Hat Enterprise Linux 8.6 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:103842](https://access.redhat.com/errata/RHSA-2026:103842) |
| RHEL | Red Hat Enterprise Linux 8.8 Telecommunications Update Service | Correção publicada | [RHSA-2026:103843](https://access.redhat.com/errata/RHSA-2026:103843) |
| RHEL | Red Hat Enterprise Linux 8.8 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:103843](https://access.redhat.com/errata/RHSA-2026:103843) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:102869](https://access.redhat.com/errata/RHSA-2026:102869), [RHSA-2026:102883](https://access.redhat.com/errata/RHSA-2026:102883), [RHSA-2026:96067](https://access.redhat.com/errata/RHSA-2026:96067), [RHSA-2026:96068](https://access.redhat.com/errata/RHSA-2026:96068), [RHSA-2026:96120](https://access.redhat.com/errata/RHSA-2026:96120) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:104037](https://access.redhat.com/errata/RHSA-2026:104037) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:103805](https://access.redhat.com/errata/RHSA-2026:103805), [RHSA-2026:104036](https://access.redhat.com/errata/RHSA-2026:104036) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:103848](https://access.redhat.com/errata/RHSA-2026:103848), [RHSA-2026:103850](https://access.redhat.com/errata/RHSA-2026:103850) |

### CVE-2026-110152

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
