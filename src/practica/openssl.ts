// Convierte un caso en certificados de verdad y le pregunta a OpenSSL si acepta el de la web.
// Lo usan el navegador (openssl.worker.ts) y las pruebas; cada uno pone su forma de ejecutarlo.
import type { Caso, Certificado } from "./caso.ts";

export type Archivos = Map<string, string | Uint8Array>;
/** Ejecuta un comando de OpenSSL sobre los archivos, que quedan como los deje el comando. */
export type Ejecuta = (argumentos: string[], archivos: Archivos) => Promise<{ estado: number; texto: string }>;

export interface Veredicto {
  comando: string;
  salida: string;
  /** Número del primer error de `openssl verify`, o 0 si lo acepta */
  error: number;
  archivos: { nombre: string; contenido: string }[];
}

const CONFIGURACION = `[req]
distinguished_name = dn
[dn]
[ca]
default_ca = lista
[lista]
database = indice.txt
default_md = sha256
`;

/** 20270314120000Z */
const fecha = (f: Date) => f.toISOString().replace(/\.\d+|[-:T]/g, "");
/** Fecha de dos cifras para el año, como va dentro de un certificado hasta 2049 */
const fechaCorta = (f: Date) => fecha(f).slice(2);

export async function emite(caso: Caso, ejecuta: Ejecuta): Promise<Archivos> {
  const archivos: Archivos = new Map([["openssl.cnf", CONFIGURACION]]);
  const openssl = async (...argumentos: string[]) => {
    const { estado, texto } = await ejecuta(argumentos, archivos);
    if (estado !== 0) throw new Error(`openssl ${argumentos.join(" ")}\n${texto}`);
  };

  for (const c of caso.todos) {
    const extensiones = [`basicConstraints=critical,CA:${c.esCA ? "TRUE" : "FALSE"}`];
    if (c.nombres) extensiones.push(`subjectAltName=${c.nombres.map((n) => `DNS:${n}`).join(",")}`);
    if (c.usos) extensiones.push(`extendedKeyUsage=${c.usos.join(",")}`);
    if (c.esCA && !c.nombres) extensiones.push("keyUsage=critical,keyCertSign,cRLSign");
    await openssl(
      ...["req", "-x509", "-config", "openssl.cnf", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-noenc"],
      ...["-keyout", `${c.id}.key`, "-out", `${c.id}.pem`, "-subj", `/CN=${c.nombre}`],
      ...["-set_serial", `0x${c.serie.replaceAll(":", "")}`],
      ...["-not_before", fecha(c.desde), "-not_after", fecha(c.hastaOriginal ?? c.hasta)],
      ...extensiones.flatMap((e) => ["-addext", e]),
      ...(c.emisor === c.id ? [] : ["-CA", `${c.emisor}.pem`, "-CAkey", `${c.emisor}.key`]),
    );
    if (c.hastaOriginal) archivos.set(`${c.id}.pem`, retoca(texto(archivos, `${c.id}.pem`), c.hastaOriginal, c.hasta));
  }

  if (caso.revocados) {
    const { emisor, series } = caso.revocados;
    archivos.set(
      "indice.txt",
      series
        .map((r) => ["R", fechaCorta(caso.web.hasta), fechaCorta(r.fecha), r.serie.replaceAll(":", ""), "unknown", "/CN=x"].join("\t") + "\n")
        .join(""),
    );
    const horas = (h: number) => fecha(new Date(caso.hoy.getTime() + h * 3_600_000));
    await openssl(
      ...["ca", "-gencrl", "-config", "openssl.cnf", "-cert", `${emisor}.pem`, "-keyfile", `${emisor}.key`],
      ...["-crl_lastupdate", horas(-12), "-crl_nextupdate", horas(156), "-out", "revocados.pem"],
    );
  }

  const junta = (lista: Certificado[]) => lista.map((c) => texto(archivos, `${c.id}.pem`)).join("");
  archivos.set("raices.pem", junta(caso.raices));
  if (caso.enviados.length > 1) archivos.set("enviados.pem", junta(caso.enviados.slice(1)));
  return archivos;
}

/** Los argumentos de `openssl verify` con los que un cliente comprobaría este caso. */
export function argumentos(caso: Caso) {
  const conLista = caso.revocados?.emisor === caso.web.emisor;
  return [
    "verify",
    ...["-attime", String(caso.hoy.getTime() / 1000)],
    ...["-purpose", "sslserver", "-verify_hostname", caso.sitio],
    ...(conLista ? ["-crl_check", "-CRLfile", "revocados.pem"] : []),
    ...["-CAfile", "raices.pem"],
    ...(caso.enviados.length > 1 ? ["-untrusted", "enviados.pem"] : []),
    "web.pem",
  ];
}

export async function verifica(caso: Caso, ejecuta: Ejecuta): Promise<Veredicto> {
  const archivos = await emite(caso, ejecuta);
  const args = argumentos(caso);
  const { estado, texto: salida } = await ejecuta(args, archivos);
  const numero = Number(/^error (\d+) at/m.exec(salida)?.[1] ?? 0);
  if ((estado === 0) !== (numero === 0)) throw new Error(`Salida inesperada de openssl verify\n${salida}`);
  return {
    comando: `openssl ${args.join(" ")}`,
    salida: salida.trim(),
    error: numero,
    archivos: args.filter((a) => a.endsWith(".pem")).map((nombre) => ({ nombre, contenido: texto(archivos, nombre) })),
  };
}

/** Error que tiene que dar OpenSSL en cada caso. El 20 vale para dos: no encuentra a quien firma. */
export function errorEsperado({ respuesta, variante }: Caso): number {
  if (respuesta === "plazo") return variante === "futuro" ? 9 : 10;
  if (respuesta === "raiz") return { desconocida: 20, enviada: 19, propia: 18 }[variante]!;
  return { valido: 0, nombre: 62, intermedia: 20, firma: 7, ca: 79, uso: 26, revocado: 23 }[respuesta];
}

const texto = (archivos: Archivos, nombre: string) => {
  const contenido = archivos.get(nombre);
  if (contenido === undefined) throw new Error(`Falta ${nombre}`);
  return typeof contenido === "string" ? contenido : new TextDecoder().decode(contenido);
};

/** Cambia la caducidad dentro de un certificado ya firmado, como haría quien quisiera alargarla. */
function retoca(pem: string, antes: Date, despues: Date) {
  const datos = atob(pem.replace(/-----[^-]+-----|\s/g, ""));
  const cambiado = datos.replace(fechaCorta(antes), fechaCorta(despues));
  if (cambiado === datos) throw new Error("No se ha encontrado la fecha que había que cambiar");
  return `-----BEGIN CERTIFICATE-----\n${btoa(cambiado).replace(/.{1,64}/g, "$&\n")}-----END CERTIFICATE-----\n`;
}
