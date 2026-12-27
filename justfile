set windows-shell := ["powershell.exe", "-NoProfile", "-Command"]

# Inicia os servicos reutilizando containers e imagens Docker (Windows).
up:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/dev.ps1 up

# Depois de down, inicia reconstruindo imagens Docker (Dockerfiles ou media-init alterados).
rebuild:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/dev.ps1 up -Rebuild

# Aplica as migracoes pendentes no banco configurado. Faca backup antes.
[working-directory: 'backend']
migrate:
    go run ./cmd/migrate up

# Encerra os processos e para o MinIO, preservando containers e volumes para o proximo up.
down:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/dev.ps1 down

# Testes unitarios do backend, sem banco ou S3.
test:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test-backend.ps1

# Suite completa, com PostgreSQL configurado e escritas revertidas.
test-integration:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test-backend.ps1 -Integration

# Private table (independent of dev)
host-promote:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 promote

host-sync:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 sync

host-init:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 init

host-build $sha="":
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 build $env:sha

host-install $sha="":
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 install $env:sha

host-up:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 up

host-status:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 status

host-down:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 down

host-backup:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 backup

host-restore $id:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 restore $env:id

host-update $sha="":
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 update $env:sha

host-rollback:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/host.ps1 rollback
