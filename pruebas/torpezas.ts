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
