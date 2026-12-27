import type { Laboratorio, Mesa } from "../laboratorio.ts";

const OAEP = ["-pkeyopt", "rsa_padding_mode:oaep", "-pkeyopt", "rsa_oaep_md:sha256"];
const abre = async (m: Mesa, quien: string) => (await m.openssl("pkeyutl", "-decrypt", "-inkey", `${quien}.key`, ...OAEP, "-in", `clave.${quien}`)).texto;
const opciones = OAEP.join(" ");

export const unArchivoParaDos: Laboratorio = {
  id: "un-archivo-para-dos",
  titulo: "Cifra un archivo para dos personas",
  remate: "para dos personas",
  resumen: "Combina una clave simétrica de un solo uso con la clave pública de cada destinatario.",
  minutos: 12,
  intro: "Vera quiere enviarle a Omar un historial médico, `historial.txt`, y conservar el acceso ella misma. Los dos tienen ya su pareja de claves RSA, pero no comparten ningún secreto.",
  archivos: {
    "historial.txt": Array.from({ length: 60 }, (_, i) => `Visita ${String(i + 1).padStart(2, "0")}: tension ${11 + (i % 4)}/${6 + (i % 3)}, sin novedad. Sigue con el mismo tratamiento.\n`).join(""),
  },
  antes: "for n in vera omar; do openssl genpkey -quiet -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out $n.key; openssl pkey -in $n.key -pubout -out $n.pub; done",
  pasos: [
    {
      titulo: "Cífralo con la clave de Omar",
      texto: "La opción más directa es cifrar el historial con la clave pública de Omar. Inténtalo y lee el error.",
      orden: `openssl pkeyutl -encrypt -pubin -inkey omar.pub ${opciones} -in historial.txt -out directo.enc`,
      partes: [
        ["-pubin -inkey omar.pub", "se cifra con la clave pública de quien va a leer"],
        ["rsa_padding_mode:oaep", "el relleno al azar que necesita RSA para cifrar bien"],
      ],
      comprueba: async (m) => /too large/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Por qué no se puede cifrar?",
      texto: "El historial ocupa unos 4 kB, y las claves son de 2048 bits.",
      opciones: [
        { texto: "RSA solo cifra mensajes más cortos que su clave", bien: true, porque: "Con 2048 bits y este relleno caben 190 bytes. Es insuficiente para un archivo, pero basta para una clave de 32 bytes." },
        { texto: "Omar tiene una clave demasiado corta: con 4096 bits cabría", porque: "Cabrían 446 bytes. Ninguna clave RSA razonable llega a 4 kB." },
        { texto: "Hay que cifrar el archivo letra a letra", porque: "Saldría un archivo enorme y muy lento. Además, sin relleno aleatorio cada letra produciría siempre el mismo resultado y bastaría una tabla para leerlo." },
      ],
    },
    {
      titulo: "Utiliza una clave de un solo uso",
      texto: "Crea una clave de 32 bytes al azar en `clave.bin` y cifra con ella el historial, con AES-256-GCM, en `historial.cms`.",
      orden: "openssl rand -out clave.bin 32\nopenssl cms -encrypt -aes-256-gcm -secretkey $(xxd -p -c 99 clave.bin) -secretkeyid 01 -binary -in historial.txt -outform DER -out historial.cms",
      partes: [
        ["rand -out clave.bin 32", "una clave nueva, solo para este archivo"],
        ["xxd -p -c 99", "la escribe en hexadecimal, en una línea, como la pide -secretkey"],
      ],
      async comprueba(m) {
        if (m.texto("clave.bin") === undefined || m.texto("historial.cms") === undefined) return;
        const { bien } = await m.openssl("cms", "-decrypt", "-inform", "DER", "-in", "historial.cms", "-secretkey", await enHexadecimal(m), "-secretkeyid", "01");
        return bien || "`historial.cms` no se abre con la clave de `clave.bin`. Tiene que tener 32 bytes.";
      },
    },
    {
      titulo: "Protege la clave para cada destinatario",
      texto: "La clave sí tiene un tamaño adecuado. Cifra `clave.bin` con la clave pública de Omar en `clave.omar`, y con la de Vera en `clave.vera`.",
      orden: `openssl pkeyutl -encrypt -pubin -inkey omar.pub ${opciones} -in clave.bin -out clave.omar\nopenssl pkeyutl -encrypt -pubin -inkey vera.pub ${opciones} -in clave.bin -out clave.vera`,
      async comprueba(m) {
        if (m.texto("clave.omar") === undefined || m.texto("clave.vera") === undefined) return;
        for (const quien of ["omar", "vera"]) if ((await abre(m, quien)) !== m.texto("clave.bin")) return `\`clave.${quien}\` no se abre con \`${quien}.key\`. Tiene que ir cifrada con \`${quien}.pub\` y con el relleno OAEP y SHA-256.`;
        return true;
      },
    },
    {
      titulo: "Como Omar: descifra el archivo",
      texto: "Omar recibe `historial.cms` y `clave.omar`. Recupera primero la clave y después el historial, en `copia.txt`.",
      orden: `openssl pkeyutl -decrypt -inkey omar.key ${opciones} -in clave.omar -out clave.leida\nopenssl cms -decrypt -inform DER -in historial.cms -secretkey $(xxd -p -c 99 clave.leida) -secretkeyid 01 -out copia.txt`,
      partes: [
        ["-decrypt -inkey omar.key", "se descifra con la clave privada, que solo tiene Omar"],
        ["-secretkey …", "con la clave recuperada se abre el archivo"],
      ],
      async comprueba(m) {
        const copia = m.texto("copia.txt")?.replaceAll("\r", "");
        return copia === undefined ? undefined : copia === m.texto("historial.txt") || "`copia.txt` no es igual que el historial.";
      },
    },
    {
      titulo: "¿Está demostrado quién lo envía?",
      texto: "Omar descifra el archivo sin ningún error. ¿Puede asegurar que procede de Vera?",
      opciones: [
        { texto: "No: cualquiera con la clave pública de Omar podría haberlo cifrado", bien: true, porque: "La clave pública está al alcance de cualquiera. Para acreditar el origen, Vera debe firmarlo además de cifrarlo." },
        { texto: "Sí: solo Vera conocía la clave de un solo uso", porque: "Cada envío tiene la suya y la genera quien envía. Un impostor generaría otra." },
        { texto: "Sí: el archivo se ha descifrado bien", porque: "Eso demuestra que era para Omar y que no se ha modificado, pero no quién lo creó." },
      ],
    },
    {
      titulo: "¿Y con veinte destinatarios?",
      texto: "Vera necesita enviar el mismo historial a veinte médicos.",
      opciones: [
        { texto: "Un solo archivo cifrado y veinte claves protegidas", bien: true, porque: "El archivo se cifra una vez. Por cada persona solo se añaden los 256 bytes de su clave protegida. Así funciona el correo cifrado." },
        { texto: "Veinte copias del archivo, una por médico", porque: "No hace falta. Lo que cambia de una persona a otra es cómo le llega la clave, no el archivo." },
        { texto: "Una clave RSA que compartan los veinte", porque: "Si se filtra, no se podrá saber quién es el responsable y habrá que cambiarla en los veinte equipos." },
      ],
    },
  ],
};

/** La clave en hexadecimal, sacada con OpenSSL porque la mesa solo muestra los archivos como texto. */
async function enHexadecimal(m: Mesa) {
  const { texto } = await m.openssl("enc", "-base64", "-A", "-in", "clave.bin");
  return Array.from(atob(texto.trim()), (c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
}
