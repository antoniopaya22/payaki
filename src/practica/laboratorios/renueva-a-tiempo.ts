import type { Laboratorio } from "../laboratorio.ts";
import { EXTENSIONES_WEB, raiz, seccion } from "./piezas.ts";

const estados = (salida: string) => Object.fromEntries([...salida.matchAll(/^(CADUCADO|REVOCADO|RENOVAR|bien)\s+(\w+)/gm)].map(([, e, n]) => [n, e]));

export const renuevaATiempo: Laboratorio = {
  id: "renueva-a-tiempo",
  titulo: "Automatiza la renovación de certificados",
  remate: "de certificados",
  resumen: "Haz un inventario, renueva con un script y analiza qué ocurre con un reloj incorrecto.",
  minutos: 15,
  plano: true,
  intro: "Una empresa de riego tiene cinco servicios con certificado, en `activos/`. Los certificados públicos duran cada vez menos: 200 días como máximo en 2026, 100 desde marzo de 2027 y 47 desde marzo de 2029. La gestión manual ya no es viable.",
  archivos: {
    "ca.cnf": `[ca]\ndefault_ca = ca\n\n${seccion("ca")}`,
    "registro.txt": "",
    "numero-de-lista": "01\n",
    "web.ext": EXTENSIONES_WEB,
    "emite.sh": `# Crea una clave nueva y emite el certificado de un servicio.
# Uso: bash emite.sh NOMBRE DÍAS
{ cat web.ext; echo "subjectAltName = DNS:$1.riego.example"; } > t.ext
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout activos/$1.key -subj "/CN=$1.riego.example" -out t.csr 2>/dev/null
openssl x509 -req -in t.csr -CA ca.pem -CAkey ca.key -days $2 -extfile t.ext -out activos/$1.pem 2>/dev/null
rm t.csr t.ext
echo "$1: emitido para $2 días"
`,
    "inventario.sh": `# Dice cómo está cada certificado de activos/.
for c in activos/*.pem; do
  nombre=$(basename $c .pem)
  r=$(openssl verify -crl_check -CAfile ca.pem -CRLfile lista.crl $c 2>&1)
  case "$r" in
    *expired*) estado=CADUCADO ;;
    *revoked*) estado=REVOCADO ;;
    *": OK") if openssl x509 -in $c -noout -checkend $(( 15 * 86400 )) > /dev/null; then estado=bien; else estado=RENOVAR; fi ;;
    *) estado=REVISAR ;;
  esac
  echo "$estado $nombre $(openssl x509 -in $c -noout -enddate | cut -d= -f2)"
done
`,
  },
  antes: `mkdir activos
${raiz("ca", "CA de riego")}
bash emite.sh panel 47; bash emite.sh api 6; bash emite.sh mapas 47; bash emite.sh avisos 47; bash emite.sh bomba 47
openssl req -new -key activos/bomba.key -subj "/CN=bomba.riego.example" -out t.csr
openssl x509 -req -in t.csr -CA ca.pem -CAkey ca.key -not_before 20250101000000Z -not_after 20250217000000Z -extfile web.ext -out activos/bomba.pem
rm t.csr
openssl ca -config ca.cnf -revoke activos/mapas.pem -crl_reason keyCompromise
openssl ca -config ca.cnf -gencrl -out lista.crl`,
  pasos: [
    {
      titulo: "Haz el inventario",
      texto: "Ejecuta `inventario.sh` y consulta el estado de cada servicio.",
      orden: "bash inventario.sh",
      partes: [["inventario.sh", "comprueba cadena, fechas y revocación, y avisa si quedan menos de 15 días"]],
      comprueba: async (m) => Object.keys(estados(m.salida)).length >= 5 || undefined,
    },
    {
      titulo: "¿Cuáles hay que renovar?",
      texto: "Hay uno caducado, otro revocado y otro al que le quedan seis días.",
      opciones: [
        { texto: "Los tres, y siempre con clave nueva", bien: true, porque: "La causa es distinta, pero la solución es la misma. Cambiar también la clave es obligatorio en el revocado, porque se robó, y recomendable en los demás." },
        { texto: "Solo el caducado: los otros funcionan", porque: "El revocado lo rechazará quien consulte la lista, y al otro le quedan días." },
        { texto: "Los cinco, como precaución", porque: "No supone un riesgo, pero a los otros dos les queda un mes. Un proceso bien diseñado renueva cuando corresponde." },
      ],
    },
    {
      titulo: "Renueva los que lo necesitan",
      texto: "Con un solo script, emite otra vez los que no estén «bien», para 47 días, y repite el inventario.",
      orden: `for n in $(bash inventario.sh | grep -v '^bien' | cut -d' ' -f2); do bash emite.sh $n 47; done
bash inventario.sh`,
      partes: [
        ["grep -v '^bien'", "quita de la lista los que están bien"],
        ["cut -d' ' -f2", "se queda con el nombre"],
      ],
      async comprueba(m) {
        const e = estados(m.salida);
        if (Object.keys(e).length < 5) return;
        const mal = Object.keys(e).filter((n) => e[n] !== "bien");
        return !mal.length || (mal.length < 3 ? `Todavía falta: ${mal.join(", ")}.` : undefined);
      },
    },
    {
      titulo: "¿Cuándo hay que renovar?",
      texto: "Tus certificados duran 47 días. La CA puede estar averiada dos o tres días.",
      opciones: [
        { texto: "Cuando quede un tercio de su vida, y avisar si falla", bien: true, porque: "Queda un margen de unos quince días para reintentar y para que alguien intervenga. Es lo que hacen muchos programas." },
        { texto: "El último día, para aprovechar toda su duración", porque: "Si ese día se produce cualquier fallo, el servicio se interrumpe." },
        { texto: "Cuando un cliente avise del error", porque: "Es una situación frecuente, pero en ese momento el servicio ya está interrumpido." },
      ],
    },
    {
      titulo: "Arranca con la hora incorrecta",
      texto: "Un sensor sin batería arranca con fecha de 1 de enero de 2020 (el segundo 1577836800). Comprueba `activos/panel.pem` en esa fecha.",
      orden: "openssl verify -attime 1577836800 -CAfile ca.pem activos/panel.pem",
      comprueba: async (m) => /not yet valid|error 9 at/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Cuál es la solución?",
      texto: "Para el sensor, todos los certificados válidos tienen una fecha de inicio futura.",
      opciones: [
        { texto: "Obtener la hora por un canal fiable antes de comprobar ningún certificado", bien: true, porque: "Una pila, la última hora conocida guardada o un servidor de hora autenticado. Con certificados de corta duración, un reloj incorrecto deja el dispositivo sin servicio." },
        { texto: "Desactivar la comprobación de fechas", porque: "Aceptaría también certificados caducados, con claves robadas hace años." },
        { texto: "Emitir un certificado de cincuenta años", porque: "Sería válido desde hoy, y para el sensor hoy también es una fecha futura. Además, una clave robada se podría utilizar durante medio siglo." },
      ],
    },
  ],
};
