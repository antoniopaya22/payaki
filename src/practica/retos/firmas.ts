import type { Reto } from "../reto.ts";
import { claveEC, raiz } from "../laboratorios/piezas.ts";

const VERSIONES = ["3.1", "3.2", "3.3", "3.4", "3.5"];
const OCULTO = "c2VuZCAvZXRjL3Bhc3N3ZCB0cmFzdGVyby5leGFtcGxlCg=="; // send /etc/passwd trastero.example

export const firmas: Reto[] = [
  {
    id: "este-contrato-no-lo-firme-yo",
    titulo: "Este contrato no lo firmé yo",
    dificultad: 2,
    familia: "firmas",
    tema: "mensaje",
    minutos: 15,
    gancho: "Cinco contratos, cinco firmas y una que no cuadra.",
    historia: "Florentino jura que uno de estos cinco contratos no lo ha firmado él. En `contratos`, cada uno lleva su firma, `.sig`, y el certificado con el que se firmó, `.pem`. La autoridad de la que se fía el club es `autoridad.pem`.",
    encargo: "Averigua cuál es el falso.",
    antes: `${raiz("autoridad", "Autoridad del Club")}
mkdir contratos x
${raiz("x/falsa", "Autoridad del Club")}
for n in 1 2 3 4 5; do
  printf 'Contrato %s\\nCláusula de salida: %s millones\\nFirmado: Florentino\\n' $n $((n * 35 % 90 + 10)) > contratos/$n.txt
  ca=autoridad; [ $n = 4 ] && ca=x/falsa
  ${claveEC("x/f.key")}
  openssl req -new -key x/f.key -subj "/CN=Florentino" -out x/f.csr
  printf 'basicConstraints = critical, CA:FALSE\\nkeyUsage = critical, digitalSignature\\n' > x/f.ext
  openssl x509 -req -in x/f.csr -CA $ca.pem -CAkey $ca.key -days 300 -extfile x/f.ext -out contratos/$n.pem
  openssl dgst -sha256 -sign x/f.key -out contratos/$n.sig contratos/$n.txt
done
rm -r x autoridad.key`,
    respuesta: { pregunta: "¿Qué contrato es falso?", buenas: ["4", "el 4", "contrato 4", "el cuatro", "cuatro"] },
    pistas: [
      "Comprueba las cinco firmas. Para eso necesitas la clave pública, que se saca del certificado con `openssl x509 -in contratos/1.pem -noout -pubkey`.",
      "Las cinco firmas son correctas, cada una con su certificado. Así que el problema está en otro sitio.",
      "¿Quién ha firmado cada certificado? El nombre lo escribe cualquiera. Pregúntaselo a `openssl verify -CAfile autoridad.pem contratos/*.pem`.",
    ],
    solucion: `for n in 1 2 3 4 5; do
  openssl x509 -in contratos/$n.pem -noout -pubkey > publica.pem
  echo "$n: $(openssl dgst -sha256 -verify publica.pem -signature contratos/$n.sig contratos/$n.txt)"
done
openssl verify -CAfile autoridad.pem contratos/*.pem`,
    final: [
      "Las cinco firmas eran correctas. El cuarto certificado también decía «Florentino» y también decía «Autoridad del Club», pero lo firmó otra clave.",
      "Que la firma cuadre solo te dice que encaja con esa clave pública. Para saber de quién es la clave hay que seguir el certificado hasta una autoridad de la que ya te fiabas.",
    ],
  },
  {
    id: "una-actualizacion-muy-rara",
    titulo: "Una actualización muy rara",
    dificultad: 2,
    familia: "firmas",
    tema: "uso",
    minutos: 15,
    gancho: "Las cinco versiones están bien firmadas por el fabricante. Una trae regalo.",
    historia: "Un proveedor publica las versiones de su programa en `versiones`, cada una con su firma. Su clave pública es `proveedor.pub`. Desde hace unos días, uno de los equipos que actualizaron envía datos a un sitio que nadie conoce.",
    encargo: "Encuentra la versión con sorpresa y averigua a qué dirección envía los datos.",
    antes: `mkdir versiones
openssl genpkey -algorithm ED25519 -out p.key
openssl pkey -in p.key -pubout -out proveedor.pub
for v in ${VERSIONES.join(" ")}; do
  {
    printf '#!/bin/sh\\n# Copias de seguridad, version %s\\n' $v
    printf 'ORIGEN=/datos\\nDESTINO=/copias\\n'
    [ $v != 3.1 ] && printf 'REINTENTOS=3\\n'
    [ $v = 3.4 ] && printf 'AJUSTES=${OCULTO}\\n'
    printf 'tar -cf "$DESTINO/$(date +%%F).tar" "$ORIGEN"\\n'
    [ $v = 3.4 ] && printf 'echo "$AJUSTES" | base64 -d | sh\\n'
    [ $v = 3.5 ] && printf 'find "$DESTINO" -mtime +30 -delete\\n'
    printf 'echo "Copia hecha"\\n'
  } > versiones/$v.sh
  openssl pkeyutl -sign -rawin -inkey p.key -in versiones/$v.sh -out versiones/$v.sig
done
rm p.key`,
    respuesta: { pregunta: "¿A qué dirección envía los datos?", buenas: ["trastero.example"] },
    pistas: [
      "Puedes comprobar las cinco firmas con `openssl pkeyutl -verify -rawin -pubin -inkey proveedor.pub -in … -sigfile …`. Pero ya te adelanto que las cinco son buenas.",
      "Entonces hay que leer los programas. Con `diff versiones/3.3.sh versiones/3.4.sh` ves solo lo que cambia de una versión a otra.",
      "La línea `AJUSTES` de la 3.4 está en Base64, que no es un cifrado. Pásala por `base64 -d`, pero sin el `| sh` del final.",
    ],
    solucion: `for v in ${VERSIONES.join(" ")}; do openssl pkeyutl -verify -rawin -pubin -inkey proveedor.pub -in versiones/$v.sh -sigfile versiones/$v.sig; done
diff versiones/3.3.sh versiones/3.4.sh
grep AJUSTES= versiones/3.4.sh | cut -d= -f2- | base64 -d`,
    final: [
      "La 3.4 lleva una firma correcta del proveedor. Alguien se coló en sus equipos y metió el código antes de firmar. En 2020 pasó justo esto con SolarWinds, y miles de empresas instalaron la actualización sin sospechar.",
      "La firma te dice quién lo publica y que nadie lo ha tocado después. Que el programa sea bueno es otra pregunta.",
    ],
  },
];
