// Errores que se cometen de verdad en cada paso, y qué tiene que decir la corrección.
type Torpezas = Record<string, Record<string, [orden: string, dice: RegExp][]>>;

const EC = (curva: string, salida: string) => `openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:${curva} -out ${salida}`;

export const torpezas: Torpezas = {
  "firma-un-documento": {
    "Crea la clave privada de Ana": [["echo hola > ana.key", /no es una clave privada/], ["openssl genpkey -algorithm X25519 -out ana.key", /X25519 no sirve/]],
    "Saca la clave pública": [["openssl pkey -in ana.key -out ana.pub", /contiene la clave privada/], [`${EC("P-256", "otra.key")}; openssl pkey -in otra.key -pubout -out ana.pub`, /no es la pareja/]],
    "Firma el contrato": [["openssl dgst -sha512 -sign ana.key -out contrato.sig contrato.txt", /no es la firma SHA-256/]],
    "Cambia el precio y vuelve a comprobar": [["sed -i 's/120/12/' contrato.txt", /Comprueba la firma otra vez/]],
  },
  "cambia-un-mensaje-cifrado": {
    "Cifra la orden": [["openssl rand -hex 32 > clave.hex; openssl rand -hex 16 > iv.hex; openssl enc -aes-256-cbc -K $(cat clave.hex) -iv $(cat iv.hex) -in orden.txt -out orden.enc", /-aes-256-ctr/]],
    "Sé el intruso: riega 915 minutos": [["bash cambia-letra.sh orden.enc 25 1 9 falsa.enc", /posición \(24\)/], ["bash cambia-letra.sh orden.enc 24 0 9 falsa.enc", /Ahora descífralo/]],
    "Añade una etiqueta con clave": [["openssl rand -hex 32 > clave-mac.hex; openssl dgst -sha256 -out orden.mac orden.enc", /sin clave/]],
    "Hazlo todo de una vez": [["openssl cms -encrypt -aes-256-cbc -secretkey $(cat clave.hex) -secretkeyid 01 -binary -in orden.txt -outform DER -out orden.cms", /no con GCM/]],
  },
  "un-archivo-para-dos": {
    "Usa una clave de usar y tirar": [["openssl rand -out clave.bin 32; openssl cms -encrypt -aes-256-gcm -secretkey $(openssl rand -hex 32) -secretkeyid 01 -binary -in historial.txt -outform DER -out historial.cms", /no se abre con la clave/]],
    "Protege esa clave para cada uno": [["openssl pkeyutl -encrypt -pubin -inkey omar.pub -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -in clave.bin -out clave.omar; cp clave.omar clave.vera", /`clave.vera` no se abre/]],
  },
  "una-descarga-de-fiar": {
    "Publica la huella": [["openssl dgst -md5 bascula.fw > SUMAS", /no lleva la huella SHA-256/]],
    "Sé el dueño del espejo": [
      ["mkdir espejo; cp bascula.fw espejo/", /igual que el bueno/],
      ["mkdir espejo; sed 's/1.000/1.080/' bascula.fw > espejo/bascula.fw", /Falta su huella/],
      ["mkdir espejo; sed 's/1.000/1.080/' bascula.fw > espejo/bascula.fw; cp SUMAS espejo/", /todavía lleva otra huella/],
    ],
    "Firma la lista": [["openssl genpkey -algorithm ED25519 -out fabrica.key; openssl pkey -in fabrica.key -pubout -out fabrica.pub; openssl pkeyutl -sign -rawin -inkey fabrica.key -in bascula.fw -out SUMAS.sig", /no es la firma de `SUMAS`/]],
    "Sáltate también la firma": [["cp fabrica.pub SUMAS.sig espejo/", /Esa es la clave del fabricante/]],
  },
  "adivina-el-voto": {
    "Cifra con relleno al azar": [["printf 'VOTO: sauce' > voto.txt; openssl pkeyutl -encrypt -pubin -inkey jurado.pub -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -in voto.txt -out a.enc; cp a.enc b.enc", /son iguales/]],
    "Firma el acta": [["echo 'Gana el sauce' > acta.txt; openssl dgst -sha256 -sign jurado.key -out acta.sig acta.txt", /relleno antiguo/]],
  },
  "alguien-en-medio": {
    "Crea las dos parejas": [["openssl genpkey -algorithm ED25519 -out faro.key; openssl pkey -in faro.key -pubout -out faro.pub", /hace falta X25519/]],
    "Calcula el secreto en cada lado": [["openssl pkeyutl -derive -inkey faro.key -peerkey faro.pub -out z.faro; openssl pkeyutl -derive -inkey barco.key -peerkey faro.pub -out z.barco", /No es el mismo secreto/]],
    "Métete en medio": [["openssl genpkey -algorithm X25519 -out niebla.key; openssl pkey -in niebla.key -pubout -out niebla.pub", /Ya tienes tu pareja/]],
    "Firma la clave del faro": [["openssl pkeyutl -sign -rawin -inkey faro-id.key -in barco.pub -out faro.sig", /no es la firma de `faro.pub`/]],
  },
  "crea-tu-ca": {
    "Crea la clave de la raíz": [["openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out raiz.key", /2048 bits/], [EC("P-256", "raiz.key"), /256 bits/]],
    "Crea su certificado": [
      ["openssl req -new -key raiz.key -subj /CN=Raiz -out raiz.pem", /te ha faltado `-x509`/],
      ["openssl req -x509 -new -key raiz.key -subj /CN=Raiz -days 30 -out raiz.pem", /menos de un año/],
      ["openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-384 -noenc -keyout x.key -subj /CN=Raiz -days 3650 -out raiz.pem", /otra clave/],
      ["openssl req -x509 -new -key raiz.key -subj /CN=Raiz -days 3650 -addext basicConstraints=critical,CA:FALSE -out raiz.pem", /CA:TRUE/],
    ],
  },
  "ca-intermedia": {
    "Pide el certificado de la intermedia": [
      ["openssl req -new -key raiz.key -subj /CN=I -out intermedia.csr; cp raiz.key intermedia.key", /usando la clave de la raíz/],
      ["openssl req -x509 -new -newkey ec -pkeyopt ec_paramgen_curve:P-384 -noenc -keyout intermedia.key -subj /CN=I -out intermedia.csr", /no es una solicitud/],
    ],
    "Decide qué podrá hacer": [["echo 'basicConstraints = critical, CA:TRUE' > intermedia.ext", /Falta `pathlen:0`/], ["echo 'keyUsage = keyCertSign' > intermedia.ext", /falta `basicConstraints`/]],
    "Fírmalo con la raíz": [
      ["openssl x509 -req -in intermedia.csr -CA raiz.pem -CAkey raiz.key -days 1825 -out intermedia.pem", /Te ha faltado `-extfile/],
      ["openssl x509 -req -in intermedia.csr -key intermedia.key -days 1825 -extfile intermedia.ext -out intermedia.pem", /No lo firma tu raíz/],
    ],
  },
  "certificado-de-web": {
    "Como CA: decide qué certificas": [["echo 'extendedKeyUsage = serverAuth' > web.ext", /falta `subjectAltName`/], ["printf 'basicConstraints=CA:TRUE\\nextendedKeyUsage=serverAuth\\nsubjectAltName=DNS:tienda.example\\n' > web.ext", /podría emitir certificados/]],
    "Fírmalo con la intermedia": [
      ["openssl x509 -req -in web.csr -CA intermedia.pem -CAkey intermedia.key -days 90 -out web.pem", /Te ha faltado `-extfile/],
      ["openssl x509 -req -in web.csr -CA intermedia.pem -CAkey intermedia.key -days 900 -extfile web.ext -out web.pem", /Dura demasiado/],
    ],
    Arréglalo: [["openssl verify -CAfile raiz.pem -untrusted intermedia.pem web.pem", /verify_hostname/]],
    "Prepara lo que enviará el servidor": [
      ["cat intermedia.pem web.pem > cadena.pem", /al revés/],
      ["cat web.pem intermedia.pem raiz.pem > cadena.pem", /raíz sobra/],
      ["cat web.key web.pem > cadena.pem", /clave privada/],
    ],
  },
  "revoca-un-certificado": {
    "Prepara el registro de la CA": [["touch registro.txt numero-de-lista", /número de dos cifras/]],
    "Anula el certificado": [["openssl ca -config ca.cnf -revoke web.pem", /sin decir por qué/]],
    "Publica la lista": [["mv registro.txt r; touch registro.txt; openssl ca -config ca.cnf -gencrl -out lista.crl", /vacía o no incluye/]],
    "Comprueba con la lista": [["openssl verify -CAfile raiz.pem -untrusted intermedia.pem -crl_check web.pem", /-CRLfile lista.crl/]],
  },
  "revisa-una-solicitud": {
    "Sé una CA descuidada": [["openssl x509 -req -in quesos.csr -CA raiz.pem -CAkey raiz.key -out descuido.pem", /sin copiar lo que pedía/]],
    "Sé el puesto de quesos": [["openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout f.key -subj /CN=pagos.mercado.example -out falso.pem", /no está firmado con `quesos.key`/]],
    "Emítelo bien": [
      ["openssl x509 -req -in quesos.csr -CA raiz.pem -CAkey raiz.key -copy_extensions copyall -out quesos.pem", /Sigue siendo una CA/],
      ["printf 'subjectAltName=DNS:quesos.mercado.example,DNS:pagos.mercado.example\\n' > e; openssl x509 -req -in quesos.csr -CA raiz.pem -CAkey raiz.key -extfile e -out quesos.pem", /Sigue valiendo para `pagos/],
      ["openssl x509 -req -in quesos.csr -CA raiz.pem -CAkey raiz.key -out quesos.pem", /No lleva el nombre/],
    ],
  },
  "responde-a-una-clave-filtrada": {
    "Renuévalo como tu compañero": [["openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout r.key -subj /CN=x -out r.csr; openssl x509 -req -in r.csr -CA ca.pem -CAkey ca.key -out renovado.pem", /ya lleva otra clave/]],
    "Cambia de clave": [
      ["openssl x509 -req -in reservas.csr -CA ca.pem -CAkey ca.key -extfile web.ext -out nueva.pem", /Vuelve a ser la clave filtrada/],
      ["openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout nueva.key -subj /CN=x -out nueva.csr; openssl x509 -req -in nueva.csr -CA ca.pem -CAkey ca.key -out nueva.pem", /Le faltan los nombres/],
    ],
    "Revoca los dos antiguos": [
      ["openssl ca -config ca.cnf -revoke reservas.pem -crl_reason keyCompromise; openssl ca -config ca.cnf -gencrl -out hoy.crl", /falta uno de los dos/],
      ["openssl ca -config ca.cnf -revoke reservas.pem", /publica la lista/],
      ["openssl ca -config ca.cnf -revoke reservas.pem; openssl ca -config ca.cnf -revoke renovado.pem; openssl ca -config ca.cnf -gencrl -out hoy.crl", /no dice el motivo/],
    ],
    "Compara dos clientes": [["openssl verify -CAfile ca.pem -crl_check -CRLfile hoy.crl reservas.pem", /uno de los dos/]],
  },
  "roban-la-clave-de-una-ca": {
    "Revoca la emisora robada": [
      ["openssl ca -config ca.cnf -name emisora-1 -revoke emisora-1/ca.pem", /tiene que anularla la raíz/],
      ["openssl ca -config ca.cnf -name raiz-a -revoke emisora-1/ca.pem -crl_reason CACompromise", /Publica su lista/],
    ],
    "Mide lo que se ha caído": [["openssl verify -crl_check_all -CRLfile listas.crl -CAfile raiz-a/ca.pem -untrusted emisora-2/ca.pem becas.pem", /uno de los dos/]],
    "Empeóralo: roban también la raíz": [["openssl ca -config ca.cnf -name raiz-a -gencrl -out ataque.crl; cat ataque.crl emisora-1/ca.crl emisora-2/ca.crl > recibidas.crl; openssl verify -crl_check_all -CRLfile recibidas.crl -CAfile raiz-a/ca.pem -untrusted emisora-1/ca.pem falso.pem", /todavía incluye a la emisora/]],
    "Pásate a la raíz de reserva": [
      ["openssl x509 -req -in emisora-2/ca.csr -CA raiz-b/ca.pem -CAkey raiz-b/ca.key -out emisora-2/nueva.pem", /no es una CA/],
      ["openssl x509 -req -in emisora-2/ca.csr -CA raiz-a/ca.pem -CAkey raiz-a/ca.key -extfile emisora.ext -out emisora-2/nueva.pem", /todavía no valida/],
    ],
  },
  "audita-una-ca": {
    "Busca quien se aprueba a sí mismo": [["cat peticiones.csv", /saca solo la que incumple/]],
    "Intenta tapar el rastro": [["cp peticiones.csv retocado.csv", /igual que el original/], ["sed 's/pide=ivan/pide=nora/' peticiones.csv > retocado.csv", /calcula su sello/]],
  },
  "un-certificado-que-no-pediste": {
    "Calcula la huella del sospechoso": [["bash arbol.sh hoja registro/3.pem > hoja.txt", /registro\/3/], ["cat registro/2.pem > hoja.txt", /solo una huella/]],
    "Comprueba que está en el registro": [["nodo=$(bash arbol.sh nodo $(cat vecina.txt) $(cat hoja.txt)); bash arbol.sh nodo $(cat izquierda.txt) $nodo; cat raiz.txt", /El orden importa/]],
  },
  "cambia-la-clave-maestra": {
    "Cifra los datos": [["openssl rand -out datos.key 32; openssl cms -encrypt -aes-256-cbc -secretkey $(xxd -p -c 99 datos.key) -secretkeyid 01 -binary -in socios.csv -outform DER -out socios.cms", /AES-256-GCM/]],
    "Mete esa clave en un sobre": [["openssl rand -hex 32 > maestra.hex; openssl enc -id-aes256-wrap -K $(cat maestra.hex) -iv A6A6A6A6A6A6A6A6 -in datos.key -out sobre.bin", /sigue ahí, sin cifrar/]],
    "Rota la maestra": [["openssl rand -hex 32 > maestra-2.hex; openssl rand -out otra 32; openssl enc -id-aes256-wrap -K $(cat maestra-2.hex) -iv A6A6A6A6A6A6A6A6 -in otra -out sobre-2.bin", /hay otra clave/], ["openssl rand -hex 32 > maestra-2.hex; cp sobre.bin sobre-2.bin", /no se abre con `maestra-2.hex`/]],
    "Destruye las maestras": [["rm maestra.hex", /Queda `maestra-2.hex`/]],
  },
  "adivina-una-clave": {
    "Haz una clave como es debido": [["openssl genpkey -algorithm ED25519 -out nueva.key; echo hola1234 > secreto.txt", /es corta/]],
    "Guárdala cifrada": [
      ["openssl pkcs8 -topk8 -in nueva.key -passout file:secreto.txt -out guardada.key", /sin scrypt/],
      ["openssl pkcs8 -topk8 -in nueva.key -nocrypt -out guardada.key", /no está cifrada/],
      ["openssl pkcs8 -topk8 -in nueva.key -scrypt -passout file:secreto.txt -out guardada.key", /sigue ahí/],
      ["openssl pkcs8 -topk8 -in nueva.key -scrypt -passout pass:otra -out guardada.key", /no se abre con la contraseña/],
    ],
  },
  "compara-cuatro-firmas": {
    "Firma con las cuatro": [["for a in rsa ec ed ml; do openssl pkeyutl -sign -rawin -inkey $a.key -in acta.txt -out $a.sig; done", /relleno PSS/]],
    "Firma dos veces lo mismo": [["cp ec.sig ec2.sig; cp ed.sig ed2.sig", /es una copia/]],
    "Falsifica una etiqueta con clave compartida": [["openssl rand -hex 32 > compartida.hex; sed 's/850/950/' acta.txt > falsa.txt; openssl dgst -sha256 -out falsa.mac falsa.txt", /no es el HMAC/]],
  },
  "arregla-una-web": {
    "Arregla lo que se envía": [["cat emisora.pem directo.pem > servido.pem", /al revés/], ["cat directo.pem emisora.pem raiz.pem > servido.pem", /La raíz sobra/]],
    "Corrige la configuración": [["sed -i 's/directo-2025.key/directo.key/; s/servido.pem/directo.pem/' sitio.conf", /tiene que seguir siendo/]],
  },
  "en-quien-confia-un-equipo": {
    "Instala la raíz nueva": [["cp nueva.pem equipo/", /no la encuentra/]],
    "Retira la raíz vieja": [["rm equipo/*", /también la nueva/]],
  },
  "deja-entrar-a-quien-toca": {
    "Comprueba a los cuatro": [["for c in pedidos pruebas informes visita; do openssl verify -CAfile raiz.pem -untrusted emisoras.pem $c.pem; done", /no has mirado el uso/]],
    "Da permiso a uno": [["echo spiffe://huerta.example/pruebas/pedidos > permitidos.txt", /programa de pruebas/], ["echo pedidos > permitidos.txt", /tiene que llevar solo/]],
  },
  "una-conexion-segura-a-mano": {
    "Acuerda el secreto": [["openssl pkeyutl -derive -inkey navegador.key -peerkey navegador.pub -out secreto.bin", /no es el que calcula el servidor/]],
    "Sé el servidor: firma la conversación": [["cat navegador.pub servidor.pub > conversacion.txt", /falta algo/], ["cat navegador.pub servidor.pub web.pem > conversacion.txt", /Ahora fírmala/]],
    "Sé el navegador: compruébalo todo": [["openssl verify -CAfile raiz.pem -purpose sslserver -verify_hostname tienda.example web.pem", /Comprueba también la firma/]],
  },
  "un-programa-que-durara": {
    "Firma el programa": [["openssl cms -sign -binary -in actualizador.sh -signer sellador.pem -inkey sellador.key -certfile emisora.pem -outform DER -out actualizador.p7s", /no sirve para programas/]],
    "Intenta colar el troyano": [["openssl cms -verify -binary -inform DER -in troyano.p7s -content troyano.sh -CAfile raiz.pem -purpose codesign -out /dev/null", /Una de las dos/]],
    "Pide un sello de tiempo": [["openssl ts -query -data actualizador.sh -sha256 -cert -out s.tsq; openssl ts -reply -config sello.cnf -queryfile s.tsq -signer sellador.pem -inkey sellador.key -chain emisora.pem -out sello.tsr", /no es de `actualizador.p7s`/]],
  },
  "cinco-contratos": {
    "Compruébalo todo": [["for n in 1 2 3 4 5; do openssl cms -verify -binary -inform DER -in $n.p7s -content contrato.txt -CAfile ca.pem -out /dev/null; done", /Uno de ellos está anulado/]],
    "Escribe tu dictamen": [["printf '1 caducado\\n2 uso\\n3 valido\\n4 valido\\n5 valido\\n' > dictamen.txt", /Revisa las firmas 4, 5/]],
  },
  "repite-un-inicio-de-sesion": {
    "Cámbialo por una clave": [["openssl genpkey -algorithm ED25519 -out lucia.key; openssl pkey -in lucia.key -out lucia.pub", /-pubout/]],
    "Firma esta sesión": [["echo usuario=lucia > sesion-1.txt; openssl pkeyutl -sign -rawin -inkey lucia.key -in sesion-1.txt -out firma.bin", /lo que hace única/]],
  },
  "entra-por-ssh": {
    "Apunta la buena": [["echo \"faro.example $(cat respuesta-a.pub)\" > known_hosts", /clave del intruso/], ["cat respuesta-b.pub > known_hosts", /empieza por el nombre/]],
    "Crea tu clave": [
      ["openssl genpkey -algorithm ED25519 -out mia.key; bash clave-ssh.sh mia.key yo > mia.pub", /sin cifrar/],
      ["openssl genpkey -algorithm ED25519 -out mia.key; openssl pkey -in mia.key -pubout -out mia.pub", /no tiene el formato de SSH/],
    ],
    "Pide acceso": [["cat mia.key mia.pub > authorized_keys", /tu clave privada en el servidor/]],
  },
  "haz-de-kerberos": {
    "Sé el KDC: da el ticket inicial": [
      ["openssl rand -hex 32 > sesion.key; printf 'cliente=iria\\nclave=%s\\n' $(cat sesion.key) > t; bash cierra.sh iria.key t tgt.der", /no se abre con `kdc.key`/],
      ["openssl rand -hex 32 > sesion.key; printf 'cliente=iria\\nclave=%s\\n' $(cat sesion.key) > t; bash cierra.sh kdc.key t tgt.der", /Falta darle a Iria/],
    ],
    "Sé el KDC: ticket para el servicio": [["printf 'cliente=iria\\nclave=%s\\n' $(cat sesion.key) > t; bash cierra.sh subasta.key t ticket.der", /Has repetido la clave/]],
    "Sé Iria: entra": [["printf 'cliente=iria\\nhora=%s\\n' $(date +%s) > p; bash cierra.sh sesion.key p prueba.der; bash subasta.sh ticket.der prueba.der", /cerrada con `sesion-2.key`/]],
    "Falsifica un ticket inicial": [["printf 'cliente=administrador\\nclave=%s\\n' $(openssl rand -hex 32) > t; bash cierra.sh iria.key t dorado.der", /no puede abrir/]],
  },
  "una-passkey-por-dentro": {
    "Comprueba las tres firmas": [["for x in a b c; do openssl dgst -sha256 -verify publica.pem -signature $x/firma.der $x/cliente.json; done", /No vale ninguna/]],
    "Decide cuál entra": [["echo a > admitida.txt", /otro reto/], ["echo c > admitida.txt", /banco-seguro/]],
  },
  "exige-una-politica": {
    "Emite el certificado": [
      ["printf 'extendedKeyUsage=serverAuth\\nsubjectAltName=DNS:contadores.valle.example\\n' > e; openssl x509 -req -in servidor.csr -CA emisora.pem -CAkey emisora.key -days 90 -extfile e -out servidor.pem", /Falta `certificatePolicies`/],
      ["printf 'extendedKeyUsage=serverAuth\\nsubjectAltName=DNS:contadores.valle.example\\ncertificatePolicies=1.3.6.1.4.1.32473.7.1\\n' > e; openssl x509 -req -in servidor.csr -CA emisora.pem -CAkey emisora.key -days 365 -extfile e -out servidor.pem", /90 días como máximo/],
    ],
    "Arregla la emisora": [["sed -i 's/^certificatePolicies.*/certificatePolicies = 1.3.6.1.4.1.32473.7.1/' emisora.ext; openssl x509 -req -in emisora.csr -CA raiz.pem -CAkey raiz.key -extfile emisora.ext -out emisora.pem", /ha perdido la clase/]],
  },
  "quien-cumple-las-normas": {
    "Escribe el informe": [["printf 'rayos 1\\nnominas 2\\nfarmacia 4\\ncitas 3\\n' > informe.txt", /cumple las cuatro/], ["printf 'rayos 1\\nnominas 2\\n' > informe.txt", /farmacia, archivo/]],
  },
  "un-certificado-cualificado": {
    "Comprueba las listas": [["openssl cms -verify -inform DER -in lista-b.cms -noverify -out lista.txt", /propia CA de garaje/]],
    "Decide cuál aceptas": [["echo 1 > aceptado.txt", /no está en la lista/]],
  },
  "renueva-a-tiempo": {
    "Renueva los que tocan": [["bash emite.sh bomba 47; bash inventario.sh", /Todavía falta: api, mapas/]],
  },
  "demuestra-que-es-tuyo": {
    "Crea tu cuenta": [["openssl genpkey -algorithm ED25519 -out cuenta.key", /curva P-256/]],
    "Publica la respuesta": [
      ["mkdir -p web/.well-known/acme-challenge; cat ficha.txt > web/.well-known/acme-challenge/ficha.txt", /llamar exactamente como la ficha/],
      ["mkdir -p web/.well-known/acme-challenge; cat ficha.txt > web/.well-known/acme-challenge/$(cat ficha.txt)", /un punto y la huella/],
    ],
  },
  "una-pki-poscuantica": {
    "Crea la CA nueva": [["openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-384 -noenc -keyout nueva-ca.key -subj /CN=CA -out nueva-ca.pem", /no resiste/]],
    "Emite el certificado de la web": [
      ["openssl req -new -key antigua-web.key -subj /CN=x -out w.csr; openssl x509 -req -in w.csr -CA nueva-ca.pem -CAkey nueva-ca.key -extfile web.ext -out nueva-web.pem", /sigue siendo antigua/],
      ["openssl req -new -newkey ML-DSA-65 -noenc -keyout nueva-web.key -subj /CN=x -out w.csr; openssl x509 -req -in w.csr -CA nueva-ca.pem -CAkey nueva-ca.key -out nueva-web.pem", /Faltan los nombres/],
    ],
  },
};
