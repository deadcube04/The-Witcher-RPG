set windows-shell := ["powershell.exe", "-NoProfile", "-Command"]

# Inicia backend, frontend e MinIO em segundo plano (Windows).
up:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/dev.ps1 up

# Aplica as migracoes pendentes no banco configurado. Faca backup antes.
[working-directory: 'backend']
migrate:
    go run ./cmd/migrate up

# Encerra os recursos registrados pelo ultimo up, preservando os volumes.
down:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/dev.ps1 down

# Testes unitarios do backend, sem banco ou S3.
test:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test-backend.ps1

# Suite completa, com PostgreSQL configurado e escritas revertidas.
test-integration:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test-backend.ps1 -Integration
