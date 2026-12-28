// Lo que decide cada figura interactiva de los apartados. Aquí no se dibuja nada: así se puede probar.

/* ---------- Objetivos de seguridad: qué ataque detiene cada protección ---------- */

export type Proteccion = "cifrado" | "huella" | "codigo" | "firma";
export type Ataque = "leer" | "modificar" | "suplantar" | "negar";
interface Resultado {
  evitado: boolean;
  porque: string;
}

export function ataques(puestas: ReadonlySet<Proteccion>): Record<Ataque, Resultado> {
  const [cifrado, huella, codigo, firma] = (["cifrado", "huella", "codigo", "firma"] as const).map((p) => puestas.has(p));
  const evita = (porque: string) => ({ evitado: true, porque });
  const pasa = (porque: string) => ({ evitado: false, porque });
  return {
    leer: cifrado
      ? evita("Solo ve bytes sin sentido: para leerlo hace falta la clave.")
      : pasa(puestas.size ? "Lee el mensaje completo. Lo que has añadido sirve para comprobarlo, no para ocultarlo." : "Lee el mensaje completo."),
    modificar: firma
      ? evita("La firma deja de corresponder al mensaje y Bruno lo rechaza.")
      : codigo
        ? evita("Para calcular el código del mensaje alterado necesitaría la clave que comparten Ana y Bruno.")
        : cifrado
          ? pasa(`Puede alterar bytes sin conocer la clave${huella ? " y volver a calcular la huella" : ""}. Bruno descifra otro importe sin recibir ningún aviso.`)
          : pasa(huella ? "Cambia el importe y calcula la huella del mensaje nuevo. Bruno comprueba que coincide." : "Cambia el importe y Bruno no lo detecta."),
    suplantar: firma
      ? evita("No tiene la clave privada de Ana, así que no puede firmar en su nombre.")
      : codigo
        ? evita("No tiene la clave compartida, así que no puede calcular el código.")
        : cifrado
          ? pasa("Envía bytes al azar. Bruno obtiene un texto sin sentido, pero nada le indica que no procede de Ana.")
          : pasa(huella ? "Escribe otro mensaje y calcula su huella, que es una operación que puede hacer cualquiera." : "Escribe un mensaje a nombre de Ana y Bruno no puede distinguirlo."),
    negar: firma
      ? evita("Solo Ana tiene la clave privada, y un tercero puede comprobar la firma.")
      : codigo
        ? pasa("Ana alega que lo escribió Bruno, que tiene la misma clave. No hay forma de demostrar lo contrario.")
        : pasa("No queda ninguna prueba de quién lo escribió."),
  };
}

/* ---------- La cadena de confianza ---------- */

export type Pieza = "intermedia" | "raiz" | "otra-raiz";
export interface Paso {
  quien: "web" | "intermedia" | "raiz";
  bien: boolean;
  porque: string;
}

/** Sigue la cadena como lo hace un navegador, y se detiene donde falla. */
export function recorre(envia: ReadonlySet<Pieza>, almacen: ReadonlySet<Pieza>): Paso[] {
  const pasos: Paso[] = [{ quien: "web", bien: true, porque: "Lo envía el servidor. Indica que lo ha firmado la CA Intermedia, así que hay que encontrarla." }];
  if (!envia.has("intermedia")) return [...pasos, { quien: "intermedia", bien: false, porque: "El servidor no la envía y el equipo no la tiene. No se puede comprobar la firma del certificado de la web." }];
  pasos.push({ quien: "intermedia", bien: true, porque: "La envía el servidor. Con su clave se comprueba la firma del certificado de la web. La ha firmado la CA Raíz." });
  pasos.push(
    almacen.has("raiz")
      ? { quien: "raiz", bien: true, porque: "Está en el almacén del equipo. Con su clave se comprueba la firma de la intermedia, y el recorrido termina." }
      : {
          quien: "raiz",
          bien: false,
          porque: envia.has("raiz") ? "El servidor la envía, pero el equipo no la tiene en su almacén. Recibirla no basta: cualquiera puede crear una raíz." : "No está en el almacén del equipo, así que nadie responde de ella.",
        },
  );
  return pasos;
}

