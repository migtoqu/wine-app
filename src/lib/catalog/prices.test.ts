import { describe, expect, it } from "vitest";
import {
  esBotellaSuelta,
  formatosDisponibles,
  ofertasPorCaja,
  precioPorBotella,
  mejorPrecioHoy,
  ofertasDelFormato,
  pickFormato,
  resumenPrecios,
  serieMinimo,
  urlOferta,
} from "./prices";
import type { Oferta } from "./types";

let n = 0;
function oferta(o: Partial<Omit<Oferta, "tienda">> & { tienda?: Partial<Oferta["tienda"]> } = {}): Oferta {
  n++;
  return {
    id: `o${n}`,
    url: `https://t.example/${n}`,
    precio: 20,
    formato_ml: 750,
    unidades: 1,
    disponible: true,
    visto_por_ultima_vez: "2026-11-01T00:00:00Z",
    anio: 2020,
    con_anada: true,
    historial: [],
    ...o,
    tienda: {
      slug: "t",
      nombre: "Tienda",
      web: "https://t.example",
      logo_url: null,
      info_envio: null,
      afiliacion_plantilla: null,
      ...o.tienda,
    },
  };
}

describe("formatos", () => {
  it("75 cl primero y el resto de menor a mayor", () => {
    const f = formatosDisponibles([{ formato_ml: 1500 }, { formato_ml: 375 }, { formato_ml: 750 }, { formato_ml: 1500 }]);
    expect(f).toEqual([750, 375, 1500]);
  });
  it("pickFormato acepta solo formatos con ofertas", () => {
    expect(pickFormato("1500", [750, 1500])).toBe(1500);
    expect(pickFormato("3000", [750, 1500])).toBe(750);
    expect(pickFormato(undefined, [375])).toBe(375);
    expect(pickFormato(["abc"], [])).toBeNull();
  });
});

describe("ofertasDelFormato", () => {
  it("filtra el formato y ordena disponibles primero, por precio y tienda", () => {
    const a = oferta({ precio: 25, tienda: { nombre: "B" } });
    const b = oferta({ precio: 18, disponible: false });
    const c = oferta({ precio: 25, tienda: { nombre: "A" } });
    const d = oferta({ precio: 10, formato_ml: 1500 });
    expect(ofertasDelFormato([a, b, c, d], 750).map((o) => o.id)).toEqual([c.id, a.id, b.id]);
  });
});

describe("resumenPrecios", () => {
  it("mínimo actual entre las disponibles y mínimo histórico del historial", () => {
    const a = oferta({
      precio: 22,
      historial: [
        { precio: 19, desde: "2026-09-01T00:00:00Z", hasta: "2026-10-01T00:00:00Z" },
        { precio: 22, desde: "2026-10-01T00:00:00Z", hasta: null },
      ],
    });
    const b = oferta({ precio: 15, disponible: false, historial: [{ precio: 15, desde: "2026-10-05T00:00:00Z", hasta: null }] });
    const r = resumenPrecios([a, b]);
    expect(r.minimoActual?.id).toBe(a.id);
    expect(r.minimoHistorico).toEqual({ precio: 15, desde: "2026-10-05T00:00:00Z" });
  });
  it("sin ofertas disponibles ni historial", () => {
    expect(resumenPrecios([oferta({ disponible: false })])).toEqual({ minimoActual: null, minimoHistorico: null });
  });
});

describe("serieMinimo", () => {
  it("un punto por cambio del mínimo entre tiendas", () => {
    const a = oferta({
      historial: [
        { precio: 20, desde: "2026-10-01T10:00:00Z", hasta: "2026-10-05T10:00:00Z" },
        { precio: 18, desde: "2026-10-05T10:00:00Z", hasta: null },
      ],
    });
    const b = oferta({
      historial: [
        { precio: 19, desde: "2026-10-03T08:00:00Z", hasta: "2026-10-04T08:00:00Z" },
        { precio: 21, desde: "2026-10-04T08:00:00Z", hasta: null },
      ],
    });
    expect(serieMinimo([a, b], new Date("2026-10-10T00:00:00Z"))).toEqual([
      { fecha: "2026-10-01", precio: 20 },
      { fecha: "2026-10-03", precio: 19 },
      { fecha: "2026-10-04", precio: 20 },
      { fecha: "2026-10-05", precio: 18 },
    ]);
  });
  it("sin historial no hay serie", () => {
    expect(serieMinimo([oferta()])).toEqual([]);
  });
});

