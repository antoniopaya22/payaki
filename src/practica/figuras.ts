// Lo que decide cada figura interactiva de los apartados. Aquí no se dibuja nada: así se puede probar.

/* ---------- Objetivos de seguridad: qué ataque detiene cada protección ---------- */

export type Proteccion = "cifrado" | "huella" | "codigo" | "firma";
export type Ataque = "leer" | "modificar" | "suplantar" | "negar";
interface Resultado {
  evitado: boolean;
  porque: string;
}

export function ataques(puestas: ReadonlySet<Proteccion>): Record<Ataque, Resultado> {
  const [cifrado, huella, codigo, firma] = (["cifrado", "huella", "codigo", "firma"] as const).map((p) => puestas.has(p));
  const evita = (porque: string) => ({ evitado: true, porque });
  const pasa = (porque: string) => ({ evitado: false, porque });
  return {
    leer: cifrado
      ? evita("Solo ve bytes sin sentido: para leerlo hace falta la clave.")
      : pasa(puestas.size ? "Lee el mensaje completo. Lo que has añadido sirve para comprobarlo, no para ocultarlo." : "Lee el mensaje completo."),
    modificar: firma
      ? evita("La firma deja de corresponder al mensaje y Bruno lo rechaza.")
      : codigo
        ? evita("Para calcular el código del mensaje alterado necesitaría la clave que comparten Ana y Bruno.")
        : cifrado
          ? pasa(`Puede alterar bytes sin conocer la clave${huella ? " y volver a calcular la huella" : ""}. Bruno descifra otro importe sin recibir ningún aviso.`)
          : pasa(huella ? "Cambia el importe y calcula la huella del mensaje nuevo. Bruno comprueba que coincide." : "Cambia el importe y Bruno no lo detecta."),
    suplantar: firma
      ? evita("No tiene la clave privada de Ana, así que no puede firmar en su nombre.")
      : codigo
        ? evita("No tiene la clave compartida, así que no puede calcular el código.")
        : cifrado
          ? pasa("Envía bytes al azar. Bruno obtiene un texto sin sentido, pero nada le indica que no procede de Ana.")
          : pasa(huella ? "Escribe otro mensaje y calcula su huella, que es una operación que puede hacer cualquiera." : "Escribe un mensaje a nombre de Ana y Bruno no puede distinguirlo."),
    negar: firma
      ? evita("Solo Ana tiene la clave privada, y un tercero puede comprobar la firma.")
      : codigo
        ? pasa("Ana alega que lo escribió Bruno, que tiene la misma clave. No hay forma de demostrar lo contrario.")
        : pasa("No queda ninguna prueba de quién lo escribió."),
  };
}

/* ---------- La cadena de confianza ---------- */

export type Pieza = "intermedia" | "raiz" | "otra-raiz";
export interface Paso {
  quien: "web" | "intermedia" | "raiz";
  bien: boolean;
  porque: string;
}

/** Sigue la cadena como lo hace un navegador, y se detiene donde falla. */
export function recorre(envia: ReadonlySet<Pieza>, almacen: ReadonlySet<Pieza>): Paso[] {
  const pasos: Paso[] = [{ quien: "web", bien: true, porque: "Lo envía el servidor. Indica que lo ha firmado la CA Intermedia, así que hay que encontrarla." }];
  if (!envia.has("intermedia")) return [...pasos, { quien: "intermedia", bien: false, porque: "El servidor no la envía y el equipo no la tiene. No se puede comprobar la firma del certificado de la web." }];
  pasos.push({ quien: "intermedia", bien: true, porque: "La envía el servidor. Con su clave se comprueba la firma del certificado de la web. La ha firmado la CA Raíz." });
  pasos.push(
    almacen.has("raiz")
      ? { quien: "raiz", bien: true, porque: "Está en el almacén del equipo. Con su clave se comprueba la firma de la intermedia, y el recorrido termina." }
      : {
          quien: "raiz",
          bien: false,
          porque: envia.has("raiz") ? "El servidor la envía, pero el equipo no la tiene en su almacén. Recibirla no basta: cualquiera puede crear una raíz." : "No está en el almacén del equipo, así que nadie responde de ella.",
        },
  );
  return pasos;
}

