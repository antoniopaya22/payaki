import type { Laboratorio, Mesa } from "../laboratorio.ts";

const linea = async (m: Mesa, nombre: string) => m.texto(nombre)?.trim().split(/\s+/)[1] ?? "?";

export const entraPorSsh: Laboratorio = {
  id: "entra-por-ssh",
  titulo: "Accede a un servidor por SSH",
  remate: "por SSH",
  resumen: "Identifica cuál de los dos servidores es el auténtico y configura el acceso con clave.",
  minutos: 12,
  intro: "Vas a conectarte por primera vez a `faro.example`. Recibes dos claves distintas, `respuesta-a.pub` y `respuesta-b.pub`, y una pertenece a un atacante. En la sala hay un cartel con la huella del servidor: `cartel.txt`.",
  archivos: {
    "clave-ssh.sh": `# Escribe una clave pública Ed25519 como la usa SSH.
# Uso: bash clave-ssh.sh CLAVE.key NOMBRE
publica=$(openssl pkey -in "$1" -pubout -outform DER | xxd -p -c 99 | cut -c25-)
echo "ssh-ed25519 $(printf '0000000b7373682d6564323535313900000020%s' "$publica" | xxd -r -p | openssl base64 -A) $2"
`,
    "huella-ssh.sh": `# La huella de una clave de SSH, como la muestra al conectar.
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
      texto: "Al conectarte por primera vez, SSH muestra una huella y solicita confirmación. Calcula la de las dos claves y compáralas con el cartel.",
      orden: "for x in a b; do echo \"$x $(bash huella-ssh.sh respuesta-$x.pub)\"; done\ncat cartel.txt",
      comprueba: async (m) => (m.salida.match(/SHA256:/g)?.length ?? 0) >= 2 || undefined,
    },
    {
      titulo: "Registra la clave auténtica",
      texto: "SSH recuerda la clave de cada servidor en `known_hosts`. Escribe en él una línea con `faro.example` y la clave auténtica.",
      orden: 'echo "faro.example $(cat respuesta-b.pub)" > known_hosts',
      partes: [["known_hosts", "las próximas veces SSH compara con esto y no pregunta"]],
      async comprueba(m) {
        const conocidos = m.texto("known_hosts");
        if (conocidos === undefined) return;
        if (conocidos.includes(await linea(m, "respuesta-a.pub"))) return "Esa es la clave del atacante: su huella no coincide con la del cartel. A partir de ahora te conectarías a él sin ningún aviso.";
        if (!conocidos.includes(await linea(m, "respuesta-b.pub"))) return "Falta la clave de `respuesta-b.pub`.";
        return /^faro\.example\s+ssh-ed25519\s/m.test(conocidos) || "La línea empieza por el nombre del servidor, `faro.example`, y sigue con el tipo y la clave.";
      },
    },
    {
      titulo: "¿Qué ocurre si se acepta sin comprobar?",
      texto: "Lo más habitual es responder «yes» en la primera conexión.",
      opciones: [
        { texto: "Suele ser correcto, pero si había un atacante, su clave queda registrada", bien: true, porque: "Se denomina confianza en el primer uso. SSH avisa si la clave cambia después, pero no si ya era falsa en la primera conexión." },
        { texto: "No hay riesgo: SSH comprueba el certificado del servidor", porque: "Normalmente SSH no usa certificados ni CA. La única comprobación es la que hagas tú, salvo que tu empresa reparta las claves o use una CA para SSH." },
        { texto: "No hay riesgo: la conexión está cifrada", porque: "Está cifrada, pero con el atacante." },
      ],
    },
    {
      titulo: "Crea tu clave",
      texto: "Crea una clave Ed25519 en `mia.key`, protegida con la contraseña que quieras, y su versión para SSH en `mia.pub`.",
      orden: "openssl genpkey -algorithm ED25519 -out sin-cifrar.key\nbash clave-ssh.sh sin-cifrar.key yo > mia.pub\nopenssl pkcs8 -topk8 -in sin-cifrar.key -scrypt -passout pass:marea-alta-y-luna-verde -out mia.key\nrm sin-cifrar.key",
      partes: [
        ["clave-ssh.sh", "SSH guarda la clave pública en una sola línea, con otro formato. En tu equipo todo esto lo hace `ssh-keygen`".replaceAll("`", "")],
        ["-topk8 -scrypt", "cifra la clave privada con una contraseña"],
      ],
      async comprueba(m) {
        if (m.texto("mia.pub") === undefined || m.texto("mia.key") === undefined) return;
        if (!/^ssh-ed25519 AAAA/.test(m.texto("mia.pub")!)) return "`mia.pub` no tiene el formato de SSH. Créala con `clave-ssh.sh`.";
        if (!/ENCRYPTED/.test(m.texto("mia.key")!)) return "`mia.key` está sin cifrar: quien copie el archivo podrá utilizarla.";
        return !m.nombres.some((n) => /BEGIN PRIVATE KEY/.test(m.texto(n) ?? "")) || "`mia.key` está bien, pero queda una copia sin cifrar en la carpeta. Bórrala.";
      },
    },
    {
      titulo: "Configura el acceso",
      texto: "El servidor admite las claves que figuran en `authorized_keys`. Añade la tuya.",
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
      titulo: "SSH avisa de un cambio de clave",
      texto: "Al conectarte, SSH indica que la clave de `faro.example` ha cambiado e interrumpe la conexión.",
      opciones: [
        { texto: "Preguntar por otro canal si la han cambiado, y comparar la huella", bien: true, porque: "Puede tratarse de una reinstalación o de un ataque, y desde el cliente no se distinguen. Lo determinante es la huella que confirme el administrador." },
        { texto: "Borrar la línea de known_hosts y volver a entrar", porque: "Es una práctica habitual y es lo que espera un atacante: se aceptaría su clave como nueva." },
        { texto: "Entrar con contraseña, por si falla la clave", porque: "Entregarías la contraseña a quien esté al otro lado." },
      ],
    },
    {
      titulo: "Una compañera se va de la empresa",
      texto: "Su clave está en `authorized_keys` de cuarenta servidores.",
      opciones: [
        { texto: "Eliminarla de los cuarenta, porque las claves no caducan", bien: true, porque: "Una clave de SSH suelta no lleva fecha ni lista de revocación. Por eso muchas organizaciones utilizan certificados de SSH con una validez de horas." },
        { texto: "Borrar su cuenta de correo", porque: "La clave seguiría dando acceso a los cuarenta servidores." },
        { texto: "Esperar a que caduque su clave", porque: "Una clave no incluye fecha: dentro de diez años seguiría siendo válida." },
      ],
    },
  ],
};
