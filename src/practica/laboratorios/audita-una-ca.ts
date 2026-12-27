import type { Laboratorio } from "../laboratorio.ts";
import { raiz, seccion } from "./piezas.ts";

const emite = (nombre: string, serie: string, clave = nombre) => `[ -f ${clave}.key ] || openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out ${clave}.key
openssl req -new -key ${clave}.key -subj "/CN=${nombre}.cumbre.example" -out ${nombre}.csr
openssl x509 -req -in ${nombre}.csr -CA ca.pem -CAkey ca.key -set_serial 0x${serie} -days 60 -out encontrados/${nombre}.pem`;
const apunta = (nombre: string) => `openssl ca -config ca.cnf -valid encontrados/${nombre}.pem`;

export const auditaUnaCA: Laboratorio = {
  id: "audita-una-ca",
  titulo: "Audita una CA",
  remate: "una CA",
  resumen: "Contrasta las solicitudes, el registro y los certificados instalados en los servidores.",
  minutos: 15,
  intro: "Un observatorio te pide que revises su CA. Tienes las peticiones de la semana, `peticiones.csv`; el registro de lo emitido, `registro.txt`; y los certificados que has encontrado en los servidores, en `encontrados/`.",
  archivos: {
    "ca.cnf": `[ca]\ndefault_ca = cumbre\n\n${seccion("cumbre")}`,
    "registro.txt": "",
    "peticiones.csv": `lunes 09:12,5A01,cupula.cumbre.example,pide=nora,aprueba=ivan
lunes 10:03,5A02,datos.cumbre.example,pide=nora,aprueba=ivan
miercoles 02:47,5A03,meteo.cumbre.example,pide=ivan,aprueba=ivan
jueves 11:20,5A04,copias.cumbre.example,pide=nora,aprueba=marta
`,
    "sella.sh": `# Calcula un sello del archivo, línea a línea. Cada huella incluye la anterior.
# Uso: bash sella.sh ARCHIVO
h=0
while IFS= read -r linea; do
  h=$(printf '%s%s' "$h" "$linea" | openssl dgst -sha256 -r | cut -c1-64)
done < "$1"
echo "$h"
`,
  },
  antes: `mkdir encontrados
${raiz("ca", "CA del observatorio")}
${emite("cupula", "5A01")}
${emite("datos", "5A02")}
${emite("meteo", "5A03")}
${emite("copias", "5A04", "datos")}
${emite("admin", "5A77")}
${["cupula", "datos", "meteo", "copias"].map(apunta).join("\n")}
bash sella.sh peticiones.csv > sello.txt
rm *.key *.csr ca.cnf registro.txt.old registro.txt.attr`,
  pasos: [
    {
      titulo: "Localiza una solicitud aprobada por quien la pidió",
      texto: "En esta CA, una persona pide el certificado y otra lo aprueba. Encuentra en `peticiones.csv` la línea que no lo cumple.",
      orden: "awk -F'[,=]' '$5 == $7' peticiones.csv",
      partes: [
        ["-F'[,=]'", "separa cada línea en trozos por las comas y los iguales"],
        ["$5 == $7", "muestra las líneas en las que el trozo 5, quien pide, es igual que el 7, quien aprueba"],
      ],
      comprueba: async (m) => (/pide=ivan,aprueba=ivan/.test(m.salida) && !/pide=nora/.test(m.salida)) || (/^cat /.test(m.orden) && /pide=ivan/.test(m.salida) ? "La línea está entre las demás. Muestra solo la que incumple, con `awk` o con `grep`." : undefined),
    },
    {
      titulo: "Localiza certificados sin registrar",
      texto: "Todo certificado emitido tiene que estar en `registro.txt`. Mira el número de serie de cada archivo de `encontrados/` e identifica cuál falta.",
      orden: `for c in encontrados/*.pem; do
  serie=$(openssl x509 -in $c -noout -serial | cut -d= -f2)
  grep -q "$serie" registro.txt || echo "$c, serie $serie: no consta"
done`,
      partes: [
        ["x509 -serial", "el número con el que la CA apunta cada certificado"],
        ["grep -q … || echo", "avisa solo si no lo encuentra"],
      ],
      comprueba: async (m) => (/admin/.test(m.salida) && !/cupula|meteo/.test(m.salida)) || undefined,
    },
    {
      titulo: "Localiza claves repetidas",
      texto: "Cada servidor tiene que tener su propia clave. Compara las claves públicas de los certificados y encuentra dos iguales.",
      orden: `for c in encontrados/*.pem; do
  echo "$(openssl x509 -in $c -noout -pubkey | openssl dgst -sha256 -r | cut -c1-16) $c"
done | sort`,
      partes: [
        ["cut -c1-16", "el principio de la huella es suficiente para comparar"],
        ["sort", "ordena: las iguales quedan juntas"],
      ],
      comprueba: async (m) => /^(\w{8,})\W.*copias.*\n\1\W.*datos/m.test(m.salida) || (/copias/.test(m.salida) && /datos/.test(m.salida) && !/cupula/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Cuál es el hallazgo más grave?",
      texto: "Hay tres hallazgos: Iván aprobó su propia petición, `admin.pem` no consta en el registro, y dos servidores comparten clave.",
      opciones: [
        { texto: "admin.pem: alguien usa la clave de la CA sin dejar rastro", bien: true, porque: "Está firmado por la CA, pero no hay solicitud ni registro. Puede haber más. En 2011, con la CA DigiNotar, aparecieron así más de 500 certificados falsos, y la empresa cerró." },
        { texto: "Que Iván se aprobara a sí mismo", porque: "Hay que corregirlo, pero dejó rastro: sabes qué se emitió, cuándo y por quién." },
        { texto: "Que dos servidores compartan clave", porque: "Si roban una, caen los dos servidores. Es un riesgo importante, pero limitado." },
      ],
    },
    {
      titulo: "Intenta ocultar el cambio",
      texto: "Actúa como Iván: copia `peticiones.csv` en `retocado.csv` cambiando `pide=ivan` por `pide=nora`. Después calcula el sello de los dos con `sella.sh`.",
      orden: "sed 's/pide=ivan/pide=nora/' peticiones.csv > retocado.csv\nbash sella.sh peticiones.csv\nbash sella.sh retocado.csv\ncat sello.txt",
      partes: [
        ["sella.sh", "encadena las huellas: cada línea depende de todas las anteriores"],
        ["sello.txt", "el sello que se calculó en su día"],
      ],
      async comprueba(m) {
        const retocado = m.texto("retocado.csv");
        if (retocado === undefined) return;
        if (retocado === m.texto("peticiones.csv")) return "`retocado.csv` es igual que el original.";
        const sello = m.texto("sello.txt")!.trim();
        return (m.salida.match(/[0-9a-f]{64}/g) ?? []).some((s) => s !== sello) || "Ahora calcula su sello con `bash sella.sh retocado.csv` y compáralo con `sello.txt`.";
      },
    },
    {
      titulo: "¿Dónde debe guardarse el sello?",
      texto: "El sello permite detectar el cambio, siempre que Iván no pueda recalcularlo.",
      opciones: [
        { texto: "En otro sistema, donde el operador no pueda escribir", bien: true, porque: "Si quien puede cambiar el registro puede cambiar también el sello, no ofrece ninguna garantía. Ese es el objetivo de la separación de funciones." },
        { texto: "Junto al registro, para no perderlo", porque: "Iván cambiaría los dos archivos a la vez y todo cuadraría." },
        { texto: "En ningún sitio: basta con hacer copias de seguridad", porque: "Una copia permite recuperar los datos, pero no indica cuál de las dos versiones es la auténtica." },
      ],
    },
  ],
};