export function conclusion(envia: ReadonlySet<Pieza>, almacen: ReadonlySet<Pieza>): { acepta: boolean; texto: string } {
  const pasos = recorre(envia, almacen);
  if (!pasos.at(-1)!.bien) return { acepta: false, texto: pasos.length < 3 ? "El servidor está mal configurado: debe enviar también la intermedia." : "La conexión se rechaza aunque las firmas sean correctas, porque la confianza no parte de ningún sitio." };
  const sobra = envia.has("raiz") ? "Enviar la raíz no aporta nada: solo ocupa espacio en cada conexión." : almacen.has("otra-raiz") ? "La otra raíz no interviene en esta cadena." : "No falta ni sobra nada.";
  return { acepta: true, texto: sobra };
}

/* ---------- El almacén de confianza de cinco equipos ---------- */

export type Equipo = "chrome" | "firefox" | "java" | "movil" | "contenedor";
export interface Servidor {
  /** Quién ha emitido su certificado */
  ca: "publica" | "empresa";
  enviaIntermedia: boolean;
}

/** Si el equipo trae ya de fábrica la raíz que hace falta */
export const trae = (equipo: Equipo, ca: Servidor["ca"]) => ca === "publica" && !["movil", "contenedor"].includes(equipo);

export function conecta(equipo: Equipo, { ca, enviaIntermedia }: Servidor, instalada: boolean): { bien: boolean; porque: string } {
  const raiz = trae(equipo, ca) || instalada;
  const navegador = equipo === "chrome" || equipo === "firefox";
  if (!enviaIntermedia && !(navegador && ca === "publica" && raiz)) return { bien: false, porque: "Falta la intermedia, y no la puede obtener por su cuenta." };
  if (!raiz)
    return {
      bien: false,
      porque:
        ca === "empresa"
          ? "No conoce la raíz de la empresa."
          : equipo === "movil"
            ? "La raíz es posterior a su última actualización."
            : "La imagen no incluye ninguna raíz.",
    };
  if (!enviaIntermedia) return { bien: true, porque: equipo === "chrome" ? "Falta la intermedia, pero la descarga por su cuenta. El error pasa inadvertido." : "Falta la intermedia, pero ya la conocía. El error pasa inadvertido." };
  return { bien: true, porque: "Tiene la raíz y recibe la cadena completa." };
}

/* ---------- Revocar: desde el robo hasta que se rechaza el certificado ---------- */

export type Comprueba = "exige" | "permisivo" | "nunca";

/** Horas durante las que cada equipo acepta un certificado robado, en el peor caso */
export function exposicion(equipo: Comprueba, { revoca, publica, caduca, bloqueada }: { revoca: number; publica: number; caduca: number; bloqueada: boolean }): { horas: number; porque: string } {
  const conLista = revoca + publica;
  if (equipo === "nunca" || (equipo === "permisivo" && bloqueada))
    return { horas: caduca, porque: equipo === "nunca" ? "No consulta la lista: lo acepta hasta que caduca." : "No consigue la lista y continúa sin ella hasta que el certificado caduca." };
  if (caduca <= conLista) return { horas: caduca, porque: "El certificado caduca antes de que llegue la lista." };
  return {
    horas: conLista,
    porque: bloqueada ? "No consigue la lista nueva. Cuando caduca la que tenía, rechaza el certificado." : "Sigue con la lista que ya tenía hasta que descarga la siguiente.",
  };
}

/** «3 días y 4 horas» */
export function tiempo(horas: number): string {
  const [dias, resto] = [Math.floor(horas / 24), Math.round(horas % 24)];
  const di = (n: number, uno: string) => `${n.toLocaleString("es-ES")} ${uno}${n === 1 ? "" : "s"}`;
  return [dias && di(dias, "día"), (resto || !dias) && di(resto, "hora")].filter(Boolean).join(" y ");
}

/* ---------- El relevo de una clave: qué queda expuesto si se roba una de las dos ---------- */

export const MESES = 12;
export interface Relevo {
  uso: "cifrar" | "firmar";
  /** Mes en el que entra en servicio la clave nueva, de 1 a 12 */
  renueva: number;
  /** Mes del robo */
  robo: number;
  cual: "anterior" | "nueva";
  /** Al renovar se destruyó la anterior, tras volver a cifrar los datos con la nueva */
  destruida: boolean;
}

