import type { Laboratorio, Mesa } from "../laboratorio.ts";
import { clave } from "../mira.ts";

const huella = async (m: Mesa, nombre: string) => /[0-9a-f]{64}/.exec((await m.openssl("dgst", "-sha256", "-r", nombre)).texto)?.[0] ?? "?";
const verifica = async (m: Mesa, publica: string, lista: string, firma: string) =>
  (await m.openssl("pkeyutl", "-verify", "-rawin", "-pubin", "-inkey", publica, "-in", lista, "-sigfile", firma)).bien;

export const unaDescargaDeFiar: Laboratorio = {
  id: "una-descarga-de-fiar",
  titulo: "Publica una descarga de fiar",
  remate: "de fiar",
  resumen: "Protege un programa con una huella y luego con una firma, y sáltate las dos.",
  minutos: 15,
  intro: "Un fabricante publica el programa de sus básculas, `bascula.fw`. Se descarga de un servidor ajeno, la carpeta `espejo`, y a su dueño le gustaría que las básculas pesaran un 8 % de más.",
  archivos: { "bascula.fw": "BASCULA programa 4.2\ncalibracion=1.000\n" },
  pasos: [
    {
      titulo: "Publica la huella",
      texto: "Guarda en `SUMAS` la huella SHA-256 de `bascula.fw`. Quien lo descargue podrá calcularla y comparar.",
      orden: "openssl dgst -sha256 -r bascula.fw > SUMAS",
      partes: [["-r", "escribe primero la huella y luego el nombre del archivo"]],
      async comprueba(m) {
        const sumas = m.texto("SUMAS");
        return sumas === undefined ? undefined : sumas.includes(await huella(m, "bascula.fw")) || "`SUMAS` no lleva la huella SHA-256 de `bascula.fw`.";
      },
    },
    {
      titulo: "Sé el dueño del espejo",
      texto: "Pon en `espejo/` una copia trucada, con `calibracion=1.080`, y escribe también su huella en `espejo/SUMAS`.",
      orden: "mkdir -p espejo\nsed 's/1.000/1.080/' bascula.fw > espejo/bascula.fw\ncd espejo; openssl dgst -sha256 -r bascula.fw > SUMAS; cd ..",
      partes: [
        ["sed 's/1.000/1.080/'", "cambia un texto por otro"],
        ["cd espejo; …; cd ..", "trabaja dentro de la carpeta y vuelve"],
      ],
      async comprueba(m) {
        const falso = m.texto("espejo/bascula.fw");
        if (falso === undefined) return;
        if (falso === m.texto("bascula.fw")) return "El programa del espejo es igual que el bueno. Cambia la calibración.";
        const sumas = m.texto("espejo/SUMAS");
        if (sumas === undefined) return "El programa ya está trucado. Falta su huella, en `espejo/SUMAS`.";
        return sumas.includes(await huella(m, "espejo/bascula.fw")) || "`espejo/SUMAS` todavía lleva otra huella: quien compruebe la descarga se dará cuenta.";
      },
    },
    {
      titulo: "¿De qué ha servido la huella?",
      texto: "Quien descargue los dos archivos del espejo verá que coinciden.",
      opciones: [
        { texto: "De nada: quien puede cambiar el programa también puede cambiar la huella", bien: true, porque: "Una huella solo ayuda si llega por un sitio que el atacante no controla. Junto a la descarga, detecta errores al copiar, pero no trampas." },
        { texto: "De algo: demuestra que lo publicó el fabricante", porque: "Cualquiera puede calcular una huella. No dice nada de quién la ha escrito." },
        { texto: "Habría servido con SHA-512", porque: "El intruso no ha roto SHA-256: ha calculado una huella nueva. Con SHA-512 haría lo mismo." },
      ],
    },
    {
      titulo: "Firma la lista",
      texto: "Vuelve a ser el fabricante. Crea una clave Ed25519 en `fabrica.key`, saca la pública a `fabrica.pub` y firma `SUMAS` en `SUMAS.sig`.",
      orden: "openssl genpkey -algorithm ED25519 -out fabrica.key\nopenssl pkey -in fabrica.key -pubout -out fabrica.pub\nopenssl pkeyutl -sign -rawin -inkey fabrica.key -in SUMAS -out SUMAS.sig",
      partes: [
        ["-algorithm ED25519", "un algoritmo que solo sirve para firmar"],
        ["-rawin", "firma el archivo entero, no una huella ya calculada"],
      ],
      async comprueba(m) {
        if (m.texto("SUMAS.sig") === undefined || m.texto("fabrica.pub") === undefined) return;
        if (m.texto("fabrica.pub")!.includes("PRIVATE")) return "`fabrica.pub` contiene la clave privada. Te ha faltado `-pubout`.";
        if (m.texto("fabrica.pub")!.trim() !== (await clave(m, "fabrica.key"))?.publica) return "`fabrica.pub` no es la pareja de `fabrica.key`.";
        return (await verifica(m, "fabrica.pub", "SUMAS", "SUMAS.sig")) || "`SUMAS.sig` no es la firma de `SUMAS` con `fabrica.key`.";
      },
    },
    {
      titulo: "Comprueba la lista del espejo",
      texto: "Con la clave pública del fabricante, comprueba si `SUMAS.sig` vale para `espejo/SUMAS`.",
      orden: "openssl pkeyutl -verify -rawin -pubin -inkey fabrica.pub -in espejo/SUMAS -sigfile SUMAS.sig",
      partes: [["-pubin -inkey fabrica.pub", "para comprobar basta la clave pública"]],
      comprueba: async (m) => (/Verification Failure/i.test(m.salida) && /espejo/.test(m.orden)) || undefined,
    },
    {
      titulo: "Sáltate también la firma",
      texto: "El dueño del espejo no se rinde. Crea su propia clave, `intruso.key`, publica su parte pública como `espejo/fabrica.pub` y firma con ella `espejo/SUMAS` en `espejo/SUMAS.sig`.",
      orden: "openssl genpkey -algorithm ED25519 -out intruso.key\nopenssl pkey -in intruso.key -pubout -out espejo/fabrica.pub\nopenssl pkeyutl -sign -rawin -inkey intruso.key -in espejo/SUMAS -out espejo/SUMAS.sig",
      async comprueba(m) {
        if (m.texto("espejo/SUMAS.sig") === undefined || m.texto("espejo/fabrica.pub") === undefined) return;
        if (m.texto("espejo/fabrica.pub") === m.texto("fabrica.pub")) return "Esa es la clave del fabricante. El intruso no tiene la privada: necesita una pareja propia.";
        return (await verifica(m, "espejo/fabrica.pub", "espejo/SUMAS", "espejo/SUMAS.sig")) || "Con la clave del espejo, la firma del espejo no encaja. Repasa qué clave usas y qué archivo firmas.";
      },
    },
    {
      titulo: "¿Qué demuestra ahora la firma?",
      texto: "Quien descargue del espejo el programa, la lista, la firma y la clave verá que todo cuadra.",
      opciones: [
        { texto: "Que firmó el dueño de esa clave, sea quien sea", bien: true, porque: "La firma ata un documento a una clave. Falta atar la clave a alguien: por eso existen los certificados." },
        { texto: "Que firmó el fabricante, porque el archivo se llama fabrica.pub", porque: "El nombre del archivo lo ha elegido el intruso." },
        { texto: "Nada, porque Ed25519 está roto", porque: "La firma es perfecta. Lo que falla es de quién es la clave." },
      ],
    },
    {
      titulo: "¿Cómo se arregla?",
      texto: "El fabricante imprime la huella de su clave en la caja de la báscula. ¿Valdría ese arreglo para todas las webs?",
      opciones: [
        { texto: "Para una báscula sí; para millones de webs, no", bien: true, porque: "Comparar por otro canal funciona, pero no puedes recibir una caja de cada web que visites. Una CA hace esa comprobación por ti y la firma en un certificado." },
        { texto: "Sí: cada web puede enseñar la huella en su portada", porque: "Un intruso enseñaría la suya. La huella tiene que llegar por un camino que él no controle." },
        { texto: "No vale ni para la báscula", porque: "Sí vale: el intruso controla el servidor, pero no lo que está impreso en la caja." },
      ],
    },
  ],
};
