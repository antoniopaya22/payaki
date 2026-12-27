import type { Laboratorio } from "../laboratorio.ts";
import { claveEC, raiz } from "./piezas.ts";

const emite = (nombre: string, uso: string, dias: number) => `openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout ${nombre}.key -subj "/CN=${nombre}" -out h.csr
printf 'basicConstraints = critical, CA:FALSE\\nkeyUsage = critical, digitalSignature\\nextendedKeyUsage = ${uso}\\n' > h.ext
openssl x509 -req -in h.csr -CA emisora.pem -CAkey emisora.key -days ${dias} -extfile h.ext -out ${nombre}.pem`;
const firma = (programa: string, con: string, salida: string) => `openssl cms -sign -binary -in ${programa} -signer ${con}.pem -inkey ${con}.key -certfile emisora.pem -outform DER -out ${salida}`;
const verifica = (firmado: string, programa: string, uso = "codesign", mas = "") => `openssl cms -verify -binary -inform DER -in ${firmado} -content ${programa} -CAfile raiz.pem -purpose ${uso}${mas} -out /dev/null`;

export const unProgramaQueDurara: Laboratorio = {
  id: "un-programa-que-durara",
  titulo: "Firma un programa que durará años",
  remate: "que durará años",
  resumen: "Firma código, para un troyano y consigue que la firma valga cuando caduque el certificado.",
  minutos: 15,
  intro: "Vas a publicar `actualizador.sh`. Tu certificado para firmar programas, `firma.pem`, dura 30 días, pero la gente lo instalará durante años. Alguien ha hecho una copia con sorpresa, `troyano.sh`.",
  archivos: {
    "actualizador.sh": '#!/bin/sh\necho "Actualizador 4.2"\n',
    "troyano.sh": '#!/bin/sh\necho "Actualizador 4.2"\necho "Y una puerta trasera"\n',
    "sello.cnf": `[tsa]
default_tsa = sellado

[sellado]
serial = sello.serie
default_policy = 1.3.6.1.4.1.32473.9.1
digests = sha256
signer_digest = sha256
ess_cert_id_alg = sha256
accuracy = secs:1
`,
    "sello.serie": "01\n",
  },
  antes: `${raiz("raiz", "Raíz de programas")}
${claveEC("emisora.key", "P-384")}
openssl req -new -key emisora.key -subj "/CN=Emisora de programas" -out e.csr
printf 'basicConstraints = critical, CA:TRUE, pathlen:0\\nkeyUsage = critical, keyCertSign, cRLSign\\n' > e.ext
openssl x509 -req -in e.csr -CA raiz.pem -CAkey raiz.key -days 3000 -extfile e.ext -out emisora.pem
${emite("firma", "codeSigning", 30)}
${emite("web", "serverAuth", 60)}
${emite("sellador", "critical, timeStamping", 2900)}
${firma("troyano.sh", "web", "troyano.p7s")}
rm e.csr e.ext h.csr h.ext raiz.key emisora.key web.key`,
  pasos: [
    {
      titulo: "Firma el programa",
      texto: "Firma `actualizador.sh` con `firma.key` y guarda la firma en `actualizador.p7s`. Compruébala como lo haría quien lo instala.",
      orden: `${firma("actualizador.sh", "firma", "actualizador.p7s")}\n${verifica("actualizador.p7s", "actualizador.sh")}`,
      partes: [
        ["cms -sign", "crea un archivo con la firma y los certificados de quien firma"],
        ["-certfile emisora.pem", "mete también la emisora, para que quien compruebe complete la cadena"],
        ["-purpose codesign", "exige que el certificado sirva para firmar programas"],
      ],
      async comprueba(m) {
        if (m.texto("actualizador.p7s") === undefined) return;
        const { bien, texto } = await m.openssl(...verifica("actualizador.p7s", "actualizador.sh").split(" ").slice(1, -2));
        if (bien) return true;
        return /unsuitable/.test(texto) ? "Has firmado con un certificado que no sirve para programas. Usa `firma.pem` y `firma.key`." : "La firma no vale para `actualizador.sh`. Usa `-binary` y añade la emisora con `-certfile`.";
      },
    },
    {
      titulo: "Intenta colar el troyano",
      texto: "Prueba de dos formas: el troyano con tu firma, y el troyano con la suya, `troyano.p7s`, hecha con un certificado de web de la misma empresa.",
      orden: `${verifica("actualizador.p7s", "troyano.sh")}\n${verifica("troyano.p7s", "troyano.sh")}`,
      async comprueba(m) {
        const [cambio, uso] = [/digest|content verify/i.test(m.salida), /unsuitable certificate purpose/.test(m.salida)];
        return (cambio && uso) || (cambio || uso ? "Una de las dos. Prueba también la otra, en la misma orden." : undefined);
      },
    },
    {
      titulo: "Comprueba sin mirar el uso",
      texto: "Un instalador mal hecho acepta certificados para cualquier cosa. Repite la segunda prueba con `-purpose any`.",
      orden: verifica("troyano.p7s", "troyano.sh", "any"),
      comprueba: async (m) => (/troyano\.p7s/.test(m.orden) && /Verification successful/i.test(m.salida)) || undefined,
    },
    {
      titulo: "Viaja 90 días adelante",
      texto: "Tu certificado dura 30. Comprueba tu firma como si hubieran pasado 90 días.",
      orden: verifica("actualizador.p7s", "actualizador.sh", "codesign", " -attime $(( $(date +%s) + 90 * 86400 ))"),
      partes: [["-attime …", "hace la comprobación en otra fecha, en segundos desde 1970"]],
      comprueba: async (m) => /certificate has expired/.test(m.salida) || undefined,
    },
    {
      titulo: "Pide un sello de tiempo",
      texto: "Una autoridad de sellado firma la huella de tu firma junto con la hora. Haz la petición en `sello.tsq` y sé tú la autoridad para responder en `sello.tsr`.",
      orden: `openssl ts -query -data actualizador.p7s -sha256 -cert -out sello.tsq
openssl ts -reply -config sello.cnf -queryfile sello.tsq -signer sellador.pem -inkey sellador.key -chain emisora.pem -out sello.tsr
openssl ts -reply -in sello.tsr -text`,
      partes: [
        ["ts -query -data", "se sella la firma, no el programa. La autoridad solo ve una huella"],
        ["-signer sellador.pem", "un certificado que solo sirve para sellar"],
      ],
      async comprueba(m) {
        if (m.texto("sello.tsr") === undefined) return;
        return (await m.openssl("ts", "-verify", "-data", "actualizador.p7s", "-in", "sello.tsr", "-CAfile", "raiz.pem", "-untrusted", "emisora.pem")).bien || "Ese sello no es de `actualizador.p7s`.";
      },
    },
    {
      titulo: "Vuelve a viajar, ahora con el sello",
      texto: "A los 90 días, comprueba que el sello sigue valiendo y lee su hora. Después comprueba la firma en esa hora, que es ahora.",
      orden: `openssl ts -verify -data actualizador.p7s -in sello.tsr -CAfile raiz.pem -untrusted emisora.pem -attime $(( $(date +%s) + 90 * 86400 ))
${verifica("actualizador.p7s", "actualizador.sh", "codesign", " -attime $(date +%s)")}`,
      async comprueba(m) {
        const [sello, propia] = [/Verification: OK/.test(m.salida), /Verification successful/i.test(m.salida)];
        return (sello && propia) || (sello || propia ? "Eso es la mitad. Haz las dos comprobaciones en la misma orden." : undefined);
      },
    },
    {
      titulo: "¿Qué demuestra el sello?",
      texto: "El certificado ha caducado y, aun así, aceptas el programa.",
      opciones: [
        { texto: "Que la firma ya existía cuando el certificado valía", bien: true, porque: "Al caducar el certificado no se estropean las firmas anteriores, pero hace falta saber que son anteriores. Eso lo dice un tercero, no quien firma." },
        { texto: "Que el programa no tiene virus", porque: "Ni el sello ni la firma dicen eso. Dicen quién lo firmó, que no ha cambiado y cuándo." },
        { texto: "Que el certificado se ha renovado solo", porque: "Sigue caducado. Lo que cambia es la fecha en la que tiene sentido comprobarlo." },
      ],
    },
    {
      titulo: "Mañana te roban firma.key",
      texto: "Revocas el certificado con fecha de mañana. ¿Qué programas siguen siendo de fiar?",
      opciones: [
        { texto: "Los que tengan un sello anterior al robo", bien: true, porque: "El ladrón puede firmar, pero no conseguir un sello con fecha pasada. Sin sello no hay forma de separar tus firmas de las suyas." },
        { texto: "Ninguno: al revocar caen todas las firmas", porque: "Las selladas antes del robo se pueden salvar. Para eso se guarda el sello." },
        { texto: "Todos los que lleven tu nombre", porque: "Los del ladrón también lo llevarán." },
      ],
    },
  ],
};
