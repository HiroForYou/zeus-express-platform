# ETAPA 3 — CARGA COMERCIAL (ZEUS SENIOR)
## Plataforma Web Zeus Express

**Versión:** 2.0  
**Fecha:** 27 de Febrero, 2026  
**Prerrequisito:** Etapas Inicial y 2 completadas (paquetería operativa con email y admin mejorado).

---

## 1. OBJETIVO DE LA ETAPA

Implementar el **módulo completo de Carga Comercial Consolidada (Zeus Senior)**:

- Landing pública y formulario de suscripción empresarial.
- Flujo de aprobación admin con creación de usuario y envío de credenciales.
- Dashboard empresarial privado: mis órdenes, mis beneficios.
- Registro de órdenes de servicio ZEC con cálculo de precios, cupones y upload de documentos.
- Tracking público para ZEC-*.
- Admin: gestión de suscripciones, actualización de estados de carga y generación de facturas PDF.

**Dependencias:** Tablas `business_subscriptions` y `consolidated_cargo` (definidas en doc. funcional, se crean en esta etapa). Servicio de email de Etapa 2.

---

## 2. TAREAS PRIORIZADAS

### BLOQUE A — Base de Datos: Carga Comercial

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| A1 | **Crear tablas con Drizzle** | Definir schemas y ejecutar migration para `business_subscriptions` y `consolidated_cargo`. Ver secciones 5.6 y 5.7 del documento funcional para campos completos. Incluir índices. | Alta |
| A2 | **Storage de documentos** | Configurar Cloudflare R2 o almacenamiento propio con multer. Función `uploadFile(buffer, filename, folder)` que retorna URL pública. Folder structure: `cargo/{order_number}/{filename}`, `invoices/{order_number}.pdf`. | Alta |

---

### BLOQUE B — Suscripciones Empresariales: APIs

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| B1 | **`POST /api/subscriptions/request`** | Endpoint público. Validar RUC (11 dígitos numéricos). Verificar que el RUC no esté duplicado (`CONFLICT` si existe). Insertar en `business_subscriptions` con `status = 'pending'`. Emitir evento `subscription.requested` (dispara emails de Etapa 2). Retornar `{ subscription_id, status }`. | Alta |
| B2 | **`GET /api/subscriptions/me`** | Requiere auth de usuario empresarial. Buscar `business_subscriptions` por `user_id`. Retornar datos de empresa + objeto `benefits` con `total_shipments`, progress de `voucher_100`, `voucher_50_count`, `accumulated_receipts`, `discount_percentage`. | Alta |
| B3 | **`GET /api/subscriptions`** | Requiere auth admin. Listado paginado. Query params: `?status=pending&type=commercial&search=ferreteria&page=1&limit=20`. | Alta |
| B4 | **`GET /api/subscriptions/:id`** | Requiere auth admin. Detalle completo de suscripción + `total_orders` (count de órdenes) y `last_order_date`. | Alta |
| B5 | **`POST /api/subscriptions/:id/approve`** | Requiere auth admin. Body: `{ discount_percentage, notes? }`. Lógica: (1) Verificar que status sea `pending`. (2) Cambiar `status = 'active'`, setear `approved_at`, `approved_by`, `discount_percentage`. (3) Verificar si ya existe usuario en `users` con el `contact_email`. Si no existe: generar contraseña temporal (12 chars aleatorios), crear usuario, vincular `user_id`. (4) Emitir evento `subscription.approved` (dispara email de bienvenida con credenciales). Retornar `{ subscription_id, status, user_created, user_email }`. | Alta |
| B6 | **`POST /api/subscriptions/:id/reject`** | Requiere auth admin. Body: `{ reason }`. Cambiar `status = 'inactive'`, guardar `notes`. Retornar confirmación. | Alta |
| B7 | **`PATCH /api/subscriptions/:id`** | Requiere auth admin. Permitir editar `discount_percentage`, `status` (suspended/active), `notes`. Retornar suscripción actualizada. | Alta |

---

