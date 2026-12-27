// El OpenSSL que usan los trabajadores. Se descarga la primera vez que hace falta (1,4 MB).
import binario from "openssl-wasm/bin/openssl-3.5.10/openssl.wasm?url";

export async function descargaOpenssl() {
  const respuesta = await fetch(binario);
  if (!respuesta.ok) throw new Error(`${respuesta.status} al descargar OpenSSL`);
  return WebAssembly.compile(await respuesta.arrayBuffer());
}
