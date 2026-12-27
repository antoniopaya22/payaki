import type { Laboratorio } from "../laboratorio.ts";

const emite = (n: number, ca: string, dns: string, donde = `registro/${n}`) =>
  `openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout k.key -subj "/O=${ca}/CN=${dns}" -addext "subjectAltName=DNS:${dns}" -days 90 -out ${donde}.pem`;

export const unCertificadoQueNoPediste: Laboratorio = {
  id: "un-certificado-que-no-pediste",
  titulo: "Detecta un certificado no autorizado",
  remate: "no autorizado",
  resumen: "Supervisa un registro público de certificados y comprueba que no se ha alterado.",
  minutos: 15,
  intro: "Las CA públicas inscriben lo que emiten en registros que cualquiera puede consultar: es el sistema Certificate Transparency. Administras `lumbre.example` y tu único proveedor es CA Norte. En `registro/` hay cuatro certificados.",
  archivos: {
    "arbol.sh": `# Huellas de un árbol de Merkle, el que usan los registros públicos.
# Uso: bash arbol.sh hoja CERTIFICADO
#      bash arbol.sh nodo HUELLA_IZQUIERDA HUELLA_DERECHA
if [ "$1" = hoja ]; then
  datos="00$(openssl x509 -in "$2" -outform DER | xxd -p | tr -d '\\n')"
else
  datos="01$2$3"
fi
printf '%s' "$datos" | xxd -r -p | openssl dgst -sha256 -r | cut -c1-64
`,
  },
  antes: `mkdir registro
${emite(0, "CA Norte", "tienda.lumbre.example")}
${emite(1, "CA Norte", "blog.encina.example")}
${emite(2, "CA Sur", "acceso.lumbre.example")}
${emite(3, "CA Norte", "www.lumbre.example")}
${emite(9, "CA Norte", "blog.encina.example", "otro")}
for i in 0 1 2 3; do bash arbol.sh hoja registro/$i.pem > h$i; done
bash arbol.sh nodo $(cat h0) $(cat h1) > izquierda.txt
cp h3 vecina.txt
bash arbol.sh nodo $(cat izquierda.txt) $(bash arbol.sh nodo $(cat h2) $(cat h3)) > raiz.txt
openssl genpkey -algorithm ED25519 -out registro.key
openssl pkey -in registro.key -pubout -out registro.pub
openssl pkeyutl -sign -rawin -inkey registro.key -in raiz.txt -out raiz.sig
rm h0 h1 h2 h3 k.key registro.key`,
  pasos: [
    {
      titulo: "Supervisa tu dominio",
      texto: "Lista el nombre y el emisor de cada certificado de `registro/` y localiza el que no has solicitado.",
      orden: 'for c in registro/*.pem; do echo "$c $(openssl x509 -in $c -noout -subject -issuer | tr \'\\n\' \' \')"; done',
      partes: [["-subject -issuer", "para quién es y quién dice haberlo firmado"]],
      comprueba: async (m) => (/acceso\.lumbre\.example/.test(m.salida) && /CA Sur/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Cuál es el sospechoso?",
      texto: "Tu empresa solo trabaja con CA Norte.",
      opciones: [
        { texto: "registro/2.pem, para acceso.lumbre.example", bien: true, porque: "Es de tu dominio, pero lo ha emitido CA Sur. Lo primero es solicitar a esa CA que lo revoque y averiguar cómo se acreditó el control del dominio." },
        { texto: "registro/1.pem, para blog.encina.example", porque: "Ese dominio no es tuyo. Su supervisión corresponde a su titular." },
        { texto: "registro/0.pem, para tienda.lumbre.example", porque: "Es de tu dominio y lo ha emitido CA Norte, con la que trabajas." },
      ],
    },
    {
      titulo: "Calcula la huella del sospechoso",
      texto: "El registro ordena los certificados en un árbol de huellas. Calcula con `arbol.sh` la hoja de `registro/2.pem` y guárdala en `hoja.txt`.",
      orden: "bash arbol.sh hoja registro/2.pem > hoja.txt",
      partes: [["hoja", "la huella de un cero seguido del certificado. Los nodos empiezan por uno, para que nadie haga pasar un nodo por una hoja"]],
      async comprueba(m) {
        const hoja = m.texto("hoja.txt")?.trim();
        if (hoja === undefined) return;
        if (!/^[0-9a-f]{64}$/.test(hoja)) return "`hoja.txt` tiene que llevar solo una huella de 64 cifras.";
        return hoja !== m.texto("vecina.txt")?.trim() || "Esa es la huella de `registro/3.pem`.";
      },
    },
    {
      titulo: "Comprueba que está en el registro",
      texto: "No es necesario descargar todo el registro. Con dos huellas, `vecina.txt` e `izquierda.txt`, puedes calcular la raíz a partir de tu hoja. El resultado debe coincidir con `raiz.txt`.",
      orden: `nodo=$(bash arbol.sh nodo $(cat hoja.txt) $(cat vecina.txt))
bash arbol.sh nodo $(cat izquierda.txt) $nodo
cat raiz.txt`,
      partes: [
        ["vecina.txt", "la huella del certificado contiguo, el 3"],
        ["izquierda.txt", "la huella que resume los certificados 0 y 1"],
      ],
      comprueba: async (m) => {
        if (!/arbol\.sh/.test(m.orden) || !/[0-9a-f]{64}/.test(m.salida)) return;
        const raiz = m.texto("raiz.txt")!.trim();
        return m.salida.replace(raiz, "").includes(raiz) || (m.salida.includes(raiz) && !/cat raiz/.test(m.orden)) || "El resultado no coincide con la raíz. El orden es importante: primero la hoja y después la vecina; luego, la izquierda y después el nodo que has calculado.";
      },
    },
    {
      titulo: "Comprueba quién firma la raíz",
      texto: "El registro firma la raíz del árbol. Comprueba `raiz.sig` con su clave pública, `registro.pub`.",
      orden: "openssl pkeyutl -verify -rawin -pubin -inkey registro.pub -in raiz.txt -sigfile raiz.sig",
      comprueba: async (m) => (/Verified Successfully/i.test(m.salida) && /raiz\.txt/.test(m.orden)) || undefined,
    },
    {
      titulo: "Intenta alterar el registro",
      texto: "Actúa como un registro que quiere ocultar el certificado 2: sustitúyelo por `otro.pem`, vuelve a calcular la raíz y compárala con la firmada.",
      orden: `hoja=$(bash arbol.sh hoja otro.pem)
nodo=$(bash arbol.sh nodo $hoja $(cat vecina.txt))
bash arbol.sh nodo $(cat izquierda.txt) $nodo
cat raiz.txt`,
      async comprueba(m) {
        if (!/otro\.pem|registro\/2\.pem/.test(m.orden)) return;
        const raiz = m.texto("raiz.txt")!.trim();
        return (m.salida.match(/[0-9a-f]{64}/g) ?? []).some((h) => h !== raiz) || undefined;
      },
    },
    {
      titulo: "¿Es fiable por estar en el registro?",
      texto: "El navegador exige que los certificados públicos aparezcan en estos registros.",
      opciones: [
        { texto: "No: solo significa que se puede consultar", bien: true, porque: "El registro inscribe todo lo que recibe, también lo fraudulento. No impide una emisión indebida, pero evita que se pueda ocultar." },
        { texto: "Sí: el registro comprueba quién es el dueño del dominio", porque: "Eso lo comprueba la CA antes de emitir. El registro no realiza ninguna verificación." },
        { texto: "Sí: si fuera falso, no estaría firmado", porque: "Está firmado por una CA auténtica, que cometió un error o fue engañada." },
      ],
    },
    {
      titulo: "¿Y si el registro muestra un árbol distinto a cada uno?",
      texto: "El titular del dominio recibe uno sin el certificado falso, y la víctima, otro que sí lo incluye.",
      opciones: [
        { texto: "Se detecta al comparar las raíces firmadas que reciben distintos supervisores", bien: true, porque: "Habría dos raíces incompatibles firmadas por el mismo registro, lo que constituye una prueba de la manipulación." },
        { texto: "Es imposible, porque la raíz va firmada", porque: "El registro puede firmar dos raíces distintas: técnicamente nada lo impide." },
        { texto: "Se detecta porque el certificado falso caduca antes", porque: "La fecha no tiene nada que ver con lo que muestra el registro." },
      ],
    },
  ],
};
