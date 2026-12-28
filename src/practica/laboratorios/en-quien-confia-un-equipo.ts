import type { Laboratorio } from "../laboratorio.ts";
import { claveEC, raiz } from "./piezas.ts";

const hoja = (nombre: string, dns: string, ca: string) => `openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout h.key -subj "/CN=${dns}" -out h.csr
printf 'basicConstraints = critical, CA:FALSE\\nextendedKeyUsage = serverAuth\\nsubjectAltName = DNS:${dns}\\n' > h.ext
openssl x509 -req -in h.csr -CA ${ca}.pem -CAkey ${ca}.key -days 60 -extfile h.ext -out ${nombre}.pem`;
const verifica = "openssl verify -no-CAfile -CApath equipo";
const nombreDe = (archivo: string) => `$(openssl x509 -in ${archivo} -noout -hash).0`;

export const enQuienConfiaUnEquipo: Laboratorio = {
  id: "en-quien-confia-un-equipo",
  titulo: "Gestiona un almacén de confianza",
  remate: "de confianza",
  resumen: "Instala una raíz, retira otra y limita los nombres para los que pueden emitir.",
  minutos: 15,
  plano: true,
  intro: "Una mina tiene su propia CA. La carpeta `equipo/` es el almacén de confianza de un ordenador: solo tiene la raíz de 2016, `vieja.pem`. Hay que sustituirla por `nueva.pem`.",
  antes: `mkdir equipo
${raiz("vieja", "Raíz 2016")}
${claveEC("nueva.key", "P-384")}
openssl req -x509 -new -key nueva.key -subj "/CN=Raíz 2026" -days 3650 -addext "keyUsage=critical,keyCertSign,cRLSign" -addext "nameConstraints=critical,permitted;DNS:mina.example" -out nueva.pem
${claveEC("emisora.key", "P-384")}
openssl req -new -key emisora.key -subj "/CN=Emisora 2026" -out e.csr
printf 'basicConstraints = critical, CA:TRUE, pathlen:0\\nkeyUsage = critical, keyCertSign, cRLSign\\n' > e.ext
openssl x509 -req -in e.csr -CA nueva.pem -CAkey nueva.key -days 1500 -extfile e.ext -out emisora.pem
${hoja("intranet", "intranet.mina.example", "emisora")}
${hoja("banco", "www.banco.example", "emisora")}
${hoja("banco-2016", "www.banco.example", "vieja")}
cp vieja.pem equipo/${nombreDe("vieja.pem")}
openssl x509 -in nueva.pem -noout -fingerprint -sha256 > cartel.txt
rm e.csr e.ext h.key h.csr h.ext *.key`,
  pasos: [
    {
      titulo: "Comprueba la intranet",
      texto: "Comprueba `intranet.pem` con lo que hay en `equipo/`. La web envía también `emisora.pem`.",
      orden: `${verifica} -untrusted emisora.pem intranet.pem`,
      partes: [
        ["-CApath equipo", "la carpeta con las raíces de confianza. El nombre de cada archivo sale de su titular"],
        ["-no-CAfile", "no usa ninguna otra lista del sistema"],
      ],
      comprueba: async (m) => /error 20 at/.test(m.salida) || undefined,
    },
    {
      titulo: "Comprueba la raíz antes de instalarla",
      texto: "Te han enviado `nueva.pem` por correo, y su huella está en el cartel de la oficina, `cartel.txt`. Compáralas.",
      orden: "openssl x509 -in nueva.pem -noout -fingerprint -sha256\ncat cartel.txt",
      partes: [["-fingerprint -sha256", "la huella del certificado entero"]],
      comprueba: async (m) => (/nueva\.pem/.test(m.orden) && /Fingerprint=/i.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Por qué no confiar en la firma?",
      texto: "`nueva.pem` lleva una firma correcta.",
      opciones: [
        { texto: "Porque una raíz se firma a sí misma: cualquiera puede hacer una igual", bien: true, porque: "Tendría el mismo nombre y una firma correcta. Lo que distingue a la auténtica es que su huella coincide con la recibida por otro canal." },
        { texto: "Porque la firma puede haber caducado", porque: "Aunque esté en vigor, no indica quién la ha creado." },
        { texto: "Porque el correo cifra los archivos adjuntos", porque: "No los cifra, y aunque lo hiciera, el problema es saber de quién viene." },
      ],
    },
    {
      titulo: "Instala la raíz nueva",
      texto: "Cópiala en `equipo/` con el nombre que espera OpenSSL y comprueba de nuevo la intranet.",
      orden: `cp nueva.pem equipo/${nombreDe("nueva.pem")}\n${verifica} -untrusted emisora.pem intranet.pem`,
      partes: [["x509 -hash", "un número que sale del titular. Así encuentra la raíz sin abrir todos los archivos"]],
      async comprueba(m) {
        const { bien } = await m.openssl("verify", "-no-CAfile", "-CApath", "equipo", "-untrusted", "emisora.pem", "intranet.pem");
        if (bien) return true;
        return m.nombres.filter((n) => n.startsWith("equipo/")).length > 1 ? "Está en la carpeta, pero OpenSSL no la encuentra. El nombre del archivo tiene que ser el de `openssl x509 -hash`, terminado en `.0`." : undefined;
      },
    },
    {
      titulo: "Analiza un uso indebido de la emisora",
      texto: "Un empleado ha firmado un certificado para `www.banco.example`: `banco.pem`, con la emisora nueva. Comprueba si el equipo lo acepta.",
      orden: `${verifica} -untrusted emisora.pem banco.pem`,
      comprueba: async (m) => /error 47 at/.test(m.salida) || undefined,
    },
    {
      titulo: "Prueba lo mismo con la raíz vieja",
      texto: "`banco-2016.pem` lo firmó la raíz de 2016, que sigue instalada.",
      orden: `${verifica} banco-2016.pem`,
      comprueba: async (m) => /banco-2016\.pem: OK/.test(m.salida) || undefined,
    },
    {
      titulo: "¿Qué tiene la nueva que no tenga la vieja?",
      texto: "Puedes examinar la nueva con `openssl x509 -in nueva.pem -noout -ext nameConstraints`.",
      opciones: [
        { texto: "Un límite: solo es válida para nombres de mina.example", bien: true, porque: "Se llama restricción de nombres. Sin ella, quien controle una raíz instalada puede hacerse pasar por cualquier web ante ese equipo." },
        { texto: "Una clave más larga", porque: "Las dos son de la misma curva. El tamaño no decide para qué webs vale." },
        { texto: "Una fecha de caducidad más corta", porque: "Las dos duran lo mismo. Si esa fuera la única diferencia, el certificado del banco se habría aceptado." },
      ],
    },
    {
      titulo: "Retira la raíz vieja",
      texto: "Quítala de `equipo/` y comprueba otra vez `banco-2016.pem`.",
      orden: `rm equipo/${nombreDe("vieja.pem")}\n${verifica} banco-2016.pem`,
      async comprueba(m) {
        const dentro = m.nombres.filter((n) => n.startsWith("equipo/")).map((n) => m.texto(n));
        if (dentro.includes(m.texto("vieja.pem"))) return;
        return dentro.includes(m.texto("nueva.pem")) || "Has quitado también la nueva. La intranet dejaría de funcionar.";
      },
    },
  ],
};
