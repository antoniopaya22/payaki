// Lee los certificados que traiga quien estudia y cuenta qué pone en cada campo y en qué hay que fijarse.
// Los datos los saca OpenSSL. Aquí se interpreta lo que dice y se pone en claro.
import type { Archivos, Ejecuta } from "./openssl.ts";

export interface Leido {
  pem: string;
  solicitud: boolean;
  sujeto: string;
  emisor: string;
  desde: Date;
  hasta: Date;
  serie: string;
  huella: string;
  /** El nombre que le da OpenSSL, como `ecdsa-with-SHA256` */
  firma: string;
  clave: { tipo: string; bits: number; curva?: string };
  nombres: string[];
  /** Si no lleva la extensión, no se sabe */
  esCA?: boolean;
  limite?: number;
  usosDeClave: string[];
  usos: string[];
  politicas: string[];
  ocsp: string[];
  listas: string[];
  deQuienFirma: string[];
  /** Cuándo prometió apuntarlo cada registro público */
  registros: Date[];
  diceCualificado: boolean;
  otras: string[];
  /** En una solicitud, si su firma encaja con la clave que lleva */
  firmaPropia?: boolean;
}

export interface Eslabon {
  propio: boolean;
  /** Puesto en la lista de quien lo firma, si está */
  firma?: number;
  encaja?: boolean;
  porque?: string;
}

export interface Lectura {
  leidos: Leido[];
  cadena: Eslabon[];
  /** Algo que decir antes de nada: que no se entiende, que sobran… */
  pega?: string;
  /** Traía una clave privada, así que no se ha leído nada */
  privada?: true;
}

export interface Aviso {
  tipo: "valido" | "invalido" | "duda";
  titulo: string;
  texto: string;
  /** Dónde se explica */
  apartado?: string;
}
export interface Campo {
  titulo: string;
  enOpenssl: string;
  valor: string[];
  texto: string;
}

const DIA = 86_400_000;
export const MAXIMO = 10;
const largo = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const fecha = (f: Date) => largo.format(f);
const dias = (n: number) => (n === 1 ? "1 día" : `${n.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions)} días`);
/** Los plazos largos se entienden mejor en años */
const plazo = (n: number) => (n < 730 ? dias(n) : `unos ${Math.round(n / 365.25)} años`);
const letras = new TextDecoder();

// ---------- Lo que se ha pegado ----------

export const tienePrivada = (texto: string) => /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(texto);

const envuelve = (base64: string, tipo: string) => `-----BEGIN ${tipo}-----\n${base64.replace(/\s+/g, "").replace(/.{1,64}/g, "$&\n")}-----END ${tipo}-----\n`;

/** Los bloques PEM de un texto. Si solo hay Base64 suelto que parece un certificado, le pone la cabecera. */
export function trocea(texto: string) {
  const trozos = [...texto.matchAll(/-----BEGIN ([A-Z0-9 ]+)-----([^-]*)-----END \1-----/g)].map(([, tipo, cuerpo]) => ({ tipo, pem: envuelve(cuerpo, tipo) }));
  const suelto = texto.replace(/\s+/g, "");
  if (!trozos.length && /^MI[A-Za-z0-9+/]{200,}={0,2}$/.test(suelto)) trozos.push({ tipo: "CERTIFICATE", pem: envuelve(suelto, "CERTIFICATE") });
  return trozos;
}

/** Un archivo binario no dice qué trae, así que se prueba con todo. Devuelve PEM. */
async function deBytes(ejecuta: Ejecuta, bytes: Uint8Array): Promise<string> {
  const texto = letras.decode(bytes);
  if (bytes[0] !== 0x30 || texto.includes("-----BEGIN ")) return texto;
  for (const orden of ["x509", "pkcs7 -print_certs", "req", "crl", "pkey"]) {
    const archivos: Archivos = new Map([["a", bytes]]);
    const { estado } = await ejecuta([...orden.split(" "), "-inform", "DER", "-in", "a", "-out", "b"], archivos);
    const salida = archivos.get("b");
    if (estado === 0 && salida?.length) return typeof salida === "string" ? salida : letras.decode(salida);
  }
  // Un .p12 lleva la clave privada dentro, y sin su contraseña no se abre.
  const { estado, texto: dice } = await ejecuta(["pkcs12", "-in", "a", "-noout", "-passin", "pass:"], new Map([["a", bytes]]));
  return estado === 0 || /mac verify/i.test(dice) ? "-----BEGIN PRIVATE KEY-----" : "";
}

