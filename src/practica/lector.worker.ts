// Lee certificados con OpenSSL sin bloquear la página. Nada de lo que recibe sale de aquí.
import { descargaOpenssl } from "./descarga.ts";
import { ejemplo, lee, vale, type Lectura, type Leido } from "./lector.ts";
import { motor } from "./motor.ts";
import type { Ejecuta } from "./openssl.ts";

export type Pedido = { n: number } & ({ que: "lee"; entrada: string | Uint8Array } | { que: "ejemplo" } | { que: "vale"; leido: Leido; nombre: string });
export type Contesta = { n: number } & ({ lectura: Lectura; texto?: string } | { vale: boolean } | { fallo: string });

let openssl: Promise<Ejecuta> | undefined;

async function atiende(pedido: Pedido): Promise<Contesta> {
  const { n } = pedido;
  let ejecuta: Ejecuta;
  try {
    ejecuta = await (openssl ??= descargaOpenssl().then(motor));
  } catch (error) {
    openssl = undefined; // que el próximo vuelva a intentarlo
    return { n, fallo: String(error) };
  }
  if (pedido.que === "vale") return { n, vale: await vale(ejecuta, pedido.leido, pedido.nombre) };
  const texto = pedido.que === "ejemplo" ? await ejemplo(ejecuta) : undefined;
  return { n, lectura: await lee(ejecuta, pedido.que === "lee" ? pedido.entrada : texto!), texto };
}

addEventListener("message", ({ data }: MessageEvent<Pedido>) => {
  atiende(data).then(postMessage, (error) => postMessage({ n: data.n, fallo: String(error) }));
});
