// Dibuja la PKI que hay en una carpeta: quién firma a quién y qué clave corresponde a cada certificado.
// Lo deduce de los archivos con OpenSSL, no de sus nombres.
import type { Archivos } from "./consola.ts";
import type { Ejecuta } from "./openssl.ts";

/** Cómo es la firma de un certificado. `ausente`: quien lo firma no está en la carpeta. */
export type Firma = "propia" | "bien" | "mal" | "sin-permiso" | "ausente";

export interface Nodo {
  tipo: "certificado" | "solicitud" | "clave";
  nombre: string;
  esCA: boolean;
  /** Archivos en los que aparece: certificado, clave, solicitud… */
  archivos: string[];
  conClave: boolean;
  /** La clave privada está protegida con contraseña y no se sabe de quién es */
  cerrada?: true;
  firma?: Firma;
  emisor?: string;
  listas: { archivo: string; revocados: number }[];
  hijos: Nodo[];
}

interface Pieza {
  tipo: "certificado" | "solicitud" | "privada" | "publica" | "lista";
  pem: string;
  archivos: string[];
  sujeto: string;
  emisor: string;
  publica: string;
  esCA: boolean;
  revocados: number;
}

const TIPOS: Record<string, Pieza["tipo"]> = { CERTIFICATE: "certificado", "CERTIFICATE REQUEST": "solicitud", "NEW CERTIFICATE REQUEST": "solicitud", "PUBLIC KEY": "publica", "X509 CRL": "lista" };
/** Más que esto no cabe en el panel, y leerlo llevaría demasiado */
const TOPE = 24;

/** Sin `-utf8`, OpenSSL guarda «Raíz» codificado dos veces. Aquí se deshace. */
function conTildes(texto: string) {
  try {
    return /^[\0-\xff]*$/.test(texto) ? new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(texto, (c) => c.charCodeAt(0))) : texto;
  } catch {
    return texto;
  }
}
const nombreDe = (sujeto: string) => conTildes((/(?:^|, )CN ?= ?((?:\\.|[^,+\\])+)/.exec(sujeto)?.[1] ?? sujeto).replace(/\\(.)/g, "$1")).trim() || "Sin nombre";

export class Plano {
  private ejecuta: Ejecuta;
  /** Lo ya leído, para no repetirlo después de cada orden */
  private leidas = new Map<string, Promise<Omit<Pieza, "archivos"> | undefined>>();
  private firmas = new Map<string, Promise<Firma>>();

  constructor(ejecuta: Ejecuta) {
    this.ejecuta = ejecuta;
  }

  async traza(archivos: Archivos): Promise<Nodo[]> {
    const piezas = new Map<string, Pieza>();
    for (const [nombre, contenido] of Object.entries(archivos)) {
      if (contenido.length > 100_000) continue;
      for (const [pem, clase] of new TextDecoder().decode(contenido).matchAll(/-----BEGIN ([A-Z0-9 ]+)-----[^-]+-----END \1-----/g)) {
        const tipo = clase.endsWith("PRIVATE KEY") ? "privada" : TIPOS[clase];
        if (!tipo) continue;
        const ya = piezas.get(pem);
        if (ya) {
          if (!ya.archivos.includes(nombre)) ya.archivos.push(nombre);
          continue;
        }
        if (piezas.size === TOPE) break;
        if (!this.leidas.has(pem)) this.leidas.set(pem, this.lee(tipo, pem));
        const leida = await this.leidas.get(pem);
        if (leida) piezas.set(pem, { ...leida, archivos: [nombre] });
      }
    }
    return this.monta([...piezas.values()]);
  }

  private async lee(tipo: Pieza["tipo"], pem: string): Promise<Omit<Pieza, "archivos"> | undefined> {
    const openssl = (...argumentos: string[]) => this.ejecuta(argumentos, new Map([["a", `${pem}\n`]]));
    const nombres = ["-nameopt", "utf8,sep_comma_plus_space"];
    const { estado, texto } = await {
      certificado: () => openssl("x509", "-in", "a", "-noout", "-subject", "-issuer", "-pubkey", "-ext", "basicConstraints", ...nombres),
      solicitud: () => openssl("req", "-in", "a", "-noout", "-subject", "-pubkey", ...nombres),
      privada: () => openssl("pkey", "-in", "a", "-pubout", "-passin", "pass:"),
      publica: () => openssl("pkey", "-pubin", "-in", "a", "-pubout"),
      lista: () => openssl("crl", "-in", "a", "-noout", "-text", ...nombres),
    }[tipo]();
    // De una clave con contraseña no se sabe nada, pero está. Lo demás, si no se entiende, no se dibuja.
    if (estado !== 0 && tipo !== "privada") return undefined;
    return {
      tipo,
      pem,
      sujeto: /^subject= ?(.*)/m.exec(texto)?.[1].trim() ?? "",
      emisor: /^(?:issuer=|\s+Issuer:) ?(.*)/m.exec(texto)?.[1].trim() ?? "",
      publica: (/-----BEGIN PUBLIC KEY-----([^-]+)/.exec(texto)?.[1] ?? "").replace(/\s/g, ""),
      esCA: /CA:TRUE/.test(texto),
      revocados: texto.match(/Serial Number:/g)?.length ?? 0,
    };
  }