// ---------- Lo que dice OpenSSL ----------

const MESES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** «Oct 30 00:21:07.488 2026 GMT». Cada navegador entiende las fechas a su manera, así que se lee a mano. */
function lafecha(texto = "") {
  const [, mes, dia, h, m, s, ano] = /(\w{3}) +(\d+) (\d+):(\d+):(\d+)(?:\.\d+)? (\d+)/.exec(texto) ?? [];
  return new Date(Date.UTC(Number(ano), MESES.indexOf(mes), Number(dia), Number(h), Number(m), Number(s)));
}

const CONOCIDAS = {
  nombres: "X509v3 Subject Alternative Name",
  basicas: "X509v3 Basic Constraints",
  usosDeClave: "X509v3 Key Usage",
  usos: "X509v3 Extended Key Usage",
  politicas: "X509v3 Certificate Policies",
  listas: "X509v3 CRL Distribution Points",
  informacion: "Authority Information Access",
  registros: "CT Precertificate SCTs",
  cualificado: "qcStatements",
  suClave: "X509v3 Subject Key Identifier",
  otraClave: "X509v3 Authority Key Identifier",
} as const;
/** El OID con el que un certificado dice que es cualificado, 0.4.0.1862.1.1, tal como va dentro */
const QC_COMPLIANCE = "\x06\x06\x04\x00\x8e\x46\x01\x01";

const tipos: Record<string, string> = { rsaEncryption: "RSA", rsassaPss: "RSA-PSS", "id-ecPublicKey": "EC", dsaEncryption: "DSA", ED25519: "Ed25519", ED448: "Ed448" };

