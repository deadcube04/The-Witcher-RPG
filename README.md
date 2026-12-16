# Desenvolvimento local (Windows)

Requisitos: `just`, PowerShell, Go, Bun e Docker Compose, com o Docker ativo.
Configure `backend/.env` (banco, usuario local e credenciais S3) e instale as
dependencias com `bun install` dentro de `frontend`. O banco PostgreSQL deve
estar disponivel conforme o `.env`.

```powershell
just up
just down
```

`just up` compila e inicia o backend, inicia o Vite em `http://127.0.0.1:5173`
e sobe o MinIO com o bucket preparado. Os servicos ficam em segundo plano;
os logs e o registro da execucao ficam em `local/dev/`.

`just down` encerra os processos registrados e o projeto Compose `rpg-dev`,
preservando o volume de dados do MinIO. Execute-o antes de iniciar novamente.
O projeto Compose `rpg-dev` fica reservado para estes comandos. Se a subida
falhar, os recursos iniciados sao encerrados automaticamente.
