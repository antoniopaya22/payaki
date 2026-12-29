// Qué ocurre con cada decisión en las figuras de «elige y mira el resultado». Las dibuja `Efectos.astro`.
import type { Tipo } from "../components/Estado.astro";

export type Efecto = [tipo: Tipo, porque: string];
export interface Balance {
  titulo: string;
  texto: string;
  /** Si lo elegido es una buena solución */
  bien: boolean;
  efectos: Record<string, Efecto>;
}
type Elegidas = ReadonlySet<string>;

const elige = (condicion: boolean, bien: string, mal: string): Efecto => (condicion ? ["valido", bien] : ["invalido", mal]);
const cuantos = (efectos: Record<string, Efecto>, tipo: Tipo) => Object.values(efectos).filter(([t]) => t === tipo).length;

/** Los mecanismos de una conexión y lo que se pierde al quitar cada uno */
function conexion(hay: Elegidas): Balance {
  const efectos: Balance["efectos"] = {
    escucha: elige(hay.has("cifrado"), "Solo ve datos cifrados.", "Los datos van en claro y los lee según pasan."),
    suplanta: elige(hay.has("certificado"), "No puede firmar como el servidor, porque no tiene su clave privada.", "Nadie comprueba la identidad del servidor. Se coloca en medio y acuerda una clave con cada parte."),
    altera: elige(
      hay.has("codigo") && hay.has("certificado"),
      "El código de autenticación no coincide y la conexión se corta.",
      hay.has("codigo") ? "Si se hace pasar por el servidor, tiene la clave y puede calcular códigos correctos." : "Cambia datos cifrados y el receptor no lo detecta.",
    ),
    graba: elige(
      hay.has("cifrado") && hay.has("acuerdo"),
      "La clave de cada conexión se acordó con valores que ya se han borrado.",
      hay.has("cifrado") ? "La clave de la conexión se envió cifrada con la pública del servidor. Con la privada, se recupera." : "Ya lo había leído: no iba cifrado.",
    ),
  };
  const mal = cuantos(efectos, "invalido");
  return {
    titulo: mal ? (mal === 1 ? "Queda un ataque posible" : `Quedan ${mal} ataques posibles`) : "Los cuatro ataques fallan",
    texto: mal ? "Cada mecanismo cubre un objetivo, y los demás no lo compensan." : "Es la combinación que utiliza TLS 1.3.",
    bien: !mal,
    efectos,
  };
}

/** Verificar es una cuenta. Validar exige, además, confianza y fechas. */
function firma(hay: Elegidas): Balance {
  const intacto = hay.has("intacto");
  const emisor = hay.has("conocido");
  const sello = hay.has("con-sello");
  const vigencia: Efecto = hay.has("vigente")
    ? ["valido", "El certificado sigue vigente y no está revocado."]
    : sello
      ? ["valido", `El sello demuestra que se firmó antes de que el certificado ${hay.has("caducado") ? "caducara" : "se revocara"}.`]
      : ["duda", `No se puede saber si se firmó antes o después de que el certificado ${hay.has("caducado") ? "caducara" : "se revocara"}.`];
  const efectos: Balance["efectos"] = {
    integridad: elige(intacto, "La firma se corresponde con el documento y con la clave pública.", "La firma no se corresponde: ha cambiado el documento, la firma o la clave."),
    confianza: emisor ? ["valido", "La cadena termina en una raíz aceptada, así que se conoce al titular."] : ["duda", "No se llega a ninguna raíz aceptada. No se sabe quién es el titular."],
    vigencia,
  };
  if (!intacto) return { titulo: "No válida", texto: "Si falla la comprobación matemática, no importa el resto.", bien: false, efectos };
  if (cuantos(efectos, "duda")) return { titulo: "Indeterminada", texto: "La comprobación matemática es correcta, pero faltan pruebas para aceptarla o rechazarla.", bien: false, efectos };
  return { titulo: "Válida", texto: "Se conoce al titular y la firma se hizo durante la vigencia del certificado.", bien: true, efectos };
}