### BLOQUE C — Landing y Flujo Público (Frontend)

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| C1 | **Landing Carga Comercial** | Ruta `/zeus-senior`. Hero con propuesta de valor. Sección de beneficios: precio S/ 0.30/kg, cupón S/ 100 en 3er despacho, cupón S/ 50 cada 100 boletas, dashboard de seguimiento. Video promocional. CTAs: WhatsApp, llamar, email, "Suscribirme". | Alta |
| C2 | **Formulario de suscripción (modal o página)** | Secciones: Empresa (razón social, RUC, tipo de negocio, dirección fiscal, volumen estimado) y Contacto (representante, cargo, email, teléfono, WhatsApp). Checkboxes de rutas de interés. `subscription_type = 'commercial'` fijo. Submit → `POST /api/subscriptions/request`. Manejo de error `CONFLICT` si RUC duplicado. | Alta |
| C3 | **Página de confirmación post-solicitud** | Mensaje de éxito: "Hemos recibido tu solicitud. Nuestro equipo te contactará en 24-48 horas." CTA para cotizar por WhatsApp mientras tanto. | Media |

---

### BLOQUE D — Autenticación Empresarial

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| D1 | **`POST /api/auth/login`** (extensión) | El endpoint ya existe. Asegurar que usuarios con `user_type = 'business'` también puedan hacer login. Al retornar `GET /api/auth/me`: incluir objeto `subscription` si el usuario tiene suscripción activa. | Alta |
| D2 | **Pantalla de login empresarial** | Ruta `/empresa/login` (o reutilizar `/admin/login` con lógica de redirección diferenciada). Al login exitoso de usuario `business`: redirigir a `/empresa/dashboard`. | Alta |
| D3 | **Protección de rutas empresariales** | Rutas `/empresa/*` verifican que el usuario tiene `user_type = 'business'` y `subscription.status = 'active'`. Si no: redirigir a login con mensaje. | Alta |
| D4 | **`POST /api/auth/change-password`** (extensión) | Ya definido. Asegurar que usuarios empresariales puedan cambiar su contraseña temporal en el primer login. Mostrar prompt en el dashboard si la contraseña no ha sido cambiada. | Alta |

---

### BLOQUE E — Dashboard Empresarial (Frontend)

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| E1 | **Layout del dashboard** | Sidebar o navbar con: Mis Envíos, Mis Beneficios, Cerrar sesión. Header con nombre de empresa y RUC. Responsive (hamburguesa en móvil). | Alta |
| E2 | **Sección "Mis Beneficios"** | Cargar desde `GET /api/subscriptions/me`. Card cupón S/ 100: barra de progreso (N/3 despachos), estado (disponible/usado/bloqueado). Card cupón S/ 50: cupones disponibles, boletas acumuladas (N/100), historial. Card descuento: % personalizado. | Alta |
| E3 | **Sección "Mis Envíos"** | Tabla con órdenes ZEC-*: número de orden, fecha, destino, peso, precio, estado (badge), acción descargar factura (si `invoice_url`). Filtros: estado, destino, rango de fechas. Paginación. Botón "Nueva Orden" destacado. Cargar desde `GET /api/cargo/my-orders`. | Alta |

---

### BLOQUE F — Órdenes de Servicio ZEC: APIs

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| F1 | **`POST /api/cargo/create-order`** | Requiere auth empresarial con suscripción activa. Validaciones: `total_weight_kg >= 17000`, documentos PDF < 5 MB, `subscription_type` del usuario determina el prefijo de orden (ZEC vs ZEA). Proceso: (1) Calcular precio (subtotal, descuento, cupones). (2) Generar `order_number` `ZEC-YYYYMMDD-XXX`. (3) Subir documentos a storage. (4) Insertar en `consolidated_cargo`. (5) Insertar estado inicial en `tracking_history` (`reference_type = 'cargo'`). (6) Aplicar cupones si se usaron (decrementar `voucher_50_count` o marcar `voucher_100_used`). (7) Emitir evento para email de confirmación. Retornar resumen completo con instrucciones de pago por transferencia. | Alta |
| F2 | **`GET /api/cargo/my-orders`** | Requiere auth empresarial. Listado paginado de órdenes del usuario (filtrado por `subscription_id` del usuario autenticado). Query params: `?status=&destination=&date_from=&date_to=&page=&limit=`. | Alta |
| F3 | **`GET /api/cargo/my-orders/:order_number`** | Requiere auth empresarial. Detalle completo de la orden incluyendo `timeline`, `documents`, `invoice_url` si existe. Verificar que la orden pertenece al usuario autenticado. | Alta |
| F4 | **`GET /api/cargo/track/:order_number`** | Endpoint público. Funciona para ZEC-* y ZEA-*. Retornar datos de la orden (sin datos sensibles de empresa), `timeline` completo, `truck_info`, `documents`, `invoice` si existe. Ver sección 6.7 del documento funcional para schema completo. | Alta |

