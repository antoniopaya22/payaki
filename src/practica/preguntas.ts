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
      "En la entrada de la oficina hay un aviso de un corte de luz, sin firma ni remitente. ¿Qué propiedad falta?",
      ["Autenticación", "Confidencialidad", "Cifrado", "Disponibilidad"],
      "El contenido es público, así que la confidencialidad no es relevante. El problema es que no se conoce su origen.",
    ],
    [
      "Un proveedor ofrece un programa de cifrado con un algoritmo secreto «para que nadie pueda atacarlo». ¿Qué conviene hacer?",
      ["Descartarlo: solo la clave debe ser secreta", "Aceptarlo: cuanto menos se sepa, más seguro", "Aceptarlo si la clave es de 256 bits", "Pedir que combine dos algoritmos secretos"],
      "Un algoritmo público ha sido analizado por muchos especialistas. De uno secreto solo se conoce la opinión de quien lo vende.",
    ],
  ),
  ...del(
    "clave-compartida",
    [
      "Cifras dos mensajes con AES-GCM, con la misma clave y el mismo nonce. ¿Qué consecuencia tiene?",
      ["Se puede leer una parte y falsificar otros", "Ninguna, si la clave es de 256 bits", "El segundo mensaje no se puede descifrar", "Solo es un problema si los mensajes son iguales"],
      "Repetir el nonce con la misma clave elimina las dos garantías de AES-GCM: la confidencialidad y la detección de cambios.",
    ],
    [
      "En un equipo de 12 personas, cada pareja tiene su propia clave compartida. ¿Cuántas claves hay en total?",
      ["66", "12", "24", "132"],
      "12 · 11 / 2. Se divide entre dos porque la clave de Ana con Bruno es la misma que la de Bruno con Ana.",
    ],
  ),
  ...del(
    "huella-de-un-documento",
    [
      "Una web ofrece un programa y, junto a él, su huella SHA-256. La calculas y coincide. ¿Qué puedes descartar?",
      ["Que la descarga se haya dañado", "Que un atacante lo haya cambiado en la web", "Que el programa contenga un virus", "Que la web sea una imitación"],
      "Quien pueda cambiar el programa en esa web puede cambiar también la huella. Para detectarlo, la huella debe llegar por otro canal o estar firmada.",
    ],
    [
      "Se publica la huella SHA-256 de un PIN de cuatro cifras. ¿Se puede averiguar el PIN?",
      ["Sí: se prueban los 10 000 y se comparan", "No: SHA-256 no se puede invertir", "Solo con un ordenador cuántico", "Solo si se conoce también la sal"],
      "No es necesario invertir la función. Si hay pocas posibilidades, se calculan todas las huellas y se compara cuál coincide.",
    ],
  ),
  ...del(
    "dos-claves",
    [
      "Ana envía un vídeo de 4 GB a tres personas con cifrado híbrido. ¿Cuántas veces se cifra el vídeo?",
      ["Una, y la clave AES se cifra tres veces", "Tres, una con cada clave pública", "Una, con las tres claves públicas juntas", "Ninguna: solo se cifra la clave AES"],
      "El vídeo se cifra una sola vez con AES. Lo que se cifra tres veces es la clave, que ocupa 32 bytes.",
    ],
    [
      "Recibes un mensaje cifrado con tu clave pública que empieza por «Soy el director financiero». ¿Qué puedes asegurar?",
      ["Que era para ti, pero no quién lo envía", "Que lo ha escrito el director financiero", "Que el director financiero lo ha firmado", "Que el director tiene tu clave privada"],
      "Cualquiera puede tener tu clave pública. Para conocer el origen, el mensaje debe estar firmado.",
    ],
  ),
  ...del(
    "firma-digital",
    [
      "La firma de un contrato es correcta y el texto indica «a 15 de marzo». ¿Se firmó ese día?",
      ["No se sabe: la fecha la indica quien firma", "Sí: si fuera falsa, la firma no sería correcta", "Sí, si el certificado era válido ese día", "No: la firma no incluye las fechas"],
      "La firma protege la fecha frente a cambios posteriores, pero quien firma pudo indicar la que quisiera.",
    ],
    [
      "¿Por qué se firma la huella de un documento y no el documento completo?",
      ["Porque la firma opera con datos pequeños", "Para que nadie pueda leer el documento", "Para no necesitar la clave privada", "Para que la firma caduque con el documento"],
      "La huella tiene siempre el mismo tamaño y cambia si cambia el documento, por lo que sirve para representarlo.",
    ],
  ),

  // ---------- 2. Los algoritmos ----------
  ...del(
    "rsa",
    [
      "Dos dispositivos generaron sus claves RSA con poca aleatoriedad y comparten uno de los primos. ¿Qué puede obtener quien vea las dos claves públicas?",
      ["Las dos claves privadas", "Nada, mientras no conozca los primos", "Una de las dos claves, pero no la otra", "La posibilidad de firmar, pero no de descifrar"],
      "El máximo común divisor de los dos módulos es el primo repetido. A partir de él se obtiene el otro primo de cada clave.",
    ],
    [
      "Se cifra «aprobado» o «suspenso» con tu clave pública y RSA sin relleno. ¿Cómo puede averiguar el contenido un tercero?",
      ["Cifra las dos palabras y compara", "Factoriza tu clave pública", "No puede: le falta la clave privada", "Espera a que se repita el mensaje"],
      "Sin un componente aleatorio, el mismo mensaje produce siempre el mismo resultado, y la clave pública está al alcance de cualquiera.",
    ],
  ),
  ...del(
    "diffie-hellman",
    [
      "Un observador captura todo lo que se envía en un acuerdo Diffie-Hellman. ¿Puede obtener el secreto?",
      ["No: los exponentes no se envían", "Sí, si conoce los números p y g", "Sí: basta con multiplicar los dos valores", "No: los valores se envían cifrados"],
      "Los valores que se envían son públicos y van sin cifrar. Para calcular el secreto se necesita uno de los dos exponentes.",
    ],
    [
      "Un servicio usa Diffie-Hellman sin firmar nada y pasa de 2048 a 4096 bits. ¿Qué cambia para un atacante que intercepta la conexión?",
      ["Nada: hace un acuerdo con cada parte", "Ya no puede: el logaritmo es mayor", "Puede leer, pero no modificar", "Puede, pero tarda el doble"],
      "El atacante no necesita resolver ningún logaritmo. Aprovecha que nadie comprueba la identidad de la otra parte, y eso se resuelve con firmas.",
    ],
  ),
  ...del(
    "curvas-elipticas",
    [
      "¿Qué es la clave privada en una curva elíptica?",
      ["Un número: las veces que se suma el punto", "Un punto de la curva que no se publica", "La ecuación de la curva", "El punto de partida"],
      "La curva y el punto de partida son públicos. La clave pública es el punto que se obtiene como resultado.",
    ],
    [
      "Por un error, dos firmas ECDSA de documentos distintos utilizan el mismo número aleatorio. ¿Qué queda comprometido?",
      ["La clave privada", "Solo esas dos firmas", "Nada, si los documentos eran públicos", "La clave pública"],
      "Con las dos firmas se calcula el número repetido y, a partir de él, la clave. Es lo que ocurrió con la PlayStation 3.",
    ],
  ),
  ...del(
    "elegir-algoritmo",
    [
      "Dos servicios protegen sus mensajes con HMAC y una clave compartida, y discrepan sobre quién envió uno. ¿Qué puede determinar un tercero?",
      ["Que fue uno de los dos, pero no cuál", "Que fue el que tiene la clave privada", "Que el mensaje pudo modificarse en tránsito", "Que ninguno de los dos pudo hacerlo"],
      "Los dos tienen la misma clave, así que cualquiera de ellos pudo crearlo. Para atribuirlo a uno se necesita una firma.",
    ],
    [
      "Hay que guardar las contraseñas de los usuarios de una web. ¿Qué función es la adecuada?",
      ["Argon2id", "SHA-256 con sal", "AES-256", "HMAC con una clave fija"],
      "Se necesita una función lenta por diseño. SHA-256 es muy rápida, también con sal: permite probar millones de contraseñas por segundo.",
    ],
  ),
  ...del(
    "vida-de-una-clave",
    [
      "Hay un millón de archivos, cada uno con su clave, y una clave maestra que cifra todas esas claves. Al cambiar la maestra, ¿qué hay que volver a cifrar?",
      ["Las claves de los archivos", "El millón de archivos", "Solo los archivos que se hayan abierto", "Nada: basta con borrar la anterior"],
      "Es la ventaja de utilizar una clave maestra: solo se modifican unos bytes por archivo, no los archivos.",
    ],
    [
      "Pierdes la única copia de una clave que solo utilizabas para firmar. ¿Qué ocurre con lo que ya habías firmado?",
      ["Se sigue comprobando con la clave pública", "Deja de ser válido", "Hay que descifrarlo antes de que caduque", "Cualquiera puede modificarlo"],
      "Para comprobar una firma no se necesita la clave privada. Basta con crear otra para las firmas nuevas, y por eso no se guardan copias.",
    ],
  ),

  // ---------- 3. Los certificados ----------
  ...del(
    "de-quien-es-una-clave",
    [
      "¿Qué demuestra la firma de una solicitud de certificado (CSR)?",
      ["Que quien la creó tiene la clave privada", "Que el dominio pertenece al solicitante", "Que la CA la ha aceptado", "Que los datos incluidos son ciertos"],
      "Los datos los escribe el solicitante, sin ninguna garantía. Comprobarlos corresponde a la RA.",
    ],
    [
      "La RA aprueba por error la petición de un impostor y la CA la firma. ¿Qué mostrará el navegador?",
      ["Un certificado correcto", "Un aviso de emisor desconocido", "Una firma incorrecta", "Un certificado sin nombre"],
      "La firma es auténtica. Lo que es falso son los datos, y el navegador no puede saberlo.",
    ],
    [
      "Una empresa te pide tu clave privada para «prepararte el certificado». ¿Qué debes enviarle?",
      ["Solo la solicitud, con la clave pública", "La clave, cifrada con su clave pública", "La clave, con el compromiso de que la borre", "La clave, protegida con contraseña"],
      "Nadie necesita tu clave privada para emitir un certificado. Quien la tenga puede suplantarte.",
    ],
  ),
  ...del(
    "dentro-de-un-certificado",
    [
      "El sujeto es `CN=tienda.example` y el SAN solo incluye `www.tienda.example`. Accedes a `tienda.example`. ¿Qué ocurre?",
      ["Falla: el navegador comprueba el SAN", "Funciona: el CN coincide", "Funciona: www ya incluye el dominio", "Falla: el CN y el SAN deben ser iguales"],
      "Los navegadores ya no comprueban el CN. Si el nombre no figura en el SAN, el certificado no es válido.",
    ],
    [
      "¿Para cuál de estos nombres es válido un certificado de `*.tienda.example`?",
      ["`blog.tienda.example`", "`tienda.example`", "`es.blog.tienda.example`", "`blog-tienda.example`"],
      "El asterisco sustituye a un solo nivel del nombre. El dominio sin subdominio tampoco queda incluido.",
    ],
    [
      "Una intermedia incluye `CA:TRUE, pathlen:0`. ¿Qué puede firmar?",
      ["Webs, pero no otras CA", "Nada: el cero la desactiva", "Otras CA, pero no webs", "Webs y también otras CA"],
      "El número indica cuántas CA puede haber por debajo. Con un cero, ninguna.",
    ],
  ),
  ...del(
    "cadena-de-confianza",
    [
      "¿Por qué una web no necesita enviar el certificado de la raíz?",
      ["Porque el cliente ya debe tenerlo", "Porque la raíz es secreta", "Porque el navegador se lo pide a la CA", "Porque la raíz no tiene certificado"],
      "Si lo envía la propia web, no aporta ninguna garantía: cualquiera puede crear una raíz.",
    ],
    [
      "Un atacante instala en su servidor el certificado de tu banco, que es público. ¿En qué momento lo detecta el navegador?",
      ["Al pedirle que firme", "Al comprobar la firma de la CA", "Al comprobar las fechas", "Al comparar el nombre con el de la barra"],
      "El certificado es auténtico y sus datos son correctos. Lo que el atacante no tiene es la clave privada.",
    ],
    [
      "Una web funciona en tu portátil y en el móvil muestra «emisor desconocido». El servidor envía un solo certificado. ¿Cómo se corrige?",
      ["Enviando también la intermedia", "Enviando también la raíz", "Instalando en el móvil el certificado de la web", "Renovando el certificado"],
      "Algunos navegadores obtienen la intermedia por su cuenta y ocultan el error. Otros no.",
    ],
    [
      "Un atacante crea una raíz con el mismo nombre que una de las que tiene tu equipo y firma con ella. ¿Qué ocurre?",
      ["Se rechaza: la firma no corresponde a la clave auténtica", "Se acepta: el nombre coincide", "Se acepta si no ha caducado", "Se rechaza: dos raíces no pueden llamarse igual"],
      "El nombre sirve para localizar al emisor. Lo que decide es la firma, que se comprueba con la clave que ya tenía el equipo.",
    ],
  ),

  // ---------- 4. Los incidentes ----------
  ...del(
    "anular-un-certificado",
    [
      "Roban la clave de un servidor. Solicitas otro certificado con otra clave y lo instalas. ¿Qué queda por hacer?",
      ["Revocar el anterior", "Nada: el nuevo sustituye al anterior", "Recargar el servidor, y nada más", "Cambiar la raíz"],
      "El certificado anterior sigue siendo válido hasta su fecha de caducidad, y el atacante tiene su clave.",
    ],
    [
      "La propia web entrega la respuesta OCSP de su certificado. ¿Por qué se puede confiar en ella?",
      ["Porque la firma la CA", "Porque la web tiene un certificado válido", "Porque llega cifrada", "Porque lleva la hora de la web"],
      "La web solo la transmite. Si la modificara, la firma no sería correcta.",
    ],
    [
      "¿Qué hace un programa con «fallo permisivo» cuando no puede consultar si un certificado está revocado?",
      ["Continúa como si no lo estuviera", "Interrumpe la conexión", "Lo considera revocado", "Utiliza la clave de la raíz"],
      "Evita interrupciones, pero a un atacante que controle la red le basta con bloquear la consulta.",
    ],
    [
      "Tienes una CRL con una firma correcta, cuya próxima actualización estaba prevista para ayer. ¿Qué indica?",
      ["Que pueden faltar revocaciones recientes", "Que no ha habido revocaciones desde entonces", "Que todos los certificados están revocados", "Que la firma ha dejado de ser válida"],
      "La lista es auténtica, pero está desactualizada. Hay que obtener la nueva antes de decidir.",
    ],
  ),
  ...del(
    "proteger-una-ca",
    [
      "Roban la clave de una CA intermedia. ¿Quién revoca su certificado?",
      ["La raíz que lo firmó", "La propia intermedia, con otra clave", "Cada web que lo utilizaba", "Nadie: hay que esperar a que caduque"],
      "Revoca quien emitió. Por eso el robo de una intermedia se puede resolver con una revocación y el de la raíz no.",
    ],
    [
      "¿Por qué no es eficaz que una raíz comprometida se revoque a sí misma?",
      ["El atacante puede firmar lo contrario", "Las raíces no tienen número de serie", "Las listas no admiten certificados de CA", "La raíz está siempre desconectada"],
      "El atacante también tiene la clave que firmaría la revocación. La única solución es retirarla de todos los equipos.",
    ],
    [
      "¿Cuál de estas frases describe una vulnerabilidad?",
      ["Una sola persona puede emitir sin aprobación", "Un exempleado quiere obtener certificados falsos", "Se exigen dos personas para utilizar la clave", "Ayer se emitieron tres certificados falsos"],
      "El exempleado es la amenaza, las dos personas son el control y las emisiones de ayer son un incidente.",
    ],
  ),
  ...del(
    "certificados-a-la-vista",
    [
      "Una CA es víctima de un engaño y emite un certificado para tu dominio. ¿Qué aporta Certificate Transparency?",
      ["Lo hace público", "Impide que se emita", "Lo revoca al detectarlo", "Avisa a quien visite la web"],
      "Permite detectar la emisión, no impedirla, y solo si alguien supervisa los registros.",
    ],
    [
      "Quieres que solo una CA concreta pueda emitir para tu dominio. ¿Dónde se indica?",
      ["En un registro CAA del DNS", "En el SCT del certificado", "En una lista de revocación", "En la configuración de OCSP"],
      "Las CA públicas están obligadas a consultar ese registro antes de emitir.",
    ],
    [
      "El operador de un registro público borra una entrada antigua. ¿Qué permite detectarlo?",
      ["Cambia la huella raíz del árbol", "Caducan los demás certificados", "Falla la firma del certificado borrado", "Nada: el registro es suyo"],
      "Cada huella se calcula a partir de las inferiores. Si falta una, la raíz no puede coincidir con la que se firmó.",
    ],
  ),

  // ---------- 5. El uso ----------
  ...del(
    "tls-paso-a-paso",
    [
      "En TLS 1.3, ¿para qué utiliza el servidor la clave privada de su certificado?",
      ["Para firmar la negociación", "Para cifrar las páginas", "Para descifrar la clave que envía el navegador", "Para cifrar su certificado"],
      "La firma demuestra su identidad. Las páginas se cifran con claves que proceden del acuerdo y se borran al terminar.",
    ],
    [
      "Un programa se conecta a un servidor con `curl -k`. ¿Qué consecuencia tiene?",
      ["Cifra sin comprobar la identidad", "Se conecta sin cifrar", "Omite solo la fecha del certificado", "Ninguna, salvo que es más rápido"],
      "Se acepta cualquier certificado, también el de un atacante que intercepte la conexión.",
    ],
    [
      "TLS 1.3 permite enviar datos en el primer mensaje, que un tercero podría grabar y repetir. ¿Para qué operación no es adecuado?",
      ["Hacer un pago", "Abrir una noticia", "Descargar una foto", "Cargar la portada"],
      "Repetir una lectura no tiene consecuencias. Repetir un pago, sí.",
    ],
  ),
  ...del(
    "en-quien-confia-tu-equipo",
    [
      "Una aplicación en Java rechaza un certificado que Chrome acepta. El servidor envía la cadena completa. ¿Qué hay que revisar?",
      ["Las raíces que incluye Java", "La clave privada del servidor", "El DNS del servidor", "La fecha del certificado"],
      "Java utiliza su propio almacén, `cacerts`. Que Chrome incluya una raíz no implica que la incluya Java.",
    ],
    [
      "Para utilizar la wifi de un hotel hay que instalar su certificado raíz. ¿Qué podría hacer el hotel después?",
      ["Suplantar cualquier web", "Nada, si la web usa HTTPS", "Ver solo qué webs visitas", "Leer tus claves privadas"],
      "Con su raíz en tu equipo puede emitir un certificado de tu banco, y el navegador lo aceptará.",
    ],
  ),
  ...del(
    "certificado-tambien-para-el-cliente",
    [
      "Un cliente se conecta por mTLS con un certificado de tu CA, vigente y sin revocar. ¿Puede consultar las nóminas?",
      ["Depende de los permisos que tenga", "Sí: para eso se utiliza mTLS", "No: mTLS es solo para servidores", "Sí, si su clave es de más de 2048 bits"],
      "El certificado acredita la identidad. Los permisos los decide la aplicación.",
    ],
    [
      "El balanceador comprueba al cliente e indica su identidad a la aplicación en una cabecera. ¿Qué hay que garantizar?",
      ["Que solo se acceda a la aplicación por él", "Que la aplicación tenga el mismo certificado", "Que el cliente envíe también esa cabecera", "Que la cabecera incluya el certificado completo"],
      "Si existe otra vía de acceso, cualquiera puede escribir la cabecera y suplantar a otro cliente.",
    ],
  ),
  ...del(
    "firmar-documentos-y-programas",
    [
      "Un programa se firmó hace dos años y el certificado ha caducado, pero el sistema acepta la firma. ¿Por qué?",
      ["Incluye un sello de tiempo de cuando era válido", "Los programas no llevan certificado", "Se descargó por HTTPS", "La caducidad solo se aplica a las webs"],
      "El sello demuestra que la firma ya existía cuando el certificado estaba vigente.",
    ],
    [
      "La firma de un programa es correcta. ¿Qué queda por decidir?",
      ["Si confías en quien lo firma", "Si se ha dañado al descargarlo", "Si alguien lo ha modificado en tránsito", "Si la firma corresponde a este programa"],
      "La firma ya responde a las otras tres. No indica si quien firma es de confianza.",
    ],
    [
      "Solicitas un sello de tiempo para un contrato confidencial. ¿Qué recibe la autoridad de sellado?",
      ["Una huella", "El contrato completo", "El contrato cifrado", "Tu clave privada"],
      "Se envía la huella, y la autoridad la devuelve firmada junto con la hora. No accede al contenido del contrato.",
    ],
  ),

  // ---------- 6. La identidad ----------
  ...del(
    "demostrar-quien-eres",
    [
      "Inicias sesión correctamente, abres una carpeta y aparece «acceso denegado». ¿Qué control ha actuado?",
      ["La autorización", "La identificación", "La autenticación", "El cifrado"],
      "El sistema conoce tu identidad y ha determinado que no tienes permiso para esa carpeta.",
    ],
    [
      "¿En cuál de estos casos hay dos factores?",
      ["Un PIN y una tarjeta", "Una contraseña y un PIN", "La huella y la cara", "Dos contraseñas distintas"],
      "Combina algo que se sabe y algo que se tiene. En los demás se repite el tipo de prueba.",
    ],
    [
      "Un atacante graba lo que envías para identificarte y lo repite al día siguiente. ¿Cómo se evita?",
      ["Con un reto distinto en cada acceso", "Con una contraseña de 30 caracteres", "Guardando las contraseñas con sal", "Cambiando la contraseña cada mes"],
      "Para repetirlo no necesita conocer el secreto. Si la respuesta depende de un valor nuevo, la anterior no es válida.",
    ],
    [
      "Una aplicación recibe un token de acceso de OAuth y deduce de él la identidad del usuario. ¿Qué debería utilizar?",
      ["OpenID Connect", "Un token más largo", "CHAP", "Otro token de OAuth"],
      "OAuth concede un permiso, no acredita la identidad. OpenID Connect añade esa función.",
    ],
  ),
  ...del(
    "ssh",
    [
      "Accedes por SSH a un servidor conocido y aparece un aviso de que su clave ha cambiado. ¿Qué debes hacer primero?",
      ["Confirmar si lo han reinstalado", "Borrar la línea de `known_hosts`", "Cambiar tu clave privada", "Acceder con contraseña por esta vez"],
      "Puede deberse a una reinstalación o a una interceptación. Si se borra la línea sin comprobarlo, no hay forma de saberlo.",
    ],
    [
      "Una persona deja el equipo. ¿Dónde se retira su acceso por SSH?",
      ["En el `authorized_keys` de cada servidor", "En el `known_hosts` de cada servidor", "En el `known_hosts` de su portátil", "En su portátil, borrando la clave"],
      "El permiso está en el servidor. Puede haber copias de la clave de su portátil.",
    ],
  ),
  ...del(
    "kerberos",
    [
      "Presentas un ticket de Kerberos en el servidor de archivos. ¿Quién lo descifra para comprobarlo?",
      ["El servidor de archivos, con su clave", "Tú, con tu contraseña", "El KDC, al que consulta el servidor", "La CA de la empresa"],
      "Está cifrado con la clave de ese servicio, así que no necesita consultar a nadie.",
    ],
    [
      "¿Por qué incluyen la hora las peticiones de Kerberos?",
      ["Para rechazar las que se repitan más tarde", "Para calcular la clave de sesión", "Para saber cuándo caduca la contraseña", "Para elegir el KDC más cercano"],
      "Si la diferencia supera unos minutos, se rechaza. Por eso los relojes deben estar sincronizados.",
    ],
    [
      "Un atacante consigue la clave de `krbtgt`. ¿Qué alcance tiene?",
      ["Todo el dominio", "Un servicio", "Una persona", "Los tickets ya emitidos"],
      "Con esa clave se cifran los TGT, así que puede crear uno a nombre de cualquier usuario.",
    ],
  ),
  ...del(
    "sin-contrasenas",
    [
      "Una copia exacta de la web de tu banco, en otro dominio, te pide la passkey. ¿Qué ocurre?",
      ["Nada: no hay clave para ese dominio", "Firma, y el atacante obtiene la passkey", "Firma, y el atacante accede a tu cuenta", "Se bloquea la passkey de tu banco"],
      "El dominio lo comprueba el navegador, no la persona. El aspecto de la página no influye.",
    ],
    [
      "Aumentas el grado de coincidencia exigido en un lector de huellas. ¿Qué cambia?",
      ["Menos accesos indebidos y más rechazos", "Menos accesos indebidos y menos rechazos", "Más accesos indebidos y menos rechazos", "Solo el tiempo de lectura"],
      "Al modificar el umbral, un error disminuye y el otro aumenta. Para reducir los dos se necesita un lector mejor.",
    ],
  ),

  // ---------- 7. Las normas ----------
  ...del(
    "lo-que-promete-una-ca",
    [
      "«Dos operadores compararán el documento con la cara en una videollamada». ¿A qué documento de la CA corresponde?",
      ["A la declaración de prácticas (CPS)", "A la política (CP)", "A la lista de revocación (CRL)", "A la solicitud (CSR)"],
      "Describe cómo se realiza. En la política figuraría el requisito: que se compruebe la identidad.",
    ],
    [
      "¿Cuál de estos requisitos puede comprobar un auditor?",
      ["Los registros se guardarán siete años en otro servidor", "Los registros se guardarán el tiempo necesario", "Los registros se protegerán de forma adecuada", "Los registros estarán a salvo de cualquier ataque"],
      "Indica un plazo y un lugar. Los demás no se pueden contrastar con ninguna evidencia.",
    ],
    [
      "Creas un certificado propio e incluyes el OID de una política muy exigente. ¿Qué garantiza?",
      ["Nada: es un número que has escrito tú", "Que cumple esa política", "Que la clave está en un HSM", "Que lo aceptarán los navegadores"],
      "El valor del identificador depende de la confianza en quien firma y de que alguien lo exija al validar.",
    ],
    [
      "¿Quién decide si una raíz se incluye en un navegador?",
      ["El fabricante del navegador", "El CA/Browser Forum", "La Unión Europea", "La propia CA"],
      "El foro acuerda los requisitos mínimos. Cada fabricante gestiona su lista y puede retirar una CA.",
    ],
    [
      "Una CA incumple las normas de forma reiterada, sin que le hayan robado la clave. ¿Qué consecuencia puede tener?",
      ["Que los navegadores la retiren", "Ninguna, mientras no haya un robo", "Que sus certificados dejen de cifrar", "Que se publique su clave privada"],
      "Les ocurrió a Symantec en 2018 y a Entrust en 2024.",
    ],
  ),
  ...del(
    "firmas-con-valor-legal",
    [
      "Firmas un PDF con un certificado cualificado instalado en el ordenador. ¿Qué tipo de firma es?",
      ["Avanzada", "Cualificada", "Simple", "Manuscrita"],
      "Para que sea cualificada, la clave debe estar en un dispositivo cualificado, como el chip del DNI.",
    ],
    [
      "Una persona acepta un presupuesto por correo y escribe su nombre al final. ¿Tiene valor como firma?",
      ["Sí, aunque puede requerir otras pruebas", "No: sin certificado no hay firma", "Sí, el mismo que en papel", "No, salvo que el correo esté cifrado"],
      "Es una firma simple. No se puede rechazar solo por ser electrónica, aunque sea más difícil de acreditar.",
    ],
    [
      "¿Cómo se comprueba que un prestador es cualificado?",
      ["En la lista de confianza de su país", "Por el tamaño de su clave", "Por lo que indica su certificado", "Porque su raíz está en el navegador"],
      "El contenido del certificado lo escribe quien lo emite. La lista la publica el Estado.",
    ],
    [
      "Una empresa quiere emitir sus facturas a nombre de la entidad y no de una persona. ¿Qué debe utilizar según eIDAS?",
      ["Un sello electrónico", "Un sello de tiempo", "Una firma simple", "Un certificado de web"],
      "Las personas físicas firman y las jurídicas sellan. El sello de tiempo tiene otra función: acreditar la hora.",
    ],
    [
      "Para emitir un certificado has comprobado el DNI de una persona. ¿Qué se hace con esa copia?",
      ["Conservar lo necesario durante el plazo fijado", "Conservarla de forma indefinida", "Incluirla en el certificado", "Publicarla en el repositorio"],
      "Son datos personales. El certificado es público, así que tampoco deben incluirse en él.",
    ],
  ),

  // ---------- 8. El futuro ----------
  ...del(
    "renovar-sin-manos",
    [
      "El programa renovó el certificado anoche y la web sigue presentando el anterior. ¿Cuál es la causa más probable?",
      ["No se ha recargado el servidor", "La CA no lo ha firmado", "Falta la CA intermedia", "El nuevo tiene otra clave"],
      "El archivo es nuevo, pero el servidor mantiene el anterior en memoria. Conviene supervisar lo que se sirve, no el archivo.",
    ],
    [
      "En ACME, la CA pide publicar un código en la web. ¿Qué demuestra quien lo publica?",
      ["Que controla el dominio", "Que su empresa existe", "Que su web es de confianza", "Que tiene la clave de la CA"],
      "Equivale a la comprobación de la RA, automatizada. No aporta información sobre las intenciones del solicitante.",
    ],
    [
      "¿Qué ventaja tienen los certificados de menor duración?",
      ["Una clave robada es útil menos tiempo", "La conexión es más rápida", "El cifrado es más fuerte", "No se necesita una CA"],
      "El cifrado es el mismo. Se reduce la dependencia de que los clientes consulten la revocación.",
    ],
    [
      "En la CA de una red de Windows, una plantilla permite que el solicitante escriba el nombre del certificado. ¿Qué riesgo supone?",
      ["Que se solicite uno a nombre de otra persona", "Que el certificado dure más de lo previsto", "Que la clave sea demasiado corta", "Que no se pueda renovar de forma automática"],
      "Si la plantilla permite iniciar sesión, el solicitante puede acceder como cualquier usuario, incluso como administrador.",
    ],
  ),
  ...del(
    "despues-de-la-cuantica",
    [
      "¿Cuál de estos algoritmos resiste mejor un ordenador cuántico de gran tamaño?",
      ["AES-256", "RSA de 16 384 bits", "Una curva elíptica de 521 bits", "Diffie-Hellman de 8192 bits"],
      "El algoritmo de Shor rompe los otros tres con cualquier tamaño de clave. Contra AES solo se conoce el de Grover, que no es suficiente.",
    ],
    [
      "¿Por qué es más urgente cambiar el acuerdo de claves que las firmas?",
      ["Lo que se grabe hoy podrá descifrarse", "Las firmas ya son todas poscuánticas", "El acuerdo de claves es más lento", "Las firmas no utilizan claves"],
      "Una firma falsificada dentro de veinte años no afecta a una conexión de hoy.",
    ],
    [
      "¿Para qué se utiliza ML-KEM?",
      ["Para acordar una clave", "Para firmar documentos", "Para calcular huellas", "Para distribuir claves con fotones"],
      "Para firmar se utilizan ML-DSA y SLH-DSA. La distribución con fotones es criptografía cuántica, una tecnología distinta.",
    ],
    [
      "Una conexión combina el secreto de X25519 con el de ML-KEM y, tiempo después, se rompe ML-KEM. ¿Qué ocurre con ella?",
      ["Sigue protegida por X25519", "Queda al descubierto", "Queda cifrada solo en parte", "Hay que revocar el certificado"],
      "Para obtener la clave se necesitan los dos secretos. Por eso se combinan mientras el algoritmo nuevo acumula años de análisis.",
    ],
  ),
  ...del(
    "identidad-sin-una-ca",
    [
      "En una cadena de bloques consta que una clave pertenece a tu banco. ¿Qué queda demostrado?",
      ["Que alguien lo registró", "Que la clave es del banco", "Que el banco lo ha aprobado", "Que nadie ha robado esa clave"],
      "La cadena garantiza que el registro no se ha modificado, no que su contenido sea cierto.",
    ],
    [
      "Un hospital comprueba el título que presentas como credencial verificable. ¿Qué necesita conocer de antemano?",
      ["La clave pública de la universidad", "La clave privada de tu móvil", "La cadena de bloques en la que está", "La nota media del expediente"],
      "La firma de la universidad se comprueba con su clave pública. Alguien debe acreditar cuál es, igual que en una PKI.",
    ],
  ),
];
