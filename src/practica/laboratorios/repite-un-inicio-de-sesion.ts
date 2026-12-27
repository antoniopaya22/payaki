import type { Laboratorio } from "../laboratorio.ts";
import { clave } from "../mira.ts";

const palabras = "tormenta espejo12 marea nube-baja faro2026 viento";
const verifica = (sesion: string) => `openssl pkeyutl -verify -rawin -pubin -inkey lucia.pub -in ${sesion} -sigfile firma.bin`;

export const repiteUnInicioDeSesion: Laboratorio = {
  id: "repite-un-inicio-de-sesion",
  titulo: "Repite un inicio de sesión",
  remate: "de sesión",
  resumen: "Has grabado cómo entra otra persona. Intenta entrar tú con lo mismo.",
  minutos: 15,
  intro: "Lucía entra en el ordenador de un faro y tú escuchas la línea. El sistema no envía la contraseña: el servidor manda un reto al azar y ella responde con una cuenta hecha con el reto y su contraseña. Tienes grabados `reto-1.txt` y `respuesta-1.txt`.",
  archivos: {
    "palabras.txt": `${palabras.replaceAll(" ", "\n")}\n`,
    "responde.sh": `# La respuesta a un reto: la huella de la contraseña junto con el reto.
# Uso: bash responde.sh CONTRASEÑA RETO
printf '%s%s' "$1" "$2" | openssl dgst -sha256 -r | cut -c1-64
`,
    "servidor.sh": `# El ordenador del faro. Dice si una respuesta vale para un reto.
# Uso: bash servidor.sh RETO RESPUESTA
if [ "$(bash responde.sh "$(cat .contrasena)" "$1")" = "$2" ]; then echo "Hola, Lucía"; else echo "No puedes entrar"; fi
`,
  },
  antes: `printf nube-baja > .contrasena
openssl rand -hex 16 > reto-1.txt
openssl rand -hex 16 > reto-2.txt
bash responde.sh nube-baja $(cat reto-1.txt) > respuesta-1.txt`,
  pasos: [
    {
      titulo: "Repite la respuesta grabada",
      texto: "El servidor es perezoso y vuelve a enviar el mismo reto. Contéstale con lo que grabaste.",
      orden: "bash servidor.sh $(cat reto-1.txt) $(cat respuesta-1.txt)",
      comprueba: async (m) => /Hola, Lucía/.test(m.salida) || undefined,
    },
    {
      titulo: "Prueba con un reto nuevo",
      texto: "Lo arreglan: ahora cada vez envía un reto distinto, `reto-2.txt`. Prueba con la misma respuesta.",
      orden: "bash servidor.sh $(cat reto-2.txt) $(cat respuesta-1.txt)",
      comprueba: async (m) => (/reto-2/.test(m.orden) && /No puedes entrar/.test(m.salida)) || undefined,
    },
    {
      titulo: "Saca la contraseña de la grabación",
      texto: "Repetir ya no sirve, pero tienes un reto y su respuesta. Prueba cada palabra de `palabras.txt` hasta que la cuenta coincida.",
      orden: `while read -r p; do
  [ "$(bash responde.sh "$p" $(cat reto-1.txt))" = "$(cat respuesta-1.txt)" ] && echo "La contraseña es: $p"
done < palabras.txt`,
      comprueba: async (m) => (/nube-baja/.test(m.salida) && !/tormenta/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Qué problema queda?",
      texto: "Con la contraseña puedes contestar a cualquier reto nuevo.",
      opciones: [
        { texto: "El secreto es una contraseña, y se puede probar sin conexión", bien: true, porque: "Quien graba una sola conversación puede hacer millones de intentos en su casa, sin que el servidor se entere. Además, el servidor tiene que guardar la contraseña." },
        { texto: "El reto es demasiado corto", porque: "Con un reto más largo harías exactamente lo mismo. El reto lo tienes grabado." },
        { texto: "SHA-256 se puede invertir", porque: "No lo has invertido: has probado palabras hasta acertar." },
      ],
    },
    {
      titulo: "Cámbialo por una clave",
      texto: "Sé Lucía. Crea una pareja Ed25519, `lucia.key` y `lucia.pub`. Al servidor solo le das la pública.",
      orden: "openssl genpkey -algorithm ED25519 -out lucia.key\nopenssl pkey -in lucia.key -pubout -out lucia.pub",
      async comprueba(m) {
        const k = await clave(m, "lucia.key");
        if (!k || m.texto("lucia.pub") === undefined) return;
        return m.texto("lucia.pub")!.trim() === k.publica || "`lucia.pub` no es la pareja de `lucia.key`. ¿Te ha faltado `-pubout`?";
      },
    },
    {
      titulo: "Firma esta sesión",
      texto: "Lo que se firma es el identificador de la conexión y el nombre de usuario. Prepáralo en `sesion-1.txt`, fírmalo en `firma.bin` y compruébalo como el servidor.",
      orden: `echo "sesion=$(cat reto-1.txt) usuario=lucia" > sesion-1.txt
openssl pkeyutl -sign -rawin -inkey lucia.key -in sesion-1.txt -out firma.bin
${verifica("sesion-1.txt")}`,
      async comprueba(m) {
        if (m.texto("firma.bin") === undefined || m.texto("sesion-1.txt") === undefined) return;
        if (!m.texto("sesion-1.txt")!.includes(m.texto("reto-1.txt")!.trim())) return "`sesion-1.txt` tiene que llevar el contenido de `reto-1.txt`: es lo que hace única esta conexión.";
        return (await m.openssl(...verifica("sesion-1.txt").split(" ").slice(1))).bien || "`firma.bin` no es la firma de `sesion-1.txt` con `lucia.key`.";
      },
    },
    {
      titulo: "Repite la firma en otra conexión",
      texto: "Vuelve a ser quien escucha. Prepara `sesion-2.txt` con el reto nuevo y comprueba si le vale la firma grabada.",
      orden: `echo "sesion=$(cat reto-2.txt) usuario=lucia" > sesion-2.txt\n${verifica("sesion-2.txt")}`,
      comprueba: async (m) => (m.texto("sesion-2.txt") !== undefined && /Verification Failure/i.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Qué ha mejorado?",
      texto: "Esto es, en pequeño, lo que hace SSH cuando entras con una clave.",
      opciones: [
        { texto: "Ni el servidor ni quien escucha tienen nada con lo que entrar", bien: true, porque: "El servidor guarda una clave pública y la firma solo vale para una conexión. Probar palabras tampoco sirve: la clave se creó al azar." },
        { texto: "La firma va cifrada y nadie puede leerla", porque: "Aquí la has leído sin problemas. No hace falta esconderla, porque no sirve para otra conexión." },
        { texto: "Lucía ya no tiene que guardar ningún secreto", porque: "Tiene que proteger `lucia.key`. Si se la roban, entrarán con ella." },
      ],
    },
  ],
};
