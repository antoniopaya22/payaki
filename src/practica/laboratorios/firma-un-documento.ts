import type { Laboratorio } from "../laboratorio.ts";
import { clave } from "../mira.ts";

export const firmaUnDocumento: Laboratorio = {
  id: "firma-un-documento",
  titulo: "Firma un documento",
  remate: "un documento",
  resumen: "Crea tus claves, firma un contrato y comprueba qué ocurre si alguien modifica el precio.",
  minutos: 10,
  intro: "Ana le vende su bicicleta a Luis. El contrato está en `contrato.txt`. Lo firmarás como Ana y lo comprobarás como Luis.",
  archivos: { "contrato.txt": "Ana vende su bicicleta a Luis por 120 euros.\n" },
  pasos: [
    {
      titulo: "Crea la clave privada de Ana",
      texto: "Guárdala en `ana.key`. Solo la tiene Ana: quien tenga este archivo puede firmar en su nombre.",
      orden: "openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out ana.key",
      partes: [
        ["genpkey", "crea una clave privada"],
        ["-algorithm EC", "de curva elíptica, mucho más corta que una RSA igual de segura"],
        ["-pkeyopt ec_paramgen_curve:P-256", "en la curva P-256, la más usada"],
        ["-out ana.key", "el archivo donde se guarda"],
      ],
      async comprueba(m) {
        const k = await clave(m, "ana.key");
        if (k === null) return "`ana.key` existe, pero no es una clave privada que se pueda usar sin contraseña.";
        return k && (/^(RSA|EC|ED25519|ED448)$/.test(k.tipo) || `Una clave ${k.tipo} no sirve para este laboratorio. Usa EC o RSA.`);
      },
    },
    {
      titulo: "Obtén la clave pública",
      texto: "Se obtiene a partir de la privada y se puede distribuir. Guárdala en `ana.pub`: es lo único que Ana entrega a Luis.",
      orden: "openssl pkey -in ana.key -pubout -out ana.pub",
      partes: [
        ["pkey -in ana.key", "lee la clave privada"],
        ["-pubout", "y escribe solo la parte pública"],
      ],
      async comprueba(m) {
        const publica = m.texto("ana.pub");
        if (publica === undefined) return;
        if (publica.includes("PRIVATE KEY")) return "`ana.pub` contiene la clave privada. Si se entrega a Luis, podrá firmar como Ana. Te ha faltado `-pubout`.";
        return publica.trim() === (await clave(m, "ana.key"))?.publica || "`ana.pub` no es la pareja de `ana.key`.";
      },
    },
    {
      titulo: "Firma el contrato",
      texto: "OpenSSL calcula la huella del contrato y la firma con la clave privada. Guarda la firma en `contrato.sig`; el contrato no cambia.",
      orden: "openssl dgst -sha256 -sign ana.key -out contrato.sig contrato.txt",
      partes: [
        ["dgst -sha256", "calcula la huella SHA-256"],
        ["-sign ana.key", "y la firma con la clave privada"],
        ["-out contrato.sig", "la firma va en su propio archivo"],
      ],
      async comprueba(m) {
        if (m.texto("contrato.sig") === undefined) return;
        const { bien } = await m.openssl("dgst", "-sha256", "-verify", "ana.pub", "-signature", "contrato.sig", "contrato.txt");
        return bien || "`contrato.sig` no es la firma SHA-256 de este contrato con la clave de Ana.";
      },
    },
    {
      titulo: "Comprueba la firma como Luis",
      texto: "Luis tiene el contrato, la firma y la clave pública. No necesita nada más. El resultado debe ser `Verified OK`.",
      orden: "openssl dgst -sha256 -verify ana.pub -signature contrato.sig contrato.txt",
      partes: [
        ["-verify ana.pub", "comprueba con la clave pública"],
        ["-signature contrato.sig", "esta firma"],
        ["contrato.txt", "sobre este documento"],
      ],
      async comprueba(m) {
        return m.salida.includes("Verified OK") || (m.salida.includes("Verification failure") && m.texto("contrato.txt")?.includes("120") ? "La firma no coincide. Comprueba que utilizas `ana.pub` y el mismo algoritmo con el que firmaste." : undefined);
      },
    },
    {
      titulo: "Cambia el precio y vuelve a comprobar",
      texto: "Modifica el precio en `contrato.txt` y repite la comprobación. Puedes editarlo con `nano contrato.txt`.",
      orden: "sed -i 's/120/12/' contrato.txt\nopenssl dgst -sha256 -verify ana.pub -signature contrato.sig contrato.txt",
      partes: [
        ["sed -i 's/120/12/'", "cambia 120 por 12 dentro del archivo"],
        ["dgst … -verify", "la misma comprobación de antes"],
      ],
      async comprueba(m) {
        const cambiado = m.texto("contrato.txt") !== "Ana vende su bicicleta a Luis por 120 euros.\n";
        if (cambiado && m.salida.includes("Verification failure")) return true;
        return cambiado && !m.salida ? "Ya has cambiado el contrato. Comprueba la firma otra vez." : undefined;
      },
    },
    {
      titulo: "¿Qué puede afirmar Luis?",
      texto: "La comprobación ha fallado. ¿Qué demuestra ese resultado?",
      opciones: [
        { texto: "Que este contrato y esta firma no se corresponden", bien: true, porque: "Es lo único que indica una verificación fallida: el documento, la firma o la clave no son los que se utilizaron al firmar." },
        { texto: "Que Ana ha cambiado el precio", porque: "La firma no indica quién ha realizado el cambio. Pudo ser Ana, el propio Luis o un error al copiar el archivo." },
        { texto: "Que el cambio está en el precio", porque: "La huella cambia por completo con cualquier modificación. Se sabe que hay una diferencia, pero no cuál." },
      ],
    },
  ],
};
