import type { Laboratorio, Mesa } from "../laboratorio.ts";
import { certificado, clave, loFirma } from "../mira.ts";
import { EXTENSIONES_WEB, raiz, seccion } from "./piezas.ts";

const serie = async (m: Mesa, nombre: string) => /serial=(\w+)/.exec((await m.openssl("x509", "-in", nombre, "-noout", "-serial")).texto)?.[1] ?? "?";
const pide = (nombre: string) => `openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout ${nombre}.key -subj "/CN=reservas.hostal.example" -out ${nombre}.csr`;
const firma = (de: string, a: string) => `openssl x509 -req -in ${de}.csr -CA ca.pem -CAkey ca.key -days 60 -extfile web.ext -out ${a}.pem`;
const contesta = (salida: string) => `openssl ocsp -index registro.txt -CA ca.pem -rsigner estado.pem -rkey estado.key -ndays 4 -reqin pregunta.der -respout ${salida}`;
const lee = (respuesta: string) => `openssl ocsp -issuer ca.pem -cert reservas.pem -no_nonce -respin ${respuesta} -CAfile ca.pem`;

export const respondeAUnaClaveFiltrada: Laboratorio = {
  id: "responde-a-una-clave-filtrada",
  titulo: "Responde a una clave filtrada",
  remate: "filtrada",
  resumen: "Una clave se ha publicado en un repositorio. Renueva, revoca y analiza qué ocurre con los clientes desactualizados.",
  minutos: 18,
  intro: "Alguien ha subido una clave privada a un repositorio público. El cambio está en `cambio.txt`. Tu empresa, un hostal, utiliza el certificado `reservas.pem`, emitido por su propia CA. Hay que averiguar si la clave es la suya.",
  archivos: {
    "ca.cnf": `[ca]\ndefault_ca = hostal\n\n${seccion("hostal")}`,
    "registro.txt": "",
    "numero-de-lista": "01\n",
    "web.ext": `${EXTENSIONES_WEB}subjectAltName = DNS:reservas.hostal.example\n`,
  },
  antes: `${raiz("ca", "CA del hostal")}
${pide("reservas")}
${firma("reservas", "reservas")}
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout estado.key -subj "/CN=Estado de certificados" -out estado.csr
echo "extendedKeyUsage = critical, OCSPSigning" > estado.ext
openssl x509 -req -in estado.csr -CA ca.pem -CAkey ca.key -days 60 -extfile estado.ext -out estado.pem
openssl ca -config ca.cnf -valid reservas.pem
openssl ca -config ca.cnf -gencrl -out ayer.crl
openssl ocsp -issuer ca.pem -cert reservas.pem -no_nonce -reqout pregunta.der
${contesta("ayer.der")}
sed 's/^/+/' reservas.key > cambio.txt
rm estado.csr estado.ext`,
  pasos: [
    {
      titulo: "Identifica la clave",
      texto: "Obtén la clave pública de `cambio.txt` y la de `reservas.pem`, y compara sus huellas.",
      orden: "sed 's/^+//' cambio.txt | openssl pkey -pubout | openssl dgst -sha256\nopenssl x509 -in reservas.pem -noout -pubkey | openssl dgst -sha256",
      partes: [
        ["sed 's/^+//'", "quita el signo + con el que un repositorio marca las líneas nuevas"],
        ["pkey -pubout", "la clave pública siempre se puede obtener a partir de la privada"],
      ],
      comprueba: async (m) => /([0-9a-f]{64}|[A-Za-z0-9+/]{40,})[\s\S]*\1/.test(m.salida) || undefined,
    },
    {
      titulo: "Renueva con la misma solicitud",
      texto: "Es la misma. Una respuesta habitual, aunque incorrecta, es volver a firmar la solicitud anterior, `reservas.csr`. Hazlo y guarda el resultado en `renovado.pem`.",
      orden: firma("reservas", "renovado"),
      async comprueba(m) {
        const c = await certificado(m, "renovado.pem");
        return c ? c.publica === (await clave(m, "reservas.key"))?.publica || "Ese ya lleva otra clave. Antes, comprueba qué pasa si se firma otra vez `reservas.csr`." : undefined;
      },
    },
    {
      titulo: "¿Está resuelto el incidente?",
      texto: "`renovado.pem` es un certificado nuevo, con otras fechas y otro número de serie.",
      opciones: [
        { texto: "No: certifica la misma clave, y el atacante la tiene", bien: true, porque: "La solicitud contiene la misma clave pública. Con la clave privada, el atacante puede utilizar los dos certificados." },
        { texto: "Sí: el certificado antiguo deja de valer al emitir otro", porque: "Emitir uno nuevo no revoca el anterior. Los dos son válidos hasta que caduquen o se revoquen." },
        { texto: "Sí: al renovar se crea una clave nueva", porque: "Solo si la creas tú. Aquí se ha reutilizado la solicitud, y con ella la clave." },
      ],
    },
    {
      titulo: "Cambia de clave",
      texto: "Crea una clave nueva con su solicitud, `nueva.key` y `nueva.csr`, y emite `nueva.pem`.",
      orden: `${pide("nueva")}\n${firma("nueva", "nueva")}`,
      async comprueba(m) {
        const c = await certificado(m, "nueva.pem");
        if (!c) return;
        if (c.publica === (await clave(m, "reservas.key"))?.publica) return "Vuelve a ser la clave filtrada. Crea otra con `-newkey`.";
        if (!c.nombres.length) return "Le faltan los nombres: usa `-extfile web.ext`.";
        return (await loFirma(m, "nueva.pem", "ca.pem")) || "No lo firma la CA del hostal.";
      },
    },
    {
      titulo: "Revoca los dos antiguos",
      texto: "Revoca `reservas.pem` y `renovado.pem` por clave comprometida y publica la lista en `hoy.crl`.",
      orden: "openssl ca -config ca.cnf -revoke reservas.pem -crl_reason keyCompromise\nopenssl ca -config ca.cnf -revoke renovado.pem -crl_reason keyCompromise\nopenssl ca -config ca.cnf -gencrl -out hoy.crl",
      async comprueba(m) {
        const lista = await m.openssl("crl", "-in", "hoy.crl", "-noout", "-text");
        const registro = m.texto("registro.txt") ?? "";
        const [una, otra] = [await serie(m, "reservas.pem"), await serie(m, "renovado.pem")];
        if (![una, otra].some((s) => new RegExp(`^R\\t.*${s}`, "m").test(registro))) return;
        if (!lista.bien) return "Ya hay alguno revocado en el registro. Cuando estén los dos, publica la lista con `-gencrl -out hoy.crl`.";
        if (!lista.texto.includes(una) || !lista.texto.includes(otra)) return "En `hoy.crl` falta uno de los dos. Revócalo y vuelve a crear la lista.";
        return /Key Compromise/.test(lista.texto) || "La lista no dice el motivo. Es `keyCompromise`.";
      },
    },
    {
      titulo: "Compara dos clientes",
      texto: "Uno tiene la lista de ayer, `ayer.crl`, que sigue en vigor, y otro, la de hoy. Comprueba `reservas.pem` con las dos.",
      orden: "openssl verify -CAfile ca.pem -crl_check -CRLfile ayer.crl reservas.pem\nopenssl verify -CAfile ca.pem -crl_check -CRLfile hoy.crl reservas.pem",
      async comprueba(m) {
        const [bien, mal] = [/reservas\.pem: OK/.test(m.salida), /error 23 at/.test(m.salida)];
        return (bien && mal) || (bien || mal ? "Ese es uno de los dos. Haz las dos comprobaciones en la misma orden, separadas por `;`." : undefined);
      },
    },
    {
      titulo: "Responde con OCSP",
      texto: "OCSP informa sobre un único certificado. La consulta está en `pregunta.der`. Firma la respuesta en `hoy.der` y léela.",
      orden: `${contesta("hoy.der")}\n${lee("hoy.der")}`,
      partes: [
        ["-index registro.txt", "el estado sale del registro de la CA"],
        ["-rsigner estado.pem", "firma un certificado reservado para esta función"],
        ["-ndays 4", "la respuesta vale cuatro días"],
        ["-no_nonce", "no exige una respuesta generada en el momento. Muchos servidores no la ofrecen"],
      ],
      comprueba: async (m) => /reservas\.pem: revoked/.test(m.salida) || undefined,
    },
    {
      titulo: "Actúa como el atacante",
      texto: "Controlas la conexión de la víctima y has guardado la respuesta de ayer, `ayer.der`. Comprueba qué obtiene si recibe esa.",
      orden: lee("ayer.der"),
      comprueba: async (m) => /reservas\.pem: good/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Hasta cuándo funciona el ataque?",
      texto: "La respuesta de ayer dice `good` y la firma es auténtica.",
      opciones: [
        { texto: "Hasta la fecha «Next Update» de la respuesta", bien: true, porque: "Mientras esté en vigor, no se detecta que existe otra más reciente. Por eso las respuestas duran pocos días y se reduce la duración de los certificados." },
        { texto: "No funciona: OCSP siempre dice el estado en ese instante", porque: "No es así: las respuestas se firman por adelantado y se reutilizan." },
        { texto: "Hasta que caduque el certificado", porque: "Sería así si el atacante consiguiera respuestas nuevas, pero esas ya dirían `revoked`." },
      ],
    },
  ],
};