---

### BLOQUE G — Formulario de Nueva Orden (Frontend)

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| G1 | **Formulario multi-step o secciones** | Sección Recojo: dirección, fecha (date picker), contacto, horario preferido. Sección Destino: ciudad (dropdown), dirección, contacto. Sección Carga: tipo producto, descripción, bultos, peso total (kg), volumen (m³). Sección Documentos: drag & drop para PDFs, máx 5 MB, mostrar archivos seleccionados con opción de eliminar. | Alta |
| G2 | **Cálculo de costo en tiempo real (frontend)** | Al ingresar peso: mostrar desglose: subtotal = peso × 0.30, descuento = subtotal × (discount%), total. Si hay cupones disponibles: mostrar checkboxes para aplicarlos y actualizar el total dinámicamente. | Alta |
| G3 | **Upload de documentos** | Usar `FormData` para enviar PDFs junto al resto del payload (o como paso separado con endpoint de upload). Mostrar progreso de upload. Validar tamaño en frontend antes de enviar. | Alta |
| G4 | **Pantalla de confirmación de orden** | Tras submit exitoso: mostrar número de orden ZEC-*, resumen de precios, instrucciones de pago por transferencia bancaria (banco, cuenta, CCI, referencia = order_number). Botón para rastrear la orden y botón para volver al dashboard. | Alta |

---

### BLOQUE H — Admin: Suscripciones y Carga

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| H1 | **Página `/admin/subscriptions`** | Pestañas "Pendientes" y "Activas". Pendientes: tabla con empresa, RUC, tipo, contacto, fecha. Acciones: Aprobar (modal con campo descuento %), Rechazar (modal con campo razón). Activas: tabla con empresa, tipo, total envíos, cupones disponibles, descuento. Acciones: Ver detalle, Editar descuento, Suspender. | Alta |
| H2 | **`GET /api/cargo`** | Requiere auth admin. Listado paginado de todas las órdenes de carga. Query params: `?status=&type=commercial&destination=&date_from=&date_to=&search=&page=&limit=`. Incluir `company_name` (join con `business_subscriptions`). | Alta |
| H3 | **`GET /api/cargo/:id`** | Requiere auth admin. Detalle completo de la orden incluyendo timeline, documentos, datos de la empresa, factura. | Alta |
| H4 | **`PATCH /api/admin/cargo/:id/status`** | Requiere auth admin. Body: `{ status, location?, notes?, driver_name?, truck_plate?, eta_date? }`. Validar transición de estado. Actualizar `consolidated_cargo`. Insertar en `tracking_history`. Si `status = 'delivered'`: disparar generación de factura (lógica en Bloque I). Retornar datos actualizados. | Alta |
| H5 | **Página `/admin/cargo`** | Tabla de órdenes ZEC-* (en esta etapa; ZEA-* en Etapa 4). Filtros por estado, destino, fecha. Acciones: Ver detalle, Actualizar estado (modal con campos de estado, ubicación, chofer, placa, ETA). Badge de factura generada. | Alta |

---

### BLOQUE I — Facturación PDF

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| I1 | **Servicio de generación de PDF** | Usar `pdfkit` o `puppeteer`. Función `generateInvoicePDF(cargoOrder, subscription)`. Contenido: encabezado Zeus Express, datos fiscales de la empresa (razón social, RUC), número de factura incremental (formato F001-XXXXX), fecha, detalle de carga (tipo, peso, origen, destino), desglose de precio (subtotal, descuento, cupones, total), firma digital o sello. | Alta |
| I2 | **Número de factura incremental** | Generar número de factura con formato `F001-XXXXX` (secuencial global). Usar transacción DB para evitar duplicados. Guardar en `consolidated_cargo.invoice_number`. | Alta |
| I3 | **Subir factura al storage** | Tras generar el PDF: subir a `invoices/{order_number}.pdf` en el storage. Actualizar `consolidated_cargo`: `invoice_generated = true`, `invoice_number`, `invoice_url`, `invoice_date = NOW()`. | Alta |
| I4 | **`GET /api/cargo/:id/invoice`** | Requiere auth admin o usuario empresarial dueño de la orden. Retornar `{ invoice_number, invoice_url, invoice_date }`. Si `invoice_generated = false`: 404 con mensaje. | Alta |
| I5 | **Email con factura adjunta** | Al generar factura: emitir evento `cargo.delivered`. Handler descarga el PDF desde storage y lo envía como adjunto al `contact_email` de la empresa. | Alta |

