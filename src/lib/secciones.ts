import { ruta } from "./rutas";

export interface Seccion {
  texto: string;
  destino: string;
  /** Otras direcciones que caen dentro */
  incluye?: string[];
}

export const secciones: Seccion[] = [
  { texto: "Inicio", destino: ruta() },
  { texto: "Temas", destino: ruta("temas/"), incluye: ["tema/", "practicar/"].map(ruta) },
  { texto: "Retos", destino: ruta("retos/") },
  { texto: "Herramientas", destino: ruta("herramientas/"), incluye: ["glosario/", "simulacro/", "lector/", "clase/", "practicar/terminal/", "practicar/python/", "practicar/certificado/"].map(ruta) },
];

/** Cuánto de la dirección coincide con la sección. El inicio no cuenta, que es el principio de todas. */
const coincide = ({ destino, incluye = [] }: Seccion, aqui: string) =>
  Math.max(0, ...[destino, ...incluye].filter((d) => d !== ruta() && aqui.startsWith(d)).map((d) => d.length));

/** El valor de `aria-current` de una sección cuando se está en `aqui`. Si caben varias, gana la más concreta. */
export const estaEn = (seccion: Seccion, aqui: string) => {
  if (aqui === seccion.destino) return "page";
  const cuanto = coincide(seccion, aqui);
  return cuanto && secciones.every((otra) => coincide(otra, aqui) <= cuanto) ? "true" : undefined;
};
