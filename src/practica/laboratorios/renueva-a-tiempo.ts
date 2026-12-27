import type { Laboratorio } from "../laboratorio.ts";
import { EXTENSIONES_WEB, raiz, seccion } from "./piezas.ts";

const estados = (salida: string) => Object.fromEntries([...salida.matchAll(/^(CADUCADO|REVOCADO|RENOVAR|bien)\s+(\w+)/gm)].map(([, e, n]) => [n, e]));

export const renuevaATiempo: Laboratorio = {
  id: "renueva-a-tiempo",
  titulo: "Renueva antes de que caduquen",
  remate: "de que caduquen",
  resumen: "Haz un inventario, renueva con un guion y descubre qué pasa si el reloj va mal.",
  minutos: 15,
  intro: "Una empresa de riego tiene cinco servicios con certificado, en `activos/`. Los certificados públicos duran cada vez menos: 200 días como máximo en 2026, 100 desde marzo de 2027 y 47 desde marzo de 2029. A mano ya no se puede.",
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
      texto: "Ejecuta `inventario.sh` y mira cómo está cada servicio.",
      orden: "bash inventario.sh",
      partes: [["inventario.sh", "comprueba cadena, fechas y revocación, y avisa si quedan menos de 15 días"]],
      comprueba: async (m) => Object.keys(estados(m.salida)).length >= 5 || undefined,
    },
    {
      titulo: "¿Cuáles hay que cambiar?",
      texto: "Hay uno caducado, otro revocado y otro al que le quedan seis días.",
      opciones: [
        { texto: "Los tres, y siempre con clave nueva", bien: true, porque: "La causa es distinta, pero la solución es la misma. Cambiar también la clave es obligatorio en el revocado, porque la robaron, y buena costumbre en los demás." },
        { texto: "Solo el caducado: los otros funcionan", porque: "El revocado lo rechazará quien mire la lista, y al otro le quedan días." },
        { texto: "Los cinco, por si acaso", porque: "No hace daño, pero los otros dos tienen un mes por delante. Un buen guion renueva cuando toca." },
      ],
    },
    {
      titulo: "Renueva los que tocan",
      texto: "Con un solo guion, emite otra vez los que no estén «bien», para 47 días, y repite el inventario.",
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
        { texto: "Cuando quede un tercio de su vida, y avisar si falla", bien: true, porque: "Quedan unos quince días de margen para reintentar y para que alguien mire. Muchos programas hacen exactamente eso." },
        { texto: "El último día, para aprovecharlos", porque: "Si ese día falla cualquier cosa, la web se cae." },
        { texto: "Cuando un cliente se queje", porque: "Es como se enteran muchas empresas, y siempre es tarde." },
      ],
    },
    {
      titulo: "Arranca con el reloj mal",
      texto: "Un sensor sin pila arranca creyendo que es 1 de enero de 2020 (el segundo 1577836800). Comprueba `activos/panel.pem` en esa fecha.",
      orden: "openssl verify -attime 1577836800 -CAfile ca.pem activos/panel.pem",
      comprueba: async (m) => /not yet valid|error 9 at/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Cómo lo arreglas?",
      texto: "Para el sensor, todos los certificados buenos son del futuro.",
      opciones: [
        { texto: "Dándole la hora por un canal fiable antes de comprobar nada", bien: true, porque: "Una pila, la última hora conocida guardada o un servidor de hora autenticado. Con certificados tan cortos, un reloj malo deja fuera al aparato." },
        { texto: "Diciéndole que no mire las fechas", porque: "Aceptaría también certificados caducados, con claves robadas hace años." },
        { texto: "Emitiendo un certificado de cincuenta años", porque: "Empezaría a valer hoy, y para el sensor hoy también es el futuro. Y una clave robada serviría medio siglo." },
      ],
    },
  ],
};
