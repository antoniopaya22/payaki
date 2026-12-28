// Qué es un laboratorio: una lista de pasos que se corrigen mirando los archivos o la respuesta
// del terminal, no lo que se ha tecleado.
import type { Consola } from "./consola.ts";

/** Lo que ve la comprobación de un paso: una copia de los archivos y la última orden. */
export interface Mesa {
  orden: string;
  salida: string;
  nombres: string[];
  texto(nombre: string): string | undefined;
  openssl(...argumentos: string[]): Promise<{ bien: boolean; texto: string }>;
}

/** `true` si está hecho, un texto si se ha intentado y algo no cuadra, `undefined` si aún no se ha hecho. */
export type Veredicto = true | string | undefined;

export interface PasoDeTerminal {
  titulo: string;
  /** Qué hay que conseguir y por qué. Lo que va entre acentos graves se escribe como código. */
  texto: string;
  /** Una orden que lo resuelve. Es la pista, y la usan las pruebas. */
  orden: string;
  /** Las partes de la orden que hay que entender */
  partes?: [parte: string, significado: string][];
  comprueba(mesa: Mesa): Promise<Veredicto>;
}
export interface Pregunta {
  titulo: string;
  texto: string;
  /** Cada opción explica por qué lo es o por qué no. Solo una es la buena. */
  opciones: { texto: string; porque: string; bien?: true }[];
}
export type Paso = PasoDeTerminal | Pregunta;
export const esPregunta = (paso: Paso): paso is Pregunta => "opciones" in paso;

export interface Laboratorio {
  id: string;
  titulo: string;
  /** Final del título, que va en color */
  remate: string;
  resumen: string;
  minutos: number;
  intro: string;
  /** Laboratorio del que hereda los archivos que `deja` */
  viene?: string;
  /** Archivos que ya están en la carpeta al empezar */
  archivos?: Record<string, string>;
  /** Lo que se ejecuta en la carpeta, sin que se vea, antes de empezar */
  antes?: string;
  /** La terminal dibuja quién firma a quién con los archivos de la carpeta. No se activa donde eso daría la respuesta. */
  plano?: true;
  /** Archivos que aprovecha el laboratorio siguiente */
  deja?: string[];
  pasos: Paso[];
}

/** Deja la carpeta como al empezar el laboratorio, resolviendo antes los anteriores si hace falta. */
export async function prepara(consola: Consola, laboratorios: Laboratorio[], { viene, archivos = {}, antes }: Laboratorio) {
  const anterior = laboratorios.find(({ id }) => id === viene);
  if (anterior) {
    await prepara(consola, laboratorios, anterior);
    for (const paso of anterior.pasos) if (!esPregunta(paso)) await consola.ejecuta(paso.orden);
    for (const nombre of Object.keys(await consola.archivos())) {
      if (!anterior.deja?.includes(nombre)) await consola.borra(nombre);
    }
  }
  for (const [nombre, contenido] of Object.entries(archivos)) await consola.escribe(nombre, contenido);
  if (antes) await consola.ejecuta(antes);
}
