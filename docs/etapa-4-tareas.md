# ETAPA 4 — CARGA AGRÍCOLA (AGRO ZEUS) + PAGOS ONLINE + WHATSAPP
## Plataforma Web Zeus Express

**Versión:** 2.0  
**Fecha:** 27 de Febrero, 2026  
**Prerrequisito:** Etapa 3 completada (Carga Comercial operativa con dashboard, órdenes ZEC y facturación).

---

## 1. OBJETIVO DE LA ETAPA

- Implementar el **módulo de Carga Agrícola (Agro Zeus)** reutilizando la infraestructura de Carga Comercial.
- Integrar **pagos online** (SafetyPay o PagoEfectivo) para paquetería.
- Activar **notificaciones WhatsApp** para la llegada de paquetes a destino.
- Añadir mejoras transversales: recargos opcionales, métricas avanzadas, roles de admin.

**Dependencias:** Etapa 3 completada. `consolidated_cargo` y `business_subscriptions` ya existen y soportan `subscription_type = 'agricultural'`.

---

## 2. TAREAS PRIORIZADAS

### BLOQUE A — Agro Zeus: Landing y Suscripción

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| A1 | **Landing Agro Zeus** | Ruta `/agro-zeus`. Paleta verde/tierra. Hero orientado a productores y mayoristas agrícolas. Videos: tipos de camiones (estándar, refrigerado, ventilación), productos típicos (papas, café, cacao, frutas). Casos de éxito. Rutas desde zonas de cultivo y mercados de abastos. CTAs idénticos a la landing comercial. | Alta |
| A2 | **`POST /api/subscriptions/request` con campos agrícolas** | El endpoint ya existe. Extender para aceptar campos adicionales si `subscription_type = 'agricultural'`: `agricultural_product_type`, `production_zone`, `shipment_frequency`. Guardar en `business_subscriptions` (agregar columnas en migration o en JSONB `notes`). | Alta |
| A3 | **Formulario de suscripción agrícola** | Reutilizar el componente de suscripción comercial. Añadir sección extra (visible solo si `subscription_type = 'agricultural'`): tipo de producto agrícola (dropdown), zona de producción (texto), frecuencia de envíos (dropdown). Submit → `POST /api/subscriptions/request` con `subscription_type = 'agricultural'`. | Alta |
| A4 | **Filtro en admin por tipo** | La página `/admin/subscriptions` ya lista todas las suscripciones. Asegurar que el filtro `?type=agricultural` funciona correctamente para que el admin pueda gestionar suscripciones agrícolas por separado. | Alta |

---

### BLOQUE B — Agro Zeus: Órdenes ZEA y Pricing

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| B1 | **`POST /api/cargo/create-order` con lógica agrícola** | El endpoint ya existe. Extender: si el usuario tiene `subscription_type = 'agricultural'`, el prefijo de la orden es `ZEA-` (no `ZEC-`). Validar `truck_type` (para agrícola: todos los tipos son válidos). Si `truck_type = 'refrigerated'`: `required_temperature` es obligatorio. | Alta |
| B2 | **Pricing agrícola** | Función de cálculo existente: agregar lógica de recargo por tipo de unidad. `standard`: S/ 0.30/kg (base). `refrigerated`: S/ 0.45/kg. `ventilated`: S/ 0.35/kg. Descuentos por volumen según subscription del usuario: 20-50 ton = 0%, 51-100 ton = 5%, 100+ ton = 10% (aplicar estos descuentos sobre el precio base ya ajustado por tipo de unidad). | Alta |
| B3 | **`POST /api/pricing/calculate-cargo`** | Endpoint para calcular precio de carga consolidada en tiempo real (para el formulario). Body: `{ total_weight_kg, truck_type, subscription_id }`. Retorna `{ price_per_kg, subtotal, discount_amount, total }`. | Alta |
| B4 | **Formulario de orden agrícola** | Reutilizar formulario de orden ZEC. Añadir sección específica: tipo de unidad (radio buttons con imágenes de camiones), temperatura requerida (visible solo si refrigerado), punto de recojo (dropdown: centro abastos, mercado mayorista, fundo, almacén, otro), condiciones especiales (checkboxes: manipulación delicada, perecedero urgente, horario específico) e instrucciones adicionales. | Alta |
| B5 | **Dashboard y tracking ZEA** | El dashboard empresarial ya muestra órdenes. Asegurar que usuarios con suscripción `agricultural` ven sus órdenes ZEA-* en `GET /api/cargo/my-orders`. El tracking público `GET /api/cargo/track/:order_number` ya funciona para cualquier prefijo. | Alta |