---

### BLOQUE J — Lógica de Cupones y Contadores

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| J1 | **Incrementar contadores al entregar** | En la lógica de `status = 'delivered'`: dentro de la misma transacción, incrementar `business_subscriptions.total_shipments += 1`. | Alta |
| J2 | **Lógica cupón S/ 100** | Si `total_shipments == 3` y `voucher_100_used = false`: marcar `voucher_100_used = true` al momento en que se usó (al crear la orden que lo aplica, no al entregar). Al entregar la 3ra orden: el sistema debe detectar que el cupón ya fue usado y no generar error. | Alta |
| J3 | **Lógica cupón S/ 50** | Al entregar una orden: incrementar `accumulated_receipts` con el número de boletas de la carga (o con 1 si no se rastrean boletas individuales, a definir con el negocio). Cada vez que `accumulated_receipts` alcanza un múltiplo de 100: incrementar `voucher_50_count += 1`. | Alta |
| J4 | **Validar cupones al crear orden** | En `POST /api/cargo/create-order`: si `use_voucher_100 = true`, verificar que `total_shipments == 2` y `voucher_100_used = false`. Si `use_voucher_50_count > 0`: verificar que `voucher_50_count >= use_voucher_50_count`. Si no se cumplen: retornar `VALIDATION_ERROR`. | Alta |

---

## 3. ENDPOINTS NUEVOS EN ESTA ETAPA

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| `POST` | `/api/subscriptions/request` | Público | Solicitar suscripción empresarial |
| `GET` | `/api/subscriptions/me` | Empresa | Datos de mi suscripción y beneficios |
| `GET` | `/api/subscriptions` | Admin | Listado de suscripciones |
| `GET` | `/api/subscriptions/:id` | Admin | Detalle de suscripción |
| `POST` | `/api/subscriptions/:id/approve` | Admin | Aprobar suscripción |
| `POST` | `/api/subscriptions/:id/reject` | Admin | Rechazar suscripción |
| `PATCH` | `/api/subscriptions/:id` | Admin | Editar suscripción |
| `POST` | `/api/cargo/create-order` | Empresa | Crear orden de carga |
| `GET` | `/api/cargo/my-orders` | Empresa | Mis órdenes de carga |
| `GET` | `/api/cargo/my-orders/:order_number` | Empresa | Detalle de mi orden |
| `GET` | `/api/cargo/track/:order_number` | Público | Tracking de carga |
| `GET` | `/api/cargo` | Admin | Listado admin de cargas |
| `GET` | `/api/cargo/:id` | Admin | Detalle admin de carga |
| `PATCH` | `/api/admin/cargo/:id/status` | Admin | Actualizar estado de carga |
| `GET` | `/api/cargo/:id/invoice` | Admin/Empresa | Descargar factura |

---

## 4. NO INCLUIDO EN ESTA ETAPA

- **Módulo Carga Agrícola (ZEA-*):** landing, suscripción agrícola, tipo de unidad refrigerado/ventilación, pricing agrícola. Queda para Etapa 4.
- **Pago online y WhatsApp:** Etapa final.
- **Recargos** por zonas remotas o urgencias (pendiente de definición con el negocio).

---

## 5. REFERENCIAS

- Documento funcional v2.0: secciones 4.2 (Zeus Senior), 5.6 (business_subscriptions), 5.7 (consolidated_cargo), 6.6 (suscripciones), 6.7 (cargo).
- Etapa Inicial (auth, tracking); Etapa 2 (email, storage).

---

*Fin del documento. Etapa 3 v2.0 — Carga Comercial (Zeus Senior).*