/** Quién puede hacer qué con una clave guardada en un servicio de claves */
function permisos(hay: Elegidas): Balance {
  const efectos: Balance["efectos"] = {
    servicio: elige(hay.has("app-firma") || hay.has("app-lee"), hay.has("app-firma") ? "La aplicación pide la firma y recibe el resultado." : "Funciona, pero solo porque la aplicación tiene la clave.", "La aplicación no puede firmar y el servicio se detiene."),
    copia: elige(!hay.has("app-lee"), "No hay ninguna copia que robar. Cuando se le expulsa, deja de firmar.", "Copia la clave y firma desde su equipo, también después de que se le expulse."),
    rastro: elige(
      !(hay.has("admin-firma") && hay.has("admin-borra")),
      hay.has("admin-firma") ? "Puede firmar, pero no borrar la anotación." : hay.has("admin-borra") ? "Puede borrar anotaciones, pero no firmar. Es mejor que tampoco pueda borrarlas." : "Crea y renueva las claves, pero no las utiliza.",
      "Firma lo que quiera y borra después la anotación.",
    ),
    auditoria: elige(
      hay.has("auditor-ve") && !hay.has("auditor-lee"),
      "El auditor revisa cada uso y no puede haber hecho ninguno.",
      hay.has("auditor-ve") ? "El auditor también tiene la clave, así que podría ser el autor de lo que revisa." : "Nadie revisa el registro.",
    ),
  };
  const mal = cuantos(efectos, "invalido");
  return {
    titulo: mal ? (mal === 1 ? "Queda un problema" : `Quedan ${mal} problemas`) : "Permisos bien repartidos",
    texto: mal ? "Retira permisos hasta que cada función tenga solo los que necesita." : "Cada función tiene lo necesario para su trabajo y nadie llega a leer la clave.",
    bien: !mal,
    efectos,
  };
}

const DATOS: Record<string, string> = { nombre: "el nombre", dni: "el DNI", correo: "el correo", nacimiento: "la fecha de nacimiento", domicilio: "el domicilio" };
const NECESARIOS: Record<string, string[]> = { firmar: ["nombre", "dni"], red: ["correo"], web: [] };
const enumera = (lista: string[]) => (lista.length > 1 ? `${lista.slice(0, -1).join(", ")} y ${lista.at(-1)}` : (lista[0] ?? ""));

/** Qué datos personales debe llevar un certificado según su finalidad */
function datos(hay: Elegidas): Balance {
  const para = Object.keys(NECESARIOS).find((uso) => hay.has(uso)) ?? "web";
  const puestos = Object.keys(DATOS).filter((dato) => hay.has(dato));
  const faltan = NECESARIOS[para].filter((dato) => !hay.has(dato)).map((dato) => DATOS[dato]);
  const sobran = puestos.filter((dato) => !NECESARIOS[para].includes(dato)).map((dato) => DATOS[dato]);
  const efectos: Balance["efectos"] = {
    finalidad: elige(!faltan.length, para === "web" ? "Basta con el dominio, que no es un dato personal." : "Contiene lo necesario para identificar al titular.", `Falta ${enumera(faltan)}.`),
    minimo: elige(!sobran.length, "No incluye ningún dato innecesario.", `Para este uso sobra${sobran.length > 1 ? "n" : ""} ${enumera(sobran)}.`),
    vista: puestos.length ? ["duda", `Quien reciba el certificado verá ${enumera(puestos.map((dato) => DATOS[dato]))}. Para corregirlo habría que emitir otro.`] : ["valido", "No revela ningún dato personal."],
  };
  const bien = !faltan.length && !sobran.length;
  return {
    titulo: bien ? "Datos adecuados" : faltan.length ? "Faltan datos" : "Sobran datos",
    texto: bien ? "Se incluye solo lo que exige la finalidad del certificado." : "Un certificado se copia y se conserva durante años. Lo que no hace falta no debe incluirse.",
    bien,
    efectos,
  };
}

