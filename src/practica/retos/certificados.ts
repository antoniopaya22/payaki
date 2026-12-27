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
    titulo: "La web que falla en el móvil",
    dificultad: 1,
    familia: "certificados",
    tema: "certificados",
    minutos: 12,
    gancho: "Funciona en el portátil, pero en el móvil muestra un aviso de seguridad.",
    historia: "`entradas.example` funciona en tu portátil, pero en el móvil aparece un aviso. El servidor envía el contenido de `servido.pem`, que debería ser su certificado y el de la CA que lo firmó. En `intermedias` están las tres que ha tenido esa CA.",
    encargo: "Corrige `servido.pem` para que sea válido en un equipo que solo tenga `raiz.pem`.",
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
      if (partes.length && !mismo(partes[0], m.texto("web.pem"))) return "El primero debe ser el de la web, `web.pem`, porque el servidor lo toma como propio.";
      if (partes.some((p) => mismo(p, m.texto("raiz.pem")))) return "La raíz sobra. El cliente ya la tiene y, si no la tuviera, no confiaría en la que envía el servidor.";
      return (await m.openssl("verify", "-CAfile", "raiz.pem", "-untrusted", "servido.pem", "servido.pem")).bien || undefined;
    },
    pistas: [
      "Reproduce la situación del móvil, que solo tiene la raíz: `openssl verify -CAfile raiz.pem -untrusted servido.pem servido.pem`.",
      "Las tres intermedias tienen el mismo nombre, pero claves distintas. El nombre no permite distinguirlas.",
      "Prueba `web.pem` con cada una: `for i in intermedias/*; do echo $i; openssl verify -CAfile raiz.pem -untrusted $i web.pem; done`. Después únelos con `cat`, primero el de la web.",
    ],
    solucion: `for i in intermedias/*.pem; do echo $i; openssl verify -CAfile raiz.pem -untrusted $i web.pem; done
cat web.pem intermedias/2025.pem > servido.pem
openssl verify -CAfile raiz.pem -untrusted servido.pem servido.pem`,
    final: [
      "El servidor enviaba la intermedia de 2024, pero el certificado lo firmó la de 2025. El portátil ya tenía guardada la correcta de otra visita, y por eso no mostraba ningún error.",
      "Que funcione en tu equipo no es una prueba suficiente. Comprueba siempre la configuración desde un cliente que solo tenga la raíz.",
    ],
  },
  {
    id: "el-portatil-se-fia-de-todos",
    titulo: "Una CA intrusa en el portátil",
    dificultad: 2,
    familia: "certificados",
    tema: "certificados",
    minutos: 15,
    gancho: "Alguien ha añadido su propia CA al almacén de confianza de Mou.",
    historia: "Mou instaló un programa para ver partidos gratis y, desde entonces, un tercero lee su tráfico HTTPS. En `almacen.pem` están las CA en las que confía su portátil, y en `oficial.txt`, las huellas de las que incluye el sistema de fábrica.",
    encargo: "Elimina de `almacen.pem` la CA intrusa y conserva las demás.",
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
      if (intrusa) return faltan ? "Has eliminado una de las auténticas y la intrusa sigue en el almacén. Las dos tienen el mismo nombre: mira la huella." : undefined;
      return !faltan || `La intrusa ya no está, pero ${faltan === 1 ? "falta una de las auténticas" : `faltan ${faltan} de las auténticas`}. Pulsa «Empezar de cero» para recuperar el almacén.`;
    },
    pistas: [
      "En `almacen.pem` hay seis certificados y en `oficial.txt`, cinco huellas. Necesitas calcular la huella de cada certificado.",
      "Separa el almacén: `awk '/BEGIN/{n++; f=\"ca\" n \".pem\"} {print > f}' almacen.pem`. Después calcula la huella de cada parte con `openssl x509 -in ca1.pem -noout -subject -fingerprint -sha256`.",
      "Hay dos con el nombre «Raíz Global». Busca cada huella en `oficial.txt` con `grep`, conserva los certificados que aparezcan y vuelve a unirlos en `almacen.pem`.",
    ],
    solucion: `awk '/BEGIN/{n++; f="ca" n ".pem"} {print > f}' almacen.pem
rm almacen.pem
for c in ca?.pem; do
  h=$(openssl x509 -in $c -noout -fingerprint -sha256 | cut -d= -f2)
  if grep -q "$h" oficial.txt; then cat $c >> almacen.pem; else echo "$c no es oficial"; fi
done`,
    final: [
      "La CA intrusa tenía el mismo nombre que una auténtica. Con ella en el almacén, su propietario puede crear un certificado para cualquier banco y el portátil lo aceptará.",
      "El almacén es la base de la confianza. Quien pueda añadir una raíz en un equipo puede suplantar cualquier web sin que el navegador muestre ningún aviso.",
    ],
  },
  {
    id: "siete-certificados-revueltos",
    titulo: "Reconstruye la cadena",
    dificultad: 3,
    familia: "certificados",
    tema: "certificados",
    minutos: 20,
    gancho: "Siete certificados sin identificar. Encuentra los que forman la cadena.",
    historia: "En `cajon` hay siete certificados identificados solo con un número. Uno corresponde a la web `tour.example` y otros son necesarios para llegar hasta `confianza.pem`, la única raíz en la que confías. También hay certificados de otras cadenas.",
    encargo: "Guarda en `cadena.pem` lo que debería enviar el servidor: el certificado de la web, el de su emisor, el del emisor de este y así sucesivamente, sin la raíz y sin ninguno innecesario.",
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
      if (partes.some((p) => mismo(p, m.texto("confianza.pem")))) return "La raíz sobra: el cliente ya la tiene.";
      if (orden[0] === "3") return "El titular de ese primer certificado es `tour.example`, pero no es válido para esa web. Consulta los nombres del SAN.";
      if (orden[0] !== "6") return "El primero debe ser el de la web.";
      const { bien } = await m.openssl("verify", "-CAfile", "confianza.pem", "-untrusted", "cadena.pem", "cadena.pem");
      if (!bien) return "El de la web es correcto, pero con los siguientes no se llega a `confianza.pem`.";
      return orden.join("") === "652" || (orden.length > 3 ? "La cadena es válida, pero incluye certificados que no hacen falta." : "Los certificados son los correctos, pero no están en orden: a cada uno lo firma el siguiente.");
    },
    pistas: [
      "Identifica cada certificado: `for i in 1 2 3 4 5 6 7; do echo $i; openssl x509 -in cajon/$i.pem -noout -subject -issuer; done`.",
      "Hay nombres repetidos, así que no son suficientes. Consulta también los nombres DNS y los identificadores de clave con `-ext subjectAltName,subjectKeyIdentifier,authorityKeyIdentifier`.",
      "El de la web es el 6. El `authorityKeyIdentifier` de cada certificado coincide con el `subjectKeyIdentifier` de su emisor: sigue esa relación hasta la raíz.",
    ],
    solucion: `for i in 1 2 3 4 5 6 7; do echo "== $i"; openssl x509 -in cajon/$i.pem -noout -subject -issuer -ext subjectAltName,subjectKeyIdentifier,authorityKeyIdentifier; done
cat cajon/6.pem cajon/5.pem cajon/2.pem > cadena.pem
openssl verify -show_chain -CAfile confianza.pem -untrusted cadena.pem cadena.pem`,
    final: [
      "La cadena es 6, 5 y 2. Había otra «Emisora de Visitas» y otra «Intermedia de Política» con claves distintas. Es una situación habitual, porque una CA suele conservar el nombre al cambiar de clave.",
      "Al validar una cadena no influyen los nombres de los archivos: se busca quién ha firmado cada certificado. El identificador de clave facilita esa búsqueda.",
    ],
  },
  {
    id: "lo-renovamos-y-sigue-caducando",
    titulo: "Un certificado renovado que no se aplica",
    dificultad: 1,
    familia: "certificados",
    tema: "incidentes",
    minutos: 12,
    gancho: "La renovación se completó, pero el aviso indica que quedan tres días.",
    historia: "El sistema de supervisión avisa de que a una de las tres webs del club le quedan tres días. Su responsable asegura que ya la renovó, y el certificado nuevo está en la carpeta. La configuración de cada web está en `sitios` y los certificados, en `certs`.",
    encargo: "Localiza la web y corrige su configuración, de modo que el servidor pueda arrancar.",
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
      if (!c || !k) return conf.includes("certs/museo.pem") ? undefined : "En `sitios/museo.conf` se indica un archivo que no existe o que no es el adecuado.";
      if (!c.nombres.includes("museo.example")) return `\`${cert}\` no es de \`museo.example\`.`;
      if (!(await duraAlMenos(m, cert, 30))) return c.publica === k.publica ? undefined : "Has cambiado la clave, pero el certificado sigue siendo el anterior.";
      return c.publica === k.publica || "El certificado ya es el nuevo, pero la clave es la anterior. El servidor no arrancará, porque deben corresponderse.";
    },
    pistas: [
      "Consulta cuánto le queda a cada certificado: `for c in certs/*.pem; do echo $c; openssl x509 -in $c -noout -enddate; done`.",
      "El certificado nuevo del museo existe. Comprueba en `sitios/museo.conf` si se está utilizando.",
      "Al renovar se generó también otra clave. Cambia las dos líneas, con `nano sitios/museo.conf` o con `sed -i 's/museo\\./museo-2027./' …`, sin modificar `server_name`.",
    ],
    solucion: `for c in certs/*.pem; do echo "$c $(openssl x509 -in $c -noout -enddate)"; done
sed -i 's#certs/museo\\.#certs/museo-2027.#' sitios/museo.conf
cat sitios/museo.conf`,
    final: [
      "Se renovó el archivo, pero no se actualizó la configuración del servidor. Es un fallo muy frecuente: el certificado nuevo está en el disco y el anterior sigue en uso.",
      "Conviene supervisar el certificado que está sirviendo la web, no el que hay en la carpeta. Al renovarlo, cambia también la clave.",
    ],
  },
  {
    id: "han-copiado-una-clave",
    titulo: "Una clave publicada en internet",
    dificultad: 3,
    familia: "certificados",
    tema: "incidentes",
    minutos: 20,
    gancho: "Una clave privada del club está en un repositorio público.",
    historia: "Alguien ha subido `filtrada.key` a un repositorio público. Pertenece a alguna de las webs del club, pero no se sabe a cuál. Los certificados emitidos están en `emitidos`, y la CA se gestiona con `ca.cnf`, cuya sección se llama `ca`.",
    encargo: "Revoca todos los certificados que utilicen esa clave, con el motivo `keyCompromise`, y publica la lista de revocación en `lista.crl`. Los demás deben seguir siendo válidos.",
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
      if (inocente) return `Has revocado \`${inocente}\`, que no está afectado: su clave es otra.`;
      if (!caidas.length) return "La lista es correcta, pero está vacía. Primero se revoca y después se publica.";
      if (caidas.length < 2) return `\`${caidas[0]}\` ya está revocado, pero no era el único que utilizaba esa clave.`;
      return (texto.match(/Key Compromise/g)?.length ?? 0) >= 2 || "Están los dos, pero falta el motivo. `keyCompromise` indica que tampoco se puede confiar en lo firmado con anterioridad. Reinicia el reto y añade `-crl_reason keyCompromise`.";
    },
    pistas: [
      "La clave privada y su certificado comparten la clave pública. Obtenla de `filtrada.key` con `openssl pkey -in filtrada.key -pubout`.",
      "Compárala con la de cada certificado, que se obtiene con `openssl x509 -in emitidos/blog.pem -noout -pubkey`. Revísalos todos aunque ya hayas encontrado uno.",
      "Son dos. Cada uno se revoca con `openssl ca -config ca.cnf -name ca -revoke … -crl_reason keyCompromise`, y la lista se publica con `-gencrl -out lista.crl`.",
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
      "Eran dos: `prensa` y `tour`. Se había utilizado la misma clave en dos webs y una sola filtración ha afectado a ambas.",
      "Se revoca el certificado, pero lo que se ha comprometido es la clave. Por eso la búsqueda debe hacerse por clave y no por nombre. Lo recomendable es utilizar una distinta en cada web.",
    ],
  },
  {
    id: "quien-ha-pedido-esto",
    titulo: "Un certificado que nadie solicitó",
    dificultad: 2,
    familia: "certificados",
    tema: "incidentes",
    minutos: 12,
    gancho: "Existe un certificado para tu dominio y no lo has solicitado.",
    historia: "Administras la web `casablanca.example`. En `registro` están las últimas entradas de los registros públicos de certificados, y en `nuestros.txt`, los números de serie de los que has solicitado.",
    encargo: "Localiza el certificado que es válido para alguno de tus nombres y no has solicitado.",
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
      "Consulta para qué nombres es válido cada uno. El dato relevante es el SAN, no el sujeto: `openssl x509 -in registro/01.pem -noout -serial -ext subjectAltName`.",
      "Hay dominios similares: `mi-casablanca.example` pertenece a otra persona. Los tuyos terminan en `.casablanca.example`, con el punto.",
      "Revisa los que no están en `nuestros.txt`. Uno incluye tres nombres, y el último es tuyo.",
    ],
    solucion: `for c in registro/*.pem; do
  s=$(openssl x509 -in $c -noout -serial | cut -d= -f2)
  if openssl x509 -in $c -noout -ext subjectAltName | grep -q "DNS:[a-z]*\\.casablanca\\.example"; then
    grep -q "^$s$" nuestros.txt || echo "$c, serie $s: no es nuestro"
  fi
done`,
    final: [
      "El 77B2 figura a nombre de `promos.example`, pero su lista de nombres incluye `pagos.casablanca.example`. Si solo se consulta el titular, no se detecta.",
      "El siguiente paso es solicitar a la CA que lo revoque y averiguar cómo se acreditó el control de ese nombre. La causa más habitual es un subdominio que apunta a un servicio que ya no se utiliza.",
    ],
  },
  {
    id: "la-cps-dice-una-cosa",
    titulo: "Auditoría de una CPS",
    dificultad: 2,
    familia: "certificados",
    tema: "normas",
    minutos: 15,
    gancho: "Seis certificados y una declaración de prácticas. Uno la incumple.",
    historia: "Tienes que auditar una CA. En `cps.txt` están los requisitos que se compromete a cumplir al emitir certificados de web, y en `emitidos`, seis de los que ha emitido este mes.",
    encargo: "Localiza el que incumple la CPS.",
    archivos: {
      "cps.txt": `Declaración de prácticas de certificación (extracto)

3.2  Los nombres se incluyen siempre en el SAN. Se admite más de uno.
6.1  Claves admitidas: curvas P-256 y P-384.
6.3  La validez máxima de un certificado de web es de 90 días.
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
      "Revisa los requisitos uno a uno. Todos se pueden comprobar en el certificado con `openssl x509 -in … -noout -text`.",
      "Las duraciones y las claves son correctas. Consulta las extensiones: `-ext subjectAltName,basicConstraints,extendedKeyUsage`.",
      "Uno de los seis tiene dos usos en lugar de uno.",
    ],
    solucion: `for c in emitidos/*.pem; do
  echo "== $c"
  openssl x509 -in $c -noout -dates -ext subjectAltName,basicConstraints,extendedKeyUsage
  openssl x509 -in $c -noout -text | grep "ASN1 OID"
done`,
    final: [
      "`empleo` es válido también para autenticar clientes, y la CPS solo admite el uso de servidor. Ese certificado podría dar acceso a sistemas para los que no se había previsto.",
      "Una auditoría consiste en contrastar cada requisito con su evidencia. Si un requisito no se puede comprobar, está mal redactado.",
    ],
  },
];
