# ETAPA 2 — NOTIFICACIONES POR EMAIL Y MEJORAS ADMIN
## Plataforma Web Zeus Express

**Versión:** 2.0  
**Fecha:** 27 de Febrero, 2026  
**Prerrequisito:** Etapa Inicial completada (paquetería, tracking, admin básico, auth).

---

## 1. OBJETIVO DE LA ETAPA

- Activar **notificaciones por email** en los flujos existentes (registro de envío, cambio de estado).
- Agregar **mejoras al panel admin**: edición de tarifario, etiqueta con QR, métricas del dashboard.
- Habilitar las tablas y servicios necesarios para notificaciones sin introducir aún WhatsApp ni pagos online.

**Pagos online y WhatsApp quedan para la Etapa final.**

**Dependencias:** Etapa Inicial completada.

---

## 2. TAREAS PRIORIZADAS

### BLOQUE A — Servicio de Email

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| A1 | **Crear tabla `notifications`** | Ejecutar migration en PostgreSQL. Campos: `id`, `recipient_email`, `recipient_phone`, `notification_type`, `channel`, `subject`, `message`, `status`, `sent_at`, `error_message`, `reference_id`, `reference_type`, `created_at`. Ver sección 5.9 del documento funcional. | Alta |
| A2 | **Integrar Resend (o SendGrid)** | Instalar SDK. Crear `NotificationService` con función `sendEmail(to, subject, html, attachments?)`. Leer API key desde variable de entorno `RESEND_API_KEY`. Capturar errores y retornar `{ success, messageId }`. | Alta |
| A3 | **Función de log de notificaciones** | Tras cada intento de envío (exitoso o fallido), insertar en `notifications` con `status = 'sent'` o `status = 'failed'` y `error_message` si aplica. Toda llamada al `NotificationService` debe pasar por esta función. | Alta |
| A4 | **Bus de eventos interno** | Implementar `EventEmitter` (Node.js nativo) o equivalente en Hono. Definir eventos: `shipment.created`, `shipment.status_changed`, `subscription.requested`, `subscription.approved`. Los handlers de notificación se suscriben a estos eventos y no bloquean la respuesta HTTP. | Alta |

---

### BLOQUE B — Notificaciones de Paquetería

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| B1 | **Email: confirmación de registro de envío** | Al emitir `shipment.created`: enviar email al `sender_email` (si existe) con código de rastreo, destino, precio, método de pago y link de tracking. Template HTML legible y responsive. | Alta |
| B2 | **Email: aviso de llegada a destino** | Al emitir `shipment.status_changed` con `status = 'arrived'`: enviar email al remitente (si tiene email) informando que el paquete llegó a destino y está disponible para recojo. Incluir ciudad de destino e indicación de presentar DNI. | Alta |
| B3 | **Email: aviso de entrega** | Al emitir `shipment.status_changed` con `status = 'delivered'`: enviar email al remitente confirmando que el paquete fue entregado, con fecha y hora. | Media |

---

### BLOQUE C — Notificaciones de Suscripciones

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| C1 | **Email: solicitud recibida (solicitante)** | Al emitir `subscription.requested`: enviar email al `contact_email` confirmando que se recibió la solicitud y que el equipo responderá en 24-48 horas. | Alta |
| C2 | **Email: nueva solicitud (admin)** | Al emitir `subscription.requested`: enviar email de alerta al email de administración de Zeus Express con los datos de la empresa solicitante. | Alta |
| C3 | **Email: bienvenida y credenciales (empresa aprobada)** | Al emitir `subscription.approved`: enviar email al `contact_email` con: saludo, contraseña temporal generada, link al dashboard, resumen de beneficios (descuento %, cupones). | Alta |

---

