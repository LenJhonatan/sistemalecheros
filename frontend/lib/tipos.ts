export type Rol = 'SUPER_ADMIN' | 'ADMIN' | 'CONDUCTOR';

export interface Marca {
  nombreMarca: string;
  logo: string | null;
  colorPrimario: string;
  tituloFlota: string;
  tituloAdmin: string;
  tituloGerente: string;
}

export interface Perfil {
  id: string;
  username: string;
  nombre: string;
  rol: Rol;
  ultimoAcceso: string | null;
  empresa: { id: string; nombre: string; titulo: string; logo: string | null; colorPrimario: string } | null;
  vehiculo: { id: string; placa: string; chofer: string; ruta: string } | null;
  marca: Marca;
}

export interface Periodo {
  clave: string;
  anio: number;
  mes: number;
  quincena: 1 | 2;
  fechaInicio: string;
  fechaFin: string;
  etiqueta: string;
  dias: string[];
}

export interface Vehiculo {
  id: string;
  numero: number;
  placa: string;
  chofer: string;
  ayudantes: string[];
  ayudante1: string | null;
  ayudante2: string | null;
  ruta: string;
  activo: boolean;
  usuario: string | null;
  ultimoAcceso: string | null;
  totalClientes: number;
}

export interface EstadoFinanzas {
  mostrar: boolean;
  nivel: 'verde' | 'naranja' | 'rojo' | 'pagado' | 'ninguno';
  pendiente: number;
  texto: string;
}

export interface Cliente {
  id: string;
  nombre: string;
  dni: string | null;
  precio: number;
  fechaRegistro: string;
  litrosQuincena: number;
  finanzas: EstadoFinanzas;
}

export interface PeriodoLitros {
  periodo: Periodo;
  litros: Record<string, number>;
  total: number;
}

export interface Proveedor {
  id: string;
  nombre: string;
  precio: number;
  totalLitros: number;
}

export interface Adelanto {
  id: string;
  monto: number;
  tipo: 'FIJO' | 'VARIABLE';
  quincenas: number | null;
  fecha: string;
  pagado: boolean;
  fechaPago: string | null;
  descontado: number;
  pendiente: number;
  casillas: number;
  descuentos: { id: string; monto: number; fecha: string }[];
  eliminable: boolean;
}
