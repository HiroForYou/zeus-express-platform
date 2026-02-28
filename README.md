# Zeus Express — Front + Back

Stack: **Vite + React + TypeScript** (front) y **NestJS + TypeORM + PostgreSQL** (back). Desarrollo según **etapa inicial** del documento funcional.

## Estructura

- `front/` — Frontend (Vite + React + TS). Puerto **5173**. Rutas: `/`, `/registrar`, `/rastrear`, `/tarifas`, `/admin`, `/admin/envios`.
- `back/` — Backend (NestJS + TypeORM). Puerto **3000**, prefijo global `/api`.
- `docs/` — Documentación (etapa inicial y resto de etapas).
- `docker-compose.yml` — PostgreSQL 16 para desarrollo local.

## Cómo correr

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

Al arrancar, el backend ejecuta el **seed**: tarifas en `pricing_rates` y usuario admin `admin@zeusexpress.pe` / `admin123`.

API: http://localhost:3000/api

### 3. Frontend

```bash
cd front
pnpm install
pnpm run dev
```

App: http://localhost:5173

El front usa proxy: las peticiones a `/api` se reenvían al backend (puerto 3000).

## APIs (etapa inicial)

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/pricing` | Tarifas por destino (query: `destination`, `size`) |
| POST | `/api/shipments/create` | Registrar envío (body: sender, recipient, package) |
| GET | `/api/shipments/track/:tracking_code` | Rastrear envío |
| POST | `/api/admin/login` | Login admin (body: email, password) → JWT |
| GET | `/api/admin/shipments` | Listar envíos (header: `Authorization: Bearer <token>`) |
| GET | `/api/admin/shipments/:id` | Detalle envío |
| PATCH | `/api/admin/shipments/:id/status` | Actualizar estado (body: status, location?, eta_date?, notes?) |

## Estado actual

- **Back:** NestJS con TypeORM, PostgreSQL, módulos Pricing, Shipments, Admin (JWT). Solo pago contra entrega (COD).
- **Front:** Landing, Registrar envío, Rastrear, Tarifas, Admin (login + listado + cambio de estado).
- **Fuera de esta etapa:** Notificaciones, WhatsApp, pago online (SafetyPay), carga comercial/agrícola.
