// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";
import python from "./python/integracion.mjs";
import sinConexion from "./sin-conexion/integracion.mjs";

// GitHub Pages sirve la web en /<repositorio>/. El nombre sale del propio entorno de Actions,
// así que renombrar el repositorio no obliga a tocar nada aquí. En local se sirve en la raíz.
const repositorio = process.env.GITHUB_REPOSITORY?.split("/")[1];

export default defineConfig({
  site: "https://antoniopaya22.github.io",
  base: repositorio ? `/${repositorio}/` : "/",
  // Al pasar por encima de un enlace se va pidiendo la página.
  prefetch: { prefetchAll: true },
  integrations: [mdx(), python(), sinConexion()],
  markdown: {
    // Los colores del código salen de las variables --astro-code-* de global.css
    shikiConfig: { theme: "css-variables" },
  },
  vite: {
    plugins: [tailwindcss()],
    // Sin esto, en desarrollo la página se recarga sola la primera vez que se usa OpenSSL.
    optimizeDeps: { include: ["openssl-wasm"] },
    // Módulos que OpenSSL solo carga en Node; en el navegador no llega a pedirlos.
    worker: { format: "es", rolldownOptions: { external: ["ws", "fs", "path", "crypto"] } },
  },
});
