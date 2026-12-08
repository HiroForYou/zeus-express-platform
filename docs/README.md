# Documentación — Plataforma Zeus Express

Carpeta con la especificación funcional y el plan de trabajo por etapas.

---

## Documentos principales

| Documento | Descripción |
|-----------|-------------|
| [**documento-funcional.md**](documento-funcional.md) | Especificación técnica funcional completa (versión 1.0). Incluye resumen ejecutivo, stack, arquitectura, módulos, base de datos, APIs, pagos, notificaciones, admin y requisitos adicionales. |
| [**documento-fuente.md**](documento-fuente.md) | Documento fuente del cliente (requisitos originales). |
| [**imagenes-real-esrgan.md**](imagenes-real-esrgan.md) | Cómo se generaron las imágenes de la landing desde el mockup del cliente con el modelo Real-ESRGAN, y cómo regenerarlas. |

---

## Plan por etapas

El documento funcional se ha dividido en **4 etapas** para desarrollo incremental:

| Etapa | Documento | Alcance resumido |
|-------|-----------|------------------|
| **1. Inicial** | [etapa-inicial-tareas.md](etapa-inicial-tareas.md) | MVP: landing paquetería, registro de envío, tracking, tarifas, admin (cambio de estados). Sin notificaciones ni WhatsApp. Solo pago contra entrega. |
| **2. Notificaciones y pagos** | [etapa-2-tareas.md](etapa-2-tareas.md) | Email y WhatsApp (confirmación registro, llegada a destino, confirmación pago, recordatorio pago). Integración SafetyPay/PagoEfectivo y webhook. |
| **3. Carga Comercial (Zeus Senior)** | [etapa-3-tareas.md](etapa-3-tareas.md) | Landing carga comercial, suscripción empresarial, dashboard empresas, órdenes ZEC-*, tracking carga, facturación PDF, cupones S/100 y S/50, admin suscripciones y cargo. |
| **4. Carga Agrícola y mejoras** | [etapa-4-tareas.md](etapa-4-tareas.md) | Agro Zeus: landing, suscripción agrícola, órdenes ZEA-* (tipos de unidad, temperatura, precios específicos). Mejoras: imágenes referenciales, recargos, Google Sites, métricas admin. |

Cada etapa depende de la anterior. Las tareas están priorizadas (Alta / Media / Baja) y agrupadas en bloques.

---

## Orden sugerido de lectura

1. **documento-funcional.md** — Visión general y detalle técnico.
2. **etapa-inicial-tareas.md** — Primera entrega (MVP).
3. **etapa-2-tareas.md** → **etapa-3-tareas.md** → **etapa-4-tareas.md** — Siguientes fases.

---

*Zeus Express — Operador Logístico de Transporte Interprovincial.*
