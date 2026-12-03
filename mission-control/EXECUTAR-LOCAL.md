# Executar o Mission Control localmente

Guia rápido para subir o Mission Control em um contêiner na sua máquina usando Podman ou Docker, seja construindo a imagem a partir do repositório ou baixando a imagem publicada no Quay.io.

## Pré-requisitos

- **Podman** ou **Docker** instalado na máquina.

---

## Opção 1: Subir usando a imagem publicada no Quay.io

```bash
podman pull quay.io/lagomes/mission-control:latest

podman run -d \
  --name mission-control \
  -p 8080:8080 \
  -v mission-control-dados:/dados \
  quay.io/lagomes/mission-control:latest
```

---

## Opção 2: Construir e subir a imagem localmente

A partir da raiz do repositório:

```bash
podman build -t lateralshield-mission-control mission-control/

podman run -d \
  --name mission-control \
  -p 8080:8080 \
  -v mission-control-dados:/dados \
  lateralshield-mission-control
```

> Se estiver usando **Docker**, basta trocar `podman` por `docker` nos comandos acima.

---

## Acessar

Abra no navegador:

- `http://localhost:8080`

As respostas ficam salvas em SQLite dentro do volume `mission-control-dados` (`/dados/mission-control.sqlite`).

---

## Gerenciar o contêiner

```bash
# Ver logs
podman logs -f mission-control

# Parar o contêiner
podman stop mission-control

# Remover o contêiner (mantendo os dados no volume)
podman rm mission-control
```
