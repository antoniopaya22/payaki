// Las ocho comprobaciones de un caso, cada una con su porqué. Salen de los datos del caso, sin
// mirar qué fallo se le metió: las pruebas comprueban que las dos cosas coinciden.
import type { Tipo } from "../components/Estado.astro";
import { usos, type Caso, type Certificado, type Motivo, type Respuesta } from "./caso.ts";

export interface Comprobacion {
  tipo: Tipo;
  texto: string;
}

const formato = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" });
export const fecha = (f: Date) => formato.format(f);
const dias = (desde: Date, hasta: Date) => {
  const n = Math.max(1, Math.round((hasta.getTime() - desde.getTime()) / 86_400_000));
  return n === 1 ? "1 día" : `${n} días`;
};
export const lista = (cosas: string[]) => new Intl.ListFormat("es-ES").format(cosas);
const comillas = (cosas: string[]) => lista(cosas.map((c) => `«${c}»`));

/** Quien firma un certificado, si lo envía la web o ya está en el equipo. */
export const firmante = ({ enviados, raices }: Caso, c: Certificado) =>
  [...enviados, ...raices].find(({ id }) => id === c.emisor);

export const nombreDe = ({ todos }: Caso, id: string) => todos.find((c) => c.id === id)!.nombre;

/** El asterisco ocupa el sitio de una sola palabra, la primera. */
const cubre = (patron: string, sitio: string) =>
  patron === sitio || (patron.startsWith("*.") && patron.slice(1) === sitio.slice(sitio.indexOf(".")));