export function interpreta(texto: string, pem: string, solicitud: boolean): Leido {
  const dato = (patron: RegExp) => patron.exec(texto)?.[1].trim() ?? "";
  const extensiones = new Map<string, string[]>();
  const cabecera = /^( *)(?:X509v3 extensions|Requested Extensions):\s*$/m.exec(texto);
  if (cabecera) {
    const margen = cabecera[1].length + 4;
    let suya: string[] = [];
    for (const linea of texto.slice(cabecera.index + cabecera[0].length).split("\n").slice(1)) {
      const sangria = linea.search(/\S/);
      if (sangria < 0) continue;
      if (sangria < margen) break;
      if (sangria === margen) extensiones.set(linea.trim().replace(/:\s*(critical)?$/, ""), (suya = []));
      else suya.push(linea.trim());
    }
  }
  const de = (cual: keyof typeof CONOCIDAS) => extensiones.get(CONOCIDAS[cual]) ?? [];
  const enlaces = (lineas: string[], que = "") => lineas.filter((l) => l.includes(`${que}URI:`)).map((l) => l.slice(l.indexOf("URI:") + 4));
  const basicas = de("basicas").join("");

  return {
    pem,
    solicitud,
    sujeto: dato(/^ *Subject: ?(.*)$/m),
    emisor: dato(/^ *Issuer: ?(.*)$/m),
    desde: lafecha(dato(/Not Before: (.*)/)),
    hasta: lafecha(dato(/Not After : (.*)/)),
    serie: (dato(/^serial=(.*)$/m).match(/../g) ?? []).join(":"),
    huella: dato(/Fingerprint=(.*)/),
    firma: dato(/Signature Algorithm: (.*)/),
    clave: {
      tipo: tipos[dato(/Public Key Algorithm: (.*)/)] ?? dato(/Public Key Algorithm: (.*)/),
      bits: Number(dato(/Public-Key: \((\d+) bit/)),
      curva: dato(/NIST CURVE: (.*)/) || dato(/ASN1 OID: (.*)/) || undefined,
    },
    nombres: de("nombres")
      .join(", ")
      .split(/, (?=(?:DNS|IP Address|email|URI|DirName|othername|Registered ID):)/)
      .filter(Boolean)
      .map((n) => n.replace(/^(DNS|email|URI):/, "").replace(/^IP Address:/, "IP ")),
    esCA: basicas ? basicas.includes("CA:TRUE") : undefined,
    limite: /pathlen:(\d+)/.test(basicas) ? Number(/pathlen:(\d+)/.exec(basicas)![1]) : undefined,
    usosDeClave: de("usosDeClave").join(", ").split(", ").filter(Boolean),
    usos: de("usos").join(", ").split(", ").filter(Boolean),
    politicas: de("politicas").filter((l) => l.startsWith("Policy: ")).map((l) => l.slice(8)),
    ocsp: enlaces(de("informacion"), "OCSP - "),
    listas: enlaces(de("listas")),
    deQuienFirma: enlaces(de("informacion"), "CA Issuers - "),
    registros: de("registros").filter((l) => l.startsWith("Timestamp")).map(lafecha),
    diceCualificado: atob(pem.replace(/-----[^-]+-----|\s/g, "")).includes(QC_COMPLIANCE),
    otras: [...extensiones.keys()].filter((n) => !Object.values<string>(CONOCIDAS).includes(n)),
    firmaPropia: solicitud ? /self-signature verify OK/.test(texto) : undefined,
  };
}

const NOMBRES = ["-nameopt", "utf8,esc_ctrl,sep_comma_plus_space"];

export async function lee(ejecuta: Ejecuta, entrada: string | Uint8Array): Promise<Lectura> {
  let texto = typeof entrada === "string" ? entrada : await deBytes(ejecuta, entrada);
  const nada = (pega: string): Lectura => ({ leidos: [], cadena: [], pega });
  if (tienePrivada(texto)) return { leidos: [], cadena: [], privada: true };

  const paquete = trocea(texto).find(({ tipo }) => tipo === "PKCS7");
  if (paquete) texto = (await ejecuta(["pkcs7", "-in", "a", "-print_certs"], new Map([["a", paquete.pem]]))).texto;

  const trozos = trocea(texto);
  const utiles = trozos.filter(({ tipo }) => /CERTIFICATE( REQUEST)?$/.test(tipo));
  if (!utiles.length) {
    if (trozos.some(({ tipo }) => tipo === "X509 CRL")) return nada("El contenido es una lista de revocación. Puedes abrirla en la terminal con «openssl crl -noout -text».");
    if (trozos.some(({ tipo }) => tipo === "PUBLIC KEY")) return nada("El contenido es solo una clave pública. Un certificado la incluye junto con el nombre del titular y la firma de la CA.");
    if (texto.includes("-----BEGIN ")) return nada("El contenido está incompleto. Debe llegar hasta la línea END, con sus guiones.");
    return nada("No se ha encontrado ningún certificado. En formato de texto empieza por la línea BEGIN CERTIFICATE.");
  }

  const leidos: Leido[] = [];
  let rotos = 0;
  for (const { tipo, pem } of utiles.slice(0, MAXIMO)) {
    const solicitud = tipo.endsWith("REQUEST");
    const orden = solicitud ? ["req", "-verify"] : ["x509", "-serial", "-fingerprint", "-sha256"];
    const { texto: dice } = await ejecuta([orden[0], "-in", "a", "-noout", "-text", ...NOMBRES, ...orden.slice(1)], new Map([["a", pem]]));
    if (/^ *Subject:/m.test(dice)) leidos.push(interpreta(dice, pem, solicitud));
    else rotos++;
  }
  if (!leidos.length) return nada("OpenSSL no puede leerlo. Es posible que falte una parte o que se haya añadido algún carácter al copiarlo.");
  const pega = [
    utiles.length > MAXIMO ? `Hay ${utiles.length} certificados. Se muestran los ${MAXIMO} primeros.` : "",
    rotos ? (rotos === 1 ? "Uno de ellos no se puede leer." : `${rotos} de ellos no se pueden leer.`) : "",
  ].filter(Boolean);
  return { leidos, cadena: await encadena(ejecuta, leidos), ...(pega.length && { pega: pega.join(" ") }) };
}

/** Busca entre los demás a quien firma cada uno y comprueba esa firma. */
async function encadena(ejecuta: Ejecuta, leidos: Leido[]): Promise<Eslabon[]> {
  const cadena: Eslabon[] = [];
  for (const [i, { solicitud, sujeto, emisor, pem }] of leidos.entries()) {
    const eslabon: Eslabon = { propio: !solicitud && sujeto === emisor };
    for (const [j, otro] of leidos.entries()) {
      if (solicitud || otro.solicitud || eslabon.encaja || otro.sujeto !== emisor || (i === j) !== eslabon.propio) continue;
      const archivos: Archivos = new Map([["suyo", pem], ["firma", otro.pem]]);
      const { estado, texto } = await ejecuta(["verify", "-partial_chain", "-no_check_time", "-check_ss_sig", "-trusted", "firma", "suyo"], archivos);
      const error = Number(/^error (\d+) at/m.exec(texto)?.[1] ?? 0);
      Object.assign(eslabon, { firma: j, encaja: estado === 0, porque: estado === 0 ? undefined : (motivos[error] ?? `Respuesta de OpenSSL: ${/lookup: (.*)/.exec(texto)?.[1] ?? texto.trim()}.`) });
    }
    cadena.push(eslabon);
  }
  return cadena;
}
const motivos: Record<number, string> = {
  7: "La firma no se corresponde con su clave: no lo firmó o se ha modificado después.",
  20: "El nombre coincide, pero su clave no es la que indica el certificado.",
  24: "Quien lo firma no es una CA.",
  32: "Quien lo firma no tiene permiso para firmar certificados.",
  79: "Quien lo firma no es una CA.",
};

/** ¿Sirve para entrar por este nombre? Mira solo el SAN, como un navegador. OpenSSL, si no hay SAN, confía en el CN. */
export async function vale(ejecuta: Ejecuta, { pem, nombres }: Leido, nombre: string) {
  if (!nombres.length) return false;
  const esIp = /^[\d.]+$|:/.test(nombre);
  const { texto } = await ejecuta(["x509", "-in", "a", "-noout", esIp ? "-checkip" : "-checkhost", nombre], new Map([["a", pem]]));
  return / does match /.test(texto);
}

// ---------- Contarlo ----------

const cn = (nombre: string) => /(?:^|, |\+ )CN ?= ?(.*?)(?=, [A-Za-z][\w.]* ?=| \+ |$)/.exec(nombre)?.[1];
/** Cómo llamar a alguien por su sujeto: por el CN y, si no tiene, por lo último que ponga */
export const llama = (nombre: string) => cn(nombre) || nombre.split(/, (?=[A-Za-z][\w.]* ?=)/).at(-1)!.replace(/^[\w.]+ ?= ?/, "");
export const nombreDe = (l: Leido) => (l.sujeto ? llama(l.sujeto) : l.nombres[0]) || "Sin nombre";

const WEB = "TLS Web Server Authentication";
const propio = (l: Leido) => !l.solicitud && l.sujeto === l.emisor;
const esDeWeb = (l: Leido) => !l.esCA && (l.usos.length ? l.usos.includes(WEB) : l.nombres.some((n) => !/[@ :/]/.test(n)));
const esPublico = (l: Leido) => l.registros.length > 0 || l.politicas.some((p) => p.startsWith("2.23.140.1."));
const dura = (l: Leido) => Math.max(1, Math.round((l.hasta.getTime() - l.desde.getTime()) / DIA));

export function queEs(l: Leido) {
  if (l.solicitud) return "Solicitud de certificado";
  if (l.esCA) return propio(l) ? "CA raíz" : "CA intermedia";
  if (l.esCA === undefined && propio(l) && !l.nombres.length) return "CA raíz con formato antiguo";
  if (esDeWeb(l)) return "Certificado de web";
  if (l.usos.includes("Code Signing")) return "Certificado de firma de código";
  if (l.usos.includes("Time Stamping")) return "Certificado de sellado de tiempo";
  if (l.usos.includes("OCSP Signing")) return "Certificado de respuestas OCSP";
  if (l.usos.length || l.nombres.some((n) => n.includes("@"))) return "Certificado de persona o equipo";
  return "Certificado";
}

/** Lo que ha podido durar un certificado de una web pública según cuándo se emitió */
const plazos: [desde: number, maximo: number][] = (
  [["2029-03-15", 47], ["2027-03-15", 100], ["2026-03-15", 200], ["2020-09-01", 398], ["2018-03-01", 825]] as const
).map(([d, n]) => [Date.parse(d), n]);
const maximo = (l: Leido) => plazos.find(([desde]) => l.desde.getTime() >= desde)?.[1];

const resumenDe = (firma: string) => /(md5|sha1|sha\d{3}|SHA\d{3}(?:-\d+)?)/i.exec(firma)?.[1].toUpperCase().replace(/^SHA(?=\d)/, "SHA-");
const firmado = (firma: string) => {
  const con = resumenDe(firma);
  const algoritmo = /ecdsa/i.test(firma) ? "ECDSA" : /pss/i.test(firma) ? "RSA-PSS" : /rsa/i.test(firma) ? "RSA" : /^dsa/i.test(firma) ? "DSA" : tipos[firma] ?? firma;
  return con ? `${algoritmo} con ${con}` : algoritmo;
};

/** En qué fijarse, con lo que está mal delante. */
export function avisos(l: Leido, hoy = new Date()): Aviso[] {
  const salen: Aviso[] = [];
  const di = (tipo: Aviso["tipo"], titulo: string, texto: string, apartado?: string) => salen.push({ tipo, titulo, texto, apartado });
  const raiz = propio(l) && l.esCA !== false;

  if (l.solicitud) {
    if (l.firmaPropia) di("valido", "La firma es correcta", "El solicitante tiene la clave privada. El resto de los datos los ha escrito él y hay que comprobarlos.", "de-quien-es-una-clave");
    else di("invalido", "La firma no es correcta", "Se ha modificado la solicitud o quien la envía no tiene la clave privada. No debe firmarse.", "de-quien-es-una-clave");
    if (l.esCA) di("invalido", "Solicita ser una CA", "Si se concede, podrá firmar certificados para cualquier nombre.", "dentro-de-un-certificado");
    if (!l.nombres.length) di("duda", "No solicita ningún nombre en el SAN", "Si es para una web, la CA deberá añadirlo. El CN no es suficiente.", "dentro-de-un-certificado");
  } else {
    const quedan = Math.floor((l.hasta.getTime() - hoy.getTime()) / DIA);
    if (hoy < l.desde) di("invalido", "Todavía no es válido", `Su validez empieza el ${fecha(l.desde)}. Si debería ser válido ya, comprueba la hora de tu equipo.`, "en-quien-confia-tu-equipo");
    else if (hoy > l.hasta) di("invalido", "Está caducado", `Caducó el ${fecha(l.hasta)}. Un cliente lo rechazará aunque el resto sea correcto.`, "renovar-sin-manos");
    else if (!l.esCA && !raiz && quedan < dura(l) / 3) di("duda", "Conviene renovarlo", `${quedan < 1 ? "Caduca hoy" : `Le ${quedan === 1 ? "queda" : "quedan"} ${dias(quedan)}`}. Se recomienda renovar cuando queda un tercio del plazo.`, "renovar-sin-manos");
    else di("valido", "Está en plazo", `Le quedan ${plazo(quedan)}.`, "renovar-sin-manos");

    if (raiz) di("duda", "Se firma a sí mismo", "Es lo propio de una raíz y no aporta garantías. Solo es válida para quien la tenga instalada.", "cadena-de-confianza");
    else if (propio(l)) di("invalido", "Se firma a sí mismo", "Ninguna CA responde de él. Los navegadores lo rechazan, salvo que se instale en cada equipo.", "cadena-de-confianza");

    if (esDeWeb(l)) {
      if (!l.nombres.length) di("invalido", "No incluye nombres en el SAN", "Los navegadores no comprueban el CN, así que lo rechazarán aunque sea correcto.", "dentro-de-un-certificado");
      const tope = maximo(l);
      if (esPublico(l) && tope && l.hasta.getTime() - l.desde.getTime() > tope * DIA) di("invalido", "Supera la duración máxima", `Dura ${dias(dura(l))}, y el máximo para una web pública era de ${tope} cuando se emitió.`, "renovar-sin-manos");
      if (!propio(l) && !l.registros.length) di("duda", "No está en los registros públicos", "Si es de una web pública, muchos navegadores lo rechazarán. En la CA de una empresa es lo habitual.", "certificados-a-la-vista");
    }
    if (!propio(l) && !l.listas.length && !l.ocsp.length) {
      if (dura(l) <= 10) di("valido", "No indica dónde consultar su revocación", "No es un problema: su duración es tan corta que caduca antes de que la revocación tenga efecto.", "renovar-sin-manos");
      else di("duda", "No indica dónde consultar su revocación", "Si se compromete la clave, quien lo reciba no podrá saberlo.", "anular-un-certificado");
    }
    if (l.diceCualificado) di("duda", "Indica que es cualificado", "Lo declara el propio certificado. Para confirmarlo, busca al emisor en la lista de confianza de su país.", "firmas-con-valor-legal");
  }

  const con = resumenDe(l.firma);
  if (con === "SHA-1" || con === "MD5") {
    if (raiz) di("valido", `Está firmado con ${con}`, "En una raíz no es relevante: se confía en ella porque está instalada, no por su firma.", "elegir-algoritmo");
    else di("invalido", `Está firmado con ${con}`, "Se pueden crear dos documentos con la misma huella, así que la firma ya no es fiable.", "elegir-algoritmo");
  }
  if (/^RSA/.test(l.clave.tipo) && l.clave.bits < 2048) di("invalido", `La clave es de ${l.clave.bits} bits`, "El mínimo para RSA es de 2048 bits.", "elegir-algoritmo");

  const orden = ["invalido", "duda", "valido"];
  return salen.sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo));
}

