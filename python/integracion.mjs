// Deja en public/python/ lo que hace falta para ejecutar Python en el navegador: el intérprete, que viene
// en el paquete `pyodide`, y la biblioteca cryptography, que se descarga una vez y se comprueba con su huella.
import { createHash } from "node:crypto";
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";

const paquete = new URL("../node_modules/pyodide/", import.meta.url);
const lee = (/** @type {string} */ nombre) => readFile(new URL(nombre, paquete));

const { version } = JSON.parse(String(await lee("package.json")));
/** Con la versión en el nombre, lo guardado en el navegador no caduca */
const sitio = `python/${version}/`;
export const carpeta = new URL(`../public/${sitio}`, import.meta.url);

export async function prepara() {
  const { info, packages } = JSON.parse(String(await lee("pyodide-lock.json")));
  /** @type {Record<string, { file_name: string, sha256: string, depends: string[] }>} */
  const biblioteca = {};
  const apunta = (/** @type {string} */ nombre) => {
    if (biblioteca[nombre]) return;
    biblioteca[nombre] = packages[nombre];
    packages[nombre].depends.forEach(apunta);
  };
  apunta("cryptography");

  await mkdir(carpeta, { recursive: true });
  const deja = async (/** @type {string} */ nombre, /** @type {() => Promise<string | Uint8Array>} */ contenido) => {
    const destino = new URL(nombre, carpeta);
    if (await access(destino).then(() => true, () => false)) return;
    // Se escribe aparte y se renombra: si se corta, no queda un archivo a medias.
    const aMedias = new URL(`${nombre}.${process.pid}`, carpeta);
    await writeFile(aMedias, await contenido());
    await rename(aMedias, destino);
  };
  await Promise.all([
    ...["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip"].map((nombre) => deja(nombre, () => lee(nombre))),
    deja("pyodide-lock.json", async () => JSON.stringify({ info, packages: biblioteca })),
    ...Object.values(biblioteca).map(({ file_name, sha256 }) =>
      deja(file_name, async () => {
        const respuesta = await fetch(`https://cdn.jsdelivr.net/pyodide/v${version}/full/${file_name}`);
        if (!respuesta.ok) throw new Error(`${respuesta.status} ${respuesta.url}`);
        const bytes = new Uint8Array(await respuesta.arrayBuffer());
        if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Error(`${file_name} no es el que tenía que ser`);
        return bytes;
      }),
    ),
  ]);
}

/** @returns {import("astro").AstroIntegration} */
export default function python() {
  return {
    name: "python",
    hooks: {
      "astro:config:setup": async ({ config, updateConfig }) => {
        await prepara();
        updateConfig({ vite: { define: { "import.meta.env.PYTHON": JSON.stringify(`${config.base.replace(/\/?$/, "/")}${sitio}`) } } });
      },
    },
  };
}
