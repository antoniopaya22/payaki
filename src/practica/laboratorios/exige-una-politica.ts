import type { Laboratorio } from "../laboratorio.ts";
import { certificado } from "../mira.ts";
import { claveEC, raiz } from "./piezas.ts";

const SERVIDORES = "1.3.6.1.4.1.32473.7.1";
const PERSONAS = "1.3.6.1.4.1.32473.7.2";
const verifica = "openssl verify -CAfile raiz.pem -untrusted emisora.pem";
const exige = `${verifica} -explicit_policy -policy ${SERVIDORES} servidor.pem`;

export const exigeUnaPolitica: Laboratorio = {
  id: "exige-una-politica",
  titulo: "Exige una política de certificados",
  remate: "de certificados",
  resumen: "Incluye una política en un certificado y haz que se exija al comprobarlo.",
  minutos: 15,
  plano: true,
  intro: "Una cooperativa ha escrito sus normas en `politica.txt`. Cada clase de certificado tiene un número, que se llama OID. Vas a emitir uno de la clase «servidores» y a comprobar que la cumple.",
  archivos: {
    "politica.txt": `POLÍTICA DE CERTIFICADOS (CP)

Clase servidores · ${SERVIDORES}
  1. El titular demuestra que controla el nombre de la web.
  2. El certificado dura 90 días como máximo.
  3. Solo sirve para identificar servidores.

Clase personas · ${PERSONAS}
  1. El titular se identifica en persona con un documento oficial.
  2. El certificado dura 2 años como máximo.
`,
    "emisora.ext": `basicConstraints = critical, CA:TRUE, pathlen:0\nkeyUsage = critical, keyCertSign, cRLSign\ncertificatePolicies = ${PERSONAS}\n`,
  },
  antes: `${raiz("raiz", "Raíz de la cooperativa")}
${claveEC("emisora.key", "P-384")}
openssl req -new -key emisora.key -subj "/CN=Emisora de la cooperativa" -out emisora.csr
openssl x509 -req -in emisora.csr -CA raiz.pem -CAkey raiz.key -days 1800 -extfile emisora.ext -out emisora.pem
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout servidor.key -subj "/CN=contadores.valle.example" -out servidor.csr`,
  pasos: [
    {
      titulo: "Emite el certificado",
      texto: "Escribe `servidor.ext` cumpliendo las normas de la clase «servidores» de `politica.txt`, para el nombre `contadores.valle.example`, y firma `servidor.csr` con la emisora en `servidor.pem`.",
      orden: `cat > servidor.ext <<FIN
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature
extendedKeyUsage = serverAuth
subjectAltName = DNS:contadores.valle.example
certificatePolicies = ${SERVIDORES}
FIN
openssl x509 -req -in servidor.csr -CA emisora.pem -CAkey emisora.key -days 90 -extfile servidor.ext -out servidor.pem`,
      partes: [["certificatePolicies", "el número de la clase. Con él, la CA declara qué normas ha seguido"]],
      async comprueba(m) {
        const c = await certificado(m, "servidor.pem");
        if (c === null) return "`servidor.pem` no es un certificado.";
        if (!c) return;
        if (!c.texto.includes(`Policy: ${SERVIDORES}`)) return c.texto.includes(PERSONAS) ? "Lleva el número de la clase «personas»." : "Falta `certificatePolicies` con el número de la clase «servidores».";
        if (!c.nombres.includes("contadores.valle.example")) return "Falta el nombre en `subjectAltName`.";
        if (!c.usos.includes("Web Server") || c.usos.includes(",")) return "La norma 3 dice que solo sirve para servidores: `extendedKeyUsage = serverAuth`.";
        return !(await m.openssl("x509", "-in", "servidor.pem", "-noout", "-checkend", String(91 * 86_400))).bien || "La norma 2 dice 90 días como máximo.";
      },
    },
    {
      titulo: "Compruébalo como un cliente normal",
      texto: "Un navegador no comprueba estas normas. Verifica `servidor.pem` sin exigir ninguna política.",
      orden: `${verifica} servidor.pem`,
      comprueba: async (m) => (/servidor\.pem: OK/.test(m.salida) && !/-policy/.test(m.orden)) || undefined,
    },
    {
      titulo: "Exige la política",
      texto: "Un programa de la cooperativa solo admite la clase «servidores». Repite la comprobación exigiendo ese número.",
      orden: exige,
      partes: [
        [`-policy ${SERVIDORES}`, "la clase que admites"],
        ["-explicit_policy", "rechaza la cadena si no la cumple entera"],
      ],
      comprueba: async (m) => /error 43 at/.test(m.salida) || undefined,
    },
    {
      titulo: "Busca la causa",
      texto: "`servidor.pem` lleva el número correcto. Mira qué políticas tiene cada certificado de la cadena.",
      orden: "for c in emisora servidor; do echo \"$c\"; openssl x509 -in $c.pem -noout -ext certificatePolicies; done",
      comprueba: async (m) => (/emisora/.test(m.orden) && m.salida.includes(PERSONAS)) || undefined,
    },
    {
      titulo: "¿Por qué se rechaza?",
      texto: "La emisora solo declara la clase «personas».",
      opciones: [
        { texto: "Una emisora no puede asignar una clase que ella no tiene", bien: true, porque: "La política tiene que aparecer en toda la cadena. Así la raíz controla para qué clases puede emitir cada intermedia." },
        { texto: "El número de servidor.pem está mal escrito", porque: "Es el de `politica.txt`. El certificado que no lo incluye es el de la emisora." },
        { texto: "OpenSSL no reconoce números propios", porque: "No necesita reconocerlos: solo comprueba que coincidan en cada certificado." },
      ],
    },
    {
      titulo: "Corrige la emisora",
      texto: "Haz que la raíz vuelva a firmar `emisora.csr`, ahora con las dos clases en `emisora.ext`, y exige otra vez la política.",
      orden: `sed -i 's/^certificatePolicies.*/certificatePolicies = ${SERVIDORES}, ${PERSONAS}/' emisora.ext
openssl x509 -req -in emisora.csr -CA raiz.pem -CAkey raiz.key -days 1800 -extfile emisora.ext -out emisora.pem
${exige}`,
      async comprueba(m) {
        const { bien } = await m.openssl(...exige.split(" ").slice(1));
        if (!bien) return;
        const e = await certificado(m, "emisora.pem");
        return (e?.esCA && e.texto.includes(PERSONAS)) || "Ahora valen los servidores, pero la emisora ha perdido la clase «personas», que ya usaba.";
      },
    },
    {
      titulo: "¿Había que cambiar servidor.pem?",
      texto: "Has emitido otra vez el certificado de la emisora, con la misma clave.",
      opciones: [
        { texto: "No: la clave de la emisora es la misma y su firma sigue valiendo", bien: true, porque: "Lo que vincula un certificado con su emisor es la clave. El certificado de la emisora se puede renovar sin tocar los de abajo." },
        { texto: "Sí: al cambiar la emisora hay que emitir todos otra vez", porque: "Eso pasaría si cambiara su clave. Lo acabas de comprobar: `servidor.pem` no lo has tocado." },
        { texto: "Sí, porque la política nueva no le llega", porque: "`servidor.pem` ya llevaba su número. Faltaba en la emisora." },
      ],
    },
    {
      titulo: "¿A qué documento corresponde?",
      texto: "«El operador coteja el documento en el puesto 2 y guarda una copia en el expediente». ¿En qué documento debe figurar esta frase?",
      opciones: [
        { texto: "En la declaración de prácticas (CPS): cuenta cómo se hace", bien: true, porque: "La política (CP) dice qué se exige: «el titular se identifica con un documento oficial». La CPS explica cómo lo cumple esta CA en concreto." },
        { texto: "En la política (CP): es una norma", porque: "La política establece la exigencia, sin detallar puestos ni expedientes. De este modo, varias CA pueden cumplir la misma con procedimientos distintos." },
        { texto: "En el certificado", porque: "El certificado solo lleva el número de la política y, a veces, la dirección donde leerla." },
      ],
    },
  ],
};
