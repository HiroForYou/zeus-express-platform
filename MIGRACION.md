# Migración completa a Cloudflare Workers

Actúa como un arquitecto de software senior especializado en TypeScript, Cloudflare Workers, Hono, D1 y React.

## Objetivo

Migrar este proyecto full-stack a una arquitectura 100% Cloudflare, eliminando la dependencia de servidores Node.js tradicionales.

La arquitectura final debe ser:

- **Frontend:** React + Vite.
- **Backend:** Cloudflare Workers + Hono + TypeScript.
- **Base de datos:** Cloudflare D1 (SQLite).
- **Despliegue:** Cloudflare Workers con Static Assets.
- **Repositorio:** Mantener la estructura y convenciones actuales siempre que sea posible.

El objetivo es desplegar el MVP sin tarjeta de crédito, utilizando exclusivamente los servicios gratuitos de Cloudflare.

## Contexto del proyecto actual

El proyecto actualmente utiliza:

- Frontend React + Vite.
- Backend NestJS + Express.
- TypeORM como ORM.
- SQLite mediante sql.js.
- Base de datos inicial ubicada en `data/zeus.sqlite`.
- Autenticación JWT y cookies.
- API REST consumida por el frontend.
- React Router para navegación.

Antes de realizar cambios, inspecciona todo el repositorio y determina la arquitectura real, módulos, entidades, controladores, servicios, guards, interceptors, DTOs, middleware y dependencias.

No asumas que el análisis anterior describe todos los componentes existentes.

## 1. Auditoría inicial

Identifica:

- Todos los endpoints existentes y sus métodos HTTP.
- Contratos de request y response.
- Modelos y relaciones de base de datos.
- Consultas SQL y funcionalidades específicas de TypeORM.
- Estrategia de autenticación y autorización.
- Gestión de sesiones, JWT y cookies.
- Variables de entorno.
- Archivos estáticos y cargas de archivos.
- Tareas programadas o procesos en segundo plano.
- Dependencias incompatibles con Cloudflare Workers.

Genera un documento `MIGRATION_PLAN.md` con el inventario y el plan de migración.

## 2. Migración del backend

Reemplaza NestJS + Express por Hono ejecutándose en Cloudflare Workers.

Requisitos:

- Mantener TypeScript.
- Reproducir todos los endpoints actuales.
- Mantener los contratos HTTP existentes.
- Conservar validaciones y reglas de negocio.
- Mantener los códigos HTTP y formatos de respuesta.
- Implementar middleware de autenticación JWT.
- Conservar autorización y control de roles.
- Implementar CORS correctamente.
- Mantener manejo centralizado de errores.
- Evitar dependencias de Node.js que no sean compatibles con Workers.
- No utilizar `app.listen()` ni APIs de servidor tradicionales.
- Utilizar las APIs estándar de Web Crypto cuando sea necesario.

No simplifiques ni elimines funcionalidades existentes para facilitar la migración.

## 3. Migración de SQLite a D1

Utiliza Cloudflare D1 como motor de base de datos.

Consideraciones:

- D1 utiliza SQLite.
- No utilizar archivos SQLite locales en producción.
- No utilizar sql.js ni better-sqlite3 en Workers.
- Implementar acceso a datos mediante el binding D1.
- Utilizar consultas parametrizadas.
- Mantener las entidades, relaciones, restricciones e índices.
- Crear migraciones SQL versionadas.
- Evitar perder datos o modificar innecesariamente el modelo actual.

Si TypeORM no es compatible con el runtime de Workers, reemplaza su capa de persistencia por consultas SQL o un ORM compatible con D1, manteniendo separada la lógica de negocio de la infraestructura.

### Seed inicial

El archivo `data/zeus.sqlite` contiene los datos iniciales del MVP.

Inspecciona su esquema y contenido y crea un mecanismo de seed reproducible:

1. Crear las tablas mediante migraciones.
2. Importar los registros iniciales.
3. Mantener relaciones y claves foráneas.
4. Evitar duplicar registros si el seed se ejecuta más de una vez.
5. Documentar cómo reinicializar la base de datos.

