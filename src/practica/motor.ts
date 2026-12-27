// Ejecuta comandos de OpenSSL compilado a WebAssembly. Cada comando termina el programa, así que
// necesita una instancia nueva; el binario, en cambio, se compila una sola vez.
import openssl from "openssl-wasm";
import type { Ejecuta } from "./openssl.ts";

/** Archivos por su ruta completa. Las carpetas acaban en «/». */
export type Disco = Map<string, string | Uint8Array>;

export interface Orden {
  argumentos: string[];
  /** Queda como lo deje el comando */
  disco: Disco;
  carpeta: string;
  /** Lo que recibe por la entrada estándar */
  entrada?: Uint8Array;
  /** Sin `entrada`: líneas ya contestadas. Si el comando pide otra más, para y devuelve `pregunta`. */
  respuestas?: string[];
}
export interface Resultado {
  estado: number;
  salida: Uint8Array;
  /** Salida de errores. En una conversación, solo lo escrito desde la última respuesta. */
  errores: string;
  /** Las dos salidas, en el orden en que se escribieron */
  texto: string;
  pregunta?: string;
}

const letras = new TextDecoder();
// Este OpenSSL termina sin vaciar la salida estándar y pierde lo que haya tras el último salto de
// línea, algo normal en datos binarios. Con `-out /dev/stdout` la cierra como un archivo y no falta nada.
const CON_OUT = "base64 cms crl crl2pkcs7 dgst ec ecparam enc genpkey kdf mac pkcs12 pkcs7 pkcs8 pkey pkeyutl rand req rsa smime spkac x509".split(" ");
const conSalida = ([orden, ...resto]: string[]) =>
  CON_OUT.includes(orden) && !["-out", "-help", "-decap"].some((o) => resto.includes(o)) ? [orden, "-out", "/dev/stdout", ...resto] : [orden, ...resto];
const RAIZ_DEL_SISTEMA = /^\/(dev|proc|usr|home\/web_user)(\/|$)/;

export async function lanza(binario: WebAssembly.Module, { argumentos, disco, carpeta, entrada, respuestas }: Orden): Promise<Resultado> {
  const salida: number[] = [];
  const todo: number[] = [];
  let errores: number[] = [];
  let falta = false;
  let finDeLinea = false;
  let leidos = 0;
  const dicho = entrada ?? new TextEncoder().encode((respuestas ?? []).map((r) => `${r}\n`).join(""));

  const { FS, callMain } = await openssl({
    noInitialRun: true,
    stdin() {
      // Una línea por lectura, como una terminal: al acabarla se devuelve «nada más por ahora».
      if (respuestas && finDeLinea) {
        finDeLinea = false;
        return null;
      }
      if (leidos === dicho.length) {
        falta = respuestas !== undefined;
        return null;
      }
      if (respuestas && (leidos === 0 || dicho[leidos - 1] === 10)) errores = [];
      const byte = dicho[leidos++];
      finDeLinea = byte === 10;
      return byte;
    },
    stdout(byte: number | null) {
      if (byte === null || falta) return;
      salida.push(byte);
      todo.push(byte);
    },
    stderr(byte: number | null) {
      if (byte === null || falta) return;
      errores.push(byte);
      todo.push(byte);
    },
    instantiateWasm(importa: WebAssembly.Imports, lista: (i: WebAssembly.Instance, m: WebAssembly.Module) => void) {
      void WebAssembly.instantiate(binario, importa).then((instancia) => lista(instancia, binario));
      return {};
    },
  });
  const { chdir, readdir, isDir, stat } = FS as unknown as {
    chdir(ruta: string): void;
    readdir(ruta: string): string[];
    isDir(modo: number): boolean;
    stat(ruta: string): { mode: number };
  };

  FS.mkdirTree(carpeta);
  for (const [ruta, contenido] of disco) {
    FS.mkdirTree(ruta.slice(0, ruta.lastIndexOf("/")) || "/");
    if (!ruta.endsWith("/")) FS.writeFile(ruta, contenido);
  }
  chdir(carpeta);
  const estado = callMain(conSalida(argumentos));
  const resultado = { estado, salida: Uint8Array.from(salida), errores: letras.decode(Uint8Array.from(errores)), texto: letras.decode(Uint8Array.from(todo)) };
  if (falta) return { ...resultado, pregunta: resultado.errores };

  disco.clear();
  const recorre = (padre: string) => {
    for (const nombre of readdir(padre || "/")) {
      const ruta = `${padre}/${nombre}`;
      if (nombre === "." || nombre === ".." || RAIZ_DEL_SISTEMA.test(ruta)) continue;
      if (isDir(stat(ruta).mode)) {
        disco.set(`${ruta}/`, "");
        recorre(ruta);
      } else disco.set(ruta, FS.readFile(ruta));
    }
  };
  recorre("");
  return resultado;
}

/** El motor con la forma que usa el ejercicio: una sola carpeta y archivos por su nombre. */
export const motor =
  (binario: WebAssembly.Module): Ejecuta =>
  async (argumentos, archivos) => {
    const disco: Disco = new Map([...archivos].map(([nombre, contenido]) => [`/caso/${nombre}`, contenido]));
    const { estado, texto } = await lanza(binario, { argumentos, disco, carpeta: "/caso" });
    for (const [ruta, contenido] of disco) archivos.set(ruta.slice("/caso/".length), contenido);
    return { estado, texto };
  };
