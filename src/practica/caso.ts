// Genera los casos de «¿Es válido este certificado?». Un caso es una cadena correcta a la que se
// le mete un solo fallo, o ninguno. Todo sale del código, así que el mismo código da el mismo caso
// en cualquier navegador. Si cambias el orden de las tiradas, cambian los casos ya compartidos.

export const motivos = {
  plazo: "Está fuera de plazo",
  nombre: "Es para otro nombre",
  raiz: "La raíz no es de confianza",
  intermedia: "Falta un certificado intermedio",
  firma: "Una firma no es correcta",
  ca: "Lo firma quien no es una CA",
  uso: "No sirve para webs",
  revocado: "Está revocado",
} as const;
export type Motivo = keyof typeof motivos;
export type Respuesta = Motivo | "valido";

export const usos = {
  serverAuth: "identificar webs",
  clientAuth: "identificar usuarios",
  emailProtection: "firmar correo",
  codeSigning: "firmar programas",
} as const;
export type Uso = keyof typeof usos;

export interface Certificado {
  id: string;
  nombre: string;
  /** Identificador de quien lo firma. En una raíz, el suyo. */
  emisor: string;
  desde: Date;
  hasta: Date;
  serie: string;
  esCA: boolean;
  /** Solo en los certificados de web */
  nombres?: string[];
  usos?: Uso[];
  /** Caducidad que tenía al firmarlo, si alguien la ha cambiado después */
  hastaOriginal?: Date;
}

export interface Caso {
  codigo: string;
  respuesta: Respuesta;
  /** Forma concreta del fallo */
  variante: string;
  hoy: Date;
  sitio: string;
  web: Certificado;
  /** Lo que envía la web, empezando por su certificado */
  enviados: Certificado[];
  /** Raíces instaladas en el equipo */
  raices: Certificado[];
  revocados?: { emisor: string; series: { serie: string; fecha: Date }[] };
  /** Todos los certificados que existen, también los que no se ven. Cada uno va detrás de quien lo firma. */
  todos: Certificado[];
}

// Sin vocales, para que no salgan palabras, ni caracteres que se confundan al dictarlos.
const ALFABETO = "23456789BCDFGHJKMNPQRSTVWXYZ";
const LARGO = 4;

export const codigoAlAzar = () =>
  Array.from({ length: LARGO }, () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)]).join("");

/** Devuelve el código bien escrito, o undefined si no puede ser uno. */
export function leeCodigo(texto: string | null) {
  const codigo = (texto ?? "").trim().toUpperCase();
  return codigo.length === LARGO && [...codigo].every((c) => ALFABETO.includes(c)) ? codigo : undefined;
}

const DIA = 86_400_000;
const suma = (fecha: Date, dias: number) => new Date(fecha.getTime() + dias * DIA);
/** Los certificados empiezan a las 00:00:00 y acaban a las 23:59:59, siempre en UTC. */
const plazo = (primero: Date, dias: number) => {
  const desde = new Date(Math.floor(primero.getTime() / DIA) * DIA);
  return { desde, hasta: new Date(desde.getTime() + dias * DIA - 1000) };
};

/** Números al azar que dependen solo del código (FNV-1a para la semilla y mulberry32). */
function dado(codigo: string) {
  let a = 0x811c9dc5;
  for (const c of codigo) a = Math.imul(a ^ c.charCodeAt(0), 0x01000193);
  const tira = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const entero = (min: number, max: number) => min + Math.floor(tira() * (max - min + 1));
  const elige = <T>(lista: readonly T[]) => lista[entero(0, lista.length - 1)];
  const baraja = <T>(lista: readonly T[]) => {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = entero(0, i);
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  };
  const serie = () =>
    [entero(0x10, 0x7f), ...Array.from({ length: 7 }, () => entero(0, 0xff))]
      .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
      .join(":");
  return { entero, elige, baraja, serie };
}

const MARCAS = ["Faro", "Alameda", "Cantil", "Olmeda", "Tejera", "Boreal", "Jara"];
const SITIOS = ["tienda", "biblioteca", "museo", "entradas", "radio", "taller", "viajes", "recetas"].map((s) => `${s}.example`);

/** Formas de cada fallo. Cambian lo que hay que mirar, no solo los nombres y las fechas. */
export const variantes: Record<Respuesta, readonly string[]> = {
  valido: ["normal"],
  plazo: ["caducado", "futuro", "emisora"],
  nombre: ["otro", "www", "comodin-sin-nada", "comodin-dos-niveles", "nombre-comun"],
  raiz: ["desconocida", "enviada", "propia"],
  intermedia: ["ninguna", "otra", "solo-raiz"],
  firma: ["web", "emisora"],
  ca: ["otra-web"],
  uso: ["clientAuth", "emailProtection", "codeSigning"],
  revocado: ["web"],
};
// Uno de cada cinco casos es válido; el resto se reparte entre los ocho fallos.
const RESPUESTAS: Respuesta[] = ["valido", "valido", ...(Object.keys(motivos) as Motivo[])];

