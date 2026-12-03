# Zeus Express — Front + Back

Stack: **Vite + React + TypeScript** (front) y **Hono + Cloudflare Workers + D1** (API). Un solo Worker sirve el front (Static Assets) y la API (`/api`). Desarrollo según **etapa inicial** del documento funcional.

## Estructura

- `front/` — Frontend (Vite + React + TS). Rutas: `/`, `/registrar`, `/rastrear`, `/tarifas`, `/admin`, `/admin/resumen`, `/admin/envios`, `/admin/envios/:id`, `/admin/tarifas`.
- `worker/` — API en Cloudflare Workers (Hono + D1). Migraciones en `worker/migrations`, datos iniciales en `worker/seed/seed.sql`.
- `back/` — Backend original (NestJS + TypeORM). Se conserva como referencia hasta validar la migración en producción.
- `docs/` — Documentación (etapa inicial y resto de etapas).
- `MIGRATION_PLAN.md` — inventario y decisiones de la migración. `DEPLOYMENT.md` — despliegue gratuito en Cloudflare.

## Cómo correr (Cloudflare Worker)

```bash
cd worker
pnpm install && pnpm --dir ../front install
cp .env.example .env                 # define JWT_SECRET
pnpm db:setup:local                  # migraciones + seed en la D1 local
ADMIN_EMAIL=tu@correo.pe ADMIN_PASSWORD='clave-larga' pnpm admin:local
pnpm build:front && pnpm dev         # http://localhost:8787 (front + API)
```

Con recarga en caliente del front: `pnpm --dir front dev` (http://localhost:5173, reenvía `/api` a 8787). En Windows, `start-dev.cmd` arranca ambos.

Pruebas: `pnpm test` (102 pruebas en el runtime de Workers con D1 local), `pnpm typecheck`, `pnpm parity` (compara la API original con el Worker). Despliegue: ver [DEPLOYMENT.md](DEPLOYMENT.md).

No hay cuenta de administrador por defecto. `admin123` era solo para el back original en desarrollo.

## Backend original (NestJS, referencia)

### 1. Base de datos (PostgreSQL)

En la raíz del proyecto:

```bash
docker compose up -d
```

Crea la base `zeus_db`, usuario `zeus`, contraseña `zeus_secret`, puerto `5432`.

### 2. Backend

```bash
cd back
cp .env.example .env
pnpm install
pnpm run start:dev
```

Variables en `.env`: `DATABASE_URL`, `PORT`, `JWT_SECRET`. Por defecto:

- `DATABASE_URL=postgresql://zeus:zeus_secret@localhost:5432/zeus_db`
- `PORT=3000`
- `JWT_SECRET=your-super-secret-key-change-in-production`

Al arrancar, el backend ejecuta el **seed**: tarifas en `pricing_rates` y los administradores definidos en `.env`. Nunca sobrescribe usuarios existentes.

| Variable | Qué hace |
|----------|----------|
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Administrador principal. Sin ellas, en desarrollo se usa `admin@zeusexpress.pe` / `admin123`. En producción son obligatorias. |
| `QA_ADMIN_EMAIL`, `QA_ADMIN_PASSWORD` | Cuenta extra para pruebas. Se ignora en producción. |
| `SEED_DEMO_DATA=true`, `SEED_DEMO_COUNT` | Carga envíos **ficticios** (dominio `demo.zeusexpress.test`) con historial, pagos y retrasos. Solo si aún no existen y nunca en producción. |
| `CORS_ORIGINS`, `TRUST_PROXY` | Orígenes permitidos (coma) y proxy inverso. `CORS_ORIGINS` y un `JWT_SECRET` de 32+ caracteres son obligatorios en producción. |
| `THROTTLE_LOGIN_LIMIT`, `THROTTLE_CREATE_LIMIT` | Peticiones por minuto y por IP (5 y 10 por defecto). |

**Pruebas del back**

```bash
cd back
pnpm test                                   # unitarias (estados, pagos, CSV, zona horaria, datos demo)
BASE_URL=http://localhost:3100 node scripts/smoke.mjs   # recorrido completo por la API
```

El script `smoke.mjs` crea envíos reales: apúntalo a una base de pruebas (por ejemplo `SQLITE_PATH=data/qa.sqlite PORT=3100`) y, si hace falta, sube los límites `THROTTLE_*`.

API: http://localhost:3000/api

### 3. Frontend

```bash
cd front
pnpm install
pnpm run dev
```

App: http://localhost:5173

El front usa proxy: las peticiones a `/api` se reenvían a `wrangler dev` (puerto 8787). Para usar el back NestJS, arranca Vite con `API_PROXY_TARGET=http://localhost:3000`.

## APIs (etapa inicial)

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/pricing` | Tarifas por destino (query: `destination`, `size`) |
| POST | `/api/shipments/create` | Registrar envío (body: sender, recipient, package) |
| GET | `/api/shipments/track/:tracking_code` | Rastrear envío |
| POST | `/api/admin/auth/login` | Login admin (body: email, password) → `data.accessToken` + cookie `refreshToken` (httpOnly) |
| POST | `/api/admin/auth/refresh` · `/logout` · GET `/me` | Renovar sesión con la cookie, cerrar sesión, usuario actual |

Todas las rutas `/api/admin/*` llevan `Authorization: Bearer <token>`. Errores con formato único: `{ success:false, error:{ code, message, field?, details? } }`.

| Método | Ruta admin | Descripción |
|--------|------------|-------------|
| GET | `/api/admin/dashboard` | Hoy, serie de 14 días, ingresos cobrados/por cobrar, destinos top, retrasados |
| GET | `/api/admin/shipments` | Lista con filtros (`status`, `payment_status`, `destination`, `from`, `to`, `search`), `sort`/`order` y `page`/`limit` |
| GET | `/api/admin/shipments/export` | CSV con los mismos filtros (máx. 5000) |
| GET | `/api/admin/shipments/:id` | Detalle con historial y autor de cada cambio |
| PATCH | `/api/admin/shipments/:id/status` | Cambiar estado (solo transiciones válidas) |
| PATCH | `/api/admin/shipments/bulk-status` | Cambiar estado a varios; cada uno se valida por separado |
| PATCH | `/api/admin/shipments/:id/payment` | Cobrar o reembolsar (`cod → paid → refunded`) |
| PATCH | `/api/admin/shipments/:id/cancel` | Cancelar un envío registrado (con motivo) |
| POST | `/api/admin/shipments/:id/notes` | Nota interna, invisible para el cliente |
| GET / PATCH | `/api/admin/pricing`, `/api/admin/pricing/:id` | Ver y editar precios, activar o desactivar una tarifa |

Flujo de estados: `registered → in_transit → arrived → delivered`; `registered → cancelled`. Swagger solo en el back NestJS (http://localhost:3000/docs); el Worker no lo incluye.

## Estado actual

- **API:** Hono en Cloudflare Workers con D1. Mismos endpoints y contratos que el back NestJS original (módulos Pricing, Shipments, Admin con JWT). Solo pago contra entrega (COD).
- **Front:** Landing, Registrar envío, Rastrear, Tarifas. Admin en `/admin`: Resumen (indicadores y gráfico), Envíos (filtros, orden, selección y cambio masivo, exportar CSV), Detalle (estado, cobro, cancelar, notas, historial) y Tarifas (edición de precios).
- **Fuera de esta etapa:** Notificaciones, WhatsApp, pago online (SafetyPay), carga comercial/agrícola.
