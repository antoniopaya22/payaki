import { getCollection } from "astro:content";

export const leccionesOrdenadas = async () =>
  (await getCollection("lecciones")).sort((a, b) => a.data.orden - b.data.orden);