/** Meses afectados. Al cifrar se expone todo lo que protegió esa clave, también después del robo; al firmar, lo que venga después. */
export function relevo({ uso, renueva, robo, cual, destruida }: Relevo): { meses: number[]; porque: string } {
  const meses = (desde: number, hasta: number) => Array.from({ length: Math.max(0, hasta - desde + 1) }, (_, i) => desde + i);
  if (cual === "nueva" && robo < renueva) return { meses: [], porque: "En ese mes la clave nueva todavía no existe." };
  if (cual === "anterior" && robo >= renueva && destruida) return { meses: [], porque: "La clave anterior ya se había destruido: no queda ninguna copia que robar." };
  if (uso === "cifrar") {
    if (cual === "nueva") {
      const desde = destruida ? 1 : renueva;
      return { meses: meses(desde, MESES), porque: destruida ? "Al renovar se volvió a cifrar todo con la clave nueva, así que ahora lo abre todo, y también lo que se cifre hasta la próxima renovación." : "Se puede leer lo cifrado desde la renovación, y lo que se cifre hasta la próxima. Lo anterior se cifró con otra clave." };
    }
    return { meses: meses(1, renueva - 1), porque: robo < renueva ? "Se puede leer todo lo cifrado con esa clave: lo anterior al robo y lo posterior, hasta que se sustituye. Renovar solo protege lo que se cifre después." : "Se puede leer lo cifrado antes de la renovación, aunque la clave ya no se utilice." };
  }
  if (cual === "nueva") return { meses: meses(robo, MESES), porque: "El atacante puede firmar desde el robo hasta que se revoque el certificado. Lo firmado antes solo se distingue de una falsificación si lleva un sello de tiempo." };
  return robo < renueva
    ? { meses: meses(robo, MESES), porque: "El atacante puede firmar desde el robo. Renovar no lo detiene: el certificado anterior sigue siendo válido hasta que se revoca." }
    : { meses: meses(robo, MESES), porque: "La clave ya no se utiliza, pero su certificado sigue siendo válido. Hay que revocarlo al renovar o destruir la clave." };
}

/* ---------- Proteger una CA: qué medida detiene cada ataque ---------- */

export type Medida = "sin-red" | "hsm" | "dos" | "separa" | "registro";
export type Amenaza = "red" | "copia" | "empleado" | "acuerdo" | "rastro";
export type Resultado3 = "detenido" | "a-medias" | "posible";

export function defiende(amenaza: Amenaza, puestas: ReadonlySet<Medida>): { queda: Resultado3; porque: string } {
  const hay = (m: Medida) => puestas.has(m);
  const rastro = hay("registro") ? " El registro externo permite descubrirlo después." : "";
  const queda = (queda: Resultado3, porque: string) => ({ queda, porque });
  switch (amenaza) {
    case "red":
      if (hay("sin-red")) return queda("detenido", "No hay ninguna red por la que llegar hasta la raíz.");
      if (hay("hsm") && hay("dos")) return queda("detenido", "No puede copiar la clave, y para firmar con ella hace falta la autorización de dos personas.");
      if (hay("hsm")) return queda("a-medias", `No puede copiar la clave, pero sí pedir firmas mientras conserve el acceso.${rastro}`);
      return queda(hay("registro") ? "a-medias" : "posible", `Copia el archivo de la clave y a partir de ahí firma lo que quiera en su propio equipo.${hay("dos") ? " Exigir dos personas no sirve si la clave se puede copiar." : ""}${hay("registro") ? " El registro externo muestra el acceso, pero no lo que firme fuera." : ""}`);
    case "copia":
      if (hay("hsm")) return queda("detenido", "Las copias de un HSM salen cifradas y solo se pueden importar en otro HSM autorizado.");
      return queda("posible", `La copia contiene la clave en un archivo, y su contraseña se puede intentar adivinar.${hay("sin-red") ? " Que la raíz no tenga conexión no protege la copia." : ""}`);
    case "empleado":
      if (hay("separa")) return queda("detenido", "Puede solicitar el certificado, pero lo tiene que aprobar otra persona.");
      if (hay("dos")) return queda("detenido", "La emisión necesita a una segunda persona, que tendría que aceptarlo.");
      return queda(hay("registro") ? "a-medias" : "posible", `Solicita y aprueba él mismo el certificado.${rastro}${hay("hsm") ? " El HSM no lo impide, porque es un usuario autorizado." : ""}`);
    case "acuerdo":
      return queda(hay("registro") ? "a-medias" : "posible", `Ninguna medida impide que dos personas autorizadas se pongan de acuerdo.${hay("registro") ? " El registro externo permite descubrirlo en una auditoría." : " Sin un registro que no puedan modificar, tampoco se descubriría."}`);
    case "rastro":
      if (hay("registro")) return queda("detenido", "Los registros se envían a otro sistema en el que no puede entrar.");
      return queda("posible", "Los registros están en el mismo equipo: con acceso de administrador, los puede borrar.");
  }
}

