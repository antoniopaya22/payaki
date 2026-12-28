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
  titulo: "Responde al robo de la clave de una CA",
  remate: "de una CA",
  resumen: "Contén el robo de una CA intermedia y comprueba por qué el de la raíz requiere otra solución.",
  minutos: 18,
  plano: true,
  intro: "Un ayuntamiento tiene una raíz, `raiz-a`, con dos emisoras, y otra raíz de reserva, `raiz-b`, guardada sin conexión. Han copiado la clave de `emisora-1`, y ya se ha detectado un certificado falso para la web de pagos, `falso.pem`.",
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
      titulo: "Evalúa el alcance",
      texto: "Comprueba `falso.pem` como lo haría cualquier ciudadano, que confía en `raiz-a` y consulta las listas de revocación.",
      orden: verifica("raiz-a", "emisora-1/ca.pem", "falso.pem", "listas.crl"),
      partes: [
        ["-crl_check_all", "mira la revocación de todos los certificados de la cadena"],
        ["-CRLfile listas.crl", "las listas de la raíz y de las dos emisoras, juntas"],
      ],
      comprueba: async (m) => /falso\.pem: OK/.test(m.salida) || undefined,
    },
    {
      titulo: "Revoca la emisora robada",
      texto: "Revoca `emisora-1` desde la raíz, con el motivo `CACompromise`. Publica la lista nueva de la raíz y vuelve a juntar las tres en `listas.crl`.",
      orden: `openssl ca -config ca.cnf -name raiz-a -revoke emisora-1/ca.pem -crl_reason CACompromise
openssl ca -config ca.cnf -name raiz-a -gencrl -out raiz-a/ca.crl
cat raiz-a/ca.crl emisora-1/ca.crl emisora-2/ca.crl > listas.crl`,
      partes: [
        ["-name raiz-a", "actúa como la raíz: una emisora solo la puede revocar quien la firmó"],
        ["CACompromise", "la clave robada es de una CA"],
      ],
      async comprueba(m) {
        if (!/^R\t/m.test(m.texto("raiz-a/registro.txt") ?? "")) return /^R\t/m.test(m.texto("emisora-1/registro.txt") ?? "") ? "Lo has anotado en el registro de la emisora, cuya clave tiene el atacante. Debe revocarla la raíz, con `-name raiz-a`." : undefined;
        const { texto } = await m.openssl(...verifica("raiz-a", "emisora-1/ca.pem", "falso.pem", "listas.crl").split(" ").slice(1));
        return /error 23 at 1/.test(texto) || "La raíz ya la ha revocado en su registro. Publica su lista y júntala con las demás en `listas.crl`.";
      },
    },
    {
      titulo: "Comprueba solo el último certificado",
      texto: "Muchos programas solo comprueban la revocación del último certificado. Repite la comprobación de `falso.pem` con `-crl_check` en lugar de `-crl_check_all`.",
      orden: "openssl verify -crl_check -CRLfile listas.crl -CAfile raiz-a/ca.pem -untrusted emisora-1/ca.pem falso.pem",
      comprueba: async (m) => (/-crl_check(?!_all)/.test(m.orden) && /falso\.pem: OK/.test(m.salida)) || undefined,
    },
    {
      titulo: "Identifica los servicios afectados",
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
        { texto: "Los 300 de la emisora 1, con otra emisora", bien: true, porque: "Los auténticos dejan de ser válidos junto con los falsos, porque no se pueden distinguir. Disponer de varias emisoras limita el alcance." },
        { texto: "Solo los falsos", porque: "No sabes cuántos ha firmado el atacante ni para qué nombres. Al revocar la emisora dejan de ser válidos todos los suyos." },
        { texto: "Los 600, porque la raíz es la misma", porque: "La raíz sigue siendo de confianza, y la emisora 2 no ha perdido su clave: `becas.pem` sigue valiendo." },
      ],
    },
    {
      titulo: "Segundo escenario: roban también la raíz",
      texto: "El atacante tiene ahora `raiz-a/ca.key`. Actúa como él: vacía el registro y firma otra lista de la raíz, sin nada revocado, en `ataque.crl`. Júntala con las de las emisoras en `recibidas.crl`, que es lo que recibirá la víctima, y comprueba `falso.pem`.",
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
      titulo: "¿Por qué una lista no es suficiente?",
      texto: "La lista del atacante está bien firmada y es más nueva que la auténtica.",
      opciones: [
        { texto: "Quien tiene la clave de la raíz puede firmar cualquier lista", bien: true, porque: "Una raíz no puede revocarse a sí misma. La única solución es retirarla de todos los equipos que confían en ella." },
        { texto: "Bastaría con revocar la raíz en su propia lista", porque: "El atacante publicaría otra sin esa línea. Además, la mayoría de los programas no comprueba si la raíz está revocada." },
        { texto: "Se resuelve cuando caduque la lista falsa", porque: "Entonces el atacante firmaría otra." },
      ],
    },
    {
      titulo: "Activa la raíz de reserva",
      texto: "Firma con `raiz-b` la emisora que no han robado: su solicitud está en `emisora-2/ca.csr`. Guarda el certificado en `emisora-2/nueva.pem` y comprueba `becas.pem` confiando solo en `raiz-b`.",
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
      texto: "`becas.pem` vuelve a ser válido sin necesidad de modificarlo.",
      opciones: [
        { texto: "Instalar la raíz B y retirar la A en todos los equipos", bien: true, porque: "Mientras alguien confíe en `raiz-a`, el atacante podrá suplantar cualquier web ante ese equipo. Es la parte más costosa del incidente, y por eso la raíz se custodia desconectada." },
        { texto: "Nada, porque las webs ya funcionan", porque: "Funcionan las tuyas y también las del atacante: la raíz robada sigue instalada." },
        { texto: "Cambiar la clave de las becas", porque: "Esa clave no se ha visto comprometida. El problema está en la raíz." },
      ],
    },
  ],
};
