import type { Laboratorio, Mesa } from "../laboratorio.ts";

const serie = async (m: Mesa) => /serial=(\w+)/.exec((await m.openssl("x509", "-in", "web.pem", "-noout", "-serial")).texto)?.[1] ?? "?";
const estaAnulado = async (m: Mesa) => new RegExp(`^R\\t.*\\t${await serie(m)}\\t`, "m").test(m.texto("registro.txt") ?? "");
const verifica = "openssl verify -CAfile raiz.pem -untrusted intermedia.pem";

export const revocaUnCertificado: Laboratorio = {
  id: "revoca-un-certificado",
  titulo: "Revoca un certificado",
  remate: "un certificado",
  resumen: "Han robado la clave de una web. Anula su certificado y comprueba quién se entera.",
  minutos: 12,
  intro: "Alguien ha copiado `web.key`. El certificado sigue en plazo y bien firmado, así que hay que avisar de que ya no vale. En `ca.cnf` tienes la configuración de tu CA.",
  viene: "certificado-de-web",
  archivos: {
    "ca.cnf": `[ca]
default_ca = intermedia

[intermedia]
certificate = intermedia.pem
private_key = intermedia.key
database = registro.txt
crlnumber = numero-de-lista
default_md = sha256
default_crl_days = 7
`,
  },
  pasos: [
    {
      titulo: "Prepara el registro de la CA",
      texto: "Una CA apunta qué ha anulado. Crea `registro.txt`, vacío, y `numero-de-lista`, que empieza en 01. Los dos nombres salen de `ca.cnf`: míralo con `cat ca.cnf`.",
      orden: "touch registro.txt; echo 01 > numero-de-lista",
      partes: [
        ["touch", "crea un archivo vacío"],
        ["echo 01 > …", "cada lista publicada lleva un número que va subiendo"],
      ],
      async comprueba(m) {
        if (m.texto("registro.txt") === undefined || m.texto("numero-de-lista") === undefined) return;
        return /^[0-9A-F]{2,}\s*$/i.test(m.texto("numero-de-lista")!) || "`numero-de-lista` tiene que llevar un número de dos cifras, como 01.";
      },
    },
    {
      titulo: "Anula el certificado",
      texto: "Apunta en el registro que `web.pem` queda anulado porque se ha filtrado su clave.",
      orden: "openssl ca -config ca.cnf -revoke web.pem -crl_reason keyCompromise",
      partes: [
        ["ca -revoke web.pem", "marca el certificado como revocado"],
        ["-crl_reason keyCompromise", "el motivo: la clave ya no es secreta"],
      ],
      async comprueba(m) {
        if (!(await estaAnulado(m))) return;
        return m.texto("registro.txt")!.includes("keyCompromise") || "Está anulado, pero sin decir por qué. Empieza el registro de nuevo y añade `-crl_reason keyCompromise`.";
      },
    },
    {
      titulo: "Compruébalo como un navegador",
      texto: "Verifica `web.pem` como en el laboratorio anterior, con `-untrusted intermedia.pem`. ¿Qué dice?",
      orden: `${verifica} web.pem`,
      comprueba: async (m) => ((await estaAnulado(m)) && /web\.pem: OK/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Por qué sigue valiendo?",
      texto: "Acabas de anularlo y OpenSSL responde `OK`.",
      opciones: [
        { texto: "Porque nadie ha avisado a quien comprueba", bien: true, porque: "El registro está en la CA y el certificado no cambia al anularlo. Quien comprueba tiene que recibir esa noticia por otro lado." },
        { texto: "Porque la revocación tarda unas horas", porque: "No es cuestión de tiempo. Sin una lista o una consulta, seguirá diciendo `OK` hasta que caduque." },
        { texto: "Porque solo se puede revocar una CA", porque: "Se puede anular cualquier certificado, y los de las webs son los que más se anulan." },
      ],
    },
    {
      titulo: "Publica la lista",
      texto: "Crea la lista de revocación (CRL) en `lista.crl`. La firma la CA, para que nadie pueda inventarse una.",
      orden: "openssl ca -config ca.cnf -gencrl -out lista.crl",
      partes: [["-gencrl", "escribe y firma una lista con todo lo anulado en el registro"]],
      async comprueba(m) {
        if (m.texto("lista.crl") === undefined) return;
        const { bien, texto } = await m.openssl("crl", "-in", "lista.crl", "-noout", "-text", "-CAfile", "intermedia.pem");
        if (!bien || !/verify OK/.test(texto)) return "`lista.crl` no es una lista firmada por tu CA intermedia.";
        return texto.includes(`Serial Number: ${await serie(m)}`) || "La lista está vacía o no incluye `web.pem`. Anúlalo antes de crearla.";
      },
    },
    {
      titulo: "Comprueba con la lista",
      texto: "Repite la verificación, ahora exigiendo la lista. Tiene que fallar con el error 23.",
      orden: `${verifica} -crl_check -CRLfile lista.crl web.pem`,
      partes: [
        ["-crl_check", "exige mirar si está anulado"],
        ["-CRLfile lista.crl", "en esta lista"],
      ],
      comprueba: async (m) => /error 23 at/.test(m.salida) || (/error 3 at/.test(m.salida) ? "Has pedido mirar la lista, pero no le has dicho cuál es: añade `-CRLfile lista.crl`." : undefined),
    },
    {
      titulo: "¿Y si la CA deja de publicar listas?",
      texto: "La tuya vale siete días. Pasa ese plazo y no hay ninguna nueva.",
      opciones: [
        { texto: "Quien exija una lista al día rechazará todos los certificados de esa CA", bien: true, porque: "No solo el anulado: sin una lista en vigor no puede saber cuáles siguen valiendo. Por eso una CA tiene que publicarla siempre a tiempo." },
        { texto: "El certificado anulado vuelve a valer", porque: "La anulación sigue en el registro. Lo que falta es una forma fiable de contarla." },
        { texto: "Nada, porque la lista vieja sigue bien firmada", porque: "Una lista vieja puede no incluir lo anulado después. Por eso lleva fecha de caducidad." },
      ],
    },
  ],
};
