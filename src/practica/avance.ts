// Cómo va quien estudia, a partir de lo guardado en su navegador.
import { guarda, lee } from "./guardado.ts";

export type Estado = "hecho" | "medias" | undefined;

/** Lo que necesita saber la portada de cada parada del recorrido. */
export interface Parada {
  id: string;
  tipo: "Lee" | "Terminal" | "Fichas" | "Cuentas" | "Reto";
  titulo: string;
  resumen: string;
  destino: string;
  minutos: number;
  /** Con qué nombre se guarda y cuánto hay que hacer para terminarla */
  clave: string;
  total: number;
}

/** Un laboratorio guarda sus pasos hechos; lo demás se da por hecho en cuanto se guarda algo. */
export function estadoDe(clave: string, total: number, mira: typeof lee = lee): Estado {
  const valor = mira<unknown>(clave);
  if (Array.isArray(valor) && valor.length) return valor.length >= total ? "hecho" : "medias";
  if (valor !== undefined && !Array.isArray(valor)) return "hecho";
  // En un reto no hay pasos: está a medias si ya se han tocado sus archivos.
  return clave.startsWith("laboratorio:reto-") && mira(clave.replace("laboratorio:", "archivos:")) ? "medias" : undefined;
}

/** Por dónde seguir: lo último si quedó a medias; si no, lo primero sin hacer a partir de ahí. */
export function siguiente(paradas: Parada[], mira: typeof lee = lee) {
  const pendiente = (p: Parada) => estadoDe(p.clave, p.total, mira) !== "hecho";
  const ultima = paradas.findIndex(({ id }) => id === mira<string>("ultimo"));
  if (ultima < 0) return paradas.find(pendiente);
  return [...paradas.slice(ultima), ...paradas.slice(0, ultima)].find(pendiente);
}

// ---------- Fichas falladas ----------

/** Nombre corto de una ficha, para no guardar su texto entero. Cambia si se cambia el texto. */
export function marca(texto: string) {
  let n = 0x811c9dc5;
  for (const letra of texto) n = Math.imul(n ^ letra.codePointAt(0)!, 0x01000193);
  return (n >>> 0).toString(36);
}

/** De cada mazo, las fichas falladas: cuántas veces seguidas se han acertado desde entonces y qué día toca volver a verlas. */
export type Fallos = Record<string, Record<string, [aciertos: number, dia: number]>>;

/** Días hasta el siguiente repaso, según las veces que se ha acertado. Después del último, la ficha se retira. */
const ESPERA = [1, 3, 7, 21];

/** El día de hoy, contado desde 1970 en la hora de quien lo usa */
export const hoy = (ahora = new Date()) => Math.floor((ahora.getTime() - ahora.getTimezoneOffset() * 60_000) / 86_400_000);

export function fallos(mira: typeof lee = lee): Fallos {
  // Antes se guardaba solo la lista de fichas, sin fecha: tocan ya.
  const guardado = mira<Record<string, string[] | Fallos[string]>>("fallos") ?? {};
  return Object.fromEntries(Object.entries(guardado).map(([baraja, suyas]) => [baraja, Array.isArray(suyas) ? Object.fromEntries(suyas.map((ficha) => [ficha, [0, 0] as [number, number]])) : suyas]));
}

/** Cómo queda una ficha al contestarla: con sus aciertos y su día, retirada (`null`) o igual que estaba (`undefined`). */
export function trasContestar(antes: [aciertos: number, dia: number] | undefined, bien: boolean, dia: number): [number, number] | null | undefined {
  if (!bien) return [0, dia + ESPERA[0]];
  // Acertarla antes de tiempo no cuenta: lo que se comprueba es que se recuerda pasados unos días.
  if (!antes || antes[1] > dia) return undefined;
  const aciertos = antes[0] + 1;
  return aciertos < ESPERA.length ? [aciertos, dia + ESPERA[aciertos]] : null;
}

/** Apunta cómo se ha contestado una ficha. */
export function apunta(baraja: string, ficha: string, bien: boolean) {
  const todos = fallos();
  const queda = trasContestar(todos[baraja]?.[ficha], bien, hoy());
  if (queda === undefined) return;
  const suyas = (todos[baraja] ??= {});
  if (queda) suyas[ficha] = queda;
  else delete suyas[ficha];
  if (!Object.keys(suyas).length) delete todos[baraja];
  guarda("fallos", todos);
}

/** Cuántas fichas toca repasar hoy, en total y por mazo, y cuándo toca la siguiente si hoy no hay ninguna. */
export function pendientes(todos = fallos(), dia = hoy()) {
  const porMazo = Object.entries(todos)
    .map(([id, suyas]) => ({ id, cuantas: Object.values(suyas).filter(([, cuando]) => cuando <= dia).length }))
    .filter(({ cuantas }) => cuantas);
  const dias = Object.values(todos).flatMap((suyas) => Object.values(suyas).map(([, cuando]) => cuando));
  return { porMazo, hoy: porMazo.reduce((suma, { cuantas }) => suma + cuantas, 0), guardadas: dias.length, proxima: dias.length ? Math.max(0, Math.min(...dias) - dia) : undefined };
}

/** «mañana», «dentro de 3 días»… */
export const cuando = (dias: number) => (dias <= 0 ? "hoy" : dias === 1 ? "mañana" : `dentro de ${dias} días`);