/* ---------- Una firma a lo largo del tiempo ---------- */

/** Meses desde enero. El certificado vale de enero a diciembre (1 a 12) y el documento dice estar firmado en febrero. */
export function firmaEnElTiempo({ sello, revoca, comprueba }: { sello?: number; revoca?: number; comprueba: number }): { acepta: boolean; porque: string } {
  const revocado = revoca !== undefined && revoca <= comprueba;
  const conSello = sello !== undefined && sello <= comprueba;
  if (conSello) {
    if (sello > 12) return { acepta: false, porque: "El sello es posterior a la caducidad del certificado: no demuestra que se firmara a tiempo." };
    if (revocado && revoca <= sello) return { acepta: false, porque: "El sello es posterior a la revocación: la firma pudo hacerla quien robó la clave." };
    return { acepta: true, porque: revocado || comprueba > 12 ? "El sello demuestra que la firma ya existía cuando el certificado era válido. Lo que ocurriera después no la afecta." : "El certificado sigue siendo válido y el sello conserva la prueba para cuando deje de serlo." };
  }
  if (revocado) return { acepta: false, porque: "El certificado está revocado y la fecha de febrero la escribió quien firmó. No hay forma de saber si es cierta." };
  if (comprueba > 12) return { acepta: false, porque: "El certificado ha caducado y nada demuestra que la firma sea anterior." };
  return { acepta: true, porque: "El certificado es válido en este momento. Sin sello, dejará de poder demostrarse cuando caduque o se revoque." };
}

/* ---------- Guardar hoy para descifrar mañana ---------- */

/** Años durante los que se podrá leer un secreto que todavía debería serlo. Se enviará por última vez con el algoritmo antiguo al acabar la migración. */
export const expuesto = ({ dura, migra, maquina }: { dura: number; migra: number; maquina: number }) => Math.max(0, migra + dura - maquina);

/* ---------- RSA con números pequeños ---------- */

export const mcd = (a: number, b: number): number => (b ? mcd(b, a % b) : a);
export function potencia(base: number, exponente: number, modulo: number): number {
  let [r, b, e] = [1n, BigInt(base), BigInt(exponente)];
  const m = BigInt(modulo);
  for (b %= m; e; e >>= 1n, b = (b * b) % m) if (e & 1n) r = (r * b) % m;
  return Number(r);
}

export function rsa(p: number, q: number) {
  const [n, fi] = [p * q, (p - 1) * (q - 1)];
  const e = [17, 5, 7, 11, 13, 19, 23].find((x) => mcd(x, fi) === 1)!;
  let d = 1;
  while ((d * e) % fi !== 1) d++;
  return { n, fi, e, d };
}

/** Un primo al azar de `bits` bits, con el primero y el segundo a uno para que el producto no encoja */
export function primo(bits: number, azar: () => number): number {
  const base = 2 ** (bits - 1) + 2 ** (bits - 2);
  for (;;) {
    const n = base + 2 * Math.floor(azar() * 2 ** (bits - 3)) + 1;
    let i = 3;
    while (i * i <= n && n % i) i += 2;
    if (i * i > n) return n;
  }
}

/* ---------- Llegar a un punto de la curva duplicando ---------- */

/** Las potencias de dos que hay que calcular y cuáles se suman para obtener `k` */
export function duplica(k: number) {
  const potencias = Array.from({ length: Math.floor(Math.log2(k)) + 1 }, (_, i) => 2 ** i);
  const usadas = potencias.filter((p) => Math.floor(k / p) % 2);
  return { potencias, usadas, operaciones: potencias.length - 1 + usadas.length - 1, unaAUna: k - 1 };
}

/* ---------- Qué algoritmo elegir ---------- */