### BLOQUE D — Endpoints de Notificaciones (Admin)

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| D1 | **`GET /api/admin/notifications`** | Requiere auth admin. Listado paginado de notificaciones. Query params: `?status=failed&reference_type=shipment&page=1&limit=20`. Retorna: `id`, `notification_type`, `channel`, `recipient_email`, `status`, `sent_at`, `reference_id`, `reference_type`, `created_at`. | Media |
| D2 | **`POST /api/admin/notifications/:id/resend`** | Requiere auth admin. Reenviar una notificación fallida. Buscar en `notifications`, obtener los datos originales y volver a intentar el envío. Insertar nuevo registro (no sobreescribir el original). | Media |

---

### BLOQUE E — Mejoras Admin: Tarifario

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| E1 | **`PATCH /api/admin/pricing/:id`** | Requiere auth admin. Body: `{ price?, active? }`. Actualizar el precio o estado activo de una tarifa. Retornar tarifa actualizada. | Alta |
| E2 | **`POST /api/admin/pricing`** | Requiere auth admin. Crear una nueva tarifa (para agregar nuevos destinos en el futuro). Body: `{ destination, package_size, price, weight_limit_kg }`. Validar unicidad de `(origin, destination, package_size)`. | Media |
| E3 | **Página `/admin/pricing` (frontend)** | Tabla editable con todos los destinos y tamaños. Botón de edición por fila: abre modal con campo de precio. Al guardar: `PATCH /api/admin/pricing/:id`. Actualizar la tabla sin recargar. | Alta |

---

### BLOQUE F — Mejoras Admin: Dashboard y Métricas

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| F1 | **`GET /api/admin/stats`** | Requiere auth admin. Retornar: envíos por estado (hoy y del mes), ingresos del mes (paquetería), top 5 destinos del mes, envíos pendientes de atención (status `arrived` hace más de 3 días). Ver sección 6.8 del documento funcional para el schema de respuesta completo. | Alta |
| F2 | **Dashboard mejorado (frontend)** | Cards con métricas del `GET /api/admin/stats`: total envíos hoy, en tránsito, entregados hoy, ingresos del mes. Tabla de últimos 10 envíos. Accesos rápidos a las secciones admin. | Alta |

---

### BLOQUE G — Mejoras Admin: Etiqueta de Envío

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| G1 | **`GET /api/admin/shipments/:id/label`** | Requiere auth admin. Generar y retornar un PDF con: código QR (que apunta a la URL de tracking), código de rastreo en texto grande, datos básicos (destinatario, ciudad destino, tamaño, peso). Usar librería `pdfkit` o `puppeteer`. | Media |
| G2 | **Botón "Imprimir etiqueta" en admin** | En el modal o página de detalle de envío: botón que hace GET al endpoint de la etiqueta y abre el PDF en una nueva pestaña o descarga directamente. | Media |

---

## 3. ENDPOINTS NUEVOS EN ESTA ETAPA

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| `PATCH` | `/api/admin/pricing/:id` | Admin | Actualizar precio de tarifa |
| `POST` | `/api/admin/pricing` | Admin | Crear nueva tarifa |
| `GET` | `/api/admin/stats` | Admin | Métricas del dashboard |
| `GET` | `/api/admin/notifications` | Admin | Listado de notificaciones |
| `POST` | `/api/admin/notifications/:id/resend` | Admin | Reenviar notificación fallida |
| `GET` | `/api/admin/shipments/:id/label` | Admin | Generar PDF etiqueta con QR |

---

## 4. NO INCLUIDO EN ESTA ETAPA

- **Pago online:** SafetyPay, PagoEfectivo, webhook de pago. Queda para Etapa final.
- **WhatsApp:** notificación de llegada a destino por WhatsApp. Queda para Etapa final.
- **Módulo Carga Comercial (ZEC):** suscripciones, órdenes, dashboard empresarial.
- **Módulo Carga Agrícola (ZEA).**
- **Facturación PDF** de carga consolidada.

---

## 5. REFERENCIAS

- Documento funcional v2.0: sección 6.2 (auth), 6.3 (pricing), 6.8 (stats), 8 (notificaciones), 9 (admin).
- Etapa Inicial: flujos de registro, tracking y admin de estados ya implementados.

---

*Fin del documento. Etapa 2 v2.0 — Notificaciones por email y mejoras admin.*