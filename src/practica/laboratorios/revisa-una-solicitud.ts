import type { Laboratorio } from "../laboratorio.ts";
import { certificado, clave, loFirma } from "../mira.ts";
import { raiz } from "./piezas.ts";

const verifica = "openssl verify -CAfile raiz.pem -verify_hostname pagos.mercado.example";

export const revisaUnaSolicitud: Laboratorio = {
  id: "revisa-una-solicitud",
  titulo: "Revisa una solicitud fraudulenta",
  remate: "fraudulenta",
  resumen: "Un solicitante pide más permisos de los que le corresponden. Comprueba qué ocurre si la CA firma sin revisar.",
  minutos: 12,
  plano: true,
  intro: "El mercado de abastos tiene su propia CA. El puesto de quesos ha enviado `quesos.csr` para que su web, `quesos.mercado.example`, tenga certificado. Como responsable de la CA, decides qué se firma.",
  antes: `${raiz("raiz", "CA del mercado")}
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout quesos.key -subj "/CN=quesos.mercado.example" -addext "subjectAltName=DNS:quesos.mercado.example,DNS:pagos.mercado.example" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,digitalSignature,keyCertSign" -out quesos.csr`,
  pasos: [
    {
      titulo: "Lee la solicitud",
      texto: "Comprueba la firma de `quesos.csr` y consulta todo lo que solicita.",
      orden: "openssl req -in quesos.csr -noout -verify -text",
      partes: [
        ["-verify", "comprueba que quien la envía tiene la clave privada"],
        ["-text", "muestra lo que se solicita, en «Requested Extensions»"],
      ],
      comprueba: async (m) => (/CA:TRUE/.test(m.salida) && /pagos\.mercado\.example/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Qué irregularidades contiene?",
      texto: "La firma de la solicitud es correcta.",
      opciones: [
        { texto: "Pide un nombre que no es suyo y, además, ser una CA", bien: true, porque: "Pide también `pagos.mercado.example`, y con `CA:TRUE` podría firmar otros certificados. La firma solo demuestra que tiene la clave, no que le corresponda lo que solicita." },
        { texto: "Nada: si la firma es correcta, se puede emitir", porque: "Esa firma la realiza el propio solicitante, que puede pedir cualquier cosa." },
        { texto: "Lleva dentro la clave privada", porque: "Una solicitud lleva la clave pública. Compruébalo: en `-text` solo aparece «Public Key»." },
      ],
    },
    {
      titulo: "Firma sin revisar",
      texto: "Actúa como una CA que no revisa las solicitudes: firma copiando todo lo que se pide y guarda el resultado en `descuido.pem`.",
      orden: "openssl x509 -req -in quesos.csr -CA raiz.pem -CAkey raiz.key -days 90 -copy_extensions copyall -out descuido.pem",
      partes: [["-copy_extensions copyall", "copia al certificado lo que pida la solicitud, sin mirarlo"]],
      async comprueba(m) {
        const c = await certificado(m, "descuido.pem");
        return c ? c.esCA || "`descuido.pem` no es una CA: has firmado sin copiar lo solicitado. Para observar las consecuencias, añade `-copy_extensions copyall`." : undefined;
      },
    },
    {
      titulo: "Aprovecha el error",
      texto: "Actúa ahora como el puesto de quesos: `quesos.key` es la clave de una CA. Emite un certificado para `pagos.mercado.example` en `falso.pem` y compruébalo como un cliente, que solo confía en `raiz.pem`.",
      orden: `openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout falso.key -subj "/CN=pagos.mercado.example" -out falso.csr
echo "subjectAltName = DNS:pagos.mercado.example" > falso.ext
openssl x509 -req -in falso.csr -CA descuido.pem -CAkey quesos.key -days 30 -extfile falso.ext -out falso.pem
${verifica} -untrusted descuido.pem falso.pem`,
      partes: [
        ["-CA descuido.pem -CAkey quesos.key", "quien firma es el puesto, no la CA del mercado"],
        ["-untrusted descuido.pem", "la web falsa envía también el certificado intermedio"],
      ],
      async comprueba(m) {
        if (!(await certificado(m, "falso.pem"))) return;
        if (!(await loFirma(m, "falso.pem", "descuido.pem"))) return "`falso.pem` no está firmado con `quesos.key`.";
        return /falso\.pem: OK/.test(m.salida) || "El certificado está emitido. Falta comprobarlo con `openssl verify`, dándole `descuido.pem` con `-untrusted`.";
      },
    },
    {
      titulo: "¿Quién ha cometido el error?",
      texto: "Todos los clientes del mercado aceptarían ahora la web de pagos del puesto de quesos.",
      opciones: [
        { texto: "La CA, que ha certificado algo sin comprobarlo", bien: true, porque: "Quien revisa la solicitud es la autoridad de registro (RA), y quien firma, la CA. Ninguna de las dos ha comprobado qué se solicitaba." },
        { texto: "Los clientes, por confiar", porque: "Su comprobación es correcta: la cadena llega a su raíz. Confían en que la CA revise lo que firma." },
        { texto: "El algoritmo de firma", porque: "Todas las firmas son auténticas. El problema es su contenido." },
      ],
    },
    {
      titulo: "Emite el certificado correcto",
      texto: "Define las extensiones en `quesos.ext`: no es una CA, sirve para webs y es válido solo para `quesos.mercado.example`. Guarda el certificado en `quesos.pem`.",
      orden: `printf 'basicConstraints = critical, CA:FALSE\\nkeyUsage = critical, digitalSignature\\nextendedKeyUsage = serverAuth\\nsubjectAltName = DNS:quesos.mercado.example\\n' > quesos.ext
openssl x509 -req -in quesos.csr -CA raiz.pem -CAkey raiz.key -days 90 -extfile quesos.ext -out quesos.pem`,
      partes: [["-extfile quesos.ext", "las extensiones las decide la CA. Las de la solicitud no se copian"]],
      async comprueba(m) {
        const c = await certificado(m, "quesos.pem");
        if (c === null) return "`quesos.pem` no es un certificado.";
        if (!c) return;
        if (c.publica !== (await clave(m, "quesos.key"))?.publica) return "No certifica la clave de `quesos.csr`.";
        if (c.esCA) return "Sigue siendo una CA. Escribe `CA:FALSE`.";
        if (c.nombres.includes("pagos.mercado.example")) return "Sigue valiendo para `pagos.mercado.example`, que no es del puesto.";
        if (!c.nombres.includes("quesos.mercado.example")) return "No lleva el nombre `quesos.mercado.example` en `subjectAltName`.";
        return (await loFirma(m, "quesos.pem", "raiz.pem")) || "No lo firma la CA del mercado.";
      },
    },
    {
      titulo: "Repite el ataque",
      texto: "Firma otra vez `falso.csr` con `quesos.key`, pero ahora con el certificado correcto, `quesos.pem`, y compruébalo.",
      orden: `openssl x509 -req -in falso.csr -CA quesos.pem -CAkey quesos.key -days 30 -extfile falso.ext -out falso2.pem\n${verifica} -untrusted quesos.pem falso2.pem`,
      comprueba: async (m) => /error (79|32|24) at/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Por qué se rechaza ahora?",
      texto: "OpenSSL ha permitido firmar `falso2.pem`, y la firma es correcta.",
      opciones: [
        { texto: "Quien comprueba exige que todos los emisores sean CA", bien: true, porque: "Cualquiera que tenga una clave puede firmar. Lo que impide el ataque es el `CA:FALSE` que la CA incluyó en el certificado del puesto." },
        { texto: "OpenSSL no deja firmar con una clave que no es de una CA", porque: "Sí lo permite, como acabas de ver. El control corresponde a quien comprueba." },
        { texto: "El certificado falso ha caducado", porque: "Dura 30 días. El error se refiere a la CA, no a las fechas." },
      ],
    },
  ],
};
