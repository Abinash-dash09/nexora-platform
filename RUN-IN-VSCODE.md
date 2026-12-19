# Run Nexora in VS Code (Windows)

Needs: Docker Desktop (engine running), Node.js 18+, VS Code.

1. VS Code > File > Open Folder > choose the folder that CONTAINS docker-compose.yml (the inner "nexora-platform").
2. Open a terminal: Terminal > New Terminal (PowerShell). Check you are in the right place:
       dir docker-compose.yml
3. Database:            docker compose up -d
                        docker compose ps      (postgres + redis must be "healthy")
4. Backend (terminal 1):
       cd backend
       npm install
       npx prisma generate
       npx prisma migrate deploy
       npm run prisma:seed
       npm run start:dev          <- leave running, wait for "Nest application successfully started"
5. Frontend (terminal 2, click "+" in the terminal panel):
       cd frontend
       npm install
       npm run dev
6. Open http://localhost:5173
   Login: superadmin@nexora.io / Nexora@2026
   (also hr@, payroll@, manager@, employee@ nexora.io - same password)

Shortcut: Ctrl+Shift+P > "Tasks: Run Task" and run tasks 1 to 6 in order.

backend/.env is already created for you (uses 127.0.0.1:5433).

Troubleshooting
- "no configuration file provided": your terminal is not in the folder with docker-compose.yml.
- "Authentication failed ... nexora": run  docker compose down -v  then  docker compose up -d,
  wait 15 s, then migrate + seed again.
- Page loads but no data / 502: backend terminal is not running.