export interface Necesidad {
  uso: "cifrar" | "firmar" | "acordar" | "contrasenas" | "huella";
  /** Debe seguir siendo seguro después de 2035 */
  largo: boolean;
  donde: "web" | "propio" | "antiguo";
}
export interface Recomendacion {
  algoritmo: string;
  porque: string;
  evita: string;
  /** Lo que se pide no tiene una solución completa */
  ojo?: string;
}

export function recomienda({ uso, largo, donde }: Necesidad): Recomendacion {
  const antiguo = donde === "antiguo";
  switch (uso) {
    case "cifrar":
      return {
        algoritmo: "AES-256-GCM",
        porque: `Cifra y detecta modificaciones. ${largo ? "Con una clave de 256 bits conserva un margen suficiente también frente a un ordenador cuántico." : "Casi todos los procesadores lo aceleran."}`,
        evita: "El modo ECB y AES-CBC sin un código de autenticación.",
        ojo: antiguo ? "Si el equipo no acelera AES, ChaCha20-Poly1305 es más rápido y ofrece la misma protección." : undefined,
      };
    case "huella":
      return {
        algoritmo: "SHA-256",
        porque: `Lo admiten todos los sistemas y no se conoce ninguna colisión. ${largo ? "También se considera adecuado después de 2035." : ""}`.trim(),
        evita: "MD5 y SHA-1: se pueden crear dos archivos distintos con la misma huella.",
        ojo: antiguo ? "Si un sistema solo admite SHA-1, hay que sustituirlo o no utilizar su huella como prueba." : undefined,
      };
    case "contrasenas":
      return antiguo
        ? { algoritmo: "PBKDF2 con SHA-256", porque: "Está disponible en casi cualquier sistema. Necesita una sal distinta para cada usuario y al menos 600 000 iteraciones.", evita: "Una función resumen sin sal ni coste, como SHA-256 sola.", ojo: "No obliga a utilizar memoria, así que resiste peor que Argon2id a un atacante con tarjetas gráficas." }
        : { algoritmo: "Argon2id", porque: "Cada intento consume tiempo y memoria, lo que encarece los ataques con tarjetas gráficas. Necesita una sal distinta para cada usuario.", evita: "Una función resumen sin sal ni coste, como SHA-256 sola.", ojo: largo ? "Aumenta el coste con los años y vuelve a calcular cada contraseña cuando el usuario inicie sesión." : undefined };
    case "acordar":
      return antiguo
        ? { algoritmo: "ECDHE con P-256", porque: "Es el acuerdo con más compatibilidad que ofrece secreto hacia adelante, porque genera claves nuevas en cada conexión.", evita: "Transportar la clave cifrada con RSA.", ojo: largo ? "No protege un secreto después de 2035. Si debe durar tanto, hay que actualizar el equipo antes de enviarlo." : undefined }
        : { algoritmo: "X25519 con ML-KEM-768", porque: `Combina una curva y un algoritmo poscuántico: para descubrir el secreto habría que romper los dos. ${donde === "web" ? "Los navegadores actuales ya lo utilizan." : "Está disponible desde OpenSSL 3.5."}`, evita: "Transportar la clave cifrada con RSA.", ojo: donde === "web" ? "Mantén X25519 como alternativa para los clientes que todavía no lo admitan." : undefined };
    case "firmar":
      if (donde === "web") return { algoritmo: "ECDSA con P-256", porque: "Lo admiten las CA públicas y todos los navegadores, y sus firmas ocupan 64 bytes.", evita: "SHA-1 y las claves RSA de menos de 2048 bits.", ojo: largo ? "Los certificados de web duran meses, así que se podrá cambiar de algoritmo al renovarlos." : undefined };
      if (antiguo) return { algoritmo: "RSA de 3072 bits", porque: "Es la firma con mayor compatibilidad. Utiliza PSS si el sistema lo admite.", evita: "SHA-1 y las claves RSA de menos de 2048 bits.", ojo: largo ? "Conviene planificar la sustitución: las firmas que deban durar después de 2035 necesitan un algoritmo poscuántico." : undefined };
      return largo
        ? { algoritmo: "ML-DSA-65", porque: "Está diseñado para resistir los ataques de un ordenador cuántico y está disponible desde OpenSSL 3.5.", evita: "RSA y las curvas elípticas, sin otra firma que las acompañe.", ojo: "Sus firmas ocupan 3309 bytes. Comprueba que las admiten todos los programas que vayan a verificarlas." }
        : { algoritmo: "Ed25519", porque: "Es rápido, ocupa poco y no necesita un número aleatorio en cada firma.", evita: "SHA-1 y las claves RSA de menos de 2048 bits.", ojo: "Si algún programa no lo admite, utiliza ECDSA con P-256." };
  }
}

