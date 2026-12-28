import type { Laboratorio } from "../laboratorio.ts";
import { clave } from "../mira.ts";
import { raiz } from "./piezas.ts";

const RUTA = "web/.well-known/acme-challenge";

export const demuestraQueEsTuyo: Laboratorio = {
  id: "demuestra-que-es-tuyo",
  titulo: "Demuestra el control de un dominio",
  remate: "de un dominio",
  resumen: "Realiza paso a paso lo que hace un programa al solicitar un certificado automático.",
  minutos: 12,
  plano: true,
  intro: "En las CA automatizadas no interviene ninguna persona: un programa solicita el certificado y demuestra que controla la web. El protocolo se llama ACME. La carpeta `web/` es lo que publica `huerto.example`, y `ca.sh` hace de CA.",
  archivos: {
    "web/index.html": "<h1>Huerto</h1>\n",
    "huella-de-cuenta.sh": `# La huella de una clave pública P-256 como la calcula ACME (RFC 7638).
# Uso: bash huella-de-cuenta.sh CLAVE.key
base64url() { xxd -r -p | openssl base64 -A | tr -- '+/' '-_' | tr -d '='; }
punto=$(openssl pkey -in "$1" -pubout -outform DER | xxd -p -c 999 | cut -c55-)
x=$(printf '%s' "$punto" | cut -c1-64 | tr -d '\\n' | base64url)
y=$(printf '%s' "$punto" | cut -c65-128 | tr -d '\\n' | base64url)
printf '{"crv":"P-256","kty":"EC","x":"%s","y":"%s"}' "$x" "$y" | openssl dgst -sha256 -r | cut -c1-64 | tr -d '\\n' | base64url
echo
`,
    "ca.sh": `# Una CA automática. No conoce a nadie: solo mira lo que publica la web.
# Uso: bash ca.sh SOLICITUD
ficha=$(cat ficha.txt)
publicado=$(cat "${RUTA}/$ficha" 2>/dev/null) || { echo "No encuentro http://huerto.example/.well-known/acme-challenge/$ficha"; exit 1; }
esperado="$ficha.$(cat cuenta-registrada.txt 2>/dev/null)"
[ "$publicado" = "$esperado" ] || { echo "Lo publicado no es la respuesta de tu cuenta"; exit 1; }
openssl req -in "$1" -noout -subject | grep -q 'huerto\\.example$' || { echo "Solo has demostrado que controlas huerto.example"; exit 1; }
printf 'subjectAltName = DNS:huerto.example\\nextendedKeyUsage = serverAuth\\n' > ca.ext
openssl x509 -req -in "$1" -CA ca.pem -CAkey ca.key -days 90 -extfile ca.ext -out huerto.pem 2>/dev/null
rm ca.ext
echo "Emitido: huerto.pem"
`,
  },
  antes: `${raiz("ca", "CA automática")}
openssl rand -hex 16 > ficha.txt`,
  pasos: [
    {
      titulo: "Crea tu cuenta",
      texto: "Una cuenta es una pareja de claves. Crea `cuenta.key`, de curva P-256, y registra su huella en la CA mediante `cuenta-registrada.txt`.",
      orden: "openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out cuenta.key\nbash huella-de-cuenta.sh cuenta.key > cuenta-registrada.txt",
      partes: [["huella-de-cuenta.sh", "resume la clave pública en 43 letras"]],
      async comprueba(m) {
        const k = await clave(m, "cuenta.key");
        if (!k) return;
        if (k.tipo !== "EC" || k.bits !== 256) return "`cuenta.key` tiene que ser de curva P-256.";
        const huella = m.texto("cuenta-registrada.txt")?.trim();
        return huella === undefined ? undefined : /^[\w-]{43}$/.test(huella) || "`cuenta-registrada.txt` tiene que llevar solo la huella.";
      },
    },
    {
      titulo: "Solicita el certificado sin demostrar el control",
      texto: "Crea la clave de la web, `huerto.key`, y su solicitud, `huerto.csr`. Envíala a la CA y lee la respuesta.",
      orden: 'openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout huerto.key -subj "/CN=huerto.example" -out huerto.csr\nbash ca.sh huerto.csr',
      comprueba: async (m) => (/No encuentro http/.test(m.salida) && m.texto("huerto.csr") !== undefined) || undefined,
    },
    {
      titulo: "Publica la respuesta",
      texto: `La CA ha generado una ficha, \`ficha.txt\`. Publica en \`${RUTA}/\` un archivo que se llame como la ficha y que contenga la ficha, un punto y la huella de tu cuenta.`,
      orden: `ficha=$(cat ficha.txt)\nmkdir -p ${RUTA}\necho "$ficha.$(bash huella-de-cuenta.sh cuenta.key)" > ${RUTA}/$ficha`,
      partes: [
        [".well-known/acme-challenge/", "la carpeta que consultan todas las CA"],
        ["la huella de la cuenta", "vincula la respuesta a tu cuenta: otra no puede utilizarla"],
      ],
      async comprueba(m) {
        const ficha = m.texto("ficha.txt")!.trim();
        const publicado = m.texto(`${RUTA}/${ficha}`)?.trim();
        if (publicado === undefined) return m.nombres.some((n) => n.startsWith(RUTA)) ? "El archivo se tiene que llamar exactamente como la ficha." : undefined;
        return publicado === `${ficha}.${m.texto("cuenta-registrada.txt")?.trim()}` || "Dentro tiene que ir la ficha, un punto y la huella de `cuenta.key`.";
      },
    },
    {
      titulo: "Repite la solicitud",
      texto: "Envía otra vez la solicitud y comprueba el certificado que recibes para `huerto.example`.",
      orden: "bash ca.sh huerto.csr\nopenssl verify -CAfile ca.pem -verify_hostname huerto.example huerto.pem",
      comprueba: async (m) => (/huerto\.pem: OK/.test(m.salida) || (m.texto("huerto.pem") !== undefined ? "El certificado ya está emitido. Compruébalo con `openssl verify`." : undefined)),
    },
    {
      titulo: "Solicita el de otro dominio",
      texto: "Solicita un certificado para `banco.example` con la misma demostración.",
      orden: 'openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout banco.key -subj "/CN=banco.example" -out banco.csr\nbash ca.sh banco.csr',
      comprueba: async (m) => /Solo has demostrado/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Qué ha comprobado la CA?",
      texto: "Todo ha sido automático y ha tardado un segundo.",
      opciones: [
        { texto: "Que controlas la web en ese momento, y nada más", bien: true, porque: "No conoce tu identidad ni tus intenciones. Una web fraudulenta puede tener un certificado correcto para su propio dominio: el candado no indica que sea de confianza." },
        { texto: "Tu identidad", porque: "No ha solicitado ningún dato personal. Existen certificados con más comprobaciones, pero el navegador los muestra de la misma forma." },
        { texto: "Que la web no tiene virus", porque: "Solo ha leído un archivo. No ha analizado el resto de la web." },
      ],
    },
    {
      titulo: "Un atacante consigue escribir en tu web",
      texto: "Un atacante puede subir archivos a `web/` durante una hora.",
      opciones: [
        { texto: "Puede conseguir un certificado de huerto.example con su clave", bien: true, porque: "Publicaría la respuesta de su cuenta. Lo descubrirías vigilando los registros públicos de certificados, y puedes limitar qué CA y qué cuenta pueden emitir con un registro CAA en el DNS." },
        { texto: "Nada: no tiene tu clave de cuenta", porque: "No la necesita. Usaría la suya, y la CA solo mira la web." },
        { texto: "Puede robar huerto.key", porque: "Esa clave no tiene por qué estar en la carpeta que publica la web. Si está, es otro problema." },
      ],
    },
  ],
};