const usosDeClave: Record<string, string> = {
  "Digital Signature": "Firmar",
  "Non Repudiation": "Firmar con no repudio",
  "Key Encipherment": "Cifrar claves",
  "Data Encipherment": "Cifrar datos",
  "Key Agreement": "Acordar claves",
  "Certificate Sign": "Firmar certificados",
  "CRL Sign": "Firmar listas de revocación",
};
const usos: Record<string, string> = {
  [WEB]: "Identificar webs",
  "TLS Web Client Authentication": "Identificar clientes",
  "Code Signing": "Firmar programas",
  "E-mail Protection": "Firmar y cifrar correo",
  "Time Stamping": "Poner sellos de tiempo",
  "OCSP Signing": "Firmar respuestas OCSP",
  "Any Extended Key Usage": "Cualquier uso",
  "Microsoft Smartcard Login": "Iniciar sesión en Windows con tarjeta",
};
const politicas: Record<string, string> = {
  "2.23.140.1.2.1": "El control del dominio (DV)",
  "2.23.140.1.2.2": "El dominio y la organización (OV)",
  "2.23.140.1.2.3": "El dominio y la persona (IV)",
  "2.23.140.1.1": "El dominio y la organización, con validación extendida (EV)",
  "2.23.140.1.4.1": "La identidad de quien firma los programas",
  "X509v3 Any Policy": "Cualquier política",
};
const recorta = (cosas: string[], tope = 8) => (cosas.length > tope + 1 ? [...cosas.slice(0, tope), `y ${cosas.length - tope} más`] : cosas);