/* ---------- Qué tipo de firma es, según eIDAS ---------- */

export type Nivel = "simple" | "avanzada" | "cualificada";
export function nivelDeFirma({ vincula, prestador, dispositivo }: { vincula: boolean; prestador: boolean; dispositivo: boolean }): { nivel: Nivel; porque: string } {
  if (!vincula) return { nivel: "simple", porque: "Sirve como prueba, pero si se impugna habrá que demostrar por otros medios quién firmó y qué contenía el documento." };
  if (prestador && dispositivo) return { nivel: "cualificada", porque: "Equivale a la firma manuscrita en toda la Unión Europea." };
  if (prestador) return { nivel: "avanzada", porque: "El certificado es cualificado, pero la clave no está en un dispositivo cualificado. Es una firma avanzada basada en un certificado cualificado." };
  return { nivel: "avanzada", porque: dispositivo ? "El dispositivo es adecuado, pero el emisor del certificado no figura en la lista de confianza." : "Identifica al firmante y detecta cambios, pero el emisor del certificado no figura en la lista de confianza." };
}

/* ---------- ElGamal con números pequeños ---------- */

/** El primo y la base. Los mensajes van de 1 a 200, para que el doble también quepa. */
export const GAMAL = { p: 467, g: 2 };
export type Cifrado = [efimero: number, oculto: number];

export function cifraGamal(mensaje: number, publica: number, exponente: number): Cifrado {
  return [potencia(GAMAL.g, exponente, GAMAL.p), (mensaje * potencia(publica, exponente, GAMAL.p)) % GAMAL.p];
}
export const abreGamal = ([efimero, oculto]: Cifrado, privada: number) => (oculto * potencia(efimero, GAMAL.p - 1 - privada, GAMAL.p)) % GAMAL.p;
/** Lo que obtiene quien conoce el primer mensaje y supone que el segundo se cifró con el mismo exponente */
export const deduceGamal = (primero: number, [, uno]: Cifrado, [, dos]: Cifrado) => (((dos * potencia(uno, GAMAL.p - 2, GAMAL.p)) % GAMAL.p) * primero) % GAMAL.p;

/* ---------- Factores de autenticación ---------- */

export type Metodo = "contrasena" | "pregunta" | "sms" | "codigo" | "passkey";
export type Intento = "filtracion" | "sim" | "web" | "sesion";
type Categoria = "sabe" | "tiene" | "es";

const CATEGORIAS: Record<Metodo, Categoria[]> = { contrasena: ["sabe"], pregunta: ["sabe"], sms: ["tiene"], codigo: ["tiene"], passkey: ["tiene", "es"] };
const FALTA: Record<Metodo, string> = { contrasena: "la contraseña", pregunta: "la respuesta a la pregunta", sms: "el código del SMS", codigo: "el código de la aplicación", passkey: "la passkey" };
const CONSIGUE: Record<Exclude<Intento, "sesion">, Metodo[]> = {
  filtracion: ["contrasena", "pregunta"],
  sim: ["contrasena", "pregunta", "sms"],
  web: ["contrasena", "pregunta", "sms", "codigo"],
};

const enumera = (cosas: string[]) => cosas.join(", ").replace(/, ([^,]*)$/, " y $1");

/** Cuántos factores distintos hay. Dos métodos de la misma categoría cuentan como uno. */
export function factores(puestos: ReadonlySet<Metodo>): { cuantos: number; porque: string } {
  const categorias = [...new Set([...puestos].flatMap((m) => CATEGORIAS[m]))];
  const cuantos = categorias.length;
  if (!cuantos) return { cuantos, porque: "Elige al menos un método." };
  const suyas = enumera(categorias.map((c) => `algo que se ${c}`));
  if (cuantos === 1) return { cuantos, porque: puestos.size > 1 ? `Son dos métodos de la misma categoría: ${suyas}.` : `Solo se exige ${suyas}.` };
  if (puestos.size === 1) return { cuantos, porque: "En un solo paso se comprueba algo que se tiene, el dispositivo, y algo que se es, la huella que lo desbloquea." };
  return { cuantos, porque: `Se combina ${suyas}.` };
}

