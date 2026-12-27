import type { Laboratorio, Mesa } from "../laboratorio.ts";

const OAEP = "-pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256";
const PSS = "-sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:digest";
const voto = async (m: Mesa, nombre: string) => (await m.openssl("pkeyutl", "-decrypt", "-inkey", "jurado.key", ...OAEP.split(" "), "-in", nombre)).texto.trim();

export const adivinaElVoto: Laboratorio = {
  id: "adivina-el-voto",
  titulo: "Descubre un voto cifrado",
  remate: "cifrado",
  resumen: "Averigua el contenido de un mensaje cifrado con RSA usando solo la clave pública y corrige el fallo.",
  minutos: 12,
  intro: "Cinco árboles compiten por un premio: tilo, olmo, sauce, fresno y haya. Los votos llegan cifrados con la clave pública del jurado. Has interceptado uno, `interceptado.enc`, y no tienes la clave privada.",
  archivos: {
    "papeleta.sh": `# Escribe una papeleta como las del concurso: ceros delante hasta llenar 256 bytes.
# Uso: bash papeleta.sh ÁRBOL > ARCHIVO
voto="VOTO: $1"
printf '%0*d' $(( 512 - 2 * \${#voto} )) 0 | xxd -r -p
printf '%s' "$voto"
`,
  },
  antes: `openssl genpkey -quiet -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out jurado.key
openssl pkey -in jurado.key -pubout -out jurado.pub
bash papeleta.sh sauce > p.bin
openssl pkeyutl -encrypt -pubin -inkey jurado.pub -pkeyopt rsa_padding_mode:none -in p.bin -out interceptado.enc
rm p.bin`,
  pasos: [
    {
      titulo: "Examina la clave pública",
      texto: "Es la única información de la que dispones, igual que cualquier votante. Muestra el contenido de `jurado.pub`.",
      orden: "openssl pkey -pubin -in jurado.pub -noout -text",
      partes: [
        ["Modulus", "el número n, producto de dos primos que solo conoce el jurado"],
        ["Exponent", "el número e. Cifrar es elevar el mensaje a e y quedarse con el resto al dividir entre n"],
      ],
      comprueba: async (m) => (/Modulus/.test(m.salida) && /Exponent/.test(m.salida)) || undefined,
    },
    {
      titulo: "Descubre el voto",
      texto: "Solo hay cinco votos posibles. Cifra cada uno con la clave pública y compáralo con `interceptado.enc`. `papeleta.sh` genera papeletas con el mismo formato que las del concurso.",
      orden: `for arbol in tilo olmo sauce fresno haya; do
  bash papeleta.sh $arbol > prueba.bin
  openssl pkeyutl -encrypt -pubin -inkey jurado.pub -pkeyopt rsa_padding_mode:none -in prueba.bin -out prueba.enc
  cmp -s prueba.enc interceptado.enc && echo "El voto era: $arbol"
done`,
      partes: [
        ["for … do … done", "repite lo mismo con cada árbol"],
        ["rsa_padding_mode:none", "RSA sin relleno, como lo utiliza el concurso"],
        ["cmp -s", "compara dos archivos sin mostrar ningún mensaje"],
      ],
      async comprueba(m) {
        const igual = m.nombres.some((n) => n !== "interceptado.enc" && m.texto(n) === m.texto("interceptado.enc"));
        return igual || (/sauce/.test(m.salida) && !/haya|olmo|tilo|fresno/.test(m.salida)) || undefined;
      },
    },
    {
      titulo: "¿Se arregla con una clave más larga?",
      texto: "Has leído un voto cifrado con RSA de 2048 bits sin romper RSA.",
      opciones: [
        { texto: "No: el mismo voto seguiría dando siempre el mismo cifrado", bien: true, porque: "No has buscado la clave privada: has probado los cinco mensajes posibles. Con 4096 bits harías lo mismo. Falta azar, no longitud." },
        { texto: "Sí: con 4096 bits se tardarían siglos", porque: "Tardarías lo mismo: cinco intentos." },
        { texto: "Sí, si además se guarda en secreto la clave pública", porque: "Entonces nadie podría votar. Un sistema que necesita ocultar la clave pública está mal diseñado." },
      ],
    },
    {
      titulo: "Cifra con relleno al azar",
      texto: "OAEP añade azar antes de cifrar. Escribe `VOTO: sauce` en `voto.txt` y cífralo dos veces con OAEP, en `a.enc` y en `b.enc`.",
      orden: `printf 'VOTO: sauce' > voto.txt
openssl pkeyutl -encrypt -pubin -inkey jurado.pub ${OAEP} -in voto.txt -out a.enc
openssl pkeyutl -encrypt -pubin -inkey jurado.pub ${OAEP} -in voto.txt -out b.enc`,
      partes: [
        ["rsa_padding_mode:oaep", "el relleno que hay que usar siempre para cifrar con RSA"],
        ["rsa_oaep_md:sha256", "la huella que usa por dentro"],
      ],
      async comprueba(m) {
        if (m.texto("a.enc") === undefined || m.texto("b.enc") === undefined) return;
        if (m.texto("a.enc") === m.texto("b.enc")) return "Los dos cifrados son iguales, así que se podría adivinar igual que antes. Cifra dos veces con OAEP, sin copiar el archivo.";
        return ((await voto(m, "a.enc")) === "VOTO: sauce" && (await voto(m, "b.enc")) === "VOTO: sauce") || "Alguno de los dos no se descifra como `VOTO: sauce` con OAEP y SHA-256.";
      },
    },
    {
      titulo: "Comprueba que el jurado los lee",
      texto: "Los dos archivos son distintos. Descifra `a.enc` y `b.enc` con `jurado.key` y comprueba que contienen el mismo voto.",
      orden: `openssl pkeyutl -decrypt -inkey jurado.key ${OAEP} -in a.enc; echo\nopenssl pkeyutl -decrypt -inkey jurado.key ${OAEP} -in b.enc; echo`,
      comprueba: async (m) => (/decrypt/.test(m.orden) && m.salida.includes("VOTO: sauce")) || undefined,
    },
    {
      titulo: "Firma el acta",
      texto: "El jurado publica el resultado. Escribe el acta en `acta.txt` y fírmala en `acta.sig` con `jurado.key` y el relleno PSS.",
      orden: `echo 'Gana el sauce' > acta.txt\nopenssl dgst -sha256 ${PSS} -sign jurado.key -out acta.sig acta.txt`,
      partes: [
        ["rsa_padding_mode:pss", "el relleno para firmar. También lleva azar"],
        ["rsa_pss_saltlen:digest", "una sal de la misma longitud que la huella"],
      ],
      async comprueba(m) {
        if (m.texto("acta.sig") === undefined || m.texto("acta.txt") === undefined) return;
        const con = async (...relleno: string[]) => (await m.openssl("dgst", "-sha256", ...relleno, "-verify", "jurado.pub", "-signature", "acta.sig", "acta.txt")).bien;
        if (await con("-sigopt", "rsa_padding_mode:pss", "-sigopt", "rsa_pss_saltlen:auto")) return true;
        return (await con()) ? "Es una firma correcta, pero con el relleno antiguo. Añade `-sigopt rsa_padding_mode:pss`." : "`acta.sig` no es la firma de `acta.txt` con la clave del jurado.";
      },
    },
    {
      titulo: "¿Para qué sirve cada relleno?",
      texto: "Has usado la misma clave con OAEP y con PSS.",
      opciones: [
        { texto: "OAEP cifra para el jurado y PSS firma como jurado", bien: true, porque: "Cifrar usa la clave pública de quien lee; firmar, la privada de quien firma. Son operaciones distintas y cada una tiene su relleno. En un sistema real, además, se usan claves distintas." },
        { texto: "Son dos nombres de lo mismo", porque: "Un mensaje con OAEP se puede descifrar; una firma PSS solo se puede comprobar." },
        { texto: "Firmar es cifrar con la clave privada, y PSS lo mejora", porque: "Es una confusión muy extendida sobre RSA. Una firma no oculta nada, y la mayoría de los algoritmos de firma no permiten cifrar." },
      ],
    },
  ],
};