/** Campo por campo, en el orden en que conviene leerlo. */
export function campos(l: Leido): Campo[] {
  const salen: (Campo | false)[] = [
    {
      titulo: l.solicitud ? "Titular solicitado" : "Titular",
      enOpenssl: "Subject",
      valor: [l.sujeto || "Vacío"],
      texto: l.solicitud
        ? "Lo ha escrito el solicitante. La CA decide si lo incluye en el certificado."
        : l.esCA
          ? "Es el nombre de la CA. Los certificados que firme lo incluirán como emisor."
          : esDeWeb(l)
            ? "El nombre es el valor de CN. En una web el navegador no lo comprueba: utiliza la lista de nombres del SAN."
            : "El nombre es el valor de CN.",
    },
    l.nombres.length > 0 && {
      titulo: l.solicitud ? "Nombres solicitados" : "Nombres para los que es válido",
      enOpenssl: "Subject Alternative Name",
      valor: recorta(l.nombres),
      texto: `Debe incluir el nombre con el que se accede.${l.nombres.some((n) => n.startsWith("*.")) ? " El asterisco sustituye a un solo nivel del nombre." : ""}`,
    },
    !l.solicitud && {
      titulo: "Emisor",
      enOpenssl: "Issuer",
      valor: [l.emisor],
      texto: propio(l) ? "Coincide con el titular: se ha firmado a sí mismo." : "Es la CA que responde de los datos del certificado. Debes confiar en ella o en quien la haya firmado.",
    },
    !l.solicitud && {
      titulo: "Periodo de validez",
      enOpenssl: "Validity",
      valor: [`Del ${fecha(l.desde)} al ${fecha(l.hasta)}`],
      texto: `Dura ${plazo(dura(l))}.${esDeWeb(l) && esPublico(l) && maximo(l) ? ` Cuando se emitió, el máximo para una web pública era de ${maximo(l)}.` : ""} Se compara con el reloj del equipo.`,
    },
    {
      titulo: "Clave pública",
      enOpenssl: "Subject Public Key Info",
      valor: [[l.clave.tipo, l.clave.bits && !/^(Ed|ML|SLH)/.test(l.clave.tipo) ? `${l.clave.bits} bits` : "", l.clave.curva ?? ""].filter(Boolean).join(", ")],
      texto: /^(ML-DSA|SLH-DSA)/.test(l.clave.tipo) ? "Es un algoritmo poscuántico, todavía poco frecuente." : "Es la parte que se puede difundir. La clave privada no está en el certificado: la conserva el titular.",
    },
    l.esCA !== undefined && {
      titulo: "Puede firmar otros certificados",
      enOpenssl: "Basic Constraints",
      valor: [l.esCA ? "Sí" : "No"],
      texto: !l.esCA
        ? "Es el valor correcto para cualquier certificado que no sea de una CA."
        : l.limite === undefined
          ? "Es una CA, sin límite de CA subordinadas."
          : l.limite === 0
            ? "Es una CA, pero no puede tener otras subordinadas."
            : `Es una CA y admite ${l.limite === 1 ? "un nivel" : `${l.limite} niveles`} de CA subordinadas.`,
    },
    l.usosDeClave.length > 0 && {
      titulo: "Usos de la clave",
      enOpenssl: "Key Usage",
      valor: l.usosDeClave.map((u) => usosDeClave[u] ?? u),
      texto: "Son las operaciones permitidas. Cualquier otro uso se rechaza.",
    },
    l.usos.length > 0 && {
      titulo: "Finalidad",
      enOpenssl: "Extended Key Usage",
      valor: l.usos.map((u) => usos[u] ?? u),
      texto: l.usos.includes(WEB) ? "Sin «identificar webs», un navegador no lo aceptaría." : "No es válido para una web, porque no incluye el uso «identificar webs».",
    },
    l.politicas.length > 0 && {
      titulo: "Datos comprobados por la CA",
      enOpenssl: "Certificate Policies",
      valor: l.politicas.map((p) => politicas[p] ?? p),
      texto: "Cada número identifica una política. Los que no se traducen son propios de esa CA, que los describe en su web.",
    },
    (l.ocsp.length > 0 || l.listas.length > 0) && {
      titulo: "Consulta de revocación",
      enOpenssl: "CRL Distribution Points, OCSP",
      valor: recorta([...l.listas.map((u) => `Lista: ${u}`), ...l.ocsp.map((u) => `OCSP: ${u}`)], 4),
      texto: "Indica dónde consultarla, pero no garantiza que el cliente lo haga.",
    },
    l.deQuienFirma.length > 0 && {
      titulo: "Certificado del emisor",
      enOpenssl: "CA Issuers",
      valor: l.deQuienFirma,
      texto: "Algunos navegadores lo utilizan para obtener la intermedia que el servidor no ha enviado. Otros programas no lo hacen.",
    },
    l.registros.length > 0 && {
      titulo: "Registros públicos",
      enOpenssl: "CT Precertificate SCTs",
      valor: [`${l.registros.length}, desde el ${fecha(l.registros[0])}`],
      texto: "Cada registro se compromete a incluirlo y lo acredita con su firma. Cualquiera puede consultarlo.",
    },
    !l.solicitud && {
      titulo: "Número de serie",
      enOpenssl: "Serial Number",
      valor: [l.serie],
      texto: "Lo asigna la CA. Es el dato que figura en la lista de revocación si se revoca.",
    },
    {
      titulo: "Algoritmo de firma",
      enOpenssl: "Signature Algorithm",
      valor: [firmado(l.firma)],
      texto: l.solicitud ? "Firma el solicitante, con su propia clave." : propio(l) ? "Se firma con su propia clave." : "Corresponde a la clave de la CA, no a la de este certificado. Pueden ser de tipos distintos.",
    },
    !l.solicitud && {
      titulo: "Huella SHA-256",
      enOpenssl: "Fingerprint",
      valor: [l.huella],
      texto: "No está incluida en el certificado: se calcula. Permite comparar dos certificados sin revisar cada campo.",
    },
    l.otras.length > 0 && {
      titulo: "Otras extensiones",
      enOpenssl: "X509v3 extensions",
      valor: l.otras.map((o) => o.replace("X509v3 ", "")),
      texto: "El certificado incluye también estas extensiones. Puedes verlas en la terminal con -text.",
    },
  ];
  return salen.filter((c) => c !== false);
}