/** Si el atacante entra en la cuenta. Necesita superar todos los métodos que se exigen. */
export function entra(puestos: ReadonlySet<Metodo>, intento: Intento): { entra: boolean; porque: string } {
  if (!puestos.size) return { entra: true, porque: "No se pide nada." };
  if (intento === "sesion") return { entra: true, porque: "Espera a que el titular inicie sesión y utiliza la sesión ya abierta." };
  const falta = [...puestos].filter((m) => !CONSIGUE[intento].includes(m));
  if (!falta.length) return { entra: true, porque: "Consigue todo lo que se exige." };
  if (intento === "web" && falta.includes("passkey")) return { entra: false, porque: "La passkey solo responde a la dirección auténtica." };
  return { entra: false, porque: `Le falta ${enumera(falta.map((m) => FALTA[m]))}.` };
}

/* ---------- Un generador con poca aleatoriedad ---------- */

/** Con espacio entre los miles, como en los textos */
export const miles = (n: number) => n.toLocaleString("es-ES").replaceAll(".", "\u00a0");

/** Años que llevaría probar la mitad de las claves de `bits` bits, como potencia de diez */
export const anosProbando = (bits: number, porSegundo: number) => Math.round((bits - 1) * Math.log10(2) - Math.log10(porSegundo) - Math.log10(31_557_600));

/* ---------- Sumar puntos sobre la curva continua ---------- */

/** y² = x³ + ax + b. Con estos valores la curva es de una sola pieza y se dibuja bien. */
export const CURVA = { a: -3, b: 4 };
export type Punto = [x: number, y: number];
export const altura = (x: number) => Math.sqrt(Math.max(0, x ** 3 + CURVA.a * x + CURVA.b));

/** La recta que pasa por los dos puntos (o la tangente, si son el mismo), dónde vuelve a cortar la curva y la suma. Si es vertical no hay otro corte. */
export function sumaPuntos([x1, y1]: Punto, [x2, y2]: Punto): { pendiente: number; corte: Punto; suma: Punto } | undefined {
  const igual = Math.abs(x1 - x2) < 1e-9;
  if (igual && Math.abs(y1 + y2) < 1e-9) return undefined;
  const pendiente = igual ? (3 * x1 * x1 + CURVA.a) / (2 * y1) : (y2 - y1) / (x2 - x1);
  const x = pendiente ** 2 - x1 - x2;
  const y = y1 + pendiente * (x - x1);
  return { pendiente, corte: [x, y], suma: [x, -y] };
}

/* ---------- Análisis de frecuencias ---------- */

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** Porcentaje de cada letra en un texto en español. La ñ se cuenta como n */
export const ESPANOL = [12.5, 1.4, 4.7, 5.9, 13.7, 0.7, 1, 0.7, 6.2, 0.4, 0.1, 5, 3.2, 6.9, 8.7, 2.5, 0.9, 6.9, 8, 4.6, 3.9, 0.9, 0.1, 0.2, 0.9, 0.5];
export const desplaza = (texto: string, clave: number) => [...texto].map((c) => (LETRAS.includes(c) ? LETRAS[(LETRAS.indexOf(c) + clave + 26) % 26] : c)).join("");
export function frecuencias(texto: string): number[] {
  const letras = [...texto].filter((c) => LETRAS.includes(c));
  return [...LETRAS].map((l) => (100 * letras.filter((c) => c === l).length) / letras.length);
}
/** Cuánto se parece un texto al español, de 0 a 100 */
export function parecido(texto: string): number {
  const suyas = frecuencias(texto);
  const distancia = ESPANOL.reduce((s, f, i) => s + Math.abs(f - suyas[i]), 0) / 2;
  return Math.round(Math.max(0, 100 - distancia));
}

/* ---------- Renovar no es desplegar ---------- */

