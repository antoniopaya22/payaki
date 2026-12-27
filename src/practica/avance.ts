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

export type Fallos = Record<string, string[]>;
export const fallos = () => lee<Fallos>("fallos") ?? {};

/** Apunta una ficha fallada o, si se ha acertado, la quita. */
export function apunta(baraja: string, ficha: string, bien: boolean) {
  const todos = fallos();
  const suyos = new Set(todos[baraja]);
  if (bien ? !suyos.delete(ficha) : suyos.has(ficha)) return;
  if (!bien) suyos.add(ficha);
  todos[baraja] = [...suyos];
  if (!suyos.size) delete todos[baraja];
  guarda("fallos", todos);
}
