import type { Laboratorio } from "../laboratorio.ts";
import { raiz } from "./piezas.ts";

const POLITICA = "certificatePolicies = 1.3.6.1.4.1.32473.8.1";
const emite = (nombre: string, dias: number, extensiones: string[], clave = "-algorithm EC -pkeyopt ec_paramgen_curve:P-256") => `openssl genpkey -quiet ${clave} -out k.key
printf '${extensiones.join("\\n")}\\n' > k.ext
openssl req -new -key k.key -subj "/CN=${nombre}" -out k.csr
openssl x509 -req -in k.csr -CA emisora.crt -CAkey ca.key -days ${dias} -extfile k.ext -out ${nombre}.pem`;
const [noCA, firma, web] = ["basicConstraints = critical, CA:FALSE", "keyUsage = critical, digitalSignature", "extendedKeyUsage = serverAuth"];
const dns = (n: string) => `subjectAltName = DNS:${n}.clinica.example`;
const REGLAS: Record<string, RegExp> = { rayos: /1|dur|dia|plazo|vig/, nominas: /2|rsa|clave|curva|alg/, farmacia: /3|nombre|san|subjectalt/, archivo: /4|ca/ };

export const quienCumpleLasNormas: Laboratorio = {
  id: "quien-cumple-las-normas",
  titulo: "Comprueba quién cumple las normas",
  remate: "las normas",
  resumen: "Cinco certificados válidos y cuatro incumplimientos. Audita una CA con el terminal.",
  minutos: 12,
  intro: "Una clínica ha publicado cómo emite sus certificados, en `practicas.txt`. Te toca auditarla. Tienes cinco: `citas`, `rayos`, `nominas`, `farmacia` y `archivo`, todos firmados por `emisora.crt`.",
  archivos: {
    "practicas.txt": `DECLARACIÓN DE PRÁCTICAS (CPS)

1. Los certificados duran 90 días como máximo.
2. Las claves son de curva elíptica, P-256.
3. El nombre de la web va en subjectAltName.
4. Ningún certificado de servidor es una CA.
`,
  },
  antes: `${raiz("emisora", "Emisora de la clínica")}
mv emisora.pem emisora.crt; mv emisora.key ca.key
${emite("citas", 90, [noCA, firma, web, dns("citas"), POLITICA])}
${emite("rayos", 400, [noCA, firma, web, dns("rayos"), POLITICA])}
${emite("nominas", 90, [noCA, firma, web, dns("nominas"), POLITICA], "-algorithm RSA -pkeyopt rsa_keygen_bits:2048")}
${emite("farmacia", 90, [noCA, firma, web, POLITICA])}
${emite("archivo", 90, ["basicConstraints = critical, CA:TRUE", "keyUsage = critical, digitalSignature, keyCertSign", web, dns("archivo"), POLITICA])}
rm k.* ca.key`,
  pasos: [
    {
      titulo: "Comprueba las firmas",
      texto: "Verifica los cinco con `emisora.crt`.",
      orden: "openssl verify -CAfile emisora.crt *.pem",
      comprueba: async (m) => (m.salida.match(/\.pem: OK/g)?.length ?? 0) >= 5 || undefined,
    },
    {
      titulo: "¿Está todo en orden?",
      texto: "Los cinco dan `OK`.",
      opciones: [
        { texto: "No se sabe: ser válido no es lo mismo que cumplir las normas", bien: true, porque: "`openssl verify` mira firmas, fechas y poco más. No ha leído `practicas.txt`. Eso es lo que hace una auditoría." },
        { texto: "Sí: si la firma es buena, la CA ha hecho su trabajo", porque: "La firma dice que los emitió la CA, no que los emitiera como prometió." },
        { texto: "No: si hay que auditar es que alguno es falso", porque: "Los cinco son auténticos. Lo que se comprueba es si la CA hace lo que dice." },
      ],
    },
    {
      titulo: "Norma 1: la duración",
      texto: "Encuentra el que dura más de 90 días.",
      orden: 'for c in *.pem; do openssl x509 -in $c -noout -checkend $(( 91 * 86400 )) > /dev/null && echo "$c dura demasiado"; done',
      partes: [["-checkend N", "dice si seguirá en plazo dentro de N segundos. Sirve porque están recién emitidos"]],
      comprueba: async (m) => (/rayos/.test(m.salida) && (!/citas/.test(m.salida) || /notAfter/.test(m.salida))) || undefined,
    },
    {
      titulo: "Norma 2: la clave",
      texto: "Encuentra el que no tiene una clave de curva P-256.",
      orden: 'for c in *.pem; do echo "$c $(openssl x509 -in $c -noout -text | grep "Public Key Algorithm")"; done',
      comprueba: async (m) => (/nominas/.test(m.salida) && /rsaEncryption|2048/.test(m.salida)) || undefined,
    },
    {
      titulo: "Normas 3 y 4: nombre y CA",
      texto: "Uno no lleva su nombre en `subjectAltName`, y otro es una CA. Encuéntralos.",
      orden: 'for c in *.pem; do echo "--- $c"; openssl x509 -in $c -noout -ext subjectAltName,basicConstraints; done',
      comprueba: async (m) => (/CA:TRUE/.test(m.salida) && /archivo/.test(m.salida) && /farmacia/.test(m.salida)) || undefined,
    },
    {
      titulo: "Escribe el informe",
      texto: "Crea `informe.txt` con una línea por incumplimiento: el nombre del certificado y el número de la norma.",
      orden: "printf 'rayos 1\\nnominas 2\\nfarmacia 3\\narchivo 4\\n' > informe.txt",
      async comprueba(m) {
        const lineas = m.texto("informe.txt")?.toLowerCase().trim().split("\n");
        if (!lineas) return;
        if (lineas.some((l) => l.includes("citas"))) return "`citas` cumple las cuatro normas.";
        const mal = Object.entries(REGLAS).filter(([n, r]) => !lineas.some((l) => l.includes(n) && r.test(l.replace(n, ""))));
        return !mal.length || `Falta o no cuadra: ${mal.map(([n]) => n).join(", ")}.`;
      },
    },
    {
      titulo: "¿Cuál corriges primero?",
      texto: "Tienes cuatro incumplimientos y poco tiempo.",
      opciones: [
        { texto: "archivo: con su clave se pueden emitir certificados para cualquiera", bien: true, porque: "Hay que revocarlo ya y mirar si ha firmado alguno. Los otros tres incumplen la norma, pero no permiten hacerse pasar por nadie." },
        { texto: "rayos: dura 400 días", porque: "Hay que cambiarlo, pero mientras nadie robe su clave no pasa nada grave." },
        { texto: "farmacia: ningún navegador lo aceptará", porque: "Es una avería y se nota enseguida. El de `archivo` funciona, y por eso es más peligroso." },
      ],
    },
  ],
};
