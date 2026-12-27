import type { Mesa } from "../laboratorio.ts";
import type { Reto } from "../reto.ts";
import { claveEC, raiz, seccion } from "../laboratorios/piezas.ts";
import { clave, certificado, duraAlMenos } from "../mira.ts";

const EXT_CA = "basicConstraints = critical, CA:TRUE, pathlen:0\\nkeyUsage = critical, keyCertSign, cRLSign\\nauthorityKeyIdentifier = keyid\\n";
const extWeb = (san: string, uso = "serverAuth") => `basicConstraints = critical, CA:FALSE\\nkeyUsage = critical, digitalSignature\\nextendedKeyUsage = ${uso}\\nsubjectAltName = ${san}\\nauthorityKeyIdentifier = keyid\\n`;
interface Emision {
  /** Archivos de la CA, sin la extensión */
  ca: string;
  nombre: string;
  ext: string;
  dias?: number;
  serie?: string;
  /** Orden que crea la clave en `h.key`; si no, una P-256 nueva */
  con?: string;
}
const emite = (salida: string, { ca, nombre, ext, dias = 60, serie, con = claveEC("h.key") }: Emision) => `${con}
openssl req -new -key h.key -subj "/CN=${nombre}" -out h.csr
printf '${ext}' > h.ext
openssl x509 -req -in h.csr -CA ${ca}.pem -CAkey ${ca}.key -days ${dias}${serie ? ` -set_serial 0x${serie}` : ""} -extfile h.ext -out ${salida}`;
const limpia = "rm h.key h.csr h.ext";

const PEM = /-----BEGIN CERTIFICATE-----[^-]+-----END CERTIFICATE-----/g;
const trozos = (m: Mesa, nombre: string) => (m.texto(nombre)?.match(PEM) ?? []) as string[];
const mismo = (a: string, b?: string) => a.replace(/\s/g, "") === b?.replace(/\s/g, "");
const huella = async (pem: string) => {
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, "")), (l) => l.charCodeAt(0));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", der)), (b) => b.toString(16).padStart(2, "0")).join("");
};
const RAICES = ["Raíz Norte", "Raíz Sur", "Raíz Global", "Raíz del Estado", "Raíz Comercio"];
const WEBS = ["tienda", "entradas", "museo", "prensa", "cantera", "socios", "blog", "tour"];
const SERIES = ["1A07", "1A08", "1A09", "1A0A"];

