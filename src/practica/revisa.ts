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
    if (!fuera) return bien(`Hoy, ${fecha(hoy)}, todo está en plazo. El certificado de la web es válido hasta el ${fecha(web.hasta)}.`);
    if (hoy < fuera.desde)
      return mal(`El certificado de la web no es válido hasta el ${fecha(fuera.desde)}. Faltan ${dias(hoy, fuera.desde)}.`);
    const hace = `caducó el ${fecha(fuera.hasta)}, hace ${dias(fuera.hasta, hoy)}`;
    return fuera === web
      ? mal(`El certificado de la web ${hace}.`)
      : mal(`El de la web está en plazo, pero el de «${fuera.nombre}», que lo firma, ${hace}. Toda la cadena debe estar en plazo.`);
  };

  const nombre = () => {
    const nombres = web.nombres!;
    const valido = nombres.find((n) => cubre(n, sitio));
    const comodin = nombres.find((n) => n.startsWith("*."));
    if (valido) {
      const porque = valido === sitio ? "aparece entre los nombres del certificado" : `lo cubre «${valido}», porque el asterisco sustituye a un nivel del nombre`;
      const comun = cubre(web.nombre, sitio) || nombres.includes(web.nombre) ? "" : ` El nombre común, «${web.nombre}», es otro, pero ese campo ya no se comprueba.`;
      return bien(`Visitas «${sitio}» y ${porque}.${comun}`);
    }
    if (web.nombre === sitio)
      return mal(`El nombre común es «${sitio}», pero ese campo ya no se comprueba. Se utilizan los nombres alternativos, que solo incluyen ${comillas(nombres)}.`);
    if (comodin?.slice(2) === sitio)
      return mal(`«${comodin}» no cubre «${sitio}». El asterisco sustituye a un nivel del nombre, y en este caso no hay ninguno.`);
    if (comodin && sitio.endsWith(comodin.slice(1)))
      return mal(`«${comodin}» no cubre «${sitio}». El asterisco sustituye a un solo nivel del nombre, y en este caso hay dos.`);
    return mal(`Visitas «${sitio}» y el certificado solo es válido para ${comillas(nombres)}. Debe incluir el nombre exacto.`);
  };

  const raiz = () => {
    if (raices.includes(ultimo)) return bien(`La cadena termina en «${ultimo.nombre}», que ya está en tu equipo.`);
    if (propia) return mal("El certificado se firma a sí mismo y no está entre tus raíces. Cualquiera puede crear uno igual.");
    if (faltaIntermedia)
      return duda(`No se puede completar la cadena, porque falta «${faltaIntermedia.nombre}». Con ese certificado, terminaría en «${nombreDe(caso, faltaIntermedia.emisor)}», que sí está en tu equipo.`);
    return ausente
      ? mal(`La cadena termina en «${ausente.nombre}», y esa raíz no está en tu equipo.`)
      : mal(`La cadena termina en «${ultimo.nombre}», y esa raíz no está en tu equipo. Que la envíe la propia web no aporta garantías: cualquiera puede crear una y enviarla.`);
  };

  const intermedia = () => {
    if (propia) return bien("En este caso no hay intermedias: el certificado se firma a sí mismo.");
    if (!faltaIntermedia) return bien(`No falta ninguna: la web envía «${emisora}», que es quien firma su certificado${ausente ? ". Falta la raíz en tu equipo" : ""}.`);
    const otra = enviados[1];
    const envia = !otra
      ? ""
      : otra.emisor === otra.id
        ? ` La web envía «${otra.nombre}», la raíz, que ya estaba en tu equipo y no era necesaria.`
        : ` La web envía «${otra.nombre}», que es de la misma CA, pero no es quien firma.`;
    return mal(`El certificado de la web lo firma «${faltaIntermedia.nombre}», cuyo certificado no se ha enviado.${envia}`);
  };

  const firma = () => {
    const tocado = cadena.find((c) => c.hastaOriginal);
    return tocado
      ? mal(`La firma del certificado de «${tocado.nombre}» no se corresponde con su contenido. Se ha modificado después de firmarlo, en este caso para retrasar la fecha de caducidad.`)
      : bien("Todas las firmas que se pueden comprobar son correctas.");
  };

  const ca = () => {
    if (propia) return bien("Se firma a sí mismo e indica que es una CA. No es suficiente para confiar en él.");
    if (!firmaDeLaWeb) return duda(`No se puede saber si «${emisora}» es una CA, porque falta su certificado.`);
    return firmaDeLaWeb.esCA
      ? bien(`«${emisora}», que firma el certificado de la web, es una CA.`)
      : mal(`El certificado de la web lo firma «${emisora}», que no es una CA, sino otra web. Si se aceptara, cualquier web podría emitir certificados para las demás.`);
  };

  const uso = () =>
    web.usos!.includes("serverAuth")
      ? bien("Entre sus usos figura identificar webs.")
      : mal(`Solo es válido para ${lista(web.usos!.map((u) => usos[u]))}. Una web necesita el uso «identificar webs».`);

  const revocado = () => {
    if (!revocados) return duda("No hay ninguna lista de revocación, porque ninguna CA responde de este certificado.");
    const lista = `la lista de «${nombreDe(caso, revocados.emisor)}»`;
    const revocado = revocados.series.find(({ serie }) => serie === web.serie);
    if (revocado) return mal(`Su número de serie está en ${lista} desde el ${fecha(revocado.fecha)}. La CA lo revocó antes de que caducara.`);
    if (revocados.emisor !== web.emisor) return duda(`Solo tienes ${lista}, que no es quien firma este certificado.`);
    if (!firmaDeLaWeb) return duda(`Su número de serie no está en ${lista}, pero sin el certificado de esa CA no puedes comprobar que la lista sea suya.`);
    return bien(`Su número de serie no está en ${lista}.`);
  };

  return { plazo: plazo(), nombre: nombre(), raiz: raiz(), intermedia: intermedia(), firma: firma(), ca: ca(), uso: uso(), revocado: revocado() };
}

/** Qué hay que hacer en cada caso, dicho a quien lleva la web o a quien la visita. */
export const remedios: Record<Respuesta, string> = {
  valido: "Un certificado válido acredita el nombre de la web, no que su propietario sea de confianza.",
  plazo: "Hay que renovarlo y automatizar la renovación para evitar que se repita. Si todavía no es válido, comprueba antes la hora de tu equipo.",
  nombre: "Hay que solicitar un certificado que incluya el nombre con el que se accede.",
  raiz: "Averigua a quién pertenece esa raíz antes de instalarla. Si la instalas, confiarás en todo lo que firme.",
  intermedia: "Hay que configurar la web para que envíe también la intermedia. Algunos navegadores la obtienen por su cuenta, así que es posible que solo falle en otros programas.",
  firma: "No continúes. Un certificado firmado no se puede modificar: si hay que cambiar un dato, la CA emite otro.",
  ca: "No continúes. El certificado debe solicitarse a una CA.",
  uso: "Hay que solicitar otro certificado con el uso correcto, que no se puede añadir a uno ya firmado.",
  revocado: "No continúes. El responsable de la web debe solicitar otro certificado, con una clave nueva si la anterior se ha filtrado.",
};
