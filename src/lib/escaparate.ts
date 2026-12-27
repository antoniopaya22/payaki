// Tres retos con un trozo de su terminal, para enseñarlos en grande. Sale el primero que no esté resuelto.
export const escaparate: Record<string, [orden: string, respuesta: string][]> = {
  "la-web-no-abre-en-el-movil": [
    ["ls", "intermedias  raiz.pem  servido.pem  web.pem"],
    ["openssl verify -CAfile raiz.pem -untrusted servido.pem servido.pem", "CN=entradas.example\nerror 20 at 0 depth lookup: unable to get local issuer certificate\nerror servido.pem: verification failed"],
  ],
  "quien-mas-tiene-llave": [
    ["wc -l authorized_keys", "6 authorized_keys"],
    ["ls equipo", "carla.pub  florentino.pub  mou.pub  sara.pub"],
    ["tail -n 2 authorized_keys | cut -d' ' -f 1,3", "ssh-ed25519 mou@portatil\nssh-ed25519 sara@casa"],
  ],
  "han-copiado-una-clave": [
    ["ls emitidos", "blog.pem     cantera.pem  entradas.pem  museo.pem\nprensa.pem   socios.pem   tienda.pem    tour.pem"],
    ["head -n 1 filtrada.key", "-----BEGIN PRIVATE KEY-----"],
    ["cat registro.txt", ""],
  ],
};
