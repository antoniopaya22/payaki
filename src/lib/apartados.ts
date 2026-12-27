import { getCollection } from "astro:content";
import { temas } from "../practica/laboratorios/todos";
import { practica } from "./practicas";

export const apartadosOrdenados = async () => {
  const apartados = (await getCollection("apartados")).sort((a, b) => a.data.orden - b.data.orden);
  apartados.forEach(({ id, data }, i) => {
    if (data.orden !== i + 1) throw new Error(`«${id}» tiene el orden ${data.orden} y le toca el ${i + 1}`);
    if (!temas.some((t) => t.id === data.tema)) throw new Error(`«${id}» tiene un tema que no existe`);
    data.practicas.forEach(practica);
  });
  return apartados;
};

export const apartadosDe = async (tema: string) => (await apartadosOrdenados()).filter(({ data }) => data.tema === tema);
/** El apartado que explica lo que se practica */
export const apartadoDe = async (practica: string) => (await apartadosOrdenados()).find(({ data }) => data.practicas.includes(practica));