/** Lo que se sabe de la cadena, en frases. */
export function cuentaCadena({ leidos, cadena }: Lectura): Aviso[] {
  const salen: Aviso[] = [];
  const yaDicho = new Set<string>();
  leidos.forEach((l, i) => {
    const { propio, firma, encaja, porque } = cadena[i];
    if (l.solicitud) return;
    const quien = llama(l.emisor);
    if (propio) {
      if (!encaja) salen.push({ tipo: "invalido", titulo: nombreDe(l), texto: `Indica que se firma a sí mismo, pero no es cierto. ${porque ?? ""}`.trim() });
      else if (leidos.length > 1) salen.push({ tipo: "duda", titulo: nombreDe(l), texto: "Es la raíz, el final de la cadena. Solo es válida si está instalada en el equipo que comprueba." });
    } else if (firma !== undefined) {
      salen.push(encaja ? { tipo: "valido", titulo: nombreDe(l), texto: `Lo firma «${quien}», y la firma es correcta.` } : { tipo: "invalido", titulo: nombreDe(l), texto: `Indica que lo firma «${quien}». ${porque}` });
    } else if (!yaDicho.has(l.emisor)) {
      yaDicho.add(l.emisor);
      salen.push({
        tipo: "duda",
        titulo: nombreDe(l),
        texto: l.esCA ? `Lo firma «${quien}», que no está en la lista. Suele ser la raíz, que cada equipo ya tiene instalada.` : `Lo firma «${quien}», que no está en la lista. Añade también su certificado para comprobar la firma.`,
      });
    }
  });
  return salen;
}

