import type { Reto } from "../reto.ts";
import { claveEC, raiz } from "../laboratorios/piezas.ts";

const VERSIONES = ["3.1", "3.2", "3.3", "3.4", "3.5"];
const OCULTO = "c2VuZCAvZXRjL3Bhc3N3ZCB0cmFzdGVyby5leGFtcGxlCg=="; // send /etc/passwd trastero.example

export const firmas: Reto[] = [
  {
    id: "este-contrato-no-lo-firme-yo",
    titulo: "El contrato que Florentino no firmó",
    dificultad: 2,
    familia: "firmas",
    tema: "firmas",
    minutos: 15,
    gancho: "Cinco contratos firmados y uno falso.",
    historia: "Florentino asegura que no ha firmado uno de estos cinco contratos. En `contratos`, cada uno tiene su firma, `.sig`, y el certificado con el que se firmó, `.pem`. La autoridad en la que confía el club es `autoridad.pem`.",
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
      "Comprueba las cinco firmas. Necesitas la clave pública de cada certificado, que se obtiene con `openssl x509 -in contratos/1.pem -noout -pubkey`.",
      "Las cinco firmas son correctas con su certificado, así que el problema es otro.",
      "Comprueba quién ha firmado cada certificado, porque el nombre no es una garantía: `openssl verify -CAfile autoridad.pem contratos/*.pem`.",
    ],
    solucion: `for n in 1 2 3 4 5; do
  openssl x509 -in contratos/$n.pem -noout -pubkey > publica.pem
  echo "$n: $(openssl dgst -sha256 -verify publica.pem -signature contratos/$n.sig contratos/$n.txt)"
done
openssl verify -CAfile autoridad.pem contratos/*.pem`,
    final: [
      "Las cinco firmas eran correctas. El cuarto certificado también indicaba «Florentino» y «Autoridad del Club», pero lo había firmado otra clave.",
      "Una firma correcta solo demuestra que se corresponde con una clave pública. Para saber a quién pertenece hay que seguir la cadena del certificado hasta una autoridad de confianza.",
    ],
  },
  {
    id: "una-actualizacion-muy-rara",
    titulo: "Una actualización sospechosa",
    dificultad: 2,
    familia: "firmas",
    tema: "firmas",
    minutos: 15,
    gancho: "Las cinco versiones están firmadas por el fabricante. Una contiene código malicioso.",
    historia: "Un proveedor publica en `versiones` su programa, con una firma para cada versión. Su clave pública es `proveedor.pub`. Desde hace unos días, uno de los equipos actualizados envía datos a una dirección desconocida.",
    encargo: "Localiza la versión alterada y averigua a qué dirección envía los datos.",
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
      "Puedes comprobar las cinco firmas con `openssl pkeyutl -verify -rawin -pubin -inkey proveedor.pub -in … -sigfile …`. Todas son correctas.",
      "Hay que revisar el código. Con `diff versiones/3.3.sh versiones/3.4.sh` verás solo las diferencias entre dos versiones.",
      "La línea `AJUSTES` de la 3.4 está en Base64, que no es un cifrado. Decodifícala con `base64 -d`, sin el `| sh` del final.",
    ],
    solucion: `for v in ${VERSIONES.join(" ")}; do openssl pkeyutl -verify -rawin -pubin -inkey proveedor.pub -in versiones/$v.sh -sigfile versiones/$v.sig; done
diff versiones/3.3.sh versiones/3.4.sh
grep AJUSTES= versiones/3.4.sh | cut -d= -f2- | base64 -d`,
    final: [
      "La 3.4 tiene una firma correcta del proveedor. Un atacante accedió a sus sistemas e introdujo el código antes de la firma. En 2020 ocurrió con SolarWinds, y miles de organizaciones instalaron la actualización.",
      "La firma acredita quién publica el programa y que no se ha modificado después. No garantiza que el programa sea seguro.",
    ],
  },
];
