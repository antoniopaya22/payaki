import { ruta } from "./rutas";

export interface Seccion {
  texto: string;
  destino: string;
  /** Otras direcciones que caen dentro */
  incluye?: string[];
}

export const secciones: Seccion[] = [
  { texto: "Inicio", destino: ruta() },
  { texto: "Temas", destino: ruta("temas/"), incluye: [ruta("practicar/")] },
  { texto: "Retos", destino: ruta("retos/") },
  { texto: "Herramientas", destino: ruta("herramientas/"), incluye: [ruta("glosario/"), ruta("simulacro/"), ruta("lector/")] },
];

/** El valor de `aria-current` de una sección cuando se está en `aqui`. */
export const estaEn = ({ destino, incluye = [] }: Seccion, aqui: string) =>
  aqui === destino ? "page" : destino !== ruta() && [destino, ...incluye].some((d) => aqui.startsWith(d)) ? "true" : undefined;
