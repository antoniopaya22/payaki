// Service worker de PayaKI. integracion.mjs rellena las tres constantes al construir la web.
// Varias webs comparten este dominio: solo se tocan los almacenes que empiezan por «payaki-».
const ALMACEN = `payaki-${"VERSION"}`;
const LIGEROS = ["LIGEROS"];
const PESADOS = ["PESADOS"];

const base = new URL("./", self.location.href);
// Los archivos de _astro/ llevan su huella en el nombre, y los de python/, su versión: si se llaman igual, son iguales.
const inmutable = (url) => ["_astro/", "python/"].some((carpeta) => url.pathname.startsWith(base.pathname + carpeta));

async function guarda(archivos) {
  const almacen = await caches.open(ALMACEN);
  await Promise.all(
    archivos.map(async (archivo) => {
      const url = new URL(archivo, base);
      if (await almacen.match(url)) return;
      const conocido = inmutable(url) && (await caches.match(url));
      const respuesta = conocido || (await fetch(url, { cache: inmutable(url) ? "default" : "no-cache" }));
      if (!respuesta.ok) throw new Error(`${respuesta.status} ${url}`);
      await almacen.put(url, respuesta);
    }),
  );
}

// Sin skipWaiting: la versión nueva espera a que se cierren las páginas abiertas, que aún usan los
// archivos de la anterior. No se ve nada viejo mientras tanto, porque las páginas se piden a la red.
self.addEventListener("install", (e) => e.waitUntil(guarda(LIGEROS)));

self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      // Lo pesado que ya se había descargado y no ha cambiado pasa al almacén nuevo.
      const almacen = await caches.open(ALMACEN);
      for (const archivo of PESADOS) {
        const url = new URL(archivo, base);
        const conocido = !(await almacen.match(url)) && (await caches.match(url));
        if (conocido) await almacen.put(url, conocido);
      }
      for (const nombre of await caches.keys()) if (nombre.startsWith("payaki-") && nombre !== ALMACEN) await caches.delete(nombre);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener("message", (e) => {
  // Python son 9 MB: ese, solo cuando alguien lo usa.
  if (e.data === "guarda-todo") e.waitUntil(guarda(PESADOS.filter((archivo) => !archivo.startsWith("python/"))));
});

async function responde(peticion, url) {
  const almacen = await caches.open(ALMACEN);
  if (inmutable(url)) {
    const guardado = await caches.match(url);
    if (guardado) return guardado;
  }
  try {
    // GitHub Pages deja guardar las páginas diez minutos. Así se pregunta siempre si hay una más nueva.
    const respuesta = await (peticion.mode === "navigate" ? fetch(peticion.url, { cache: "no-cache", redirect: "manual" }) : fetch(peticion));
    if (respuesta.ok && respuesta.type === "basic" && !respuesta.redirected) await almacen.put(url, respuesta.clone());
    return respuesta;
  } catch (error) {
    const guardado = await almacen.match(url, { ignoreSearch: true });
    if (guardado) return guardado;
    if (peticion.mode === "navigate") return (await almacen.match(new URL("sin-conexion/", base))) ?? Response.error();
    throw error;
  }
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  url.search = "";
  e.respondWith(responde(e.request, url));
});
