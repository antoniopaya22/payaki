import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const lecciones = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/lecciones" }),
  schema: z
    .object({
      titulo: z.string(),
      /** Final del título, que se escribe en color. */
      remate: z.string(),
      resumen: z.string(),
      orden: z.number().int().positive(),
      /** Uno de los temas de src/practica/laboratorios/todos.ts */
      tema: z.string(),
      /** Laboratorios, fichas y cuentas con los que se practica */
      practicas: z.array(z.string()).default([]),
    })
    .refine(({ titulo, remate }) => titulo.endsWith(remate), "El título tiene que acabar en el remate"),
});

export const collections = { lecciones };