export function creaCaso(codigo: string): Caso {
  const { entero, elige, baraja, serie } = dado(codigo);
  const respuesta = elige(RESPUESTAS);
  const variante = elige(variantes[respuesta]);
  const es = (r: Respuesta, v?: string) => respuesta === r && (!v || variante === v);

  const hoy = new Date(Date.UTC(2026, 3, 1, 12) + entero(0, 900) * DIA);
  const [marca, ...otrasMarcas] = baraja(MARCAS);
  const [dominio, otroDominio, tercerDominio] = baraja(SITIOS);

  const creaRaiz = (id: string, m: string): Certificado => ({
    id,
    nombre: `${m} CA ${entero(1, 4)}`,
    emisor: id,
    ...plazo(suma(hoy, -365 * entero(3, 9) - entero(0, 300)), 365 * 20),
    serie: serie(),
    esCA: true,
  });
  const raiz = creaRaiz("raiz", marca);
  const otras = otrasMarcas.slice(0, 3).map((m, i) => creaRaiz(`otra${i + 1}`, m));

  const numero = entero(2, 7);
  const creaEmisora = (id: string, n: number): Certificado => ({
    id,
    nombre: `${marca} Web ${n}`,
    emisor: raiz.id,
    ...plazo(suma(hoy, -entero(200, 900)), 365 * 5),
    serie: serie(),
    esCA: true,
  });
  const emisora = creaEmisora("emisora", numero);

  // Nombres correctos, escritos de varias maneras
  let sitio = elige([dominio, `www.${dominio}`, `cuenta.${dominio}`]);
  let nombres = [sitio];
  const forma = entero(0, 3);
  if (forma === 1) nombres = baraja([sitio, ...[dominio, `www.${dominio}`, `ayuda.${dominio}`].filter((n) => n !== sitio)]);
  if (forma === 2) nombres = [dominio, `*.${dominio}`];
  let nombre = forma === 3 ? `web${entero(1, 9)}.${otroDominio}` : nombres[0];

  if (es("nombre")) {
    nombre = dominio;
    if (variante === "otro") nombres = [otroDominio, `www.${otroDominio}`];
    if (variante === "www") [sitio, nombres] = [dominio, [`www.${dominio}`, `cuenta.${dominio}`]];
    if (variante === "comodin-sin-nada") [sitio, nombres] = [dominio, [`*.${dominio}`]];
    if (variante === "comodin-dos-niveles") [sitio, nombres] = [`pagos.cuenta.${dominio}`, [dominio, `*.${dominio}`]];
    if (variante === "nombre-comun") nombres = [`www.${otroDominio}`, otroDominio];
    nombre = variante === "nombre-comun" ? sitio : nombres[0];
  }

  // Los certificados de web duran 90 días. Aquí llevan usados entre 5 y 87.
  const web: Certificado = {
    id: "web",
    nombre,
    emisor: emisora.id,
    ...plazo(suma(hoy, -entero(5, 87)), 90),
    serie: serie(),
    esCA: false,
    nombres,
    usos: entero(0, 3) ? ["serverAuth"] : ["serverAuth", "clientAuth"],
  };

  let enviados = [web, emisora];
  let raices = [raiz, otras[0], otras[1]];
  const todos = [raiz, ...otras, emisora];

  if (es("plazo", "caducado")) Object.assign(web, plazo(suma(hoy, -90 - entero(0, 20)), 90));
  if (es("plazo", "futuro")) Object.assign(web, plazo(suma(hoy, entero(1, 12)), 90));
  if (es("plazo", "emisora")) Object.assign(emisora, plazo(suma(hoy, -365 * 5 - entero(0, 4)), 365 * 5));

  if (es("intermedia")) {
    enviados = [web];
    if (variante === "solo-raiz") enviados.push(raiz);
    if (variante === "otra") {
      const hermana = creaEmisora("hermana", numero + 1);
      enviados.push(hermana);
      todos.push(hermana);
    }
  } else if (es("raiz")) {
    raices = otras;
    if (variante === "enviada") enviados.push(raiz);
    if (variante === "propia") {
      Object.assign(web, { emisor: web.id, esCA: true });
      enviados = [web];
    }
  } else if (es("ca")) {
    const ajeno: Certificado = {
      ...web,
      id: "ajeno",
      nombre: tercerDominio,
      ...plazo(suma(hoy, -entero(5, 80)), 90),
      serie: serie(),
      nombres: [tercerDominio, `www.${tercerDominio}`],
      usos: ["serverAuth"],
    };
    web.emisor = ajeno.id;
    enviados = [web, ajeno, emisora];
    todos.push(ajeno);
  } else if (!entero(0, 3)) {
    // Enviar también la raíz sobra, pero no es un fallo
    enviados.push(raiz);
  }

  if (es("firma")) {
    // Alguien ha alargado el plazo sin volver a firmar
    const tocado = variante === "web" ? web : emisora;
    tocado.hastaOriginal = tocado.hasta;
    tocado.hasta = suma(tocado.hasta, 365);
  }
  if (es("uso")) web.usos = [variante as Uso];

  const series = Array.from({ length: entero(2, 3) }, () => ({ serie: serie(), fecha: suma(hoy, -entero(3, 60)) }));
  if (es("revocado")) {
    const usados = Math.floor((hoy.getTime() - web.desde.getTime()) / DIA);
    series.push({ serie: web.serie, fecha: suma(hoy, -entero(1, usados - 2)) });
  }

  return {
    codigo,
    respuesta,
    variante,
    hoy,
    sitio,
    web,
    enviados,
    raices: baraja(raices),
    revocados: es("raiz", "propia") ? undefined : { emisor: emisora.id, series: baraja(series) },
    todos: [...todos, web],
  };
}

/** Elige el código del próximo caso. Salen más los motivos con menos aciertos seguidos (de 0 a 3). */
export function siguienteCodigo(aciertos: Partial<Record<Respuesta, number>>) {
  const bolsa = RESPUESTAS.flatMap((r) => Array<Respuesta>(4 - (aciertos[r] ?? 0)).fill(r));
  const buscada = bolsa[Math.floor(Math.random() * bolsa.length)];
  let codigo;
  do codigo = codigoAlAzar();
  while (creaCaso(codigo).respuesta !== buscada);
  return codigo;
}