/** Las tres opciones para obtener un certificado, según quién tenga que confiar en él y qué identifique */
function emisor(hay: Elegidas): Balance {
  const [dominio, interno] = [hay.has("dominio"), hay.has("interno")];
  const [todos, propios] = [hay.has("todos"), hay.has("propios")];
  const juzgado = !todos && !propios;
  const enWeb = (): Efecto => {
    if (interno) return ["invalido", "No puede certificar un nombre que no existe en internet."];
    if (!dominio) return ["duda", "Las CA de web certifican dominios. Para personas hay que buscar un certificado de correo o de firma."];
    if (juzgado) return ["duda", "Acredita el control del dominio, no quién es su titular."];
    return ["valido", todos ? "Su raíz ya está en todos los navegadores." : "También sirve, aunque el nombre quedará publicado en Certificate Transparency."];
  };
  const enCasa = (): Efecto => {
    if (todos) return ["invalido", "Nadie de fuera tiene instalada su raíz, y no se le debe pedir que la instale."];
    if (propios) return ["valido", "La organización instala la raíz en sus equipos y decide qué certifica."];
    return ["duda", "Es posible, pero ante una impugnación habría que demostrar cómo se emitió el certificado."];
  };
  const enPrestador = (): Efecto => {
    if (interno) return ["invalido", "No certifica nombres internos."];
    if (dominio) return juzgado ? ["valido", "Emite certificados cualificados de sitio web, con la identidad del titular comprobada."] : ["duda", "Emite certificados cualificados de sitio web. Solo compensa si una norma lo exige."];
    return propios ? ["duda", "Sirve, aunque para un uso interno suele bastar con la CA propia."] : ["valido", "Ha comprobado la identidad y está en la lista de confianza de la Unión Europea."];
  };
  const efectos = { publica: enWeb(), propia: enCasa(), cualificado: enPrestador() };
  const nombres: Record<string, string> = { publica: "CA pública", propia: "CA propia", cualificado: "Prestador cualificado" };
  const buenas = Object.keys(efectos).filter((cual) => efectos[cual as keyof typeof efectos][0] === "valido");
  return {
    titulo: buenas.length ? buenas.map((cual) => nombres[cual]).join(" o ") : "Ninguna encaja",
    texto: buenas.length > 1
      ? "Las dos sirven. Decide el coste de distribuir una raíz frente a publicar el nombre."
      : buenas.length
        ? "Es la opción adecuada para este caso."
        : "Un nombre interno no se puede acreditar ante personas ajenas. Hay que utilizar un dominio público.",
    bien: buenas.length > 0,
    efectos,
  };
}

/** Una plantilla de certificado de Windows y lo que puede conseguir con ella un usuario cualquiera */
function plantilla(hay: Elegidas): Balance {
  const [libre, todos, acceso, aprueba] = ["libre", "todos", "acceso", "aprueba"].map((o) => hay.has(o));
  const ajeno = libre && todos && !aprueba;
  const efectos: Balance["efectos"] = {
    impostor: elige(
      !(ajeno && acceso),
      !libre ? "El nombre procede del directorio: solo puede obtener un certificado a su nombre." : !todos ? "No tiene permiso para solicitarlo." : aprueba ? "Un responsable revisa el nombre antes de emitirlo." : "Consigue el certificado, pero no sirve para iniciar sesión.",
      "Solicita un certificado a nombre de un administrador e inicia sesión con él. Controla el dominio.",
    ),
    automatica: elige(
      todos && !aprueba && !libre,
      "Cada equipo solicita y renueva el suyo sin intervención.",
      libre ? "Con el nombre escrito en la solicitud, alguien tiene que prepararla." : aprueba ? "Cada solicitud espera a que alguien la apruebe." : "Los equipos no tienen permiso para solicitarlo.",
    ),
    sesion: acceso ? ["valido", "El certificado sirve para iniciar sesión en el dominio."] : ["duda", "No sirve para iniciar sesión, solo para los demás usos de la plantilla."],
  };
  return efectos.impostor[0] === "invalido"
    ? { titulo: "El dominio está en riesgo", texto: "Coinciden cuatro condiciones. Basta con cambiar una para impedirlo.", bien: false, efectos }
    : { titulo: "Un usuario no puede suplantar a otro", texto: ajeno ? "Aun así, puede obtener certificados a nombre de terceros. Conviene corregirlo." : "La plantilla no permite obtener un acceso a nombre de otra persona.", bien: !ajeno, efectos };
}

