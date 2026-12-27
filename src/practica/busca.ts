// Buscar en toda la web. Se busca por palabras sueltas, sin tildes ni mayúsculas, y manda el título.
export interface Hallazgo {
  tipo: string;
  titulo: string;
  texto: string;
  destino: string;
}

/** Sin tildes, mayúsculas ni signos. La «ñ» se busca también como «n». */
export const llana = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, " ")
    .trim();

// Otras formas de llamar a lo mismo. Se busca por el principio de la palabra.
const OTRAS: Record<string, string> = { password: "contrasena", hash: "huella", revocar: "revoc", revocado: "revoc", revocacion: "revoc", anular: "revoc", anulado: "revoc", anulacion: "revoc", hombre: "intermediario", mitm: "intermediario", quiz: "simulacro", examen: "simulacro", test: "simulacro" };

/** La palabra, su singular y su sinónimo. */
const formas = (palabra: string) => [palabra, ...(palabra.length > 4 && palabra.endsWith("s") ? [palabra.replace(/e?s$/, "")] : []), ...(OTRAS[palabra] ? [OTRAS[palabra]] : [])];

/** Cuánto encaja una palabra en un texto: al principio, al principio de otra palabra, en medio o nada. */
const encaja = (palabra: string, texto: string) => (texto.startsWith(palabra) ? 3 : texto.includes(` ${palabra}`) ? 2 : palabra.length > 2 && texto.includes(palabra) ? 1 : 0);

export function busca(todo: Hallazgo[], pregunta: string, cuantos = 12): Hallazgo[] {
  const palabras = llana(pregunta).split(" ").filter(Boolean);
  if (!palabras.length) return [];
  return todo
    .map((hallazgo, orden) => {
      const [titulo, texto] = [llana(hallazgo.titulo), llana(`${hallazgo.tipo} ${hallazgo.texto}`)];
      let puntos = titulo === palabras.join(" ") ? 20 : 0;
      for (const palabra of palabras) {
        const suma = Math.max(...formas(palabra).map((p) => encaja(p, titulo) * 5 || encaja(p, texto)));
        if (!suma) return { hallazgo, puntos: 0, orden };
        puntos += suma;
      }
      return { hallazgo, puntos, orden };
    })
    .filter(({ puntos }) => puntos)
    .sort((a, b) => b.puntos - a.puntos || a.orden - b.orden)
    .slice(0, cuantos)
    .map(({ hallazgo }) => hallazgo);
}
