# ETAPA INICIAL — TAREAS PRIORIZADAS
## Plataforma Web Zeus Express

**Versión:** 2.0  
**Fecha:** 27 de Febrero, 2026  
**Alcance:** MVP funcional — paquetería completa, tracking, admin básico. Sin pagos online ni notificaciones.

---

## 1. OBJETIVO DE LA ETAPA

Entregar un **MVP funcional** que permita:

- Registrar envíos de paquetería desde la web (solo pago contra entrega)
- Consultar el estado del envío por código de rastreo con timeline visual
- Gestionar estados desde un panel admin
- Mostrar tarifas y landing de paquetería

**Fuera de alcance:**
- Notificaciones (email, WhatsApp)
- Pago online (SafetyPay/PagoEfectivo)
- Módulos de Carga Comercial y Carga Agrícola
- Dashboard empresarial y suscripciones

---

## 2. STACK A CONFIGURAR

- **Frontend:** Vite + React 18 + TypeScript + Tailwind CSS + shadcn/ui + React Router v6 + React Hook Form + Zod + TanStack Query
- **Backend:** Hono + TypeScript + Drizzle ORM
- **DB:** PostgreSQL (Railway o Render)
- **Auth:** JWT propio con httpOnly cookie para refresh token
- **Sin Supabase, sin RLS**

---

## 3. TAREAS PRIORIZADAS

### BLOQUE A — Infraestructura y Base de Datos

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| A1 | **Inicializar proyecto frontend** | Vite + React 18 + TypeScript. Instalar: Tailwind CSS, shadcn/ui, React Router v6, React Hook Form + Zod, TanStack Query, Zustand. Estructura de carpetas: `src/pages`, `src/components`, `src/api`, `src/hooks`, `src/store`. | Alta |
| A2 | **Inicializar proyecto backend** | Hono + TypeScript + Drizzle ORM. Estructura: `src/routes`, `src/services`, `src/db`, `src/middleware`. Variables de entorno: `DATABASE_URL`, `JWT_SECRET`, `REFRESH_TOKEN_SECRET`. | Alta |
| A3 | **Provisionar base de datos** | Crear instancia PostgreSQL en Railway o Render. Configurar `DATABASE_URL` en variables de entorno. | Alta |
| A4 | **Crear tablas con Drizzle** | Definir schemas Drizzle para: `users`, `refresh_tokens`, `admin_users`, `shipments`, `pricing_rates`, `tracking_history`. Ejecutar migration inicial. | Alta |
| A5 | **Seed del tarifario** | Insertar datos iniciales en `pricing_rates` para los 6 destinos y 6 tamaños con sus precios y límites de peso. Ver sección 5.4 del documento funcional. | Alta |
| A6 | **Middleware de autenticación** | Middleware Hono que extrae y verifica el JWT del header `Authorization: Bearer`. Retorna 401 si inválido. Inyecta `user` en el contexto. Middleware separado para verificar rol admin. | Alta |

---

### BLOQUE B — Autenticación Admin

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| B1 | **`POST /api/auth/login`** | Recibir `email` y `password`. Verificar usuario en `users` + comparar bcrypt. Si es admin (existe en `admin_users`): generar `accessToken` (JWT 15 min) y `refreshToken` (JWT 30 días). Guardar hash del refreshToken en `refresh_tokens`. Responder con `accessToken` en body y `refreshToken` en httpOnly cookie. | Alta |
| B2 | **`POST /api/auth/refresh`** | Leer cookie `refreshToken`. Verificar firma, no expirado, no revocado en DB. Generar nuevo `accessToken`. Responder con el nuevo token. | Alta |
| B3 | **`POST /api/auth/logout`** | Revocar el `refreshToken` en DB (`revoked = true`). Limpiar la cookie. Responder 200. | Alta |
| B4 | **`GET /api/auth/me`** | Requiere auth. Retornar datos del usuario autenticado (id, email, full_name, user_type, rol admin si aplica). | Alta |
| B5 | **Pantalla de login admin** | Página `/admin/login`: formulario email + contraseña. Al hacer submit: `POST /api/auth/login`. Guardar `accessToken` en memoria (TanStack Query / Zustand). Si 401: mostrar error. Si OK: redirigir a `/admin`. | Alta |
| B6 | **Protección de rutas admin** | React Router: todas las rutas `/admin/*` verifican si hay `accessToken` válido. Si no: redirigir a `/admin/login`. Interceptor en el cliente HTTP (axios/fetch): si respuesta 401 → intentar `POST /api/auth/refresh` → si OK reintentar → si falla redirigir a login. | Alta |

---

