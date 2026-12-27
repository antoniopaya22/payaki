// Lee claves y certificados con OpenSSL para comprobar los pasos de los laboratorios.
import type { Mesa } from "./laboratorio.ts";

const existe = (m: Mesa, nombre: string) => m.texto(nombre) !== undefined;

/** Datos de una clave privada. `undefined` si no existe el archivo y `null` si no es una clave que se pueda leer. */
export async function clave(m: Mesa, nombre: string) {
  if (!existe(m, nombre)) return undefined;
  const { bien, texto } = await m.openssl("pkey", "-in", nombre, "-noout", "-text", "-passin", "pass:");
  if (!bien) return null;
  const tipo = /^(ED25519|ED448|X25519|ML-DSA-\d+|ML-KEM-\d+)/m.exec(texto)?.[1] ?? (/modulus:/.test(texto) ? "RSA" : /ASN1 OID/.test(texto) ? "EC" : "otra");
  return {
    tipo,
    bits: Number(/\((\d+) bit/.exec(texto)?.[1] ?? 0),
    publica: (await m.openssl("pkey", "-in", nombre, "-pubout")).texto.trim(),
  };
}

/** Datos de un certificado o, con `solicitud`, de una petición de certificado. */
export async function certificado(m: Mesa, nombre: string, solicitud = false) {
  if (!existe(m, nombre)) return undefined;
  const orden = solicitud ? "req" : "x509";
  const { bien, texto } = await m.openssl(orden, "-in", nombre, "-noout", "-text", "-nameopt", "utf8,sep_comma_plus_space");
  if (!bien) return null;
  const extension = (n: string) => new RegExp(`${n}:[^\\n]*\\n\\s+([^\\n]+)`).exec(texto)?.[1].trim() ?? "";
  return {
    texto,
    sujeto: /Subject: ?(.*)/.exec(texto)?.[1].trim() ?? "",
    emisor: /Issuer: ?(.*)/.exec(texto)?.[1].trim() ?? "",
    esCA: /CA:TRUE/.test(texto),
    longitud: /pathlen:(\d+)/.exec(texto)?.[1],
    usosDeClave: extension("X509v3 Key Usage"),
    usos: extension("X509v3 Extended Key Usage"),
    nombres: [...texto.matchAll(/DNS:([^,\s]+)/g)].map(([, n]) => n),
    publica: (await m.openssl(orden, "-in", nombre, "-noout", "-pubkey")).texto.trim(),
  };
}

/** ¿Firma `emisor` el certificado `nombre`? Solo mira la firma y las fechas de esa pareja. */
export const loFirma = async (m: Mesa, nombre: string, emisor: string) =>
  (await m.openssl("verify", "-partial_chain", "-trusted", emisor, nombre)).bien;

/** Años, meses o días que faltan para que caduque un certificado, como «¿dura al menos…?». */
export const duraAlMenos = async (m: Mesa, nombre: string, dias: number) =>
  (await m.openssl("x509", "-in", nombre, "-noout", "-checkend", String(dias * 86_400))).bien;
