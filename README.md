# Zeus Express — Front + API

Stack: **Vite + React + TypeScript** (front) y **Hono + Cloudflare Workers + D1** (API). Un solo Worker sirve el front (Static Assets) y la API (`/api`). Desarrollo según **etapa inicial** del documento funcional.

Producción: https://zeus-express.christiansanchezsaune.workers.dev

![Landing](docs/screenshots/landing.webp)

| Rastreo con historial | Tarifas por destino y tamaño |
|---|---|
| ![Rastrear](docs/screenshots/rastrear.webp) | ![Tarifas](docs/screenshots/tarifas.webp) |
| **Registrar envío** | **Acceso administrador** |
| ![Registrar](docs/screenshots/registrar.webp) | ![Admin](docs/screenshots/admin-login.webp) |

<p align="center"><img src="docs/screenshots/mobile.webp" alt="Landing en móvil (375 px)" width="280"></p>

### Cotización y empresa

| Cotizar carga agrícola (`/cotizar/agricola`) | Cotizar carga general (`/cotizar/general`) |
|---|---|
| ![Cotizar carga agrícola](docs/screenshots/cotizar-agricola.webp) | ![Cotizar carga general](docs/screenshots/cotizar-general.webp) |

Los formularios de cotización arman un mensaje y abren WhatsApp con el número de `VITE_WHATSAPP_NUMBER`. Las fotos de la carga no se suben a la web: se adjuntan en el chat.

![Nosotros](docs/screenshots/nosotros.webp)

## Estructura

- `front/` — Frontend (Vite + React + TS). Rutas públicas: `/`, `/registrar`, `/cotizar/agricola`, `/cotizar/general`, `/rastrear`, `/tarifas`, `/nosotros`, `/privacidad`, `/terminos`, `/reclamos`. Rutas del panel: `/admin`, `/admin/resumen`, `/admin/envios`, `/admin/envios/:id`, `/admin/tarifas`. El número de WhatsApp que recibe las cotizaciones sale de `VITE_WHATSAPP_NUMBER` (variable de **build** del front; sin ella los enlaces de WhatsApp no llevan destinatario y el botón flotante no aparece).
- `worker/` — API en Cloudflare Workers (Hono + D1). Migraciones en `worker/migrations`, datos iniciales en `worker/seed/seed.sql`.
- `docs/` — Documentación funcional (etapa inicial y resto de etapas).
- `.github/workflows/deploy.yml` — CI (tests en cada PR) y despliegue automático al hacer push a `main`.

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

En `worker/.env` deja `APP_ENV=development` y un `JWT_SECRET` de al menos 32 caracteres (el archivo no se versiona; `.env.example` explica cada variable). Sin `JWT_SECRET`, la API responde 500.

### Administradores

No hay cuenta de administrador por defecto. Se gestionan con `worker/scripts/create-admin.mjs`, que solo guarda el hash PBKDF2 de la contraseña, nunca la contraseña.

| Qué quieres | Comando (dentro de `worker/`) |
|-------------|-------------------------------|
| Crear un admin en la base local | `pnpm admin:local` |
| Cambiar la contraseña de un admin que ya existe, en local | `pnpm admin:reset:local` |
| Crear un admin en producción | `pnpm admin:remote` |
| Cambiar la contraseña de un admin en producción | `pnpm admin:reset:remote` |

Los cuatro leen estas variables de entorno:

| Variable | Obligatoria | Notas |
|----------|-------------|-------|
| `ADMIN_EMAIL` | sí | Correo válido, sin espacios ni comillas. |
| `ADMIN_PASSWORD` | sí | Mínimo 8 caracteres en local y 12 en producción. Se rechazan contraseñas de ejemplo como `admin123`. |
| `ADMIN_NAME` | no | Nombre que se muestra. Por defecto `Administrador`. Solo se usa al crear. |

Ejemplo en Windows (cmd), dentro de `worker/`:

