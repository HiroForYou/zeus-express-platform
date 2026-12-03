# Zeus Express — Front + API

Stack: **Vite + React + TypeScript** (front) y **Hono + Cloudflare Workers + D1** (API). Un solo Worker sirve el front (Static Assets) y la API (`/api`). Desarrollo según **etapa inicial** del documento funcional.

Producción: https://zeus-express.christiansanchezsaune.workers.dev

## Estructura

- `front/` — Frontend (Vite + React + TS). Rutas: `/`, `/registrar`, `/rastrear`, `/tarifas`, `/admin`, `/admin/resumen`, `/admin/envios`, `/admin/envios/:id`, `/admin/tarifas`.
- `worker/` — API en Cloudflare Workers (Hono + D1). Migraciones en `worker/migrations`, datos iniciales en `worker/seed/seed.sql`.
- `docs/` — Documentación funcional (etapa inicial y resto de etapas).
- `.github/workflows/deploy.yml` — CI (tests en cada PR) y despliegue automático al hacer push a `main`.
- `DEPLOYMENT.md` — despliegue gratuito en Cloudflare. `MIGRATION_PLAN.md` — inventario y decisiones de la migración desde NestJS.

## Cómo correr en local

```bash
cd worker
pnpm install && pnpm --dir ../front install
cp .env.example .env                 # define JWT_SECRET
pnpm db:setup:local                  # migraciones + seed en la D1 local
ADMIN_EMAIL=tu@correo.pe ADMIN_PASSWORD='clave-larga' pnpm admin:local
pnpm build:front && pnpm dev         # http://localhost:8787 (front + API)
```

En Windows (cmd) define las variables con `set "ADMIN_EMAIL=..."` antes de `pnpm admin:local`. `start-dev.cmd` arranca la API y el front con recarga en caliente (http://localhost:5173, que reenvía `/api` a 8787).

No hay cuenta de administrador por defecto.

## Pruebas

```bash
cd worker
pnpm typecheck
pnpm test        # 102 pruebas en el runtime de Workers con D1 local (requiere front/dist)
pnpm smoke       # recorrido completo contra una API en marcha (BASE_URL, QA_ADMIN_EMAIL, QA_ADMIN_PASSWORD); crea envíos reales
```

## API

Prefijo `/api`. Errores con formato único: `{ success:false, error:{ code, message, field?, details? } }`.

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/health` | Estado de la API y la base |
| GET | `/api/pricing` | Tarifas por destino (query: `destination`) |
| GET | `/api/pricing/destinations` | Ciudades destino |
| POST | `/api/pricing/calculate` | Precio y validación de peso (body: destination, size, weight_kg) |
| POST | `/api/shipments/create` | Registrar envío (body: sender, recipient, package) |
| GET | `/api/shipments/track/:tracking_code` | Rastrear envío |
| POST | `/api/admin/auth/login` | Login admin (body: email, password) → `data.accessToken` + cookie `refreshToken` (httpOnly) |
| POST | `/api/admin/auth/refresh` · `/logout` · GET `/me` | Renovar sesión con la cookie, cerrar sesión, usuario actual |

Todas las rutas `/api/admin/*` llevan `Authorization: Bearer <token>`.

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

Flujo de estados: `registered → in_transit → arrived → delivered`; `registered → cancelled`.

## Estado actual

- **API:** Hono en Cloudflare Workers con D1. Módulos Pricing, Shipments y Admin (JWT + refresh token en cookie). Solo pago contra entrega (COD).
- **Front:** Landing, Registrar envío, Rastrear, Tarifas. Admin en `/admin`: Resumen (indicadores y gráfico), Envíos (filtros, orden, selección y cambio masivo, exportar CSV), Detalle (estado, cobro, cancelar, notas, historial) y Tarifas (edición de precios).
- **Fuera de esta etapa:** Notificaciones, WhatsApp, pago online (SafetyPay), carga comercial/agrícola.
