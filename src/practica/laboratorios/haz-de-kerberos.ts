import type { Laboratorio, Mesa } from "../laboratorio.ts";

const abre = async (m: Mesa, clave: string, sobre: string) =>
  (await m.openssl("cms", "-decrypt", "-inform", "DER", "-in", sobre, "-secretkey", m.texto(clave)?.trim() || "00", "-secretkeyid", "01")).texto.replaceAll("\r", "");
const seAbre = async (m: Mesa, clave: string, sobre: string) => m.texto(sobre) !== undefined && /cliente=|^[0-9a-f]{64}/m.test(await abre(m, clave, sobre));

export const hazDeKerberos: Laboratorio = {
  id: "haz-de-kerberos",
  titulo: "Haz tú de Kerberos",
  remate: "de Kerberos",
  resumen: "Reparte tickets, entra en un servicio sin enviar la contraseña y falsifica un ticket maestro.",
  minutos: 20,
  intro: "En una lonja, Iria quiere entrar en el servicio `subasta`. Los dos comparten un secreto con el centro de claves (KDC), pero no entre ellos. Harás los tres papeles. `iria.key` sale de la contraseña de Iria; `kdc.key` y `subasta.key` son al azar. Son las ideas de Kerberos, no su formato real.",
  archivos: {
    "cierra.sh": `# Cifra un archivo con AES-256-GCM.
# Uso: bash cierra.sh CLAVE ENTRADA SALIDA
openssl cms -encrypt -binary -aes-256-gcm -secretkey $(cat "$1") -secretkeyid 01 -in "$2" -outform DER -out "$3"
`,
    "abre.sh": `# Descifra lo que ha cerrado cierra.sh. Si la clave no es la buena, no enseña nada.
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
if grep -q "$huella" vistos.txt; then echo "Rechazado: eso ya me lo han enseñado"; exit 1; fi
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
      titulo: "Sé el KDC: da el ticket inicial",
      texto: "Crea una clave de sesión, `sesion.key`. Mete «cliente=iria» y esa clave en un ticket, `tgt.der`, cerrado con `kdc.key`. Dale la clave de sesión a Iria en `para-iria.der`, cerrada con `iria.key`.",
      orden: `openssl rand -hex 32 > sesion.key
printf 'cliente=iria\\nclave=%s\\n' $(cat sesion.key) > ticket.txt
bash cierra.sh kdc.key ticket.txt tgt.der
bash cierra.sh iria.key sesion.key para-iria.der
rm ticket.txt`,
      partes: [
        ["tgt.der", "el ticket inicial, o TGT. Solo lo puede leer el propio KDC"],
        ["para-iria.der", "solo lo puede abrir quien sepa la contraseña de Iria"],
      ],
      async comprueba(m) {
        if (m.texto("tgt.der") === undefined) return;
        const tgt = await abre(m, "kdc.key", "tgt.der");
        if (!/cliente=iria/.test(tgt) || !/clave=[0-9a-f]{64}/.test(tgt)) return "`tgt.der` no se abre con `kdc.key` o le falta `cliente=iria` o `clave=…`.";
        if (m.texto("para-iria.der") === undefined) return "Ya tienes el ticket. Falta darle a Iria la clave de sesión, en `para-iria.der`.";
        return (await abre(m, "iria.key", "para-iria.der")).includes(/clave=(\w+)/.exec(tgt)![1]) || "`para-iria.der` tiene que llevar la misma clave que el ticket y abrirse con `iria.key`.";
      },
    },
    {
      titulo: "Sé Iria: abre lo tuyo",
      texto: "Abre `para-iria.der` con tu clave. Después intenta leer el ticket.",
      orden: "bash abre.sh iria.key para-iria.der\nbash abre.sh iria.key tgt.der",
      comprueba: async (m) => (/[0-9a-f]{64}/.test(m.salida) && /no se puede abrir con iria\.key/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Ha viajado la contraseña?",
      texto: "Iria ya tiene una clave de sesión y un ticket.",
      opciones: [
        { texto: "No: solo se ha usado para abrir la respuesta, en su equipo", bien: true, porque: "Quien no sepa la contraseña recibe un sobre que no puede abrir. A cambio, puede intentar adivinarla en su casa: por eso tiene que ser buena." },
        { texto: "Sí, dentro del ticket", porque: "El ticket lleva el nombre y una clave de sesión nueva. Acabas de montarlo tú." },
        { texto: "Sí, cifrada con la clave del KDC", porque: "Iria no conoce esa clave. Lo que comparten es la clave que sale de la contraseña." },
      ],
    },
    {
      titulo: "Sé el KDC: ticket para el servicio",
      texto: "Iria enseña su ticket inicial y pide entrar en `subasta`. Crea otra clave, `sesion-2.key`, y ciérrala dos veces: en `ticket.der`, con «cliente=iria» y para `subasta.key`; y en `para-iria-2.der`, para `sesion.key`.",
      orden: `openssl rand -hex 32 > sesion-2.key
printf 'cliente=iria\\nclave=%s\\n' $(cat sesion-2.key) > ticket.txt
bash cierra.sh subasta.key ticket.txt ticket.der
bash cierra.sh sesion.key sesion-2.key para-iria-2.der
rm ticket.txt`,
      partes: [
        ["subasta.key", "así el servicio puede leer el ticket sin preguntar a nadie"],
        ["sesion.key", "se usa la clave de sesión, no la contraseña: por eso no hay que volver a escribirla"],
      ],
      async comprueba(m) {
        if (m.texto("ticket.der") === undefined) return;
        const ticket = await abre(m, "subasta.key", "ticket.der");
        const clave = /clave=([0-9a-f]{64})/.exec(ticket)?.[1];
        if (!clave || !/cliente=iria/.test(ticket)) return "`ticket.der` no se abre con `subasta.key` o le falta `cliente=iria` o `clave=…`.";
        if (clave === m.texto("sesion.key")?.trim()) return "Has repetido la clave de sesión. Cada servicio tiene la suya: crea `sesion-2.key`.";
        if (m.texto("para-iria-2.der") === undefined) return "El ticket está bien. Falta darle la clave a Iria, en `para-iria-2.der`.";
        return (await abre(m, "sesion.key", "para-iria-2.der")).includes(clave) || "`para-iria-2.der` tiene que llevar la clave del ticket y abrirse con `sesion.key`.";
      },
    },
    {
      titulo: "Sé Iria: entra",
      texto: "Demuestra que tienes la clave del ticket: cierra con `sesion-2.key` tu nombre y la hora, en `prueba.der`, y preséntalo con el ticket.",
      orden: `printf 'cliente=iria\\nhora=%s\\n' $(date +%s) > prueba.txt
bash cierra.sh sesion-2.key prueba.txt prueba.der
bash subasta.sh ticket.der prueba.der`,
      partes: [["hora=…", "el servicio solo acepta pruebas de los últimos cinco minutos"]],
      comprueba: async (m) => /Bienvenida al servicio, iria/.test(m.salida) || (/Rechazado: (.*)/.exec(m.salida) && !/ya me lo/.test(m.salida) ? "Te ha rechazado. Revisa que la prueba esté cerrada con `sesion-2.key` y lleve la hora de ahora." : undefined),
    },
    {
      titulo: "Repite lo grabado",
      texto: "Alguien ha copiado de la red `ticket.der` y `prueba.der`. Preséntalos otra vez.",
      orden: "bash subasta.sh ticket.der prueba.der",
      comprueba: async (m) => /ya me lo han enseñado/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Y con otra prueba?",
      texto: "El ladrón tiene el ticket. ¿Por qué no hace una prueba nueva, con la hora de ahora?",
      opciones: [
        { texto: "Porque le falta la clave que va dentro del ticket", bien: true, porque: "El ticket va cerrado para el servicio, y la copia de Iria, para Iria. Pero si entra en el ordenador de Iria, se puede llevar las dos cosas." },
        { texto: "Porque el ticket solo vale una vez", porque: "El ticket sirve durante horas. Lo que no se puede repetir es la prueba." },
        { texto: "Porque necesita la contraseña de Iria", porque: "Con la clave de sesión le bastaría. Kerberos no vuelve a pedir la contraseña." },
      ],
    },
    {
      titulo: "Falsifica un ticket inicial",
      texto: "Has robado `kdc.key`. Sin pedir permiso a nadie, crea en `dorado.der` un ticket inicial a nombre de `administrador`.",
      orden: `printf 'cliente=administrador\\nclave=%s\\n' $(openssl rand -hex 32) > ticket.txt
bash cierra.sh kdc.key ticket.txt dorado.der
bash abre.sh kdc.key dorado.der`,
      async comprueba(m) {
        if (!(await seAbre(m, "kdc.key", "dorado.der"))) return m.texto("dorado.der") === undefined ? undefined : "El KDC no puede abrir `dorado.der`: ciérralo con `kdc.key`.";
        return /cliente=administrador/.test(await abre(m, "kdc.key", "dorado.der")) || "El ticket no es de `administrador`.";
      },
    },
    {
      titulo: "¿Cómo se echa a ese ladrón?",
      texto: "Con `dorado.der` puede pedir tickets para cualquier servicio, como administrador.",
      opciones: [
        { texto: "Cambiando la clave del KDC", bien: true, porque: "Mientras exista `kdc.key`, sus tickets son tan buenos como los de verdad. En Windows, esa clave es la de la cuenta `krbtgt`, y hay que cambiarla dos veces porque se guarda también la anterior." },
        { texto: "Cambiando la contraseña del administrador", porque: "No la ha usado. El ticket lo ha fabricado con la clave del KDC." },
        { texto: "Borrando los tickets de Iria", porque: "El ladrón no los necesita: se hace los suyos." },
      ],
    },
  ],
};
