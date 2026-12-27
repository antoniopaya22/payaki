// Trozos de orden que repiten las preparaciones de varios laboratorios.
export const claveEC = (archivo: string, curva = "P-256") => `openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:${curva} -out ${archivo}`;

/** Crea la clave y el certificado de una CA raíz: `nombre.key` y `nombre.pem`. */
export const raiz = (nombre: string, titular: string) =>
  `${claveEC(`${nombre}.key`, "P-384")}; openssl req -x509 -new -key ${nombre}.key -subj "/CN=${titular}" -days 3650 -addext "keyUsage=critical,keyCertSign,cRLSign" -out ${nombre}.pem`;

/** Una sección de configuración de `openssl ca`, con sus archivos en la carpeta `donde`. */
export const seccion = (nombre: string, donde = "") => `[${nombre}]
certificate = ${donde}ca.pem
private_key = ${donde}ca.key
database = ${donde}registro.txt
crlnumber = ${donde}numero-de-lista
default_md = sha256
default_crl_days = 7
`;

export const EXTENSIONES_WEB = `basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature
extendedKeyUsage = serverAuth
`;
