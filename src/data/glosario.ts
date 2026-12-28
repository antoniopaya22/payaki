export interface Termino {
  id: string;
  nombre: string;
  definicion: string;
  apartado?: string;
  /** Cómo aparece en los textos. Los términos más básicos no lo llevan, para no llenar los apartados de enlaces. */
  busca?: RegExp;
}

export const glosario: Termino[] = [
  { id: "ca", nombre: "CA (autoridad de certificación)", definicion: "Entidad que firma certificados y responde de que cada clave pública pertenece a quien dice el certificado.", apartado: "cadena-de-confianza", busca: /CA(?! raíz| intermedia)/ },
  { id: "ca-intermedia", nombre: "CA intermedia", definicion: "CA cuyo certificado ha firmado otra CA. Emite los certificados del día a día para que la clave de la raíz se use lo menos posible.", apartado: "cadena-de-confianza", busca: /CA intermedias?/ },
  { id: "ca-raiz", nombre: "CA raíz", definicion: "CA en la que empieza la confianza. Su certificado se firma a sí mismo y es fiable solo si ya estaba instalado en tu equipo.", apartado: "cadena-de-confianza", busca: /CA raíz/ },
  { id: "certificado", nombre: "Certificado", definicion: "Documento firmado por una CA que une una clave pública con un nombre, durante un plazo y para unos usos determinados.", apartado: "cadena-de-confianza" },
  { id: "clave-privada", nombre: "Clave privada", definicion: "La mitad secreta de una pareja de claves. Sirve para firmar y para descifrar, y no se comparte nunca.", apartado: "firma-digital" },
  { id: "clave-publica", nombre: "Clave pública", definicion: "La mitad que se reparte. Sirve para comprobar firmas y para cifrar, y no permite averiguar la privada.", apartado: "firma-digital" },
  { id: "crl", nombre: "CRL (lista de revocación)", definicion: "Lista, firmada por la CA o por quien ella autorice, de los certificados revocados antes de caducar.", apartado: "anular-un-certificado", busca: /CRL/ },
  { id: "csr", nombre: "CSR (solicitud de certificado)", definicion: "Petición que se envía a una CA. Contiene la clave pública y los datos que se quieren certificar, y va firmada con la clave privada correspondiente.", apartado: "de-quien-es-una-clave", busca: /CSR/ },
  { id: "firma-digital", nombre: "Firma digital", definicion: "Dato que solo puede crear quien tiene la clave privada y que cualquiera comprueba con la pública. Falla si el documento cambia.", apartado: "firma-digital" },
  { id: "funcion-resumen", nombre: "Función resumen (hash)", definicion: "Función que convierte cualquier contenido en una huella de longitud fija. SHA-256 y SHA-384 son dos muy usadas.", apartado: "huella-de-un-documento", busca: /[Ff]unci(?:ón|ones) resumen/ },
  { id: "huella", nombre: "Huella", definicion: "Resultado de aplicar una función resumen. Si cambia el contenido, cambia la huella.", apartado: "huella-de-un-documento" },
  { id: "mtls", nombre: "mTLS", definicion: "TLS en el que también el cliente presenta un certificado, de modo que las dos partes se autentican.", apartado: "certificado-tambien-para-el-cliente", busca: /mTLS/ },
  { id: "ocsp", nombre: "OCSP", definicion: "Protocolo para preguntar si un certificado concreto está revocado, sin descargar la lista completa. La respuesta puede tener horas o días.", apartado: "anular-un-certificado", busca: /OCSP/ },
  { id: "pki", nombre: "PKI (infraestructura de clave pública)", definicion: "Conjunto de personas, normas y sistemas que emite certificados, los publica, los renueva y los revoca.", apartado: "de-quien-es-una-clave", busca: /PKI/ },
  { id: "revocacion", nombre: "Revocación", definicion: "Anulación de un certificado antes de su fecha de caducidad, por ejemplo porque se ha filtrado la clave privada.", apartado: "anular-un-certificado" },
  { id: "san", nombre: "SAN (nombre alternativo del sujeto)", definicion: "Campo del certificado con los nombres para los que vale. Es donde el navegador busca el nombre de la web.", apartado: "dentro-de-un-certificado", busca: /SAN/ },
  { id: "tls", nombre: "TLS", definicion: "Protocolo que protege una conexión: comprueba con quién hablas, cifra lo que se envía y detecta si alguien lo altera. Es la S de HTTPS.", apartado: "tls-paso-a-paso", busca: /TLS/ },
  { id: "x509", nombre: "X.509", definicion: "Formato estándar de los certificados que usan TLS y la mayoría de las PKI.", apartado: "dentro-de-un-certificado", busca: /X\.509/ },
  { id: "acme", nombre: "ACME", definicion: "Protocolo con el que un programa pide, demuestra, instala y renueva certificados sin que intervenga nadie.", apartado: "renovar-sin-manos", busca: /ACME/ },
  { id: "aead", nombre: "AEAD (cifrado autenticado)", definicion: "Cifrado que además detecta cambios. AES-GCM y ChaCha20-Poly1305 son los más usados.", apartado: "clave-compartida", busca: /AEAD|[Cc]ifrado autenticado/ },
  { id: "almacen", nombre: "Almacén de confianza", definicion: "Lista de CA raíz que un sistema o un programa acepta. Puede ser distinta en cada uno.", apartado: "en-quien-confia-tu-equipo", busca: /[Aa]lmac(?:én|enes) de confianza/ },
  { id: "cifrado-hibrido", nombre: "Cifrado híbrido", definicion: "Cifrar los datos con una clave simétrica nueva, y esa clave con la pública del destinatario.", apartado: "dos-claves", busca: /[Cc]ifrado híbrido/ },
  { id: "cp", nombre: "CP (política de certificados)", definicion: "Documento que dice qué se exige para emitir un certificado y para qué sirve.", apartado: "lo-que-promete-una-ca", busca: /CP/ },
  { id: "cps", nombre: "CPS (declaración de prácticas)", definicion: "Documento en el que una CA cuenta cómo cumple la política: con qué equipos, quién y en qué plazos.", apartado: "lo-que-promete-una-ca", busca: /CPS/ },
  { id: "ct", nombre: "Certificate Transparency", definicion: "Registros públicos en los que se apuntan los certificados web. Permiten descubrir los que nadie pidió.", apartado: "certificados-a-la-vista", busca: /Certificate Transparency/ },
  { id: "diffie-hellman", nombre: "Diffie-Hellman", definicion: "Forma de acordar un secreto a la vista de todos. No dice con quién se acuerda.", apartado: "diffie-hellman", busca: /Diffie-Hellman/ },
  { id: "did", nombre: "DID (identificador descentralizado)", definicion: "Identificador que controla su titular y que lleva a sus claves públicas. Según el método, se apoya en una cadena de bloques o en una web con su certificado.", apartado: "identidad-sin-una-ca", busca: /DID/ },
  { id: "ecc", nombre: "Curvas elípticas", definicion: "Familia de algoritmos con claves más cortas que las de RSA para la misma seguridad. ECDSA firma y ECDH acuerda claves.", apartado: "curvas-elipticas", busca: /[Cc]urvas? elípticas?/ },
  { id: "eidas", nombre: "eIDAS", definicion: "Reglamento europeo sobre identificación electrónica y servicios de confianza. Define la firma simple, la avanzada y la cualificada.", apartado: "firmas-con-valor-legal", busca: /eIDAS/ },
  { id: "factor", nombre: "MFA (autenticación multifactor)", definicion: "Pedir pruebas de tipos distintos: algo que sabes, algo que tienes o algo que eres.", apartado: "demostrar-quien-eres", busca: /MFA|segundo factor/ },
  { id: "fido2", nombre: "Passkey, WebAuthn y FIDO2", definicion: "Entrar con una pareja de claves distinta para cada web. La privada nunca llega a la web, y no funciona en una falsa.", apartado: "sin-contrasenas", busca: /[Pp]asskeys?|WebAuthn|FIDO2/ },
  { id: "hsm", nombre: "HSM (módulo de seguridad)", definicion: "Aparato que crea y utiliza claves sin revelarlas. Si se copian para tener respaldo, salen cifradas.", apartado: "vida-de-una-clave", busca: /HSM/ },
  { id: "hmac", nombre: "HMAC", definicion: "Código que protege un mensaje con una clave compartida. Detecta cambios, pero no sirve como firma.", apartado: "elegir-algoritmo", busca: /HMAC/ },
  { id: "kdc", nombre: "KDC (centro de distribución de claves)", definicion: "Servidor de Kerberos que comprueba a las personas y reparte los tickets.", apartado: "kerberos", busca: /KDC/ },
  { id: "nonce", nombre: "Nonce", definicion: "Número que se usa una sola vez. Repetirlo con la misma clave puede descubrir el contenido o la propia clave.", apartado: "clave-compartida", busca: /[Nn]once/ },
  { id: "oauth", nombre: "OAuth 2.0 y OpenID Connect", definicion: "OAuth da a una aplicación permiso para algo tuyo. OpenID Connect añade quién ha entrado.", apartado: "demostrar-quien-eres", busca: /OAuth(?: 2\.0)?|OpenID Connect/ },
  { id: "oid", nombre: "OID", definicion: "Número único con el que se identifica algo en un certificado, por ejemplo la política con la que se emitió.", apartado: "lo-que-promete-una-ca", busca: /OID/ },
  { id: "poscuantica", nombre: "Criptografía poscuántica", definicion: "Algoritmos para ordenadores convencionales que se espera que resistan a los cuánticos, como ML-KEM y ML-DSA.", apartado: "despues-de-la-cuantica", busca: /[Cc]riptografía poscuántica/ },
  { id: "ra", nombre: "RA (autoridad de registro)", definicion: "Quien comprueba la identidad de quien solicita un certificado. No lo firma.", apartado: "de-quien-es-una-clave", busca: /RA/ },
  { id: "repeticion", nombre: "Ataque de repetición", definicion: "Volver a enviar una prueba válida que se ha grabado, sin conocer el secreto. Se evita con retos nuevos.", apartado: "demostrar-quien-eres", busca: /[Aa]taques? de repetición/ },
  { id: "rsa", nombre: "RSA", definicion: "Algoritmo de clave pública apoyado en lo difícil que es factorizar un número muy grande.", apartado: "rsa", busca: /RSA(?!-)/ },
  { id: "sal", nombre: "Sal", definicion: "Valor al azar y público que se añade a una contraseña para que dos iguales no den el mismo resultado.", apartado: "clave-compartida", busca: /(?<=\b(?:una|la) )sal/ },
  { id: "sct", nombre: "SCT", definicion: "Promesa firmada por un registro público de que va a incluir un certificado. El navegador exige varias.", apartado: "certificados-a-la-vista", busca: /SCT/ },
  { id: "secreto-adelante", nombre: "Secreto hacia adelante", definicion: "Propiedad por la que robar la clave de un servidor no permite leer las conexiones anteriores.", apartado: "diffie-hellman", busca: /[Ss]ecreto hacia adelante/ },
  { id: "sello-de-tiempo", nombre: "Sello de tiempo", definicion: "Firma de un tercero que demuestra que algo existía en un momento dado.", apartado: "firmar-documentos-y-programas", busca: /[Ss]ellos? de tiempo/ },
  { id: "ssh", nombre: "SSH", definicion: "Protocolo para manejar equipos a distancia por un canal cifrado.", apartado: "ssh", busca: /SSH/ },
  { id: "tgt", nombre: "TGT", definicion: "Ticket general de Kerberos. Sirve para pedir otros sin volver a escribir la contraseña.", apartado: "kerberos", busca: /TGT/ },
  { id: "totp", nombre: "TOTP", definicion: "Códigos de seis cifras que salen de un secreto compartido y de la hora.", apartado: "sin-contrasenas", busca: /TOTP/ },
];
