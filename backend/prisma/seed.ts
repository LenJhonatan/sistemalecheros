/* Datos iniciales de CAMWEB (solo se crean si la base está vacía).
   Credenciales de desarrollo — cámbialas desde "Usuario y contraseña" después del primer ingreso. */
import { PrismaClient, Rol, TipoAdelanto } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const hash = (clave: string) => bcrypt.hash(clave, 12);

function fechaISO(diasAtras: number) {
  const f = new Date();
  f.setDate(f.getDate() - diasAtras);
  return new Date(`${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}T00:00:00.000Z`);
}

async function main() {
  await prisma.configuracionGlobal.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });

  if (await prisma.usuario.findFirst({ where: { rol: Rol.SUPER_ADMIN } })) {
    console.log('La base ya tiene datos; no se crea nada.');
    return;
  }

  await prisma.usuario.create({
    data: { username: 'gerente', passwordHash: await hash('Gerente2026'), nombre: 'Gerente General', rol: Rol.SUPER_ADMIN },
  });

  const empresa = await prisma.empresa.create({
    data: {
      nombre: 'Lácteos del Norte',
      titulo: 'LÁCTEOS DEL NORTE',
      usuarios: { create: { username: 'admin', passwordHash: await hash('Admin2026'), nombre: 'Administrador', rol: Rol.ADMIN } },
    },
  });

  const camiones = [
    { placa: 'ABC-123', chofer: 'Juan Pérez', ayudante1: 'Luis Rojas', ruta: 'Cajamarca - Baños del Inca', usuario: 'camion1' },
    { placa: 'XYZ-789', chofer: 'Carlos Díaz', ayudante1: null, ruta: 'Cajamarca - Jesús', usuario: 'camion2' },
  ];
  const nombres = [
    ['María Chávez', 'Pedro Quispe', 'Rosa Vargas', 'José Huamán', 'Ana Torres', 'Miguel Sánchez'],
    ['Elena Ramos', 'Jorge Castillo', 'Lucía Mendoza', 'Raúl Cabrera'],
  ];

  for (const [i, c] of camiones.entries()) {
    const vehiculo = await prisma.vehiculo.create({
      data: {
        empresaId: empresa.id,
        placa: c.placa,
        chofer: c.chofer,
        ayudante1: c.ayudante1,
        ruta: c.ruta,
        createdAt: new Date(Date.now() - (10 - i) * 60_000),
        conductor: { create: { username: c.usuario, passwordHash: await hash('Camion2026'), nombre: c.chofer, rol: Rol.CONDUCTOR, empresaId: empresa.id } },
      },
    });
    for (const [j, nombre] of nombres[i].entries()) {
      const cliente = await prisma.cliente.create({
        data: { empresaId: empresa.id, vehiculoId: vehiculo.id, nombre, dni: String(40000000 + i * 100 + j + 1), precio: 1.3 + (j % 3) * 0.05, ordenRuta: j + 1, fechaRegistro: new Date(Date.now() - 90 * 86400_000) },
      });
      const producciones = Array.from({ length: 60 }, (_, d) => ({
        clienteId: cliente.id,
        fecha: fechaISO(d + 1),
        litros: Math.round((18 + ((j * 7 + d * 3) % 17) + (d % 2) * 0.5) * 100) / 100,
        registradoPor: c.usuario,
      }));
      await prisma.produccion.createMany({ data: producciones });
      if (j === 0) {
        await prisma.adelanto.create({
          data: {
            clienteId: cliente.id,
            monto: 300,
            tipo: TipoAdelanto.FIJO,
            quincenas: 3,
            fecha: new Date(Date.now() - 40 * 86400_000),
            descuentos: { create: [{ monto: 100, fecha: new Date(Date.now() - 25 * 86400_000) }, { monto: 100, fecha: new Date(Date.now() - 10 * 86400_000) }] },
          },
        });
      }
      if (j === 2) {
        await prisma.adelanto.create({ data: { clienteId: cliente.id, monto: 150, tipo: TipoAdelanto.VARIABLE, fecha: new Date(Date.now() - 5 * 86400_000) } });
      }
    }
  }

  const proveedores = await Promise.all([
    prisma.proveedor.create({ data: { empresaId: empresa.id, nombre: 'Planta Gloria', precio: 1.65 } }),
    prisma.proveedor.create({ data: { empresaId: empresa.id, nombre: 'Quesería San Juan', precio: 1.55 } }),
  ]);
  const vehiculos = await prisma.vehiculo.findMany({ where: { empresaId: empresa.id }, include: { clientes: true } });
  for (const v of vehiculos) {
    for (let d = 1; d <= 60; d++) {
      const recogido = (await prisma.produccion.aggregate({ where: { fecha: fechaISO(d), cliente: { vehiculoId: v.id } }, _sum: { litros: true } }))._sum.litros;
      const total = Number(recogido ?? 0) * 0.985; // pequeña merma
      await prisma.descarga.create({
        data: { proveedorId: proveedores[d % 2].id, vehiculoId: v.id, fecha: fechaISO(d), litros: Math.round(total * 100) / 100, registradoPor: 'seed' },
      });
    }
  }
  console.log('Datos iniciales creados.');
}

main()
  .catch(error => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
