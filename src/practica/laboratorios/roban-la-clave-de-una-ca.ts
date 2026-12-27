import type { Laboratorio } from "../laboratorio.ts";
import { claveEC, EXTENSIONES_WEB, raiz, seccion } from "./piezas.ts";

const CA = ["raiz-a", "raiz-b", "emisora-1", "emisora-2"];
const verifica = (raizDe: string, emisora: string, web: string, listas = "") => `openssl verify ${listas && `-crl_check_all -CRLfile ${listas} `}-CAfile ${raizDe}/ca.pem -untrusted ${emisora} ${web}`;
const emite = (web: string, dns: string, emisora: string) => `openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout w.key -subj "/CN=${dns}" -out w.csr
{ cat web.ext; echo "subjectAltName = DNS:${dns}"; } > w.ext
openssl x509 -req -in w.csr -CA ${emisora}/ca.pem -CAkey ${emisora}/ca.key -days 90 -extfile w.ext -out ${web}
rm w.key w.csr w.ext`;

export const robanLaClaveDeUnaCA: Laboratorio = {
  id: "roban-la-clave-de-una-ca",
  titulo: "Roban la clave de una CA",
  remate: "de una CA",
  resumen: "Contén el robo de una intermedia y descubre por qué el de la raíz no se arregla igual.",
  minutos: 18,
  intro: "Un ayuntamiento tiene una raíz, `raiz-a`, con dos emisoras, y otra raíz de reserva, `raiz-b`, guardada sin conexión. Han copiado la clave de `emisora-1`, y ya circula un certificado falso para la web de pagos, `falso.pem`.",
  archivos: {
    "ca.cnf": CA.map((n) => seccion(n, `${n}/`)).join("\n"),
    "emisora.ext": "basicConstraints = critical, CA:TRUE, pathlen:0\nkeyUsage = critical, keyCertSign, cRLSign\n",
    "web.ext": EXTENSIONES_WEB,
    ...Object.fromEntries(CA.flatMap((n) => [[`${n}/registro.txt`, ""], [`${n}/numero-de-lista`, "01\n"]])),
  },
  antes: `${raiz("raiz-a/ca", "Raíz A")}
${raiz("raiz-b/ca", "Raíz B")}
for i in 1 2; do
  ${claveEC("emisora-$i/ca.key", "P-384")}
  openssl req -new -key emisora-$i/ca.key -subj "/CN=Emisora $i" -out emisora-$i/ca.csr
  openssl x509 -req -in emisora-$i/ca.csr -CA raiz-a/ca.pem -CAkey raiz-a/ca.key -days 1500 -extfile emisora.ext -out emisora-$i/ca.pem
done
${emite("tramites.pem", "tramites.villa.example", "emisora-1")}
${emite("becas.pem", "becas.villa.example", "emisora-2")}
${emite("falso.pem", "pagos.villa.example", "emisora-1")}
for ca in raiz-a emisora-1 emisora-2; do openssl ca -config ca.cnf -name $ca -gencrl -out $ca/ca.crl; done
cat raiz-a/ca.crl emisora-1/ca.crl emisora-2/ca.crl > listas.crl
rm web.ext`,
  pasos: [
    {
      titulo: "Mira el daño",
      texto: "Comprueba `falso.pem` como lo haría cualquier vecino: se fía de `raiz-a` y mira las listas de revocación.",
      orden: verifica("raiz-a", "emisora-1/ca.pem", "falso.pem", "listas.crl"),
      partes: [
        ["-crl_check_all", "mira la revocación de todos los certificados de la cadena"],
        ["-CRLfile listas.crl", "las listas de la raíz y de las dos emisoras, juntas"],
      ],
      comprueba: async (m) => /falso\.pem: OK/.test(m.salida) || undefined,
    },
    {
      titulo: "Revoca la emisora robada",
      texto: "Anula `emisora-1` desde la raíz, con el motivo `CACompromise`. Publica la lista nueva de la raíz y vuelve a juntar las tres en `listas.crl`.",
      orden: `openssl ca -config ca.cnf -name raiz-a -revoke emisora-1/ca.pem -crl_reason CACompromise
openssl ca -config ca.cnf -name raiz-a -gencrl -out raiz-a/ca.crl
cat raiz-a/ca.crl emisora-1/ca.crl emisora-2/ca.crl > listas.crl`,
      partes: [
        ["-name raiz-a", "actúa como la raíz: a una emisora solo la puede anular quien la firmó"],
        ["CACompromise", "la clave robada es de una CA"],
      ],
      async comprueba(m) {
        if (!/^R\t/m.test(m.texto("raiz-a/registro.txt") ?? "")) return /^R\t/m.test(m.texto("emisora-1/registro.txt") ?? "") ? "Lo has apuntado en el registro de la emisora. El ladrón tiene esa clave: tiene que anularla la raíz, con `-name raiz-a`." : undefined;
        const { texto } = await m.openssl(...verifica("raiz-a", "emisora-1/ca.pem", "falso.pem", "listas.crl").split(" ").slice(1));
        return /error 23 at 1/.test(texto) || "La raíz ya la ha anulado en su registro. Publica su lista y júntala con las demás en `listas.crl`.";
      },
    },
    {
      titulo: "Comprueba como un cliente con prisa",
      texto: "Muchos programas solo miran la revocación del último certificado. Repite la comprobación de `falso.pem` con `-crl_check` en lugar de `-crl_check_all`.",
      orden: "openssl verify -crl_check -CRLfile listas.crl -CAfile raiz-a/ca.pem -untrusted emisora-1/ca.pem falso.pem",
      comprueba: async (m) => (/-crl_check(?!_all)/.test(m.orden) && /falso\.pem: OK/.test(m.salida)) || undefined,
    },
    {
      titulo: "Mide lo que se ha caído",
      texto: "`tramites.pem` es auténtico y lo firmó `emisora-1`. `becas.pem` lo firmó `emisora-2`. Comprueba los dos, mirando toda la cadena.",
      orden: `${verifica("raiz-a", "emisora-1/ca.pem", "tramites.pem", "listas.crl")}\n${verifica("raiz-a", "emisora-2/ca.pem", "becas.pem", "listas.crl")}`,
      async comprueba(m) {
        const [cae, sigue] = [/error 23 at 1/.test(m.salida), /becas\.pem: OK/.test(m.salida)];
        return (cae && sigue) || (cae || sigue ? "Ese es uno de los dos. Haz las dos comprobaciones en la misma orden." : undefined);
      },
    },
    {
      titulo: "¿Qué hay que volver a emitir?",
      texto: "La emisora 1 había firmado 300 certificados. La emisora 2, otros 300.",
      opciones: [
        { texto: "Los 300 de la emisora 1, con otra emisora", bien: true, porque: "Los auténticos caen con los falsos, porque nadie puede distinguirlos. Tener varias emisoras limita cuánto se pierde de golpe." },
        { texto: "Solo los falsos", porque: "No sabes cuántos ha firmado el ladrón ni para qué nombres. Al anular la emisora caen todos los suyos." },
        { texto: "Los 600, porque la raíz es la misma", porque: "La raíz sigue siendo de fiar, y la emisora 2 no ha perdido su clave: `becas.pem` sigue valiendo." },
      ],
    },
    {
      titulo: "Empeóralo: roban también la raíz",
      texto: "El ladrón tiene ahora `raiz-a/ca.key`. Vacía el registro y firma otra lista de la raíz, sin nada anulado, en `ataque.crl`. Júntala con las de las emisoras en `recibidas.crl`, dásela a la víctima y comprueba `falso.pem`.",
      orden: `cp /dev/null raiz-a/registro.txt
openssl ca -config ca.cnf -name raiz-a -gencrl -out ataque.crl
cat ataque.crl emisora-1/ca.crl emisora-2/ca.crl > recibidas.crl
${verifica("raiz-a", "emisora-1/ca.pem", "falso.pem", "recibidas.crl")}`,
      async comprueba(m) {
        if (m.texto("recibidas.crl") === undefined) return;
        return (/recibidas/.test(m.orden) && /falso\.pem: OK/.test(m.salida)) || (/error 23/.test(m.salida) ? "La lista todavía incluye a la emisora. Vacía `raiz-a/registro.txt` antes de crearla." : undefined);
      },
    },
    {
      titulo: "¿Por qué una lista no arregla esto?",
      texto: "La lista del ladrón está bien firmada y es más nueva que la auténtica.",
      opciones: [
        { texto: "Quien tiene la clave de la raíz firma las listas que quiera", bien: true, porque: "Una raíz no puede anularse a sí misma. La única salida es quitarla de todos los equipos que se fían de ella." },
        { texto: "Bastaría con anular la raíz en su propia lista", porque: "El ladrón publicaría otra sin esa línea. Además, casi nadie mira si la raíz está anulada." },
        { texto: "Se arregla cuando caduque la lista falsa", porque: "Entonces el ladrón firmaría otra." },
      ],
    },
    {
      titulo: "Pásate a la raíz de reserva",
      texto: "Firma con `raiz-b` la emisora que no han robado: su solicitud está en `emisora-2/ca.csr`. Guarda el certificado en `emisora-2/nueva.pem` y comprueba `becas.pem` fiándote solo de `raiz-b`.",
      orden: `openssl x509 -req -in emisora-2/ca.csr -CA raiz-b/ca.pem -CAkey raiz-b/ca.key -days 1500 -extfile emisora.ext -out emisora-2/nueva.pem\n${verifica("raiz-b", "emisora-2/nueva.pem", "becas.pem")}`,
      async comprueba(m) {
        if (m.texto("emisora-2/nueva.pem") === undefined) return;
        const { bien, texto } = await m.openssl(...verifica("raiz-b", "emisora-2/nueva.pem", "becas.pem").split(" ").slice(1));
        if (!bien) return /error (79|32|24)/.test(texto) ? "`emisora-2/nueva.pem` no es una CA. Fírmalo con `-extfile emisora.ext`." : "Con `raiz-b` y `emisora-2/nueva.pem`, `becas.pem` todavía no valida.";
        return true;
      },
    },
    {
      titulo: "¿Qué queda por hacer?",
      texto: "`becas.pem` vuelve a valer y nadie ha tenido que tocarlo.",
      opciones: [
        { texto: "Poner la raíz B y quitar la A en todos los equipos", bien: true, porque: "Mientras alguien se fíe de `raiz-a`, el ladrón le puede engañar. Es lo más caro de este incidente, y por eso la raíz se guarda desconectada." },
        { texto: "Nada, porque las webs ya funcionan", porque: "Funcionan las tuyas y también las del ladrón: la raíz robada sigue instalada." },
        { texto: "Cambiar la clave de las becas", porque: "Esa clave no la ha tenido nadie. El problema está arriba, en la raíz." },
      ],
    },
  ],
};