### BLOQUE C — Tarifas

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| C1 | **`GET /api/pricing`** | Endpoint público. Acepta query params `?destination=Tarapoto` y `?size=M`. Retornar tarifas agrupadas por destino con `size`, `price` y `weight_limit_kg`. | Alta |
| C2 | **`GET /api/pricing/destinations`** | Endpoint público. Retornar array de ciudades destino disponibles (extraído de `pricing_rates` activos). Usado para poblar el dropdown en el formulario. | Alta |
| C3 | **`POST /api/pricing/calculate`** | Endpoint público. Recibir `{ destination, size, weight_kg }`. Validar que la ciudad y tamaño existen. Verificar que `weight_kg <= weight_limit_kg`. Retornar `{ price, weight_valid, weight_limit_kg }`. | Alta |
| C4 | **Página de tarifas (frontend)** | Tabla con todos los destinos y tamaños. Cargar desde `GET /api/pricing`. Mostrar límites de peso. Diseño responsive; en móvil usar scroll horizontal o acordeón por destino. | Alta |

---

### BLOQUE D — Landing Pública

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| D1 | **Landing paquetería** | Hero con mensaje principal, 3 botones (Registrar Envío, Rastrear, Ver Tarifas). Sección de confianza (8 años, SUNAT, marca registrada, tracking). 3 espacios para videos embebidos (URLs configurables, no subida). | Alta |
| D2 | **Diseño responsive** | Mobile-first. Breakpoints: sm (640px), md (768px), lg (1024px). Menú hamburguesa en móvil. Prioridad de legibilidad en pantallas de 375px en adelante. | Alta |

---

### BLOQUE E — Registro de Envío

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| E1 | **Formulario de registro (frontend)** | Secciones: Remitente (nombre, DNI, celular, email, dirección), Destinatario (nombre, celular, ciudad dropdown), Paquete (tamaño con imágenes referenciales, peso, descripción opcional). Preview de precio en tiempo real (usa `POST /api/pricing/calculate`). Botón submit solo activo si formulario válido. | Alta |
| E2 | **Validaciones Zod (frontend)** | `sender.name`: 3-100 caracteres. `sender.dni`: exactamente 8 dígitos numéricos. `sender.phone`: exactamente 9 dígitos, comienza con 9. `sender.email`: email válido. `recipient.city`: debe estar en la lista de destinos. `package.size`: enum. `package.weight_kg`: número positivo dentro del límite del tamaño. | Alta |
| E3 | **`POST /api/shipments/create`** | Validar payload (mismo esquema Zod replicado en backend). Consultar `pricing_rates`. Generar `tracking_code` con formato `ZE-YYYYMMDD-XXX` (secuencial del día, único). Insertar en `shipments` con `payment_status = 'cod'`. Insertar estado inicial `registered` en `tracking_history`. Retornar `{ tracking_code, price, payment_status }`. | Alta |
| E4 | **Generación de tracking_code** | Lógica backend: obtener la fecha actual en `YYYYMMDD`. Contar los envíos del día (`WHERE created_at >= inicio_del_dia`). Secuencial = count + 1, formateado a 3 dígitos (001, 002, ...). Usar transacción para evitar duplicados en alta concurrencia. | Alta |
| E5 | **Pantalla de confirmación (frontend)** | Modal o página post-submit: código de rastreo grande, copiable (icono copiar + toast de confirmación). Precio final. Indicación de pago contra entrega. Botón "Rastrear mi envío" y botón "Registrar otro envío". | Alta |

---

### BLOQUE F — Tracking

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| F1 | **`GET /api/shipments/track/:tracking_code`** | Endpoint público. Buscar en `shipments` por `tracking_code`. Si no existe: 404 con `code: 'NOT_FOUND'`. Si existe: retornar datos del envío (sin datos sensibles del remitente completos) + `timeline` desde `tracking_history` ordenado por `created_at ASC`. Cada ítem del timeline incluye `status`, `label` (texto legible), `timestamp`, `location`, `notes`. | Alta |
| F2 | **Página de tracking (frontend)** | Input para ingresar código de rastreo. Al consultar: mostrar timeline visual con 4 estados (Registrado, En Camino, En Destino, Entregado). Estados completados con checkmark, estado actual resaltado, estados futuros en gris. Mostrar ubicación actual y ETA si disponibles. Botón para copiar link del tracking (`/track?code=ZE-...`). | Alta |
| F3 | **URL directa de tracking** | La ruta `/track?code=ZE-YYYYMMDD-XXX` debe pre-cargar el resultado automáticamente sin que el usuario tenga que hacer clic en "consultar". | Alta |

---

