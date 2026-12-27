import type { Laboratorio } from "../laboratorio.ts";
import { certificado, clave, loFirma } from "../mira.ts";

export const caIntermedia: Laboratorio = {
  id: "ca-intermedia",
  titulo: "Añade una CA intermedia",
  remate: "una CA intermedia",
  resumen: "Haz que tu raíz delegue en otra CA y limita lo que esa CA puede hacer.",
  minutos: 12,
  intro: "La raíz tiene que quedarse guardada. Para el trabajo diario firmará una CA intermedia, y será esa la que emita los certificados.",
  viene: "crea-tu-ca",
  deja: ["raiz.key", "raiz.pem", "intermedia.key", "intermedia.pem"],
  pasos: [
    {
      titulo: "Pide el certificado de la intermedia",
      texto: "La intermedia crea su propia clave, `intermedia.key`, y una solicitud (CSR), `intermedia.csr`. La clave privada no sale nunca de la intermedia: a la raíz solo se le envía la solicitud.",
      orden: 'openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-384 -noenc -keyout intermedia.key -subj "/CN=Mi CA intermedia" -out intermedia.csr',
      partes: [
        ["req -new", "crea una solicitud de certificado"],
        ["-newkey ec … -keyout", "y, de paso, la clave privada"],
        ["-noenc", "sin contraseña, para no complicar el laboratorio"],
        ["-out intermedia.csr", "esto es lo que recibe la raíz"],
      ],
      async comprueba(m) {
        const s = await certificado(m, "intermedia.csr", true);
        if (s === null) return "`intermedia.csr` no es una solicitud de certificado. Si has usado `-x509`, quítalo: aquí no se firma a sí misma.";
        if (!s) return;
        if (s.publica !== (await clave(m, "intermedia.key"))?.publica) return "La solicitud no es de la clave `intermedia.key`.";
        return s.publica !== (await clave(m, "raiz.key"))?.publica || "La intermedia está usando la clave de la raíz. Necesita la suya.";
      },
    },
    {
      titulo: "Decide qué podrá hacer",
      texto: "Los permisos los pone quien firma, no quien pide. Escribe en `intermedia.ext` que será una CA, pero que no podrá crear otras CA por debajo (`pathlen:0`).",
      orden: "cat > intermedia.ext <<FIN\nbasicConstraints = critical, CA:TRUE, pathlen:0\nkeyUsage = critical, keyCertSign, cRLSign\nFIN",
      partes: [
        ["cat > … <<FIN", "guarda en el archivo todo lo que escribas hasta la línea FIN"],
        ["CA:TRUE", "puede firmar certificados"],
        ["pathlen:0", "pero ninguno de ellos puede ser otra CA"],
        ["critical", "quien no entienda este campo tiene que rechazar el certificado"],
      ],
      async comprueba(m) {
        const e = m.texto("intermedia.ext");
        if (e === undefined) return;
        if (!/^\s*basicConstraints\s*=.*CA:TRUE/im.test(e)) return "En `intermedia.ext` falta `basicConstraints` con `CA:TRUE`.";
        return /pathlen:0/i.test(e) || "Falta `pathlen:0`. Sin él, la intermedia podría crear todas las CA que quisiera.";
      },
    },
    {
      titulo: "Fírmalo con la raíz",
      texto: "La raíz convierte la solicitud en un certificado, con los permisos de `intermedia.ext` y cinco años de validez. Guárdalo en `intermedia.pem`.",
      orden: "openssl x509 -req -in intermedia.csr -CA raiz.pem -CAkey raiz.key -days 1825 -extfile intermedia.ext -out intermedia.pem",
      partes: [
        ["x509 -req -in", "convierte una solicitud en certificado"],
        ["-CA raiz.pem -CAkey raiz.key", "lo firma la raíz"],
        ["-extfile intermedia.ext", "con estos permisos"],
      ],
      async comprueba(m) {
        const c = await certificado(m, "intermedia.pem");
        if (c === null) return "`intermedia.pem` no es un certificado.";
        if (!c) return;
        if (c.publica !== (await clave(m, "intermedia.key"))?.publica) return "Este certificado no es el de la clave de la intermedia.";
        if (!c.esCA) return "Lo ha firmado la raíz, pero no dice que sea una CA. Te ha faltado `-extfile intermedia.ext`.";
        if (!(await loFirma(m, "intermedia.pem", "raiz.pem"))) return "No lo firma tu raíz. Usa `-CA raiz.pem -CAkey raiz.key`.";
        return c.longitud === "0" || "El certificado no lleva `pathlen:0`.";
      },
    },
    {
      titulo: "Comprueba la cadena",
      texto: "Pregunta a OpenSSL si acepta la intermedia cuando solo se fía de tu raíz. Tiene que responder `intermedia.pem: OK`.",
      orden: "openssl verify -CAfile raiz.pem intermedia.pem",
      partes: [["-CAfile raiz.pem", "las raíces de las que te fías"]],
      comprueba: async (m) => /intermedia\.pem: OK/.test(m.salida) || undefined,
    },
    {
      titulo: "¿De qué protege pathlen:0?",
      texto: "Imagina que alguien roba `intermedia.key`.",
      opciones: [
        { texto: "De que cree otra CA por debajo de la intermedia", bien: true, porque: "Podrá emitir certificados de webs hasta que revoques la intermedia, pero no montar una CA propia debajo: nadie aceptaría esa cadena." },
        { texto: "De que emita certificados falsos", porque: "Eso sí puede hacerlo: para eso está una CA. `pathlen` solo limita cuántas CA caben por debajo." },
        { texto: "De que cambie el certificado de la raíz", porque: "Eso no podría hacerlo en ningún caso: no tiene la clave de la raíz." },
      ],
    },
    {
      titulo: "¿Y si no hubiera intermedia?",
      texto: "Si la raíz firmara directamente los certificados de las webs y le robaran la clave, ¿qué habría que hacer?",
      opciones: [
        { texto: "Quitar la raíz de todos los equipos y empezar otra vez", bien: true, porque: "Nadie puede revocar una raíz: hay que borrarla de cada equipo. Una intermedia, en cambio, se revoca y se sustituye sin que los usuarios toquen nada." },
        { texto: "Revocar la raíz con una lista de revocación", porque: "¿Quién firmaría esa lista? La propia raíz, cuya clave ya tiene el ladrón. No serviría de nada." },
        { texto: "Cambiarle la clave al certificado de la raíz", porque: "Un certificado con otra clave es otro certificado, y nadie lo tiene instalado." },
      ],
    },
  ],
};
