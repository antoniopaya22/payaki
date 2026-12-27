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
    tema: "identidad",
    minutos: 10,
    gancho: "Solo tienes su huella. Y una lista de contraseñas muy vistas.",
    historia: "Se ha filtrado `usuarios.txt`. Quien hizo la web no guardaba las contraseñas, guardaba su SHA-256, y se quedó tan tranquilo. En `comunes.txt` hay unas cuantas contraseñas de las que usa todo el mundo.",
    encargo: "Averigua la de Mou.",
    archivos: { "comunes.txt": `${COMUNES.join("\n")}\n` },
    antes: `for p in florentino:mX9-tapia-Verde-41 mou:tikitaka carla:sobremesa-Nublada-7 hugo:Farola.y.media.22; do
  echo "\${p%%:*}:$(printf %s "\${p#*:}" | sha256sum | cut -d' ' -f1)" >> usuarios.txt
done`,
    respuesta: { pregunta: "¿Cuál es la contraseña?", buenas: ["tikitaka"] },
    pistas: [
      "Una huella no se puede deshacer. Pero puedes calcular la de cada candidata y ver si coincide.",
      "La huella de una palabra se saca con `printf %s futbol | sha256sum`. Con `echo` saldría otra, porque añade un salto de línea.",
      "Recorre la lista: `for p in $(cat comunes.txt); do … done`, y busca cada huella en `usuarios.txt` con `grep`.",
    ],
    solucion: `for p in $(cat comunes.txt); do
  h=$(printf %s "$p" | sha256sum | cut -d' ' -f1)
  grep -q "mou:$h" usuarios.txt && echo "Mou usa: $p"
done`,
    final: [
      "Tikitaka. Quién lo iba a decir. Has tardado un segundo con 25 candidatas; una tarjeta gráfica prueba miles de millones por segundo.",
      "SHA-256 va muy rápido, y para guardar contraseñas eso es un problema. Se usa una función lenta, como Argon2, y una sal distinta para cada persona. Y las otras tres siguen a salvo por un motivo más sencillo: no están en ninguna lista.",
    ],
  },
  {
    id: "quien-mas-tiene-llave",
    titulo: "¿Quién más tiene llave?",
    dificultad: 2,
    familia: "accesos",
    tema: "identidad",
    minutos: 12,
    gancho: "En el servidor hay seis claves de SSH. En el equipo sois cuatro.",
    historia: "`authorized_keys` dice quién puede entrar en el servidor por SSH: una clave pública por línea. En `equipo` está la clave de cada persona que trabaja aquí ahora mismo.",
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
      if (falta) return dentro.length ? "Has dejado fuera a alguien del equipo. Mañana no podrá entrar." : undefined;
      if (sobran === 1) return /mou@portatil/.test(m.texto("authorized_keys") ?? "") ? "Queda una que no es del equipo. El comentario del final lo escribe cualquiera: fíate de la clave." : "Queda una que no es de nadie del equipo.";
      return !sobran || undefined;
    },
    pistas: [
      "Compara cada línea con las de `equipo`. `cat authorized_keys` y `cat equipo/*` ya te enseñan casi todo.",
      "Hugo se fue hace meses y su clave sigue ahí. Pero no es la única que sobra.",
      "Hay dos claves de Mou y en `equipo` solo hay una. El nombre del final es un comentario, no lo comprueba nadie. Lo que cuenta es la parte larga del medio.",
    ],
    solucion: `while read -r tipo llave nombre; do
  if cat equipo/*.pub | grep -qF "$llave"; then echo "$tipo $llave $nombre" >> buenas; else echo "sobra: $nombre"; fi
done < authorized_keys
mv buenas authorized_keys`,
    final: [
      "Sobraban dos: la de Hugo, que ya no trabaja aquí, y una que decía ser de Mou. Alguien entró una vez, dejó su clave con un nombre conocido y así puede volver cuando quiera.",
      "SSH no tiene fechas de caducidad ni listas de anulados. Si nadie repasa este archivo, una clave vale para siempre.",
    ],
  },
  {
    id: "entra-quien-no-debe",
    titulo: "Entra quien no debe",
    dificultad: 2,
    familia: "accesos",
    tema: "uso",
    minutos: 15,
    gancho: "La zona de socios pide certificado, pero se cuela cualquiera.",
    historia: "La zona de socios pide a cada persona su certificado. En teoría. En la práctica entra gente sin él, gente con certificados de otra CA y hasta un socio al que se le anuló el mes pasado. La configuración de nginx está en `socios.conf`.",
    encargo: "Arregla `socios.conf` para que solo entren socios en vigor.",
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
openssl ca -config c.cnf -name ca -gencrl -out anulados.crl
rm -f c.cnf r.txt* n.txt* ca-socios.key ca-publica.key`,
    async comprueba(m) {
      const conf = (m.texto("socios.conf") ?? "").replace(/#.*/g, "");
      const pide = (que: string) => new RegExp(`(?:^|[;{\\s])${que}\\s+([^;]+);`).exec(conf)?.[1].trim();
      const [modo, ca, lista] = [pide("ssl_verify_client"), pide("ssl_client_certificate"), pide("ssl_crl")];
      if (modo === "optional" && ca === "todas-las-ca.pem" && !lista) return;
      if (ca !== "ca-socios.pem") return ca === "todas-las-ca.pem" ? "Todavía aceptas certificados de la CA pública. Ahí cualquiera saca uno." : "En `ssl_client_certificate` tiene que ir la CA de los socios, y solo esa.";
      if (modo !== "on") return "Con `ssl_verify_client optional`, quien no trae certificado también pasa.";
      return lista === "anulados.crl" || "Ya solo entran socios, pero también los anulados: nginx no mira la lista si no se la das. Es la opción `ssl_crl`.";
    },
    pistas: [
      "Son tres problemas distintos, uno por cada tipo de intruso. Ve uno a uno.",
      "`optional` pide el certificado, pero si no lo traes te deja seguir. Y `todas-las-ca.pem` lleva dos CA dentro.",
      "Pon `ssl_verify_client on`, deja solo `ca-socios.pem` en `ssl_client_certificate` y añade `ssl_crl anulados.crl;`.",
    ],
    solucion: `sed -i 's/todas-las-ca.pem/ca-socios.pem/; s/optional;/on;\\n  ssl_crl                anulados.crl;/' socios.conf
cat socios.conf`,
    final: [
      "Tres agujeros en dos líneas. El de la CA pública es el más traicionero: el certificado es auténtico y la comprobación sale bien, solo que no dice que esa persona sea socia.",
      "Quien decide a quién dejar entrar tiene que mirar de quién se fía, si es obligatorio y si sigue en vigor. Si falta una de las tres, hay hueco.",
    ],
  },
  {
    id: "un-ticket-que-vale-para-todo",
    titulo: "Un ticket que vale para todo",
    dificultad: 3,
    familia: "accesos",
    tema: "identidad",
    minutos: 18,
    gancho: "Alguien entra en cualquier servicio y nunca ha escrito la contraseña.",
    historia: "Un KDC de juguete sella sus tickets con HMAC y la clave `krbtgt.hex`. En `tickets` están los que se han usado hoy, con el sello en la última línea, y en `emitidos.log`, los que el KDC recuerda haber dado. Alguien ha robado la clave y se fabrica los suyos.",
    encargo: "Encuentra el ticket hecho con la clave robada.",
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
      "Un ticket fabricado con la clave robada tiene el sello bien. Lo que no puede tener es una línea en `emitidos.log`.",
      "Hay dos que no aparecen en el registro. Uno tiene además el sello mal, así que ese no lo hizo quien tiene la clave.",
      "Sigue `LEEME.txt` para calcular el sello de los que no están en `emitidos.log` y compáralo con su última línea.",
    ],
    solucion: `for t in tickets/*.txt; do
  n=$(basename $t .txt)
  head -n 4 $t > t
  sello=$(openssl mac -digest SHA256 -macopt hexkey:$(cat krbtgt.hex) -in t HMAC)
  grep -q "$sello" $t && s=bueno || s=malo
  grep -q "$n" emitidos.log && r=apuntado || r="sin apuntar"
  echo "$n: sello $s, $r"
done`,
    final: [
      "El T-108. Su sello es perfecto y el KDC no recuerda haberlo dado. En Kerberos de verdad esto se llama «golden ticket»: con la clave de `krbtgt` te haces un ticket a nombre de quien quieras y ningún servicio nota la diferencia.",
      "Cambiar la contraseña de Sara no arregla nada, porque nadie la ha usado. Hay que cambiar la clave de `krbtgt`, y dos veces, porque el KDC acepta también la anterior.",
    ],
  },
];