---

### BLOQUE C — Pagos Online (Paquetería)

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| C1 | **Habilitar `payment_method: "online"` en formulario** | Agregar al formulario de registro de envío la opción de pago online junto a la de COD. Si el usuario selecciona online: el submit envía `payment_method: "online"` y el backend retorna `payment_url`. | Alta |
| C2 | **Integrar SafetyPay (o PagoEfectivo)** | Crear `PaymentService` con función `createPaymentOrder({ tracking_code, amount, customer_email, customer_name })`. Llamar a la API del gateway para generar la orden. Guardar `payment_reference`, `payment_url`, `payment_expires_at` en `shipments`. Retornar `payment_url` al frontend. Variables de entorno: `SAFETYPAY_API_KEY`, `SAFETYPAY_SECRET_KEY`, `SAFETYPAY_API_URL`. | Alta |
| C3 | **`POST /api/payments/create-order`** | Requiere que el envío exista con `payment_method = 'online'` y `payment_status = 'pending'`. Llamar al `PaymentService`. Actualizar `shipments` con datos del gateway. Retornar `{ payment_url, payment_reference, expires_at }`. | Alta |
| C4 | **`POST /api/payments/webhook`** | Endpoint sin auth JWT. Validar firma HMAC-SHA256 del gateway con `SAFETYPAY_SECRET_KEY`. Buscar envío por `MerchantOrderID = tracking_code`. Actualizar `payment_status = 'paid'`, `payment_date`. Emitir evento `shipment.paid` para email de confirmación. Responder 200 OK. **Cualquier error interno debe responder 200 para que el gateway no reintente indefinidamente; loggear internamente.** | Alta |
| C5 | **`GET /api/payments/status/:tracking_code`** | Endpoint público. Retornar `{ tracking_code, payment_status, payment_date }`. Usado para polling desde la página de resultado de pago. | Alta |
| C6 | **Páginas de resultado de pago (frontend)** | `/pago-exitoso`: mensaje de éxito, código de rastreo, botón a tracking. Hacer polling a `GET /api/payments/status/:code` cada 3 segundos hasta confirmar `payment_status = 'paid'` (máx 10 intentos). `/pago-fallido`: mensaje de error con opción de reintentar o contactar soporte. | Alta |
| C7 | **Expiración de pago** | Job programado (cron cada hora o al arrancar el server): buscar `shipments` con `payment_status = 'pending'` y `payment_expires_at < NOW()`. Actualizar `payment_status = 'expired'`. | Media |
| C8 | **Email: confirmación de pago online** | Al emitir `shipment.paid`: enviar email al remitente con confirmación de pago (monto, referencia, fecha) y código de rastreo. | Alta |

---

