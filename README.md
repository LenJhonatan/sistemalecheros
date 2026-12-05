# CAMWEB Web

Migración del sistema CAMWEB (antes solo en el navegador, con `localStorage`) a una aplicación web cliente-servidor.

| Capa | Tecnología |
|---|---|
| Backend | NestJS 11 + Prisma 6 + PostgreSQL 16 (`backend/`) |
| Frontend | Next.js 15 (App Router) + Tailwind CSS 4 + lucide-react + Recharts (`frontend/`) |
| Base de datos | PostgreSQL en Docker (`docker-compose.yml`, puerto 5433) |

📘 **Manual completo con capturas de cada rol:** [docs/DOCUMENTACION.md](docs/DOCUMENTACION.md)

🔗 **Consulta para productores (con DNI):** http://localhost:3001/consulta

## Arranque rápido (Windows)

```bat
iniciar.bat
```

O manualmente:

```bash
docker compose up -d                       # PostgreSQL
cd backend  && npm install && npx prisma migrate deploy && npx prisma db seed && npm run start:dev
cd frontend && npm install && npm run dev   # http://localhost:3001
```

## Usuarios de prueba (creados por el seed)

| Rol | Usuario | Contraseña |
|---|---|---|
| Gerente General (SUPER_ADMIN) | `gerente` | `Gerente2026` |
| Administrador (ADMIN) | `admin` | `Admin2026` |
| Camión 1 (CONDUCTOR) | `camion1` | `Camion2026` |
| Camión 2 (CONDUCTOR) | `camion2` | `Camion2026` |

**Cámbialas** desde “Cuenta” después del primer ingreso. Todos entran por la misma pantalla `/login` y se les redirige a su panel.

## Roles

| Rol | Puede |
|---|---|
| **Gerente General** | Crear empresas con su administrador, activar/desactivar empresas (cierre temporal), restablecer el acceso del administrador, marca global (nombre, logo, color, títulos de paneles) y ver la auditoría. |
| **Administrador** | Todo lo de su empresa: vehículos y usuarios de camión, clientes, producción, adelantos y descuentos, puntos de descarga, recibos, reportes y ajustes (título, logo, color). |
| **Conductor** | Solo su camión y solo el día de hoy: registrar litros por cliente (con dictado por voz) y descargas por proveedor. |

## Lógica de negocio portada

- **Quincenas**: 1–15 y 16–fin de mes; solo la quincena vigente es editable, las anteriores son historial.
- **Producción**: litros por cliente y día; el total de la quincena y el importe (litros × precio del cliente).
- **Adelantos** *fijos* (N quincenas) o *variables* (rejilla que crece de 6 en 6); un descuento no supera el pendiente; al cubrir el monto queda **Pagado**; edición completa con las mismas validaciones; solo se elimina sin descuentos. Indicador por cliente: verde ≤ S/ 50, naranja ≤ mitad, rojo > mitad, “Pagado” 3 días.
- **Recibos** por camión y quincena (actual + 12 anteriores), con TL, precio, total, adelanto, descuento, pendiente y neto; imprimibles / PDF.
- **Puntos de descarga**: proveedores con precio; descargas por camión y día.
- **Reportes**: producción, adelantos, descuentos, ganancias (ventas a proveedores − compras a clientes) y pérdida (recogido − descargado), por día / quincena / mes / año.
- **Ruta del conductor**: los clientes pendientes aparecen en el orden en que se visitaron la última vez; los registrados bajan al final.
- Retirar un cliente o eliminar un camión **no borra su historial** (se archiva para recibos y reportes).

## Seguridad

- Contraseñas con **bcrypt** (nunca se muestran ni se guardan en claro).
- Sesión en **JWT dentro de cookie `httpOnly` + `SameSite=Strict`** (no accesible desde JavaScript); el navegador solo habla con Next.js, que reenvía `/api` al backend.
- Protección **CSRF** (cabecera obligatoria en toda escritura), **Helmet**, CORS restringido, cabeceras de seguridad en Next.js.
- **Rate limiting** y bloqueo de 15 min tras 5 intentos fallidos.
- Al cambiar la contraseña se **invalidan las demás sesiones** (versión de token).
- Aislamiento por empresa: toda consulta filtra por la empresa del usuario autenticado.
- Validación estricta de datos (`class-validator`, se rechazan campos no permitidos).
- Empresa desactivada ⇒ su administrador y camiones quedan bloqueados; camión inactivo ⇒ su conductor no puede ingresar.
- **Auditoría** de ingresos, intentos fallidos y cambios.

Para producción: cambia `JWT_SECRET`, la contraseña de PostgreSQL, usa HTTPS y `COOKIE_SECURE=true`.
