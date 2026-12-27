import type { Laboratorio } from "../laboratorio.ts";
import { claveEC, EXTENSIONES_WEB, raiz } from "./piezas.ts";

export const arreglaUnaWeb: Laboratorio = {
  id: "arregla-una-web",
  titulo: "Arregla una web que falla en el móvil",
  remate: "en el móvil",
  resumen: "En un portátil se ve bien y en los móviles da error. Encuentra los tres fallos.",
  minutos: 12,
  intro: "La web de una radio, `directo.radio.example`, se ve bien en el portátil de quien la montó, pero da error en los móviles. `servido.pem` es lo que envía el servidor, y `sitio.conf`, su configuración.",
  archivos: {
    "sitio.conf": `server {
  listen 443 ssl;
  server_name         directo.radio.example;
  ssl_certificate     servido.pem;
  ssl_certificate_key directo-2025.key;
}
`,
    "web.ext": `${EXTENSIONES_WEB}subjectAltName = DNS:directo.radio.example\n`,
    "emisora.ext": "basicConstraints = critical, CA:TRUE, pathlen:0\nkeyUsage = critical, keyCertSign, cRLSign\n",
  },
  antes: `${raiz("raiz", "Raíz de la radio")}
${claveEC("emisora.key", "P-384")}
openssl req -new -key emisora.key -subj "/CN=Emisora de la radio" -out e.csr
openssl x509 -req -in e.csr -CA raiz.pem -CAkey raiz.key -days 1500 -extfile emisora.ext -out emisora.pem
${claveEC("directo.key")}
${claveEC("directo-2025.key")}
openssl req -new -key directo.key -subj "/CN=directo.radio.example" -out d.csr
openssl x509 -req -in d.csr -CA emisora.pem -CAkey emisora.key -days 60 -extfile web.ext -out directo.pem
cp directo.pem servido.pem
rm e.csr d.csr web.ext emisora.ext raiz.key emisora.key`,
  pasos: [
    {
      titulo: "Sé el móvil",
      texto: "El móvil solo tiene `raiz.pem` y lo que le envía el servidor. Comprueba `servido.pem` así.",
      orden: "openssl verify -CAfile raiz.pem -untrusted servido.pem servido.pem",
      partes: [["-untrusted servido.pem", "usa como ayuda los certificados que haya enviado el servidor"]],
      comprueba: async (m) => /error 20 at/.test(m.salida) || undefined,
    },
    {
      titulo: "Sé el portátil",
      texto: "El portátil guardaba `emisora.pem` de haber visitado otra web. Repite la comprobación con ese certificado a mano.",
      orden: "openssl verify -CAfile raiz.pem -untrusted emisora.pem servido.pem",
      comprueba: async (m) => (/emisora\.pem/.test(m.orden) && /servido\.pem: OK/.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Dónde está el fallo?",
      texto: "El mismo certificado da error en un sitio y en otro no.",
      opciones: [
        { texto: "En el servidor: no envía el certificado de la emisora", bien: true, porque: "El portátil lo suplía con el suyo. Por eso «en mi equipo funciona» no demuestra nada: hay que probar con un cliente que solo tenga la raíz." },
        { texto: "En los móviles: les falta instalar la emisora", porque: "Tendrías que pedírselo a cada oyente. Enviar la cadena completa es trabajo del servidor." },
        { texto: "En el certificado, que está mal firmado", porque: "Si lo estuviera, el portátil también lo rechazaría." },
      ],
    },
    {
      titulo: "Arregla lo que se envía",
      texto: "Haz que `servido.pem` lleve el certificado de la web, `directo.pem`, y detrás el de la emisora.",
      orden: "cat directo.pem emisora.pem > servido.pem\nopenssl verify -CAfile raiz.pem -untrusted servido.pem servido.pem",
      async comprueba(m) {
        const partes: string[] = m.texto("servido.pem")?.match(/-----BEGIN [^-]+-----[^-]+-----END [^-]+-----/g) ?? [];
        const es = (i: number, n: string) => partes[i] === m.texto(n)?.trim();
        if (partes.length < 2) return;
        if (es(0, "emisora.pem")) return "Están al revés. Primero va el de la web: el servidor toma el primero como suyo.";
        if (partes.some((_, i) => es(i, "raiz.pem"))) return "La raíz sobra: el móvil ya la tiene.";
        return (partes.length === 2 && es(0, "directo.pem") && es(1, "emisora.pem")) || "`servido.pem` tiene que llevar `directo.pem` y `emisora.pem`, por ese orden.";
      },
    },
    {
      titulo: "Comprueba la clave configurada",
      texto: "Al reiniciar, el servidor no arranca: dice que la clave no corresponde. Mira cuál de las dos claves es la pareja de `servido.pem`.",
      orden: `for clave in directo.key directo-2025.key; do
  [ "$(openssl pkey -in $clave -pubout)" = "$(openssl x509 -in servido.pem -noout -pubkey)" ] && echo "$clave: es su pareja" || echo "$clave: no corresponde"
done`,
      partes: [
        ["pkey -pubout", "la clave pública que sale de la privada"],
        ["x509 -pubkey", "la clave pública que certifica el certificado"],
      ],
      comprueba: async (m) => (/pkey|rsa|ec\b/.test(m.orden) && /x509/.test(m.orden) && m.salida.length > 20) || undefined,
    },
    {
      titulo: "Corrige la configuración",
      texto: "Cambia `sitio.conf` para que use la clave buena.",
      orden: "sed -i 's/directo-2025.key/directo.key/' sitio.conf",
      partes: [["sed -i", "cambia el texto dentro del archivo. También puedes abrirlo con `nano sitio.conf`".replaceAll("`", "")]],
      async comprueba(m) {
        const conf = m.texto("sitio.conf") ?? "";
        if (!/ssl_certificate_key\s+directo\.key;/.test(conf)) return;
        return /ssl_certificate\s+servido\.pem;/.test(conf) || "La clave ya está bien, pero `ssl_certificate` tiene que seguir siendo `servido.pem`.";
      },
    },
    {
      titulo: "Queda una queja",
      texto: "Un oyente sigue viendo el error. Escribe `www.radio.example`. Comprueba `servido.pem` para ese nombre.",
      orden: "openssl verify -CAfile raiz.pem -untrusted servido.pem -verify_hostname www.radio.example servido.pem",
      comprueba: async (m) => /error 62 at/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Cómo se resuelve?",
      texto: "El certificado solo lleva el nombre `directo.radio.example`.",
      opciones: [
        { texto: "Emitiendo otro que lleve también www.radio.example", bien: true, porque: "Los nombres los firma la CA, así que hace falta un certificado nuevo. Redirigir no basta: el navegador comprueba el nombre antes de recibir la redirección." },
        { texto: "Añadiendo el nombre a mano en directo.pem", porque: "La firma dejaría de valer al cambiar una sola letra." },
        { texto: "Redirigiendo www.radio.example a directo.radio.example", porque: "Para recibir la redirección hay que conectarse primero a `www.radio.example`, y ahí ya sale el error." },
      ],
    },
  ],
};
