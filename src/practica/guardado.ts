// Lo que PayaKI recuerda entre visitas. Todo queda en este navegador.
const clave = (nombre: string) => `payaki:${nombre}`;

export function lee<T>(nombre: string): T | undefined {
  try {
    return (JSON.parse(localStorage.getItem(clave(nombre)) ?? "null") as T | null) ?? undefined;
  } catch {
    return undefined;
  }
}
/** Devuelve si se ha podido guardar: puede estar prohibido o no quedar sitio. */
export function guarda(nombre: string, valor: unknown) {
  try {
    localStorage.setItem(clave(nombre), JSON.stringify(valor));
    document.dispatchEvent(new Event("avance"));
    return true;
  } catch {
    return false;
  }
}
export function borra(nombre: string) {
  try {
    localStorage.removeItem(clave(nombre));
  } catch {}
}

/** Todo lo guardado, para llevárselo a otro navegador. */
export const copia = () => Object.fromEntries(Object.entries(localStorage).filter(([nombre]) => nombre.startsWith(clave(""))));
/** Cambia lo guardado por lo que haya en una copia. Devuelve cuántas cosas ha traído. */
export function recupera(guardado: Record<string, unknown>) {
  const cosas = Object.entries(guardado).filter((par): par is [string, string] => par[0].startsWith(clave("")) && typeof par[1] === "string");
  if (cosas.length) olvida();
  for (const [nombre, valor] of cosas) localStorage.setItem(nombre, valor);
  return cosas.length;
}
export function olvida() {
  for (const nombre of Object.keys(copia())) localStorage.removeItem(nombre);
}