### BLOQUE D — Notificaciones WhatsApp

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| D1 | **Integrar Twilio WhatsApp API** | Instalar SDK de Twilio. Crear `WhatsAppService` con función `sendWhatsApp(to, message)`. Formato de número: `whatsapp:+51XXXXXXXXX`. Variables de entorno: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`. | Alta |
| D2 | **WhatsApp: llegada a destino (paquetería)** | Al emitir `shipment.status_changed` con `status = 'arrived'`: enviar WhatsApp al `recipient_phone` del destinatario (no al remitente). Mensaje: código de rastreo, ciudad, dirección de punto de recojo, horario de atención, recordatorio de DNI. Loggear en `notifications` con `channel = 'whatsapp'`. | Alta |
| D3 | **WhatsApp: llegada a destino (carga)** | Al actualizar orden de carga a `status = 'arrived'`: enviar WhatsApp al `destination_contact_phone` informando que la carga está disponible para recepción. | Media |

---

### BLOQUE E — Mejoras Transversales

| # | Tarea | Descripción | Prioridad |
|---|-------|-------------|-----------|
| E1 | **Recargos opcionales** | Agregar campos en `shipments`: `surcharge_remote` (decimal), `surcharge_urgent` (decimal). Actualizar `POST /api/pricing/calculate` para incluirlos si se envían. Agregar al formulario de registro opciones de "Zona remota" y "Envío urgente" con precio a definir en `pricing_rates` o como constante configurable. | Media |
| E2 | **Roles y permisos granulares** | Extender `admin_users.permissions` (JSONB). Definir keys: `can_approve_subscriptions`, `can_edit_pricing`, `can_view_cargo`, `can_generate_invoices`. El middleware de admin debe verificar el permiso específico según el endpoint. Página `/admin/users` para gestionar admins. | Media |
| E3 | **Métricas avanzadas en `GET /api/admin/stats`** | Extender la respuesta existente con: ingresos de carga consolidada del mes, suscripciones activas por tipo (commercial/agricultural), envíos con pago online vs COD, tasa de conversión de pagos online (paid/total online). | Media |
| E4 | **Imágenes referenciales** | Sistema simple para gestionar URLs de imágenes/banners de las landings. Tabla de configuración `site_config` con key-value, o simplemente variables de entorno en el frontend. Mostrar imágenes de tamaños de paquete en el formulario de registro. | Baja |
| E5 | **Integración Google Analytics** | Agregar script de GA4 en el frontend. Definir eventos personalizados: `shipment_registered`, `tracking_searched`, `subscription_requested`. | Baja |

---

## 3. ENDPOINTS NUEVOS EN ESTA ETAPA

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| `POST` | `/api/pricing/calculate-cargo` | Empresa | Calcular precio de carga consolidada |
| `POST` | `/api/payments/create-order` | Público | Crear orden de pago online |
| `POST` | `/api/payments/webhook` | Sin auth (HMAC) | Recibir confirmación del gateway |
| `GET` | `/api/payments/status/:tracking_code` | Público | Estado de pago de un envío |

> El resto de endpoints existentes (`POST /api/subscriptions/request`, `POST /api/cargo/create-order`, `PATCH /api/admin/cargo/:id/status`) se **extienden** con la lógica agrícola, no se crean nuevos.

---

## 4. RESUMEN COMPLETO POR MÓDULO Y ETAPA

| Módulo | Etapa Inicial | Etapa 2 | Etapa 3 | Etapa 4 |
|--------|--------------|---------|---------|---------|
| Paquetería (ZE-*) | ✅ Registro, tracking, admin | Email notificaciones | — | Pagos online |
| Carga Comercial (ZEC-*) | — | — | ✅ Completo | — |
| Carga Agrícola (ZEA-*) | — | — | — | ✅ Completo |
| Auth JWT | ✅ Admin | Login empresarial | — | — |
| Email | — | ✅ Resend/SendGrid | Bienvenida, factura | Confirmación pago |
| WhatsApp | — | — | — | ✅ Llegada a destino |
| Pagos online | — | — | — | ✅ SafetyPay/PE |
| Tarifario admin | — | ✅ Edición | — | Recargos opcionales |
| Métricas admin | Básico | Mejorado | Suscripciones | Avanzadas |
| Facturación PDF | — | — | ✅ Carga | — |

---

## 5. NO INCLUIDO

- Integración Google Maps (no requerida).
- App móvil nativa.
- Facturación electrónica SUNAT (CFDI/XML).

---

## 6. REFERENCIAS

- Documento funcional v2.0: secciones 4.3 (Agro Zeus), 7 (Pagos), 8 (WhatsApp), 10.6 (Recargos).
- Etapas Inicial, 2 y 3 como base.

---

*Fin del documento. Etapa 4 v2.0 — Carga Agrícola, Pagos Online y WhatsApp.*