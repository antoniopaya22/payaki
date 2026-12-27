import type { Laboratorio } from "../laboratorio.ts";
import { claveEC, raiz } from "./piezas.ts";

export const unCertificadoCualificado: Laboratorio = {
  id: "un-certificado-cualificado",
  titulo: "Distingue un certificado cualificado",
  remate: "cualificado",
  resumen: "Dos certificados casi idénticos se declaran cualificados. Comprueba cuál lo es realmente.",
  minutos: 12,
  intro: "En la Unión Europea, una firma cualificada tiene el mismo efecto que la manuscrita. Irene presenta dos certificados que se declaran cualificados: `irene-1.pem` e `irene-2.pem`. Cada uno viene con el de su CA, `ca-1.pem` y `ca-2.pem`. El supervisor publica la lista de prestadores autorizados. Aquí es un texto firmado; la real es un XML.",
  archivos: {
    "qc.cnf": `[cualificado]
basicConstraints = critical, CA:FALSE
keyUsage = critical, nonRepudiation
certificatePolicies = 0.4.0.194112.1.2
1.3.6.1.5.5.7.1.3 = ASN1:SEQUENCE:declaraciones
[declaraciones]
uno = SEQUENCE:cumple
dos = SEQUENCE:tipo
[cumple]
id = OID:0.4.0.1862.1.1
[tipo]
id = OID:0.4.0.1862.1.6
valor = SEQUENCE:tipos
[tipos]
firma = OID:0.4.0.1862.1.6.1
`,
  },
  antes: `${raiz("ca-1", "Garaje Qualified CA")}
${raiz("ca-2", "Confianza Meridional")}
${raiz("supervisor", "Supervisor")}
${claveEC("irene.key")}
openssl req -new -key irene.key -subj "/CN=Irene Salvatierra" -out irene.csr
for n in 1 2; do openssl x509 -req -in irene.csr -CA ca-$n.pem -CAkey ca-$n.key -days 365 -extfile qc.cnf -extensions cualificado -out irene-$n.pem; done
huella() { openssl x509 -in $1 -noout -fingerprint -sha256 | cut -d= -f2; }
printf 'Prestadores cualificados\\nConfianza Meridional · concedido · %s\\n' "$(huella ca-2.pem)" > t.txt
openssl cms -sign -nodetach -binary -in t.txt -signer supervisor.pem -inkey supervisor.key -outform DER -out lista-a.cms
printf 'Prestadores cualificados\\nGaraje Qualified CA · concedido · %s\\n' "$(huella ca-1.pem)" > t.txt
openssl cms -sign -nodetach -binary -in t.txt -signer ca-1.pem -inkey ca-1.key -outform DER -out lista-b.cms
rm t.txt irene.csr qc.cnf *.key`,
  pasos: [
    {
      titulo: "Comprueba los dos",
      texto: "Verifica cada certificado de Irene con la CA que lo acompaña.",
      orden: "for n in 1 2; do openssl verify -CAfile ca-$n.pem irene-$n.pem; done",
      comprueba: async (m) => (/irene-1\.pem: OK/.test(m.salida) && /irene-2\.pem: OK/.test(m.salida)) || undefined,
    },
    {
      titulo: "Consulta lo que declaran",
      texto: "Un certificado cualificado lo indica en una extensión, `qcStatements`. Comprueba si figura en los dos.",
      orden: "for n in 1 2; do openssl x509 -in irene-$n.pem -noout -text | grep -A1 -E 'qcStatements|Issuer:|Policy:'; done",
      partes: [["grep -A1", "muestra también la línea siguiente"]],
      comprueba: async (m) => ((m.salida.match(/qcStatements/g)?.length ?? 0) >= 2) || undefined,
    },
    {
      titulo: "¿Son cualificados los dos?",
      texto: "Contienen la misma declaración, correctamente escrita y firmada por su CA.",
      opciones: [
        { texto: "No se sabe: eso lo afirma cada CA de sí misma", bien: true, porque: "Cualquiera puede incluir esa extensión, que es un dato más del certificado. Ser cualificado depende de que un supervisor haya autorizado a la CA." },
        { texto: "Sí: la extensión solo la puede poner una CA autorizada", porque: "Técnicamente, nada impide incluirla, como ha hecho la primera CA." },
        { texto: "No: un certificado nunca puede ser cualificado, solo la firma", porque: "Hay certificados cualificados, y son una de las piezas de la firma cualificada, junto con un dispositivo seguro." },
      ],
    },
    {
      titulo: "Comprueba las listas",
      texto: "Tienes dos listas de prestadores, `lista-a.cms` y `lista-b.cms`. Comprueba cuál ha firmado el supervisor, `supervisor.pem`, y guarda su contenido en `lista.txt`.",
      orden: "for x in a b; do echo \"--- $x\"; openssl cms -verify -inform DER -in lista-$x.cms -CAfile supervisor.pem -purpose any -out lista-$x.txt; done\ncp lista-a.txt lista.txt; cat lista.txt",
      partes: [["-CAfile supervisor.pem", "solo confías en el supervisor. En la realidad, su certificado lo publica la Comisión Europea"]],
      async comprueba(m) {
        const lista = m.texto("lista.txt");
        if (lista === undefined) return;
        if (lista.includes("Garaje")) return "Esa lista la ha firmado la propia CA no autorizada.";
        return lista.includes("Meridional") || "`lista.txt` no tiene el contenido de ninguna de las dos listas.";
      },
    },
    {
      titulo: "Busca a cada CA en la lista",
      texto: "Compara la huella de `ca-1.pem` y la de `ca-2.pem` con la que aparece en `lista.txt`.",
      orden: 'for n in 1 2; do\n  huella=$(openssl x509 -in ca-$n.pem -noout -fingerprint -sha256 | cut -d= -f2)\n  grep -q "$huella" lista.txt && echo "ca-$n: autorizada" || echo "ca-$n: no está en la lista"\ndone',
      partes: [["-fingerprint", "se compara la huella y no el nombre, que cualquiera puede copiar"]],
      comprueba: async (m) => (/fingerprint/.test(m.orden) && m.salida.length > 20) || undefined,
    },
    {
      titulo: "Decide cuál aceptas",
      texto: "Escribe en `aceptado.txt` el número del certificado de Irene que aceptas como cualificado.",
      orden: "echo 2 > aceptado.txt",
      async comprueba(m) {
        const n = m.texto("aceptado.txt")?.trim();
        if (n === undefined) return;
        if (n === "1") return "La CA 1 no figura en la lista que firma el supervisor.";
        return n === "2" || "Escribe solo el número: 1 o 2.";
      },
    },
    {
      titulo: "¿Qué valor tiene la firma con el otro?",
      texto: "Irene firma un contrato con el certificado de la CA no autorizada.",
      opciones: [
        { texto: "Puede servir como prueba, pero no equivale por sí sola a la firma manuscrita", bien: true, porque: "El reglamento europeo no permite rechazar una firma solo por ser electrónica. La diferencia es que la cualificada tiene reconocido por ley el mismo efecto que la manuscrita." },
        { texto: "Es delito firmar con un certificado no cualificado", porque: "Es legal y muy habitual, aunque ofrece menos garantías." },
        { texto: "Vale exactamente igual que la otra", porque: "Solo la firma cualificada tiene por ley el mismo efecto que la manuscrita." },
      ],
    },
  ],
};
