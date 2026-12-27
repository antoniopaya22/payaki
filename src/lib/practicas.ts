// Todo lo que se puede practicar, junto y con su dirección, para enlazarlo desde cualquier página.
import { barajas } from "../practica/barajas";
import { cuentas } from "../practica/cuentas";
import { laboratorios, temas } from "../practica/laboratorios/todos";
import { ruta } from "./rutas";

export interface Practica {
  id: string;
  tipo: "Laboratorio" | "Fichas" | "Cuentas";
  tema: string;
  titulo: string;
  resumen: string;
  destino: string;
  /** Lo que ocupa: minutos, fichas o apartados */
  medida: string;
  /** Con qué nombre se guarda el avance y cuánto es el total */
  avance: { clave: string; total: number };
}

export const practicas: Practica[] = [
  ...laboratorios.map(({ id, titulo, resumen, minutos, pasos }) => ({
    id,
    tipo: "Laboratorio" as const,
    tema: temas.find((t) => t.laboratorios.some((l) => l.id === id))!.id,
    titulo,
    resumen,
    destino: ruta(`practicar/${id}/`),
    medida: `${minutos} minutos`,
    avance: { clave: `laboratorio:${id}`, total: pasos.length },
  })),
  ...cuentas.map(({ id, tema, titulo, resumen }) => ({
    id,
    tipo: "Cuentas" as const,
    tema,
    titulo,
    resumen,
    destino: ruta(`practicar/cuentas/${id}/`),
    medida: "Sin límite",
    avance: { clave: `cuenta:${id}`, total: 0 },
  })),
  ...barajas.map(({ id, tema, titulo, resumen, fichas }) => ({
    id,
    tipo: "Fichas" as const,
    tema,
    titulo,
    resumen,
    destino: ruta(`practicar/fichas/${id}/`),
    medida: `${fichas.length} fichas`,
    avance: { clave: `baraja:${id}`, total: fichas.length },
  })),
];

export const practicasDe = (tema: string) => practicas.filter((p) => p.tema === tema);
export function practica(id: string) {
  const encontrada = practicas.find((p) => p.id === id);
  if (!encontrada) throw new Error(`No hay ninguna práctica que se llame «${id}»`);
  return encontrada;
}