export const certificados: Reto[] = [
  {
    id: "la-web-no-abre-en-el-movil",
    titulo: "La web no abre en el móvil",
    dificultad: 1,
    familia: "certificados",
    tema: "certificados",
    minutos: 12,
    gancho: "En el portátil va perfecta. En el móvil, aviso rojo.",
    historia: "`entradas.example` se ve bien en tu portátil y en el móvil sale un aviso. El servidor envía lo que hay en `servido.pem`: su certificado y el de la CA que lo firmó. O eso creía quien lo montó. En `intermedias` están las tres que ha tenido esa CA.",
    encargo: "Deja `servido.pem` bien para que valide en un equipo que solo tenga `raiz.pem`.",
    antes: `${raiz("raiz", "Raíz del Bernabéu")}
mkdir intermedias
for a in 2024 2025 2026; do
  ${claveEC("$a.key", "P-384")}
  openssl req -new -key $a.key -subj "/CN=Emisora de Entradas" -out h.csr
  printf '${EXT_CA}' > h.ext
  openssl x509 -req -in h.csr -CA raiz.pem -CAkey raiz.key -days 1500 -extfile h.ext -out intermedias/$a.pem
done
cp intermedias/2025.pem 2025.pem
${emite("web.pem", { ca: "2025", nombre: "entradas.example", ext: extWeb("DNS:entradas.example") })}
cat web.pem intermedias/2024.pem > servido.pem
rm raiz.key 20*.key 2025.pem; ${limpia}`,
    async comprueba(m) {
      const partes = trozos(m, "servido.pem");
      if (partes.length && !mismo(partes[0], m.texto("web.pem"))) return "El primero tiene que ser el de la web, `web.pem`. El servidor toma el primero como suyo.";
      if (partes.some((p) => mismo(p, m.texto("raiz.pem")))) return "La raíz sobra. Quien se conecta ya la tiene, y si no la tiene, no se va a fiar porque se la envíes tú.";
      return (await m.openssl("verify", "-CAfile", "raiz.pem", "-untrusted", "servido.pem", "servido.pem")).bien || undefined;
    },
    pistas: [
      "Ponte en el lugar del móvil, que solo tiene la raíz: `openssl verify -CAfile raiz.pem -untrusted servido.pem servido.pem`.",
      "Las tres intermedias se llaman igual, pero cada una tiene su clave. El nombre no te va a sacar de dudas.",
      "Prueba `web.pem` con cada una: `for i in intermedias/*; do echo $i; openssl verify -CAfile raiz.pem -untrusted $i web.pem; done`. Luego júntalos con `cat`, primero el de la web.",
    ],
    solucion: `for i in intermedias/*.pem; do echo $i; openssl verify -CAfile raiz.pem -untrusted $i web.pem; done
cat web.pem intermedias/2025.pem > servido.pem
openssl verify -CAfile raiz.pem -untrusted servido.pem servido.pem`,
    final: [
      "El servidor enviaba la intermedia de 2024 y el certificado lo firmó la de 2025. Tu portátil ya tenía guardada la buena de otra visita, y por eso no protestaba.",
      "«En mi equipo funciona» aquí no demuestra nada. Prueba siempre como alguien que llega por primera vez y solo tiene la raíz.",
    ],
  },
  {
    id: "el-portatil-se-fia-de-todos",
    titulo: "El portátil se fía de todos",
    dificultad: 2,
    familia: "certificados",
    tema: "certificados",
    minutos: 15,
    gancho: "Alguien ha metido su propia CA en tu almacén de confianza.",
    historia: "Mou instaló un programa «para ver los partidos gratis» y ahora un tercero lee todo lo que hace por HTTPS. En `almacen.pem` están las CA de las que se fía su portátil, y en `oficial.txt`, las huellas de las que trae el sistema de fábrica.",
    encargo: "Quita de `almacen.pem` la que sobra y deja las demás.",
    antes: `${raiz("intrusa", "Raíz Global")}
i=0
for n in ${RAICES.map((r) => `"${r}"`).join(" ")}; do
  i=$((i + 1))
  ${claveEC("r.key", "P-384")}
  openssl req -x509 -new -key r.key -subj "/CN=$n" -days 7000 -out r$i.pem
  echo "$(openssl x509 -in r$i.pem -noout -fingerprint -sha256 | cut -d= -f2)  $n" >> oficial.txt
done
cat r1.pem r2.pem intrusa.pem r3.pem r4.pem r5.pem > almacen.pem
rm r.key r?.pem intrusa.*`,
    async comprueba(m) {
      const oficiales = (m.texto("oficial.txt") ?? "").split("\n").filter(Boolean).map((l) => l.split(" ")[0].replaceAll(":", "").toLowerCase());
      const ahora = await Promise.all(trozos(m, "almacen.pem").map(huella));
      const intrusa = ahora.some((h) => !oficiales.includes(h));
      const faltan = oficiales.filter((h) => !ahora.includes(h)).length;
      if (intrusa) return faltan ? "Has quitado una de las buenas y la intrusa sigue dentro. Las dos se llaman igual: mira la huella." : undefined;
      return !faltan || `La intrusa ya no está, pero ${faltan === 1 ? "falta una de las buenas" : `faltan ${faltan} de las buenas`}. Pulsa «Empezar de cero» para recuperar el almacén.`;
    },
    pistas: [
      "En `almacen.pem` hay seis certificados seguidos y en `oficial.txt`, cinco huellas. Necesitas la huella de cada uno.",
      "Trocea el almacén: `awk '/BEGIN/{n++; f=\"ca\" n \".pem\"} {print > f}' almacen.pem`. Luego saca la huella de cada trozo con `openssl x509 -in ca1.pem -noout -subject -fingerprint -sha256`.",
      "Hay dos que se llaman «Raíz Global». Busca cada huella en `oficial.txt` con `grep`, quédate con los trozos que aparezcan y vuelve a juntarlos en `almacen.pem`.",
    ],
    solucion: `awk '/BEGIN/{n++; f="ca" n ".pem"} {print > f}' almacen.pem
rm almacen.pem
for c in ca?.pem; do
  h=$(openssl x509 -in $c -noout -fingerprint -sha256 | cut -d= -f2)
  if grep -q "$h" oficial.txt; then cat $c >> almacen.pem; else echo "$c no es oficial"; fi
done`,
    final: [
      "La intrusa se llamaba igual que una de verdad. Con ella en el almacén, quien la puso puede fabricar un certificado para tu banco y tu portátil lo dará por bueno.",
      "El almacén es la base de todo. Quien pueda añadir una raíz en tu equipo puede hacerse pasar por cualquier web, y no hay candado que te avise.",
    ],
  },
  {
    id: "siete-certificados-revueltos",
    titulo: "Siete certificados revueltos",
    dificultad: 3,
    familia: "certificados",
    tema: "certificados",
    minutos: 20,
    gancho: "Sin nombres de archivo que ayuden, monta la cadena que llega a tu raíz.",
    historia: "En `cajon` hay siete certificados con un número por nombre. Uno es de la web `tour.example`, y entre los otros están los que hacen falta para llegar hasta `confianza.pem`, la única raíz de la que te fías. También hay restos de otras cadenas.",
    encargo: "Deja en `cadena.pem` lo que tendría que enviar el servidor: el de la web, el que lo firmó, el que firmó a ese… sin la raíz y sin nada de más.",
    antes: `mkdir cajon
${raiz("confianza", "Raíz Blanca")}
${raiz("otra", "Raíz Azul")}
ca() { # salida, firmante, nombre, longitud
  ${claveEC("$1.key", "P-384")}
  openssl req -new -key $1.key -subj "/CN=$3" -out h.csr
  printf "basicConstraints = critical, CA:TRUE, pathlen:$4\\nkeyUsage = critical, keyCertSign, cRLSign\\nauthorityKeyIdentifier = keyid\\n" > h.ext
  openssl x509 -req -in h.csr -CA $2.pem -CAkey $2.key -days 2000 -extfile h.ext -out $1.pem
}
ca politica confianza "Intermedia de Política" 1
ca emisora politica "Emisora de Visitas" 0
ca politica-azul otra "Intermedia de Política" 1
ca emisora-vieja politica "Emisora de Visitas" 0
${emite("web.pem", { ca: "emisora", nombre: "tour.example", ext: extWeb("DNS:tour.example") })}
${emite("web-vieja.pem", { ca: "emisora-vieja", nombre: "tour.example", ext: extWeb("DNS:visitas.example") })}
mv emisora-vieja.pem cajon/1.pem; mv politica.pem cajon/2.pem; mv web-vieja.pem cajon/3.pem
mv otra.pem cajon/4.pem; mv emisora.pem cajon/5.pem; mv web.pem cajon/6.pem; mv politica-azul.pem cajon/7.pem
rm *.key h.csr h.ext`,
    async comprueba(m) {
      const partes = trozos(m, "cadena.pem");
      if (!partes.length) return;
      const cual = (p?: string) => "1234567".split("").find((n) => p && mismo(p, m.texto(`cajon/${n}.pem`)));
      const orden = partes.map(cual);
      if (partes.some((p) => mismo(p, m.texto("confianza.pem")))) return "La raíz sobra: quien se conecta ya la tiene.";
      if (orden[0] === "3") return "Ese primer certificado se llama `tour.example`, pero no vale para esa web. Mira los nombres del SAN.";
      if (orden[0] !== "6") return "El primero tiene que ser el de la web.";
      const { bien } = await m.openssl("verify", "-CAfile", "confianza.pem", "-untrusted", "cadena.pem", "cadena.pem");
      if (!bien) return "El de la web es ese. Pero con lo que hay detrás no se llega a `confianza.pem`.";
      return orden.join("") === "652" || (orden.length > 3 ? "Valida, pero envías certificados que no hacen falta." : "Están los que son. Ponlos en orden: a cada uno lo firma el siguiente.");
    },
    pistas: [
      "Empieza por saber qué es cada uno: `for i in 1 2 3 4 5 6 7; do echo $i; openssl x509 -in cajon/$i.pem -noout -subject -issuer; done`.",
      "Hay nombres repetidos, así que el nombre no basta. Mira también los nombres DNS y quién ha firmado a quién con `-ext subjectAltName,subjectKeyIdentifier,authorityKeyIdentifier`.",
      "El de la web es el 6. El `authorityKeyIdentifier` de cada uno es el `subjectKeyIdentifier` del que lo ha firmado: síguelos hasta arriba.",
    ],
    solucion: `for i in 1 2 3 4 5 6 7; do echo "== $i"; openssl x509 -in cajon/$i.pem -noout -subject -issuer -ext subjectAltName,subjectKeyIdentifier,authorityKeyIdentifier; done
cat cajon/6.pem cajon/5.pem cajon/2.pem > cadena.pem
openssl verify -show_chain -CAfile confianza.pem -untrusted cadena.pem cadena.pem`,
    final: [
      "Era 6, 5 y 2. Había otra «Emisora de Visitas» y otra «Intermedia de Política», con otra clave. Cuando una CA cambia de clave suele conservar el nombre, y esto pasa a menudo.",
      "Quien valida no se guía por el nombre del archivo ni por el orden en que se lo mandas: busca quién ha firmado a quién. El identificador de clave le ahorra ir probando.",
    ],
  },
  {
    id: "lo-renovamos-y-sigue-caducando",
    titulo: "Lo renovamos y sigue caducando",
    dificultad: 1,
    familia: "certificados",
    tema: "incidentes",
    minutos: 12,
    gancho: "La renovación salió bien. El aviso dice que quedan tres días.",
    historia: "El programa que vigila los certificados avisa de que a una de las tres webs le quedan tres días. Quien la lleva dice que ya lo renovó, y es verdad: el certificado nuevo está en la carpeta. La configuración de cada web está en `sitios` y los certificados, en `certs`.",
    encargo: "Encuentra la web y arregla su configuración. El servidor tiene que poder arrancar.",
    archivos: Object.fromEntries(["tienda", "museo", "socios"].map((n) => [`sitios/${n}.conf`, `server {\n  listen 443 ssl;\n  server_name         ${n}.example;\n  ssl_certificate     certs/${n}.pem;\n  ssl_certificate_key certs/${n}.key;\n}\n`])),
    antes: `${raiz("ca", "CA del Club")}
mkdir certs
${[["tienda", "tienda", 70], ["museo", "museo", 3], ["museo-2027", "museo", 88], ["socios", "socios", 41]]
  .map(([a, n, d]) => `${emite(`certs/${a}.pem`, { ca: "ca", nombre: `${n}.example`, ext: extWeb(`DNS:${n}.example`), dias: Number(d) })}\ncp h.key certs/${a}.key`)
  .join("\n")}
rm ca.key; ${limpia}`,
    async comprueba(m) {
      const conf = m.texto("sitios/museo.conf") ?? "";
      const pide = (que: string) => new RegExp(`^\\s*${que}\\s+(\\S+);`, "m").exec(conf)?.[1] ?? "";
      const [cert, key] = [pide("ssl_certificate"), pide("ssl_certificate_key")];
      const [c, k] = [await certificado(m, cert), await clave(m, key)];
      if (!c || !k) return conf.includes("certs/museo.pem") ? undefined : "En `sitios/museo.conf` hay un archivo que no existe o que no es lo que toca.";
      if (!c.nombres.includes("museo.example")) return `\`${cert}\` no es de \`museo.example\`.`;
      if (!(await duraAlMenos(m, cert, 30))) return c.publica === k.publica ? undefined : "Has cambiado la clave, pero el certificado sigue siendo el viejo.";
      return c.publica === k.publica || "El certificado ya es el nuevo, pero la clave es la de antes. Así el servidor no arranca: van en pareja.";
    },
    pistas: [
      "Mira cuánto le queda a cada certificado: `for c in certs/*.pem; do echo $c; openssl x509 -in $c -noout -enddate; done`.",
      "El nuevo del museo existe, pero ¿lo está usando alguien? Mira `sitios/museo.conf`.",
      "Al renovar crearon también otra clave. Cambia las dos líneas, con `nano sitios/museo.conf` o con `sed -i 's/museo\\./museo-2027./' …`. Cuidado con no tocar `server_name`.",
    ],
    solucion: `for c in certs/*.pem; do echo "$c $(openssl x509 -in $c -noout -enddate)"; done
sed -i 's#certs/museo\\.#certs/museo-2027.#' sitios/museo.conf
cat sitios/museo.conf`,
    final: [
      "Se renovó el archivo y nadie se lo dijo al servidor. Pasa muchísimo: el certificado nuevo está en el disco y el viejo sigue en marcha.",
      "Vigila siempre lo que la web está sirviendo, no lo que hay en la carpeta. Y al renovar cambia también la clave, que para eso se renueva.",
    ],
  },
  {
    id: "han-copiado-una-clave",
    titulo: "Han copiado una clave",
    dificultad: 3,
    familia: "certificados",
    tema: "incidentes",
    minutos: 20,
    gancho: "Son las tres de la mañana y una de tus claves está en internet.",
    historia: "Alguien ha subido `filtrada.key` a un repositorio público. Es de alguna de tus webs, y no sabes de cuál. Los certificados que has emitido están en `emitidos`, y la CA la llevas con `ca.cnf`, cuya sección se llama `ca`.",
    encargo: "Anula todo lo que use esa clave, con el motivo `keyCompromise`, y publica la lista de anulados en `lista.crl`. Lo demás tiene que seguir valiendo.",
    archivos: { "ca.cnf": seccion("ca"), "registro.txt": "", "numero-de-lista": "01\n" },
    antes: `${raiz("ca", "CA del Club")}
mkdir emitidos
${claveEC("filtrada.key")}
${WEBS.map((n) => emite(`emitidos/${n}.pem`, { ca: "ca", nombre: `${n}.example`, ext: extWeb(`DNS:${n}.example`), con: ["prensa", "tour"].includes(n) ? "cp filtrada.key h.key" : undefined })).join("\n")}
${limpia}`,
    async comprueba(m) {
      if (m.texto("lista.crl") === undefined) return;
      const { bien, texto } = await m.openssl("crl", "-in", "lista.crl", "-noout", "-text");
      if (!bien) return "`lista.crl` no es una lista de revocación. Se crea con `openssl ca -config ca.cnf -name ca -gencrl -out lista.crl`.";
      const caidas: string[] = [];
      for (const n of WEBS) if (/error 23/.test((await m.openssl("verify", "-crl_check", "-CRLfile", "lista.crl", "-CAfile", "ca.pem", `emitidos/${n}.pem`)).texto)) caidas.push(n);
      const inocente = caidas.find((n) => !["prensa", "tour"].includes(n));
      if (inocente) return `Has anulado \`${inocente}\`, que no tiene nada que ver: su clave es otra.`;
      if (!caidas.length) return "La lista está bien hecha, pero no anula a nadie. Primero se anula y después se publica.";
      if (caidas.length < 2) return `\`${caidas[0]}\` ya está anulado. Pero no era el único que usaba esa clave.`;
      return (texto.match(/Key Compromise/g)?.length ?? 0) >= 2 || "Están los dos, pero falta el motivo. Con `keyCompromise`, quien valide sabrá que tampoco puede fiarse de lo firmado antes. Empieza de cero y añade `-crl_reason keyCompromise`.";
    },
    pistas: [
      "La clave privada y su certificado comparten la clave pública. Sácala de `filtrada.key` con `openssl pkey -in filtrada.key -pubout`.",
      "Compárala con la de cada certificado, que sale con `openssl x509 -in emitidos/blog.pem -noout -pubkey`. Repásalos todos aunque ya hayas encontrado uno.",
      "Son dos. Cada uno se anula con `openssl ca -config ca.cnf -name ca -revoke … -crl_reason keyCompromise`, y la lista se publica con `-gencrl -out lista.crl`.",
    ],
    solucion: `openssl pkey -in filtrada.key -pubout > mala.pub
for c in emitidos/*.pem; do
  if [ "$(openssl x509 -in $c -noout -pubkey)" = "$(cat mala.pub)" ]; then
    echo "$c usa la clave filtrada"
    openssl ca -config ca.cnf -name ca -revoke $c -crl_reason keyCompromise
  fi
done
openssl ca -config ca.cnf -name ca -gencrl -out lista.crl`,
    final: [
      "Eran dos: `prensa` y `tour`. Alguien aprovechó la misma clave para dos webs, y con una sola filtración han caído las dos.",
      "Lo que se anula es el certificado, pero lo que se ha perdido es la clave. Por eso hay que buscar por clave y no por nombre. Y una por web, que son gratis.",
    ],
  },
  {
    id: "quien-ha-pedido-esto",
    titulo: "¿Quién ha pedido esto?",
    dificultad: 2,
    familia: "certificados",
    tema: "incidentes",
    minutos: 12,
    gancho: "Hay un certificado con tu dominio y tú no has sido.",
    historia: "Llevas la web de `casablanca.example`. En `registro` tienes lo último que se ha apuntado en los registros públicos de certificados, y en `nuestros.txt`, los números de serie de los que has pedido tú.",
    encargo: "Encuentra el certificado que vale para alguno de tus nombres y no has pedido.",
    archivos: { "nuestros.txt": `${SERIES.join("\n")}\n` },
    antes: `${raiz("ca", "CA Pública de Prueba")}
mkdir registro
${[
  ["01", "www.casablanca.example", "DNS:www.casablanca.example", SERIES[0]],
  ["02", "zapatos.example", "DNS:zapatos.example", "77B0"],
  ["03", "tienda.casablanca.example", "DNS:tienda.casablanca.example", SERIES[1]],
  ["04", "casablanca-hoteles.example", "DNS:casablanca-hoteles.example", "77B1"],
  ["05", "promos.example", "DNS:promos.example,DNS:cdn.promos.example,DNS:pagos.casablanca.example", "77B2"],
  ["06", "correo.casablanca.example", "DNS:correo.casablanca.example", SERIES[2]],
  ["07", "mi-casablanca.example", "DNS:mi-casablanca.example,DNS:www.mi-casablanca.example", "77B3"],
  ["08", "api.casablanca.example", "DNS:api.casablanca.example", SERIES[3]],
]
  .map(([a, nombre, san, serie]) => emite(`registro/${a}.pem`, { ca: "ca", nombre, ext: extWeb(san), serie }))
  .join("\n")}
rm ca.key; ${limpia}`,
    respuesta: { pregunta: "¿Cuál es su número de serie?", buenas: ["77B2", "0x77B2", "serial=77B2"] },
    pistas: [
      "Mira para qué nombres vale cada uno. El que importa no es el del sujeto, es el del SAN: `openssl x509 -in registro/01.pem -noout -serial -ext subjectAltName`.",
      "Ojo con los parecidos: `mi-casablanca.example` es otro dominio, de otra persona. Los tuyos acaban en `.casablanca.example`, con el punto.",
      "Repasa los que no están en `nuestros.txt`. Uno lleva tres nombres, y el último es tuyo.",
    ],
    solucion: `for c in registro/*.pem; do
  s=$(openssl x509 -in $c -noout -serial | cut -d= -f2)
  if openssl x509 -in $c -noout -ext subjectAltName | grep -q "DNS:[a-z]*\\.casablanca\\.example"; then
    grep -q "^$s$" nuestros.txt || echo "$c, serie $s: no es nuestro"
  fi
done`,
    final: [
      "El 77B2 dice ser de `promos.example`, pero en la lista de nombres han colado `pagos.casablanca.example`. Si solo miras el titular, no lo ves.",
      "¿Y ahora? Se pide a la CA que lo anule y se averigua cómo consiguieron demostrar que ese nombre era suyo. Casi siempre es un subdominio olvidado que apunta a un servicio que ya no usas.",
    ],
  },
  {
    id: "la-cps-dice-una-cosa",
    titulo: "La CPS dice una cosa",
    dificultad: 2,
    familia: "certificados",
    tema: "normas",
    minutos: 15,
    gancho: "Seis certificados y un documento con promesas. Uno no las cumple.",
    historia: "Te toca auditar una CA. En `cps.txt` está lo que promete cumplir al emitir certificados de web, y en `emitidos`, seis de los que ha emitido este mes.",
    encargo: "Encuentra el que incumple la CPS.",
    archivos: {
      "cps.txt": `Declaración de prácticas de certificación (extracto)

3.2  Los nombres van siempre en el SAN. Se admite más de uno.
6.1  Claves admitidas: curvas P-256 y P-384.
6.3  Un certificado de web dura como mucho 90 días.
7.1  El uso extendido es solo la autenticación del servidor (serverAuth).
7.2  Un certificado de web nunca puede firmar otros.
`,
    },
    antes: `${raiz("ca", "CA Auditada")}
mkdir emitidos
${[
  { a: "agenda", ext: extWeb("DNS:agenda.example"), dias: 90 },
  { a: "becas", ext: extWeb("DNS:becas.example,DNS:www.becas.example"), dias: 60 },
  { a: "censo", ext: extWeb("DNS:censo.example"), dias: 89, con: claveEC("h.key", "P-384") },
  { a: "deportes", ext: extWeb("DNS:deportes.example"), dias: 30 },
  { a: "empleo", ext: extWeb("DNS:empleo.example", "serverAuth, clientAuth"), dias: 90 },
  { a: "foro", ext: extWeb("DNS:foro.example,DNS:chat.foro.example"), dias: 7 },
]
  .map(({ a, ...e }) => emite(`emitidos/${a}.pem`, { ca: "ca", nombre: `${a}.example`, ...e }))
  .join("\n")}
rm ca.key; ${limpia}`,
    respuesta: { pregunta: "¿Cuál la incumple?", buenas: ["empleo", "empleo.pem", "emitidos/empleo.pem", "empleo.example"] },
    pistas: [
      "Ve punto por punto. Cada promesa de la CPS se puede mirar en el certificado con `openssl x509 -in … -noout -text`.",
      "Las duraciones y las claves están bien. Mira las extensiones: `-ext subjectAltName,basicConstraints,extendedKeyUsage`.",
      "Uno de los seis tiene dos usos en lugar de uno.",
    ],
    solucion: `for c in emitidos/*.pem; do
  echo "== $c"
  openssl x509 -in $c -noout -dates -ext subjectAltName,basicConstraints,extendedKeyUsage
  openssl x509 -in $c -noout -text | grep "ASN1 OID"
done`,
    final: [
      "`empleo` vale también para autenticar clientes, y la CPS solo admite el uso de servidor. Parece una tontería, pero ese certificado podría servir para entrar en sitios en los que nadie ha pensado.",
      "Auditar es esto: coger cada promesa y buscar la prueba. Si una promesa no se puede comprobar en ningún sitio, está mal escrita.",
    ],
  },
];
