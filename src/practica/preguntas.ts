// Preguntas del simulacro. La primera respuesta es la buena: al salir se cambian de orden.

export interface Pregunta {
  /** Dónde está explicado. De ahí sale también el tema */
  apartado: string;
  texto: string;
  respuestas: [buena: string, ...malas: [string, string, string]];
  porque: string;
}

const del = (apartado: string, ...suyas: [texto: string, respuestas: Pregunta["respuestas"], porque: string][]): Pregunta[] =>
  suyas.map(([texto, respuestas, porque]) => ({ apartado, texto, respuestas, porque }));

export const preguntas: Pregunta[] = [
  // ---------- 1. El mensaje ----------
  ...del(
    "que-quieres-proteger",
    [
      "En la puerta de la oficina hay un cartel que anuncia un corte de luz. Nadie sabe quién lo ha puesto. ¿Qué le falta?",
      ["Autenticación", "Confidencialidad", "Cifrado", "Disponibilidad"],
      "El cartel lo puede leer cualquiera y no pasa nada. El problema es que no sabes de quién viene.",
    ],
    [
      "Te venden un programa de cifrado con un algoritmo secreto «para que nadie pueda atacarlo». ¿Qué haces?",
      ["Desconfiar: solo la clave tiene que ser secreta", "Comprarlo: cuanto menos se sepa de él, mejor", "Comprarlo si la clave es de 256 bits", "Pedir que combinen dos algoritmos secretos"],
      "Un algoritmo público lo ha intentado romper mucha gente. De uno secreto solo tienes la palabra de quien lo vende.",
    ],
  ),
  ...del(
    "clave-compartida",
    [
      "Cifras dos mensajes con AES-GCM, con la misma clave y el mismo nonce. ¿Qué pasa?",
      ["Se puede leer una parte y falsificar otros", "Nada, si la clave es de 256 bits", "El segundo mensaje no se puede descifrar", "Solo es un problema si los mensajes son iguales"],
      "Repetir el nonce con la misma clave rompe las dos cosas que daba AES-GCM: el secreto y el aviso de cambios.",
    ],
    [
      "Sois 12 personas y cada pareja tiene su propia clave compartida. ¿Cuántas claves hay en total?",
      ["66", "12", "24", "132"],
      "12 · 11 / 2. Se divide entre dos porque la clave de Ana con Bruno es la misma que la de Bruno con Ana.",
    ],
  ),
  ...del(
    "huella-de-un-documento",
    [
      "Una web ofrece un programa y, justo al lado, su huella SHA-256. La calculas y coincide. ¿Qué has descartado?",
      ["Que la descarga haya llegado estropeada", "Que alguien entrara en la web y lo cambiara", "Que el programa lleve un virus", "Que la web sea una imitación"],
      "Quien cambie el programa en esa web cambia también la huella. Para eso tendría que llegarte por otro camino, o firmada.",
    ],
    [
      "Alguien publica la huella SHA-256 de un PIN de cuatro cifras. ¿Se puede averiguar el PIN?",
      ["Sí: se prueban los 10 000 y se compara", "No: SHA-256 no tiene vuelta atrás", "Solo con un ordenador cuántico", "Solo si se conoce también la sal, y aquí no hay"],
      "No hace falta volver atrás. Si hay pocas posibilidades, se calculan todas las huellas y se mira cuál coincide.",
    ],
  ),
  ...del(
    "dos-claves",
    [
      "Ana envía un vídeo de 4 GB a tres personas con cifrado híbrido. ¿Cuántas veces se cifra el vídeo?",
      ["Una, y la clave AES se cifra tres veces", "Tres, una con cada clave pública", "Una, con las tres claves públicas juntas", "Ninguna: solo se cifra la clave AES"],
      "El vídeo se cifra una vez con AES. Lo que se repite es la clave, que ocupa 32 bytes.",
    ],
    [
      "Recibes un mensaje cifrado con tu clave pública que empieza por «Soy Florentino». ¿Qué sabes seguro?",
      ["Que era para ti, y nada de quién lo envía", "Que lo ha escrito Florentino", "Que Florentino lo ha firmado", "Que Florentino tiene tu clave privada"],
      "Tu clave pública la tiene cualquiera. Para saber quién lo envía tiene que ir firmado.",
    ],
  ),
  ...del(
    "firma-digital",
    [
      "La firma de un contrato es correcta y el texto dice «a 15 de marzo». ¿Se firmó ese día?",
      ["No se sabe: la pone quien firma", "Sí: si fuera falsa, la firma no encajaría", "Sí, si el certificado valía ese día", "No: las fechas se quedan fuera de la firma"],
      "La firma protege la fecha contra cambios posteriores, pero quien firma pudo poner la que quisiera.",
    ],
    [
      "¿Por qué se firma la huella de un documento y no el documento entero?",
      ["Porque la firma trabaja con datos pequeños", "Para que nadie pueda leer el documento", "Para que no haga falta la clave privada", "Para que la firma caduque con el documento"],
      "La huella ocupa siempre lo mismo y cambia si cambia el documento, así que sirve para representarlo.",
    ],
  ),

  // ---------- 2. Los algoritmos ----------
  ...del(
    "rsa",
    [
      "Dos aparatos crearon sus claves RSA con poco azar y comparten uno de los primos. ¿Qué consigue quien vea las dos claves públicas?",
      ["Las dos claves privadas", "Nada, mientras no conozca los primos", "Una de las dos claves, pero no la otra", "Firmar con ellas, pero no descifrar"],
      "El máximo común divisor de las dos n es el primo repetido. Con él se saca el otro primo de cada una.",
    ],
    [
      "Alguien cifra «aprobado» o «suspenso» con tu clave pública y RSA sin relleno. ¿Cómo lo averigua un curioso?",
      ["Cifra las dos palabras y mira cuál coincide", "Factoriza tu clave pública", "No puede: le falta la clave privada", "Espera a que se repita el mensaje"],
      "Sin azar, el mismo mensaje da siempre el mismo resultado. Y tu clave pública la tiene él también.",
    ],
  ),
  ...del(
    "diffie-hellman",
    [
      "Alguien ve pasar todo lo que se envía en un acuerdo Diffie-Hellman. ¿Tiene ya el secreto?",
      ["No: los exponentes no se envían", "Sí, si conoce los números p y g", "Sí: solo tiene que multiplicar los dos valores", "No: los valores viajan cifrados"],
      "Lo que se envía es público y va sin cifrar. Para llegar al secreto le falta uno de los dos exponentes.",
    ],
    [
      "Un servicio usa Diffie-Hellman sin firmar nada. Pasan de 2048 a 4096 bits. ¿Qué cambia para quien se pone en medio?",
      ["Nada: hace un acuerdo con cada lado", "Ya no puede: el logaritmo es mayor", "Puede escuchar, pero no cambiar nada", "Puede, pero tarda el doble"],
      "No resuelve ningún logaritmo. Se cuela porque nadie comprueba con quién habla, y eso se arregla firmando.",
    ],
  ),
  ...del(
    "curvas-elipticas",
    [
      "¿Qué es la clave privada en una curva elíptica?",
      ["Un número: cuántas veces se salta", "Un punto de la curva que no se publica", "La ecuación de la curva", "El punto del que se sale"],
      "La curva y el punto de salida los conoce todo el mundo. La clave pública es el punto al que se llega.",
    ],
    [
      "Un fallo hace que dos firmas ECDSA de documentos distintos usen el mismo número al azar. ¿Qué se pierde?",
      ["La clave privada", "Esas dos firmas y nada más", "Nada, si los documentos eran públicos", "La clave pública"],
      "Con las dos firmas se despeja el número repetido, y con él la clave. Es lo que le pasó a la PlayStation 3.",
    ],
  ),
  ...del(
    "elegir-algoritmo",
    [
      "Dos servicios protegen sus mensajes con HMAC y una clave que comparten. Discuten quién envió uno. ¿Qué ve un tercero?",
      ["Que fue uno de los dos, pero no cuál", "Que fue el que tiene la clave privada", "Que el mensaje pudo cambiarse por el camino", "Que ninguno de los dos pudo hacerlo"],
      "Los dos tienen la misma clave, así que los dos pudieron hacerlo. Para señalar a uno hace falta una firma.",
    ],
    [
      "Tienes que guardar las contraseñas de los usuarios de una web. ¿Qué usas?",
      ["Argon2id", "SHA-256 con sal", "AES-256", "HMAC con una clave fija"],
      "Hace falta algo lento a propósito. SHA-256 es rapidísimo, y con sal lo sigue siendo: se prueban millones por segundo.",
    ],
  ),
  ...del(
    "vida-de-una-clave",
    [
      "Hay un millón de archivos, cada uno con su clave, y una clave maestra que cifra todas esas claves. Se cambia la maestra. ¿Qué hay que volver a cifrar?",
      ["Las claves de los archivos", "El millón de archivos", "Solo los archivos que se hayan abierto", "Nada: basta con borrar la vieja"],
      "Es la ventaja de tener una clave maestra: se tocan unos bytes por archivo y no los archivos.",
    ],
    [
      "Pierdes la única copia de una clave que solo servía para firmar. ¿Qué pasa con lo que ya habías firmado?",
      ["Se sigue comprobando con la clave pública", "Deja de ser válido", "Hay que descifrarlo antes de que caduque", "Cualquiera puede cambiarlo"],
      "Para comprobar una firma no hace falta la privada. Creas otra clave para lo nuevo, y por eso no se guardan copias.",
    ],
  ),

  // ---------- 3. Los certificados ----------
  ...del(
    "de-quien-es-una-clave",
    [
      "¿Qué demuestra la firma que lleva una solicitud de certificado (CSR)?",
      ["Que quien la hizo tiene la clave", "Que el dominio es de quien lo pide", "Que la CA la ha aceptado", "Que los datos que lleva son ciertos"],
      "Los datos los ha escrito quien pide, y puede poner lo que quiera. Comprobarlos es trabajo de la RA.",
    ],
    [
      "La RA se equivoca y aprueba la petición de un impostor. La CA la firma. ¿Qué verá tu navegador?",
      ["Un certificado correcto", "Un aviso de emisor desconocido", "Una firma que no encaja", "Un certificado sin nombre"],
      "La firma es de verdad. Lo que es mentira son los datos, y eso el navegador no lo puede saber.",
    ],
    [
      "Una empresa te pide tu clave privada para «prepararte el certificado». ¿Qué le envías?",
      ["Solo la solicitud, con la clave pública", "La clave, cifrada con su clave pública", "La clave, y que la borren al terminar", "La clave, pero protegida con contraseña"],
      "Para hacerte un certificado no la necesita nadie. Quien la tenga puede hacerse pasar por ti.",
    ],
  ),
  ...del(
    "dentro-de-un-certificado",
    [
      "El sujeto pone `CN=tienda.example` y en el SAN solo está `www.tienda.example`. Entras en `tienda.example`. ¿Qué pasa?",
      ["Falla: el navegador mira el SAN", "Funciona: el CN coincide", "Funciona: www ya incluye el dominio", "Falla: el CN y el SAN tienen que ser iguales"],
      "Los navegadores ya no miran el CN. Si el nombre no está en el SAN, no vale.",
    ],
    [
      "¿Para cuál de estos nombres vale un certificado de `*.tienda.example`?",
      ["`blog.tienda.example`", "`tienda.example`", "`es.blog.tienda.example`", "`blog-tienda.example`"],
      "El asterisco vale por un trozo del nombre, y solo uno. El dominio a secas tampoco entra.",
    ],
    [
      "Una intermedia lleva `CA:TRUE, pathlen:0`. ¿Qué puede firmar?",
      ["Webs, pero no otras CA", "Nada: el cero la desactiva", "Otras CA, pero no webs", "Webs y también otras CA"],
      "El número dice cuántas CA puede haber por debajo. Con un cero, ninguna.",
    ],
  ),
  ...del(
    "cadena-de-confianza",
    [
      "¿Por qué una web no necesita enviar el certificado de la raíz?",
      ["Porque solo sirve si ya la tenías", "Porque la raíz es secreta", "Porque el navegador se la pide a la CA", "Porque la raíz no tiene certificado"],
      "Si te la manda la propia web, no demuestra nada: cualquiera se puede fabricar una raíz.",
    ],
    [
      "Un atacante pone en su servidor el certificado de tu banco, que es público. ¿Cuándo lo pilla el navegador?",
      ["Al pedirle que firme algo", "Al comprobar la firma de la CA", "Al mirar las fechas", "Al comparar el nombre con el de la barra"],
      "El certificado es auténtico y todo lo que lleva es correcto. Lo que no tiene el atacante es la clave.",
    ],
    [
      "Una web va bien en tu portátil y en el móvil sale «emisor desconocido». El servidor envía un solo certificado. ¿Cómo se arregla?",
      ["Que el servidor envíe también la intermedia", "Que el servidor envíe también la raíz", "Instalando en el móvil el certificado de la web", "Renovando el certificado"],
      "Algunos navegadores se buscan la intermedia por su cuenta y tapan el fallo. Otros no.",
    ],
    [
      "Alguien crea una raíz con el mismo nombre que una de las que tiene tu equipo y firma con ella. ¿Qué pasa?",
      ["Se rechaza: la firma no encaja con la clave de la auténtica", "Se acepta: el nombre coincide", "Se acepta si no ha caducado", "Se rechaza: dos raíces no pueden llamarse igual"],
      "El nombre sirve para buscar al emisor. Lo que decide es la firma, y se comprueba con la clave que ya tenías.",
    ],
  ),

  // ---------- 4. Cuando algo sale mal ----------
  ...del(
    "anular-un-certificado",
    [
      "Roban la clave de un servidor. Pides otro certificado, con otra clave, y lo instalas. ¿Has terminado?",
      ["No: falta anular el viejo", "Sí: el nuevo sustituye al viejo", "Sí, en cuanto recargues el servidor", "No: falta cambiar la raíz"],
      "El viejo sigue valiendo hasta su fecha, y el ladrón tiene la clave que va con él.",
    ],
    [
      "La propia web te entrega la respuesta OCSP de su certificado. ¿Por qué te la puedes creer?",
      ["Porque la firma la CA", "Porque la web tiene un certificado válido", "Porque llega cifrada", "Porque lleva la hora de la web"],
      "La web solo la lleva. Si la cambiara, la firma no encajaría.",
    ],
    [
      "¿Qué hace un programa con «fallo permisivo» cuando no consigue preguntar si un certificado está anulado?",
      ["Sigue como si no lo estuviera", "Corta la conexión", "Lo da por anulado", "Usa la clave de la raíz"],
      "Es cómodo, y a un atacante que esté en medio le basta con cortar la pregunta.",
    ],
    [
      "Tienes una CRL bien firmada, y su próxima actualización era ayer. ¿Qué te dice?",
      ["Que puede faltar lo último que se ha anulado", "Que desde entonces no se ha anulado nada", "Que están anulados todos los certificados", "Que la firma ha dejado de encajar"],
      "La lista es auténtica, pero está pasada. Hay que conseguir la nueva antes de decidir.",
    ],
  ),
  ...del(
    "proteger-una-ca",
    [
      "Roban la clave de una CA intermedia. ¿Quién anula su certificado?",
      ["La raíz que lo firmó", "La propia intermedia, con otra clave", "Cada web que lo usaba", "Nadie: hay que esperar a que caduque"],
      "Anula quien emitió. Por eso robar una intermedia tiene arreglo y robar la raíz no.",
    ],
    [
      "¿Por qué no sirve de nada que una raíz robada se anule a sí misma?",
      ["El ladrón puede firmar lo contrario", "Las raíces no tienen número de serie", "Las listas no admiten certificados de CA", "La raíz está siempre apagada"],
      "La clave que firmaría la anulación la tiene también él. Solo queda quitarla de todos los equipos.",
    ],
    [
      "¿Cuál de estas frases describe una vulnerabilidad?",
      ["Una persona sola puede emitir sin que nadie lo apruebe", "Un exempleado enfadado quiere certificados falsos", "Se exigen dos personas para usar la clave", "Ayer se emitieron tres certificados falsos"],
      "El exempleado es la amenaza, las dos personas son el control y lo de ayer ya es un incidente.",
    ],
  ),
  ...del(
    "certificados-a-la-vista",
    [
      "Engañan a una CA y emite un certificado para tu dominio. ¿Qué hace Certificate Transparency?",
      ["Lo deja a la vista", "Impide que se emita", "Lo anula al detectarlo", "Avisa a quien visite la web"],
      "Detecta, no impide. Y detecta si alguien mira el registro.",
    ],
    [
      "Solo quieres que una CA concreta pueda emitir para tu dominio. ¿Dónde lo dices?",
      ["En un registro CAA del DNS", "En el SCT del certificado", "En una lista de anulados", "En la configuración de OCSP"],
      "Antes de emitir, las CA públicas están obligadas a mirar ese registro.",
    ],
    [
      "Quien lleva un registro público borra una entrada vieja. ¿Qué lo delata?",
      ["Cambia la huella de arriba del árbol", "Caducan los demás certificados", "Falla la firma del certificado borrado", "Nada: el registro es suyo"],
      "Cada huella sale de las de abajo. Si falta una, la de arriba no puede ser la que se firmó.",
    ],
  ),

  // ---------- 5. El uso ----------
  ...del(
    "tls-paso-a-paso",
    [
      "En TLS 1.3, ¿para qué usa el servidor la clave privada de su certificado?",
      ["Para firmar la negociación", "Para cifrar las páginas", "Para descifrar la clave que envía el navegador", "Para cifrar su certificado"],
      "Con eso demuestra quién es. Las páginas se cifran con claves que salen del acuerdo y se borran al terminar.",
    ],
    [
      "Un programa se conecta a un servidor con `curl -k`. ¿Qué consigue?",
      ["Cifrar sin saber con quién habla", "Conectar sin cifrar", "Saltarse solo la fecha del certificado", "Lo mismo que sin la opción, pero más rápido"],
      "Se acepta cualquier certificado, también el de quien se haya puesto en medio.",
    ],
    [
      "TLS 1.3 deja enviar datos en el primer mensaje, y alguien podría grabarlos y repetirlos. ¿Para qué NO lo usarías?",
      ["Hacer un pago", "Abrir una noticia", "Descargar una foto", "Cargar la portada"],
      "Leer dos veces lo mismo no hace daño. Pagar dos veces, sí.",
    ],
  ),
  ...del(
    "en-quien-confia-tu-equipo",
    [
      "Una aplicación en Java rechaza un certificado que Chrome acepta. El servidor envía la cadena completa. ¿Dónde miras?",
      ["En las raíces que conoce Java", "En la clave privada del servidor", "En el DNS del servidor", "En la fecha del certificado"],
      "Java tiene su propio almacén, `cacerts`. Que Chrome conozca una raíz no quiere decir que la conozca Java.",
    ],
    [
      "Para usar la wifi de un hotel hay que instalar su certificado raíz. ¿Qué podría hacer el hotel después?",
      ["Hacerse pasar por cualquier web", "Nada, si la web usa HTTPS", "Solo ver qué webs visitas", "Leer tus claves privadas"],
      "Con su raíz en tu equipo puede fabricar un certificado de tu banco, y tu navegador lo dará por bueno.",
    ],
  ),
  ...del(
    "certificado-tambien-para-el-cliente",
    [
      "Alguien se conecta por mTLS con un certificado de tu CA, en fecha y sin anular. ¿Puede ver las nóminas?",
      ["Depende de los permisos que tenga", "Sí: para eso se usa mTLS", "No: mTLS es solo para servidores", "Sí, si su clave es de más de 2048 bits"],
      "El certificado dice quién es. Lo que puede hacer lo decide la aplicación.",
    ],
    [
      "El balanceador comprueba al cliente y le dice a la aplicación quién es en una cabecera. ¿Qué hay que asegurar?",
      ["Que solo se llegue a la aplicación por él", "Que la aplicación tenga el mismo certificado", "Que el cliente envíe también esa cabecera", "Que la cabecera lleve el certificado entero"],
      "Si hay otro camino, cualquiera escribe la cabecera a mano y entra con el nombre que quiera.",
    ],
  ),
  ...del(
    "firmar-documentos-y-programas",
    [
      "Un programa se firmó hace dos años y el certificado ha caducado. Aun así, el sistema acepta la firma. ¿Por qué?",
      ["Lleva un sello de tiempo de cuando valía", "Los programas no llevan certificado", "Se descargó por HTTPS", "La caducidad solo cuenta en las webs"],
      "El sello demuestra que la firma ya existía cuando el certificado era bueno.",
    ],
    [
      "La firma de un programa es correcta. ¿Qué te queda por decidir?",
      ["Si te fías de quien lo firma", "Si se ha estropeado al descargarlo", "Si alguien lo ha cambiado por el camino", "Si la firma es de este programa"],
      "Las otras tres ya las contesta la firma. Que quien firma sea de fiar, no.",
    ],
    [
      "Pides un sello de tiempo para un contrato confidencial. ¿Qué ve la autoridad que lo sella?",
      ["Una huella", "El contrato entero", "El contrato cifrado", "Tu clave privada"],
      "Le envías la huella y te la devuelve firmada junto con la hora. Del contrato no se entera.",
    ],
  ),

  // ---------- 6. La identidad ----------
  ...del(
    "demostrar-quien-eres",
    [
      "Inicias sesión sin problema, abres una carpeta y sale «acceso denegado». ¿Qué te ha parado?",
      ["La autorización", "La identificación", "La autenticación", "El cifrado"],
      "El sistema sabe quién eres. Lo que ha decidido es que esa carpeta no te toca.",
    ],
    [
      "¿En cuál de estos casos hay dos factores?",
      ["Un PIN y una tarjeta", "Una contraseña y un PIN", "La huella y la cara", "Dos contraseñas distintas"],
      "Algo que sabes y algo que tienes. En los demás se repite el tipo, y quien consigue uno suele conseguir el otro.",
    ],
    [
      "Alguien graba lo que envías para identificarte y lo repite al día siguiente. ¿Con qué se evita?",
      ["Con un reto distinto cada vez", "Con una contraseña de 30 caracteres", "Guardando las contraseñas con sal", "Cambiando la contraseña cada mes"],
      "Quien repite no necesita saber el secreto. Si la respuesta depende de algo nuevo, la de ayer no vale.",
    ],
    [
      "Una aplicación recibe un token de acceso de OAuth y da por hecho quién es el usuario. ¿Qué tendría que usar?",
      ["OpenID Connect", "Un token más largo", "CHAP", "Otro token de OAuth"],
      "OAuth da permiso para algo, no dice quién ha entrado. Eso lo añade OpenID Connect.",
    ],
  ),
  ...del(
    "ssh",
    [
      "Entras por SSH en el servidor de siempre y avisa de que su clave ha cambiado. ¿Qué haces primero?",
      ["Preguntar si lo han reinstalado", "Borrar la línea de `known_hosts`", "Cambiar tu clave privada", "Entrar con contraseña por esta vez"],
      "Puede ser una reinstalación o alguien en medio. Si borras la línea sin preguntar, nunca lo sabrás.",
    ],
    [
      "Alguien deja el equipo. ¿Dónde se le quita la entrada por SSH?",
      ["En el `authorized_keys` de cada servidor", "En el `known_hosts` de cada servidor", "En el `known_hosts` de su portátil", "En su portátil, borrando la clave"],
      "El permiso está en el servidor. De la clave de su portátil puede haber copias.",
    ],
  ),
  ...del(
    "kerberos",
    [
      "Presentas un ticket de Kerberos en el servidor de archivos. ¿Quién lo abre para comprobarlo?",
      ["El servidor de archivos, con su clave", "Tú, con tu contraseña", "El KDC, al que pregunta el servidor", "La CA de la empresa"],
      "Va cerrado con la clave de ese servicio, así que no tiene que preguntar a nadie.",
    ],
    [
      "¿Para qué llevan la hora las peticiones de Kerberos?",
      ["Para que no valga una grabada antes", "Para calcular la clave de sesión", "Para saber cuándo caduca la contraseña", "Para elegir el KDC más cercano"],
      "Si la hora se aleja más de unos minutos, se rechaza. Por eso los relojes tienen que ir bien.",
    ],
    [
      "Un atacante consigue la clave de `krbtgt`. ¿Hasta dónde llega?",
      ["A todo el dominio", "A un servicio", "A una persona", "A los tickets que ya se habían dado"],
      "Con esa clave se cierran los TGT, así que puede fabricar uno a nombre de cualquiera.",
    ],
  ),
  ...del(
    "sin-contrasenas",
    [
      "Una copia perfecta de la web de tu banco, en otro dominio, te pide la passkey. ¿Qué pasa?",
      ["Nada: no hay clave para ese dominio", "Firma, y el atacante se queda con la passkey", "Firma, y el atacante entra en tu cuenta", "Se bloquea la passkey de tu banco"],
      "El nombre del dominio lo pone el navegador, no la página. A ti te engaña el dibujo, a él no.",
    ],
    [
      "Exiges más parecido en un lector de huellas. ¿Qué cambia?",
      ["Entran menos extraños y te rechaza más a ti", "Entran menos extraños y te rechaza menos a ti", "Entran más extraños y te rechaza menos a ti", "Solo cambia lo que tarda"],
      "Al mover el umbral, un error baja y el otro sube. Para bajar los dos hace falta un lector mejor.",
    ],
  ),

  // ---------- 7. Las normas ----------
  ...del(
    "lo-que-promete-una-ca",
    [
      "«Dos operadores compararán el documento con la cara en una videollamada». ¿En qué documento de la CA va esto?",
      ["En la declaración de prácticas (CPS)", "En la política (CP)", "En la lista de anulados (CRL)", "En la solicitud (CSR)"],
      "Cuenta cómo lo hace. En la política iría lo que se exige: que se compruebe la identidad.",
    ],
    [
      "¿Cuál de estas reglas puede comprobar un auditor?",
      ["Los registros se guardarán siete años en otro servidor", "Los registros se guardarán el tiempo que haga falta", "Los registros se protegerán de forma adecuada", "Los registros estarán a salvo de cualquier ataque"],
      "Tiene un plazo y un sitio. Con las otras no sabrías qué enseñarle.",
    ],
    [
      "Haces un certificado en casa y le pones el OID de una política muy exigente. ¿Qué garantiza?",
      ["Nada: es un número que has escrito tú", "Que cumple esa política", "Que la clave está en un HSM", "Que lo aceptarán los navegadores"],
      "El número vale lo que valga quien firma. Y además tiene que haber alguien que lo exija.",
    ],
    [
      "¿Quién decide si una raíz entra en un navegador?",
      ["Quien hace el navegador", "El CA/Browser Forum", "La Unión Europea", "La propia CA"],
      "El foro acuerda las reglas mínimas. La lista la lleva cada navegador, y puede echar a quien quiera.",
    ],
    [
      "Una CA incumple las normas año tras año, pero nadie le ha robado la clave. ¿Qué le puede pasar?",
      ["Que los navegadores la retiren", "Nada, mientras no haya un robo", "Que sus certificados dejen de cifrar", "Que se publique su clave privada"],
      "Le pasó a Symantec en 2018 y a Entrust en 2024.",
    ],
  ),
  ...del(
    "firmas-con-valor-legal",
    [
      "Firmas un PDF con un certificado cualificado que tienes instalado en el ordenador. ¿Qué firma sale?",
      ["Avanzada", "Cualificada", "Simple", "Manuscrita"],
      "Para que sea cualificada, la clave tiene que estar en un dispositivo cualificado, como el chip del DNI.",
    ],
    [
      "Alguien acepta un presupuesto por correo y escribe su nombre al final. ¿Vale de algo como firma?",
      ["Sí, pero si lo discute hay que aportar pruebas", "No: sin certificado no hay firma", "Sí, lo mismo que en papel", "No, salvo que el correo vaya cifrado"],
      "Es una firma simple. No se puede rechazar solo por ser electrónica, aunque cueste más demostrarla.",
    ],
    [
      "¿Cómo compruebas que un prestador es cualificado?",
      ["En la lista de confianza de su país", "Por el tamaño de su clave", "Por lo que pone en su certificado", "Porque su raíz está en tu navegador"],
      "Lo que ponga el certificado lo ha escrito quien lo emite. La lista la publica el Estado.",
    ],
    [
      "Una empresa quiere que sus facturas salgan a nombre de la empresa y no de una persona. ¿Qué usa según eIDAS?",
      ["Un sello electrónico", "Un sello de tiempo", "Una firma simple", "Un certificado de web"],
      "Las personas firman y las empresas sellan. El sello de tiempo es otra cosa: solo dice la hora.",
    ],
    [
      "Para emitir un certificado has comprobado el DNI de una persona. ¿Qué haces con esa copia?",
      ["Guardar lo necesario y el tiempo justo", "Guardarla para siempre, por si acaso", "Meterla dentro del certificado", "Publicarla en el repositorio"],
      "Son datos personales. El certificado es público, así que tampoco es sitio para ellos.",
    ],
  ),

  // ---------- 8. Lo que viene ----------
  ...del(
    "renovar-sin-manos",
    [
      "El programa renovó el certificado anoche y la web sigue enseñando el viejo. ¿Qué es lo más probable?",
      ["Que nadie haya recargado el servidor", "Que la CA no lo haya firmado", "Que falte la CA intermedia", "Que el nuevo tenga otra clave"],
      "El archivo es nuevo y el servidor tiene el viejo en memoria. Vigila lo que se sirve, no el archivo.",
    ],
    [
      "En ACME, la CA pide publicar un código en la web. ¿Qué demuestra quien lo publica?",
      ["Que controla el dominio", "Que su empresa existe", "Que su web es de fiar", "Que tiene la clave de la CA"],
      "Es la comprobación de la RA, hecha por un programa. No dice nada de las intenciones de nadie.",
    ],
    [
      "¿Qué se gana con certificados que duran cada vez menos?",
      ["Que una clave robada sirva menos tiempo", "Que la conexión vaya más rápida", "Que el cifrado sea más fuerte", "Que no haga falta una CA"],
      "El cifrado es el mismo. Lo que cambia es que ya no depende todo de que la gente se entere de una anulación.",
    ],
    [
      "En la CA de una red de Windows, una plantilla deja escribir el nombre a quien pide el certificado. ¿Qué puede pasar?",
      ["Que alguien pida uno con otro nombre", "Que el certificado dure más de la cuenta", "Que la clave salga demasiado corta", "Que no se pueda renovar solo"],
      "Si la plantilla sirve para iniciar sesión, entra como quien ponga. Incluida la administradora.",
    ],
  ),
  ...del(
    "despues-de-la-cuantica",
    [
      "¿Cuál de estos aguanta mejor un ordenador cuántico grande?",
      ["AES-256", "RSA de 16 384 bits", "Una curva elíptica de 521 bits", "Diffie-Hellman de 8192 bits"],
      "Shor puede con los otros tres, por grande que sea la clave. Contra AES solo está Grover, y no llega.",
    ],
    [
      "¿Por qué corre más prisa cambiar el acuerdo de claves que las firmas?",
      ["Lo que se grabe hoy se podrá abrir mañana", "Las firmas ya son todas poscuánticas", "El acuerdo de claves es más lento", "Las firmas no usan claves"],
      "Una firma falsificada dentro de veinte años no se cuela en una conexión de hoy.",
    ],
    [
      "¿Para qué sirve ML-KEM?",
      ["Para acordar una clave", "Para firmar documentos", "Para calcular huellas", "Para repartir claves con fotones"],
      "Para firmar están ML-DSA y SLH-DSA. Lo de los fotones es criptografía cuántica, y es otra cosa.",
    ],
    [
      "Una conexión mezcla el secreto de X25519 con el de ML-KEM. Mañana se rompe ML-KEM. ¿Qué pasa con ella?",
      ["Sigue protegida por X25519", "Queda al descubierto", "Se queda cifrada a medias", "Hay que anular el certificado"],
      "Para llegar a la clave hacen falta los dos secretos. Por eso se usan juntos mientras el nuevo coge rodaje.",
    ],
  ),
  ...del(
    "identidad-sin-una-ca",
    [
      "En una cadena de bloques pone que cierta clave es de tu banco. ¿Qué está demostrado?",
      ["Que alguien lo apuntó ahí", "Que la clave es del banco", "Que el banco lo ha aprobado", "Que nadie ha robado esa clave"],
      "La cadena guarda igual de bien una verdad que una mentira.",
    ],
    [
      "Un hospital comprueba el título que llevas en el móvil como credencial verificable. ¿Qué tiene que saber de antemano?",
      ["Cuál es la clave de la universidad", "Cuál es la clave privada de tu móvil", "En qué cadena de bloques está", "La nota con la que acabaste"],
      "La firma de la universidad se comprueba con su clave pública. Alguien tiene que decir cuál es, como en una PKI.",
    ],
  ),
];
