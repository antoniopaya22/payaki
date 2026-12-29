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
    tema: "introduccion",
    minutos: 8,
    gancho: "Está cifrado con un método de hace dos mil años.",
    historia: "Has interceptado `mensaje.txt`. Cada letra se ha sustituido por la que está unas posiciones más adelante en el abecedario, siempre las mismas. No se sabe cuántas.",
    encargo: "Descifra el mensaje y averigua por dónde sale Mou.",
    archivos: { "mensaje.txt": `${cesar("LOS PERIODISTAS ESTAN EN LA PUERTA PRINCIPAL. MOU SALE POR LA COCINA A LAS NUEVE.", 11)}\n` },
    respuesta: { pregunta: "¿Por dónde sale Mou?", buenas: ["la cocina", "por la cocina", "cocina"] },
    pistas: [
      "Piensa cuántas claves distintas puede haber. Con 26 letras son muy pocas.",
      "`tr` sustituye unas letras por otras. Con `tr A-Z B-ZA < mensaje.txt` avanzas una posición. Se pueden probar todas.",
      "Un bucle con `for i in $(seq 1 25)` y el abecedario desplazado `i` posiciones muestra los 25 intentos. Solo uno se puede leer.",
    ],
    solucion: `abc=${ABC}
for i in $(seq 1 25); do
  echo "$i: $(tr A-Z "\${abc:$i}\${abc:0:$i}" < mensaje.txt)"
done`,
    final: [
      "Has descifrado el mensaje sin conocer la clave, probando todas las posibilidades. Con 25 claves es inmediato; con las de AES-256 no sería posible ni con todos los ordenadores del mundo.",
      "El método era conocido y eso no debería ser un problema. Un buen sistema de cifrado resiste aunque se sepa cómo funciona: lo único secreto es la clave.",
    ],
  },
  {
    id: "mou-no-se-fia",
    titulo: "Una negociación interceptada",
    dificultad: 1,
    familia: "cifrado",
    tema: "algoritmos",
    minutos: 10,
    gancho: "Florentino y Mou han acordado una clave, pero alguien participa en la conversación.",
    historia: "Florentino y Mou acordaron una clave con Diffie-Hellman para hablar de un fichaje, y la noticia ha aparecido en todos los periódicos. En la carpeta de cada uno está la clave pública que envió y la que recibió. En `agenda` están las del resto de personas de la oficina.",
    encargo: "Averigua quién ha interceptado la comunicación.",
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
      "Si no hay ninguna intervención, lo que recibe Mou debe ser lo que envió Florentino. Compruébalo.",
      "Para comparar los archivos, calcula sus huellas: `sha256sum florentino/* mou/*`.",
      "Las dos claves recibidas son iguales y no pertenecen a ninguno de los dos. Busca esa huella en `agenda/`.",
    ],
    solucion: "sha256sum florentino/*.pem mou/*.pem agenda/*.pem | sort",
    final: [
      "Nerea envió su clave a los dos. Cada uno cree que comparte un secreto con el otro, pero lo comparte con ella, que descifra, lee, vuelve a cifrar y reenvía los mensajes sin que lo detecten.",
      "Diffie-Hellman ha funcionado correctamente. Lo que falta es comprobar a quién pertenece la clave recibida, y para eso existen las firmas y los certificados.",
    ],
  },
  {
    id: "rsa-de-juguete",
    titulo: "RSA sin relleno",
    dificultad: 2,
    familia: "cifrado",
    tema: "algoritmos",
    minutos: 15,
    gancho: "Tienes la clave pública y un mensaje cifrado letra a letra. Es suficiente para leerlo.",
    historia: "Se ha cifrado una palabra con RSA, letra a letra y sin relleno. Cada letra se representa con su código ASCII, desde la A, que es 65, hasta la Z, que es 90. En `publica.txt` está la clave pública y en `cifrado.txt`, un número por letra.",
    encargo: "Averigua la palabra.",
    archivos: { "publica.txt": `n=${N}\ne=${E}\n`, "cifrado.txt": `${[..."REMONTADA"].map((l) => rsa(l.charCodeAt(0))).join("\n")}\n` },
    respuesta: { pregunta: "¿Qué palabra es?", buenas: ["remontada"] },
    pistas: [
      "Podrías factorizar `n`, que es pequeño, y calcular la clave privada. Existe un método más directo.",
      "La clave pública está a tu alcance y solo hay 26 mensajes posibles.",
      `Cifra cada letra: multiplica su código por sí mismo ${E} veces y quédate en cada paso con el resto de dividir entre ${N}. Después busca cada número de \`cifrado.txt\` en tu lista.`,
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
      "No has necesitado la clave privada. Como el mismo mensaje produce siempre el mismo resultado, basta con cifrar las 26 posibilidades y comparar.",
      "Por eso RSA no debe utilizarse sin relleno. OAEP añade valores aleatorios en cada cifrado, de modo que la misma letra produce resultados distintos. Además, los números reales tienen más de 600 cifras.",
    ],
  },
  {
    id: "cambia-la-clave-en-marcha",
    titulo: "Renovación de una clave de sellado",
    dificultad: 3,
    familia: "cifrado",
    tema: "claves",
    minutos: 20,
    gancho: "Hay cinco pedidos sellados con una clave comprometida, y uno se ha modificado.",
    historia: "La tienda del club sella cada pedido con HMAC para detectar modificaciones. El sello está en `pedidos/1.mac`, `pedidos/2.mac`…, y la clave, en `claves/k1.hex`. Una persona no autorizada ha tenido acceso a la clave y hay que renovarla.",
    encargo: "Crea `claves/k2.hex`, con 32 bytes aleatorios en hexadecimal, vuelve a sellar los pedidos con ella y borra `claves/k1.hex`. Si algún pedido no es de confianza, no lo selles: borra su `.mac`.",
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
      if (!/^[0-9a-f]{64}$/i.test(k2)) return "`claves/k2.hex` debe contener 32 bytes en hexadecimal, es decir, 64 cifras. Puedes generarlos con `openssl rand -hex 32`.";
      const buenos: string[] = [];
      for (const n of "12345") {
        const { texto } = await m.openssl("mac", "-digest", "SHA256", "-macopt", `hexkey:${k2}`, "-in", `pedidos/${n}.txt`, "HMAC");
        const sello = m.texto(`pedidos/${n}.mac`)?.trim().toLowerCase();
        if (sello?.includes(texto.trim().toLowerCase())) buenos.push(n);
      }
      if (buenos.includes("3")) return "Has sellado con la clave nueva un pedido que alguien había cambiado, y ahora parece auténtico. Antes de sellar, comprueba cada uno con la clave anterior.";
      if (buenos.length < 4) return buenos.length ? `Con la clave nueva son correctos ${buenos.length} pedidos. Faltan otros.` : undefined;
      if (m.texto("pedidos/3.mac") !== undefined) return "Los cuatro pedidos auténticos están sellados. Queda `pedidos/3.mac`, el sello del pedido modificado.";
      return m.texto("claves/k1.hex") === undefined || "Los pedidos son correctos. Falta retirar la clave vieja, que podría seguir utilizándose.";
    },
    pistas: [
      "Antes de hacer cambios, comprueba si los cinco sellos son correctos con la clave anterior. Todavía la necesitas para ese paso.",
      "El sello se calcula con `openssl mac -digest SHA256 -macopt hexkey:$(cat claves/k1.hex) -in pedidos/1.txt HMAC`. Compáralo con el contenido de `pedidos/1.mac`.",
      "El que no coincide es el 3. Borra su `.mac`, sella los otros cuatro con la clave nueva y elimina la anterior al final.",
    ],
    solucion: `sello() { openssl mac -digest SHA256 -macopt hexkey:$(cat claves/$1.hex) -in pedidos/$2.txt HMAC; }
openssl rand -hex 32 > claves/k2.hex
for n in 1 2 3 4 5; do
  if [ "$(sello k1 $n)" = "$(cat pedidos/$n.mac)" ]; then sello k2 $n > pedidos/$n.mac; else rm pedidos/$n.mac; echo "el sello del pedido $n no coincide"; fi
done
rm claves/k1.hex`,
    final: [
      "El pedido 3 se había modificado: 100 camisetas con destino a un trastero. Sellar los cinco sin comprobarlos habría dado validez a ese cambio.",
      "Al renovar una clave se verifica con la anterior, se sella con la nueva y, por último, se retira la antigua. Si se elimina antes, ya no es posible saber qué datos eran correctos.",
    ],
  },
  {
    id: "haz-la-lista",
    titulo: "Inventario para la transición poscuántica",
    dificultad: 2,
    familia: "cifrado",
    tema: "tendencias",
    minutos: 12,
    gancho: "Hay ocho claves públicas. Determina cuáles son vulnerables a un ordenador cuántico.",
    historia: "Te han encargado revisar `cajon`, donde hay ocho claves públicas del club. La dirección necesita saber cuáles habrá que sustituir por la llegada de los ordenadores cuánticos.",
    encargo: "Escribe en `migrar.txt` el nombre de las que hay que sustituir, una por línea y sin la extensión `.pem`.",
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
      if (sobra) return ["copias", "programas", "firmware"].includes(sobra) ? `\`${sobra}\` resiste: utiliza un algoritmo poscuántico. Compruébalo con \`openssl pkey -pubin -text\`.` : `En esa carpeta no hay ninguna clave con el nombre \`${sobra}\`.`;
      return dichas.size === caen.length || `Has incluido ${dichas.size} y todas son correctas. Falta alguna.`;
    },
    pistas: [
      "El primer paso es identificar el tipo de cada una: `openssl pkey -pubin -in cajon/vpn.pem -noout -text`.",
      "Para revisarlas todas: `for c in cajon/*; do echo $c; openssl pkey -pubin -in $c -noout -text | head -1; done`.",
      "Son vulnerables RSA y todas las curvas, incluidas X25519 y Ed25519. Resisten las que empiezan por ML o por SLH.",
    ],
    solucion: `for c in cajon/*.pem; do echo "$c: $(openssl pkey -pubin -in $c -noout -text | head -1)"; done
printf 'vpn\\nweb\\ncorreo\\nservidores\\nraiz\\n' > migrar.txt`,
    final: [
      "Hay que sustituir cinco: la RSA y todas las de curva, tanto las de 256 como las de 384 bits. Aumentar el tamaño no resuelve el problema.",
      "La prioridad es la de la VPN, porque lo que se grabe hoy podrá descifrarse cuando exista esa máquina. Las firmas, en cambio, basta con sustituirlas antes de que llegue ese momento.",
    ],
  },
];
