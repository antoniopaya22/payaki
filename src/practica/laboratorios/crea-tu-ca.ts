import type { Laboratorio } from "../laboratorio.ts";
import { certificado, clave, duraAlMenos } from "../mira.ts";

export const creaTuCA: Laboratorio = {
  id: "crea-tu-ca",
  titulo: "Crea tu propia CA",
  remate: "tu propia CA",
  resumen: "Fabrica una CA raíz desde cero y descubre por qué nadie se fía de ella todavía.",
  minutos: 10,
  intro: "Toda PKI empieza por una raíz: una clave privada muy bien guardada y un certificado que se firma a sí mismo.",
  deja: ["raiz.key", "raiz.pem"],
  pasos: [
    {
      titulo: "Crea la clave de la raíz",
      texto: "Guárdala en `raiz.key`. Va a durar años, así que tiene que ser más fuerte que la de una web: curva P-384, o RSA de 3072 bits o más.",
      orden: "openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-384 -out raiz.key",
      partes: [
        ["genpkey -algorithm EC", "crea una clave de curva elíptica"],
        ["ec_paramgen_curve:P-384", "en una curva más fuerte que la P-256 habitual"],
      ],
      async comprueba(m) {
        const k = await clave(m, "raiz.key");
        if (k === null) return "`raiz.key` existe, pero no es una clave privada que se pueda usar sin contraseña.";
        if (!k) return;
        if (k.tipo === "RSA" && k.bits < 3072) return `Es una clave RSA de ${k.bits} bits. Para una raíz que durará años, usa 3072 o más.`;
        if (k.tipo === "EC" && k.bits < 384) return `Es una clave de ${k.bits} bits. Para la raíz, usa la curva P-384.`;
        return true;
      },
    },
    {
      titulo: "Crea su certificado",
      texto: "Una raíz no tiene a nadie por encima, así que firma su propio certificado. Guárdalo en `raiz.pem`, con el nombre que quieras y diez años de validez.",
      orden: 'openssl req -x509 -new -key raiz.key -subj "/CN=Mi CA raiz" -days 3650 -addext "keyUsage=critical,keyCertSign,cRLSign" -out raiz.pem',
      partes: [
        ["req -x509", "crea directamente un certificado autofirmado, no una solicitud"],
        ["-key raiz.key", "lo firma con la clave de la raíz"],
        ['-subj "/CN=…"', "el nombre de la CA"],
        ["-days 3650", "vale diez años"],
        ["keyCertSign, cRLSign", "la clave solo sirve para firmar certificados y listas de revocación"],
      ],
      async comprueba(m) {
        const c = await certificado(m, "raiz.pem");
        if (c === null) return "`raiz.pem` no es un certificado. Si pone `CERTIFICATE REQUEST`, te ha faltado `-x509`.";
        if (!c) return;
        if (c.publica !== (await clave(m, "raiz.key"))?.publica) return "El certificado es de otra clave. Créalo con `-key raiz.key`.";
        if (!c.esCA) return "El certificado no dice que sea una CA (`CA:TRUE`), así que nadie aceptará lo que firme.";
        if (c.usosDeClave && !c.usosDeClave.includes("Certificate Sign")) return "Los usos de la clave no incluyen firmar certificados (`keyCertSign`).";
        return (await duraAlMenos(m, "raiz.pem", 365)) || "Caduca en menos de un año. Una raíz tiene que durar más que todo lo que firma.";
      },
    },
    {
      titulo: "Míralo por dentro",
      texto: "Un certificado parece ruido, pero se puede leer. Saca su contenido y busca tres cosas: `Issuer`, `Subject` y `CA:TRUE`.",
      orden: "openssl x509 -in raiz.pem -noout -text",
      partes: [
        ["-text", "escribe el contenido para que lo lea una persona"],
        ["-noout", "y no repite el certificado codificado"],
      ],
      comprueba: async (m) => (/Issuer:/.test(m.salida) && /CA:TRUE/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Qué demuestra que se firme a sí misma?",
      texto: "`Issuer`, quien firma, y `Subject`, el dueño, son el mismo.",
      opciones: [
        { texto: "Que quien la creó tiene la clave privada, y nada más", bien: true, porque: "Cualquiera puede hacer lo que acabas de hacer, con el nombre que quiera. Una raíz es de confianza porque alguien la instala, no por su firma." },
        { texto: "Que es una CA de confianza", porque: "Si bastara con firmarse a sí misma, tu raíz ya sería de confianza en todo el mundo. La confianza se la da quien la instala en su equipo." },
        { texto: "Que el certificado está mal hecho", porque: "Todas las raíces se firman a sí mismas: no hay nadie por encima que pueda hacerlo." },
      ],
    },
    {
      titulo: "¿Dónde guardarías la clave?",
      texto: "Quien consiga `raiz.key` puede crear certificados de cualquier web para todos los que se fíen de tu raíz.",
      opciones: [
        { texto: "En un equipo apagado y sin red, que solo se usa para firmar CA intermedias", bien: true, porque: "La clave de la raíz se usa unas pocas veces en toda su vida. Cuanto menos expuesta esté, mejor. Del día a día se encarga una CA intermedia." },
        { texto: "En el servidor web, para que emita certificados solo", porque: "Es el sitio más expuesto. Un fallo en la web acabaría con toda la PKI." },
        { texto: "Dentro del certificado, para no perderla", porque: "El certificado es público. Si llevara la clave privada, la tendría todo el mundo." },
      ],
    },
  ],
};