/** Lo que comprueba un programa al conectarse por TLS */
function programa(hay: Elegidas): Balance {
  const efectos: Balance["efectos"] = {
    autofirmado: elige(hay.has("cadena"), "La cadena no termina en una raíz conocida.", "Cualquiera puede crear un certificado con ese nombre, y el programa lo acepta."),
    ajeno: elige(hay.has("nombre"), "El certificado es auténtico, pero de otro dominio.", "El certificado lo ha emitido una CA de confianza y el programa no mira para quién."),
    antigua: elige(hay.has("version"), "La conexión se rechaza antes de empezar.", "Se negocia una versión con debilidades conocidas."),
    revocado: elige(hay.has("revocacion") && hay.has("cadena"), "Consulta el estado y rechaza el certificado.", hay.has("cadena") ? "El certificado es correcto y el programa no pregunta si se ha revocado." : "Sin comprobar la cadena, tampoco se puede confiar en el estado."),
  };
  const mal = cuantos(efectos, "invalido");
  return {
    titulo: mal ? (mal === 1 ? "Un ataque tiene éxito" : `${mal} ataques tienen éxito`) : "Los cuatro ataques fallan",
    texto: mal === 1 && !hay.has("revocacion") ? "Es lo que hacen por defecto las bibliotecas actuales de HTTPS. La revocación hay que activarla aparte." : mal ? "La conexión va cifrada, pero no se sabe con quién." : "La consulta de la revocación añade una dependencia: hay que decidir qué hacer si no responde.",
    bien: !mal,
    efectos,
  };
}

/** Reglas de alerta de una CA frente a lo ocurrido en una noche */
function alertas(hay: Elegidas): Balance {
  const [solicitud, horario, volumen, config] = ["solicitud", "horario", "volumen", "config"].map((o) => hay.has(o));
  const real = (visto: boolean, como: string): Efecto => elige(visto, como, "Pasa inadvertido.");
  const normal = (salta: boolean, como: string): Efecto => (salta ? ["duda", como] : ["valido", "No genera ningún aviso."]);
  const efectos: Balance["efectos"] = {
    firma: real(solicitud || horario, solicitud ? "Aviso: el HSM ha firmado algo que la RA no había aprobado." : "Aviso por la hora. No indica que faltaba la aprobación."),
    registro: real(config, "Aviso: alguien ha desactivado el envío de registros."),
    lento: real(solicitud, "Aviso: ninguna de las cinco emisiones tiene una solicitud aprobada."),
    renovacion: normal(horario || volumen, volumen ? "Falsa alarma: es la renovación automática, y supera el límite." : "Falsa alarma: es la renovación automática, que se ejecuta de noche."),
    parche: normal(config, "Aviso esperado: el cambio estaba autorizado. Se cierra al comprobar la orden de trabajo."),
  };
  const vistos = ["firma", "registro", "lento"].filter((cual) => efectos[cual][0] === "valido").length;
  const falsas = cuantos(efectos, "duda");
  return {
    titulo: `${vistos} de 3 incidentes detectados`,
    texto: `${falsas ? `Además, ${falsas === 1 ? "hay un aviso" : `hay ${falsas} avisos`} por actividad legítima. ` : ""}${vistos === 3 ? (falsas > 1 ? "Funciona, pero sobra alguna regla." : "Cruzar dos registros detecta más que vigilar uno solo.") : "Falta alguna regla."}`,
    bien: vistos === 3 && falsas <= 1,
    efectos,
  };
}

