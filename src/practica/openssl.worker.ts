// OpenSSL trabaja aparte para no bloquear la página. Recibe un código y devuelve el veredicto.
import binario from "openssl-wasm/bin/openssl-3.5.10/openssl.wasm?url";
import { creaCaso } from "./caso.ts";
import { motor } from "./motor.ts";
import { errorEsperado, verifica, type Ejecuta, type Veredicto } from "./openssl.ts";

export type Mensaje = { codigo: string } & ({ veredicto: Veredicto; coincide: boolean } | { fallo: string });

const descarga = async () => {
  const respuesta = await fetch(binario);
  if (!respuesta.ok) throw new Error(`${respuesta.status} al descargar OpenSSL`);
  return motor(await WebAssembly.compile(await respuesta.arrayBuffer()));
};
let ejecuta: Promise<Ejecuta> | undefined;

addEventListener("message", async ({ data: codigo }: MessageEvent<string>) => {
  let mensaje: Mensaje;
  try {
    const caso = creaCaso(codigo);
    const veredicto = await verifica(caso, await (ejecuta ??= descarga()));
    mensaje = { codigo, veredicto, coincide: veredicto.error === errorEsperado(caso) };
  } catch (error) {
    ejecuta = undefined; // que el próximo caso vuelva a intentarlo
    mensaje = { codigo, fallo: String(error) };
  }
  postMessage(mensaje);
});
