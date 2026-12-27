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
