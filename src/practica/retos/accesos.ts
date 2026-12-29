import type { Reto } from "../reto.ts";
import { raiz } from "../laboratorios/piezas.ts";

const COMUNES = "123456 contraseña realmadrid qwerty hola1234 madrid2026 futbol campeones bernabeu iloveyou entrenador halamadrid contraataque tresequis portugal champions decima banquillo tikitaka vestuario cibeles septiembre 11111111 merengue setubal".split(" ");
/** Los tres primeros campos de una clave Ed25519 en el formato de SSH, en hexadecimal */
const SSH = "0000000b7373682d6564323535313900000020";
const TICKETS = [
  ["T-101", "mou", "hoy 08:02", "hoy 18:02"],
  ["T-102", "carla", "hoy 08:10", "hoy 18:10"],
  ["T-103", "hugo", "hoy 08:31", "hoy 18:31"],
  ["T-104", "florentino", "hoy 09:00", "hoy 19:00"],
  ["T-105", "sara", "hoy 09:12", "hoy 19:12"],
  ["T-106", "florentino", "hoy 09:15", "hoy 19:15"],
];

export const accesos: Reto[] = [
  {
    id: "la-contrasena-de-mou",
    titulo: "La contraseña de Mou",
    dificultad: 1,
    familia: "accesos",
    tema: "protocolos",
    minutos: 10,
    gancho: "Tienes la huella de su contraseña y una lista de las más utilizadas.",
    historia: "Se ha filtrado `usuarios.txt`. La web del club no guardaba las contraseñas, sino su SHA-256, y daba por hecho que era suficiente. En `comunes.txt` hay una lista de contraseñas muy utilizadas.",
    encargo: "Averigua la contraseña de Mou.",
    archivos: { "comunes.txt": `${COMUNES.join("\n")}\n` },
    antes: `for p in florentino:mX9-tapia-Verde-41 mou:tikitaka carla:sobremesa-Nublada-7 hugo:Farola.y.media.22; do
  echo "\${p%%:*}:$(printf %s "\${p#*:}" | sha256sum | cut -d' ' -f1)" >> usuarios.txt
done`,
    respuesta: { pregunta: "¿Cuál es la contraseña?", buenas: ["tikitaka"] },
    pistas: [
      "Una huella no se puede invertir, pero puedes calcular la de cada candidata y comparar el resultado.",
      "La huella de una palabra se calcula con `printf %s futbol | sha256sum`. Con `echo` el resultado sería distinto, porque añade un salto de línea.",
      "Recorre la lista con `for p in $(cat comunes.txt); do … done` y busca cada huella en `usuarios.txt` con `grep`.",
    ],
    solucion: `for p in $(cat comunes.txt); do
  h=$(printf %s "$p" | sha256sum | cut -d' ' -f1)
  grep -q "mou:$h" usuarios.txt && echo "Mou usa: $p"
done`,
    final: [
      "La contraseña era «tikitaka». Con 25 candidatas has tardado un segundo; una tarjeta gráfica prueba miles de millones por segundo.",
      "SHA-256 es demasiado rápido para guardar contraseñas. Lo adecuado es una función lenta, como Argon2, con una sal distinta para cada persona. Las otras tres no se han descubierto porque no figuran en ninguna lista.",
    ],
  },
  {
    id: "quien-mas-tiene-llave",
    titulo: "Accesos sin revisar",
    dificultad: 2,
    familia: "accesos",
    tema: "protocolos",
    minutos: 12,
    gancho: "En el servidor hay seis claves de SSH, pero en el equipo solo sois cuatro.",
    historia: "`authorized_keys` determina quién puede acceder al servidor por SSH, con una clave pública por línea. En `equipo` están las claves de las personas que trabajan actualmente en el club.",
    encargo: "Deja en `authorized_keys` solo las claves del equipo.",
    antes: `mkdir equipo
for p in florentino mou carla sara hugo intruso; do
  openssl genpkey -algorithm ED25519 -out k.key
  openssl pkey -in k.key -pubout -outform DER -out k.der
  echo "${SSH}$(xxd -p -c 100 k.der | tail -c 65)" | xxd -r -p > k.bin
  echo "ssh-ed25519 $(base64 -w 0 k.bin) $p@casa" > $p.pub
done
sed -i 's/intruso@casa/mou@portatil/' intruso.pub
cat florentino.pub carla.pub hugo.pub mou.pub intruso.pub sara.pub > authorized_keys
mv florentino.pub mou.pub carla.pub sara.pub equipo/
rm k.* hugo.pub intruso.pub`,
    async comprueba(m) {
      const llaves = (nombre: string) => (m.texto(nombre) ?? "").split("\n").map((l) => l.trim().split(/\s+/)[1]).filter(Boolean);
      const equipo = ["florentino", "mou", "carla", "sara"].flatMap((p) => llaves(`equipo/${p}.pub`));
      const dentro = llaves("authorized_keys");
      const falta = equipo.some((l) => !dentro.includes(l));
      const sobran = dentro.filter((l) => !equipo.includes(l)).length;
      if (falta) return dentro.length ? "Has dejado fuera a alguien del equipo, que no podrá acceder." : undefined;
      if (sobran === 1) return /mou@portatil/.test(m.texto("authorized_keys") ?? "") ? "Queda una que no es del equipo. El comentario del final no se comprueba: compara la clave." : "Queda una que no pertenece al equipo.";
      return !sobran || undefined;
    },
    pistas: [
      "Compara cada línea con las de `equipo`. Puedes verlas con `cat authorized_keys` y `cat equipo/*`.",
      "Hugo dejó el club hace meses y su clave sigue activa. No es la única que sobra.",
      "Hay dos claves de Mou y en `equipo` solo figura una. El nombre del final es un comentario que no se comprueba: lo que identifica a la clave es la parte central.",
    ],
    solucion: `while read -r tipo llave nombre; do
  if cat equipo/*.pub | grep -qF "$llave"; then echo "$tipo $llave $nombre" >> buenas; else echo "sobra: $nombre"; fi
done < authorized_keys
mv buenas authorized_keys`,
    final: [
      "Sobraban dos claves: la de Hugo, que ya no trabaja en el club, y otra que aparentaba ser de Mou. Un atacante la añadió con un nombre conocido para conservar el acceso.",
      "Las claves de SSH no caducan ni tienen lista de revocación. Si nadie revisa este archivo, siguen siendo válidas de forma indefinida.",
    ],
  },
  {
    id: "entra-quien-no-debe",
    titulo: "Acceso indebido a la zona de socios",
    dificultad: 2,
    familia: "accesos",
    tema: "integracion",
    minutos: 15,
    gancho: "La zona de socios exige certificado, pero acceden personas sin autorización.",
    historia: "La zona de socios debería exigir a cada persona su certificado. Sin embargo, acceden visitantes sin certificado, otros con certificados de una CA ajena y un socio cuyo certificado se revocó el mes pasado. La configuración de nginx está en `socios.conf`.",
    encargo: "Corrige `socios.conf` para que solo accedan socios con un certificado en vigor.",
    archivos: {
      "socios.conf": `server {
  listen 443 ssl;
  server_name            socios.example;
  ssl_certificate        web.pem;
  ssl_certificate_key    web.key;

  # Certificados de cliente
  ssl_client_certificate todas-las-ca.pem;
  ssl_verify_client      optional;
}
`,
    },
    antes: `${raiz("ca-socios", "CA de Socios")}
${raiz("ca-publica", "CA Pública de Prueba")}
cat ca-socios.pem ca-publica.pem > todas-las-ca.pem
printf '[ca]\\ncertificate = ca-socios.pem\\nprivate_key = ca-socios.key\\ndatabase = r.txt\\ncrlnumber = n.txt\\ndefault_md = sha256\\ndefault_crl_days = 7\\n' > c.cnf
printf '' > r.txt; echo 01 > n.txt
openssl ca -config c.cnf -name ca -gencrl -out revocados.crl
rm -f c.cnf r.txt* n.txt* ca-socios.key ca-publica.key`,
    async comprueba(m) {
      const conf = (m.texto("socios.conf") ?? "").replace(/#.*/g, "");
      const pide = (que: string) => new RegExp(`(?:^|[;{\\s])${que}\\s+([^;]+);`).exec(conf)?.[1].trim();
      const [modo, ca, lista] = [pide("ssl_verify_client"), pide("ssl_client_certificate"), pide("ssl_crl")];
      if (modo === "optional" && ca === "todas-las-ca.pem" && !lista) return;
      if (ca !== "ca-socios.pem") return ca === "todas-las-ca.pem" ? "Todavía aceptas certificados de la CA pública, que cualquiera puede obtener." : "En `ssl_client_certificate` debe figurar únicamente la CA de los socios.";
      if (modo !== "on") return "Con `ssl_verify_client optional`, quien no presenta certificado también pasa.";
      return lista === "revocados.crl" || "Ya solo acceden socios, pero también los revocados: nginx no consulta la lista si no se indica. Es la opción `ssl_crl`.";
    },
    pistas: [
      "Hay tres problemas, uno por cada tipo de acceso indebido. Analízalos por separado.",
      "`optional` solicita el certificado, pero permite continuar sin él. Además, `todas-las-ca.pem` contiene dos CA.",
      "Configura `ssl_verify_client on`, deja solo `ca-socios.pem` en `ssl_client_certificate` y añade `ssl_crl revocados.crl;`.",
    ],
    solucion: `sed -i 's/todas-las-ca.pem/ca-socios.pem/; s/optional;/on;\\n  ssl_crl                revocados.crl;/' socios.conf
cat socios.conf`,
    final: [
      "Había tres fallos en dos líneas. El de la CA pública es el más difícil de detectar: el certificado es auténtico y la comprobación es correcta, pero no acredita que esa persona sea socia.",
      "Un servicio con certificados de cliente debe definir en qué CA confía, si el certificado es obligatorio y cómo comprueba que sigue en vigor. Si falta una de las tres condiciones, el control es insuficiente.",
    ],
  },
  {
    id: "un-ticket-que-vale-para-todo",
    titulo: "El ticket falsificado",
    dificultad: 3,
    familia: "accesos",
    tema: "protocolos",
    minutos: 18,
    gancho: "Alguien accede a los servicios sin haber introducido nunca una contraseña.",
    historia: "Un KDC simplificado sella sus tickets con HMAC y la clave `krbtgt.hex`. En `tickets` están los utilizados hoy, con el sello en la última línea, y en `emitidos.log`, los que constan como emitidos. Un atacante ha robado la clave y fabrica sus propios tickets.",
    encargo: "Localiza el ticket creado con la clave robada.",
    archivos: { "LEEME.txt": "El sello de cada ticket es el HMAC-SHA256 de sus cuatro primeras líneas:\n\n  head -n 4 tickets/T-101.txt > t\n  openssl mac -digest SHA256 -macopt hexkey:$(cat krbtgt.hex) -in t HMAC\n" },
    antes: `mkdir tickets
openssl rand -hex 32 > krbtgt.hex
sella() { # número, quién, desde, hasta, clave
  printf 'ticket: %s\\nde: %s\\ndesde: %s\\nhasta: %s\\n' "$1" "$2" "$3" "$4" > tickets/$1.txt
  echo "sello: $(openssl mac -digest SHA256 -macopt hexkey:$5 -in tickets/$1.txt HMAC)" >> tickets/$1.txt
}
K=$(cat krbtgt.hex)
${TICKETS.filter(([n]) => n !== "T-103").map(([n, q, d, h]) => `sella ${n} ${q} "${d}" "${h}" $K; echo "${d.slice(4)} ${n} ${q}" >> emitidos.log`).join("\n")}
sella T-103 hugo "hoy 08:31" "hoy 18:31" $(openssl rand -hex 32)
sella T-107 administrador "hoy 09:20" "hoy 19:20" $(openssl rand -hex 32)
sella T-108 sara "hoy 09:26" "hoy 19:26" $K
echo "09:20 T-107 administrador" >> emitidos.log`,
    respuesta: { pregunta: "¿Qué ticket es?", buenas: ["T-108", "T108", "108", "tickets/T-108.txt"] },
    pistas: [
      "Un ticket fabricado con la clave robada tiene un sello correcto, pero no puede constar en `emitidos.log`.",
      "Hay dos que no figuran en el registro. Uno de ellos tiene además un sello incorrecto, así que no lo creó quien tiene la clave.",
      "Sigue las instrucciones de `LEEME.txt` para calcular el sello de los que no están en `emitidos.log` y compáralo con su última línea.",
    ],
    solucion: `for t in tickets/*.txt; do
  n=$(basename $t .txt)
  head -n 4 $t > t
  sello=$(openssl mac -digest SHA256 -macopt hexkey:$(cat krbtgt.hex) -in t HMAC)
  grep -q "$sello" $t && s=correcto || s=incorrecto
  grep -q "$n" emitidos.log && r=registrado || r="sin registrar"
  echo "$n: sello $s, $r"
done`,
    final: [
      "Es el T-108. Su sello es correcto, pero no consta que el KDC lo haya emitido. En Kerberos este ataque se conoce como «golden ticket»: con la clave de `krbtgt` se puede crear un ticket a nombre de cualquier usuario y los servicios no lo distinguen de uno auténtico.",
      "Cambiar la contraseña de Sara no lo soluciona, porque no se ha utilizado. Hay que cambiar la clave de `krbtgt`, y hacerlo dos veces, porque el KDC acepta también la anterior.",
    ],
  },
];
