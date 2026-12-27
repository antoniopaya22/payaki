// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";

// GitHub Pages sirve la web en /<repositorio>/. El nombre sale del propio entorno de Actions,
// así que renombrar el repositorio no obliga a tocar nada aquí. En local se sirve en la raíz.
const repositorio = process.env.GITHUB_REPOSITORY?.split("/")[1];

export default defineConfig({
  site: "https://antoniopaya22.github.io",
  base: repositorio ? `/${repositorio}/` : "/",
  integrations: [mdx()],
  markdown: {
    // Los colores del código salen de las variables --astro-code-* de global.css
    shikiConfig: { theme: "css-variables" },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
