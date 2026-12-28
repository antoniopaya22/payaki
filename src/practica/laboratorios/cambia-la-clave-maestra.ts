import type { Laboratorio, Mesa } from "../laboratorio.ts";

const IV = "-iv A6A6A6A6A6A6A6A6";
const abre = (m: Mesa, sobre: string, maestra: string) => m.openssl("enc", "-d", "-id-aes256-wrap", "-K", m.texto(maestra)?.trim() || "00", ...IV.split(" "), "-in", sobre);

export const cambiaLaClaveMaestra: Laboratorio = {
  id: "cambia-la-clave-maestra",
  titulo: "Renueva una clave maestra",
  remate: "maestra",
  resumen: "Protege una clave con otra y renuévala sin volver a cifrar los datos.",
  minutos: 12,
  intro: "Una red de bibliotecas guarda cifrado su archivo de socios, `socios.csv`. Sigue el mismo esquema que los servicios en la nube: una clave cifra los datos, y otra, la maestra, cifra esa clave.",
  archivos: { "socios.csv": "Nombre;Carnet\nInes Duarte;B-1182\nTeo Lamas;B-1190\nOlga Prats;B-1204\n" },
  pasos: [
    {
      titulo: "Cifra los datos",
      texto: "Crea una clave de 32 bytes en `datos.key` y cifra con ella `socios.csv` en `socios.cms`, con AES-256-GCM.",
      orden: "openssl rand -out datos.key 32\nopenssl cms -encrypt -aes-256-gcm -secretkey $(xxd -p -c 99 datos.key) -secretkeyid 01 -binary -in socios.csv -outform DER -out socios.cms",
      partes: [["xxd -p -c 99", "escribe la clave en hexadecimal, en una sola línea"]],
      async comprueba(m) {
        if (m.texto("datos.key") === undefined || m.texto("socios.cms") === undefined) return;
        const { bien, texto } = await m.openssl("cms", "-cmsout", "-print", "-noout", "-inform", "DER", "-in", "socios.cms");
        return (bien && /algorithm: aes-256-gcm/i.test(texto)) || "`socios.cms` no está cifrado con AES-256-GCM.";
      },
    },
    {
      titulo: "Protege esa clave con otra",
      texto: "Crea la clave maestra en `maestra.hex`, cifra con ella `datos.key` en `sobre.bin` y borra `datos.key`.",
      orden: `openssl rand -hex 32 > maestra.hex\nopenssl enc -id-aes256-wrap -K $(cat maestra.hex) ${IV} -in datos.key -out sobre.bin\nrm datos.key`,
      partes: [
        ["-id-aes256-wrap", "un modo de AES pensado para cifrar claves. Si la maestra no es la buena, da error"],
        [IV, "un valor fijo que marca la norma"],
      ],
      async comprueba(m) {
        if (m.texto("sobre.bin") === undefined) return;
        if (!(await abre(m, "sobre.bin", "maestra.hex")).bien) return "`sobre.bin` no se abre con `maestra.hex`.";
        return m.texto("datos.key") === undefined || "El sobre está bien, pero `datos.key` sigue ahí, sin cifrar. Bórrala.";
      },
    },
    {
      titulo: "Renueva la clave maestra",
      texto: "Ha llegado el momento de renovarla. Descifra `sobre.bin` con la maestra antigua y vuelve a cifrar la clave con una nueva, `maestra-2.hex`, en `sobre-2.bin`. No toques `socios.cms`.",
      orden: `openssl rand -hex 32 > maestra-2.hex
openssl enc -d -id-aes256-wrap -K $(cat maestra.hex) ${IV} -in sobre.bin -out datos.key
openssl enc -id-aes256-wrap -K $(cat maestra-2.hex) ${IV} -in datos.key -out sobre-2.bin
rm datos.key`,
      async comprueba(m) {
        if (m.texto("sobre-2.bin") === undefined) return;
        const [antes, ahora] = [await abre(m, "sobre.bin", "maestra.hex"), await abre(m, "sobre-2.bin", "maestra-2.hex")];
        if (!ahora.bien) return "`sobre-2.bin` no se abre con `maestra-2.hex`.";
        if (ahora.texto !== antes.texto) return "Dentro de `sobre-2.bin` hay otra clave, y con ella no podrás abrir los datos.";
        return m.texto("datos.key") === undefined || "La clave maestra ya está renovada. Borra `datos.key`, que está sin cifrar.";
      },
    },
    {
      titulo: "Comprueba que todo sigue abriéndose",
      texto: "Con la maestra nueva, saca la clave de los datos y lee `socios.cms`. Hazlo sin dejar la clave en claro al terminar.",
      orden: `openssl enc -d -id-aes256-wrap -K $(cat maestra-2.hex) ${IV} -in sobre-2.bin -out datos.key
openssl cms -decrypt -inform DER -in socios.cms -secretkey $(xxd -p -c 99 datos.key) -secretkeyid 01
rm datos.key`,
      async comprueba(m) {
        if (!/cms/.test(m.orden) || !/Ines Duarte;B-1182/.test(m.salida)) return;
        return m.texto("datos.key") === undefined || "Se leen bien. Falta borrar `datos.key`.";
      },
    },
    {
      titulo: "¿Qué ha habido que volver a cifrar?",
      texto: "Imagina que `socios.cms` ocupara diez terabytes.",
      opciones: [
        { texto: "Solo el sobre: 40 bytes", bien: true, porque: "Los datos no se han modificado. Por eso se utilizan dos niveles: la maestra se puede renovar con frecuencia a un coste mínimo." },
        { texto: "Los diez terabytes", porque: "Eso pasaría si la maestra cifrara los datos directamente. Aquí solo cifra una clave." },
        { texto: "Nada, ni siquiera el sobre", porque: "El sobre sí, porque el antiguo solo se descifra con la maestra antigua." },
      ],
    },
    {
      titulo: "¿Y si el atacante ya tenía el sobre antiguo?",
      texto: "Hace un mes copió `socios.cms`, `sobre.bin` y `maestra.hex`. Hoy has renovado la maestra.",
      opciones: [
        { texto: "Sigue pudiendo leer la copia que se llevó", bien: true, porque: "La renovación protege la información futura, no la que ya se ha copiado. Para cortar el acceso a los datos nuevos hay que cambiar también la clave de los datos." },
        { texto: "Ya no puede leer nada: la maestra ha cambiado", porque: "Su copia se descifra con la maestra que obtuvo. Los cambios posteriores no le afectan." },
        { texto: "Puede leer también lo que se cifre con otra clave", porque: "Solo tiene una clave de datos. Lo que se cifre con otra distinta no lo puede abrir." },
      ],
    },
    {
      titulo: "Destruye las maestras",
      texto: "La normativa obliga a eliminar los datos. En lugar de buscar todas las copias de `socios.cms`, borra las dos maestras.",
      orden: "rm maestra.hex maestra-2.hex",
      async comprueba(m) {
        const quedan = ["maestra.hex", "maestra-2.hex"].filter((n) => m.texto(n) !== undefined);
        if (quedan.length === 1) return `Queda \`${quedan[0]}\`, y con ella todavía se abre su sobre.`;
        if (quedan.length || m.texto("sobre-2.bin") === undefined) return;
        return m.texto("datos.key") === undefined || "Queda `datos.key`, que abre los datos sin necesidad de maestra.";
      },
    },
    {
      titulo: "¿Quién puede leer ahora los datos?",
      texto: "`socios.cms` y los sobres siguen en la carpeta, y quizá en varias copias de seguridad.",
      opciones: [
        { texto: "Nadie, si no quedó ninguna copia de las claves", bien: true, porque: "Destruir una clave pequeña deja ilegibles todas las copias de los datos. No obstante, `rm` no garantiza el borrado en el disco: en un sistema real, la destrucción la realiza el módulo que custodia las claves." },
        { texto: "Cualquiera con el archivo cifrado y tiempo", porque: "Con claves de 256 bits, probarlas todas es inviable con cualquier cantidad de tiempo o de equipos." },
        { texto: "La biblioteca, volviendo a crear las maestras", porque: "Una clave nueva sería otra distinta. No hay forma de repetir la misma." },
      ],
    },
  ],
};