Los cambios realizados durante las demostraciones pueden persistir en D1. No es necesario implementar persistencia temporal en memoria.

## 4. Migración del frontend

Mantén React + Vite.

Requisitos:

- Conservar las pantallas y componentes actuales.
- Mantener React Router.
- Conservar las rutas existentes.
- Mantener el cliente HTTP actual siempre que sea posible.
- Configurar la URL de la API mediante variables de entorno.
- Configurar correctamente cookies y credenciales cuando corresponda.
- Eliminar dependencias de localhost en producción.
- Mantener compatibilidad con el backend migrado.

El frontend debe servirse desde el mismo Worker mediante Cloudflare Static Assets, evitando mantener dos despliegues separados si no es necesario.

## 5. Configuración de Cloudflare

Crear la configuración necesaria:

- `wrangler.jsonc` o configuración vigente recomendada por Cloudflare.
- Binding de D1.
- Configuración de Static Assets.
- Variables de entorno.
- Secrets.
- Scripts de desarrollo y despliegue.
- Migraciones de base de datos.

Configurar los entornos:

- Development: ejecución local con Wrangler.
- Production: Cloudflare Workers.

No incluir secretos ni credenciales en el repositorio.

## 6. Seguridad

Revisar especialmente:

- JWT_SECRET.
- Credenciales iniciales de administrador.
- Cookies HttpOnly, Secure y SameSite.
- CORS.
- Validación de entradas.
- Protección de endpoints administrativos.
- Exposición accidental de variables de entorno.

El proyecto contiene credenciales de ejemplo como `admin123`. No deben publicarse ni utilizarse como credenciales de producción.

No inventes secretos. Documenta cuáles deben configurarse mediante Wrangler Secrets.

## 7. Pruebas y validación

La migración debe incluir:

- Pruebas de todos los endpoints.
- Pruebas de autenticación y autorización.
- Pruebas de operaciones CRUD.
- Pruebas de relaciones entre entidades.
- Pruebas de validación y errores.
- Pruebas de CORS y cookies.
- Pruebas de integración entre frontend y backend.
- Verificación de rutas del frontend al recargar.
- Verificación de migraciones y seed.

Compara el comportamiento de la API original con la nueva implementación.

No consideres completada la migración si existen endpoints originales sin implementar.

## 8. Entregables

Al finalizar, entregar:

1. Backend migrado a Hono.
2. Frontend preparado para Cloudflare.
3. Migraciones D1.
4. Seed inicial.
5. Configuración Wrangler.
6. Tests.
7. `MIGRATION_PLAN.md`.
8. `DEPLOYMENT.md` con instrucciones completas para desplegar gratuitamente en Cloudflare.
9. `.env.example` actualizado.
10. Resumen de archivos eliminados, modificados y creados.

## 9. Restricciones importantes

- No cambiar el diseño visual del frontend.
- No eliminar funcionalidades.
- No cambiar contratos de API innecesariamente.
- No introducir PostgreSQL ni servicios externos.
- No utilizar Cloudflare Containers.
- No utilizar servicios de pago.
- No asumir compatibilidad de librerías sin verificarla.
- No guardar secretos en archivos versionados.
- No dejar implementaciones simuladas o endpoints con respuestas hardcodeadas.
- No eliminar el backend original hasta verificar que la migración funciona.

## 10. Estrategia de ejecución

Trabaja por fases:

1. Auditoría del proyecto.
2. Diseño de arquitectura destino.
3. Migración de base de datos y seed.
4. Migración de backend.
5. Migración del frontend.
6. Configuración Cloudflare.
7. Pruebas de regresión.
8. Documentación y despliegue.

Al finalizar cada fase, verifica los resultados antes de continuar.

Prioriza una migración funcional y mantenible sobre una reescritura innecesariamente compleja.

**Comienza inspeccionando el repositorio y elaborando el MIGRATION_PLAN.md. Después ejecuta la migración completa.**