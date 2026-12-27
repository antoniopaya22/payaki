import type { Laboratorio } from "../laboratorio.ts";

export const unCodigoDeUnSoloUso: Laboratorio = {
  id: "un-codigo-de-un-solo-uso",
  titulo: "Calcula un código de un solo uso",
  remate: "de un solo uso",
  resumen: "Analiza los códigos de seis cifras desde el punto de vista de la aplicación, del servidor y de un atacante.",
  minutos: 12,
  intro: "Los códigos de seis cifras que cambian cada 30 segundos no se envían por la red: el móvil y el servidor los calculan con un secreto común, la semilla, y la hora. La tuya está en `semilla.txt`.",
  archivos: {
    "semilla.txt": "3132333435363738393031323334353637383930\n",
    "usados.txt": "",
    "totp.sh": `# Calcula un código de seis cifras, como la aplicación del móvil (RFC 6238).
# Uso: bash totp.sh SEMILLA SEGUNDOS_DESDE_1970
tramo=$(printf '%016x' $(( $2 / 30 )))
mac=$(printf '%s' "$tramo" | xxd -r -p | openssl dgst -sha1 -mac HMAC -macopt hexkey:$1 -r | cut -c1-40)
ultima=\${mac:39:1}
sitio=$(( 0x$ultima * 2 ))
trozo=\${mac:$sitio:8}
printf '%06d\\n' $(( (0x$trozo & 0x7fffffff) % 1000000 ))
`,
    "servidor.sh": `# El servidor: acepta el código de ahora, el anterior y el siguiente, y cada uno una sola vez.
# Uso: bash servidor.sh CÓDIGO
ahora=$(date +%s)
for t in $((ahora - 30)) $ahora $((ahora + 30)); do
  if [ "$1" = "$(bash totp.sh $(cat semilla.txt) $t)" ]; then
    if grep -qx "$1" usados.txt; then echo "Ese código ya se ha usado"; exit 1; fi
    echo "$1" >> usados.txt
    echo "Código correcto: adelante"
    exit 0
  fi
done
echo "Código incorrecto"
`,
  },
  pasos: [
    {
      titulo: "Verifica el cálculo",
      texto: "La norma incluye un ejemplo con esta misma semilla: en el segundo 59, el código termina en 287082. Calcúlalo.",
      orden: "bash totp.sh $(cat semilla.txt) 59",
      partes: [
        ["59", "segundos desde 1970. Los códigos cambian cada 30, así que del 30 al 59 el resultado es el mismo"],
        ["totp.sh", "puedes consultarlo con «cat totp.sh»: es un HMAC del número de tramo, recortado a seis cifras"],
      ],
      comprueba: async (m) => /287082/.test(m.salida) || undefined,
    },
    {
      titulo: "Calcula el código actual",
      texto: "Utiliza la hora actual y envía el código al servidor.",
      orden: "codigo=$(bash totp.sh $(cat semilla.txt) $(date +%s)); echo $codigo\nbash servidor.sh $codigo",
      partes: [["date +%s", "los segundos desde 1970 hasta ahora"]],
      comprueba: async (m) => /adelante/.test(m.salida) || undefined,
    },
    {
      titulo: "Usa un código atrasado",
      texto: "El reloj de un móvil va cinco minutos atrasado. Calcula su código y pruébalo.",
      orden: "bash servidor.sh $(bash totp.sh $(cat semilla.txt) $(( $(date +%s) - 300 )))",
      comprueba: async (m) => /Código incorrecto/.test(m.salida) || undefined,
    },
    {
      titulo: "Actúa como atacante",
      texto: "Una víctima acaba de escribir su código en tu web falsa. Está en `robado.txt`, que creas tú con el código del tramo siguiente. Envíalo al servidor auténtico antes de que caduque.",
      orden: "bash totp.sh $(cat semilla.txt) $(( $(date +%s) + 30 )) > robado.txt\nbash servidor.sh $(cat robado.txt)",
      comprueba: async (m) => (m.texto("robado.txt") !== undefined && /adelante/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Por qué ha funcionado?",
      texto: "El código era correcto, estaba en vigor y no se había utilizado.",
      opciones: [
        { texto: "El código no está vinculado a la web en la que se escribe", bien: true, porque: "Es válido en la web auténtica aunque se escriba en la falsa, y el atacante lo reenvía en segundos. Una passkey lo evita porque está vinculada al dominio." },
        { texto: "El servidor acepta demasiados códigos", porque: "Aunque solo aceptara el actual, el atacante dispondría de hasta 30 segundos, más que suficiente para un programa." },
        { texto: "Seis cifras son pocas", porque: "Con doce el resultado sería el mismo, porque la víctima también las habría escrito." },
      ],
    },
    {
      titulo: "Roban la base de datos del servidor",
      texto: "Dentro está `semilla.txt`, la de todos los usuarios.",
      opciones: [
        { texto: "El atacante puede calcular los códigos de todos", bien: true, porque: "El servidor necesita la semilla original para realizar el cálculo, así que no puede guardar solo una huella. Una passkey deja en el servidor una clave pública, que no sirve para entrar." },
        { texto: "No hay riesgo: los códigos caducan cada 30 segundos", porque: "Caducan los códigos, no la semilla. Con ella se calculan todos los futuros." },
        { texto: "Solo puede usar los códigos ya usados", porque: "Con la semilla y la hora puede calcular el de cualquier momento." },
      ],
    },
    {
      titulo: "¿Cuál es un segundo factor?",
      texto: "Una web solicita la contraseña y un elemento adicional. ¿Cuál ofrece protección si alguien descubre la contraseña?",
      opciones: [
        { texto: "Un código de una aplicación del móvil", bien: true, porque: "Es algo que se tiene, distinto de algo que se sabe. Tiene limitaciones, como has comprobado, pero conocer la contraseña ya no es suficiente." },
        { texto: "El nombre de tu primera mascota", porque: "Es otro dato que se sabe y a menudo es público. Dos datos conocidos siguen siendo un solo tipo de factor." },
        { texto: "Una segunda contraseña", porque: "Se puede robar igual que la primera y pertenece a la misma categoría." },
      ],
    },
  ],
};
