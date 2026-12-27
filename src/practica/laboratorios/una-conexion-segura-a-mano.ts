import type { Laboratorio, Mesa } from "../laboratorio.ts";
import { clave } from "../mira.ts";
import { claveEC, EXTENSIONES_WEB, raiz } from "./piezas.ts";

const temporal = (quien: string) => `openssl genpkey -algorithm X25519 -out ${quien}.key; openssl pkey -in ${quien}.key -pubout -out ${quien}.pub`;
const firma = (conClave: string, conversacion: string, salida: string) => `bash por-firmar.sh ${conversacion} datos.bin\nopenssl dgst -sha256 -sign ${conClave} -out ${salida} datos.bin`;
const comprueba = (firmada: string, conversacion: string) => `openssl x509 -in web.pem -noout -pubkey > web.pub
bash por-firmar.sh ${conversacion} datos.bin
openssl dgst -sha256 -verify web.pub -signature ${firmada} datos.bin`;
const publica = async (m: Mesa, nombre: string) => (await clave(m, nombre))?.publica;

export const unaConexionSeguraAMano: Laboratorio = {
  id: "una-conexion-segura-a-mano",
  titulo: "Reproduce una conexión TLS",
  remate: "TLS",
  resumen: "Asume el papel del navegador, del servidor y de un impostor en una conexión como las de TLS 1.3.",
  minutos: 18,
  intro: "Una conexión HTTPS realiza tres operaciones: acuerda un secreto, autentica al servidor y cifra los datos. Las reproducirás con OpenSSL, paso a paso. `web.key` y `web.pem` son la clave y el certificado de `tienda.example`.",
  archivos: {
    "web.ext": `${EXTENSIONES_WEB}subjectAltName = DNS:tienda.example\n`,
    "por-firmar.sh": `# Lo que firma un servidor en TLS 1.3: 64 espacios, un texto fijo, un cero
# y la huella de toda la conversación.
# Uso: bash por-firmar.sh CONVERSACIÓN SALIDA
en_hex() { xxd -p -c 99; }
espacios=$(printf '%64s' '' | en_hex)
texto=$(printf 'TLS 1.3, server CertificateVerify' | en_hex)
huella=$(openssl dgst -sha256 -r "$1" | cut -c1-64)
printf '%s' "$espacios\${texto}00$huella" | xxd -r -p > "$2"
`,
  },
  antes: `${raiz("raiz", "Raíz pública")}
${claveEC("web.key")}
openssl req -new -key web.key -subj "/CN=tienda.example" -out w.csr
openssl x509 -req -in w.csr -CA raiz.pem -CAkey raiz.key -days 60 -extfile web.ext -out web.pem
rm w.csr web.ext raiz.key`,
  pasos: [
    {
      titulo: "Intercambia las claves públicas",
      texto: "Navegador y servidor comienzan enviando una clave pública X25519 recién generada. Crea las dos parejas: `navegador.key` y `navegador.pub`, `servidor.key` y `servidor.pub`.",
      orden: `${temporal("navegador")}\n${temporal("servidor")}`,
      partes: [["X25519", "claves para acordar un secreto. Se usan en esta conexión y se tiran"]],
      async comprueba(m) {
        for (const q of ["navegador", "servidor"]) {
          if (m.texto(`${q}.pub`) === undefined) return;
          if ((await publica(m, `${q}.key`)) !== m.texto(`${q}.pub`)!.trim()) return `\`${q}.pub\` no es la pareja de \`${q}.key\`.`;
        }
        return true;
      },
    },
    {
      titulo: "Acuerda el secreto",
      texto: "Calcula el secreto en el lado del navegador, en `secreto.bin`, y obtén a partir de él una clave de 32 bytes para `tienda.example`, en `sesion.key`.",
      orden: `openssl pkeyutl -derive -inkey navegador.key -peerkey servidor.pub -out secreto.bin
openssl kdf -keylen 32 -kdfopt digest:SHA256 -kdfopt hexkey:$(xxd -p -c 99 secreto.bin) -kdfopt info:"datos del servidor" -binary -out sesion.key HKDF`,
      partes: [
        ["-derive", "tu clave privada y la pública del otro dan el mismo secreto en los dos lados"],
        ["kdf … HKDF", "convierte el secreto en claves para cifrar"],
      ],
      async comprueba(m) {
        if (m.texto("secreto.bin") === undefined) return;
        if ((await m.openssl("pkeyutl", "-derive", "-inkey", "servidor.key", "-peerkey", "navegador.pub")).texto !== m.texto("secreto.bin")) return "Ese secreto no es el que calcula el servidor. Usa `navegador.key` y `servidor.pub`.";
        return m.texto("sesion.key") !== undefined || "El secreto está bien. Falta derivar la clave `sesion.key`.";
      },
    },
    {
      titulo: "¿Con quién has acordado el secreto?",
      texto: "Las dos partes tienen ya una clave que nadie más conoce.",
      opciones: [
        { texto: "No lo sabes: cualquiera puede enviar una clave pública", bien: true, porque: "Por ahora la comunicación es confidencial, pero falta que la otra parte demuestre que es `tienda.example`." },
        { texto: "Con tienda.example, porque la clave ha llegado bien", porque: "La clave temporal no lleva ningún nombre. La podría haber enviado cualquiera que esté en medio." },
        { texto: "Con la CA, que es quien firma", porque: "La CA no participa en la conexión. Firmó el certificado hace semanas." },
      ],
    },
    {
      titulo: "Como servidor: firma la negociación",
      texto: "Reúne en `conversacion.txt` todo lo enviado hasta ahora: las dos claves públicas y el certificado. Fírmala con `web.key` en `conversacion.sig`.",
      orden: `cat navegador.pub servidor.pub web.pem > conversacion.txt\n${firma("web.key", "conversacion.txt", "conversacion.sig")}`,
      partes: [
        ["por-firmar.sh", "prepara en datos.bin lo que se firma, con el formato de TLS 1.3"],
        ["-sign web.key", "la clave del certificado. Es lo único para lo que se usa"],
      ],
      async comprueba(m) {
        const c = m.texto("conversacion.txt");
        if (c === undefined) return;
        if (!["navegador.pub", "servidor.pub", "web.pem"].every((n) => c.includes(m.texto(n)!.trim()))) return "En `conversacion.txt` falta algo: tienen que estar `navegador.pub`, `servidor.pub` y `web.pem`.";
        return m.texto("conversacion.sig") !== undefined || "La negociación está completa. Ahora fírmala.";
      },
    },
    {
      titulo: "Como navegador: comprueba la identidad",
      texto: "Primero, el certificado: que llegue a `raiz.pem` y sea de `tienda.example`. Después, con la clave pública del certificado, la firma de la conversación.",
      orden: `openssl verify -CAfile raiz.pem -purpose sslserver -verify_hostname tienda.example web.pem\n${comprueba("conversacion.sig", "conversacion.txt")}`,
      async comprueba(m) {
        const [cadena, firmada] = [/web\.pem: OK/.test(m.salida), /Verified OK/.test(m.salida)];
        if (/Verification failure/i.test(m.salida)) return "La firma no vale. Comprueba que has firmado con `web.key` la misma conversación.";
        return (cadena && firmada) || (cadena ? "El certificado es correcto, pero eso no demuestra que el servidor tenga su clave. Comprueba también la firma." : firmada ? "La firma es correcta. Falta comprobar el certificado con `openssl verify`." : undefined);
      },
    },
    {
      titulo: "Actúa como el impostor",
      texto: "Cualquiera puede descargarse `web.pem`. Crea tu clave, `impostor.key`, firma con ella la conversación en `impostor.sig` y comprueba qué resultado obtiene el navegador.",
      orden: `${claveEC("impostor.key")}\n${firma("impostor.key", "conversacion.txt", "impostor.sig")}\n${comprueba("impostor.sig", "conversacion.txt")}`,
      comprueba: async (m) => (m.texto("impostor.sig") !== undefined && /Verification failure/i.test(m.salida)) || undefined,
    },
    {
      titulo: "Prueba con una firma grabada",
      texto: "El impostor grabó `conversacion.sig`, que es auténtica. El navegador abre una conexión nueva con otra clave temporal. Crea esa conversación en `otra.txt` y comprueba si sirve la firma grabada.",
      orden: `${temporal("navegador2")}\ncat navegador2.pub servidor.pub web.pem > otra.txt\n${comprueba("conversacion.sig", "otra.txt")}`,
      async comprueba(m) {
        if (m.texto("otra.txt") === undefined) return;
        if (m.texto("otra.txt") === m.texto("conversacion.txt")) return "`otra.txt` es la misma conversación. Usa una clave nueva del navegador.";
        return /Verification failure/i.test(m.salida) || undefined;
      },
    },
    {
      titulo: "¿Qué cifra los datos?",
      texto: "Repasa para qué has utilizado cada clave.",
      opciones: [
        { texto: "Las claves derivadas del secreto acordado", bien: true, porque: "`web.key` solo ha firmado. El certificado no cifra la conexión, aunque es una idea muy extendida: acredita la identidad del servidor." },
        { texto: "La clave del certificado", porque: "No ha cifrado nada en todo el laboratorio. En TLS 1.3 solo firma." },
        { texto: "La clave de la CA", porque: "Firmó el certificado hace tiempo y no está en la conexión." },
      ],
    },
    {
      titulo: "Un año después roban web.key",
      texto: "El atacante tenía grabada esta conexión, cifrada. Navegador y servidor borraron sus claves temporales al terminar.",
      opciones: [
        { texto: "No la puede leer", bien: true, porque: "El secreto salió de las claves temporales, que ya no existen. Esta propiedad se denomina secreto hacia adelante. Con `web.key` sí podría suplantar a la web, hasta que se revoque o caduque el certificado." },
        { texto: "La puede leer entera", porque: "Ocurría en versiones anteriores, cuando la clave del certificado protegía el secreto. En TLS 1.3 ya no." },
        { texto: "Puede leer solo lo que envió el servidor", porque: "Los dos sentidos se cifran con claves derivadas del mismo secreto, que el atacante no tiene." },
      ],
    },
  ],
};