export interface Nodo {
  /** Qué certificado hay en el archivo y cuál tiene cargado el servicio: el 1 es el antiguo */
  disco: 1 | 2;
  memoria: 1 | 2;
}
export function despliegue(emitido: boolean, nodos: Nodo[], caducado: boolean): { titulo: string; texto: string; tono: "bien" | "mal" | "falta" } {
  const al = nodos.filter(({ memoria }) => memoria === 2).length;
  if (al === nodos.length) return { titulo: "Renovación terminada", texto: "Los dos nodos presentan el certificado nuevo. Ya se puede retirar el anterior.", tono: "bien" };
  if (caducado && al) return { titulo: "La web falla a la mitad de los usuarios", texto: "Depende del nodo que les toque. Es un fallo intermitente, difícil de localizar.", tono: "mal" };
  if (caducado) return { titulo: "La web falla a todos los usuarios", texto: emitido ? "El certificado nuevo existe, pero ningún nodo lo presenta." : "El certificado ha caducado y no se ha solicitado otro.", tono: "mal" };
  if (nodos.some(({ disco, memoria }) => disco > memoria)) return { titulo: "Falta recargar un servicio", texto: "El archivo ya es el nuevo, pero el servicio sigue utilizando el que cargó al arrancar.", tono: "falta" };
  if (al) return { titulo: "Falta un nodo", texto: "La mitad de los usuarios recibe todavía el certificado anterior.", tono: "falta" };
  return emitido ? { titulo: "Emitido, pero sin desplegar", texto: "La CA ha hecho su parte. Los usuarios siguen recibiendo el certificado anterior.", tono: "falta" } : { titulo: "El certificado caduca en 10 días", texto: "Solicita uno nuevo y llévalo a los dos nodos.", tono: "falta" };
}

/* ---------- Schnorr con una curva de juguete ---------- */

/** El orden del punto G en y² = x³ + 2x + 2 módulo 17 */
export const ORDEN = 19;
/** Hace de función resumen: mezcla R, la clave pública y el mensaje. Con 19 valores posibles no protege nada. */
export const resumen19 = (R: number[], P: number[], mensaje: string) => [...R, ...P, ...[...mensaje].map((c) => c.codePointAt(0)!)].reduce((s, n) => (s * 31 + n) % 1009, 7) % ORDEN;
export const respuestaSchnorr = (k: number, e: number, x: number) => (k + e * x) % ORDEN;
/** Dos firmas con el mismo k descubren la clave: s₁ − s₂ = (e₁ − e₂) · x */
export const claveDeDos = ([e1, s1]: [number, number], [e2, s2]: [number, number]) => ((((s1 - s2 + ORDEN) % ORDEN) * potencia((e1 - e2 + ORDEN) % ORDEN, ORDEN - 2, ORDEN)) % ORDEN);

/* ---------- El relevo entre dos claves ---------- */

export const DIAS = 14;
/** Días que puede tardar un mensaje legítimo en comprobarse */
export const DURA = 3;
export interface Rotacion {
  /** Primer día en que se firma con K2 */
  entra: number;
  /** Primer día en que el servicio A deja de aceptar K1 */
  retira: number;
  /** Días que tarda el servicio B en enterarse */
  tarda: number;
}
export function rotacion({ entra, retira, tarda }: Rotacion): { tipo: "bien" | "corte" | "sobra"; titulo: string; texto: string } {
  const di = (n: number) => (n === 1 ? "un día" : `${n} días`);
  const ultimo = entra + DURA; // el último mensaje firmado con K1 puede llegar hasta ese día
  if (retira < entra) return { tipo: "corte", titulo: "El servicio se interrumpe", texto: `Durante ${di(entra - retira)} se firma con K1 y A ya no la acepta.` };
  if (retira < ultimo) return { tipo: "corte", titulo: "Se rechazan mensajes legítimos", texto: `Hay mensajes firmados con K1 que todavía pueden llegar durante ${di(ultimo - retira)} más.` };
  const deMas = retira + tarda - ultimo;
  if (deMas > 0) return { tipo: "sobra", titulo: `K1 se acepta ${di(deMas)} más de lo necesario`, texto: tarda ? "El servicio B no ha recibido el aviso. Si alguien ha copiado K1, puede seguir utilizándola allí." : "Si alguien ha copiado K1, tiene ese margen para utilizarla." };
  return { tipo: "bien", titulo: "Relevo correcto", texto: "Se aceptan las dos claves hasta que llega el último mensaje firmado con K1, y se retira en los dos servicios." };
}
