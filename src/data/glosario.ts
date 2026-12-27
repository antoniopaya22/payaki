export interface Termino {
  id: string;
  nombre: string;
  definicion: string;
  leccion?: string;
}

export const glosario: Termino[] = [
  { id: "ca", nombre: "CA (autoridad de certificación)", definicion: "Entidad que firma certificados y responde de que cada clave pública pertenece a quien dice el certificado.", leccion: "cadena-de-confianza" },
  { id: "ca-intermedia", nombre: "CA intermedia", definicion: "CA cuyo certificado ha firmado otra CA. Emite los certificados del día a día para que la clave de la raíz se use lo menos posible.", leccion: "cadena-de-confianza" },
  { id: "ca-raiz", nombre: "CA raíz", definicion: "CA en la que empieza la confianza. Su certificado se firma a sí mismo y es fiable solo si ya estaba instalado en tu equipo.", leccion: "cadena-de-confianza" },
  { id: "certificado", nombre: "Certificado", definicion: "Documento firmado por una CA que une una clave pública con un nombre, durante un plazo y para unos usos determinados.", leccion: "cadena-de-confianza" },
  { id: "clave-privada", nombre: "Clave privada", definicion: "La mitad secreta de una pareja de claves. Sirve para firmar y no se comparte nunca.", leccion: "firma-digital" },
  { id: "clave-publica", nombre: "Clave pública", definicion: "La mitad que se reparte. Sirve para comprobar firmas y no permite averiguar la privada.", leccion: "firma-digital" },
  { id: "crl", nombre: "CRL (lista de revocación)", definicion: "Lista, firmada por la CA o por quien ella autorice, de los certificados anulados antes de caducar." },
  { id: "csr", nombre: "CSR (solicitud de certificado)", definicion: "Petición que se envía a una CA. Contiene la clave pública y los datos que se quieren certificar, y va firmada con la clave privada correspondiente." },
  { id: "firma-digital", nombre: "Firma digital", definicion: "Dato que solo puede crear quien tiene la clave privada y que cualquiera comprueba con la pública. Falla si el documento cambia.", leccion: "firma-digital" },
  { id: "funcion-resumen", nombre: "Función resumen (hash)", definicion: "Función que convierte cualquier contenido en una huella de longitud fija. SHA-256 y SHA-384 son dos muy usadas.", leccion: "huella-de-un-documento" },
  { id: "huella", nombre: "Huella", definicion: "Resultado de aplicar una función resumen. Si cambia el contenido, cambia la huella.", leccion: "huella-de-un-documento" },
  { id: "mtls", nombre: "mTLS", definicion: "TLS en el que también el cliente presenta un certificado, de modo que las dos partes se autentican." },
  { id: "ocsp", nombre: "OCSP", definicion: "Protocolo para preguntar si un certificado concreto está revocado, sin descargar la lista completa." },
  { id: "pki", nombre: "PKI (infraestructura de clave pública)", definicion: "Conjunto de personas, normas y sistemas que emite certificados, los publica, los renueva y los anula." },
  { id: "revocacion", nombre: "Revocación", definicion: "Anulación de un certificado antes de su fecha de caducidad, por ejemplo porque se ha filtrado la clave privada." },
  { id: "san", nombre: "SAN (nombre alternativo del sujeto)", definicion: "Campo del certificado con los nombres para los que vale. Es donde el navegador busca el nombre de la web." },
  { id: "tls", nombre: "TLS", definicion: "Protocolo que protege una conexión: comprueba con quién hablas, cifra lo que se envía y detecta si alguien lo altera. Es la S de HTTPS." },
  { id: "x509", nombre: "X.509", definicion: "Formato estándar de los certificados que usan TLS y la mayoría de las PKI." },
];
