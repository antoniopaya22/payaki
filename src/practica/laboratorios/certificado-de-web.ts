import type { Laboratorio } from "../laboratorio.ts";
import { certificado, clave, duraAlMenos, loFirma } from "../mira.ts";

const verifica = "openssl verify -CAfile raiz.pem -verify_hostname tienda.example";

export const certificadoDeWeb: Laboratorio = {
  id: "certificado-de-web",
  titulo: "Emite el certificado de una web",
  remate: "de una web",
  resumen: "Desde la solicitud hasta la cadena que envía el servidor, con el fallo de configuración más habitual.",
  minutos: 15,
  plano: true,
  intro: "`tienda.example` necesita un certificado. Asumirás los dos papeles: primero el de la web, que lo solicita, y después el de la CA, que lo firma.",
  viene: "ca-intermedia",
  deja: ["raiz.pem", "intermedia.key", "intermedia.pem", "web.key", "web.pem"],
  pasos: [
    {
      titulo: "Como web: crea la clave y la solicitud",
      texto: "Guarda la clave en `web.key` y la solicitud en `web.csr`.",
      orden: 'openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout web.key -subj "/CN=tienda.example" -out web.csr',
      partes: [
        ["-newkey ec … P-256", "para una web que renueva cada poco, P-256 es suficiente"],
        ["-keyout web.key", "la clave privada se queda en el servidor"],
        ["-out web.csr", "la solicitud es lo que se envía a la CA"],
      ],
      async comprueba(m) {
        const s = await certificado(m, "web.csr", true);
        if (s === null) return "`web.csr` no es una solicitud. Si has usado `-x509`, quítalo.";
        return s && (s.publica === (await clave(m, "web.key"))?.publica || "La solicitud no es de la clave `web.key`.");
      },
    },
    {
      titulo: "¿Por qué va firmada la solicitud?",
      texto: "La web firma su solicitud con su propia clave privada antes de enviarla.",
      opciones: [
        { texto: "Para demostrar que tiene la clave privada de esa clave pública", bien: true, porque: "De lo contrario, cualquiera podría solicitar un certificado con la clave pública de otro. Se denomina prueba de posesión." },
        { texto: "Para demostrar que es la dueña de tienda.example", porque: "Eso debe comprobarlo la CA por otra vía, por ejemplo pidiendo que publique algo en esa web." },
        { texto: "Para que la solicitud viaje cifrada", porque: "Firmar no oculta nada. Una solicitud no lleva ningún secreto." },
      ],
    },
    {
      titulo: "Como CA: decide qué certificas",
      texto: "Escribe en `web.ext` que no es una CA, que sirve para identificar webs y para qué nombres vale: `tienda.example` y `www.tienda.example`.",
      orden: "cat > web.ext <<FIN\nbasicConstraints = critical, CA:FALSE\nkeyUsage = critical, digitalSignature\nextendedKeyUsage = serverAuth\nsubjectAltName = DNS:tienda.example, DNS:www.tienda.example\nFIN",
      partes: [
        ["CA:FALSE", "esta clave no puede firmar certificados"],
        ["extendedKeyUsage = serverAuth", "sirve para identificar webs"],
        ["subjectAltName", "los nombres para los que vale. Es donde mira el navegador"],
      ],
      async comprueba(m) {
        const e = m.texto("web.ext");
        if (e === undefined) return;
        if (!/subjectAltName/i.test(e)) return "En `web.ext` falta `subjectAltName`. Sin él, ningún navegador aceptará el certificado, aunque el CN esté bien.";
        if (!/DNS:tienda\.example\b/.test(e)) return "Falta el nombre `DNS:tienda.example`.";
        if (!/serverAuth/.test(e)) return "Falta `extendedKeyUsage = serverAuth`.";
        return !/CA:TRUE/i.test(e) || "Con `CA:TRUE`, esta web podría emitir certificados de cualquier otra.";
      },
    },
    {
      titulo: "Firma con la intermedia",
      texto: "Emite el certificado con una validez de 90 días y guárdalo en `web.pem`.",
      orden: "openssl x509 -req -in web.csr -CA intermedia.pem -CAkey intermedia.key -days 90 -extfile web.ext -out web.pem",
      partes: [
        ["-CA intermedia.pem -CAkey intermedia.key", "firma la intermedia, no la raíz"],
        ["-days 90", "una duración corta limita el tiempo que se puede utilizar una clave robada"],
      ],
      async comprueba(m) {
        const c = await certificado(m, "web.pem");
        if (c === null) return "`web.pem` no es un certificado.";
        if (!c) return;
        if (c.publica !== (await clave(m, "web.key"))?.publica) return "Este certificado no es el de `web.key`.";
        if (await loFirma(m, "web.pem", "raiz.pem")) return "Lo ha firmado la raíz. Esa clave debe permanecer custodiada: firma con la intermedia.";
        if (!(await loFirma(m, "web.pem", "intermedia.pem"))) return "No lo firma tu CA intermedia.";
        if (!c.nombres.includes("tienda.example")) return "No lleva los nombres alternativos. Te ha faltado `-extfile web.ext`.";
        if (!c.usos.includes("Web Server")) return "No sirve para identificar webs. Revisa `extendedKeyUsage`.";
        return !(await duraAlMenos(m, "web.pem", 200)) || "Dura demasiado: los navegadores rechazan certificados de web tan largos. Usa 90 días.";
      },
    },
    {
      titulo: "Compruébalo como un navegador",
      texto: "El navegador solo tiene tu raíz. Comprueba `web.pem` para el nombre `tienda.example`, sin indicar la intermedia. La comprobación fallará: lee el error.",
      orden: `${verifica} web.pem`,
      partes: [
        ["-CAfile raiz.pem", "lo que el navegador ya tenía"],
        ["-verify_hostname", "el nombre que has escrito en la barra"],
      ],
      comprueba: async (m) => /error 20 at/.test(m.salida) || undefined,
    },
    {
      titulo: "Corrige el error",
      texto: "El error 20 indica que no se encuentra al emisor. Falta la intermedia, que debe enviar la web. Repite la comprobación dándosela con `-untrusted`.",
      orden: `${verifica} -untrusted intermedia.pem web.pem`,
      partes: [["-untrusted intermedia.pem", "un certificado que envía la web. Ayuda a llegar a la raíz, pero no se confía en él por sí mismo"]],
      async comprueba(m) {
        if (/web\.pem: OK/.test(m.salida)) return (/-untrusted/.test(m.orden) && /verify_hostname/.test(m.orden)) || "El resultado es correcto, pero no equivale a la comprobación de un navegador: usa `-untrusted` para la intermedia y `-verify_hostname` para el nombre.";
        return;
      },
    },
    {
      titulo: "Prepara lo que enviará el servidor",
      texto: "Un servidor envía su certificado y, detrás, la intermedia. Junta los dos en `cadena.pem`, en ese orden.",
      orden: "cat web.pem intermedia.pem > cadena.pem",
      partes: [["cat a b > c", "escribe un archivo detrás de otro"]],
      async comprueba(m) {
        const cadena = m.texto("cadena.pem");
        if (cadena === undefined) return;
        const partes: string[] = cadena.match(/-----BEGIN [^-]+-----[^-]+-----END [^-]+-----/g) ?? [];
        const limpio = (n: string) => m.texto(n)?.trim();
        if (partes.some((p) => p.includes("PRIVATE KEY"))) return "La cadena lleva una clave privada. El servidor la enviaría a todos los clientes.";
        if (partes.includes(limpio("raiz.pem")!)) return "La raíz sobra: el navegador ya la tiene, y si no la tuviera no confiaría en la que envías.";
        if (partes[0] === limpio("intermedia.pem")) return "Están al revés: primero va el certificado de la web.";
        return (partes.length === 2 && partes[0] === limpio("web.pem") && partes[1] === limpio("intermedia.pem")) || "Tiene que llevar dos certificados: el de la web y el de la intermedia.";
      },
    },
  ],
};
