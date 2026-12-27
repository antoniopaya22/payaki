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
};
