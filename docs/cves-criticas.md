# CVEs críticas da Red Hat

<!-- Gerado por scripts/cves_criticas.py. Não edite manualmente. -->

Lista do pilar [Mitigar](mitigacao-imediata.md): CVEs com nota CVSS v3 da Red Hat igual ou superior a 9,5, publicadas nos últimos 60 dias, que afetam RHEL, OpenShift Container Platform, JBoss EAP (incluindo o JBoss Core Services) ou Ansible Automation Platform. A fonte é a [API Red Hat Security Data](https://docs.redhat.com/en/documentation/red_hat_security_data_api/1.0/html/red_hat_security_data_api/index); a página de cada CVE no portal da Red Hat é a referência completa e a que vale em caso de divergência.

- **Gerada em:** 2026-12-22
- **Janela:** de 2026-10-23 a 2026-12-22
- **CVEs na lista:** 40

A lista é uma fotografia da data acima: a Red Hat publica e revisa CVEs todos os dias. Para atualizar, rode `python3 scripts/cves_criticas.py` e depois `python3 scripts/mission_control.py`.

## Lista

| CVE | Nota | Publicada | Componente e descrição | Tecnologias |
|---|---|---|---|---|
| [CVE-2026-146213](https://access.redhat.com/security/cve/CVE-2026-146213) | 9,8 | 2026-12-16 | kernel: kernel: Out-of-bounds memory write in NVMe over TCP target via header digest enabling | RHEL, OpenShift |
| [CVE-2026-146028](https://access.redhat.com/security/cve/CVE-2026-146028) | 9,8 | 2026-12-16 | kernel: kernel: Security policy bypass via IPv6 fragment processing flaw | RHEL, OpenShift |
| [CVE-2026-137554](https://access.redhat.com/security/cve/CVE-2026-137554) | 9,8 | 2026-12-16 | 389-ds-base: 389-ds-base: dynamic-certificate backend allows unauthenticated modification of the NSS certificate trust store | RHEL |
| [CVE-2026-155150](https://access.redhat.com/security/cve/CVE-2026-155150) | 9,9 | 2026-12-09 | openshift4/topology-aware-lifecycle-manager-rhel8-operator: openshift4/topology-aware-lifecycle-manager-rhel9-operator: openshift5/topology-aware-lifecycle-man… | OpenShift |
| [CVE-2026-155066](https://access.redhat.com/security/cve/CVE-2026-155066) | 9,9 | 2026-12-09 | openshift4/o-cloud-manager-rhel9-operator: openshift5/o-cloud-manager-rhel9-operator: oran-o2ims: potential privilege escalation due to OLMv0 RBAC role aggrega… | OpenShift |
| [CVE-2026-151681](https://access.redhat.com/security/cve/CVE-2026-151681) | 9,9 | 2026-12-09 | ansible-automation-platform/automation-portal-rhel9-operator: potential privilege escalation due to OLMv0 RBAC role aggregation | AAP |
| [CVE-2026-147933](https://access.redhat.com/security/cve/CVE-2026-147933) | 9,6 | 2026-12-09 | chromium-browser: angle: Buffer overflow in ANGLE | RHEL |
| [CVE-2026-147913](https://access.redhat.com/security/cve/CVE-2026-147913) | 9,6 | 2026-12-09 | chromium-browser: angle: Use after free in ANGLE | RHEL |
| [CVE-2026-141887](https://access.redhat.com/security/cve/CVE-2026-141887) | 9,6 | 2026-12-08 | chromium-browser: angle: Improper state validation in ANGLE | RHEL |
| [CVE-2026-141885](https://access.redhat.com/security/cve/CVE-2026-141885) | 9,6 | 2026-12-08 | chromium-browser: angle: Buffer overflow in ANGLE | RHEL |
| [CVE-2026-141877](https://access.redhat.com/security/cve/CVE-2026-141877) | 9,6 | 2026-12-08 | chromium-browser: skia: Integer overflow in Skia | RHEL |
| [CVE-2026-141847](https://access.redhat.com/security/cve/CVE-2026-141847) | 9,6 | 2026-12-08 | chromium-browser: skia: Use after free in Skia | RHEL |
| [CVE-2026-141729](https://access.redhat.com/security/cve/CVE-2026-141729) | 9,6 | 2026-12-08 | chromium-browser: angle: Buffer overflow in ANGLE | RHEL |
| [CVE-2026-141692](https://access.redhat.com/security/cve/CVE-2026-141692) | 9,6 | 2026-12-08 | chromium-browser: angle: Out of bounds write in ANGLE | RHEL |
| [CVE-2026-141691](https://access.redhat.com/security/cve/CVE-2026-141691) | 9,6 | 2026-12-08 | chromium-browser: angle: Use after free in ANGLE | RHEL |
| [CVE-2026-141373](https://access.redhat.com/security/cve/CVE-2026-141373) | 9,9 | 2026-12-08 | operator-framework-olm, k8s.io/client-go: operator-framework-olm: catalog-operator service account token disclosure via crafted owner references | OpenShift |
| [CVE-2026-137827](https://access.redhat.com/security/cve/CVE-2026-137827) | 9,8 | 2026-12-08 | mod_http2: httpd: mod_http2: race condition in host name lookups can lead to heap corruption and possible RCE | RHEL, JBoss EAP |
| [CVE-2026-133354](https://access.redhat.com/security/cve/CVE-2026-133354) | 9,9 | 2026-12-08 | openshift4/ose-operator-lifecycle-manager: openshift4/ose-operator-lifecycle-manager-rhel9: openshift5/ose-operator-lifecycle-manager-rhel9: rhoai/odh-rhel9-op… | OpenShift |
| [CVE-2026-126533](https://access.redhat.com/security/cve/CVE-2026-126533) | 9,9 | 2026-12-08 | kubernetes: k8s.io/client-go: kubernetes: kube-controller-manager service account token disclosure via crafted owner references | OpenShift |
| [CVE-2026-143576](https://access.redhat.com/security/cve/CVE-2026-143576) | 9,8 | 2026-12-07 | kernel: kernel: Connection state disruption via improper client port lookup in IPVS | RHEL, OpenShift |
| [CVE-2026-147386](https://access.redhat.com/security/cve/CVE-2026-147386) | 9,8 | 2026-12-04 | wasmtime: Cranelift: various jump offsets could overflow at extreme ends of ranges. | RHEL |
| [CVE-2026-147383](https://access.redhat.com/security/cve/CVE-2026-147383) | 9,8 | 2026-12-04 | wasmtime: Cranelift spillslot offsets wrap for very large function frames | RHEL |
| [CVE-2026-143289](https://access.redhat.com/security/cve/CVE-2026-143289) | 9,8 | 2026-12-03 | kernel: kernel: Denial of Service via improper route query packet handling in multicast routing | RHEL, OpenShift |
| [CVE-2026-99891](https://access.redhat.com/security/cve/CVE-2026-99891) | 9,8 | 2026-11-30 | kernel: kernel: ceph: Denial of Service via integer wrap in ceph_mdsmap_decode() | RHEL, OpenShift |
| [CVE-2026-140094](https://access.redhat.com/security/cve/CVE-2026-140094) | 9,9 | 2026-11-30 | openshift-apiserver: OpenShift: unauthorized TemplateInstance spec.requester.groups privilege escalation | OpenShift |
| [CVE-2026-139768](https://access.redhat.com/security/cve/CVE-2026-139768) | 9,8 | 2026-11-30 | kernel: kernel: dlm: buffer overflow via negative length in dlm_search_rsb_tree | RHEL, OpenShift |
| [CVE-2026-139559](https://access.redhat.com/security/cve/CVE-2026-139559) | 9,8 | 2026-11-30 | kernel: kernel: denial of service via crafted extension headers in IPv6 segment routing | RHEL, OpenShift |
| [CVE-2026-139120](https://access.redhat.com/security/cve/CVE-2026-139120) | 9,8 | 2026-11-30 | kernel: kernel: arbitrary code execution via race condition in blk-mq queue initialization | RHEL, OpenShift |
| [CVE-2026-115422](https://access.redhat.com/security/cve/CVE-2026-115422) | 9,8 | 2026-11-30 | 389-ds-base: 389-ds-base: VLV response metadata exposes protected LDAP attribute values | RHEL |
| [CVE-2026-108122](https://access.redhat.com/security/cve/CVE-2026-108122) | 9,8 | 2026-11-30 | freeipa: freeipa: predictable all-zero NT hash accepted for Samba pass-the-hash authentication when NTHash generation is disabled | RHEL |
| [CVE-2026-100017](https://access.redhat.com/security/cve/CVE-2026-100017) | 9,8 | 2026-11-30 | kernel: kernel: Denial of Service via improper packet aggregation in Generic Receive Offload | RHEL, OpenShift |
| [CVE-2026-136411](https://access.redhat.com/security/cve/CVE-2026-136411) | 9,8 | 2026-11-24 | busybox: BusyBox through 1.38.0 tftpd Absolute Path Traversal via networking/tftp.c | RHEL |
| [CVE-2026-116032](https://access.redhat.com/security/cve/CVE-2026-116032) | 9,8 | 2026-11-23 | mod_perl: Apache Perl: Stack buffer overflow in Apache2::Module::loaded() | RHEL |
| [CVE-2026-132825](https://access.redhat.com/security/cve/CVE-2026-132825) | 9,8 | 2026-11-19 | ruby: ruby: Heap-based buffer overflow via string case conversion | RHEL, OpenShift |
| [CVE-2026-131054](https://access.redhat.com/security/cve/CVE-2026-131054) | 9,6 | 2026-11-17 | chromium-browser: angle: Out of bounds write in ANGLE | RHEL |
| [CVE-2026-114938](https://access.redhat.com/security/cve/CVE-2026-114938) | 9,8 | 2026-11-17 | OpenJDK: OpenJDK: remote code execution via memory corruption on x86-64 systems with AVX-512 VBMI | RHEL |
| [CVE-2026-126846](https://access.redhat.com/security/cve/CVE-2026-126846) | 9,6 | 2026-11-11 | chromium-browser: skia: Use after free in Skia | RHEL |
| [CVE-2026-119618](https://access.redhat.com/security/cve/CVE-2026-119618) | 9,8 | 2026-11-11 | httpd:2.4/mod_http2: mod_http2: httpd: Remote code execution in mod_http2 | RHEL, JBoss EAP |
| [CVE-2026-121229](https://access.redhat.com/security/cve/CVE-2026-121229) | 9,6 | 2026-11-03 | chromium-browser: angle: Memory corruption in ANGLE | RHEL |
| [CVE-2026-118348](https://access.redhat.com/security/cve/CVE-2026-118348) | 9,6 | 2026-10-27 | chromium-browser: skia: Improper input validation in Skia | RHEL |

## Produtos afetados

### CVE-2026-146213

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:120680](https://access.redhat.com/errata/RHSA-2026:120680) |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:120186](https://access.redhat.com/errata/RHSA-2026:120186), [RHSA-2026:120187](https://access.redhat.com/errata/RHSA-2026:120187) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:121034](https://access.redhat.com/errata/RHSA-2026:121034) |
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-146028

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-137554

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:116552](https://access.redhat.com/errata/RHSA-2026:116552) |
| RHEL | Red Hat Enterprise Linux 10.2 Extended Update Support | Correção publicada | [RHSA-2026:116551](https://access.redhat.com/errata/RHSA-2026:116551) |

### CVE-2026-155150

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4.12 | Correção publicada | [RHSA-2026:119603](https://access.redhat.com/errata/RHSA-2026:119603) |
| OpenShift | Red Hat OpenShift Container Platform 4.14 | Correção publicada | [RHSA-2026:119604](https://access.redhat.com/errata/RHSA-2026:119604) |
| OpenShift | Red Hat OpenShift Container Platform 4.16 | Correção publicada | [RHSA-2026:119742](https://access.redhat.com/errata/RHSA-2026:119742) |
| OpenShift | Red Hat OpenShift Container Platform 4.18 | Correção publicada | [RHSA-2026:120175](https://access.redhat.com/errata/RHSA-2026:120175) |
| OpenShift | Red Hat OpenShift Container Platform 4.19 | Correção publicada | [RHSA-2026:120553](https://access.redhat.com/errata/RHSA-2026:120553) |
| OpenShift | Red Hat OpenShift Container Platform 4.20 | Correção publicada | [RHSA-2026:120180](https://access.redhat.com/errata/RHSA-2026:120180) |
| OpenShift | Red Hat OpenShift Container Platform 4.21 | Correção publicada | [RHSA-2026:120608](https://access.redhat.com/errata/RHSA-2026:120608) |
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:120684](https://access.redhat.com/errata/RHSA-2026:120684) |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:120864](https://access.redhat.com/errata/RHSA-2026:120864) |

### CVE-2026-155066

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:118210](https://access.redhat.com/errata/RHSA-2026:118210) |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:118192](https://access.redhat.com/errata/RHSA-2026:118192) |

### CVE-2026-151681

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| AAP | Red Hat Ansible Automation Platform 2 | Afetado, sem correção publicada | — |
| AAP | Red Hat Ansible Automation Platform 2.2 | Correção publicada | [RHSA-2026:118105](https://access.redhat.com/errata/RHSA-2026:118105) |
| AAP | Red Hat Ansible Automation Platform 2.3 | Correção publicada | [RHSA-2026:118088](https://access.redhat.com/errata/RHSA-2026:118088) |
| AAP | Red Hat Ansible Automation Platform 2.4 | Correção publicada | [RHSA-2026:118704](https://access.redhat.com/errata/RHSA-2026:118704) |
| AAP | Red Hat Ansible Automation Platform 2.5 | Correção publicada | [RHSA-2026:118706](https://access.redhat.com/errata/RHSA-2026:118706) |
| AAP | Red Hat Ansible Automation Platform 2.6 | Correção publicada | [RHSA-2026:118847](https://access.redhat.com/errata/RHSA-2026:118847) |
| AAP | Red Hat Ansible Automation Platform 2.7 | Correção publicada | [RHSA-2026:118860](https://access.redhat.com/errata/RHSA-2026:118860) |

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
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:115057](https://access.redhat.com/errata/RHSA-2026:115057) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:115008](https://access.redhat.com/errata/RHSA-2026:115008) |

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
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:115057](https://access.redhat.com/errata/RHSA-2026:115057) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:115008](https://access.redhat.com/errata/RHSA-2026:115008) |

### CVE-2026-141877

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:115057](https://access.redhat.com/errata/RHSA-2026:115057) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:115008](https://access.redhat.com/errata/RHSA-2026:115008) |

### CVE-2026-141847

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:115057](https://access.redhat.com/errata/RHSA-2026:115057) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:115008](https://access.redhat.com/errata/RHSA-2026:115008) |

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
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:115057](https://access.redhat.com/errata/RHSA-2026:115057) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:115008](https://access.redhat.com/errata/RHSA-2026:115008) |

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
| OpenShift | Red Hat OpenShift Container Platform 4.17 | Correção publicada | [RHSA-2026:116567](https://access.redhat.com/errata/RHSA-2026:116567) |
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
| RHEL | Red Hat Enterprise Linux 10.0 Extended Update Support | Correção publicada | [RHSA-2026:113732](https://access.redhat.com/errata/RHSA-2026:113732) |
| RHEL | Red Hat Enterprise Linux 10.2 Extended Update Support | Correção publicada | [RHSA-2026:113684](https://access.redhat.com/errata/RHSA-2026:113684) |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:113680](https://access.redhat.com/errata/RHSA-2026:113680) |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:113783](https://access.redhat.com/errata/RHSA-2026:113783) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:113783](https://access.redhat.com/errata/RHSA-2026:113783) |
| RHEL | Red Hat Enterprise Linux 8.6 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:113785](https://access.redhat.com/errata/RHSA-2026:113785) |
| RHEL | Red Hat Enterprise Linux 8.6 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:113785](https://access.redhat.com/errata/RHSA-2026:113785) |
| RHEL | Red Hat Enterprise Linux 8.8 Telecommunications Update Service | Correção publicada | [RHSA-2026:113768](https://access.redhat.com/errata/RHSA-2026:113768) |
| RHEL | Red Hat Enterprise Linux 8.8 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:113768](https://access.redhat.com/errata/RHSA-2026:113768) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:113232](https://access.redhat.com/errata/RHSA-2026:113232) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:113683](https://access.redhat.com/errata/RHSA-2026:113683) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:113681](https://access.redhat.com/errata/RHSA-2026:113681) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:113766](https://access.redhat.com/errata/RHSA-2026:113766) |
| RHEL | Red Hat Enterprise Linux 9.8 Extended Update Support | Correção publicada | [RHSA-2026:113682](https://access.redhat.com/errata/RHSA-2026:113682) |
| JBoss EAP | JBoss Core Services for RHEL 8 | Correção publicada | [RHSA-2026:115147](https://access.redhat.com/errata/RHSA-2026:115147) |
| JBoss EAP | Red Hat JBoss Core Services 2.4.62.SP9 | Correção publicada | [RHSA-2026:115150](https://access.redhat.com/errata/RHSA-2026:115150) |

### CVE-2026-133354

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4.12 | Correção publicada | [RHSA-2026:113735](https://access.redhat.com/errata/RHSA-2026:113735) |
| OpenShift | Red Hat OpenShift Container Platform 4.14 | Correção publicada | [RHSA-2026:113727](https://access.redhat.com/errata/RHSA-2026:113727) |
| OpenShift | Red Hat OpenShift Container Platform 4.16 | Correção publicada | [RHSA-2026:115936](https://access.redhat.com/errata/RHSA-2026:115936) |
| OpenShift | Red Hat OpenShift Container Platform 4.17 | Correção publicada | [RHSA-2026:116567](https://access.redhat.com/errata/RHSA-2026:116567) |
| OpenShift | Red Hat OpenShift Container Platform 4.18 | Correção publicada | [RHSA-2026:115817](https://access.redhat.com/errata/RHSA-2026:115817) |
| OpenShift | Red Hat OpenShift Container Platform 4.19 | Correção publicada | [RHSA-2026:113701](https://access.redhat.com/errata/RHSA-2026:113701) |
| OpenShift | Red Hat OpenShift Container Platform 4.20 | Correção publicada | [RHSA-2026:113687](https://access.redhat.com/errata/RHSA-2026:113687) |
| OpenShift | Red Hat OpenShift Container Platform 4.21 | Correção publicada | [RHSA-2026:113696](https://access.redhat.com/errata/RHSA-2026:113696) |
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:113671](https://access.redhat.com/errata/RHSA-2026:113671) |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:108005](https://access.redhat.com/errata/RHSA-2026:108005) |

### CVE-2026-126533

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 4.12 | Correção publicada | [RHSA-2026:110674](https://access.redhat.com/errata/RHSA-2026:110674) |
| OpenShift | Red Hat OpenShift Container Platform 4.14 | Correção publicada | [RHSA-2026:110672](https://access.redhat.com/errata/RHSA-2026:110672) |
| OpenShift | Red Hat OpenShift Container Platform 4.16 | Correção publicada | [RHSA-2026:110673](https://access.redhat.com/errata/RHSA-2026:110673) |
| OpenShift | Red Hat OpenShift Container Platform 4.17 | Correção publicada | [RHSA-2026:116567](https://access.redhat.com/errata/RHSA-2026:116567) |
| OpenShift | Red Hat OpenShift Container Platform 4.18 | Correção publicada | [RHSA-2026:110671](https://access.redhat.com/errata/RHSA-2026:110671) |
| OpenShift | Red Hat OpenShift Container Platform 4.19 | Correção publicada | [RHSA-2026:108662](https://access.redhat.com/errata/RHSA-2026:108662) |
| OpenShift | Red Hat OpenShift Container Platform 4.20 | Correção publicada | [RHSA-2026:108661](https://access.redhat.com/errata/RHSA-2026:108661) |
| OpenShift | Red Hat OpenShift Container Platform 4.21 | Correção publicada | [RHSA-2026:108660](https://access.redhat.com/errata/RHSA-2026:108660) |
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:108659](https://access.redhat.com/errata/RHSA-2026:108659) |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:108005](https://access.redhat.com/errata/RHSA-2026:108005) |

### CVE-2026-143576

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-147386

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Afetado, sem correção publicada | — |

### CVE-2026-147383

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Afetado, sem correção publicada | — |

### CVE-2026-143289

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-99891

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:120680](https://access.redhat.com/errata/RHSA-2026:120680) |
| RHEL | Red Hat Enterprise Linux 7 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-140094

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 4.12 | Correção publicada | [RHSA-2026:113735](https://access.redhat.com/errata/RHSA-2026:113735) |
| OpenShift | Red Hat OpenShift Container Platform 4.14 | Correção publicada | [RHSA-2026:113727](https://access.redhat.com/errata/RHSA-2026:113727) |
| OpenShift | Red Hat OpenShift Container Platform 4.16 | Correção publicada | [RHSA-2026:115936](https://access.redhat.com/errata/RHSA-2026:115936) |
| OpenShift | Red Hat OpenShift Container Platform 4.17 | Correção publicada | [RHSA-2026:116567](https://access.redhat.com/errata/RHSA-2026:116567) |
| OpenShift | Red Hat OpenShift Container Platform 4.18 | Correção publicada | [RHSA-2026:115817](https://access.redhat.com/errata/RHSA-2026:115817) |
| OpenShift | Red Hat OpenShift Container Platform 4.19 | Correção publicada | [RHSA-2026:113701](https://access.redhat.com/errata/RHSA-2026:113701) |
| OpenShift | Red Hat OpenShift Container Platform 4.20 | Correção publicada | [RHSA-2026:113687](https://access.redhat.com/errata/RHSA-2026:113687) |
| OpenShift | Red Hat OpenShift Container Platform 4.21 | Correção publicada | [RHSA-2026:113696](https://access.redhat.com/errata/RHSA-2026:113696) |
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:113671](https://access.redhat.com/errata/RHSA-2026:113671) |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:113676](https://access.redhat.com/errata/RHSA-2026:113676) |

### CVE-2026-139768

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-139559

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 9 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

### CVE-2026-139120

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Correção publicada | [RHSA-2026:120680](https://access.redhat.com/errata/RHSA-2026:120680) |
| RHEL | Red Hat Enterprise Linux 10.0 Extended Update Support | Correção publicada | [RHSA-2026:115933](https://access.redhat.com/errata/RHSA-2026:115933) |
| RHEL | Red Hat Enterprise Linux 10.2 Extended Update Support | Correção publicada | [RHSA-2026:115014](https://access.redhat.com/errata/RHSA-2026:115014) |
| RHEL | Red Hat Enterprise Linux 7 Extended Lifecycle Support | Correção publicada | [RHSA-2026:121394](https://access.redhat.com/errata/RHSA-2026:121394), [RHSA-2026:121396](https://access.redhat.com/errata/RHSA-2026:121396) |
| RHEL | Red Hat Enterprise Linux 8 | Afetado, sem correção publicada | — |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:112703](https://access.redhat.com/errata/RHSA-2026:112703) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:112703](https://access.redhat.com/errata/RHSA-2026:112703) |
| RHEL | Red Hat Enterprise Linux 8.6 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:121398](https://access.redhat.com/errata/RHSA-2026:121398) |
| RHEL | Red Hat Enterprise Linux 8.6 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:121398](https://access.redhat.com/errata/RHSA-2026:121398) |
| RHEL | Red Hat Enterprise Linux 8.8 Telecommunications Update Service | Correção publicada | [RHSA-2026:121298](https://access.redhat.com/errata/RHSA-2026:121298) |
| RHEL | Red Hat Enterprise Linux 8.8 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:121298](https://access.redhat.com/errata/RHSA-2026:121298) |
| RHEL | Red Hat Enterprise Linux 9 | Correção publicada | [RHSA-2026:121034](https://access.redhat.com/errata/RHSA-2026:121034) |
| RHEL | Red Hat Enterprise Linux 9.2 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:113779](https://access.redhat.com/errata/RHSA-2026:113779), [RHSA-2026:113827](https://access.redhat.com/errata/RHSA-2026:113827) |
| RHEL | Red Hat Enterprise Linux 9.4 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:111509](https://access.redhat.com/errata/RHSA-2026:111509) |
| RHEL | Red Hat Enterprise Linux 9.6 Extended Update Support | Correção publicada | [RHSA-2026:113830](https://access.redhat.com/errata/RHSA-2026:113830) |
| RHEL | Red Hat Enterprise Linux 9.8 Extended Update Support | Correção publicada | [RHSA-2026:113828](https://access.redhat.com/errata/RHSA-2026:113828) |
| OpenShift | Red Hat OpenShift Container Platform 4 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 4.14 | Correção publicada | [RHSA-2026:113726](https://access.redhat.com/errata/RHSA-2026:113726) |
| OpenShift | Red Hat OpenShift Container Platform 4.16 | Correção publicada | [RHSA-2026:115935](https://access.redhat.com/errata/RHSA-2026:115935) |
| OpenShift | Red Hat OpenShift Container Platform 4.17 | Correção publicada | [RHSA-2026:116565](https://access.redhat.com/errata/RHSA-2026:116565) |
| OpenShift | Red Hat OpenShift Container Platform 4.18 | Correção publicada | [RHSA-2026:115812](https://access.redhat.com/errata/RHSA-2026:115812) |
| OpenShift | Red Hat OpenShift Container Platform 4.19 | Correção publicada | [RHSA-2026:115060](https://access.redhat.com/errata/RHSA-2026:115060) |
| OpenShift | Red Hat OpenShift Container Platform 4.20 | Correção publicada | [RHSA-2026:115054](https://access.redhat.com/errata/RHSA-2026:115054) |
| OpenShift | Red Hat OpenShift Container Platform 4.21 | Correção publicada | [RHSA-2026:115044](https://access.redhat.com/errata/RHSA-2026:115044) |
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:115013](https://access.redhat.com/errata/RHSA-2026:115013) |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:115074](https://access.redhat.com/errata/RHSA-2026:115074) |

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

### CVE-2026-100017

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 10 | Afetado, sem correção publicada | — |
| OpenShift | Red Hat OpenShift Container Platform 5 | Afetado, sem correção publicada | — |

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
| OpenShift | Red Hat OpenShift Container Platform 4.19 | Correção publicada | [RHSA-2026:113700](https://access.redhat.com/errata/RHSA-2026:113700) |
| OpenShift | Red Hat OpenShift Container Platform 4.20 | Correção publicada | [RHSA-2026:113686](https://access.redhat.com/errata/RHSA-2026:113686) |
| OpenShift | Red Hat OpenShift Container Platform 4.21 | Correção publicada | [RHSA-2026:113695](https://access.redhat.com/errata/RHSA-2026:113695) |
| OpenShift | Red Hat OpenShift Container Platform 4.22 | Correção publicada | [RHSA-2026:113670](https://access.redhat.com/errata/RHSA-2026:113670) |
| OpenShift | Red Hat OpenShift Container Platform 5.0 | Correção publicada | [RHSA-2026:113675](https://access.redhat.com/errata/RHSA-2026:113675) |

### CVE-2026-131054

| Tecnologia | Produto | Situação | Advisory |
|---|---|---|---|
| RHEL | Red Hat Enterprise Linux 6 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 7 | Fora do escopo de suporte | — |
| RHEL | Red Hat Enterprise Linux 8 | Correção publicada | [RHSA-2026:102842](https://access.redhat.com/errata/RHSA-2026:102842) |
| RHEL | Red Hat Enterprise Linux 8.4 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:121437](https://access.redhat.com/errata/RHSA-2026:121437) |
| RHEL | Red Hat Enterprise Linux 8.4 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:121437](https://access.redhat.com/errata/RHSA-2026:121437) |
| RHEL | Red Hat Enterprise Linux 8.6 Advanced Mission Critical Update Support | Correção publicada | [RHSA-2026:120259](https://access.redhat.com/errata/RHSA-2026:120259) |
| RHEL | Red Hat Enterprise Linux 8.6 Extended Update Support Long-Life Add-On | Correção publicada | [RHSA-2026:120259](https://access.redhat.com/errata/RHSA-2026:120259) |
| RHEL | Red Hat Enterprise Linux 8.8 Telecommunications Update Service | Correção publicada | [RHSA-2026:120258](https://access.redhat.com/errata/RHSA-2026:120258) |
| RHEL | Red Hat Enterprise Linux 8.8 Update Services for SAP Solutions | Correção publicada | [RHSA-2026:120258](https://access.redhat.com/errata/RHSA-2026:120258) |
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
