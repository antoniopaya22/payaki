import type { Laboratorio, Mesa } from "../laboratorio.ts";
import { certificado, clave, loFirma } from "../mira.ts";

const bytes = "for c in antigua nueva; do echo \"$c: $(openssl x509 -in $c-web.pem -outform DER | wc -c) bytes\"; done";
const secreto = async (m: Mesa, nombre: string) => m.texto(nombre);

export const unaPkiPoscuantica: Laboratorio = {
  id: "una-pki-poscuantica",
  titulo: "Monta una PKI poscuántica",
  remate: "poscuántica",
  resumen: "Cambia los algoritmos por otros que resisten a un ordenador cuántico y mide lo que cuesta.",
  minutos: 15,
  intro: "Un ordenador cuántico grande rompería RSA y las curvas. Todavía no existe, pero una biblioteca quiere que sus documentos sigan siendo de fiar dentro de 30 años. Ya tiene una CA de curva, `antigua-ca.pem`, y un certificado de web, `antigua-web.pem`.",
  archivos: { "web.ext": "basicConstraints = critical, CA:FALSE\nkeyUsage = critical, digitalSignature\nextendedKeyUsage = serverAuth\nsubjectAltName = DNS:archivo.example\n" },
  antes: `openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-384 -noenc -keyout antigua-ca.key -subj "/CN=CA antigua" -days 3650 -addext "keyUsage=critical,keyCertSign,cRLSign" -out antigua-ca.pem
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout antigua-web.key -subj "/CN=archivo.example" -out t.csr
openssl x509 -req -in t.csr -CA antigua-ca.pem -CAkey antigua-ca.key -days 47 -extfile web.ext -out antigua-web.pem
rm t.csr`,
  pasos: [
    {
      titulo: "¿Qué rompe un ordenador cuántico?",
      texto: "La biblioteca usa RSA, curvas elípticas, AES-256 y SHA-256.",
      opciones: [
        { texto: "RSA y las curvas; AES-256 y SHA-256 aguantan", bien: true, porque: "El algoritmo de Shor resuelve los problemas en los que se basan RSA y las curvas, con cualquier tamaño. Contra AES y SHA solo se conoce una ventaja mucho menor." },
        { texto: "Todo: hay que cambiarlo todo", porque: "Los cifrados con clave compartida y las huellas aguantan bien con los tamaños actuales." },
        { texto: "Nada, si se usa RSA de 16384 bits", porque: "Alargar la clave complica el ataque muy poco y hace RSA lentísimo. Hay que cambiar de algoritmo." },
      ],
    },
    {
      titulo: "Crea la CA nueva",
      texto: "Haz una clave ML-DSA-65 en `nueva-ca.key` y su certificado autofirmado, de diez años, en `nueva-ca.pem`. Las órdenes son las de siempre.",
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
      titulo: "Mide el precio",
      texto: "Compara cuánto ocupan `antigua-web.pem` y `nueva-web.pem`, en binario.",
      orden: bytes,
      comprueba: async (m) => /\b[4-9]\d{3}\b/.test(m.salida) && /\b[3-9]\d{2}\b/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Por qué importa el tamaño?",
      texto: "El certificado nuevo ocupa unas diez veces más.",
      opciones: [
        { texto: "Viaja en cada conexión, junto con otras firmas", bien: true, porque: "Con la intermedia y los registros públicos se juntan más de diez kilobytes antes de ver la web. Por eso los navegadores ya cambiaron el acuerdo de claves, pero los certificados van más despacio." },
        { texto: "Porque llena el disco del servidor", porque: "Cinco kilobytes no son nada en un disco. El problema es enviarlos millones de veces." },
        { texto: "Porque firmar es muchísimo más lento", porque: "ML-DSA es rápido: lo acabas de usar en el navegador. Lo que pesa es el tamaño." },
      ],
    },
    {
      titulo: "Acuerda un secreto con ML-KEM",
      texto: "Para acordar claves hay otro algoritmo. Crea `kem.key` y `kem.pub` con ML-KEM-768, encierra un secreto con la pública en `capsula.bin` y ábrelo con la privada. Guarda los dos secretos en `s1.bin` y `s2.bin`.",
      orden: `openssl genpkey -algorithm ML-KEM-768 -out kem.key; openssl pkey -in kem.key -pubout -out kem.pub
openssl pkeyutl -encap -pubin -inkey kem.pub -out capsula.bin -secret s1.bin
openssl pkeyutl -decap -inkey kem.key -in capsula.bin -secret s2.bin
cmp s1.bin s2.bin && echo "Es el mismo secreto"`,
      partes: [
        ["-encap", "inventa un secreto y lo encierra para el dueño de la clave pública"],
        ["-decap", "lo recupera con la clave privada"],
      ],
      async comprueba(m) {
        const [uno, dos] = [await secreto(m, "s1.bin"), await secreto(m, "s2.bin")];
        return uno === undefined || dos === undefined ? undefined : uno === dos || "Los dos secretos son distintos. Ábrelo con `kem.key` y la misma `capsula.bin`.";
      },
    },
    {
      titulo: "¿Qué cambia primero la biblioteca?",
      texto: "Tiene copias de seguridad cifradas con RSA que viajan por internet, una web y una red para visitas.",
      opciones: [
        { texto: "Las copias: alguien puede guardarlas hoy y abrirlas dentro de años", bien: true, porque: "Una firma falsa solo sirve cuando exista ese ordenador. En cambio, lo cifrado hoy se puede grabar hoy. Lo que tenga que seguir siendo secreto mucho tiempo va primero." },
        { texto: "La red de visitas, que es la más insegura", porque: "Lo que pasa por ella deja de importar en unas horas." },
        { texto: "Nada, hasta que exista el ordenador cuántico", porque: "Para entonces, las copias grabadas estos años ya estarían en manos de otros." },
      ],
    },
  ],
};
