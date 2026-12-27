import type { Laboratorio, Mesa } from "../laboratorio.ts";

const descifra = async (m: Mesa, nombre: string) =>
  (await m.openssl("enc", "-d", "-aes-256-ctr", "-K", m.texto("clave.hex")?.trim() ?? "", "-iv", m.texto("iv.hex")?.trim() ?? "", "-in", nombre)).texto;
const etiqueta = async (m: Mesa, nombre: string) =>
  /[0-9a-f]{64}/.exec((await m.openssl("dgst", "-sha256", "-mac", "HMAC", "-macopt", `hexkey:${m.texto("clave-mac.hex")?.trim()}`, nombre)).texto)?.[0];

export const cambiaUnMensajeCifrado: Laboratorio = {
  id: "cambia-un-mensaje-cifrado",
  titulo: "Cambia un mensaje cifrado",
  remate: "cifrado",
  resumen: "Altera una orden sin conocer la clave y descubre qué le falta a un mensaje cifrado.",
  minutos: 15,
  intro: "Una comunidad de regantes envía a sus bombas órdenes cifradas, como la de `orden.txt`. Harás de emisor y también de intruso. El intruso sabe cómo son las órdenes, pero no tiene la clave.",
  archivos: {
    "orden.txt": "RIEGO sector=07 minutos=015 bomba=NORTE\n",
    "cambia-letra.sh": `# Cambia una letra de un mensaje cifrado, sin la clave.
# Uso: bash cambia-letra.sh ENTRADA POSICIÓN LETRA_QUE_HAY LETRA_NUEVA SALIDA
todo=$(xxd -p "$1" | tr -d '\\n')
p=$(( $2 * 2 ))
byte=\${todo:$p:2}
hay=$(printf '%d' "'$3")
nueva=$(printf '%d' "'$4")
byte=$(printf '%02x' $(( 0x$byte ^ hay ^ nueva )))
printf '%s' "\${todo:0:$p}$byte\${todo:$((p + 2))}" | xxd -r -p > "$5"
`,
  },
  pasos: [
    {
      titulo: "Cifra la orden",
      texto: "Crea una clave en `clave.hex` y un vector inicial en `iv.hex`, y cifra `orden.txt` con AES-256 en modo CTR. Guárdalo en `orden.enc`.",
      orden: "openssl rand -hex 32 > clave.hex\nopenssl rand -hex 16 > iv.hex\nopenssl enc -aes-256-ctr -K $(cat clave.hex) -iv $(cat iv.hex) -in orden.txt -out orden.enc",
      partes: [
        ["rand -hex 32", "32 bytes al azar: los 256 bits de la clave"],
        ["-K $(cat clave.hex)", "la misma clave cifra y descifra: la tienen el emisor y la bomba"],
        ["-iv …", "un valor distinto para cada mensaje. No es secreto"],
      ],
      async comprueba(m) {
        if (m.texto("orden.enc") === undefined) return;
        return (await descifra(m, "orden.enc")).startsWith("RIEGO sector=07") || "`orden.enc` no se descifra con `clave.hex` e `iv.hex` en modo `-aes-256-ctr`.";
      },
    },
    {
      titulo: "Sé el intruso: riega 915 minutos",
      texto: "No tienes la clave, pero sabes que la letra 24 es el primer 0 de `015`. Cámbiala por un 9 con `cambia-letra.sh`, guárdalo en `falsa.enc` y descífralo como haría la bomba.",
      orden: "bash cambia-letra.sh orden.enc 24 0 9 falsa.enc\nopenssl enc -d -aes-256-ctr -K $(cat clave.hex) -iv $(cat iv.hex) -in falsa.enc",
      partes: [
        ["cambia-letra.sh", "toca un solo byte del cifrado. Míralo con `cat`: no usa la clave".replaceAll("`", "")],
        ["enc -d", "descifra, como la bomba"],
      ],
      async comprueba(m) {
        if (m.texto("falsa.enc") === undefined) return;
        const leido = await descifra(m, "falsa.enc");
        if (!/minutos=915/.test(leido)) return "`falsa.enc` no se descifra como 915 minutos. Comprueba la posición (24), la letra que hay (0) y la nueva (9).";
        return /minutos=915/.test(m.salida) || "Ya está cambiado. Ahora descífralo para ver qué lee la bomba.";
      },
    },
    {
      titulo: "¿Qué ha fallado?",
      texto: "La bomba ha descifrado `minutos=915` sin ningún error.",
      opciones: [
        { texto: "La integridad: el cifrado no avisa si alguien cambia el mensaje", bien: true, porque: "El intruso sigue sin poder leer el mensaje, así que hay confidencialidad. Pero cifrar no sirve para detectar cambios: eso hay que añadirlo." },
        { texto: "La confidencialidad: el intruso ha descubierto la clave", porque: "No la tiene ni la ha necesitado. Conocía el formato de la orden y con eso le ha bastado." },
        { texto: "AES: hay que usar una clave más larga", porque: "Con cualquier longitud pasaría lo mismo. El problema es usar un modo que solo oculta." },
      ],
    },
    {
      titulo: "Añade una etiqueta con clave",
      texto: "Calcula un HMAC de `orden.enc` y guárdalo en `orden.mac`. Es una huella que solo puede calcular quien tenga la clave, así que usa otra distinta, `clave-mac.hex`.",
      orden: "openssl rand -hex 32 > clave-mac.hex\nopenssl dgst -sha256 -mac HMAC -macopt hexkey:$(cat clave-mac.hex) -out orden.mac orden.enc",
      partes: [
        ["-mac HMAC", "mezcla la huella con una clave"],
        ["-macopt hexkey:…", "la clave de la etiqueta, en hexadecimal"],
      ],
      async comprueba(m) {
        const mac = m.texto("orden.mac");
        if (mac === undefined) return;
        const huella = /[0-9a-f]{64}/.exec((await m.openssl("dgst", "-sha256", "orden.enc")).texto)?.[0];
        if (huella && mac.includes(huella)) return "Eso es una huella normal, sin clave. El intruso cambia el mensaje, la recalcula y nadie nota nada.";
        const buena = await etiqueta(m, "orden.enc");
        return (buena && mac.includes(buena)) || "`orden.mac` no es el HMAC-SHA256 de `orden.enc` con `clave-mac.hex`.";
      },
    },
    {
      titulo: "Descubre la orden falsa",
      texto: "Calcula la etiqueta de `falsa.enc` con la misma clave y compárala con la de `orden.mac`.",
      orden: "openssl dgst -sha256 -mac HMAC -macopt hexkey:$(cat clave-mac.hex) falsa.enc\ncat orden.mac",
      async comprueba(m) {
        const suya = m.texto("clave-mac.hex") && (await etiqueta(m, "falsa.enc"));
        return (suya && m.salida.includes(suya)) || undefined;
      },
    },
    {
      titulo: "Hazlo todo de una vez",
      texto: "El cifrado autenticado oculta y etiqueta a la vez. `openssl enc` no lo ofrece, pero `openssl cms` sí: cifra `orden.txt` con AES-256-GCM en `orden.cms`.",
      orden: "openssl cms -encrypt -aes-256-gcm -secretkey $(cat clave.hex) -secretkeyid 01 -binary -in orden.txt -outform DER -out orden.cms",
      partes: [
        ["-aes-256-gcm", "cifra y añade una etiqueta que detecta cambios"],
        ["-secretkeyid 01", "un nombre para la clave, por si el receptor tiene varias"],
        ["-binary -outform DER", "guarda los bytes tal cual"],
      ],
      async comprueba(m) {
        if (m.texto("orden.cms") === undefined) return;
        const { bien, texto } = await m.openssl("cms", "-decrypt", "-inform", "DER", "-in", "orden.cms", "-secretkey", m.texto("clave.hex")?.trim() ?? "", "-secretkeyid", "01");
        if (!bien || !texto.startsWith("RIEGO")) return "`orden.cms` no se descifra con `clave.hex`.";
        return (await m.openssl("cms", "-cmsout", "-print", "-noout", "-inform", "DER", "-in", "orden.cms")).texto.includes("gcm") || "Está cifrado, pero no con GCM: así tampoco detectaría cambios.";
      },
    },
    {
      titulo: "Intenta cambiarla otra vez",
      texto: "Altera un byte de `orden.cms`, descífralo en `salida.txt` y mira el código con el que termina OpenSSL. Cero significa que todo ha ido bien.",
      orden: "bash cambia-letra.sh orden.cms $(( $(wc -c < orden.cms) - 30 )) a b tocada.cms\nopenssl cms -decrypt -inform DER -in tocada.cms -secretkey $(cat clave.hex) -secretkeyid 01 -out salida.txt; echo \"código: $?\"\ncat salida.txt",
      partes: [
        ["$(wc -c < orden.cms) - 30", "una posición dentro del texto cifrado, cerca del final"],
        ["echo \"código: $?\"", "el resultado de la última orden: 0 si ha ido bien"],
      ],
      comprueba: async (m) => /Error decrypting/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Qué hace la bomba con salida.txt?",
      texto: "OpenSSL ha avisado del error, pero `salida.txt` existe y se puede leer.",
      opciones: [
        { texto: "Tirarlo: si la etiqueta no cuadra, nada de lo descifrado vale", bien: true, porque: "OpenSSL va escribiendo antes de llegar a la etiqueta, que está al final. Un programa que no mire el código de salida ejecutaría una orden falsa." },
        { texto: "Usarlo si tiene buena pinta", porque: "`minutos=915` también tenía buena pinta. Lo que decide es la etiqueta." },
        { texto: "Usar solo la parte que no ha cambiado", porque: "La etiqueta dice que algo ha cambiado, pero no dónde." },
      ],
    },
  ],
};
