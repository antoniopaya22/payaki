// Al construir la web, escribe sw.js con la lista de todo lo que hace falta para usarla sin conexión.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// Solo se guarda lo que se usa siempre. Los alfabetos que no son el nuestro y la imagen para redes, no.
const sobra = /(-ext-|-extra-|cyrillic|vietnamese|greek|symbols|compartir\.png|404\.html|^sw\.js)/;
// Pesa demasiado para descargarlo sin que nadie lo haya pedido: se guarda al usarlo o al instalar la web.
const pesado = /\.wasm$|\.worker-|^python\//;

/** @returns {import("astro").AstroIntegration} */
export default function sinConexion() {
  return {
    name: "sin-conexion",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        const archivos = (await readdir(dir, { recursive: true, withFileTypes: true }))
          .filter((a) => a.isFile())
          .map((a) => relative(fileURLToPath(dir), join(a.parentPath, a.name)))
          .filter((a) => !sobra.test(a))
          .sort();
        const huella = createHash("sha256");
        for (const archivo of archivos) huella.update(archivo).update(await readFile(new URL(archivo, dir)));
        const direccion = (/** @type {string} */ a) => a.replace(/(^|\/)index\.html$/, "$1");
        const plantilla = await readFile(new URL("sw.js", import.meta.url), "utf8");
        await writeFile(
          new URL("sw.js", dir),
          plantilla
            .replace('"VERSION"', JSON.stringify(huella.digest("hex").slice(0, 12)))
            .replace('["LIGEROS"]', JSON.stringify(archivos.filter((a) => !pesado.test(a)).map(direccion)))
            .replace('["PESADOS"]', JSON.stringify(archivos.filter((a) => pesado.test(a)))),
        );
      },
    },
  };
}
