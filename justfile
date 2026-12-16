set windows-shell := ["powershell.exe", "-NoProfile", "-Command"]

# Inicia backend, frontend e MinIO em segundo plano (Windows).
up:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/dev.ps1 up

# Encerra os recursos registrados pelo ultimo up, preservando os volumes.
down:
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/dev.ps1 down
