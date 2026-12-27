import type { Laboratorio } from "../laboratorio.ts";
import { claveEC, raiz } from "./piezas.ts";

const hoja = (nombre: string, ca: string, uso: string, san: string) => `openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout ${nombre}.key -subj "/CN=${nombre}" -out h.csr
printf 'basicConstraints = critical, CA:FALSE\\nkeyUsage = critical, digitalSignature\\nextendedKeyUsage = ${uso}\\nsubjectAltName = ${san}\\n' > h.ext
openssl x509 -req -in h.csr -CA ${ca}.pem -CAkey ${ca}.key -days 7 -extfile h.ext -out ${nombre}.pem`;
const cuatro = "pedidos pruebas informes visita";
const cada = (orden: string) => `for c in ${cuatro}; do ${orden}; done`;
/** Qué clientes aparecen como aceptados en la salida de `openssl verify`. */
const aceptados = (salida: string) => [...salida.matchAll(/(\w+)\.pem: OK/g)].map(([, n]) => n);

export const dejaEntrarAQuienToca: Laboratorio = {
  id: "deja-entrar-a-quien-toca",
  titulo: "Autoriza solo al cliente correcto",
  remate: "al cliente correcto",
  resumen: "Un servicio exige certificado a sus clientes. Se conectan cuatro y solo uno debe tener acceso.",
  minutos: 15,
  intro: "Con mTLS, el cliente también presenta un certificado. En una explotación agrícola, el servicio `almacen` solo debe atender al programa `pedidos` de producción. Se conectan cuatro: `pedidos`, `pruebas`, `informes` y `visita`.",
  antes: `${raiz("raiz", "Raíz de la huerta")}
printf 'basicConstraints = critical, CA:TRUE, pathlen:0\\nkeyUsage = critical, keyCertSign, cRLSign\\n' > e.ext
for e in servicios visitantes; do
  ${claveEC("$e.key", "P-384")}
  openssl req -new -key $e.key -subj "/CN=Emisora de $e" -out e.csr
  openssl x509 -req -in e.csr -CA raiz.pem -CAkey raiz.key -days 1500 -extfile e.ext -out $e.pem
done
${hoja("pedidos", "servicios", "clientAuth", "URI:spiffe://huerta.example/produccion/pedidos")}
${hoja("pruebas", "servicios", "clientAuth", "URI:spiffe://huerta.example/pruebas/pedidos")}
${hoja("informes", "servicios", "serverAuth", "URI:spiffe://huerta.example/produccion/informes")}
${hoja("visita", "visitantes", "clientAuth", "email:visita@otra.example")}
cat servicios.pem visitantes.pem > emisoras.pem
rm h.csr h.ext e.csr e.ext raiz.key servicios.key visitantes.key informes.key visita.key`,
  pasos: [
    {
      titulo: "Comprueba a los cuatro",
      texto: "Actúa como el servicio `almacen`. Comprueba si cada certificado sirve para identificar a un cliente y llega hasta `raiz.pem`.",
      orden: cada("openssl verify -purpose sslclient -CAfile raiz.pem -untrusted emisoras.pem $c.pem"),
      partes: [
        ["-purpose sslclient", "exige que el certificado sirva para clientes"],
        ["-untrusted emisoras.pem", "las dos emisoras de la explotación: la de servicios y la de visitantes"],
      ],
      async comprueba(m) {
        const ok = aceptados(m.salida);
        if (ok.length === 4) return "Pasan los cuatro porque no has mirado el uso. Añade `-purpose sslclient`.";
        return (ok.length === 3 && !ok.includes("informes")) || undefined;
      },
    },
    {
      titulo: "¿Por qué se rechaza informes?",
      texto: "Lo ha firmado la emisora correcta y está en plazo.",
      opciones: [
        { texto: "Su certificado es de servidor, no de cliente", bien: true, porque: "Lleva `serverAuth` en lugar de `clientAuth`. Cada certificado indica sus usos, y quien lo comprueba debe exigirlos." },
        { texto: "Porque es de otra emisora", porque: "Es de la emisora de servicios, igual que `pedidos`." },
        { texto: "Porque ha caducado", porque: "Los cuatro se han emitido a la vez y duran siete días." },
      ],
    },
    {
      titulo: "Acepta solo a los servicios",
      texto: "`visita` pertenece a otra emisora y no debe tener acceso. Confía solo en `servicios.pem`, sin llegar a la raíz común.",
      orden: cada("openssl verify -partial_chain -purpose sslclient -CAfile servicios.pem $c.pem"),
      partes: [["-partial_chain", "acepta una cadena que termina en una intermedia de confianza"]],
      async comprueba(m) {
        const ok = aceptados(m.salida);
        return (/servicios\.pem/.test(m.orden) && ok.length === 2 && ok.includes("pedidos") && ok.includes("pruebas")) || undefined;
      },
    },
    {
      titulo: "Consulta la identidad de cada uno",
      texto: "Quedan `pedidos` y `pruebas`. Los dos son auténticos. Lee la identidad que lleva cada certificado en `subjectAltName`.",
      orden: "for c in pedidos pruebas; do openssl x509 -in $c.pem -noout -ext subjectAltName; done",
      comprueba: async (m) => (/produccion\/pedidos/.test(m.salida) && /pruebas\/pedidos/.test(m.salida)) || undefined,
    },
    {
      titulo: "Autoriza a un único cliente",
      texto: "Escribe en `permitidos.txt` la única identidad que puede entrar y comprueba a los cuatro contra esa lista.",
      orden: `echo "spiffe://huerta.example/produccion/pedidos" > permitidos.txt
${cada(`
  id=$(openssl x509 -in $c.pem -noout -ext subjectAltName | grep -o 'spiffe:[^ ,]*')
  grep -qxF "\${id:-nadie}" permitidos.txt && echo "$c: entra" || echo "$c: no tiene permiso"
`)}`,
      partes: [
        ["grep -qxF", "busca la línea exacta. Una coincidencia parcial admitiría nombres similares"],
        ["permitidos.txt", "conocer la identidad no es suficiente: hay que decidir qué puede hacer"],
      ],
      async comprueba(m) {
        const lista = m.texto("permitidos.txt")?.trim().split(/\s+/);
        if (!lista) return;
        if (lista.some((l) => /pruebas/.test(l))) return "También has autorizado al programa de pruebas.";
        return (lista.length === 1 && lista[0] === "spiffe://huerta.example/produccion/pedidos") || "La lista tiene que llevar solo `spiffe://huerta.example/produccion/pedidos`.";
      },
    },
    {
      titulo: "Utiliza un certificado ajeno",
      texto: "`pruebas` copia `pedidos.pem`, que es público, y lo presenta como propio. El servicio le pide que firme un reto al azar. Haz que firme con la clave que tiene, `pruebas.key`, y comprueba la firma con el certificado de `pedidos`.",
      orden: `openssl rand -hex 32 > reto.txt
openssl dgst -sha256 -sign pruebas.key -out reto.sig reto.txt
openssl x509 -in pedidos.pem -noout -pubkey > pedidos.pub
openssl dgst -sha256 -verify pedidos.pub -signature reto.sig reto.txt`,
      partes: [["reto.txt", "algo nuevo en cada conexión, para que no valga una firma grabada"]],
      comprueba: async (m) => /Verification failure/i.test(m.salida) || undefined,
    },
    {
      titulo: "¿Autenticar o autorizar?",
      texto: "Has hecho cuatro comprobaciones: uso, emisora, identidad y clave.",
      opciones: [
        { texto: "El certificado acredita quién se conecta; permitidos.txt, qué puede hacer", bien: true, porque: "Lo primero es autenticar y lo segundo, autorizar. Un servicio que solo valida el certificado admite a cualquier programa de la organización." },
        { texto: "El certificado ya da permiso para todo", porque: "El de `pruebas` es auténtico y no debe entrar." },
        { texto: "Con permitidos.txt no hace falta el certificado", porque: "Sin él, cualquiera escribiría el nombre permitido. La lista indica quién tiene permiso, pero no demuestra quién se conecta." },
      ],
    },
  ],
};
