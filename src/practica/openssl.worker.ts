// OpenSSL trabaja aparte para no bloquear la página. Recibe un código y devuelve el veredicto.
import { creaCaso } from "./caso.ts";
import { descargaOpenssl } from "./descarga.ts";
import { motor } from "./motor.ts";
import { errorEsperado, verifica, type Ejecuta, type Veredicto } from "./openssl.ts";

export type Mensaje = { codigo: string } & ({ veredicto: Veredicto; coincide: boolean } | { fallo: string });

let ejecuta: Promise<Ejecuta> | undefined;

addEventListener("message", async ({ data: codigo }: MessageEvent<string>) => {
  let mensaje: Mensaje;
  try {
    const caso = creaCaso(codigo);
    const veredicto = await verifica(caso, await (ejecuta ??= descargaOpenssl().then(motor)));
    mensaje = { codigo, veredicto, coincide: veredicto.error === errorEsperado(caso) };
  } catch (error) {
    ejecuta = undefined; // que el próximo caso vuelva a intentarlo
    mensaje = { codigo, fallo: String(error) };
  }
  postMessage(mensaje);
});
