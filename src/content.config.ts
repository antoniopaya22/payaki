import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const lecciones = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/lecciones" }),
  schema: z.object({
    titulo: z.string(),
    resumen: z.string(),
    orden: z.number().int().positive(),
  }),
});

export const collections = { lecciones };
