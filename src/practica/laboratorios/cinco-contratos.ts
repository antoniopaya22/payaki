import type { Laboratorio } from "../laboratorio.ts";
import { raiz, seccion } from "./piezas.ts";

const persona = "basicConstraints = critical, CA:FALSE\\nkeyUsage = critical, digitalSignature, nonRepudiation\\nextendedKeyUsage = emailProtection\\n";
const firma = (n: number, titular: string, extensiones: string, fechas = "-days 300") => `openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout k.key -subj "/CN=${titular}" -out k.csr
printf '${extensiones}' > k.ext
openssl x509 -req -in k.csr -CA ca.pem -CAkey ca.key ${fechas} -extfile k.ext -out k${n}.pem
openssl cms -sign -binary -in contrato.txt -signer k${n}.pem -inkey k.key -outform DER -out ${n}.p7s`;
const cada = (orden: string) => `for n in 1 2 3 4 5; do echo "--- $n"; ${orden}; done`;
const motivos = [/caduc/, /uso|web|serv/, /val|buen|acept|correct/, /autofirm|desconoc|no.*ca\b|falso/, /revoc|anulad/];

export const cincoContratos: Laboratorio = {
  id: "cinco-contratos",
  titulo: "Revisa cinco contratos firmados",
  remate: "firmados",
  resumen: "Las cinco firmas son correctas, pero solo una es aceptable. Determina por qué.",
  minutos: 15,
  intro: "Has recibido el mismo contrato, `contrato.txt`, con cinco firmas: de `1.p7s` a `5.p7s`. Tu empresa solo admite firmas de personas certificadas por su CA, `ca.pem`. La lista de certificados revocados es `lista.crl`.",
  archivos: {
    "contrato.txt": "Compra de 40 colmenas\nPrecio: 3200 euros\n",
    "ca.cnf": `[ca]\ndefault_ca = ca\n\n${seccion("ca")}`,
    "registro.txt": "",
    "numero-de-lista": "01\n",
  },
  antes: `${raiz("ca", "CA de la cooperativa")}
${firma(1, "Alba Sanz", persona, "-not_before 20240101000000Z -not_after 20250101000000Z")}
${firma(2, "tienda.colmenar.example", "basicConstraints = critical, CA:FALSE\\nkeyUsage = critical, digitalSignature\\nextendedKeyUsage = serverAuth\\n")}
${firma(3, "Vera Quintana", persona)}
${firma(5, "Olmo Reyes", persona)}
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout k.key -subj "/CN=Vera Quintana" -days 300 -addext "keyUsage=critical,digitalSignature,nonRepudiation" -addext "extendedKeyUsage=emailProtection" -out k4.pem
openssl cms -sign -binary -in contrato.txt -signer k4.pem -inkey k.key -outform DER -out 4.p7s
openssl ca -config ca.cnf -revoke k5.pem -crl_reason keyCompromise
openssl ca -config ca.cnf -gencrl -out lista.crl
rm k* ca.key ca.cnf registro.* numero-de-lista*`,
  pasos: [
    {
      titulo: "Comprueba solo las firmas",
      texto: "Comprueba si cada firma corresponde a `contrato.txt`, sin analizar todavía quién la ha realizado.",
      orden: cada("openssl cms -verify -binary -inform DER -in $n.p7s -content contrato.txt -noverify -out /dev/null"),
      partes: [
        ["-content contrato.txt", "la firma va aparte del documento"],
        ["-noverify", "no comprueba el certificado de quien firma. Solo sirve para esta prueba"],
      ],
      comprueba: async (m) => (/-noverify/.test(m.orden) && (m.salida.match(/Verification successful/gi)?.length ?? 0) >= 5) || undefined,
    },
    {
      titulo: "¿Son aceptables?",
      texto: "El resultado de las cinco es «Verification successful».",
      opciones: [
        { texto: "Todavía no: falta saber de quién es cada clave", bien: true, porque: "Has demostrado que el contrato no ha cambiado y que alguien con cada clave lo firmó. La identidad del firmante figura en el certificado, que todavía no se ha comprobado." },
        { texto: "Sí: una firma correcta demuestra quién firma", porque: "Demuestra qué clave firma. Cualquiera puede crear una clave y ponerle el nombre que quiera." },
        { texto: "No: si hay cinco firmas, cuatro son falsas", porque: "Un documento puede tener varias firmas y todas pueden ser válidas." },
      ],
    },
    {
      titulo: "Identifica a los firmantes",
      texto: "Cada archivo lleva dentro el certificado de quien firma. Extráelos y consulta el titular, el emisor, la caducidad y el uso.",
      orden: cada("openssl cms -verify -binary -inform DER -in $n.p7s -content contrato.txt -noverify -signer quien-$n.pem -out /dev/null 2>/dev/null; openssl x509 -in quien-$n.pem -noout -subject -issuer -enddate -ext extendedKeyUsage"),
      partes: [["-signer quien-$n.pem", "guarda el certificado que venía en la firma"]],
      comprueba: async (m) => ((m.salida.match(/subject=/g)?.length ?? 0) >= 5 && /issuer=/.test(m.salida)) || undefined,
    },
    {
      titulo: "Realiza la comprobación completa",
      texto: "Comprueba la cadena hasta `ca.pem`, fechas, uso y revocación.",
      orden: `cat ca.pem lista.crl > confianza.pem\n${cada("openssl cms -verify -binary -inform DER -in $n.p7s -content contrato.txt -CAfile confianza.pem -crl_check -out /dev/null")}`,
      partes: [
        ["confianza.pem", "esta orden no tiene una opción para la lista, que se incluye junto a la CA"],
        ["-crl_check", "mira si está revocado"],
      ],
      async comprueba(m) {
        const bien = m.salida.match(/Verification successful/gi)?.length ?? 0;
        if (bien === 2 && !/-crl_check/.test(m.orden)) return "Pasan dos. Uno de ellos está revocado: añade `-crl_check` y la lista.";
        return (bien === 1 && /revoked/.test(m.salida) && /expired/.test(m.salida)) || undefined;
      },
    },
    {
      titulo: "Redacta el dictamen",
      texto: "Crea `dictamen.txt` con una línea por firma: el número y una palabra. Usa `caducado`, `revocado`, `autofirmado`, `uso` (el certificado no es para personas) y `valido`.",
      orden: "printf '1 caducado\\n2 uso\\n3 valido\\n4 autofirmado\\n5 revocado\\n' > dictamen.txt",
      async comprueba(m) {
        const lineas = m.texto("dictamen.txt")?.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().split("\n");
        if (!lineas) return;
        const mal = motivos.map((r, i) => [i + 1, r] as const).filter(([n, r]) => !lineas.some((l) => l.startsWith(`${n}`) && r.test(l.slice(1))));
        return !mal.length || `Revisa ${mal.length === 1 ? "la firma" : "las firmas"} ${mal.map(([n]) => n).join(", ")}.`;
      },
    },
    {
      titulo: "La 3 y la 4 son de Vera Quintana",
      texto: "Las dos llevan el mismo nombre, y la 4 es la única que no viene de tu CA.",
      opciones: [
        { texto: "El nombre de la 4 lo escribió quien hizo el certificado", bien: true, porque: "En un certificado autofirmado, el nombre lo declara su propio autor. En la 3 lo acredita tu CA, que comprobó la identidad." },
        { texto: "Vera ha firmado dos veces, así que valen las dos", porque: "No sabes si la 4 es de Vera. Para saberlo, alguien de confianza tiene que haber comprobado su identidad." },
        { texto: "La 4 tiene más valor, porque Vera la hizo sin intermediarios", porque: "Sin una entidad que lo acredite, es solo un nombre." },
      ],
    },
    {
      titulo: "Cambia el precio",
      texto: "Escribe `cambiado.txt` con el precio a 1200 euros y comprueba si `3.p7s` es válida para él.",
      orden: "sed 's/3200/1200/' contrato.txt > cambiado.txt\nopenssl cms -verify -binary -inform DER -in 3.p7s -content cambiado.txt -CAfile ca.pem -out /dev/null",
      async comprueba(m) {
        if (m.texto("cambiado.txt") === undefined) return;
        return (/cambiado/.test(m.orden) && /content verify error|digest failure/i.test(m.salida)) || undefined;
      },
    },
    {
      titulo: "Vera niega haber firmado",
      texto: "La firma 3 es válida. ¿Qué pruebas se pueden aportar?",
      opciones: [
        { texto: "Con cómo la identificó la CA, quién controlaba la clave y cuándo se firmó", bien: true, porque: "La criptografía solo prueba que se utilizó su clave. El resto son evidencias que deben conservarse: identificación, custodia y sello de tiempo." },
        { texto: "Con nada más: la firma es una prueba irrefutable", porque: "Podría demostrar que le robaron la clave. La firma es una prueba sólida, pero se puede impugnar." },
        { texto: "Con el uso «nonRepudiation» de su certificado", porque: "Ese campo dice para qué se emitió la clave. No demuestra quién la usó." },
      ],
    },
  ],
};