export function conclusion(envia: ReadonlySet<Pieza>, almacen: ReadonlySet<Pieza>): { acepta: boolean; texto: string } {
  const pasos = recorre(envia, almacen);
  if (!pasos.at(-1)!.bien) return { acepta: false, texto: pasos.length < 3 ? "El servidor está mal configurado: debe enviar también la intermedia." : "La conexión se rechaza aunque las firmas sean correctas, porque la confianza no parte de ningún sitio." };
  const sobra = envia.has("raiz") ? "Enviar la raíz no aporta nada: solo ocupa espacio en cada conexión." : almacen.has("otra-raiz") ? "La otra raíz no interviene en esta cadena." : "No falta ni sobra nada.";
  return { acepta: true, texto: sobra };
}

/* ---------- El almacén de confianza de cinco equipos ---------- */

export type Equipo = "chrome" | "firefox" | "java" | "movil" | "contenedor";
export interface Servidor {
  /** Quién ha emitido su certificado */
  ca: "publica" | "empresa";
  enviaIntermedia: boolean;
}

/** Si el equipo trae ya de fábrica la raíz que hace falta */
export const trae = (equipo: Equipo, ca: Servidor["ca"]) => ca === "publica" && !["movil", "contenedor"].includes(equipo);

export function conecta(equipo: Equipo, { ca, enviaIntermedia }: Servidor, instalada: boolean): { bien: boolean; porque: string } {
  const raiz = trae(equipo, ca) || instalada;
  const navegador = equipo === "chrome" || equipo === "firefox";
  if (!enviaIntermedia && !(navegador && ca === "publica" && raiz)) return { bien: false, porque: "Falta la intermedia, y no la puede obtener por su cuenta." };
  if (!raiz)
    return {
      bien: false,
      porque:
        ca === "empresa"
          ? "No conoce la raíz de la empresa."
          : equipo === "movil"
            ? "La raíz es posterior a su última actualización."
            : "La imagen no incluye ninguna raíz.",
    };
  if (!enviaIntermedia) return { bien: true, porque: equipo === "chrome" ? "Falta la intermedia, pero la descarga por su cuenta. El error pasa inadvertido." : "Falta la intermedia, pero ya la conocía. El error pasa inadvertido." };
  return { bien: true, porque: "Tiene la raíz y recibe la cadena completa." };
}

/* ---------- Revocar: desde el robo hasta que se rechaza el certificado ---------- */

export type Comprueba = "exige" | "permisivo" | "nunca";

/** Horas durante las que cada equipo acepta un certificado robado, en el peor caso */
export function exposicion(equipo: Comprueba, { revoca, publica, caduca, bloqueada }: { revoca: number; publica: number; caduca: number; bloqueada: boolean }): { horas: number; porque: string } {
  const conLista = revoca + publica;
  if (equipo === "nunca" || (equipo === "permisivo" && bloqueada))
    return { horas: caduca, porque: equipo === "nunca" ? "No consulta la lista: lo acepta hasta que caduca." : "No consigue la lista y continúa sin ella hasta que el certificado caduca." };
  if (caduca <= conLista) return { horas: caduca, porque: "El certificado caduca antes de que llegue la lista." };
  return {
    horas: conLista,
    porque: bloqueada ? "No consigue la lista nueva. Cuando caduca la que tenía, rechaza el certificado." : "Sigue con la lista que ya tenía hasta que descarga la siguiente.",
  };
}

/** «3 días y 4 horas» */
export function tiempo(horas: number): string {
  const [dias, resto] = [Math.floor(horas / 24), Math.round(horas % 24)];
  const di = (n: number, uno: string) => `${n.toLocaleString("es-ES")} ${uno}${n === 1 ? "" : "s"}`;
  return [dias && di(dias, "día"), (resto || !dias) && di(resto, "hora")].filter(Boolean).join(" y ");
}
