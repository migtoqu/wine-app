import { describe, expect, it } from "vitest";
import { cargar } from "../html.ts";
import valdemar, { nombreValdemar, tipoValdemar } from "./valdemarfamily.com.ts";
import luzon from "./bodegasluzon.com.ts";
import paniza from "./bodegaspaniza.com.ts";
import bsi from "./bsi.es.ts";
import volver from "./bodegasvolver.com.ts";
import freixenet from "./freixenet.com.ts";
import type { AdaptadorSitio, FichaAdaptador } from "./tipos.ts";

const ficha = (p: Partial<FichaAdaptador> & { nombre?: string; tipo?: string | null }): FichaAdaptador =>
  ({ url: "", texto: "", $: cargar("<html></html>"), ...p, vino: { nombre: p.nombre ?? "", tipo: p.tipo ?? null } }) as unknown as FichaAdaptador;
const extraer = (a: AdaptadorSitio, f: FichaAdaptador) => a.extraerVino!(f);

describe("adaptadores del lote 5", () => {
  it("valdemar: nombre del h1 partido y del h2; fuera Valdemar Estates", () => {
    expect(nombreValdemar(cargar("<h1>Conde<br>Valdemar</h1><h2>GRAN RESERVA</h2>"))).toBe("Conde Valdemar Gran Reserva");
    expect(nombreValdemar(cargar("<h1>La Gargantilla garnacha</h1><h2>BY VALDEMAR</h2>"))).toBe("La Gargantilla Garnacha");
    expect(tipoValdemar("Conde Valdemar Espumoso Rosé Garnacha")).toBe("espumoso");
    expect(tipoValdemar("Conde Valdemar Crianza")).toBe("tinto");
    const p = valdemar.rutas!.patronFicha!;
    expect(p.test("https://valdemarfamily.com/vinos-ribera-de-duero/fincas-valdemacuco-roble/")).toBe(true);
    expect(p.test("https://valdemarfamily.com/vinos-valdemar-estates/valdemar-estates-walla-walla-syrah/")).toBe(false);
    expect(p.test("https://valdemarfamily.com/en/bodegas-valdemar-wines/conde-valdemar-crianza/")).toBe(false);
    const r = extraer(valdemar, ficha({ url: "https://valdemarfamily.com/vinos-ribera-de-duero/fincas-valdemacuco-roble/", $: cargar("<h1>Fincas Valdemacuco Roble</h1>") }));
    expect(r).toMatchObject({ nombre: "Fincas Valdemacuco Roble", tipo: "tinto", denominacion: "D.O. Ribera del Duero" });
  });
  it("luzón: fuera packs, bonos y los Rioja de Bodegas Corral; aviso fuera del nombre; D.O. por vino", () => {
    const ex = luzon.rutas!.excluir!;
    for (const s of ["3-botellas-luzon-coleccion-roble", "pack-iconos-luzon", "estuche-por-ti", "bono-enologo-por-un-dia", "luzon-experience", "don-jacobo-crianza", "vine-roots-graciano", "66768e1b499cd"])
      expect(ex.test(`https://www.bodegasluzon.com/product/${s}/`)).toBe(true);
    expect(ex.test("https://www.bodegasluzon.com/product/alma-de-luzon/")).toBe(false);
    expect(extraer(luzon, ficha({ url: "https://www.bodegasluzon.com/product/cava-mina-de-oro/", nombre: "Cava Mina de Oro (sólo reservas hasta el próximo 16 de diciembre" })))
      .toEqual({ nombre: "Cava Mina de Oro", denominacion: "D.O. Cava" });
    expect(extraer(luzon, ficha({ url: "https://www.bodegasluzon.com/product/contrasena-tinto-desalcoholizado/", nombre: "Contraseña Tinto Desalcoholizado" })))
      .toEqual({ nombre: "Contraseña Tinto Desalcoholizado" });
    expect(extraer(luzon, ficha({ url: "https://www.bodegasluzon.com/product/por-ti/", nombre: "Por Tí" }))).toEqual({ nombre: "Por Tí", denominacion: "D.O. Jumilla" });
  });
  it("paniza: fichas por color, sin categorías; Íbero con su crianza", () => {
    expect(paniza.rutas!.patronFicha!.test("https://bodegaspaniza.com/vino/tinto/paniza-pizarra/")).toBe(true);
    expect(paniza.rutas!.patronFicha!.test("https://bodegaspaniza.com/vino/crianza/")).toBe(false);
    expect(extraer(paniza, ficha({ url: "https://bodegaspaniza.com/vino/tinto/ibero-paniza-gran-reserva/", nombre: "Ibero de Paniza" }))).toEqual({ nombre: "Ibero de Paniza Gran Reserva" });
    expect(extraer(paniza, ficha({ url: "x", nombre: "Jabalí Trempranillo & Cabernet" }))).toEqual({ nombre: "Jabalí Tempranillo & Cabernet" });
  });
  it("bsi: fichas de marca y Lácrima Christi; Celia sin D.O.; dulce natural", () => {
    const p = bsi.rutas!.patronFicha!;
    expect(p.test("https://www.bsi.es/vinos/gemina/gemina-premium-reserva/")).toBe(true);
    expect(p.test("https://www.bsi.es/vinos/lacrima-christi/")).toBe(true);
    expect(p.test("https://www.bsi.es/vinos/gemina/")).toBe(false);
    expect(extraer(bsi, ficha({ url: "https://www.bsi.es/vinos/celia/celia-verdejo/" }))).toEqual({});
    expect(extraer(bsi, ficha({ url: "https://www.bsi.es/vinos/lacrima-christi/", texto: "TIPO Tinto Dulce Natural." }))).toEqual({ denominacion: "D.O. Jumilla", tipo: "dulce" });
  });
  it("volver: solo /nuestros-vinos/; «+ De 50» es «Más de 50»", () => {
    expect(volver.rutas!.patronFicha!.test("https://bodegasvolver.com/nuestros-vinos/tarima-hill/")).toBe(true);
    expect(volver.rutas!.patronFicha!.test("https://bodegasvolver.com/grupos-de-vinos/tarima/")).toBe(false);
    expect(extraer(volver, ficha({ url: "https://bodegasvolver.com/nuestros-vinos/mas-de-50/" }))).toEqual({ nombre: "Más de 50" });
  });
  it("freixenet: los cavas por las migas; fuera Italian Rosé y Solare", () => {
    expect(freixenet.rutas!.excluir!.test("https://freixenet.com/es/es/producto/italian-rose/")).toBe(true);
    expect(extraer(freixenet, ficha({ $: cargar("<ol><li>Cavas » Esenciales » Cordón Negro</li></ol>"), nombre: "Cordón Negro" }))).toEqual({ nombre: "Cordón Negro", tipo: "espumoso", denominacion: "D.O. Cava" });
    expect(extraer(freixenet, ficha({ url: "https://freixenet.com/es/es/producto/vino-tinto-seleccion-especial/", $: cargar("<ol><li>Vinos » Selección Especial</li></ol>"), nombre: "Tinto Selección Especial" })))
      .toEqual({ nombre: "Tinto Selección Especial", denominacion: "D.O. Cataluña" });
  });
});
