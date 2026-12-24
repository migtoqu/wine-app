import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Son D.O. Toro los de esa categoría; en Valdeoliva y Bardales la propia ficha se contradice y no se afirma ninguna. */
export function vinoCovitoro(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const p: ParcialProducto = {
    nombre: nombre.replace(/\s*[–-]\s*Bag in box$/i, "").replace(/^Edici[oó]n Aniversario.*/i, "Covitoro Edición Aniversario Reserva").replace(/\s+–\s+/, " ").trim(),
    tipo: /merur/.test(ruta) ? "espumoso" : /rosado|clarete/.test(ruta) ? "rosado" : /blanco|malvasia/.test(ruta) ? "blanco" : "tinto",
  };
  if (/^edicion/.test(ruta)) p.anio = null;
  if (/merur|virgen/.test(ruta)) p.denominacion = "Vino de España";
  else if (/^valdeoliva-tinto$/.test(ruta)) p.denominacion = "Vino de la Tierra de Castilla y León";
  else if (!/valdeoliva|bardales/.test(ruta)) p.denominacion = "D.O. Toro";
  if (/seleccion-bag/.test(ruta)) p.formato = "3 litros";
  else if (/bag-in-box/.test(ruta)) p.formato = "5 litros";
  else if (/virgen/.test(ruta)) p.formato = "50 cl";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["covitoro.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Los bag in box van con su vino y su formato; fuera packs y vino de cocina.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/pack-|cocinar/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCovitoro(p.url, p.vino.nombre),
  minimoVinos: 18,
};

export default adaptador;
