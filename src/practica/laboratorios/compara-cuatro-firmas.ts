import type { Laboratorio, Mesa } from "../laboratorio.ts";

const PSS = "-sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:digest";
const corta = (tipo: string, firma = `${tipo}.sig`) => `openssl pkeyutl -sign -rawin -inkey ${tipo}.key -in acta.txt -out ${firma}`;
const vale = async (m: Mesa, tipo: string, firma = `${tipo}.sig`, documento = "acta.txt") => {
  if (tipo === "rsa") return (await m.openssl("dgst", "-sha256", "-sigopt", "rsa_padding_mode:pss", "-verify", "rsa.pub", "-signature", firma, documento)).bien;
  return (await m.openssl("pkeyutl", "-verify", "-rawin", "-pubin", "-inkey", `${tipo}.pub`, "-in", documento, "-sigfile", firma)).bien;
};

export const comparaCuatroFirmas: Laboratorio = {
  id: "compara-cuatro-firmas",
  titulo: "Compara cuatro firmas",
  remate: "cuatro firmas",
  resumen: "Firma el mismo documento con RSA, dos curvas y un algoritmo poscuántico, y compara los resultados.",
  minutos: 15,
  intro: "Una cooperativa firma el acta de cada lote de miel, `acta.txt`. Debe elegir un algoritmo y ha preparado cuatro parejas de claves: RSA (`rsa`), curva P-256 (`ec`), Ed25519 (`ed`) y ML-DSA (`ml`), que resiste a los ordenadores cuánticos.",
  archivos: { "acta.txt": "Lote 0417\nMiel de brezo\nKilos: 850\n" },
  antes: `openssl genpkey -quiet -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out rsa.key
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out ec.key
openssl genpkey -algorithm ED25519 -out ed.key
openssl genpkey -algorithm ML-DSA-65 -out ml.key
for a in rsa ec ed ml; do openssl pkey -in $a.key -pubout -out $a.pub; done`,
  pasos: [
    {
      titulo: "Firma con las cuatro",
      texto: "Guarda las firmas en `rsa.sig`, `ec.sig`, `ed.sig` y `ml.sig`, y mira cuánto ocupan. Para RSA usa el relleno PSS.",
      orden: `openssl dgst -sha256 ${PSS} -sign rsa.key -out rsa.sig acta.txt
for a in ec ed ml; do openssl pkeyutl -sign -rawin -inkey $a.key -in acta.txt -out $a.sig; done
wc -c *.sig`,
      partes: [
        ["rsa_padding_mode:pss", "la forma actual de firmar con RSA"],
        ["-rawin", "firma el documento entero y deja que el algoritmo calcule la huella"],
        ["wc -c", "cuenta los bytes de cada archivo"],
      ],
      async comprueba(m) {
        const tipos = ["rsa", "ec", "ed", "ml"];
        if (tipos.some((t) => m.texto(`${t}.sig`) === undefined)) return;
        for (const t of tipos) if (!(await vale(m, t))) return t === "rsa" ? "`rsa.sig` no valida con el relleno PSS. Revisa las opciones `-sigopt`." : `\`${t}.sig\` no es la firma de \`acta.txt\` con \`${t}.key\`.`;
        return true;
      },
    },
    {
      titulo: "¿Cuál es el coste de la criptografía poscuántica?",
      texto: "Observa los tamaños obtenidos.",
      opciones: [
        { texto: "Firmas unas cincuenta veces mayores que las de curva", bien: true, porque: "3309 bytes frente a 64 o 72. En una conexión web viajan varias firmas, y por eso la transición de los certificados es más lenta." },
        { texto: "Ninguno: ocupan lo mismo", porque: "Compara `ml.sig` con `ed.sig`: hay más de tres mil bytes de diferencia." },
        { texto: "Que solo se puede firmar con un ordenador cuántico", porque: "Acabas de hacerlo en tu navegador. Es un algoritmo convencional que resiste a los ordenadores cuánticos." },
      ],
    },
    {
      titulo: "Firma dos veces el mismo documento",
      texto: "Vuelve a firmar el acta con la curva P-256 y con Ed25519, en `ec2.sig` y `ed2.sig`. Compara cada firma con la primera.",
      orden: `${corta("ec", "ec2.sig")}\n${corta("ed", "ed2.sig")}\ncmp ec.sig ec2.sig; cmp ed.sig ed2.sig && echo "Las dos de Ed25519 son iguales"`,
      async comprueba(m) {
        if (m.texto("ec2.sig") === undefined || m.texto("ed2.sig") === undefined) return;
        if (m.texto("ec.sig") === m.texto("ec2.sig")) return "`ec2.sig` es una copia. Vuelve a firmar con `ec.key`.";
        return ((await vale(m, "ec", "ec2.sig")) && (await vale(m, "ed", "ed2.sig"))) || "Alguna de las dos firmas nuevas no vale para `acta.txt`.";
      },
    },
    {
      titulo: "¿Por qué cambian las de P-256?",
      texto: "Las dos son correctas y son distintas.",
      opciones: [
        { texto: "Cada firma usa un número al azar, que no se puede repetir", bien: true, porque: "Si ese número se repite en dos firmas, se puede calcular la clave privada. Ed25519 lo obtiene a partir de la clave y del mensaje, por lo que no depende del azar." },
        { texto: "Porque llevan la fecha", porque: "Una firma no lleva fecha. Para eso existe el sello de tiempo." },
        { texto: "Porque una de las dos está mal", porque: "Comprueba las dos con `ec.pub`: validan." },
      ],
    },
    {
      titulo: "Busca la huella dentro de una firma RSA",
      texto: "Firma con el relleno antiguo, en `antigua.sig`, y recupera su contenido. Compáralo con la huella del acta.",
      orden: "openssl dgst -sha256 -sign rsa.key -out antigua.sig acta.txt\nopenssl pkeyutl -verifyrecover -pubin -inkey rsa.pub -in antigua.sig -asn1parse\nopenssl dgst -sha256 -c acta.txt",
      partes: [
        ["-verifyrecover", "deshace la firma con la clave pública"],
        ["-asn1parse", "muestra la estructura: el nombre de la función de huella y la huella"],
      ],
      comprueba: async (m) => (/verifyrecover/.test(m.orden) && /OCTET STRING/.test(m.salida)) || undefined,
    },
    {
      titulo: "Busca la huella dentro de una firma de curva",
      texto: "Intenta lo mismo con `ec.sig`. Después examina su contenido con `asn1parse`.",
      orden: "openssl pkeyutl -verifyrecover -pubin -inkey ec.pub -in ec.sig\nopenssl asn1parse -inform DER -in ec.sig",
      comprueba: async (m) => (/ec2?\.sig/.test(m.orden) && (m.salida.match(/INTEGER/g)?.length ?? 0) >= 2) || undefined,
    },
    {
      titulo: "¿Firmar es cifrar la huella con la clave privada?",
      texto: "Es una afirmación habitual. Valórala con los resultados anteriores.",
      opciones: [
        { texto: "No: solo se parece en el RSA antiguo", bien: true, porque: "En la firma de curva hay dos números, y ninguno es la huella cifrada: no hay nada que descifrar. La comprobación consiste en realizar otro cálculo y comparar el resultado." },
        { texto: "Sí, en los cuatro casos", porque: "Acabas de ver que con la curva no se puede recuperar nada." },
        { texto: "Sí, y por eso una firma oculta el documento", porque: "Una firma nunca oculta el documento, que viaja aparte y a la vista." },
      ],
    },
    {
      titulo: "Falsifica una etiqueta con clave compartida",
      texto: "La cooperativa y un comprador comparten `compartida.hex` para etiquetar actas con HMAC. Actúa como el comprador y escribe `falsa.txt` con 950 kilos y su etiqueta en `falsa.mac`.",
      orden: "openssl rand -hex 32 > compartida.hex\nsed 's/850/950/' acta.txt > falsa.txt\nopenssl dgst -sha256 -mac HMAC -macopt hexkey:$(cat compartida.hex) -out falsa.mac falsa.txt",
      async comprueba(m) {
        if (m.texto("falsa.mac") === undefined) return;
        if (!m.texto("falsa.txt")?.includes("950")) return "`falsa.txt` tiene que decir 950 kilos.";
        const { texto } = await m.openssl("dgst", "-sha256", "-mac", "HMAC", "-macopt", `hexkey:${m.texto("compartida.hex")?.trim()}`, "falsa.txt");
        const etiqueta = /[0-9a-f]{64}/.exec(texto)?.[0];
        return (etiqueta && m.texto("falsa.mac")!.includes(etiqueta)) || "`falsa.mac` no es el HMAC de `falsa.txt` con `compartida.hex`.";
      },
    },
    {
      titulo: "¿Quién hizo el acta de 950 kilos?",
      texto: "La etiqueta es correcta. Cada parte atribuye el acta a la otra.",
      opciones: [
        { texto: "No se puede saber: los dos tienen la misma clave", bien: true, porque: "Un HMAC es una prueba para quien comparte la clave, pero no para un tercero. Con una firma, solo el dueño de la clave privada pudo hacerla." },
        { texto: "La cooperativa, porque la clave es suya", porque: "También es del comprador. De hecho, la has hecho tú en su papel." },
        { texto: "El comprador, porque le beneficia", porque: "Es posible, pero la etiqueta no lo demuestra." },
      ],
    },
  ],
};