// ---------- Uno de ejemplo ----------

/** Una web y su intermedia recién hechas, tal como las enviaría un servidor. */
export async function ejemplo(ejecuta: Ejecuta, hoy = new Date()): Promise<string> {
  const archivos: Archivos = new Map([["c", "[req]\ndistinguished_name=dn\n[dn]\n"]]);
  const dia = (n: number) => new Date(Math.floor(hoy.getTime() / DIA + n) * DIA - (n > 0 ? 1000 : 0)).toISOString().replace(/\.\d+|[-:T]/g, "");
  const crea = async (id: string, quien: string, desde: number, hasta: number, firma: string, ...extensiones: string[]) => {
    const { estado, texto } = await ejecuta(
      [
        ...["req", "-x509", "-utf8", "-config", "c", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-noenc", "-keyout", `${id}.key`, "-out", `${id}.pem`],
        ...["-subj", quien, "-not_before", dia(desde), "-not_after", dia(hasta)],
        ...(firma ? ["-CA", `${firma}.pem`, "-CAkey", `${firma}.key`] : []),
        ...extensiones.flatMap((e) => ["-addext", e]),
      ],
      archivos,
    );
    if (estado !== 0) throw new Error(texto);
  };
  const deCA = "keyUsage=critical,keyCertSign,cRLSign";
  await crea("raiz", "/O=CA de Ejemplo/CN=Raíz de Ejemplo", -900, 6400, "", "basicConstraints=critical,CA:TRUE", deCA);
  await crea("media", "/O=CA de Ejemplo/CN=Intermedia de Ejemplo", -300, 1500, "raiz", "basicConstraints=critical,CA:TRUE,pathlen:0", deCA, "crlDistributionPoints=URI:http://ca.example/raiz.crl");
  await crea(
    ...(["web", "/CN=tienda.example", -20, 70, "media", "basicConstraints=critical,CA:FALSE", "keyUsage=critical,digitalSignature"] as const),
    ...["extendedKeyUsage=serverAuth", "subjectAltName=DNS:tienda.example,DNS:*.tienda.example", "certificatePolicies=2.23.140.1.2.1"],
    ...["crlDistributionPoints=URI:http://ca.example/intermedia.crl", "authorityInfoAccess=OCSP;URI:http://ocsp.ca.example,caIssuers;URI:http://ca.example/intermedia.cer"],
  );
  const pem = (id: string) => {
    const contenido = archivos.get(`${id}.pem`)!;
    return typeof contenido === "string" ? contenido : letras.decode(contenido);
  };
  return pem("web") + pem("media");
}