export function revisa(caso: Caso): Record<Motivo, Comprobacion> {
  const { web, hoy, sitio, raices, enviados, revocados } = caso;
  const bien = (texto: string): Comprobacion => ({ tipo: "valido", texto });
  const mal = (texto: string): Comprobacion => ({ tipo: "invalido", texto });
  const duda = (texto: string): Comprobacion => ({ tipo: "duda", texto });

  // El camino de firma en firma, hasta una raíz instalada o hasta donde se pueda llegar
  const cadena = [web];
  while (!raices.includes(cadena.at(-1)!)) {
    const siguiente = firmante(caso, cadena.at(-1)!);
    if (!siguiente || cadena.includes(siguiente)) break;
    cadena.push(siguiente);
  }
  const ultimo = cadena.at(-1)!;
  const propia = web.emisor === web.id;
  const emisora = nombreDe(caso, web.emisor);
  const firmaDeLaWeb = firmante(caso, web);
  /** Quien firma el último de la cadena, cuando no aparece por ningún lado */
  const ausente = firmante(caso, ultimo) ? undefined : caso.todos.find((c) => c.id === ultimo.emisor);
  const faltaRaiz = ausente?.emisor === ausente?.id;
  const faltaIntermedia = ausente && !faltaRaiz ? ausente : undefined;

  const plazo = () => {
    const fuera = cadena.find((c) => hoy < c.desde || hoy > c.hasta);
    if (!fuera) return bien(`Hoy, ${fecha(hoy)}, todo está en plazo. El certificado de la web vale hasta el ${fecha(web.hasta)}.`);
    if (hoy < fuera.desde)
      return mal(`El certificado de la web no empieza a valer hasta el ${fecha(fuera.desde)}. Faltan ${dias(hoy, fuera.desde)}.`);
    const hace = `caducó el ${fecha(fuera.hasta)}, hace ${dias(fuera.hasta, hoy)}`;
    return fuera === web
      ? mal(`El certificado de la web ${hace}.`)
      : mal(`El de la web está en plazo, pero el de «${fuera.nombre}», que lo firma, ${hace}. Tiene que valer toda la cadena.`);
  };

  const nombre = () => {
    const nombres = web.nombres!;
    const valido = nombres.find((n) => cubre(n, sitio));
    const comodin = nombres.find((n) => n.startsWith("*."));
    if (valido) {
      const porque = valido === sitio ? "aparece entre los nombres del certificado" : `lo cubre «${valido}», porque el asterisco vale por una palabra`;
      const comun = cubre(web.nombre, sitio) || nombres.includes(web.nombre) ? "" : ` El nombre común, «${web.nombre}», es otro, pero ese campo ya no se mira.`;
      return bien(`Visitas «${sitio}» y ${porque}.${comun}`);
    }
    if (web.nombre === sitio)
      return mal(`El nombre común sí es «${sitio}», pero ese campo ya no se mira. Cuentan los nombres alternativos, y ahí solo está ${comillas(nombres)}.`);
    if (comodin?.slice(2) === sitio)
      return mal(`«${comodin}» no cubre «${sitio}». El asterisco vale por una palabra, y aquí delante no hay ninguna.`);
    if (comodin && sitio.endsWith(comodin.slice(1)))
      return mal(`«${comodin}» no cubre «${sitio}». El asterisco vale por una sola palabra, y aquí hay dos.`);
    return mal(`Visitas «${sitio}» y el certificado solo vale para ${comillas(nombres)}. Tiene que aparecer el nombre exacto.`);
  };

  const raiz = () => {
    if (raices.includes(ultimo)) return bien(`La cadena acaba en «${ultimo.nombre}», que ya está en tu equipo.`);
    if (propia) return mal("El certificado se firma a sí mismo y no está entre tus raíces. Cualquiera puede crear uno igual.");
    if (faltaIntermedia)
      return duda(`No se puede llegar, porque falta «${faltaIntermedia.nombre}». Con ese certificado, la cadena acabaría en «${nombreDe(caso, faltaIntermedia.emisor)}», que sí está en tu equipo.`);
    return ausente
      ? mal(`La cadena acaba en «${ausente.nombre}», y esa raíz no está en tu equipo.`)
      : mal(`La cadena acaba en «${ultimo.nombre}», y esa raíz no está en tu equipo. Que la envíe la propia web no cuenta: cualquiera puede crear una y enviarla.`);
  };

  const intermedia = () => {
    if (propia) return bien("Aquí no hay intermedias: el certificado se firma a sí mismo.");
    if (!faltaIntermedia) return bien(`No falta ninguna: la web envía «${emisora}», que es quien firma su certificado${ausente ? ". Lo que no tienes es la raíz" : ""}.`);
    const otra = enviados[1];
    const envia = !otra
      ? ""
      : otra.emisor === otra.id
        ? ` La web envía «${otra.nombre}», la raíz, que ya tenías y no hacía falta.`
        : ` La web envía «${otra.nombre}», que es de la misma CA, pero no es quien firma.`;
    return mal(`El certificado de la web lo firma «${faltaIntermedia.nombre}», y nadie te ha dado el suyo.${envia}`);
  };

  const firma = () => {
    const tocado = cadena.find((c) => c.hastaOriginal);
    return tocado
      ? mal(`La firma del certificado de «${tocado.nombre}» no encaja con su contenido. Lo han cambiado después de firmarlo: aquí, para que parezca que caduca más tarde.`)
      : bien("Encajan todas las firmas que se pueden comprobar.");
  };

  const ca = () => {
    if (propia) return bien("Se firma a sí mismo y dice ser una CA. Eso no basta para fiarse de él.");
    if (!firmaDeLaWeb) return duda(`No se puede saber si «${emisora}» es una CA, porque falta su certificado.`);
    return firmaDeLaWeb.esCA
      ? bien(`«${emisora}», que firma el certificado de la web, es una CA.`)
      : mal(`El certificado de la web lo firma «${emisora}», que no es una CA: es otra web. Si eso valiera, cualquier web podría crear certificados para las demás.`);
  };

  const uso = () =>
    web.usos!.includes("serverAuth")
      ? bien("Entre sus usos está identificar webs.")
      : mal(`Solo sirve para ${lista(web.usos!.map((u) => usos[u]))}. A una web le hace falta el uso de identificar webs.`);

  const revocado = () => {
    if (!revocados) return duda("No hay ninguna lista de revocación, porque ninguna CA responde de este certificado.");
    const lista = `la lista de «${nombreDe(caso, revocados.emisor)}»`;
    const anulado = revocados.series.find(({ serie }) => serie === web.serie);
    if (anulado) return mal(`Su número de serie está en ${lista} desde el ${fecha(anulado.fecha)}. La CA lo anuló antes de que caducara.`);
    if (revocados.emisor !== web.emisor) return duda(`Solo tienes ${lista}, que no es quien firma este certificado.`);
    if (!firmaDeLaWeb) return duda(`Su número de serie no está en ${lista}, pero sin el certificado de esa CA no puedes comprobar que la lista sea suya.`);
    return bien(`Su número de serie no está en ${lista}.`);
  };

  return { plazo: plazo(), nombre: nombre(), raiz: raiz(), intermedia: intermedia(), firma: firma(), ca: ca(), uso: uso(), revocado: revocado() };
}

/** Qué hay que hacer en cada caso, dicho a quien lleva la web o a quien la visita. */
export const remedios: Record<Respuesta, string> = {
  valido: "Que sea válido significa que hablas con ese nombre, no que quien hay detrás sea honrado.",
  plazo: "Hay que renovarlo, y automatizar la renovación para que no vuelva a pasar. Si aún no vale, mira antes si el reloj de tu equipo va bien.",
  nombre: "Hay que pedir un certificado que incluya el nombre por el que se entra.",
  raiz: "Averigua de quién es esa raíz antes de pensar en instalarla. Si la instalas, te fiarás de todo lo que firme.",
  intermedia: "Hay que configurar la web para que envíe también la intermedia. Algunos navegadores la buscan por su cuenta, así que puede fallar solo en otros programas.",
  firma: "No sigas adelante. Un certificado no se corrige a mano: si hay que cambiar algo, la CA emite otro.",
  ca: "No sigas adelante. Hay que pedir el certificado a una CA.",
  uso: "Hay que pedir otro certificado con el uso correcto. El uso no se puede añadir a uno ya firmado.",
  revocado: "No sigas adelante. Quien lleva la web tiene que pedir otro certificado, con una clave nueva si la anterior se filtró.",
};
