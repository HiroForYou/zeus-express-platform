# ESPECIFICACIÓN TÉCNICA FUNCIONAL
## PLATAFORMA WEB ZEUS EXPRESS

**Versión:** 2.0  
**Fecha:** 27 de Febrero, 2026  
**Empresa:** Zeus Express - Operador Logístico de Transporte Interprovincial

---

## TABLA DE CONTENIDOS

1. [Resumen Ejecutivo](#1-resumen-ejecutivo)
2. [Stack Tecnológico](#2-stack-tecnológico)
3. [Arquitectura del Sistema](#3-arquitectura-del-sistema)
4. [Módulos Funcionales](#4-módulos-funcionales)
5. [Esquema de Base de Datos](#5-esquema-de-base-de-datos)
6. [Especificación de APIs](#6-especificación-de-apis)
7. [Sistema de Pagos](#7-sistema-de-pagos)
8. [Sistema de Notificaciones](#8-sistema-de-notificaciones)
9. [Panel de Administración](#9-panel-de-administración)
10. [Requisitos Adicionales](#10-requisitos-adicionales)

---

## 1. RESUMEN EJECUTIVO

### 1.1 Contexto del Proyecto

ZEUS EXPRESS es una empresa operadora logística peruana con más de 8 años de experiencia en transporte interprovincial. Se requiere desarrollar una plataforma web full-stack que permita:

- Registro y rastreo de envíos de paquetería
- Gestión de suscripciones empresariales para carga comercial y agrícola
- Automatización de cotizaciones y facturación
- Integración progresiva con pasarelas de pago peruanas y notificaciones

### 1.2 Público Objetivo

- **Usuarios individuales:** Compras por redes sociales, remesas personales, paquetes pequeños
- **Empresas comerciales:** Ferreterías, importadoras, distribuidores (cargas 17+ toneladas)
- **Sector agrícola:** Productores, mayoristas de mercados de abastos (cargas 17+ toneladas)
- **Comerciantes del VRAEM:** Nicho desatendido por competidores

### 1.3 Competidores de Referencia

- **Shalom:** Referencia en servicio express y posicionamiento regional
- **Olva Courier:** UX/UI para migración de usuarios familiarizados

---

## 2. STACK TECNOLÓGICO

### 2.1 Stack Definido

**Frontend:**
- **Framework:** Vite + React 18+ + TypeScript
- **UI Library:** Tailwind CSS + shadcn/ui
- **State Management:** TanStack Query (React Query) para server state; Zustand para UI state local
- **Routing:** React Router v6
- **Forms:** React Hook Form + Zod

**Backend:**
- **Runtime:** Node.js 20+ o Bun
- **Framework:** Hono (TypeScript nativo)
- **ORM:** Drizzle ORM

**Base de Datos:**
- **Motor:** PostgreSQL (Railway o Render managed)
- **Sin Supabase** — toda la lógica pasa por el backend Hono; no se usa RLS ni Supabase Auth

**Autenticación:**
- JWT (jsonwebtoken) gestionado por el backend
- Access token (15 min) + Refresh token (30 días) en httpOnly cookie
- Tabla `refresh_tokens` propia para invalidación

**Storage:**
- Cloudflare R2 o almacenamiento propio vía multer
- Documentos: guías de remisión, facturas PDF, documentos de carga

**Notificaciones:**
- **Email:** Resend o SendGrid (Etapa 2)
- **WhatsApp:** Twilio o Meta Business API (Etapa final)

**Pagos:**
- SafetyPay o PagoEfectivo (Etapa final)
- Pago contra entrega (COD) disponible desde Etapa 1

**Deploy:**
- **Frontend:** Vercel o Netlify
- **Backend:** Railway o Render
- **Base de Datos:** Railway Postgres o Render Postgres

### 2.2 Decisiones Clave

| Decisión | Razón |
|----------|-------|
| Sin Supabase | Control total de la lógica de negocio; sin dependencia de RLS |
| JWT + httpOnly cookie | Seguridad contra XSS; refresh silencioso sin interrumpir UX |
| Drizzle ORM | Más ligero que Prisma, TypeScript nativo, migrations simples |
| TanStack Query | Cache automático, refetch, estados de carga sin boilerplate |

---

## 3. ARQUITECTURA DEL SISTEMA

### 3.1 Diagrama de Componentes

```
┌────────────────────────────────────────────────────────┐
│                 CLIENTE (Navegador)                     │
│           React + Vite + TypeScript                     │
│   TanStack Query (server state) + Zustand (UI state)   │
└───────────────┬────────────────────────────────────────┘
                │ REST API (JSON)
                │ Authorization: Bearer <access_token>
                ▼
┌────────────────────────────────────────────────────────┐
│               Backend API (Hono)                        │
│  - Auth JWT (access + refresh tokens)                   │
│  - Lógica de negocio y validaciones                    │
│  - Cálculo de tarifas y precios                        │
│  - Generación de facturas PDF (Etapa 3)                │
│  - Webhooks de pago (Etapa final)                      │
│  - Notificaciones email / WhatsApp (Etapas 2 y final)  │
└──────┬────────────────────────┬───────────────────────┘
       │                        │
       ▼                        ▼
┌──────────────┐     ┌────────────────────────┐
│  PostgreSQL  │     │   Storage (R2 / propio) │
│ (Drizzle ORM)│     │  - PDFs facturas        │
│              │     │  - Guías de remisión    │
│ - users      │     │  - Documentos de carga  │
│ - shipments  │     └────────────────────────┘
│ - cargo      │
│ - subscript. │     ┌────────────────────────┐
│ - pricing    │     │  Servicios externos     │
│ - tracking   │     │  - SafetyPay / PE (E.F) │
│ - notif.     │     │  - Resend email (E2)    │
│ - admin      │     │  - Twilio WA (E.F)      │
└──────────────┘     └────────────────────────┘
```

### 3.2 Flujo de Autenticación

```
1. POST /api/auth/login        → { accessToken } + cookie refreshToken (httpOnly)
2. Requests normales           → Authorization: Bearer <accessToken>
3. AccessToken vence (15 min)  → POST /api/auth/refresh (cookie enviada automáticamente)
4. Nuevo accessToken           → continúa sin interrumpir la UX
5. POST /api/auth/logout       → borra cookie + revoca refresh token en DB
```

### 3.3 Estados del Sistema

**Estados de envío (`shipments.status`):**
- `registered` → Registrado en sistema
- `in_transit` → En camino
- `arrived` → Llegó a destino, disponible para recojo
- `delivered` → Entregado al destinatario
- `cancelled` → Cancelado

**Estados de pago (`shipments.payment_status`):**
- `cod` → Pago contra entrega (default Etapa 1)
- `pending` → Pago online pendiente (Etapa final)
- `paid` → Pagado online (Etapa final)
- `expired` → Venció el tiempo de pago 48h (Etapa final)
- `refunded` → Reembolsado

**Estados de carga (`consolidated_cargo.status`):**
- `registered` → Registrado
- `picked_up` → Carga recogida en origen
- `in_transit` → En camino
- `arrived` → En destino
- `delivered` → Entregado (dispara generación de factura)
- `cancelled`

**Estados de suscripción:**
- `pending` → Solicitud enviada, en revisión
- `active` → Aprobada y operativa
- `suspended` → Pausada por admin
- `inactive` → Cancelada

---

## 4. MÓDULOS FUNCIONALES

### 4.1 MÓDULO: Paquetería Express

#### 4.1.1 Landing y Contenido Público

**Hero:** "Envíos seguros y rápidos a todo el Perú"

Botones principales: Registrar Envío (primario), Rastrear mi Paquete (secundario), Ver Tarifas (terciario).

3 videos embebidos: propuesta de valor, ciudades destino, tutorial de registro.

Sección confianza: +8 años de experiencia, empresa formal SUNAT, marca registrada, tracking digital.

#### 4.1.2 Tabla de Tarifas

| Destino | Sobre | XXS | XS | S | M | L |
|---------|-------|-----|----|----|-----|-----|
| Tarapoto | S/ 8 | S/ 8 | S/ 10 | S/ 12 | S/ 17 | S/ 22 |
| Pucallpa | S/ 8 | S/ 8 | S/ 10 | S/ 12 | S/ 14 | S/ 18 |
| Ayacucho | S/ 8 | S/ 8 | S/ 10 | S/ 12 | S/ 14 | S/ 16 |
| Pichari (VRAEM) | S/ 8 | S/ 8 | S/ 10 | S/ 12 | S/ 16 | S/ 20 |
| San Francisco (VRAEM) | S/ 8 | S/ 8 | S/ 10 | S/ 12 | S/ 16 | S/ 20 |
| Cajamarca | S/ 8 | S/ 8 | S/ 10 | S/ 12 | S/ 14 | S/ 18 |

Límites de peso: Sobre = N/A, XXS = 0.25 kg, XS = 0.5 kg, S = 2 kg, M = 5 kg, L = 10 kg.

#### 4.1.3 Formulario de Registro de Envío

**Remitente:** nombre completo, DNI (8 dígitos), celular (9 dígitos), email, dirección origen.

**Destinatario:** nombre completo, celular, ciudad destino (dropdown con ciudades disponibles).

**Paquete:** tamaño (radio buttons con imágenes referenciales), peso (kg), descripción opcional.

**Pago:** solo "Pagar contra entrega" en Etapa 1. Opción "Pagar online" se habilita en Etapa final.

**Confirmación:** modal con código de rastreo grande y copiable, precio final, instrucciones.

#### 4.1.4 Sistema de Rastreo

Input de código `ZE-YYYYMMDD-XXX`. Timeline visual con 4 estados y sus fechas/horas:

```
● Registrado     [✓] 02/02/2026 10:00 AM — Lima, Almacén Central
● En Camino      [✓] 03/02/2026 06:00 AM — En ruta
● En Destino     [ ] Estimado: 04/02/2026
● Entregado      [ ]
```

Cada estado muestra icono, fecha, ubicación y notas del operador. Botón para copiar link de tracking.

#### 4.1.5 Reglas de Negocio

1. Código de rastreo: `ZE-YYYYMMDD-XXX` — secuencial del día, único en DB.
2. El peso no puede exceder el límite del tamaño seleccionado.
3. La ciudad destino debe existir en `pricing_rates`.
4. El precio se calcula en el backend; el frontend solo muestra el preview.

---

### 4.2 MÓDULO: Carga Comercial (Zeus Senior)

#### 4.2.1 Descripción

Suscripción empresarial para empresas con cargas mínimas de 17 toneladas: ferreterías, importadoras, distribuidoras, jugueterías, casas de cerámica.

#### 4.2.2 Landing

Hero: "Transporte de carga consolidada con descuentos exclusivos". Beneficios destacados: precio S/ 0.30/kg, cupón S/ 100 en el 3er despacho, cupón S/ 50 cada 100 boletas acumuladas, dashboard empresarial de seguimiento. CTAs: WhatsApp, llamar, email, suscribirse.

#### 4.2.3 Formulario de Suscripción

**Empresa:** razón social, RUC (11 dígitos), tipo de negocio (dropdown), dirección fiscal, volumen estimado (17-50 / 51-100 / 100+ ton).

**Contacto:** representante, cargo, email corporativo, teléfono, WhatsApp (opcional).

**Rutas de interés:** checkboxes múltiples (Lima-Tarapoto, Lima-Pucallpa, Lima-Ayacucho, Lima-Pichari, Lima-San Francisco, Lima-Cajamarca, otras).

`subscription_type = "commercial"`

#### 4.2.4 Dashboard Empresarial (post-aprobación)

**Mis Envíos:** tabla de órdenes ZEC-* con número, fecha, destino, peso, precio, estado. Filtros por fecha, estado, destino. Acciones: ver detalle, descargar factura (si entregado). Botón "Nueva Orden".

**Mis Beneficios:** progreso cupón S/ 100 (N de 3 despachos), cupones S/ 50 disponibles (N / 100 boletas), descuento personalizado %.

#### 4.2.5 Orden de Servicio (ZEC)

**Recojo:** dirección, fecha, contacto, horario (mañana/tarde/flexible).

**Destino:** ciudad, dirección, contacto.

**Carga:** tipo producto, descripción, bultos, peso total (≥ 17 000 kg), volumen m³.

**Documentos:** upload PDF (guía de remisión, comprobante, otros), máx 5 MB por archivo, drag & drop.

**Cálculo en pantalla:** subtotal = peso × S/ 0.30, descuento por suscripción, aplicación de cupones, total.

Número de orden generado: `ZEC-YYYYMMDD-XXX`.

#### 4.2.6 Reglas de Negocio

```
subtotal        = total_weight_kg × price_per_kg (0.30)
discount_amount = subtotal × (discount_percentage / 100)
total           = subtotal - discount_amount - voucher_100 (si aplica) - (voucher_50 × n)

Cupón S/ 100: disponible cuando total_shipments == 2 (se aplica en el 3er despacho)
Cupón S/ 50:  disponible cuando voucher_50_count > 0 (se otorga cada 100 boletas acumuladas)
Al entregar:  total_shipments++ y evaluar condiciones de ambos cupones
```

---

### 4.3 MÓDULO: Carga Agrícola (Agro Zeus)

#### 4.3.1 Descripción

Mismo flujo que carga comercial con variantes en tipo de producto, tipo de unidad y pricing.

#### 4.3.2 Diferencias respecto al Módulo Comercial

**Landing:** paleta verde/tierra, videos de tipos de camiones (estándar, refrigerado, ventilación) y productos típicos (papas, café, cacao, frutas). Casos de éxito de productores. Rutas desde zonas de cultivo.

**Formulario de suscripción adicional:**
- Tipo de producto agrícola principal: frutas/verduras, granos, tubérculos, café/cacao, lácteos, carne/aves, otro.
- Zona de producción (texto libre).
- Frecuencia de envíos: semanal, quincenal, mensual, esporádica.
- `subscription_type = "agricultural"`

**Orden de servicio adicional:**
- Tipo de unidad: estándar carrozable, refrigerado (cadena de frío), ventilación especial, consultar.
- Si refrigerado: temperatura requerida (-18°C, -5°C, 0-5°C, 5-10°C).
- Puntos de recojo: centro de abastos, mercado mayorista, fundo/zona cultivo, almacén propio, otro.
- Condiciones especiales: manipulación delicada, perecedero urgente, horario específico, instrucciones en texto.
- Número de orden: `ZEA-YYYYMMDD-XXX`

**Pricing específico:**
- Estándar: S/ 0.30/kg (base)
- Refrigerado: S/ 0.45/kg (+50%)
- Ventilación especial: S/ 0.35/kg (+16%)
- Descuentos por volumen: 20-50 ton = 0%, 51-100 ton = 5%, 100+ ton = 10%
- Mismos cupones que carga comercial

El resto (dashboard, tracking, facturación, cupones) es idéntico al módulo comercial.

---

## 5. ESQUEMA DE BASE DE DATOS

> **Sin Supabase.** PostgreSQL gestionado, acceso controlado 100% por el backend Hono vía Drizzle ORM.

### 5.1 Tabla: `users`

```sql
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,             -- bcrypt
  full_name     VARCHAR(255) NOT NULL,
  dni           VARCHAR(8),
  phone         VARCHAR(15),
  user_type     VARCHAR(20) DEFAULT 'individual'
                CHECK (user_type IN ('individual', 'business')),
  created_at    TIMESTAMP DEFAULT NOW(),
  updated_at    TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
```

### 5.2 Tabla: `refresh_tokens`

```sql
CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT UNIQUE NOT NULL,  -- hash SHA-256 del refresh token
  expires_at  TIMESTAMP NOT NULL,
  revoked     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_hash ON refresh_tokens(token_hash);
```

### 5.3 Tabla: `admin_users`

```sql
CREATE TABLE admin_users (
  id          UUID PRIMARY KEY REFERENCES users(id),
  role        VARCHAR(50) DEFAULT 'operator'
              CHECK (role IN ('super_admin', 'admin', 'operator')),
  permissions JSONB DEFAULT '{}',
  last_login  TIMESTAMP,
  created_at  TIMESTAMP DEFAULT NOW()
);
```

### 5.4 Tabla: `pricing_rates`

```sql
CREATE TABLE pricing_rates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  origin          VARCHAR(100) DEFAULT 'Lima',
  destination     VARCHAR(100) NOT NULL,
  package_size    VARCHAR(10) NOT NULL
                  CHECK (package_size IN ('envelope','XXS','XS','S','M','L')),
  price           DECIMAL(10,2) NOT NULL,
  weight_limit_kg DECIMAL(10,3),  -- null para envelope
  active          BOOLEAN DEFAULT TRUE,
  updated_at      TIMESTAMP DEFAULT NOW(),
  UNIQUE (origin, destination, package_size)
);
```

**Seed data:**

```sql
INSERT INTO pricing_rates (destination, package_size, price, weight_limit_kg) VALUES
('Tarapoto','envelope',8.00,NULL), ('Tarapoto','XXS',8.00,0.25), ('Tarapoto','XS',10.00,0.5),
('Tarapoto','S',12.00,2), ('Tarapoto','M',17.00,5), ('Tarapoto','L',22.00,10),
('Pucallpa','envelope',8.00,NULL), ('Pucallpa','XXS',8.00,0.25), ('Pucallpa','XS',10.00,0.5),
('Pucallpa','S',12.00,2), ('Pucallpa','M',14.00,5), ('Pucallpa','L',18.00,10),
('Ayacucho','envelope',8.00,NULL), ('Ayacucho','XXS',8.00,0.25), ('Ayacucho','XS',10.00,0.5),
('Ayacucho','S',12.00,2), ('Ayacucho','M',14.00,5), ('Ayacucho','L',16.00,10),
('Pichari','envelope',8.00,NULL), ('Pichari','XXS',8.00,0.25), ('Pichari','XS',10.00,0.5),
('Pichari','S',12.00,2), ('Pichari','M',16.00,5), ('Pichari','L',20.00,10),
('San Francisco','envelope',8.00,NULL), ('San Francisco','XXS',8.00,0.25), ('San Francisco','XS',10.00,0.5),
('San Francisco','S',12.00,2), ('San Francisco','M',16.00,5), ('San Francisco','L',20.00,10),
('Cajamarca','envelope',8.00,NULL), ('Cajamarca','XXS',8.00,0.25), ('Cajamarca','XS',10.00,0.5),
('Cajamarca','S',12.00,2), ('Cajamarca','M',14.00,5), ('Cajamarca','L',18.00,10);
```

### 5.5 Tabla: `shipments`

```sql
CREATE TABLE shipments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code       VARCHAR(50) UNIQUE NOT NULL,  -- ZE-YYYYMMDD-XXX

  -- Remitente
  sender_name         VARCHAR(255) NOT NULL,
  sender_dni          VARCHAR(8),
  sender_phone        VARCHAR(15) NOT NULL,
  sender_email        VARCHAR(255),
  origin_address      TEXT NOT NULL,

  -- Destinatario
  recipient_name      VARCHAR(255) NOT NULL,
  recipient_phone     VARCHAR(15) NOT NULL,
  destination_city    VARCHAR(100) NOT NULL,
  destination_address TEXT,

  -- Paquete
  package_size        VARCHAR(10) NOT NULL
                      CHECK (package_size IN ('envelope','XXS','XS','S','M','L')),
  package_weight_kg   DECIMAL(10,3) NOT NULL,
  package_description TEXT,

  -- Precio
  price               DECIMAL(10,2) NOT NULL,

  -- Estado
  status              VARCHAR(20) DEFAULT 'registered'
                      CHECK (status IN ('registered','in_transit','arrived','delivered','cancelled')),
  current_location    VARCHAR(255),
  eta_date            DATE,

  -- Pago
  payment_status      VARCHAR(20) DEFAULT 'cod'
                      CHECK (payment_status IN ('cod','pending','paid','expired','refunded')),
  payment_method      VARCHAR(50),       -- 'cod', 'safetypay', 'pagoefectivo'
  payment_reference   VARCHAR(100),
  payment_url         TEXT,
  payment_expires_at  TIMESTAMP,
  payment_date        TIMESTAMP,

  -- Metadata
  created_at          TIMESTAMP DEFAULT NOW(),
  updated_at          TIMESTAMP DEFAULT NOW(),
  delivered_at        TIMESTAMP
);

CREATE INDEX idx_shipments_tracking_code ON shipments(tracking_code);
CREATE INDEX idx_shipments_status ON shipments(status);
CREATE INDEX idx_shipments_payment_status ON shipments(payment_status);
CREATE INDEX idx_shipments_created_at ON shipments(created_at);
CREATE INDEX idx_shipments_sender_email ON shipments(sender_email);
CREATE INDEX idx_shipments_sender_dni ON shipments(sender_dni);
```

### 5.6 Tabla: `business_subscriptions`

```sql
CREATE TABLE business_subscriptions (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                   UUID REFERENCES users(id),

  -- Empresa
  company_name              VARCHAR(255) NOT NULL,
  ruc                       VARCHAR(11) UNIQUE NOT NULL,
  business_type             VARCHAR(100),
  fiscal_address            TEXT,
  estimated_monthly_volume  VARCHAR(50),

  -- Contacto
  representative_name       VARCHAR(255),
  representative_position   VARCHAR(100),
  contact_email             VARCHAR(255) NOT NULL,
  contact_phone             VARCHAR(15) NOT NULL,
  whatsapp                  VARCHAR(15),
  routes_of_interest        JSONB DEFAULT '[]',

  -- Tipo y estado
  subscription_type         VARCHAR(20) NOT NULL
                            CHECK (subscription_type IN ('commercial','agricultural')),
  status                    VARCHAR(20) DEFAULT 'pending'
                            CHECK (status IN ('pending','active','suspended','inactive')),

  -- Beneficios
  discount_percentage       DECIMAL(5,2) DEFAULT 0.00,
  total_shipments           INTEGER DEFAULT 0,
  voucher_100_used          BOOLEAN DEFAULT FALSE,
  voucher_50_count          INTEGER DEFAULT 0,
  accumulated_receipts      INTEGER DEFAULT 0,

  -- Metadata
  created_at                TIMESTAMP DEFAULT NOW(),
  approved_at               TIMESTAMP,
  approved_by               UUID REFERENCES admin_users(id),
  notes                     TEXT
);

CREATE INDEX idx_subscriptions_ruc ON business_subscriptions(ruc);
CREATE INDEX idx_subscriptions_status ON business_subscriptions(status);
CREATE INDEX idx_subscriptions_type ON business_subscriptions(subscription_type);
CREATE INDEX idx_subscriptions_user_id ON business_subscriptions(user_id);
```

### 5.7 Tabla: `consolidated_cargo`

```sql
CREATE TABLE consolidated_cargo (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number              VARCHAR(50) UNIQUE NOT NULL,  -- ZEC-... o ZEA-...
  subscription_id           UUID NOT NULL REFERENCES business_subscriptions(id),

  -- Recojo
  pickup_address            TEXT NOT NULL,
  pickup_date               DATE,
  pickup_contact_name       VARCHAR(255),
  pickup_contact_phone      VARCHAR(15),
  pickup_time_preference    VARCHAR(50),  -- 'mañana', 'tarde', 'flexible'

  -- Destino
  destination_city          VARCHAR(100) NOT NULL,
  destination_address       TEXT NOT NULL,
  destination_contact_name  VARCHAR(255),
  destination_contact_phone VARCHAR(15),

  -- Carga
  product_type              VARCHAR(255) NOT NULL,
  product_description       TEXT,
  number_of_packages        INTEGER,
  total_weight_kg           DECIMAL(10,2) NOT NULL,  -- mínimo 17000
  total_volume_m3           DECIMAL(10,2),
  truck_type                VARCHAR(50) DEFAULT 'standard'
                            CHECK (truck_type IN ('standard','refrigerated','ventilated','consult')),
  required_temperature      VARCHAR(20),
  special_conditions        TEXT,

  -- Pricing
  price_per_kg              DECIMAL(10,4) NOT NULL,
  subtotal                  DECIMAL(10,2) NOT NULL,
  discount_percentage       DECIMAL(5,2) DEFAULT 0,
  discount_amount           DECIMAL(10,2) DEFAULT 0,
  voucher_applied           VARCHAR(20),   -- 'voucher_100', 'voucher_50', null
  total_price               DECIMAL(10,2) NOT NULL,

  -- Estado
  status                    VARCHAR(20) DEFAULT 'registered'
                            CHECK (status IN ('registered','picked_up','in_transit','arrived','delivered','cancelled')),
  current_location          VARCHAR(255),
  eta_date                  DATE,

  -- Logística
  driver_name               VARCHAR(255),
  truck_plate               VARCHAR(20),

  -- Documentos (array de { name, url })
  documents                 JSONB DEFAULT '[]',

  -- Factura
  invoice_generated         BOOLEAN DEFAULT FALSE,
  invoice_number            VARCHAR(50),
  invoice_url               TEXT,
  invoice_date              TIMESTAMP,

  -- Metadata
  created_at                TIMESTAMP DEFAULT NOW(),
  updated_at                TIMESTAMP DEFAULT NOW(),
  delivered_at              TIMESTAMP,
  last_modified_by          UUID REFERENCES admin_users(id)
);

CREATE INDEX idx_cargo_order_number ON consolidated_cargo(order_number);
CREATE INDEX idx_cargo_subscription ON consolidated_cargo(subscription_id);
CREATE INDEX idx_cargo_status ON consolidated_cargo(status);
CREATE INDEX idx_cargo_created_at ON consolidated_cargo(created_at);
```

### 5.8 Tabla: `tracking_history`

```sql
CREATE TABLE tracking_history (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id   UUID NOT NULL,
  reference_type VARCHAR(20) NOT NULL CHECK (reference_type IN ('package','cargo')),
  status         VARCHAR(50) NOT NULL,
  location       VARCHAR(255),
  notes          TEXT,
  changed_by     UUID REFERENCES admin_users(id),
  created_at     TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_tracking_reference ON tracking_history(reference_id, reference_type);
CREATE INDEX idx_tracking_created_at ON tracking_history(created_at);
```

### 5.9 Tabla: `notifications`

> Se crea en Etapa 2 (email). El campo `channel = 'whatsapp'` se usará en la Etapa final.

```sql
CREATE TABLE notifications (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_email   VARCHAR(255),
  recipient_phone   VARCHAR(15),
  notification_type VARCHAR(50) NOT NULL,
  channel           VARCHAR(20) NOT NULL CHECK (channel IN ('email','whatsapp')),
  subject           VARCHAR(255),
  message           TEXT NOT NULL,
  status            VARCHAR(20) DEFAULT 'pending'
                    CHECK (status IN ('pending','sent','failed')),
  sent_at           TIMESTAMP,
  error_message     TEXT,
  reference_id      UUID,
  reference_type    VARCHAR(20),
  created_at        TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_notifications_status ON notifications(status);
CREATE INDEX idx_notifications_reference ON notifications(reference_id);
```

---

## 6. ESPECIFICACIÓN DE APIs

### 6.1 Convenciones Generales

```
Base URL producción: https://api.zeusexpress.pe
Base URL dev:        http://localhost:3000

Content-Type: application/json

Respuesta exitosa:
{ "success": true, "data": { ... } }

Respuesta de error:
{ "success": false, "error": { "code": "ERROR_CODE", "message": "...", "field": "campo" } }
```

**Códigos de error estándar:**

| Code | HTTP | Descripción |
|------|------|-------------|
| `UNAUTHORIZED` | 401 | Token ausente, inválido o expirado |
| `FORBIDDEN` | 403 | Sin permiso para el recurso |
| `NOT_FOUND` | 404 | Recurso no encontrado |
| `VALIDATION_ERROR` | 422 | Error de validación; incluye `field` |
| `CONFLICT` | 409 | Conflicto (ej. RUC ya registrado) |
| `INTERNAL_ERROR` | 500 | Error interno del servidor |

### 6.2 Autenticación

#### `POST /api/auth/login`

**Request:**
```json
{ "email": "admin@zeusexpress.pe", "password": "secreto123" }
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGc...",
    "user": {
      "id": "uuid",
      "email": "admin@zeusexpress.pe",
      "full_name": "Admin Zeus",
      "user_type": "individual"
    }
  }
}
```

> El `refreshToken` se envía en cookie `HttpOnly; Secure; SameSite=Strict`. No aparece en el body.

**Errores:**
- `UNAUTHORIZED` si credenciales incorrectas.

---

#### `POST /api/auth/refresh`

No requiere body. La cookie `refreshToken` se envía automáticamente.

**Response 200:**
```json
{ "success": true, "data": { "accessToken": "eyJhbGc..." } }
```

**Errores:**
- `UNAUTHORIZED` si la cookie está ausente, expirada o el token fue revocado.

---

#### `POST /api/auth/logout`

Requiere `Authorization: Bearer <token>`.

**Response 200:**
```json
{ "success": true, "message": "Sesión cerrada" }
```

> Revoca el refresh token activo en DB y borra la cookie.

---

#### `GET /api/auth/me`

Requiere autenticación.

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "carlos@ferreteria.com",
    "full_name": "Carlos Rodríguez",
    "user_type": "business",
    "subscription": {
      "id": "uuid",
      "company_name": "Ferretería Central SAC",
      "status": "active",
      "subscription_type": "commercial"
    }
  }
}
```

---

#### `POST /api/auth/change-password`

Requiere autenticación.

**Request:**
```json
{ "current_password": "anterior123", "new_password": "nuevo456" }
```

**Response 200:**
```json
{ "success": true, "message": "Contraseña actualizada" }
```

---

### 6.3 Tarifas

#### `GET /api/pricing`

Endpoint público.

**Query params:** `?destination=Tarapoto` (opcional), `?size=M` (opcional)

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "destination": "Tarapoto",
      "rates": [
        { "size": "envelope", "price": 8.00, "weight_limit_kg": null },
        { "size": "XXS",      "price": 8.00, "weight_limit_kg": 0.25 },
        { "size": "XS",       "price": 10.00, "weight_limit_kg": 0.5 },
        { "size": "S",        "price": 12.00, "weight_limit_kg": 2 },
        { "size": "M",        "price": 17.00, "weight_limit_kg": 5 },
        { "size": "L",        "price": 22.00, "weight_limit_kg": 10 }
      ]
    }
  ]
}
```

---

#### `GET /api/pricing/destinations`

Endpoint público. Lista de ciudades destino disponibles (para poblar dropdowns en frontend).

**Response 200:**
```json
{
  "success": true,
  "data": ["Tarapoto","Pucallpa","Ayacucho","Pichari","San Francisco","Cajamarca"]
}
```

---

#### `POST /api/pricing/calculate`

Endpoint público. Calcula precio antes de registrar el envío (usado para preview en tiempo real en el formulario).

**Request:**
```json
{ "destination": "Tarapoto", "size": "M", "weight_kg": 4.5 }
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "price": 17.00,
    "weight_valid": true,
    "weight_limit_kg": 5.0
  }
}
```

**Errores:**
- `VALIDATION_ERROR` si la ciudad no existe o el tamaño es inválido.

---

#### `PATCH /api/admin/pricing/:id`

Admin: actualizar precio de una tarifa.

**Request:**
```json
{ "price": 19.00, "active": true }
```

**Response 200:**
```json
{ "success": true, "data": { "id": "uuid", "destination": "Tarapoto", "size": "M", "price": 19.00 } }
```

---

### 6.4 Paquetería Express

#### `POST /api/shipments/create`

Endpoint público (sin auth requerida).

**Request:**
```json
{
  "sender": {
    "name": "Juan Pérez García",
    "dni": "12345678",
    "phone": "987654321",
    "email": "juan@email.com",
    "address": "Av. Principal 123, San Isidro, Lima"
  },
  "recipient": {
    "name": "María López Rojas",
    "phone": "912345678",
    "city": "Tarapoto"
  },
  "package": {
    "size": "M",
    "weight_kg": 4.5,
    "description": "Repuestos electrónicos"
  },
  "payment_method": "cod"
}
```

**Valores válidos `payment_method`:** `"cod"` (Etapa 1), `"online"` (Etapa final).

**Response 201:**
```json
{
  "success": true,
  "data": {
    "tracking_code": "ZE-20260202-001",
    "price": 17.00,
    "payment_status": "cod",
    "payment_url": null,
    "payment_expires_at": null
  },
  "message": "Envío registrado exitosamente."
}
```

**Validaciones backend:**
- `sender.dni`: exactamente 8 dígitos numéricos.
- `sender.phone`: exactamente 9 dígitos, empieza por 9.
- `sender.email`: formato email válido.
- `recipient.city`: debe existir en `pricing_rates`.
- `package.size`: enum válido.
- `package.weight_kg`: debe ser ≤ `weight_limit_kg` del tamaño.

**Proceso backend:**
1. Validar payload.
2. Consultar precio en `pricing_rates`.
3. Generar `tracking_code` secuencial del día.
4. Insertar en `shipments`.
5. Insertar estado inicial `registered` en `tracking_history`.
6. Retornar respuesta.

---

#### `GET /api/shipments/track/:tracking_code`

Endpoint público. No requiere autenticación.

**Response 200:**
```json
{
  "success": true,
  "data": {
    "tracking_code": "ZE-20260202-001",
    "status": "in_transit",
    "origin": "Lima",
    "destination_city": "Tarapoto",
    "recipient_name": "María López",
    "package_size": "M",
    "package_weight_kg": 4.5,
    "current_location": "En ruta - Km 450 Carretera Central Norte",
    "eta_date": "2026-02-04",
    "payment_status": "cod",
    "created_at": "2026-02-02T10:30:00Z",
    "timeline": [
      {
        "status": "registered",
        "label": "Registrado",
        "timestamp": "2026-02-02T10:30:00Z",
        "location": "Lima - Almacén Central",
        "notes": "Envío registrado"
      },
      {
        "status": "in_transit",
        "label": "En Camino",
        "timestamp": "2026-02-03T06:00:00Z",
        "location": "En ruta",
        "notes": "Salida de Lima"
      }
    ]
  }
}
```

**Error 404:**
```json
{
  "success": false,
  "error": { "code": "NOT_FOUND", "message": "No se encontró un envío con el código ZE-20260202-999" }
}
```

---

#### `GET /api/shipments`

Admin: listado de envíos con filtros y paginación.

**Query params:**
- `?status=in_transit`
- `?payment_status=cod`
- `?destination=Tarapoto`
- `?date_from=2026-02-01&date_to=2026-02-28`
- `?search=ZE-20260202` (busca por tracking_code, sender_dni, sender_name)
- `?page=1&limit=20`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "shipments": [
      {
        "id": "uuid",
        "tracking_code": "ZE-20260202-001",
        "sender_name": "Juan Pérez",
        "sender_dni": "12345678",
        "recipient_name": "María López",
        "destination_city": "Tarapoto",
        "package_size": "M",
        "package_weight_kg": 4.5,
        "price": 17.00,
        "status": "in_transit",
        "payment_status": "cod",
        "created_at": "2026-02-02T10:30:00Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 145, "total_pages": 8 }
  }
}
```

---

#### `GET /api/shipments/:id`

Admin: detalle completo de un envío incluyendo historial de estados.

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "tracking_code": "ZE-20260202-001",
    "sender_name": "Juan Pérez",
    "sender_dni": "12345678",
    "sender_phone": "987654321",
    "sender_email": "juan@email.com",
    "origin_address": "Av. Principal 123, San Isidro, Lima",
    "recipient_name": "María López",
    "recipient_phone": "912345678",
    "destination_city": "Tarapoto",
    "package_size": "M",
    "package_weight_kg": 4.5,
    "package_description": "Repuestos electrónicos",
    "price": 17.00,
    "status": "in_transit",
    "current_location": "En ruta",
    "eta_date": "2026-02-04",
    "payment_status": "cod",
    "payment_method": "cod",
    "created_at": "2026-02-02T10:30:00Z",
    "timeline": [ ... ]
  }
}
```

---

#### `PATCH /api/admin/shipments/:id/status`

Admin: actualiza estado de un envío.

**Request:**
```json
{
  "status": "in_transit",
  "location": "En ruta - Km 450",
  "eta_date": "2026-02-04",
  "notes": "Salida de Lima a las 6:00 AM"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "tracking_code": "ZE-20260202-001",
    "status": "in_transit",
    "updated_at": "2026-02-03T06:00:00Z"
  }
}
```

**Proceso backend:**
1. Validar que el nuevo status sea una transición válida.
2. Actualizar `shipments.status`, `current_location`, `eta_date`, `updated_at`.
3. Si `status = 'delivered'`: actualizar `delivered_at`.
4. Insertar registro en `tracking_history`.
5. (Etapa 2) Si `status = 'arrived'`: disparar notificación email. (Etapa final) WhatsApp al destinatario.

---

#### `PATCH /api/admin/shipments/:id/payment`

Admin: marcar pago contra entrega como recibido en destino.

**Request:**
```json
{ "payment_status": "paid", "notes": "Cobrado en efectivo en Tarapoto" }
```

**Response 200:**
```json
{
  "success": true,
  "data": { "tracking_code": "ZE-20260202-001", "payment_status": "paid" }
}
```

---

#### `PATCH /api/admin/shipments/:id/cancel`

Admin: cancelar un envío (solo si `status = 'registered'`).

**Request:**
```json
{ "reason": "Error en datos del destinatario" }
```

**Response 200:**
```json
{ "success": true, "data": { "tracking_code": "ZE-20260202-001", "status": "cancelled" } }
```

---

### 6.5 Pagos Online *(Etapa final)*

#### `POST /api/payments/create-order`

Crea una orden de pago en el gateway para un envío con `payment_method = 'online'`.

**Request:**
```json
{ "tracking_code": "ZE-20260202-001" }
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "payment_url": "https://payment.safetypay.com/checkout/abc123",
    "payment_reference": "SP-20260202-789",
    "expires_at": "2026-02-04T23:59:59Z"
  }
}
```

---

#### `POST /api/payments/webhook`

Recibe notificación del gateway. **Sin auth JWT**; validado por firma HMAC-SHA256.

**Request (SafetyPay):**
```json
{
  "TransactionID": "SP-20260202-789",
  "MerchantOrderID": "ZE-20260202-001",
  "Status": "Paid",
  "Amount": 17.00,
  "PaymentDate": "2026-02-03T14:30:00Z",
  "Signature": "abc123..."
}
```

**Proceso:**
1. Validar firma HMAC-SHA256 con `GATEWAY_SECRET_KEY`.
2. Buscar `shipments` por `tracking_code = MerchantOrderID`.
3. Actualizar `payment_status = 'paid'`, `payment_date`.
4. Insertar en `notifications` y enviar email de confirmación.
5. Responder 200 OK al gateway.

**Response 200:** `{ "success": true }`

---

#### `GET /api/payments/status/:tracking_code`

Consulta estado de pago de un envío (para polling o página de resultado post-pago).

**Response 200:**
```json
{
  "success": true,
  "data": {
    "tracking_code": "ZE-20260202-001",
    "payment_status": "paid",
    "payment_date": "2026-02-03T14:30:00Z"
  }
}
```

---

### 6.6 Suscripciones Empresariales

#### `POST /api/subscriptions/request`

Endpoint público.

**Request:**
```json
{
  "company": {
    "name": "Ferretería Central SAC",
    "ruc": "20123456789",
    "business_type": "Ferretería",
    "fiscal_address": "Av. Industrial 456, Ate, Lima",
    "estimated_volume": "51-100 toneladas"
  },
  "contact": {
    "representative_name": "Carlos Rodríguez",
    "representative_position": "Gerente General",
    "email": "carlos@ferreteria.com",
    "phone": "987654321",
    "whatsapp": "987654321"
  },
  "routes": ["Lima-Tarapoto","Lima-Pucallpa"],
  "subscription_type": "commercial"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": { "subscription_id": "uuid", "status": "pending" },
  "message": "Solicitud recibida. Nuestro equipo te contactará en 24-48 horas."
}
```

**Validaciones:**
- `ruc`: 11 dígitos numéricos.
- `ruc` no duplicado en `business_subscriptions`.
- `subscription_type`: `'commercial'` o `'agricultural'`.

**Proceso:** insertar en `business_subscriptions` con status `pending`, enviar email de confirmación al solicitante y notificación a admin (Etapa 2).

---

#### `GET /api/subscriptions/me`

Requiere autenticación de usuario empresarial.

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "company_name": "Ferretería Central SAC",
    "ruc": "20123456789",
    "status": "active",
    "subscription_type": "commercial",
    "discount_percentage": 10.00,
    "benefits": {
      "total_shipments": 2,
      "voucher_100": { "available": false, "shipments_to_unlock": 1 },
      "voucher_50": { "count": 0, "accumulated_receipts": 45, "receipts_to_next": 55 }
    },
    "approved_at": "2026-01-16T14:30:00Z"
  }
}
```

---

#### `GET /api/subscriptions`

Admin: listado de suscripciones con filtros.

**Query params:** `?status=pending&type=commercial&page=1&limit=20&search=ferreteria`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "subscriptions": [
      {
        "id": "uuid",
        "company_name": "Ferretería Central SAC",
        "ruc": "20123456789",
        "subscription_type": "commercial",
        "contact_email": "carlos@ferreteria.com",
        "contact_phone": "987654321",
        "status": "pending",
        "created_at": "2026-02-01T10:00:00Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 8, "total_pages": 1 }
  }
}
```

---

#### `GET /api/subscriptions/:id`

Admin: detalle completo de una suscripción.

**Response 200:** Todos los campos de `business_subscriptions` más `total_orders`, `last_order_date`.

---

#### `POST /api/subscriptions/:id/approve`

Admin: aprobar suscripción.

**Request:**
```json
{ "discount_percentage": 10, "notes": "Cliente verificado por llamada" }
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "subscription_id": "uuid",
    "status": "active",
    "discount_percentage": 10,
    "user_created": true,
    "user_email": "carlos@ferreteria.com"
  }
}
```

**Proceso:**
1. Cambiar `status = 'active'`.
2. Asignar `discount_percentage`, `approved_at`, `approved_by`.
3. Crear usuario en `users` si no existe (generar contraseña temporal).
4. Vincular `user_id` en `business_subscriptions`.
5. (Etapa 2) Enviar email de bienvenida con credenciales y beneficios.

---

#### `POST /api/subscriptions/:id/reject`

Admin: rechazar suscripción.

**Request:**
```json
{ "reason": "Información incompleta, RUC no verificado" }
```

**Response 200:**
```json
{ "success": true, "data": { "subscription_id": "uuid", "status": "inactive" } }
```

---

#### `PATCH /api/subscriptions/:id`

Admin: editar suscripción activa.

**Request:**
```json
{ "discount_percentage": 15, "status": "suspended", "notes": "En revisión" }
```

**Response 200:** Datos actualizados de la suscripción.

---

### 6.7 Carga Consolidada

#### `POST /api/cargo/create-order`

Requiere autenticación de usuario empresarial con suscripción activa.

**Request:**
```json
{
  "pickup": {
    "address": "Almacén Norte, Av. Industrial 789, Puente Piedra",
    "date": "2026-02-05",
    "contact_name": "Pedro Martínez",
    "contact_phone": "987654321",
    "time_preference": "mañana"
  },
  "destination": {
    "city": "Pucallpa",
    "address": "Jr. Comercio 234, Pucallpa",
    "contact_name": "Ana Torres",
    "contact_phone": "912345678"
  },
  "cargo": {
    "product_type": "Materiales de construcción",
    "description": "Cemento, fierro, tuberías PVC",
    "number_of_packages": 150,
    "total_weight_kg": 18000,
    "total_volume_m3": 45,
    "truck_type": "standard",
    "required_temperature": null,
    "special_conditions": "Requiere estiba cuidadosa"
  },
  "documents": [
    { "name": "guia_remision_001.pdf", "base64": "JVBERi0xLjQ..." }
  ],
  "vouchers": {
    "use_voucher_100": false,
    "use_voucher_50_count": 0
  }
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "order_number": "ZEC-20260202-001",
    "pricing": {
      "weight_kg": 18000,
      "price_per_kg": 0.30,
      "subtotal": 5400.00,
      "discount_amount": 540.00,
      "discount_percentage": 10,
      "voucher_discount": 0.00,
      "total": 4860.00
    },
    "eta_date": "2026-02-08",
    "payment_instructions": {
      "method": "Transferencia bancaria",
      "bank": "BCP",
      "account": "193-12345678-0-00",
      "cci": "00219300012345678000",
      "reference": "ZEC-20260202-001"
    },
    "documents_uploaded": [
      { "name": "guia_remision_001.pdf", "url": "https://storage.zeusexpress.pe/..." }
    ]
  }
}
```

**Validaciones:**
- Usuario con suscripción `active`.
- `total_weight_kg >= 17000`.
- Si `truck_type = 'refrigerated'` y suscripción agrícola: `required_temperature` obligatorio.
- Documentos PDF < 5 MB cada uno.

---

#### `GET /api/cargo/my-orders`

Requiere autenticación empresarial.

**Query params:** `?status=in_transit&page=1&limit=10&date_from=...&date_to=...&destination=Pucallpa`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "orders": [
      {
        "order_number": "ZEC-20260202-001",
        "status": "in_transit",
        "destination_city": "Pucallpa",
        "total_weight_kg": 18000,
        "total_price": 4860.00,
        "eta_date": "2026-02-08",
        "invoice_url": null,
        "created_at": "2026-02-02T14:30:00Z"
      }
    ],
    "pagination": { "page": 1, "limit": 10, "total": 12, "total_pages": 2 }
  }
}
```

---

#### `GET /api/cargo/my-orders/:order_number`

Requiere autenticación empresarial. Detalle completo de una orden.

**Response 200:** Todos los campos de `consolidated_cargo` más `timeline`, `invoice_url` si existe.

---

#### `GET /api/cargo/track/:order_number`

Endpoint público. Funciona para ZEC-* y ZEA-*.

**Response 200:**
```json
{
  "success": true,
  "data": {
    "order_number": "ZEC-20260202-001",
    "company_name": "Ferretería Central SAC",
    "status": "in_transit",
    "product_type": "Materiales de construcción",
    "total_weight_kg": 18000,
    "origin": "Lima",
    "destination_city": "Pucallpa",
    "current_location": "En ruta - Km 320",
    "eta_date": "2026-02-08",
    "truck_info": { "driver_name": "Luis Gonzales", "plate": "ABC-123" },
    "timeline": [
      { "status": "registered",  "label": "Registrado",       "timestamp": "2026-02-02T14:30:00Z", "location": "Lima", "notes": "Orden registrada" },
      { "status": "picked_up",   "label": "Carga recogida",   "timestamp": "2026-02-05T09:00:00Z", "location": "Almacén Norte", "notes": "" },
      { "status": "in_transit",  "label": "En Camino",        "timestamp": "2026-02-05T15:00:00Z", "location": "En ruta", "notes": "Salida de Lima" }
    ],
    "documents": [
      { "name": "guia_remision_001.pdf", "url": "https://storage.zeusexpress.pe/..." }
    ],
    "invoice": null
  }
}
```

---

#### `GET /api/cargo`

Admin: listado de órdenes de carga.

**Query params:** `?status=in_transit&type=commercial&destination=Pucallpa&date_from=...&date_to=...&page=1&limit=20&search=ZEC-20260202`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "orders": [
      {
        "order_number": "ZEC-20260202-001",
        "subscription_type": "commercial",
        "company_name": "Ferretería Central SAC",
        "destination_city": "Pucallpa",
        "total_weight_kg": 18000,
        "total_price": 4860.00,
        "status": "in_transit",
        "invoice_generated": false,
        "created_at": "2026-02-02T14:30:00Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 34, "total_pages": 2 }
  }
}
```

---

#### `GET /api/cargo/:id`

Admin: detalle completo de una orden de carga.

---

#### `PATCH /api/admin/cargo/:id/status`

Admin: actualizar estado de una orden de carga.

**Request:**
```json
{
  "status": "delivered",
  "location": "Pucallpa - Almacén destino",
  "notes": "Entregado completo sin novedad",
  "driver_name": "Luis Gonzales",
  "truck_plate": "ABC-123",
  "eta_date": null
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "order_number": "ZEC-20260202-001",
    "status": "delivered",
    "invoice_generated": true,
    "invoice_url": "https://storage.zeusexpress.pe/invoices/ZEC-20260202-001.pdf"
  }
}
```

**Proceso especial si `status = 'delivered'`:**
1. Actualizar `status`, `delivered_at`.
2. Generar PDF de factura (datos fiscales, detalle de carga, precio desglosado, número incremental).
3. Subir PDF a storage, actualizar `invoice_generated`, `invoice_number`, `invoice_url`, `invoice_date`.
4. Incrementar `business_subscriptions.total_shipments`.
5. Evaluar cupón S/ 100 (si `total_shipments == 3` y no `voucher_100_used`).
6. Evaluar cupón S/ 50 (incrementar `accumulated_receipts`; si llega a 100, incrementar `voucher_50_count`).
7. (Etapa 2) Enviar email con factura adjunta.

---

#### `GET /api/cargo/:id/invoice`

Admin o usuario empresarial autenticado. Retorna URL de descarga de la factura.

**Response 200:**
```json
{
  "success": true,
  "data": {
    "order_number": "ZEC-20260202-001",
    "invoice_number": "F001-00045",
    "invoice_url": "https://storage.zeusexpress.pe/invoices/ZEC-20260202-001.pdf",
    "invoice_date": "2026-02-09T10:00:00Z"
  }
}
```

---

### 6.8 Administración — Métricas y Dashboard

#### `GET /api/admin/stats`

Admin: estadísticas generales para el dashboard principal.

**Response 200:**
```json
{
  "success": true,
  "data": {
    "shipments": {
      "total_month": 145,
      "by_status": { "registered": 32, "in_transit": 78, "arrived": 23, "delivered": 12 },
      "revenue_month": 12450.00
    },
    "cargo": {
      "total_month": 18,
      "by_status": { "registered": 3, "in_transit": 10, "delivered": 5 },
      "revenue_month": 85300.00
    },
    "subscriptions": {
      "total_active": 12,
      "pending_approval": 3
    },
    "top_destinations": [
      { "city": "Tarapoto", "count": 65, "percentage": 45 },
      { "city": "Pucallpa", "count": 43, "percentage": 30 }
    ]
  }
}
```

---

## 7. SISTEMA DE PAGOS

> **Etapa final.** En Etapas 1-3 solo se usa pago contra entrega (COD).

### 7.1 Opciones

**COD (disponible desde Etapa 1):** el operador cobra en destino y registra manualmente en admin con `PATCH /api/admin/shipments/:id/payment`.

**SafetyPay (Etapa final):** pasarela peruana, permite pago en agentes autorizados (Kasnet, agentes bancarios). Sin tarjeta de crédito. Comisión ~3-4%.

**PagoEfectivo (alternativa):** misma lógica, diferente red de agentes.

### 7.2 Flujo SafetyPay

1. Frontend envía `payment_method: "online"` al crear envío.
2. Backend registra el envío y llama a SafetyPay API para crear orden de pago.
3. Backend guarda `payment_reference`, `payment_url`, `payment_expires_at`.
4. Frontend redirige usuario a `payment_url`.
5. Usuario paga en agente.
6. SafetyPay hace POST al webhook con confirmación firmada.
7. Backend valida firma HMAC-SHA256 y actualiza `payment_status = 'paid'`.

### 7.3 Expiración de Pago

Si `payment_expires_at` pasa y `payment_status` sigue en `pending`: actualizar a `expired`. El envío queda congelado hasta que el usuario inicie un nuevo intento de pago o contacte al soporte.

---

## 8. SISTEMA DE NOTIFICACIONES

> **Email en Etapa 2. WhatsApp en Etapa final.**

### 8.1 Email (Etapa 2)

**Proveedor:** Resend o SendGrid.

**Eventos que disparan email:**

| Evento | Destinatario | Asunto |
|--------|-------------|--------|
| `shipment.created` | Remitente | Confirmación de registro + código de rastreo |
| `subscription.requested` | Solicitante + Admin | Solicitud recibida / Nueva solicitud pendiente |
| `subscription.approved` | Usuario empresa | Bienvenida + credenciales de acceso |
| `cargo.delivered` | Usuario empresa | Factura adjunta + detalles de entrega |

**Template de confirmación de envío:**
```
Hola [NOMBRE],
Tu envío ha sido registrado exitosamente.
Código: ZE-20260202-001
Destino: Tarapoto
Precio: S/ 17.00
Pago: Contra entrega en destino
Rastrear: zeusexpress.pe/track/ZE-20260202-001
```

### 8.2 WhatsApp *(Etapa final)*

**Proveedor:** Twilio WhatsApp Business API.

**Evento crítico:** cuando el envío llega a destino (`status = 'arrived'`), se notifica al destinatario para que pase a recogerlo.

**Template de llegada a destino:**
```
¡Hola [NOMBRE_DESTINATARIO]! 📦
Tu paquete ZE-20260202-001 llegó a [CIUDAD].
📍 Recojo: [DIRECCIÓN DEL PUNTO]
🕐 Horario: Lunes a Sábado 8am - 6pm
🪪 Presentar DNI al recoger.
Zeus Express ⚡
```

---

## 9. PANEL DE ADMINISTRACIÓN

### 9.1 Rutas Admin

| Ruta | Descripción |
|------|-------------|
| `/admin/login` | Login de administradores |
| `/admin` | Dashboard con métricas |
| `/admin/shipments` | Gestión de paquetería |
| `/admin/cargo` | Gestión de carga consolidada |
| `/admin/subscriptions` | Gestión de suscripciones empresariales |
| `/admin/pricing` | Edición del tarifario |

### 9.2 Dashboard Admin

Métricas en tiempo real: envíos por estado, órdenes de carga por estado, ingresos del mes (paquetería + carga), suscripciones activas y pendientes de aprobación, destinos más frecuentes.

### 9.3 Gestión de Envíos `/admin/shipments`

Tabla con: código, remitente, destino, peso, precio, estado envío, estado pago, fecha.

Filtros: estado, estado de pago, destino, rango de fechas, búsqueda libre (código, DNI, nombre).

Acciones por envío: Ver detalle, Actualizar estado, Registrar pago COD, Imprimir etiqueta (PDF con QR), Cancelar (solo si `registered`).

### 9.4 Gestión de Carga `/admin/cargo`

Tabla con: número de orden, tipo (comercial/agrícola), empresa, destino, peso, precio, estado, factura.

Filtros: estado, tipo, destino, rango de fechas.

Acciones: Ver detalle, Actualizar estado + asignar chofer/placa, Descargar factura.

### 9.5 Gestión de Suscripciones `/admin/subscriptions`

**Pestaña Pendientes:** tabla con empresa, RUC, tipo, contacto, fecha. Acciones: Aprobar (modal con campo descuento %), Rechazar.

**Pestaña Activas:** listado con empresa, tipo, total envíos, cupones, descuento. Acciones: Ver detalle, Editar descuento, Suspender, Ver historial de órdenes.

### 9.6 Edición de Tarifario `/admin/pricing`

Tabla editable con todos los destinos y tamaños. Edición inline o modal. Cambios en tiempo real reflejados en el formulario de registro.

### 9.7 Roles de Administración

| Rol | Permisos |
|-----|----------|
| `super_admin` | Todo |
| `admin` | Todo excepto editar roles |
| `operator` | Ver y actualizar estados de envíos; sin acceso a suscripciones ni tarifario |

---

## 10. REQUISITOS ADICIONALES

### 10.1 Compatibilidad

Prioridad en **móvil**. Debe funcionar correctamente en celular y computadora.

### 10.2 Integraciones de Pago

Paquetería: SafetyPay o PagoEfectivo (Etapa final). Alternativa aceptada: pago en destino vía cuenta corriente y monederos digitales (gestión fuera del sistema).

Carga consolidada: pago por transferencia bancaria directa. No requiere integración de pasarela.

### 10.3 Integración Google

Google Analytics para métricas de visitas. Google Sites si el cliente confirma necesidad de presencia en el ecosistema Google.

### 10.4 Almacenamiento de Archivos

Videos e imágenes en Cloudflare R2 o servidor propio. PDFs (facturas, guías de remisión) en el mismo storage con acceso controlado por URL firmada.

### 10.5 Notificación de Llegada del Paquete

El cambio de estado lo realiza manualmente el personal recepcionista desde el admin. Al marcar como `arrived`, se envía notificación WhatsApp al destinatario (Etapa final) con instrucciones de recojo.

### 10.6 Recargos

Recargos por zonas remotas y urgencias a definir con el negocio. Se implementarán como campos opcionales en el formulario de envío y en el cálculo de precio.

### 10.7 Imágenes Referenciales

Las landings deben gestionar imágenes (banners, galería, tamaños de paquete referenciales). Administrable desde un panel o mediante URLs en variables de configuración.

---

*Fin del documento. Versión 2.0 — 27/02/2026.*