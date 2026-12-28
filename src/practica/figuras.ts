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

/** Meses afectados. Al cifrar se expone lo que ya estaba protegido; al firmar, lo que venga después. */
export function relevo({ uso, renueva, robo, cual, destruida }: Relevo): { meses: number[]; porque: string } {
  const meses = (desde: number, hasta: number) => Array.from({ length: Math.max(0, hasta - desde + 1) }, (_, i) => desde + i);
  if (cual === "nueva" && robo < renueva) return { meses: [], porque: "En ese mes la clave nueva todavía no existe." };
  if (cual === "anterior" && robo >= renueva && destruida) return { meses: [], porque: "La clave anterior ya se había destruido: no queda ninguna copia que robar." };
  if (uso === "cifrar") {
    if (cual === "nueva") {
      const desde = destruida ? 1 : renueva;
      return { meses: meses(desde, robo), porque: destruida ? "Al renovar se volvió a cifrar todo con la clave nueva, así que ahora lo abre todo. La copia de los datos y la clave no deben guardarse juntas." : "Se puede leer lo cifrado desde la renovación. Lo anterior se cifró con otra clave." };
    }
    return { meses: meses(1, Math.min(robo, renueva - 1)), porque: robo < renueva ? "Se puede leer todo lo cifrado hasta el robo. Renovar después no lo arregla." : "Se puede leer lo cifrado antes de la renovación, aunque la clave ya no se utilice." };
  }
  if (cual === "nueva") return { meses: meses(robo, MESES), porque: "El atacante puede firmar desde el robo hasta que se revoque el certificado. Lo firmado antes no se ve afectado." };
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
        ? { algoritmo: "ECDH con P-256", porque: "Es el acuerdo con más compatibilidad que ofrece secreto hacia adelante.", evita: "Transportar la clave cifrada con RSA.", ojo: largo ? "No protege un secreto después de 2035. Si debe durar tanto, hay que actualizar el equipo antes de enviarlo." : undefined }
        : { algoritmo: "X25519 con ML-KEM-768", porque: `Combina una curva y un algoritmo poscuántico: para descubrir el secreto habría que romper los dos. ${donde === "web" ? "Los navegadores actuales ya lo utilizan." : "Está disponible desde OpenSSL 3.5."}`, evita: "Transportar la clave cifrada con RSA.", ojo: donde === "web" ? "Mantén X25519 como alternativa para los clientes que todavía no lo admitan." : undefined };
    case "firmar":
      if (donde === "web") return { algoritmo: "ECDSA con P-256", porque: "Lo admiten las CA públicas y todos los navegadores, y sus firmas ocupan 64 bytes.", evita: "SHA-1 y las claves RSA de menos de 2048 bits.", ojo: largo ? "Los certificados de web duran meses, así que se podrá cambiar de algoritmo al renovarlos." : undefined };
      if (antiguo) return { algoritmo: "RSA de 3072 bits", porque: "Es la firma con mayor compatibilidad. Utiliza PSS si el sistema lo admite.", evita: "SHA-1 y las claves RSA de menos de 2048 bits.", ojo: largo ? "Conviene planificar la sustitución: las firmas que deban durar después de 2035 necesitan un algoritmo poscuántico." : undefined };
      return largo
        ? { algoritmo: "ML-DSA-65", porque: "Resiste a los ordenadores cuánticos conocidos y está disponible desde OpenSSL 3.5.", evita: "RSA y las curvas elípticas, sin otra firma que las acompañe.", ojo: "Sus firmas ocupan 3309 bytes. Comprueba que las admiten todos los programas que vayan a verificarlas." }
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
