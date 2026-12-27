import type { Reto } from "../reto.ts";

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const cesar = (texto: string, salto: number) => texto.replace(/[A-Z]/g, (l) => ABC[(ABC.indexOf(l) + salto) % 26]);
/** RSA de libro, letra a letra, con números que caben en una calculadora */
const [N, E] = [4189, 17];
const rsa = (m: number) => Array.from({ length: E }).reduce<number>((r) => (r * m) % N, 1);
const EQUIPO = ["carla", "hugo", "mallory", "nerea", "sara"];

export const cifrado: Reto[] = [
  {
    id: "mensaje-interceptado",
    titulo: "Un mensaje interceptado",
    dificultad: 1,
    familia: "cifrado",
    tema: "mensaje",
    minutos: 8,
    gancho: "Lo ha cifrado alguien con prisa y un método de hace dos mil años.",
    historia: "Ha caído en tus manos `mensaje.txt`. Quien lo escribió cambió cada letra por otra que está unos puestos más adelante en el abecedario, siempre los mismos. No sabemos cuántos.",
    encargo: "Léelo y averigua por dónde sale Mou.",
    archivos: { "mensaje.txt": `${cesar("LOS PERIODISTAS ESTAN EN LA PUERTA PRINCIPAL. MOU SALE POR LA COCINA A LAS NUEVE.", 11)}\n` },
    respuesta: { pregunta: "¿Por dónde sale Mou?", buenas: ["la cocina", "por la cocina", "cocina"] },
    pistas: [
      "Piensa en cuántas claves distintas puede haber. Con 26 letras, son poquísimas.",
      "`tr` cambia unas letras por otras. Con `tr A-Z B-ZA < mensaje.txt` avanzas una posición. ¿Y si las pruebas todas?",
      "Un bucle con `for i in $(seq 1 25)` y las letras giradas `i` puestos te enseña los 25 intentos. Solo uno se entiende.",
    ],
    solucion: `abc=${ABC}
for i in $(seq 1 25); do
  echo "$i: $(tr A-Z "\${abc:$i}\${abc:0:$i}" < mensaje.txt)"
done`,
    final: [
      "Has roto el cifrado sin saber la clave, probándolas todas. Con 25 claves lo hace cualquiera en un minuto. Con las de AES-256 no te daría tiempo ni con todos los ordenadores del mundo.",
      "Fíjate en que el método era público, te lo he contado yo. Un cifrado bueno tiene que aguantar aunque se sepa cómo funciona: lo único secreto es la clave.",
    ],
  },
  {
    id: "mou-no-se-fia",
    titulo: "Mou no se fía",
    dificultad: 1,
    familia: "cifrado",
    tema: "algoritmos",
    minutos: 10,
    gancho: "Florentino y Mou acuerdan una clave. Hay alguien más en la conversación.",
    historia: "Florentino y Mou han acordado una clave con Diffie-Hellman para hablar de un fichaje. El fichaje ha salido en todos los periódicos. En la carpeta de cada uno está la clave pública que envió y la que recibió, y en `agenda` tienes las de la gente que andaba por la oficina.",
    encargo: "Averigua quién se ha puesto en medio.",
    antes: `mkdir florentino mou agenda
for p in florentino mou ${EQUIPO.join(" ")}; do
  openssl genpkey -algorithm X25519 -out k.key
  openssl pkey -in k.key -pubout -out agenda/$p.pem
done
rm k.key
mv agenda/florentino.pem florentino/enviada.pem
mv agenda/mou.pem mou/enviada.pem
cp agenda/nerea.pem florentino/recibida.pem
cp agenda/nerea.pem mou/recibida.pem`,
    respuesta: { pregunta: "¿Quién está en medio?", buenas: ["nerea"] },
    pistas: [
      "Si nadie toca nada, lo que recibe Mou tiene que ser lo que envió Florentino. Mira si es así.",
      "Para comparar archivos rápido, saca su huella: `sha256sum florentino/* mou/*`.",
      "Las dos claves recibidas son la misma, y no es de ninguno de los dos. Busca esa huella en `agenda/`.",
    ],
    solucion: "sha256sum florentino/*.pem mou/*.pem agenda/*.pem | sort",
    final: [
      "Nerea les dio su clave a los dos. Cada uno cree que tiene un secreto con el otro, y en realidad lo tiene con ella: descifra, lee, vuelve a cifrar y lo reenvía. Ni se enteran.",
      "Ojo, porque Diffie-Hellman ha funcionado perfectamente. Lo que falta es comprobar de quién es la clave que te llega, y para eso están las firmas y los certificados.",
    ],
  },
  {
    id: "rsa-de-juguete",
    titulo: "Rompe el RSA de juguete",
    dificultad: 2,
    familia: "cifrado",
    tema: "algoritmos",
    minutos: 15,
    gancho: "Tienes la clave pública y el mensaje cifrado letra a letra. Con eso sobra.",
    historia: "Alguien ha cifrado una palabra con RSA, letra a letra y sin relleno. Cada letra es su código ASCII, de la A, que es 65, a la Z, que es 90. En `publica.txt` está la clave pública y en `cifrado.txt`, un número por letra.",
    encargo: "Averigua la palabra.",
    archivos: { "publica.txt": `n=${N}\ne=${E}\n`, "cifrado.txt": `${[..."REMONTADA"].map((l) => rsa(l.charCodeAt(0))).join("\n")}\n` },
    respuesta: { pregunta: "¿Qué palabra es?", buenas: ["remontada"] },
    pistas: [
      "Podrías factorizar `n`, que es pequeño, y sacar la clave privada. Pero hay un camino más corto y no hace falta romper nada.",
      "La clave pública la tiene todo el mundo, tú también. Y solo hay 26 mensajes posibles.",
      `Cifra tú cada letra: multiplica su código por sí mismo ${E} veces, quedándote siempre con el resto de dividir entre ${N}. Luego busca cada número de \`cifrado.txt\` en tu lista.`,
    ],
    solucion: `for c in $(cat cifrado.txt); do
  for m in $(seq 65 90); do
    r=1
    for i in $(seq 1 ${E}); do r=$(( r * m % ${N} )); done
    [ $r -eq $c ] && printf "\\\\x$(printf %x $m)"
  done
done
echo`,
    final: [
      "No has necesitado la clave privada para nada. Como el mismo mensaje da siempre el mismo resultado, basta con cifrar las 26 posibilidades y comparar.",
      "Por eso RSA no se usa nunca a pelo. El relleno OAEP mete azar en cada cifrado, y así la misma letra sale distinta cada vez. Y de paso, los números de verdad tienen más de 600 cifras.",
    ],
  },
  {
    id: "cambia-la-clave-en-marcha",
    titulo: "Cambia la clave con todo en marcha",
    dificultad: 3,
    familia: "cifrado",
    tema: "algoritmos",
    minutos: 20,
    gancho: "Hay cinco pedidos sellados con una clave que ya no vale. Y uno huele raro.",
    historia: "Una tienda sella cada pedido con HMAC para que nadie lo cambie. El sello está en `pedidos/1.mac`, `pedidos/2.mac`…, y la clave, en `claves/k1.hex`. Esa clave la ha visto quien no debía y hay que cambiarla.",
    encargo: "Crea `claves/k2.hex`, con 32 bytes al azar en hexadecimal, vuelve a sellar los pedidos con ella y borra `claves/k1.hex`. Si hay algún pedido que no sea de fiar, no lo selles: borra su `.mac`.",
    antes: `mkdir pedidos claves
openssl rand -hex 32 > claves/k1.hex
printf 'pedido 1\\n12 bufandas\\nenviar a Chamartín\\n' > pedidos/1.txt
printf 'pedido 2\\n3 balones\\nenviar a Vallecas\\n' > pedidos/2.txt
printf 'pedido 3\\n1 camiseta\\nenviar a Getafe\\n' > pedidos/3.txt
printf 'pedido 4\\n40 banderines\\nenviar a Alcorcón\\n' > pedidos/4.txt
printf 'pedido 5\\n2 silbatos\\nenviar a Leganés\\n' > pedidos/5.txt
for n in 1 2 3 4 5; do
  openssl mac -digest SHA256 -macopt hexkey:$(cat claves/k1.hex) -in pedidos/$n.txt HMAC > pedidos/$n.mac
done
printf 'pedido 3\\n100 camisetas\\nenviar a un trastero de Getafe\\n' > pedidos/3.txt`,
    async comprueba(m) {
      const k2 = m.texto("claves/k2.hex")?.trim();
      if (k2 === undefined) return;
      if (!/^[0-9a-f]{64}$/i.test(k2)) return "`claves/k2.hex` tiene que llevar 32 bytes en hexadecimal, o sea, 64 cifras. Prueba con `openssl rand -hex 32`.";
      const buenos: string[] = [];
      for (const n of "12345") {
        const { texto } = await m.openssl("mac", "-digest", "SHA256", "-macopt", `hexkey:${k2}`, "-in", `pedidos/${n}.txt`, "HMAC");
        const sello = m.texto(`pedidos/${n}.mac`)?.trim().toLowerCase();
        if (sello?.includes(texto.trim().toLowerCase())) buenos.push(n);
      }
      if (buenos.includes("3")) return "Has sellado con la clave nueva un pedido que alguien había cambiado. Ahora parece bueno. Antes de sellar, comprueba cada uno con la clave vieja.";
      if (buenos.length < 4) return buenos.length ? `Con la clave nueva cuadran ${buenos.length} pedidos. Faltan otros.` : undefined;
      if (m.texto("pedidos/3.mac") !== undefined) return "Los cuatro buenos ya están. Queda `pedidos/3.mac`, el sello del pedido que no cuadra.";
      return m.texto("claves/k1.hex") === undefined || "Los pedidos están bien. Falta retirar la clave vieja: mientras siga ahí, alguien la usará.";
    },
    pistas: [
      "Antes de tocar nada, comprueba si los cinco sellos cuadran con la clave vieja. Para eso todavía la necesitas.",
      "El sello se calcula con `openssl mac -digest SHA256 -macopt hexkey:$(cat claves/k1.hex) -in pedidos/1.txt HMAC`. Compáralo con lo que hay en `pedidos/1.mac`.",
      "El que no cuadra es el 3. Bórrale el `.mac`, sella los otros cuatro con la clave nueva y deja para el final borrar la vieja.",
    ],
    solucion: `sello() { openssl mac -digest SHA256 -macopt hexkey:$(cat claves/$1.hex) -in pedidos/$2.txt HMAC; }
openssl rand -hex 32 > claves/k2.hex
for n in 1 2 3 4 5; do
  if [ "$(sello k1 $n)" = "$(cat pedidos/$n.mac)" ]; then sello k2 $n > pedidos/$n.mac; else rm pedidos/$n.mac; echo "el $n no cuadra"; fi
done
rm claves/k1.hex`,
    final: [
      "El pedido 3 lo había cambiado alguien: 100 camisetas a un trastero. Si sellas los cinco del tirón, le das el visto bueno tú.",
      "Al cambiar una clave se comprueba con la vieja, se sella con la nueva y solo entonces se retira la vieja. Si la borras antes, pierdes la forma de saber qué era bueno.",
    ],
  },
  {
    id: "haz-la-lista",
    titulo: "Haz la lista antes de que llegue",
    dificultad: 2,
    familia: "cifrado",
    tema: "futuro",
    minutos: 12,
    gancho: "Ocho claves en un cajón. ¿Cuáles caen con un ordenador cuántico?",
    historia: "Te han dejado al cargo de `cajon`, donde hay ocho claves públicas de una empresa. Dirección quiere saber cuáles habrá que cambiar por culpa de los ordenadores cuánticos.",
    encargo: "Escribe en `migrar.txt` el nombre de las que hay que cambiar, una por línea y sin el `.pem`.",
    antes: `mkdir cajon
g() { openssl genpkey -out k.key "$@"; openssl pkey -in k.key -pubout -out cajon/$n.pem; }
n=vpn; g -algorithm X25519
n=web; g -algorithm EC -pkeyopt ec_paramgen_curve:P-256
n=copias; g -algorithm ML-KEM-768
n=programas; g -algorithm ML-DSA-65
n=correo; g -algorithm RSA -pkeyopt rsa_keygen_bits:2048
n=servidores; g -algorithm ED25519
n=raiz; g -algorithm EC -pkeyopt ec_paramgen_curve:P-384
n=firmware; g -algorithm SLH-DSA-SHA2-128s
rm k.key`,
    async comprueba(m) {
      const lista = m.texto("migrar.txt");
      if (lista === undefined) return;
      const dichas = new Set(lista.toLowerCase().split(/[\s,]+/).map((n) => n.replace(/^.*\//, "").replace(/\.pem$/, "")).filter(Boolean));
      const caen = ["vpn", "web", "correo", "servidores", "raiz"];
      const sobra = [...dichas].find((n) => !caen.includes(n));
      if (sobra) return ["copias", "programas", "firmware"].includes(sobra) ? `\`${sobra}\` aguanta: usa un algoritmo pensado para eso. Mira qué dice \`openssl pkey -pubin -text\`.` : `En el cajón no hay ninguna clave que se llame \`${sobra}\`.`;
      return dichas.size === caen.length || `Llevas ${dichas.size}, y todas están bien. Falta alguna.`;
    },
    pistas: [
      "Lo primero es saber de qué tipo es cada una: `openssl pkey -pubin -in cajon/vpn.pem -noout -text`.",
      "Con todas a la vez: `for c in cajon/*; do echo $c; openssl pkey -pubin -in $c -noout -text | head -1; done`.",
      "RSA y todas las curvas caen, también las modernas como X25519 y Ed25519. Aguantan las que empiezan por ML o por SLH.",
    ],
    solucion: `for c in cajon/*.pem; do echo "$c: $(openssl pkey -pubin -in $c -noout -text | head -1)"; done
printf 'vpn\\nweb\\ncorreo\\nservidores\\nraiz\\n' > migrar.txt`,
    final: [
      "Caen cinco: RSA y todas las curvas, da igual que sean de 256 o de 384 bits. Hacer la clave más grande no arregla nada.",
      "¿Y por cuál empezarías? Por la de la VPN. Lo que se grabe hoy se podrá leer cuando exista esa máquina. Una firma, en cambio, solo hay que cambiarla antes de que llegue.",
    ],
  },
];
