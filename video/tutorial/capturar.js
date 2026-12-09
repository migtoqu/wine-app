// Capturas de la app para el tutorial. Se ejecuta con Playwright (MCP `browser_run_code_unsafe` con
// `filename`, o cualquier runner que pase `page`) sobre una pestaña con la sesión de la cuenta de
// pruebas ya iniciada por una persona. Copia esa sesión a un contexto móvil (390×844, 3×, tema claro) y
// guarda en assets/capturas/ una imagen por pantalla. Devuelve, en JSON, dónde está cada elemento que el
// vídeo resalta (píxeles CSS de la captura): se guarda en assets/capturas/posiciones.json.
async (page) => {
  const DIR = "/Users/migueltoquerobaron/Desktop/Repositorios/wine-app/.claude/worktrees/interactive-tutorial-storytelling-f8cb39/video/tutorial/assets/capturas";
  const BASE = "http://localhost:3210";
  const LISTA = "4275953b-d68c-418c-a767-574ef327a3b8";
  const TOKEN = "aec84b514908fa39c0ab6e270c5d6410";
  const CATA = "e6db9692-dadd-477d-8c67-03d0849948c3";
  const soloPublico = page.url().includes("/login");

  const navegador = page.context().browser();
  const opciones = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, colorScheme: "light", locale: "es-ES", isMobile: true, hasTouch: true };
  const galletas = [
    { name: "age_ok", value: "1", domain: "localhost", path: "/" },
    { name: "theme", value: "light", domain: "localhost", path: "/" },
  ];
  const posiciones = {};
  const log = [];

  // Vídeo atemporal: fuera las fechas que pinta la app («Comprobado el 3 dic 2026», «Sábado, 12 de
  // diciembre de 2026», «desde el 11 nov 2026»…), para no tener que regenerarlo por el calendario.
  const sinFechas = (p) => p.evaluate(() => {
    const MES = "(?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-záéíóú]*\\.?";
    const DIA = "(?:(?:lunes|martes|miércoles|jueves|viernes|sábado|domingo),?\\s+)?";
    const FECHA = new RegExp(`\\s*(?:[·,]\\s*)?(?:comprobado|comprado|actualizad[ao]|desde|añadid[ao])?\\s*(?:el\\s+)?${DIA}\\d{1,2}(?:\\s+de)?\\s+${MES}(?:\\s+de)?\\s+\\d{4}`, "gi");
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodos = [];
    while (w.nextNode()) nodos.push(w.currentNode);
    for (const n of nodos) {
      if (!FECHA.test(n.nodeValue)) continue;
      FECHA.lastIndex = 0;
      n.nodeValue = n.nodeValue.replace(FECHA, "").replace(/^\s*[·,]\s*/, "");
      const el = n.parentElement;
      if (el && !el.textContent.trim()) el.style.visibility = "hidden";
      // Si la fecha iba al principio («12 dic · Bodegas…»), el separador queda en otro nodo: fuera.
      const bloque = el?.closest("p, div, li, span");
      const primero = bloque && [...bloque.childNodes].flatMap((c) => (c.nodeType === 3 ? [c] : [...c.childNodes].filter((x) => x.nodeType === 3))).find((x) => x.nodeValue.trim());
      if (primero) primero.nodeValue = primero.nodeValue.replace(/^\s*[·,]\s*/, "");
    }
    // «Actualizada» suelta (sin fecha detrás) tras «1 vino ·».
    for (const n of nodos) if (/^\s*·?\s*actualizad[ao]\s*$/i.test(n.nodeValue)) n.nodeValue = "";
    for (const n of nodos) n.nodeValue = n.nodeValue.replace(/\s*·\s*actualizad[ao]\s*$/i, "");
  });
  const preparar = async (p) => {
    await sinFechas(p).catch(() => {});
    await p.addStyleTag({ content: "nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; } *, *::before, *::after { caret-color: transparent !important; }" }).catch(() => {});
    await p.waitForTimeout(600);
  };
  const ir = async (p, ruta, espera) => {
    await p.goto(BASE + ruta, { waitUntil: "networkidle", timeout: 90000 });
    if (espera) await p.getByText(espera, { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => log.push(`sin «${espera}» en ${ruta}`));
    await preparar(p);
  };
  const caja = async (p, loc) => {
    const l = typeof loc === "string" ? p.getByText(loc, { exact: false }).first() : loc;
    try {
      await l.waitFor({ state: "attached", timeout: 5000 });
      const r = await l.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, w: b.width, h: b.height }; });
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) };
    } catch {
      log.push(`no encontrado: ${loc}`);
      return null;
    }
  };
  const foto = async (p, nombre, completa = false) => {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    // En página completa los elementos fijos (barra inferior) se pintarían a media imagen: se ocultan
    // (el vídeo pone la barra como capa fija) y la cabecera pegajosa se queda arriba.
    if (completa) await p.evaluate(() => { for (const el of document.querySelectorAll("body *")) { const cs = getComputedStyle(el); if (cs.position === "fixed" && parseFloat(cs.bottom) <= 1) el.style.display = "none"; else if (cs.position === "sticky" || cs.position === "fixed") el.style.position = "relative"; } });
    const alto = await p.evaluate(() => document.documentElement.scrollHeight);
    await p.screenshot({ path: `${DIR}/${nombre}.jpg`, type: "jpeg", quality: 88, fullPage: completa });
    posiciones[nombre] = { ...(posiciones[nombre] ?? {}), alto: completa ? alto : 844 };
  };

  // ── Público: la lista compartida, vista por alguien sin cuenta (Javi).
  {
    const ctx = await navegador.newContext(opciones);
    await ctx.addCookies(galletas);
    const p = await ctx.newPage();
    await ir(p, `/es/lista/${TOKEN}`, "Los 70 de papá");
    await foto(p, "lista-publica");
    posiciones["lista-publica"].vino = await caja(p, "Carmelo Rodero Crianza");
    await ctx.close();
  }
  if (soloPublico) return JSON.stringify({ soloPublico: true, log, posiciones });

  // ── Con la sesión de la cuenta de pruebas.
  const estado = await page.context().storageState();
  const ctx = await navegador.newContext({ ...opciones, storageState: estado });
  await ctx.addCookies(galletas);
  const p = await ctx.newPage();

  await ir(p, "/es", null);
  await foto(p, "inicio");
  posiciones.inicio.escaner = await caja(p, p.getByRole("link", { name: /escanear/i }).last());

  await ir(p, "/es/identificar", "Escanea");
  await foto(p, "escaner");
  // La «foto de la foto»: una etiqueta tipográfica genérica (no el diseño real de la bodega).
  const etiqueta = await ctx.newPage();
  await etiqueta.setViewportSize({ width: 600, height: 800 });
  await etiqueta.setContent(`<body style="margin:0;background:#2b211c;display:grid;place-items:center;height:100vh">
    <div style="width:420px;height:600px;background:#f1e6cf;transform:rotate(-4deg);box-shadow:0 20px 50px #0008;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;font-family:Georgia,serif;color:#2a1a12;text-align:center">
      <div style="width:70px;height:84px;border:3px solid #7a1a2e;border-radius:0 0 35px 35px"></div>
      <div style="font-size:52px;letter-spacing:4px;font-weight:bold">CARMELO<br>RODERO</div>
      <div style="font-size:34px;letter-spacing:8px">CRIANZA</div>
      <div style="font-size:20px;letter-spacing:3px">RIBERA DEL DUERO</div>
      <div style="font-size:15px;letter-spacing:2px">DENOMINACIÓN DE ORIGEN</div>
    </div></body>`);
  await etiqueta.screenshot({ path: `${DIR}/etiqueta.jpg`, type: "jpeg", quality: 90 });
  await etiqueta.close();
  await p.locator('input[type="file"]').first().setInputFiles(`${DIR}/etiqueta.jpg`);
  await p.getByText("Carmelo Rodero", { exact: false }).first().waitFor({ timeout: 180000 }).catch(() => log.push("el escáner no dio Carmelo Rodero"));
  await preparar(p);
  await p.waitForTimeout(1200);
  await foto(p, "resultados");
  posiciones.resultados.vino = await caja(p, "Carmelo Rodero Crianza");

  await ir(p, "/es/vino/carmelo-rodero-crianza", "Carmelo Rodero Crianza");
  await p.waitForTimeout(1500);
  await foto(p, "vino", true);
  Object.assign(posiciones.vino, {
    titulo: await caja(p, p.locator("h1").first()),
    mejorPrecio: await caja(p, "Mejor precio hoy"),
    premios: await caja(p, p.getByRole("heading", { name: /premios/i }).first()),
    puntos: await caja(p, "95"),
    dondeComprar: await caja(p, p.getByRole("heading", { name: /dónde comprar/i }).first()),
    barato: await caja(p, "Mejor precio ahora"),
    bodega: await caja(p, p.locator('a[href*="/bodega/bodegas-rodero"]').first()),
  });

  // La mágnum: la misma ficha con el formato 1,5 l elegido en «Dónde comprar».
  await p.getByText(/^\s*1,5\s?l\s*$/i).first().click().catch(() => log.push("sin botón 1,5 l"));
  await p.waitForTimeout(1200);
  await sinFechas(p);
  await p.evaluate(() => { window.scrollTo(0, 0); for (const el of document.querySelectorAll("body *")) { const cs = getComputedStyle(el); if (cs.position === "fixed" && parseFloat(cs.bottom) <= 1) el.style.display = "none"; else if (cs.position === "sticky" || cs.position === "fixed") el.style.position = "relative"; } });
  await p.screenshot({ path: `${DIR}/vino-magnum.jpg`, type: "jpeg", quality: 88, fullPage: true });
  posiciones["vino-magnum"] = { alto: await p.evaluate(() => document.documentElement.scrollHeight), barato: await caja(p, "Mejor precio ahora") };

  await ir(p, "/es/bodega/bodegas-rodero", "Bodegas Rodero");
  await p.waitForTimeout(1500);
  await foto(p, "bodega", true);
  Object.assign(posiciones.bodega, {
    titulo: await caja(p, p.locator("h1").first()),
    enoturismo: await caja(p, p.getByRole("heading", { name: /enoturismo|visitas|experiencias/i }).first()),
    cata: await caja(p, "Sabor y Tradición"),
  });

  await ir(p, "/es/mapa", "Mapa de bodegas");
  const dop = p.getByLabel(/denominación de origen/i).first();
  const opcion = await dop.locator("option", { hasText: "Ribera del Duero" }).first().getAttribute("value").catch(() => null);
  if (opcion != null) await dop.selectOption(opcion); else log.push("sin opción Ribera del Duero");
  await p.getByLabel(/solo con enoturismo/i).first().check().catch(() => log.push("sin casilla de enoturismo"));
  await p.waitForTimeout(6000);
  await foto(p, "mapa", true);
  posiciones.mapa.mapa = await caja(p, p.getByRole("region", { name: /mapa interactivo/i }).first());

  await ir(p, `/es/yo/listas/${LISTA}`, "Los 70 de papá");
  // Sin «localhost» en el enlace compartido: se deja solo la ruta.
  await p.evaluate(() => { for (const i of document.querySelectorAll("input")) if (i.value.includes("localhost")) i.value = i.value.replace(/^https?:\/\/localhost:\d+/, ""); });
  await foto(p, "lista");
  posiciones.lista.compartir = await caja(p, p.getByText(/enlace/i).first());

  await ir(p, `/es/yo/catas/${CATA}`, "Los 70 de papá");
  await foto(p, "cata", true);

  await ir(p, "/es/yo/cava", "Mi vinoteca");
  await foto(p, "vinoteca");
  posiciones.vinoteca.vino = await caja(p, "Carmelo Rodero Crianza");

  await ctx.close();
  return JSON.stringify({ log, posiciones });
}
