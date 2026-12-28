// Cifra una imagen con AES en tres modos y permite alterarla sin conocer la clave.
// Cada píxel ocupa 4 bytes, como en cualquier imagen sin comprimir, así que un bloque de AES son 4 píxeles.

export type Modo = "ecb" | "cbc" | "gcm";
export const ANCHO = 160;
export const ALTO = 96;
const BLOQUE = 16;
const POR_FILA = (ANCHO * 4) / BLOQUE;

export interface Llave {
  bytes: Uint8Array<ArrayBuffer>;
  cbc: CryptoKey;
  gcm: CryptoKey;
}

export async function creaLlave(): Promise<Llave> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const importa = (name: string) => crypto.subtle.importKey("raw", bytes, name, false, ["encrypt", "decrypt"]);
  return { bytes, cbc: await importa("AES-CBC"), gcm: await importa("AES-GCM") };
}

const CEROS = new Uint8Array(BLOQUE);

/** El navegador no ofrece ECB, pero un bloque suelto en CBC con el vector a cero es lo mismo. */
async function cifraBloque(llave: Llave, bloque: Uint8Array<ArrayBuffer>) {
  return new Uint8Array(await crypto.subtle.encrypt({ name: "AES-CBC", iv: CEROS }, llave.cbc, bloque)).slice(0, BLOQUE);
}
/** Para descifrar uno solo hay que añadirle otro que deje el relleno correcto. */
async function descifraBloque(llave: Llave, bloque: Uint8Array<ArrayBuffer>) {
  const relleno = await cifraBloque(llave, bloque.map((b) => b ^ BLOQUE));
  const dos = new Uint8Array(2 * BLOQUE);
  dos.set(bloque);
  dos.set(relleno, BLOQUE);
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-CBC", iv: CEROS }, llave.cbc, dos));
}

/** Los bloques iguales dan siempre lo mismo: se calcula uno de cada. */
async function bloqueABloque(datos: Uint8Array<ArrayBuffer>, haz: (bloque: Uint8Array<ArrayBuffer>) => Promise<Uint8Array>) {
  const hechos = new Map<string, Promise<Uint8Array>>();
  const sale = new Uint8Array(datos.length);
  await Promise.all(
    Array.from({ length: datos.length / BLOQUE }, async (_, i) => {
      const bloque = datos.slice(i * BLOQUE, (i + 1) * BLOQUE);
      const cual = bloque.join();
      if (!hechos.has(cual)) hechos.set(cual, haz(bloque));
      sale.set(await hechos.get(cual)!, i * BLOQUE);
    }),
  );
  return sale;
}

export interface Cifrada {
  modo: Modo;
  iv: Uint8Array<ArrayBuffer>;
  datos: Uint8Array<ArrayBuffer>;
}

export async function cifra(llave: Llave, modo: Modo, claro: Uint8Array<ArrayBuffer>): Promise<Cifrada> {
  const iv = crypto.getRandomValues(new Uint8Array(modo === "gcm" ? 12 : BLOQUE));
  if (modo === "ecb") return { modo, iv, datos: await bloqueABloque(claro, (b) => cifraBloque(llave, b)) };
  const name = modo === "cbc" ? "AES-CBC" : "AES-GCM";
  return { modo, iv, datos: new Uint8Array(await crypto.subtle.encrypt({ name, iv }, llave[modo], claro)) };
}

/** Devuelve `null` si el modo detecta que se ha modificado. */
export async function descifra(llave: Llave, { modo, iv, datos }: Cifrada): Promise<Uint8Array | null> {
  if (modo === "ecb") return bloqueABloque(datos, (b) => descifraBloque(llave, b));
  const name = modo === "cbc" ? "AES-CBC" : "AES-GCM";
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name, iv }, llave[modo], datos));
  } catch {
    return null;
  }
}

/** Invierte los bytes de un bloque en varias filas seguidas. No hace falta la clave. */
export function altera(cifrada: Cifrada, columna: number, fila: number, filas = 12): Cifrada {
  const datos = cifrada.datos.slice();
  for (let y = fila; y < fila + filas; y++) {
    const desde = (y * POR_FILA + columna) * BLOQUE;
    for (let i = desde; i < desde + BLOQUE; i++) datos[i] ^= 0xff;
  }
  return { ...cifrada, datos };
}
