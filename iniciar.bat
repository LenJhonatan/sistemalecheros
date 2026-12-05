@echo off
REM Inicia CAMWEB: base de datos (Docker), API NestJS y web Next.js
cd /d "%~dp0"
docker compose up -d
start "CAMWEB API" cmd /k "cd backend && npx prisma migrate deploy && npm run start:dev"
start "CAMWEB WEB" cmd /k "cd frontend && npm run dev"
echo.
echo Web:  http://localhost:3001
echo API:  http://localhost:4000/api
