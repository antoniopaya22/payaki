import type { Laboratorio, Mesa } from "../laboratorio.ts";

const linea = async (m: Mesa, nombre: string) => m.texto(nombre)?.trim().split(/\s+/)[1] ?? "?";

export const entraPorSsh: Laboratorio = {
  id: "entra-por-ssh",
  titulo: "Entra en un servidor por SSH",
  remate: "por SSH",
  resumen: "Averigua cuál de los dos servidores es el de verdad y prepara tu acceso sin contraseña.",
  minutos: 12,
  intro: "Vas a conectarte por primera vez a `faro.example`. Te contestan dos claves distintas, `respuesta-a.pub` y `respuesta-b.pub`, y una es de un intruso. En la sala hay un cartel con la huella del servidor: `cartel.txt`.",
  archivos: {
    "clave-ssh.sh": `# Escribe una clave pública Ed25519 como la usa SSH.
# Uso: bash clave-ssh.sh CLAVE.key NOMBRE
publica=$(openssl pkey -in "$1" -pubout -outform DER | xxd -p -c 99 | cut -c25-)
echo "ssh-ed25519 $(printf '0000000b7373682d6564323535313900000020%s' "$publica" | xxd -r -p | openssl base64 -A) $2"
`,
    "huella-ssh.sh": `# La huella de una clave de SSH, como la enseña al conectar.
# Uso: bash huella-ssh.sh ARCHIVO.pub
echo "SHA256:$(cut -d' ' -f2 "$1" | openssl base64 -d -A | openssl dgst -sha256 -binary | openssl base64 -A | tr -d '=')"
`,
  },
  antes: `for x in a b; do openssl genpkey -algorithm ED25519 -out $x.key; bash clave-ssh.sh $x.key faro > respuesta-$x.pub; done
bash huella-ssh.sh respuesta-b.pub > cartel.txt
rm a.key b.key`,
  pasos: [
    {
      titulo: "Calcula las dos huellas",
      texto: "Al conectarte por primera vez, SSH te enseña una huella y pregunta si sigues. Calcula la de las dos claves y compáralas con el cartel.",
      orden: "for x in a b; do echo \"$x $(bash huella-ssh.sh respuesta-$x.pub)\"; done\ncat cartel.txt",
      comprueba: async (m) => (m.salida.match(/SHA256:/g)?.length ?? 0) >= 2 || undefined,
    },
    {
      titulo: "Apunta la buena",
      texto: "SSH recuerda la clave de cada servidor en `known_hosts`. Escribe en él una línea con `faro.example` y la clave auténtica.",
      orden: 'echo "faro.example $(cat respuesta-b.pub)" > known_hosts',
      partes: [["known_hosts", "las próximas veces SSH compara con esto y no pregunta"]],
      async comprueba(m) {
        const conocidos = m.texto("known_hosts");
        if (conocidos === undefined) return;
        if (conocidos.includes(await linea(m, "respuesta-a.pub"))) return "Esa es la clave del intruso: su huella no es la del cartel. A partir de ahora te conectarías a él sin ningún aviso.";
        if (!conocidos.includes(await linea(m, "respuesta-b.pub"))) return "Falta la clave de `respuesta-b.pub`.";
        return /^faro\.example\s+ssh-ed25519\s/m.test(conocidos) || "La línea empieza por el nombre del servidor, `faro.example`, y sigue con el tipo y la clave.";
      },
    },
    {
      titulo: "¿Y si aceptas sin mirar?",
      texto: "Casi todo el mundo escribe «yes» la primera vez.",
      opciones: [
        { texto: "Suele salir bien, pero si había un intruso, te quedas con él", bien: true, porque: "Se llama confiar en el primer uso. Te avisa si la clave cambia después, pero no si ya era falsa el primer día." },
        { texto: "No pasa nada: SSH comprueba el certificado del servidor", porque: "Normalmente SSH no usa certificados ni CA. La única comprobación es la que hagas tú, salvo que tu empresa reparta las claves o use una CA para SSH." },
        { texto: "No pasa nada: la conexión va cifrada", porque: "Cifrada, sí, pero hasta el intruso." },
      ],
    },
    {
      titulo: "Crea tu clave",
      texto: "Haz una clave Ed25519 en `mia.key`, protegida con la contraseña que quieras, y su versión para SSH en `mia.pub`.",
      orden: "openssl genpkey -algorithm ED25519 -out sin-cifrar.key\nbash clave-ssh.sh sin-cifrar.key yo > mia.pub\nopenssl pkcs8 -topk8 -in sin-cifrar.key -scrypt -passout pass:marea-alta-y-luna-verde -out mia.key\nrm sin-cifrar.key",
      partes: [
        ["clave-ssh.sh", "SSH guarda la clave pública en una sola línea, con otro formato. En tu equipo todo esto lo hace `ssh-keygen`".replaceAll("`", "")],
        ["-topk8 -scrypt", "cifra la clave privada con una contraseña"],
      ],
      async comprueba(m) {
        if (m.texto("mia.pub") === undefined || m.texto("mia.key") === undefined) return;
        if (!/^ssh-ed25519 AAAA/.test(m.texto("mia.pub")!)) return "`mia.pub` no tiene el formato de SSH. Créala con `clave-ssh.sh`.";
        if (!/ENCRYPTED/.test(m.texto("mia.key")!)) return "`mia.key` está sin cifrar: quien copie el archivo entrará con ella.";
        return !m.nombres.some((n) => /BEGIN PRIVATE KEY/.test(m.texto(n) ?? "")) || "`mia.key` está bien, pero queda una copia sin cifrar en la carpeta. Bórrala.";
      },
    },
    {
      titulo: "Pide acceso",
      texto: "El servidor deja entrar a las claves que estén en `authorized_keys`. Añade la tuya.",
      orden: "cat mia.pub >> authorized_keys",
      partes: [[">>", "añade al final. Con uno solo borrarías las claves de los demás"]],
      async comprueba(m) {
        const lista = m.texto("authorized_keys");
        if (lista === undefined) return;
        if (/PRIVATE KEY/.test(lista)) return "Has puesto tu clave privada en el servidor. Ahí solo va `mia.pub`.";
        return lista.includes(await linea(m, "mia.pub")) || "Tu clave, `mia.pub`, no está en la lista.";
      },
    },
    {
      titulo: "Un día sale un aviso enorme",
      texto: "Te conectas y SSH dice que la clave de `faro.example` ha cambiado, y se niega a seguir.",
      opciones: [
        { texto: "Preguntar por otro canal si la han cambiado, y comparar la huella", bien: true, porque: "Puede ser una reinstalación o alguien en medio, y desde tu lado las dos cosas se ven igual. Decide la huella que te confirmen." },
        { texto: "Borrar la línea de known_hosts y volver a entrar", porque: "Es lo que hace casi todo el mundo, y es lo que espera un intruso: aceptarías su clave como nueva." },
        { texto: "Entrar con contraseña, por si falla la clave", porque: "Le darías tu contraseña a quien esté al otro lado." },
      ],
    },
    {
      titulo: "Una compañera se va de la empresa",
      texto: "Su clave está en `authorized_keys` de cuarenta servidores.",
      opciones: [
        { texto: "Quitarla de los cuarenta: aquí no hay nada que caduque solo", bien: true, porque: "Una clave de SSH suelta no lleva fecha ni lista de revocación. Por eso las empresas grandes usan certificados de SSH que duran horas." },
        { texto: "Borrar su cuenta de correo", porque: "La clave seguiría abriendo los cuarenta servidores." },
        { texto: "Esperar a que caduque su clave", porque: "Una clave suelta no lleva fecha: dentro de diez años seguiría abriendo." },
      ],
    },
  ],
};
