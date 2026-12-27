// Lo que se practica dentro de un tema, con la forma que tiene una parada del recorrido.
import type { Parada } from "../practica/avance";
import { barajas } from "../practica/barajas";
import { cuentas } from "../practica/cuentas";
import { laboratorios } from "../practica/laboratorios/todos";
import { ruta } from "./rutas";

const practicas: Parada[] = [
  ...laboratorios.map(({ id, titulo, resumen, minutos, pasos }) => ({ id, tipo: "Terminal" as const, titulo, resumen, destino: ruta(`practicar/${id}/`), minutos, clave: `laboratorio:${id}`, total: pasos.length })),
  ...cuentas.map(({ id, titulo, resumen }) => ({ id, tipo: "Cuentas" as const, titulo, resumen, destino: ruta(`practicar/cuentas/${id}/`), minutos: 8, clave: `cuenta:${id}`, total: 1 })),
  ...barajas.map(({ id, titulo, resumen, fichas }) => ({ id, tipo: "Fichas" as const, titulo, resumen, destino: ruta(`practicar/fichas/${id}/`), minutos: Math.ceil(fichas.length * 0.4), clave: `baraja:${id}`, total: fichas.length })),
];

export function practica(id: string) {
  const encontrada = practicas.find((p) => p.id === id);
  if (!encontrada) throw new Error(`No hay ninguna práctica que se llame «${id}»`);
  return encontrada;
}
