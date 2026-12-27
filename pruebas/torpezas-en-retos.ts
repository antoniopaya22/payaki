// Lo que se suele hacer mal en los retos que se arreglan, y qué tiene que decir la corrección.
export const torpezasEnRetos: Record<string, [orden: string, dice: RegExp][]> = {
  "cambia-la-clave-en-marcha": [
    ["echo hola > claves/k2.hex", /64 cifras/],
    ["openssl rand -hex 32 > claves/k2.hex; for n in 1 2 3 4 5; do openssl mac -digest SHA256 -macopt hexkey:$(cat claves/k2.hex) -in pedidos/$n.txt HMAC > pedidos/$n.mac; done; rm claves/k1.hex", /alguien había cambiado/],
    ["openssl rand -hex 32 > claves/k2.hex; for n in 1 2 4 5; do openssl mac -digest SHA256 -macopt hexkey:$(cat claves/k2.hex) -in pedidos/$n.txt HMAC > pedidos/$n.mac; done", /Queda `pedidos\/3\.mac`/],
    ["openssl rand -hex 32 > claves/k2.hex; rm pedidos/3.mac; for n in 1 2 4 5; do openssl mac -digest SHA256 -macopt hexkey:$(cat claves/k2.hex) -in pedidos/$n.txt HMAC > pedidos/$n.mac; done", /retirar la clave vieja/],
  ],
  "haz-la-lista": [
    ["echo correo > migrar.txt", /Falta alguna/],
    ["echo programas > migrar.txt", /resiste/],
    ["echo impresora > migrar.txt", /no hay ninguna/],
  ],
  "la-web-no-abre-en-el-movil": [
    ["cat intermedias/2025.pem web.pem > servido.pem", /El primero/],
    ["cat web.pem intermedias/2025.pem raiz.pem > servido.pem", /La raíz sobra/],
  ],
  "el-portatil-se-fia-de-todos": [
    [`awk '/BEGIN/{n++; f="ca" n ".pem"} {print > f}' almacen.pem; cat ca1.pem ca2.pem ca3.pem ca5.pem ca6.pem > almacen.pem`, /mira la huella/],
    [`awk '/BEGIN/{n++; f="ca" n ".pem"} {print > f}' almacen.pem; cat ca1.pem ca2.pem ca5.pem ca6.pem > almacen.pem`, /falta una de las auténticas/],
  ],
  "siete-certificados-revueltos": [
    ["cat cajon/3.pem cajon/1.pem cajon/2.pem > cadena.pem", /SAN/],
    ["cat cajon/5.pem cajon/6.pem > cadena.pem", /El primero/],
    ["cat cajon/6.pem cajon/1.pem cajon/2.pem > cadena.pem", /no se llega/],
    ["cat cajon/6.pem cajon/2.pem cajon/5.pem > cadena.pem", /en orden/],
    ["cat cajon/6.pem cajon/5.pem cajon/2.pem confianza.pem > cadena.pem", /raíz sobra/],
    ["cat cajon/6.pem cajon/5.pem cajon/2.pem cajon/7.pem > cadena.pem", /no hacen falta/],
  ],
  "lo-renovamos-y-sigue-caducando": [
    ["sed -i 's#certs/museo.pem#certs/museo-2027.pem#' sitios/museo.conf", /deben corresponderse/],
    ["sed -i 's#certs/museo.key#certs/museo-2027.key#' sitios/museo.conf", /certificado sigue siendo el anterior/],
    ["sed -i 's#certs/museo#certs/tienda#' sitios/museo.conf", /no es de `museo.example`/],
  ],
  "han-copiado-una-clave": [
    ["echo hola > lista.crl", /no es una lista/],
    ["openssl ca -config ca.cnf -name ca -gencrl -out lista.crl", /está vacía/],
    ["openssl ca -config ca.cnf -name ca -revoke emitidos/prensa.pem -crl_reason keyCompromise; openssl ca -config ca.cnf -name ca -gencrl -out lista.crl", /no era el único/],
    ["openssl ca -config ca.cnf -name ca -revoke emitidos/blog.pem; openssl ca -config ca.cnf -name ca -gencrl -out lista.crl", /no está afectado/],
    ["for c in prensa tour; do openssl ca -config ca.cnf -name ca -revoke emitidos/$c.pem; done; openssl ca -config ca.cnf -name ca -gencrl -out lista.crl", /falta el motivo/],
  ],
  "quien-mas-tiene-llave": [
    ["sed -i '/hugo/d' authorized_keys", /El comentario/],
    ["sed -i '/portatil/d' authorized_keys", /Queda una/],
    ["sed -i '/mou/d; /hugo/d' authorized_keys", /fuera a alguien/],
  ],
  "entra-quien-no-debe": [
    ["sed -i 's/optional/on/' socios.conf", /CA pública/],
    ["sed -i 's/todas-las-ca/ca-socios/' socios.conf", /también pasa/],
    ["sed -i 's/todas-las-ca/ca-socios/; s/optional/on/' socios.conf", /ssl_crl/],
  ],
};