  private compruebaFirma(pieza: Pieza, emisor: Pieza): Promise<Firma> {
    const cual = pieza.pem + emisor.pem;
    const mira = async (): Promise<Firma> => {
      const { texto } = await this.ejecuta(["verify", "-no_check_time", "-partial_chain", "-trusted", "emisor", "a"], new Map([["a", `${pieza.pem}\n`], ["emisor", `${emisor.pem}\n`]]));
      const errores = [...texto.matchAll(/^error (\d+) at/gm)].map(([, n]) => Number(n));
      if (errores.some((n) => [2, 7, 18, 19, 20, 21].includes(n)) && pieza !== emisor) return "mal";
      if (errores.includes(7)) return "mal";
      if (pieza === emisor) return "propia";
      return errores.some((n) => n === 24 || n === 79) ? "sin-permiso" : "bien";
    };
    if (!this.firmas.has(cual)) this.firmas.set(cual, mira());
    return this.firmas.get(cual)!;
  }

  private async monta(piezas: Pieza[]): Promise<Nodo[]> {
    const de = (tipo: Pieza["tipo"]) => piezas.filter((p) => p.tipo === tipo);
    const certificados = de("certificado");
    const puestas = new Set<Pieza>();
    const nodo = (pieza: Pieza, tipo: Nodo["tipo"]): Nodo => {
      const suyas = piezas.filter((p) => p === pieza || (p.publica && p.publica === pieza.publica && p.tipo !== "certificado" && p.tipo !== "lista"));
      for (const p of suyas) puestas.add(p);
      return {
        tipo,
        nombre: pieza.sujeto ? nombreDe(pieza.sujeto) : pieza.archivos[0],
        esCA: pieza.esCA,
        archivos: [...new Set([pieza, ...suyas].flatMap((p) => p.archivos))],
        conClave: suyas.some((p) => p.tipo === "privada"),
        listas: [],
        hijos: [],
      };
    };

    const nodos = new Map(certificados.map((pieza) => [pieza, nodo(pieza, "certificado")]));
    const padres = new Map<Pieza, Pieza>();
    for (const [pieza, suyo] of nodos) {
      suyo.emisor = nombreDe(pieza.emisor);
      suyo.firma = "ausente";
      const candidatos = pieza.sujeto === pieza.emisor ? [pieza, ...certificados.filter((c) => c !== pieza && c.sujeto === pieza.emisor)] : certificados.filter((c) => c.sujeto === pieza.emisor);
      for (const candidato of candidatos) {
        const firma = await this.compruebaFirma(pieza, candidato);
        // Una CA puede tener varios certificados con el mismo nombre y la misma clave. Basta con que valga uno.
        if (suyo.firma === "ausente" || firma !== "mal") suyo.firma = firma;
        if (firma === "mal") continue;
        if (candidato !== pieza) padres.set(pieza, candidato);
        if (firma !== "sin-permiso") break;
      }
    }
    // Dos certificados que se firman el uno al otro no pueden colgar los dos: uno se queda arriba.
    const enCiclo = (pieza: Pieza) => {
      const vistos = new Set([pieza]);
      for (let p = padres.get(pieza); p; p = padres.get(p)) {
        if (p === pieza) return true;
        if (vistos.has(p)) return false;
        vistos.add(p);
      }
      return false;
    };
    const arriba: Nodo[] = [];
    for (const [pieza, suyo] of nodos) {
      if (enCiclo(pieza)) padres.delete(pieza);
      const padre = padres.get(pieza);
      if (padre) nodos.get(padre)!.hijos.push(suyo);
      else arriba.push(suyo);
    }

    for (const lista of de("lista")) {
      const suya = certificados.find((c) => c.sujeto === lista.emisor);
      if (!suya) continue;
      nodos.get(suya)!.listas.push({ archivo: lista.archivos[0], revocados: lista.revocados });
      puestas.add(lista);
    }
    for (const tipo of ["solicitud", "privada", "publica"] as const) {
      for (const pieza of de(tipo)) {
        if (puestas.has(pieza)) continue;
        const suelta = nodo(pieza, tipo === "solicitud" ? "solicitud" : "clave");
        if (tipo === "privada" && !pieza.publica) suelta.cerrada = true;
        arriba.push(suelta);
      }
    }
    // Primero, de donde cuelga algo.
    return arriba.toSorted((a, b) => Number(b.hijos.length > 0) - Number(a.hijos.length > 0) || Number(b.esCA) - Number(a.esCA));
  }
}
