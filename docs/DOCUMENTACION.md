# CAMWEB · Manual de uso

> Versión web con fotos: **http://localhost:3001/guia**

Sistema para gestionar la recolección de leche: los camiones recogen leche de los **productores** (clientes), la descargan en **plantas** (proveedores) y a cada productor se le paga por quincena.

## Índice

1. [Cómo funciona todo (resumen)](#1-cómo-funciona-todo-resumen)
2. [Ingreso al sistema](#2-ingreso-al-sistema)
3. [Gerente General](#3-gerente-general)
4. [Administrador](#4-administrador)
5. [Conductor del camión](#5-conductor-del-camión)
6. [Productor: consulta por DNI](#6-productor-consulta-por-dni)
7. [Cálculos y reglas](#7-cálculos-y-reglas)
8. [Instalación y arranque](#8-instalación-y-arranque)
9. [Seguridad](#9-seguridad)

---

## 1. Cómo funciona todo (resumen)

```
 Gerente General ──crea──▶ Empresa + Administrador
                               │
 Administrador ──registra──▶ Camiones (con usuario del conductor)
                               ├─▶ Clientes/productores (nombre, DNI, precio por litro)
                               ├─▶ Puntos de descarga (plantas, precio de venta)
                               └─▶ Adelantos y descuentos
                               │
 Conductor (cada día) ──anota──▶ Litros por productor  +  Litros descargados en planta
                               │
 Administrador ──obtiene──▶ Recibos por quincena · Reportes de ganancias y pérdidas
                               │
 Productor ──con su DNI──▶ /consulta: litros vendidos y cuánto le toca cobrar
```

| Quién | Dónde entra | Qué hace |
|---|---|---|
| Gerente General | `/login` | Administra las empresas que usan la plataforma |
| Administrador | `/login` | Gestiona todo lo de su empresa |
| Conductor | `/login` (celular) | Registra la leche del día |
| Productor | **`/consulta`** (sin contraseña, con DNI) | Ve su resumen y su pago |

---

## 2. Ingreso al sistema

Todos los usuarios del personal entran por la misma pantalla y el sistema los lleva a su panel según su rol. Abajo está el acceso para productores.

![Pantalla de ingreso](capturas/00-login.jpg)

Usuarios de prueba: `gerente / Gerente2026`, `admin / Admin2026`, `camion1 / Camion2026`, `camion2 / Camion2026`. Cámbialos desde **Cuenta**.

---

## 3. Gerente General

### Empresas
Crea empresas (cada una con su administrador), ve cuántos camiones, clientes y proveedores tienen, y puede:
- **Desactivar** una empresa: su administrador y sus camiones ya no pueden entrar (aparece "Cerrado temporal").
- **Restablecer acceso**: asigna un nuevo usuario y contraseña al administrador si la olvidó.

![Empresas](capturas/01-gerente-empresas.jpg)

### Marca y apariencia
Nombre de la plataforma, logo, títulos de los paneles y color.

![Marca](capturas/02-gerente-marca.jpg)

### Auditoría
Registro de ingresos, intentos fallidos, cambios y consultas de productores (el DNI se muestra oculto).

![Auditoría](capturas/03-gerente-auditoria.jpg)

---

## 4. Administrador

### Reporte (pantalla de inicio)
Gráficos y totales filtrables por tipo (producción, adelantos, descuentos, ganancias, pérdidas), camión, cliente y rango de fechas, agrupados por día, quincena, mes o año. El botón **Tabla** muestra los mismos datos en filas.

![Reporte](capturas/04-admin-reporte.jpg)

### Vehículos
Registra cada camión con placa, chofer, ayudantes, ruta y **el usuario y contraseña del conductor**. Se puede activar o desactivar, editar o eliminar (solo si no tiene clientes activos).

![Vehículos](capturas/05-admin-vehiculos.jpg)

### Clientes (productores)
Por camión: nombre, **DNI** y precio por litro. El DNI es lo que permite al productor usar la consulta. Arriba en la lista de camiones está el botón **Copiar enlace de consulta por DNI** para enviárselo por WhatsApp.
Retirar un cliente no borra su historial.

![Clientes](capturas/06-admin-clientes.jpg)

### Producción
Litros por día de cada cliente en la quincena actual (editable) y el historial del último año.

![Producción](capturas/07-admin-produccion.jpg)

### Adelantos y descuentos
Se registra el adelanto (fijo en N quincenas o variable) y luego los descuentos. Cuando se descuenta todo, queda **Pagado**. Colores: verde (debe ≤ S/ 50), naranja (≤ mitad), rojo (> mitad).

![Adelantos](capturas/08-admin-adelantos.jpg)

### Puntos de descarga
Plantas o queserías con su precio de compra por litro y el registro de lo descargado por cada camión.

![Puntos de descarga](capturas/08b-admin-descargas.jpg)

### Recibos
Un recibo por productor por quincena (actual y 12 anteriores): litros por día, total, adelanto, descuento, pendiente y **neto a pagar**. Botón **Imprimir / PDF** (10 recibos por hoja).

![Recibos](capturas/08c-admin-recibos.jpg)

### Ajustes
Título, logo y color de la empresa (se aplican al panel y a los camiones).

![Ajustes](capturas/08d-admin-ajustes.jpg)

---

## 5. Conductor del camión

Pensado para celular. Solo ve **su camión** y **el día de hoy**.

- **Registro de leche**: escribe los litros de cada productor y guarda. Puede tocar un cliente y usar el **micrófono** para dictar ("veinte y medio"). Los que faltan aparecen primero, en el orden de la ruta del día anterior.
- **Descarga**: anota los litros entregados en cada planta.

| Registro de leche | Descarga |
|---|---|
| ![Conductor](capturas/12-conductor-leche.jpg) | ![Descarga](capturas/13-conductor-descarga.jpg) |

---

## 6. Productor: consulta por DNI

**Enlace: `http://<servidor>/consulta`** (en local: http://localhost:3001/consulta). También aparece en la pantalla de ingreso como "¿Eres productor?".

1. El productor escribe su DNI.

   ![Consulta por DNI](capturas/09-consulta-dni.jpg)

2. Ve su camión, el precio por litro y **cuánto le toca recibir** en la quincena, con la cuenta completa:
   **litros × precio por litro − descuento de adelantos = monto a recibir**.
   Puede cambiar entre la quincena en curso y las 5 anteriores.

   ![Resumen](capturas/10-consulta-resumen.jpg)

3. Abajo ve los litros entregados cada día y sus adelantos pendientes. Puede imprimirlo.

   ![Detalle](capturas/11-consulta-detalle.jpg)

Es solo de lectura. Si el productor vende a camiones de más de una empresa con el mismo DNI, ve una pestaña por cada uno.

---

## 7. Cálculos y reglas

| Concepto | Fórmula |
|---|---|
| Quincenas | 1.ª: días 1–15 · 2.ª: día 16 a fin de mes (hora de Lima) |
| Total del productor | litros de la quincena × precio por litro del cliente |
| Neto a pagar / a recibir | total − descuentos registrados en esa quincena |
| Adelanto pendiente | monto − suma de sus descuentos (nunca negativo) |
| Compras | litros recogidos × precio del cliente |
| Ventas | litros descargados × precio del proveedor |
| Ganancia | ventas − compras |
| Pérdida (merma) | litros recogidos − litros descargados |

Reglas: solo se edita la quincena actual; un descuento no puede superar lo pendiente; un adelanto con descuentos no se elimina; el DNI no puede repetirse dentro del mismo camión.

---

## 8. Instalación y arranque

Requisitos: Node.js 20+, Docker Desktop.

```bash
docker compose up -d                                    # PostgreSQL (puerto 5433)
cd backend  && npm install && npx prisma migrate deploy && npx prisma db seed && npm run start:dev
cd frontend && npm install && npm run dev               # http://localhost:3001
```

En Windows basta con **`iniciar.bat`**.

| Servicio | URL |
|---|---|
| Web | http://localhost:3001 |
| Consulta productores | http://localhost:3001/consulta |
| API | http://localhost:4000/api |

Arquitectura: Next.js (frontend) reenvía `/api/*` a NestJS (backend), que usa Prisma sobre PostgreSQL.

---

## 9. Seguridad

- Contraseñas cifradas con bcrypt; nadie puede verlas, solo restablecerlas.
- Sesión en cookie `httpOnly` + `SameSite=Strict`; protección CSRF; cabeceras de seguridad.
- Bloqueo de 15 min tras 5 intentos fallidos y límite de peticiones.
- Cada empresa solo ve sus datos; cada conductor solo su camión y el día actual.
- **Consulta por DNI**: solo lectura, sin sesión, máximo 6 consultas por minuto por equipo, DNI oculto en pantalla y en la auditoría.
- Para producción: cambiar `JWT_SECRET` y la clave de PostgreSQL, usar HTTPS y `COOKIE_SECURE=true`.
