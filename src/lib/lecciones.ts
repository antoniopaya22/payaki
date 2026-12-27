import { getCollection } from "astro:content";
import { temas } from "../practica/laboratorios/todos";
import { practica } from "./practicas";

export const leccionesOrdenadas = async () => {
  const lecciones = (await getCollection("lecciones")).sort((a, b) => a.data.orden - b.data.orden);
  lecciones.forEach(({ id, data }, i) => {
    if (data.orden !== i + 1) throw new Error(`«${id}» tiene el orden ${data.orden} y le toca el ${i + 1}`);
    if (!temas.some((t) => t.id === data.tema)) throw new Error(`«${id}» tiene un tema que no existe`);
    data.practicas.forEach(practica);
  });
  return lecciones;
};

export const leccionesDe = async (tema: string) => (await leccionesOrdenadas()).filter(({ data }) => data.tema === tema);
/** La lección que explica lo que se practica */
export const leccionDe = async (practica: string) => (await leccionesOrdenadas()).find(({ data }) => data.practicas.includes(practica));
