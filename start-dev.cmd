@echo off
rem Levanta la API (Cloudflare Worker con wrangler dev, puerto 8787) y el front (Vite, puerto 5173).
rem Ctrl+C detiene ambos.
rem El back NestJS original (back/) sigue disponible: pnpm --dir back start:dev y
rem set API_PROXY_TARGET=http://localhost:3000 antes de arrancar el front.
setlocal
set "ROOT=%~dp0"
cd /d "%ROOT%"
where pnpm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] pnpm no esta instalado. Instalalo con: npm i -g pnpm
  exit /b 1
)
if not exist "worker\node_modules" (
  echo Instalando dependencias del worker...
  call pnpm --dir worker install || exit /b 1
)
if not exist "front\node_modules" (
  echo Instalando dependencias del front...
  call pnpm --dir front install || exit /b 1
)
if not exist "worker\.env" if not exist "worker\.dev.vars" (
  echo [ERROR] Falta worker\.env. Copia worker\.env.example y define JWT_SECRET.
  exit /b 1
)
if not exist "worker\.wrangler\state\v3\d1" (
  echo Creando la base D1 local con migraciones y datos iniciales...
  call pnpm --dir worker db:setup:local || exit /b 1
  echo Crea un administrador con: pnpm --dir worker admin:local  ^(ADMIN_EMAIL y ADMIN_PASSWORD^)
)
if not exist "front\dist\index.html" (
  call pnpm --dir front build || exit /b 1
)
echo.
echo   API  : http://localhost:8787/api   (tambien sirve el front compilado)
echo   Front: http://localhost:5173       (Vite con recarga en caliente)
echo   Ctrl+C para detener ambos.
echo.
call pnpm dlx concurrently@9 --kill-others-on-fail --names api,front --prefix-colors blue,green "pnpm --dir worker dev" "pnpm --dir front dev"
endlocal