### BLOQUE G — Panel Admin: Gestión de Envíos

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| G1 | **`GET /api/shipments`** | Requiere auth admin. Retornar listado paginado. Query params: `?status=`, `?payment_status=`, `?destination=`, `?date_from=`, `?date_to=`, `?search=` (busca en `tracking_code`, `sender_dni`, `sender_name`), `?page=1&limit=20`. Respuesta incluye array de envíos y objeto `pagination` (`page`, `limit`, `total`, `total_pages`). | Alta |
| G2 | **`GET /api/shipments/:id`** | Requiere auth admin. Retornar todos los campos del envío incluyendo datos completos del remitente y el historial de estados (`timeline`). | Alta |
| G3 | **`PATCH /api/admin/shipments/:id/status`** | Requiere auth admin. Body: `{ status, location?, eta_date?, notes? }`. Validar transición de estado (no se puede pasar de `delivered` a `in_transit`). Actualizar `shipments`. Insertar en `tracking_history` con `changed_by = admin_user_id`. Si `status = 'delivered'`: setear `delivered_at = NOW()`. Retornar datos actualizados del envío. | Alta |
| G4 | **`PATCH /api/admin/shipments/:id/payment`** | Requiere auth admin. Body: `{ payment_status, notes? }`. Permite marcar pago COD como recibido. Actualizar `payment_status` y `payment_date`. | Alta |
| G5 | **`PATCH /api/admin/shipments/:id/cancel`** | Requiere auth admin. Solo si `status = 'registered'`. Body: `{ reason }`. Actualizar `status = 'cancelled'`. Insertar en `tracking_history`. | Media |
| G6 | **Listado de envíos (frontend)** | Página `/admin/shipments`. Tabla con: tracking_code, sender_name, destination_city, package_size, price, status (badge de color), payment_status, created_at. Filtros funcionales conectados al API. Paginación. Búsqueda en tiempo real (debounce 300ms). | Alta |
| G7 | **Modal de detalle de envío** | Al hacer clic en un envío: modal o página con todos los datos. Sección de timeline. Botón para cambiar estado. | Alta |
| G8 | **Modal de cambio de estado** | Dropdown de nuevo estado, campo de ubicación, fecha ETA (date picker), notas. Al guardar: `PATCH /api/admin/shipments/:id/status`. Actualizar la lista sin recargar la página completa (TanStack Query `invalidateQueries`). | Alta |
| G9 | **Dashboard admin (básico)** | Página `/admin`: cards con totales del día (envíos registrados hoy, en tránsito, entregados hoy). Lista de los últimos 10 envíos. Enlace rápido a `/admin/shipments`. | Media |

---

### BLOQUE H — Calidad y Transversales

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| H1 | **Manejo de errores en frontend** | Mensajes de error claros en formularios (validación inline bajo cada campo). Toast de error en llamadas API fallidas. Página 404 para rutas inexistentes. Estado vacío en listados sin resultados. | Alta |
| H2 | **Manejo de errores en backend** | Todos los errores retornan `{ success: false, error: { code, message, field? } }`. Nunca exponer stack traces en producción. Logging de errores internos. | Alta |
| H3 | **Seguridad** | Endpoints admin protegidos por middleware JWT + rol. Nunca exponer `password_hash`. Rate limiting en `POST /api/auth/login` (máx 5 intentos/minuto por IP). Sanitizar inputs antes de insertar en DB (prevenir SQL injection vía Drizzle parametrizado). | Alta |
| H4 | **CORS** | Configurar Hono CORS con lista de orígenes permitidos (dominio frontend en prod, localhost en dev). | Alta |
| H5 | **Variables de entorno** | `.env.example` documentado. Variables requeridas: `DATABASE_URL`, `JWT_SECRET`, `REFRESH_TOKEN_SECRET`, `FRONTEND_URL`. Variables opcionales (etapas futuras): `RESEND_API_KEY`, `TWILIO_ACCOUNT_SID`, `SAFETYPAY_SECRET_KEY`. | Media |

---

## 4. CRITERIOS DE ACEPTACIÓN

1. El usuario puede registrar un envío desde el formulario (móvil y desktop), recibe el código de rastreo en pantalla y puede copiarlo.
2. El usuario puede consultar el tracking de cualquier envío con el código y ve el timeline visual con estados correctos.
3. El URL `/track?code=ZE-...` carga el tracking directamente.
4. El operador admin puede hacer login, ver la lista de envíos con filtros, cambiar el estado de un envío y ver los cambios reflejados en el tracking inmediatamente.
5. El admin puede marcar un pago COD como recibido.
6. Las tarifas mostradas en la web coinciden con el tarifario y con el precio calculado al registrar el envío.
7. El sitio es completamente usable en móvil (375px+) y en desktop.
8. Los endpoints admin retornan 401/403 si se accede sin token o con token inválido.

---

## 5. NO INCLUIDO EN ESTA ETAPA

- Notificaciones email o WhatsApp.
- Pago online (SafetyPay, PagoEfectivo, webhook).
- Módulo de Carga Comercial (ZEC) y Carga Agrícola (ZEA).
- Dashboard empresarial y suscripciones.
- Facturación PDF.
- Impresión de etiqueta con QR.
- Edición del tarifario desde admin (se agrega en Etapa 2).
- Métricas avanzadas del dashboard admin (se agregan progresivamente).

---

## 6. REFERENCIAS

- Documento funcional v2.0: secciones 2 (stack), 5 (tablas), 6.2 (auth), 6.3 (tarifas), 6.4 (paquetería).
- Tablas a crear: `users`, `refresh_tokens`, `admin_users`, `shipments`, `pricing_rates`, `tracking_history`.

---

*Fin del documento. Etapa Inicial v2.0.*