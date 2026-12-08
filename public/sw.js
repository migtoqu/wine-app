// Service worker de wine-app: modo sin conexión del espacio personal.
// - Páginas: primero la red; sin red, la última copia guardada de esa página y, si no
//   hay, /offline.html. Se guardan las páginas visitadas (no el admin ni el acceso).
// - Estáticos de Next (/_next/static, con hash): primero la caché.
// - Imágenes optimizadas e iconos: la copia guardada al momento y se refresca detrás.
// - Mensaje «calentar»: guarda Mi espacio, Mi cava, catas y listas para tenerlas sin red.
// - Mensaje «olvidar» (al cerrar sesión): borra las páginas guardadas.
// Las peticiones a otros dominios (Supabase) y las que no son GET no se tocan.

const VERSION = "v1";
const PAGINAS = `paginas-${VERSION}`;
const ESTATICOS = `estaticos-${VERSION}`;
const IMAGENES = `imagenes-${VERSION}`;
const OFFLINE = "/offline.html";
const MAX = { [PAGINAS]: 80, [ESTATICOS]: 300, [IMAGENES]: 150 };
const SIN_GUARDAR = /^\/(es|en)\/(admin|login|registro|recuperar|restablecer|identificar)(\/|$)/;
const PERSONALES = ["/yo", "/yo/cava", "/yo/catas", "/yo/listas"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(ESTATICOS).then((c) => c.add(new Request(OFFLINE, { cache: "reload" }))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const vigentes = new Set([PAGINAS, ESTATICOS, IMAGENES]);
      for (const nombre of await caches.keys()) {
        if (/^(paginas|estaticos|imagenes)-/.test(nombre) && !vigentes.has(nombre)) await caches.delete(nombre);
      }
      await self.clients.claim();
    })(),
  );
});

async function recortar(nombre) {
  const cache = await caches.open(nombre);
  const claves = await cache.keys();
  // Cache.keys() devuelve en orden de inserción: fuera las más antiguas.
  for (const r of claves.slice(0, Math.max(0, claves.length - MAX[nombre]))) await cache.delete(r);
}

/** Copia de la página sin query ni el estado del router, con la que se guarda y busca. */
function clavePagina(url) {
  return new Request(url.origin + url.pathname);
}

function guardable(res) {
  return res && res.ok && res.type === "basic" && !res.redirected;
}

async function pagina(request) {
  const url = new URL(request.url);
  try {
    const res = await fetch(request);
    if (guardable(res) && !SIN_GUARDAR.test(url.pathname)) {
      const copia = res.clone();
      caches.open(PAGINAS).then((c) => c.put(clavePagina(url), copia)).then(() => recortar(PAGINAS));
    }
    return res;
  } catch {
    const guardada = await caches.match(clavePagina(url), { cacheName: PAGINAS });
    return guardada ?? (await caches.match(OFFLINE)) ?? Response.error();
  }
}

async function estatico(request) {
  const guardado = await caches.match(request, { cacheName: ESTATICOS });
  if (guardado) return guardado;
  const res = await fetch(request);
  if (guardable(res)) {
    const copia = res.clone();
    caches.open(ESTATICOS).then((c) => c.put(request, copia)).then(() => recortar(ESTATICOS));
  }
  return res;
}

async function imagen(event) {
  const guardada = await caches.match(event.request, { cacheName: IMAGENES });
  const red = fetch(event.request)
    .then(async (res) => {
      if (guardable(res)) {
        const c = await caches.open(IMAGENES);
        await c.put(event.request, res.clone());
        await recortar(IMAGENES);
      }
      return res;
    })
    .catch(() => null);
  if (guardada) {
    event.waitUntil(red);
    return guardada;
  }
  return (await red) ?? Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(pagina(request));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(estatico(request));
  } else if (url.pathname.startsWith("/_next/image") || url.pathname.startsWith("/icons/")) {
    event.respondWith(imagen(event));
  }
  // El resto (RSC de la navegación en cliente, API, auth) va a la red tal cual: si
  // falla, Next recarga la página completa y entonces responde `pagina()`.
});

async function calentar(lang) {
  const cache = await caches.open(PAGINAS);
  for (const ruta of PERSONALES) {
    try {
      const res = await fetch(`/${lang}${ruta}`, { credentials: "same-origin" });
      // Sin sesión, /yo redirige al login: no se guarda nada.
      if (!guardable(res)) return;
      await cache.put(new Request(`${self.location.origin}/${lang}${ruta}`), res);
    } catch {
      return;
    }
  }
  await recortar(PAGINAS);
}

self.addEventListener("message", (event) => {
  const datos = event.data ?? {};
  if (datos.tipo === "calentar" && (datos.lang === "es" || datos.lang === "en")) {
    event.waitUntil(calentar(datos.lang));
  } else if (datos.tipo === "olvidar") {
    event.waitUntil(caches.delete(PAGINAS));
  }
});