describe("urlOferta", () => {
  it("usa la plantilla de afiliación si la hay", () => {
    expect(urlOferta(oferta({ url: "https://t.example/a?b=1" }))).toBe("https://t.example/a?b=1");
    expect(
      urlOferta(oferta({ url: "https://t.example/a?b=1", tienda: { afiliacion_plantilla: "https://af.example/r?u={url}" } })),
    ).toBe("https://af.example/r?u=https%3A%2F%2Ft.example%2Fa%3Fb%3D1");
  });
});

describe("mejorPrecioHoy", () => {
  it("null sin ofertas disponibles", () => {
    expect(mejorPrecioHoy([])).toBeNull();
    expect(mejorPrecioHoy([oferta({ disponible: false })])).toBeNull();
  });

  it("la más barata disponible de 75 cl, con tiendas y ahorro frente a la más cara", () => {
    const r = mejorPrecioHoy([
      oferta({ precio: 18, tienda: { slug: "a", nombre: "A" } }),
      oferta({ precio: 15.5, tienda: { slug: "b", nombre: "B" } }),
      oferta({ precio: 22, tienda: { slug: "c", nombre: "C" } }),
      oferta({ precio: 9, disponible: false, tienda: { slug: "d", nombre: "D" } }),
      oferta({ precio: 8, formato_ml: 375, tienda: { slug: "e", nombre: "E" } }),
    ]);
    expect(r?.oferta.tienda.nombre).toBe("B");
    expect(r?.formato).toBe(750);
    expect(r?.tiendas).toBe(3);
    expect(r?.maximo).toBe(22);
    expect(r?.ahorro).toEqual({ euros: 6.5, porcentaje: 30 });
  });

  it("sin ahorro con una sola tienda o si la diferencia es menor de 1 €", () => {
    expect(mejorPrecioHoy([oferta({ precio: 10 })])?.ahorro).toBeNull();
    const r = mejorPrecioHoy([
      oferta({ precio: 10, tienda: { slug: "a" } }),
      oferta({ precio: 10.5, tienda: { slug: "b" } }),
    ]);
    expect(r?.tiendas).toBe(2);
    expect(r?.ahorro).toBeNull();
  });

  it("la más cara se mide con el precio más bajo de cada tienda", () => {
    const r = mejorPrecioHoy([
      oferta({ precio: 23.9, tienda: { slug: "a" } }),
      oferta({ precio: 139.9, tienda: { slug: "a" } }),
      oferta({ precio: 25.95, tienda: { slug: "b" } }),
    ]);
    expect(r?.maximo).toBe(25.95);
    expect(r?.ahorro).toEqual({ euros: 2.05, porcentaje: 8 });
  });

  it("sin 75 cl, el formato con más tiendas", () => {
    const r = mejorPrecioHoy([
      oferta({ precio: 40, formato_ml: 1500, tienda: { slug: "a" } }),
      oferta({ precio: 12, formato_ml: 375, tienda: { slug: "b" } }),
      oferta({ precio: 11, formato_ml: 375, tienda: { slug: "c" } }),
    ]);
    expect(r?.formato).toBe(375);
    expect(r?.oferta.precio).toBe(11);
  });
});

describe("cajas", () => {
  it("no entran en el comparador ni en el mejor precio; van aparte por precio por botella", () => {
    const botella = oferta({ precio: 18 });
    const caja6 = oferta({ precio: 89.4, unidades: 6 });
    const caja2 = oferta({ precio: 54.8, unidades: 2 });
    const todas = [botella, caja6, caja2];
    expect(formatosDisponibles([caja6])).toEqual([]);
    expect(ofertasDelFormato(todas, 750).map((o) => o.id)).toEqual([botella.id]);
    expect(mejorPrecioHoy([caja6])).toBeNull();
    expect(mejorPrecioHoy(todas)?.oferta.id).toBe(botella.id);
    expect(ofertasPorCaja(todas).map((o) => o.id)).toEqual([caja6.id, caja2.id]);
    expect(precioPorBotella(caja6)).toBe(14.9);
    expect(esBotellaSuelta({})).toBe(true);
  });
});
