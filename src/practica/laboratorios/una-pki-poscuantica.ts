import type { Laboratorio, Mesa } from "../laboratorio.ts";
import { certificado, clave, loFirma } from "../mira.ts";

const bytes = "for c in antigua nueva; do echo \"$c: $(openssl x509 -in $c-web.pem -outform DER | wc -c) bytes\"; done";
const secreto = async (m: Mesa, nombre: string) => m.texto(nombre);

export const unaPkiPoscuantica: Laboratorio = {
  id: "una-pki-poscuantica",
  titulo: "Crea una PKI poscuántica",
  remate: "poscuántica",
  resumen: "Sustituye los algoritmos por otros resistentes a un ordenador cuántico y mide el coste.",
  minutos: 15,
  plano: true,
  intro: "Un ordenador cuántico grande rompería RSA y las curvas. Todavía no existe, pero una biblioteca necesita que sus documentos sigan siendo fiables dentro de 30 años. Ya tiene una CA de curva, `antigua-ca.pem`, y un certificado de web, `antigua-web.pem`.",
  archivos: { "web.ext": "basicConstraints = critical, CA:FALSE\nkeyUsage = critical, digitalSignature\nextendedKeyUsage = serverAuth\nsubjectAltName = DNS:archivo.example\n" },
  antes: `openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-384 -noenc -keyout antigua-ca.key -subj "/CN=CA antigua" -days 3650 -addext "keyUsage=critical,keyCertSign,cRLSign" -out antigua-ca.pem
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout antigua-web.key -subj "/CN=archivo.example" -out t.csr
openssl x509 -req -in t.csr -CA antigua-ca.pem -CAkey antigua-ca.key -days 47 -extfile web.ext -out antigua-web.pem
rm t.csr`,
  pasos: [
    {
      titulo: "¿Qué algoritmos son vulnerables?",
      texto: "La biblioteca usa RSA, curvas elípticas, AES-256 y SHA-256.",
      opciones: [
        { texto: "RSA y las curvas; AES-256 y SHA-256 resisten", bien: true, porque: "El algoritmo de Shor resuelve los problemas en los que se basan RSA y las curvas, con cualquier tamaño. Contra AES y SHA solo se conoce una ventaja mucho menor." },
        { texto: "Todos: hay que sustituirlos por completo", porque: "Los cifrados con clave compartida y las huellas resisten con los tamaños actuales." },
        { texto: "Nada, si se usa RSA de 16384 bits", porque: "Aumentar el tamaño apenas dificulta el ataque y hace que RSA sea mucho más lento. Hay que cambiar de algoritmo." },
      ],
    },
    {
      titulo: "Crea la CA nueva",
      texto: "Crea una clave ML-DSA-65 en `nueva-ca.key` y su certificado autofirmado, de diez años, en `nueva-ca.pem`. Las órdenes son las mismas que con otros algoritmos.",
      orden: 'openssl genpkey -algorithm ML-DSA-65 -out nueva-ca.key\nopenssl req -x509 -new -key nueva-ca.key -subj "/CN=CA nueva" -days 3650 -addext "keyUsage=critical,keyCertSign,cRLSign" -out nueva-ca.pem',
      partes: [["ML-DSA-65", "un algoritmo de firma poscuántico, norma desde 2024. El número indica el tamaño"]],
      async comprueba(m) {
        const [k, c] = [await clave(m, "nueva-ca.key"), await certificado(m, "nueva-ca.pem")];
        if (!k || !c) return;
        if (!k.tipo.startsWith("ML-DSA")) return `\`nueva-ca.key\` es ${k.tipo}, y eso no resiste a un ordenador cuántico.`;
        return (c.esCA && c.publica === k.publica) || "`nueva-ca.pem` no es el certificado de CA de `nueva-ca.key`.";
      },
    },
    {
      titulo: "Emite el certificado de la web",
      texto: "Crea `nueva-web.key`, también ML-DSA-65, y emite `nueva-web.pem` con la CA nueva y `web.ext`. Compruébalo.",
      orden: `openssl req -new -newkey ML-DSA-65 -noenc -keyout nueva-web.key -subj "/CN=archivo.example" -out nueva-web.csr
openssl x509 -req -in nueva-web.csr -CA nueva-ca.pem -CAkey nueva-ca.key -days 47 -extfile web.ext -out nueva-web.pem
openssl verify -CAfile nueva-ca.pem -verify_hostname archivo.example nueva-web.pem`,
      async comprueba(m) {
        const c = await certificado(m, "nueva-web.pem");
        if (!c) return;
        if (!/Public Key Algorithm: ML-DSA/.test(c.texto)) return "La clave de la web sigue siendo antigua. Usa `-newkey ML-DSA-65`.";
        if (!c.nombres.length) return "Faltan los nombres: usa `-extfile web.ext`.";
        return (await loFirma(m, "nueva-web.pem", "nueva-ca.pem")) || "No lo firma la CA nueva.";
      },
    },
    {
      titulo: "Mide el coste",
      texto: "Compara cuánto ocupan `antigua-web.pem` y `nueva-web.pem`, en binario.",
      orden: bytes,
      comprueba: async (m) => /\b[4-9]\d{3}\b/.test(m.salida) && /\b[3-9]\d{2}\b/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Por qué importa el tamaño?",
      texto: "El certificado nuevo ocupa unas diez veces más.",
      opciones: [
        { texto: "Se envía en cada conexión, junto con otras firmas", bien: true, porque: "Con la intermedia y los registros públicos se transmiten más de diez kilobytes antes de cargar la web. Por eso los navegadores ya han actualizado el acuerdo de claves, pero la transición de los certificados es más lenta." },
        { texto: "Porque llena el disco del servidor", porque: "Cinco kilobytes son irrelevantes en un disco. El problema es enviarlos millones de veces." },
        { texto: "Porque firmar es mucho más lento", porque: "ML-DSA es rápido, como has comprobado en el navegador. El inconveniente es el tamaño." },
      ],
    },
    {
      titulo: "Acuerda un secreto con ML-KEM",
      texto: "Para acordar claves hay otro algoritmo. Crea `kem.key` y `kem.pub` con ML-KEM-768, encapsula un secreto con la pública en `capsula.bin` y recupéralo con la privada. Guarda los dos secretos en `s1.bin` y `s2.bin`.",
      orden: `openssl genpkey -algorithm ML-KEM-768 -out kem.key; openssl pkey -in kem.key -pubout -out kem.pub
openssl pkeyutl -encap -pubin -inkey kem.pub -out capsula.bin -secret s1.bin
openssl pkeyutl -decap -inkey kem.key -in capsula.bin -secret s2.bin
cmp s1.bin s2.bin && echo "Es el mismo secreto"`,
      partes: [
        ["-encap", "genera un secreto y lo encapsula para el titular de la clave pública"],
        ["-decap", "lo recupera con la clave privada"],
      ],
      async comprueba(m) {
        const [uno, dos] = [await secreto(m, "s1.bin"), await secreto(m, "s2.bin")];
        return uno === undefined || dos === undefined ? undefined : uno === dos || "Los dos secretos son distintos. Recupéralo con `kem.key` y la misma `capsula.bin`.";
      },
    },
    {
      titulo: "¿Qué debe migrarse primero?",
      texto: "La biblioteca tiene copias de seguridad cifradas con RSA que se envían por internet, una web y una red para visitantes.",
      opciones: [
        { texto: "Las copias: alguien puede almacenarlas hoy y descifrarlas dentro de años", bien: true, porque: "Una firma falsa solo sirve cuando exista ese ordenador. En cambio, lo cifrado hoy se puede grabar hoy. Tiene prioridad lo que deba mantenerse en secreto durante más tiempo." },
        { texto: "La red de visitas, que es la más insegura", porque: "La información que circula por ella pierde relevancia en unas horas." },
        { texto: "Nada, hasta que exista el ordenador cuántico", porque: "Para entonces, un atacante podría tener ya las copias enviadas durante estos años." },
      ],
    },
  ],
};