/** Señales que se tienen en cuenta para pedir otra prueba de identidad */
function riesgo(hay: Elegidas): Balance {
  const [equipo, lugar, operacion, siempre] = ["equipo", "lugar", "operacion", "siempre"].map((o) => hay.has(o));
  const contexto = equipo || lugar;
  const senales = [equipo && "el equipo es desconocido", lugar && "la ubicación no es la habitual"].filter(Boolean).join(" y ");
  const efectos: Balance["efectos"] = {
    titular: ["valido", operacion ? "Entra sin pasos adicionales. Solo confirma las transferencias." : "Entra sin pasos adicionales."],
    contrasena: elige(contexto, `Se le pide otra prueba, porque ${senales}, y no la tiene.`, "La contraseña es correcta y no se mira nada más."),
    cookie: elige(contexto && siempre, `La sesión se interrumpe, porque ${senales}.`, contexto ? "Las señales solo se miran al entrar, y la sesión ya estaba abierta." : "La sesión ya estaba abierta y no se mira nada más."),
    dentro: elige(operacion, "Hay que confirmar la operación, con el importe a la vista. Lucía no la reconoce y la rechaza.", contexto ? "El equipo y la ubicación son los de Lucía. Nada parece extraño." : "La orden llega desde la sesión de Lucía."),
  };
  const mal = cuantos(efectos, "invalido");
  return {
    titulo: mal ? (mal === 1 ? "Un ataque tiene éxito" : `${mal} ataques tienen éxito`) : "Los tres ataques fallan",
    texto: mal ? "Ninguna señal sirve para todos los casos." : "Lucía apenas lo nota: solo se le pide otra prueba cuando hay un motivo.",
    bien: !mal,
    efectos,
  };
}

const ORDEN = ["ssl3", "tls10", "tls11", "tls12", "tls13"];
const NOMBRE: Record<string, string> = { ssl3: "SSL 3.0", tls10: "TLS 1.0", tls11: "TLS 1.1", tls12: "TLS 1.2", tls13: "TLS 1.3" };

/** Las versiones que admite un servidor: quién se puede conectar y qué ataques permite */
function versiones(hay: Elegidas): Balance {
  const acuerda = (desde: string, hasta: string) => ORDEN.slice(ORDEN.indexOf(desde), ORDEN.indexOf(hasta) + 1).findLast((v) => hay.has(v));
  const conecta = (desde: string, hasta: string): Efecto => {
    const version = acuerda(desde, hasta);
    if (!version) return ["invalido", "No hay ninguna versión en común y la conexión no se establece."];
    return ["tls12", "tls13"].includes(version) ? ["valido", `Utiliza ${NOMBRE[version]}.`] : ["duda", `Se conecta con ${NOMBRE[version]}, que está retirada.`];
  };
  const efectos: Balance["efectos"] = {
    navegador: conecta("tls12", "tls13"),
    maquina: conecta("tls10", "tls12"),
    antiguo: conecta("ssl3", "tls10"),
    poodle: elige(!hay.has("ssl3"), "El servidor no admite SSL 3.0.", "Con SSL 3.0 se pueden descifrar partes de la comunicación, como una cookie."),
    beast: elige(!hay.has("tls10"), "El servidor no admite TLS 1.0.", "Los clientes que negocien TLS 1.0 quedan expuestos."),
  };
  const [antiguas, actuales] = [ORDEN.slice(0, 3), ORDEN.slice(3)].map((grupo) => grupo.some((v) => hay.has(v)));
  return {
    titulo: !hay.size ? "El servidor no admite ninguna conexión" : antiguas ? "Admite versiones retiradas" : "Configuración adecuada",
    texto: !hay.size
      ? "Activa al menos una versión."
      : antiguas
        ? actuales ? "Los equipos actuales utilizan la versión más alta, pero las antiguas siguen disponibles para quien las solicite." : "Ningún navegador actual podrá conectarse."
        : "El equipo de 2009 queda fuera. Hay que actualizarlo o aislarlo, no rebajar la protección de los demás.",
    bien: hay.size > 0 && !antiguas,
    efectos,
  };
}

export const calculos = { conexion, versiones, firma, permisos, datos, emisor, plantilla, programa, alertas, riesgo };
export type Calculo = keyof typeof calculos;
