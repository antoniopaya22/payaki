// Ejecuta comandos de OpenSSL compilado a WebAssembly. Cada comando termina el programa, así que
// necesita una instancia nueva; el binario, en cambio, se compila una sola vez.
import openssl from "openssl-wasm";
import type { Ejecuta } from "./openssl.ts";

export const motor =
  (binario: WebAssembly.Module): Ejecuta =>
  async (argumentos, archivos) => {
    const lineas: string[] = [];
    const apunta = (linea: string) => void lineas.push(linea);
    const { FS, callMain } = await openssl({
      noInitialRun: true,
      print: apunta,
      printErr: apunta,
      instantiateWasm(importa: WebAssembly.Imports, lista: (i: WebAssembly.Instance, m: WebAssembly.Module) => void) {
        void WebAssembly.instantiate(binario, importa).then((instancia) => lista(instancia, binario));
        return {};
      },
    });
    const { chdir, readdir } = FS as unknown as { chdir(ruta: string): void; readdir(ruta: string): string[] };
    FS.mkdirTree("/caso");
    chdir("/caso");
    for (const [nombre, contenido] of archivos) FS.writeFile(nombre, contenido);
    const estado = callMain([...argumentos]); // callMain modifica la lista que recibe
    for (const nombre of readdir("/caso")) {
      if (!nombre.startsWith(".")) archivos.set(nombre, FS.readFile(nombre));
    }
    return { estado, texto: lineas.join("\n") };
  };
