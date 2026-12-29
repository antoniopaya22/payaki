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
  // ---------- 1. Introducción a la criptografía ----------
  ...del(
    "historia-de-la-criptografia",
    [
      "Un texto largo se cifra cambiando cada letra por otra, siempre la misma. ¿Qué permite leerlo sin la clave?",
      ["Contar cuántas veces aparece cada letra", "Probar uno a uno los 25 desplazamientos", "Factorizar la clave", "Conocer el nombre del destinatario"],
      "La sustitución conserva la frecuencia de las letras de cada idioma. Hay demasiadas claves para probarlas, pero no hace falta.",
    ],
    [
      "¿Por qué se sustituyó DES por AES?",
      ["Su clave era demasiado corta", "Su funcionamiento era secreto", "No permitía firmar", "Solo cifraba texto"],
      "Con 56 bits, la clave se encontró por fuerza bruta en 1998. AES utiliza claves de 128 bits o más.",
    ],
  ),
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
    "mecanismos-y-protocolos",
    [
      "Encuentras `X25519` en la configuración de un servidor. ¿Para qué se utiliza?",
      ["Para acordar una clave", "Para firmar el certificado", "Para cifrar los datos", "Para calcular huellas"],
      "Es Diffie-Hellman sobre una curva elíptica. El que firma es Ed25519, de nombre parecido.",
    ],
    [
      "Una conexión cifra los datos, pero no comprueba ningún certificado. ¿Qué ataque sigue siendo posible?",
      ["Suplantar al servidor", "Leer los datos sin intervenir", "Averiguar la clave AES", "Ninguno, porque va cifrada"],
      "Quien se limita a escuchar no ve nada. Quien se interpone puede acordar una clave con cada parte.",
    ],
    [
      "Una empresa quiere proteger todo el tráfico entre dos oficinas sin modificar las aplicaciones. ¿Qué protocolo encaja?",
      ["IPsec", "SSH", "TLS en cada aplicación", "Kerberos"],
      "IPsec actúa en la capa de red y protege todo lo que pasa entre las dos sedes, como en una VPN.",
    ],
  ),
  // ---------- 2. Infraestructura de clave pública (PKI) ----------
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
  ...del(
    "vida-de-un-certificado",
    [
      "La CA ha emitido el certificado nuevo y está copiado en el servidor, pero los usuarios siguen recibiendo el anterior. ¿Qué falta?",
      ["Recargar el servicio", "Revocar el nuevo", "Instalar la raíz", "Esperar a que caduque el anterior"],
      "El programa sigue utilizando el que cargó al arrancar. Muchos servidores no leen el archivo hasta que se recarga la configuración.",
    ],
    [
      "¿Dónde conviene comprobar que una renovación ha terminado?",
      ["En cada nodo, conectándose desde fuera", "En el inventario de certificados", "En el correo de confirmación de la CA", "En la carpeta del servidor principal"],
      "Es la única comprobación que muestra lo que reciben los usuarios. Las demás indican que se ha hecho una parte.",
    ],
  ),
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
  // ---------- 3. Algoritmos de criptografía de clave pública ----------
  ...del(
    "rsa",
    [
      "Intentas cifrar un documento de 5 KB directamente con RSA-OAEP y una clave de 3072 bits. ¿Qué ocurre?",
      ["Da un error, porque no cabe", "Se cifra, pero más despacio", "Se cifra sin protección del relleno", "Se divide en bloques automáticamente"],
      "Con SHA-256 caben 318 bytes. Por eso se cifra el documento con AES y solo se protege con RSA la clave.",
    ],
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
    "elegir-algoritmo",
    [
      "Una conexión acuerda la clave con RSA de 2048 bits y cifra con AES-256. ¿Qué nivel de seguridad ofrece?",
      ["112 bits", "256 bits", "2048 bits", "184 bits, la media de los dos"],
      "El nivel lo determina el componente más débil. Una clave RSA de 2048 bits equivale a unos 112.",
    ],
    [
      "Hay que guardar las contraseñas de los usuarios de una web. ¿Qué función es la adecuada?",
      ["Argon2id", "SHA-256 con sal", "AES-256", "HMAC con una clave fija"],
      "Se necesita una función lenta por diseño. SHA-256 es muy rápida, también con sal: permite probar millones de contraseñas por segundo.",
    ],
  ),
  // ---------- 4. Protocolos de autenticación ----------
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
    "de-ssl-a-tls",
    [
      "Capturas una visita a una web con TLS 1.3. ¿Qué dato puedes leer?",
      ["El nombre de la web", "El certificado del servidor", "La dirección completa de la página", "La cookie de la sesión"],
      "El nombre viaja en el primer mensaje, salvo que se utilice Encrypted Client Hello. En TLS 1.2 se vería también el certificado.",
    ],
    [
      "Un equipo antiguo solo admite TLS 1.0 y tiene que conectarse a tu servidor. ¿Cuál es la opción más adecuada?",
      ["Conectarlo a través de una pasarela", "Activar TLS 1.0 para todos los clientes", "Activar SSL 3.0 como reserva", "Desactivar TLS en ese puerto"],
      "La pasarela admite la versión antigua solo para ese equipo. Activarla en el servidor expone también a los demás clientes antiguos.",
    ],
    [
      "¿En qué se diferencia HTTPS de HTTP?",
      ["El mismo HTTP viaja dentro de TLS", "Utiliza otro formato de página", "Comprueba la identidad del visitante", "Cifra solo las contraseñas"],
      "HTTP no cambia. TLS se sitúa entre la aplicación y TCP, y protege todo lo que se transmite.",
    ],
  ),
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
  // ---------- 5. Firmas digitales ----------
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
  ...del(
    "validar-una-firma",
    [
      "La firma de un contrato se corresponde con el documento, pero el certificado se revocó y no hay sello de tiempo. ¿Cuál es el resultado?",
      ["Indeterminada", "Válida", "No válida", "Depende del tamaño de la clave"],
      "No se puede saber si se firmó antes o después de la revocación. Con un sello anterior, la firma sería válida.",
    ],
    [
      "¿Cuál de estas comprobaciones se puede hacer sin conexión y da siempre el mismo resultado?",
      ["Que la firma corresponda al documento", "Que el certificado no se haya revocado", "Que la CA siga siendo de confianza", "Que el firmante siga en la empresa"],
      "Verificar es una operación matemática. Validar depende, además, de la confianza y del momento.",
    ],
    [
      "Consultas en la web de una CA el certificado de quien firmó un PDF y figura como vigente. ¿Qué queda por comprobar?",
      ["Que el PDF no se haya modificado", "Nada, si el certificado está vigente", "Que el PDF se abra correctamente", "Que la CA sea española"],
      "El estado del certificado no dice nada del documento. Para eso hay que validar la firma, por ejemplo con VALIDe.",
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
  ...del(
    "algoritmos-de-firma",
    [
      "Dos servicios protegen sus mensajes con HMAC y una clave compartida, y discrepan sobre quién envió uno. ¿Qué puede determinar un tercero?",
      ["Que fue uno de los dos, pero no cuál", "Que fue el que tiene la clave privada", "Que el mensaje pudo modificarse en tránsito", "Que ninguno de los dos pudo hacerlo"],
      "Los dos tienen la misma clave, así que cualquiera de ellos pudo crearlo. Para atribuirlo a uno se necesita una firma.",
    ],
    [
      "¿Qué ventaja tiene Ed25519 frente a ECDSA?",
      ["No depende del azar en cada firma", "Sus claves son secretas", "Resiste a un ordenador cuántico", "Lo admiten todas las CA de web"],
      "Obtiene el número secreto a partir de la clave y del mensaje, así que no puede repetirlo por un fallo del generador.",
    ],
    [
      "En «ECDSA con P-384 y SHA-384», ¿qué es P-384?",
      ["La curva", "El algoritmo de firma", "La función resumen", "El tamaño de la firma"],
      "ECDSA es el algoritmo y SHA-384, la función resumen. El nombre completo indica los tres elementos.",
    ],
  ),
  // ---------- 6. Gestión de claves ----------
  ...del(
    "vida-de-una-clave",
    [
      "Se clonan cien máquinas virtuales de una misma imagen y cada una genera su clave al arrancar. ¿Qué riesgo hay?",
      ["Que varias generen la misma clave", "Que las claves caduquen a la vez", "Que las claves sean demasiado largas", "Que haga falta un HSM en cada una"],
      "Si arrancan en el mismo estado, el generador puede producir los mismos valores. Hay que garantizar que cada una dispone de azar propio.",
    ],
    [
      "Un servidor nuevo necesita una clave privada para su certificado. ¿Dónde debe generarse?",
      ["En el propio servidor", "En la CA, que se la enviará", "En el equipo de quien lo administra", "En un generador de claves en línea"],
      "Así no tiene que transmitirse. A la CA solo se le envía la pública, dentro de la solicitud.",
    ],
    [
      "Una clave de 128 bits se obtiene a partir de la hora en que se instaló el programa. ¿Es segura?",
      ["No, hay pocas horas posibles", "Sí, porque tiene 128 bits de longitud", "Sí, si la hora incluye los segundos", "No, debería tener 256 bits"],
      "El tamaño no indica la entropía. Un atacante solo tiene que probar los instantes razonables.",
    ],
  ),
  ...del(
    "guardar-claves",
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
    [
      "Una aplicación solo puede pedir firmas a un servicio de claves. ¿Qué consigue un intruso que la controle?",
      ["Firmar mientras mantenga el acceso", "Copiar la clave privada", "Borrar el registro de uso", "Nada, la clave está protegida"],
      "No puede llevarse la clave, pero sí utilizarla. Al expulsarlo deja de poder firmar, y el registro indica qué firmó.",
    ],
    [
      "¿Quién debería poder borrar el registro de uso de las claves?",
      ["Nadie que las administre o las utilice", "El administrador de claves", "La aplicación que las utiliza", "El auditor, después de revisarlo"],
      "El registro solo sirve como prueba si no lo puede modificar quien podría aparecer en él.",
    ],
  ),
  ...del(
    "rotar-claves",
    [
      "Empiezas a firmar con K2 y retiras K1 ese mismo día. ¿Qué puede ocurrir?",
      ["Que se rechacen mensajes legítimos", "Que K2 no funcione", "Que K1 siga aceptándose", "Que haya que revocar K2"],
      "Puede haber mensajes firmados con K1 que todavía no se han comprobado. Hay que aceptar las dos claves durante un tiempo.",
    ],
    [
      "Se revoca una clave robada en el servicio A, pero nadie avisa al servicio B. ¿Qué ocurre?",
      ["B sigue aceptando al atacante", "B la rechaza, porque está revocada", "La firma del atacante deja de ser correcta", "A vuelve a aceptarla"],
      "La firma sigue siendo matemáticamente correcta. Cada servicio la aceptará hasta que conozca la revocación.",
    ],
    [
      "¿Por qué no se puede destruir una clave de cifrado en cuanto se sustituye?",
      ["Hace falta para leer los datos antiguos", "Hay que enviarla antes a la CA", "Podría volver a generarse", "La nueva depende de ella"],
      "Lo que se cifró con ella solo se puede leer con ella. Antes hay que cifrar de nuevo esos datos o dejar de necesitarlos.",
    ],
  ),
  // ---------- 7. Políticas y prácticas de certificación (CP/CPS) ----------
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
    "auditar-una-ca",
    [
      "Quieres saber cuánto tarda una CA en revocar un certificado. ¿Dónde lo buscas?",
      ["En su CPS, en el ciclo de vida", "En una extensión del propio certificado", "En la lista de revocación", "En la norma X.509"],
      "La revocación, con sus plazos, forma parte del capítulo 4 en la estructura del RFC 3647.",
    ],
    [
      "Una auditoría encuentra tres emisiones sin comprobar la identidad. Se comprueban las tres. ¿Es suficiente?",
      ["No, hay que corregir la causa", "Sí, ya no falta ninguna", "Sí, si no han dado problemas", "No, hay que cerrar la CA"],
      "Resolver los casos corrige el pasado. Si el procedimiento sigue permitiéndolo, volverá a ocurrir.",
    ],
    [
      "Se cuestiona un certificado emitido hace tres años. ¿Con qué versión de la CPS se evalúa?",
      ["Con la vigente cuando se emitió", "Con la actual", "Con la más exigente de las dos", "Con la que elija el auditor"],
      "Por eso se conservan las versiones anteriores, con sus fechas.",
    ],
  ),
  ...del(
    "datos-personales",
    [
      "Una empresa emite certificados para que su personal acceda a la red. ¿Qué dato sobra?",
      ["La fecha de nacimiento", "El identificador de empleado", "La clave pública", "La fecha de caducidad"],
      "No es necesaria para esa finalidad. El certificado se muestra en cada conexión y no se puede corregir.",
    ],
    [
      "Solicitas a una CA pública un certificado para `ana-ruiz.empresa.example`. ¿Qué consecuencia tiene?",
      ["El nombre quedará publicado sin plazo", "Solo lo verán la CA y la empresa", "Se borrará cuando caduque", "Se publicará únicamente la clave"],
      "Los certificados de web se inscriben en Certificate Transparency, que no permite eliminar entradas.",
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
  // ---------- 8. Seguridad en la infraestructura de clave pública ----------
  ...del(
    "amenazas-a-una-pki",
    [
      "Un operador aprueba una solicitud porque quien llama dice tener mucha prisa. ¿Qué vulnerabilidad ha permitido el ataque?",
      ["Un procedimiento que admite excepciones", "Una clave demasiado corta", "Una CRL sin actualizar", "Un HSM mal configurado"],
      "Es ingeniería social. Se evita con formación y con comprobaciones que no se puedan saltar por teléfono.",
    ],
    [
      "Un programa añade su propia raíz al almacén de confianza de un equipo. ¿Qué consigue?",
      ["Que el equipo acepte sus certificados", "Copiar la clave de una CA pública", "Revocar certificados ajenos", "Descifrar lo ya grabado"],
      "Cualquier cadena que termine en esa raíz se dará por buena, también para la web de un banco.",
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
    "vigilar-una-pki",
    [
      "El HSM de una CA registra 8 firmas y la RA, 7 solicitudes aprobadas. ¿Qué es lo primero que hay que hacer?",
      ["Averiguar a qué corresponde la octava", "Reinstalar de inmediato el servidor de la CA", "Borrar los dos registros y empezar de nuevo", "Aumentar el límite de firmas"],
      "Puede ser una operación legítima, como firmar una CRL, o una emisión que nadie aprobó. Hay que identificarla.",
    ],
    [
      "¿Por qué se envían los registros de la CA a otro sistema?",
      ["Para que un intruso no pueda modificarlos", "Para ahorrar espacio en el disco", "Para que el HSM funcione más rápido", "Para publicarlos en internet"],
      "Quien controle el servidor de la CA podría borrar su rastro si los registros solo estuvieran allí.",
    ],
    [
      "Una regla genera cien avisos diarios y casi todos son falsos. ¿Qué efecto tiene?",
      ["Los avisos dejan de leerse", "La CA queda más protegida", "Los registros se corrompen", "El HSM se bloquea"],
      "El exceso de avisos hace que pase inadvertido el importante. Conviene sustituir la regla por otra más precisa.",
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
  // ---------- 9. Integración de PKI en sistemas y aplicaciones ----------
  ...del(
    "planificar-una-pki",
    [
      "Hay que emitir un certificado para `nominas.interno`, al que acceden los equipos de la empresa. ¿Quién puede emitirlo?",
      ["Una CA propia", "Una CA pública", "Un prestador cualificado", "Cualquiera de las tres"],
      "Una CA pública no puede acreditar un nombre que no existe en internet. La raíz propia se instala en los equipos.",
    ],
    [
      "¿Por qué hay que decidir la dirección de la CRL antes de emitir el primer certificado?",
      ["Porque se incluye en cada certificado", "Porque determina el tamaño de la clave", "Porque la asigna el navegador", "Porque solo admite un cambio al año"],
      "Una vez emitido, el certificado no se puede modificar. Si la dirección deja de existir, no se podrá consultar su estado.",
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
    "pki-en-windows-y-linux",
    [
      "Una plantilla de Windows permite escribir el nombre del titular, la puede solicitar cualquiera y sirve para iniciar sesión. ¿Qué riesgo hay?",
      ["Suplantar a un administrador", "Que los certificados caduquen antes", "Que se publique la clave de la CA", "Que falle la inscripción automática"],
      "Cualquier usuario podría pedir un certificado a nombre de un administrador e iniciar sesión con él.",
    ],
    [
      "Copias la raíz de tu empresa en `/usr/local/share/ca-certificates/` de un servidor Ubuntu. ¿Qué falta?",
      ["Ejecutar `update-ca-certificates`", "Reiniciar el equipo", "Firmarla con otra CA", "Convertirla en una clave privada"],
      "La orden incorpora el archivo al almacén del sistema. Sin ella, copiarlo no tiene ningún efecto.",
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
    "programar-con-certificados",
    [
      "Un programa falla al conectarse a un servicio con una CA propia. ¿Cuál es la solución adecuada?",
      ["Indicarle el archivo de esa CA", "Desactivar la verificación", "Usar HTTP dentro de la red", "Aceptar solo la primera conexión"],
      "Es una línea, igual que desactivar la verificación, y conserva la protección frente a quien se interponga.",
    ],
    [
      "Un programa comprueba la cadena del certificado, pero no el nombre. ¿Qué puede presentar un atacante?",
      ["Un certificado auténtico de otra web", "Un certificado autofirmado", "Un certificado caducado", "Nada que el programa acepte"],
      "Le basta con obtener un certificado válido para un dominio suyo. El programa no comprueba para quién se emitió.",
    ],
    [
      "Un atacante ofrece como actualización una versión antigua, con su firma auténtica. ¿Cómo se evita?",
      ["Rechazando las versiones anteriores", "Con una clave de firma más larga", "Cifrando la descarga de extremo a extremo", "Firmando dos veces cada versión"],
      "La firma es correcta porque la versión existió. El programa tiene que comparar además el número de versión.",
    ],
  ),
  // ---------- 10. Retos y tendencias en autenticación y PKI ----------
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
  ...del(
    "autenticacion-segun-el-riesgo",
    [
      "Un atacante copia la cookie de una sesión abierta y la utiliza en su equipo. ¿Qué lo detecta?",
      ["Repetir la valoración durante la sesión", "Exigir una contraseña más larga", "Pedir siempre un segundo factor al entrar", "Cifrar la conexión con TLS 1.3"],
      "La sesión ya había superado el inicio. Solo se detecta si se vuelve a comprobar el equipo o la ubicación.",
    ],
    [
      "Una persona recibe muchas solicitudes de aprobación en el móvil y acaba aceptando una. ¿Qué lo dificulta?",
      ["Pedir un número que solo ve quien entra", "Enviar las solicitudes más rápido", "Mostrar solo la pregunta «¿Eres tú?»", "Ampliar el plazo para responder a cada una"],
      "Quien no ha iniciado el acceso no ve ese número, así que no puede aprobarlo por cansancio o por error.",
    ],
  ),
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