```bat
set "ADMIN_EMAIL=ana@empresa.pe"
set "ADMIN_PASSWORD=una-clave-larga-y-unica"
pnpm admin:local
set "ADMIN_PASSWORD="
```

Reglas del script:

- **Crear (`admin:local` / `admin:remote`) nunca modifica a un usuario que ya existe.** Si el correo ya está, imprime `Ya existía un usuario con …; no se modificó.` y la contraseña sigue siendo la de la primera vez. Si lo ejecutas de nuevo con otra contraseña esperando cambiarla, no pasa nada.
- **Para cambiar la contraseña usa `admin:reset:*`.** Falla con un mensaje claro si el correo no existe o si el usuario no tiene rol `admin`, y confirma el cambio comprobando el hash guardado. El restablecimiento solo cambia la contraseña: no cierra las sesiones abiertas ni revoca sus tokens de refresco, así que una sesión ya iniciada puede seguir activa. Si sospechas que la contraseña anterior se filtró, cierra la sesión desde el panel o borra las filas de `refresh_tokens` de ese usuario.
- **Un correo = un usuario.** La tabla `users` tiene restricción de unicidad en `email`. Los envíos y los tokens de sesión dependen de `users`, por eso no se borra un admin para recrearlo: se restablece su contraseña.
- **Contraseñas fuera del historial.** Pásalas solo por variable de entorno (y límpialas al terminar, como en el ejemplo); no las escribas en archivos versionados ni en el chat. En `cmd`, escribe `set "X=valor"` con comillas, porque `set X=valor && …` guarda el espacio final como parte del valor.
- **Revisar quién existe (solo lectura):** `pnpm exec wrangler d1 execute DB --local --command "SELECT email, role FROM users"` (añade `--remote` para producción).

## Pruebas

```bash
cd worker
pnpm typecheck
pnpm test        # 107 pruebas en el runtime de Workers con D1 local (requiere front/dist)
pnpm smoke       # recorrido completo contra una API en marcha (BASE_URL, QA_ADMIN_EMAIL, QA_ADMIN_PASSWORD); crea envíos reales
```

## Despliegue

Plan gratuito de Cloudflare: un Worker con Static Assets y una base D1.

**Automático.** Cada push a `main` que toque `front/` o `worker/` corre typecheck y tests y, si pasan, aplica las migraciones D1 pendientes y despliega. Los pull requests solo corren las pruebas. Necesita dos secretos en GitHub (Settings → Secrets and variables → Actions):

| Secreto | Valor |
|---------|-------|
| `CLOUDFLARE_API_TOKEN` | Token "Edit Cloudflare Workers" con el permiso adicional D1:Edit |
| `CLOUDFLARE_ACCOUNT_ID` | Id de la cuenta de Cloudflare |

**Primera vez (manual, dentro de `worker/`):**

```bash
npx wrangler login
npx wrangler d1 create zeus-db          # copia el database_id en wrangler.jsonc
pnpm db:migrate:remote && pnpm db:seed:remote
node -e "process.stdout.write(require('crypto').randomBytes(48).toString('base64url'))" | npx wrangler secret put JWT_SECRET
ADMIN_EMAIL=tu@correo.pe ADMIN_PASSWORD='clave-de-12+' pnpm admin:remote
pnpm run deploy
```

Para cambiar la contraseña de un admin que ya existe en producción: `pnpm admin:reset:remote` con las mismas variables (ver [Administradores](#administradores)).

`JWT_SECRET` vive solo en Cloudflare. Sin un valor de al menos 32 caracteres, la API responde 500 a propósito.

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
- **Front:** Landing, Registrar envío, Rastrear, Tarifas, Cotizar (agrícola, paquetería y general, vía WhatsApp), Nosotros y páginas legales. Admin en `/admin`: Resumen (indicadores y gráfico), Envíos (filtros, orden, selección y cambio masivo, exportar CSV), Detalle (estado, cobro, cancelar, notas, historial) y Tarifas (edición de precios).
- **Fuera de esta etapa:** Notificaciones, WhatsApp, pago online (SafetyPay), carga comercial/agrícola.
