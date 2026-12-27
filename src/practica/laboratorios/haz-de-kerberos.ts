import type { Laboratorio, Mesa } from "../laboratorio.ts";

const abre = async (m: Mesa, clave: string, sobre: string) =>
  (await m.openssl("cms", "-decrypt", "-inform", "DER", "-in", sobre, "-secretkey", m.texto(clave)?.trim() || "00", "-secretkeyid", "01")).texto.replaceAll("\r", "");
const seAbre = async (m: Mesa, clave: string, sobre: string) => m.texto(sobre) !== undefined && /cliente=|^[0-9a-f]{64}/m.test(await abre(m, clave, sobre));

export const hazDeKerberos: Laboratorio = {
  id: "haz-de-kerberos",
  titulo: "Simula Kerberos paso a paso",
  remate: "paso a paso",
  resumen: "Emite tickets, accede a un servicio sin enviar la contraseña y falsifica un ticket maestro.",
  minutos: 20,
  intro: "En una lonja, Iria necesita acceder al servicio `subasta`. Los dos comparten un secreto con el centro de claves (KDC), pero no entre ellos. Asumirás los tres papeles. `iria.key` sale de la contraseña de Iria; `kdc.key` y `subasta.key` son al azar. El laboratorio reproduce el funcionamiento de Kerberos, no su formato real.",
  archivos: {
    "cierra.sh": `# Cifra un archivo con AES-256-GCM.
# Uso: bash cierra.sh CLAVE ENTRADA SALIDA
openssl cms -encrypt -binary -aes-256-gcm -secretkey $(cat "$1") -secretkeyid 01 -in "$2" -outform DER -out "$3"
`,
    "abre.sh": `# Descifra lo que ha cerrado cierra.sh. Si la clave no es la buena, no muestra nada.
# Uso: bash abre.sh CLAVE ARCHIVO
if openssl cms -decrypt -binary -secretkey $(cat "$1") -secretkeyid 01 -inform DER -in "$2" -out abierto.tmp 2>/dev/null
then cat abierto.tmp; rm abierto.tmp
else rm -f abierto.tmp; echo "no se puede abrir con $1" >&2; exit 1
fi
`,
    "subasta.sh": `# El servicio «subasta». Solo conoce su clave, subasta.key.
# Uso: bash subasta.sh TICKET AUTENTICADOR
ticket=$(bash abre.sh subasta.key "$1" 2>/dev/null) || { echo "Rechazado: ese ticket no es para mí"; exit 1; }
echo "$ticket" | grep '^clave=' | cut -d= -f2 > temporal.key
prueba=$(bash abre.sh temporal.key "$2" 2>/dev/null) || { rm temporal.key; echo "Rechazado: no tienes la clave de este ticket"; exit 1; }
rm temporal.key
quien=$(echo "$ticket" | grep '^cliente=' | cut -d= -f2)
hora=$(echo "$prueba" | grep '^hora=' | cut -d= -f2)
retraso=$(( $(date +%s) - hora ))
if [ $retraso -gt 300 ] || [ $retraso -lt -300 ]; then echo "Rechazado: tu reloj va mal"; exit 1; fi
huella=$(openssl dgst -sha256 -r "$2" | cut -c1-64)
if grep -q "$huella" vistos.txt; then echo "Rechazado: esa prueba ya se ha presentado"; exit 1; fi
echo "$huella" >> vistos.txt
echo "Bienvenida al servicio, $quien"
`,
    "vistos.txt": "",
  },
  antes: `openssl kdf -keylen 32 -kdfopt digest:SHA256 -kdfopt pass:percebe-gris-58 -kdfopt salt:LONJA.EXAMPLEiria -kdfopt iter:4096 -binary PBKDF2 | xxd -p -c 99 > iria.key
openssl rand -hex 32 > kdc.key
openssl rand -hex 32 > subasta.key`,
  pasos: [
    {
      titulo: "Como KDC: emite el ticket inicial",
      texto: "Crea una clave de sesión, `sesion.key`. Incluye «cliente=iria» y esa clave en un ticket, `tgt.der`, cifrado con `kdc.key`. Entrega la clave de sesión a Iria en `para-iria.der`, cifrada con `iria.key`.",
      orden: `openssl rand -hex 32 > sesion.key
printf 'cliente=iria\\nclave=%s\\n' $(cat sesion.key) > ticket.txt
bash cierra.sh kdc.key ticket.txt tgt.der
bash cierra.sh iria.key sesion.key para-iria.der
rm ticket.txt`,
      partes: [
        ["tgt.der", "el ticket inicial, o TGT. Solo lo puede leer el propio KDC"],
        ["para-iria.der", "solo lo puede descifrar quien conozca la contraseña de Iria"],
      ],
      async comprueba(m) {
        if (m.texto("tgt.der") === undefined) return;
        const tgt = await abre(m, "kdc.key", "tgt.der");
        if (!/cliente=iria/.test(tgt) || !/clave=[0-9a-f]{64}/.test(tgt)) return "`tgt.der` no se abre con `kdc.key` o le falta `cliente=iria` o `clave=…`.";
        if (m.texto("para-iria.der") === undefined) return "El ticket es correcto. Falta entregar a Iria la clave de sesión, en `para-iria.der`.";
        return (await abre(m, "iria.key", "para-iria.der")).includes(/clave=(\w+)/.exec(tgt)![1]) || "`para-iria.der` tiene que llevar la misma clave que el ticket y abrirse con `iria.key`.";
      },
    },
    {
      titulo: "Como Iria: descifra tu parte",
      texto: "Descifra `para-iria.der` con tu clave. Después intenta leer el ticket.",
      orden: "bash abre.sh iria.key para-iria.der\nbash abre.sh iria.key tgt.der",
      comprueba: async (m) => (/[0-9a-f]{64}/.test(m.salida) && /no se puede abrir con iria\.key/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Se ha transmitido la contraseña?",
      texto: "Iria ya tiene una clave de sesión y un ticket.",
      opciones: [
        { texto: "No: solo se ha utilizado para descifrar la respuesta, en su equipo", bien: true, porque: "Quien no la conozca recibe un mensaje que no puede descifrar. No obstante, puede intentar adivinarla sin conexión, y por eso debe ser robusta." },
        { texto: "Sí, dentro del ticket", porque: "El ticket lleva el nombre y una clave de sesión nueva. Es el que acabas de crear." },
        { texto: "Sí, cifrada con la clave del KDC", porque: "Iria no conoce esa clave. Lo que comparten es la clave derivada de la contraseña." },
      ],
    },
    {
      titulo: "Como KDC: emite el ticket de servicio",
      texto: "Iria presenta su ticket inicial y solicita acceso a `subasta`. Crea otra clave, `sesion-2.key`, y cífrala dos veces: en `ticket.der`, junto con «cliente=iria», con `subasta.key`; y en `para-iria-2.der`, con `sesion.key`.",
      orden: `openssl rand -hex 32 > sesion-2.key
printf 'cliente=iria\\nclave=%s\\n' $(cat sesion-2.key) > ticket.txt
bash cierra.sh subasta.key ticket.txt ticket.der
bash cierra.sh sesion.key sesion-2.key para-iria-2.der
rm ticket.txt`,
      partes: [
        ["subasta.key", "así el servicio puede leer el ticket sin consultar al KDC"],
        ["sesion.key", "se usa la clave de sesión, no la contraseña: por eso no hay que volver a escribirla"],
      ],
      async comprueba(m) {
        if (m.texto("ticket.der") === undefined) return;
        const ticket = await abre(m, "subasta.key", "ticket.der");
        const clave = /clave=([0-9a-f]{64})/.exec(ticket)?.[1];
        if (!clave || !/cliente=iria/.test(ticket)) return "`ticket.der` no se abre con `subasta.key` o le falta `cliente=iria` o `clave=…`.";
        if (clave === m.texto("sesion.key")?.trim()) return "Has repetido la clave de sesión. Cada servicio tiene la suya: crea `sesion-2.key`.";
        if (m.texto("para-iria-2.der") === undefined) return "El ticket es correcto. Falta entregar la clave a Iria, en `para-iria-2.der`.";
        return (await abre(m, "sesion.key", "para-iria-2.der")).includes(clave) || "`para-iria-2.der` tiene que llevar la clave del ticket y abrirse con `sesion.key`.";
      },
    },
    {
      titulo: "Como Iria: accede al servicio",
      texto: "Demuestra que tienes la clave del ticket: cifra con `sesion-2.key` tu nombre y la hora, en `prueba.der`, y preséntalo con el ticket.",
      orden: `printf 'cliente=iria\\nhora=%s\\n' $(date +%s) > prueba.txt
bash cierra.sh sesion-2.key prueba.txt prueba.der
bash subasta.sh ticket.der prueba.der`,
      partes: [["hora=…", "el servicio solo acepta pruebas de los últimos cinco minutos"]],
      comprueba: async (m) => /Bienvenida al servicio, iria/.test(m.salida) || (/Rechazado: (.*)/.exec(m.salida) && !/ya me lo/.test(m.salida) ? "El servicio lo ha rechazado. Comprueba que la prueba esté cifrada con `sesion-2.key` y contenga la hora actual." : undefined),
    },
    {
      titulo: "Reutiliza los datos interceptados",
      texto: "Un atacante ha interceptado `ticket.der` y `prueba.der`. Preséntalos otra vez.",
      orden: "bash subasta.sh ticket.der prueba.der",
      comprueba: async (m) => /ya se ha presentado/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Podría crear otra prueba?",
      texto: "El atacante tiene el ticket. ¿Por qué no puede crear una prueba nueva, con la hora actual?",
      opciones: [
        { texto: "Porque no tiene la clave incluida en el ticket", bien: true, porque: "El ticket solo lo descifra el servicio, y la copia de Iria, ella misma. Si el atacante accediera a su equipo, sí podría obtener los dos." },
        { texto: "Porque el ticket solo vale una vez", porque: "El ticket sirve durante horas. Lo que no se puede repetir es la prueba." },
        { texto: "Porque necesita la contraseña de Iria", porque: "Con la clave de sesión le bastaría. Kerberos no vuelve a pedir la contraseña." },
      ],
    },
    {
      titulo: "Falsifica un ticket inicial",
      texto: "Como atacante, has obtenido `kdc.key`. Crea en `dorado.der` un ticket inicial a nombre de `administrador`.",
      orden: `printf 'cliente=administrador\\nclave=%s\\n' $(openssl rand -hex 32) > ticket.txt
bash cierra.sh kdc.key ticket.txt dorado.der
bash abre.sh kdc.key dorado.der`,
      async comprueba(m) {
        if (!(await seAbre(m, "kdc.key", "dorado.der"))) return m.texto("dorado.der") === undefined ? undefined : "El KDC no puede abrir `dorado.der`: ciérralo con `kdc.key`.";
        return /cliente=administrador/.test(await abre(m, "kdc.key", "dorado.der")) || "El ticket no es de `administrador`.";
      },
    },
    {
      titulo: "¿Cómo se retira el acceso al atacante?",
      texto: "Con `dorado.der` puede pedir tickets para cualquier servicio, como administrador.",
      opciones: [
        { texto: "Cambiando la clave del KDC", bien: true, porque: "Mientras exista `kdc.key`, sus tickets serán indistinguibles de los auténticos. En Windows, esa clave es la de la cuenta `krbtgt`, y hay que cambiarla dos veces porque se guarda también la anterior." },
        { texto: "Cambiando la contraseña del administrador", porque: "No la ha usado. El ticket lo ha fabricado con la clave del KDC." },
        { texto: "Borrando los tickets de Iria", porque: "El atacante no los necesita, porque puede crear los suyos." },
      ],
    },
  ],
};
