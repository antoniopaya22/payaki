// Python trabaja aparte para no bloquear la página. Para parar un programa, se cierra esto y se abre otro.
import { arranca } from "./python.ts";
import { conPython } from "./retos/python.ts";

export type Peticion = { tipo: "abre"; reto?: string } | { tipo: "corre"; codigo: string; prueba: boolean };
export type Aviso =
  | { tipo: "sale"; texto: string }
  | { tipo: "acaba"; acaba: boolean; veredicto?: true | string; archivos: Map<string, Uint8Array> }
  | { tipo: "fallo"; texto: string };

const avisa = (aviso: Aviso) => postMessage(aviso);

let reto: (typeof conPython)[number] | undefined;
let python: ReturnType<typeof arranca>;

async function abre(id?: string) {
  reto = conPython.find((r) => r.id === id);
  const carpeta = import.meta.env.PYTHON;
  const { loadPyodide } = (await import(/* @vite-ignore */ `${carpeta}pyodide.mjs`)) as { loadPyodide: typeof import("pyodide").loadPyodide };
  return arranca(loadPyodide, carpeta, (texto) => avisa({ tipo: "sale", texto }), reto?.archivos);
}

addEventListener("message", async ({ data }: MessageEvent<Peticion>) => {
  try {
    if (data.tipo === "abre") {
      python = abre(data.reto);
      await python;
    } else avisa({ tipo: "acaba", ...(await python)({ codigo: data.codigo, prueba: data.prueba ? reto?.python.prueba : undefined }) });
  } catch (error) {
    avisa({ tipo: "fallo", texto: String(error) });
  }
});
