import { describe, expect, it } from "vitest";
import attis, { vinoAttis } from "./attisbyv.es.ts";
import { vinoCamposReales } from "./bodegascamposreales.com.ts";
import { vinoPerica } from "./bodegasperica.com.ts";
import verum, { vinoVerum } from "./bodegasverum.com.ts";
import { vinoCovitoro } from "./covitoro.com.ts";
import { vinoDiezSiglos } from "./diezsiglos.es.ts";
import lacuesta, { vinoMartinezLacuesta } from "./martinezlacuesta.com.ts";
import { vinoMasComtal } from "./mascomtal.com.ts";
import { vinoMasLlunes } from "./masllunes.es.ts";
import { vinoMontRubi } from "./montrubi.com.ts";
import { vinoOriolRossell } from "./oriolrossell.com.ts";
import { vinoTorreVeguer } from "./torredelveguer.com.ts";

const P = "https://x.es/producto/";

describe("lote 15", () => {
  it("Attis: cada gama con su D.O.", () => {
    expect(vinoAttis(`${P}el-morredero/`, "El Morredero")).toEqual({ nombre: "Sangarida El Morredero", tipo: "tinto", denominacion: "D.O. Bierzo", formato: "75 cl" });
    expect(vinoAttis(`${P}sitta-dulcenana-caja/`, "Sitta Dulce Nana")).toMatchObject({ tipo: "dulce", denominacion: "Vino de España" });
    expect(vinoAttis(`${P}attis-souson/`, "Attis Sousón")).toMatchObject({ tipo: "tinto", denominacion: "D.O. Rías Baixas" });
    expect(attis.rutas!.excluir!.test(`${P}estuche-premium-attis-3l/`)).toBe(true);
  });
  it("Campos Reales, Perica y Oriol Rossell: el precio es de la caja", () => {
    const v = "https://www.bodegascamposreales.com/vinos/";
    expect(vinoCamposReales(`${v}canforrales/chardonnay/`, "Chardonnay")).toEqual({ nombre: "Canforrales Chardonnay", tipo: "blanco", denominacion: "D.O. La Mancha", formato: "Caja de 6 botellas" });
    expect(vinoCamposReales(`${v}canforrales/clasico-magnum/`, "Clásico Magnum")).toMatchObject({ nombre: "Canforrales Clásico", formato: "Magnum" });
    expect(vinoCamposReales(`${v}canforrales/canforrales-nature-sin-sulfitos/`, "Canforrales Nature Sin Sulfitos").nombre).toBe("Canforrales Nature Sin Sulfitos");
    expect(vinoPerica(`${P}perica-vina-olagosa-crianza-magnum/`, "Perica Viña Olagosa Crianza Mágnum")).toMatchObject({ nombre: "Perica Viña Olagosa Crianza", formato: "Caja de 3 Magnum" });
    expect(vinoPerica(`${P}cava-baron-de-bermont/`, "Cava Barón de Bermont").denominacion).toBe("D.O. Cava");
    const o = "https://www.oriolrossell.com/botiga/";
    expect(vinoOriolRossell(`${o}cava/reserva-de-la-propietat/`, "RESERVA DE LA PROPIETAT")).toEqual({ nombre: "Oriol Rossell Reserva de la Propietat", tipo: "espumoso", denominacion: "D.O. Cava", formato: "Caja de 6 botellas" });
    expect(vinoOriolRossell(`${o}vi/ou-de-pao/`, "OU DE PAÓ").nombre).toBe("Oriol Rossell Ou de Paó");
  });
  it("Verum: fuera la Patagonia y los aguardientes", () => {
    expect(vinoVerum(`${P}ulterior-garnacha-parcela-no6/`, "ULTERIOR GARNACHA PARCELA Nº6")).toMatchObject({ nombre: "ULTERIOR GARNACHA Parcela 6", denominacion: "Vino de la Tierra de Castilla" });
    expect(vinoVerum(`${P}iterverum-svs/`, "ITERVERUM SVS").denominacion).toBe("D.O.Ca. Rioja");
    for (const r of ["patagonia-verum-chardonnay", "gewurztraminer", "tempranillo-roble"]) expect(verum.rutas!.patronFicha!.test(`${P}${r}/`)).toBe(false);
  });
  it("Covitoro, Diez Siglos y Martínez Lacuesta", () => {
    expect(vinoCovitoro(`${P}valdeoliva-tinto-bag-in-box/`, "Valdeoliva Tinto – Bag in box")).toEqual({ nombre: "Valdeoliva Tinto", tipo: "tinto", formato: "5 litros" });
    expect(vinoCovitoro(`${P}cermeno-malvasia/`, "Cermeño Malvasía")).toMatchObject({ tipo: "blanco", denominacion: "D.O. Toro" });
    expect(vinoDiezSiglos(`${P}diez-siglos-crianza/`, "Diez Siglos CRIANZA")).toMatchObject({ tipo: "tinto", denominacion: "D.O. Ribera del Duero" });
    expect(vinoDiezSiglos(`${P}1985/`, "1985")).toEqual({ nombre: "Diez Siglos Solera 1985", tipo: "generoso", anio: null });
    const t = "https://martinezlacuesta.com/tienda/";
    expect(vinoMartinezLacuesta(`${t}familia-campeador/campeador-viura/`, "Campeador Viura").tipo).toBe("blanco");
    expect(lacuesta.rutas!.patronFicha!.test(`${t}familia-vermut-lacuesta/vermut-conzia/`)).toBe(false);
  });
  it("Mont-Rubí, Mas Llunes, Mas Comtal y Torre del Veguer: tipo y D.O.", () => {
    expect(vinoMontRubi("https://montrubi.com/tienda-online/advent-samso/", "x")).toEqual({ nombre: "Advent Samsó", tipo: "dulce", denominacion: "D.O. Penedès", formato: "37,5 cl" });
    expect(vinoMontRubi("https://montrubi.com/tienda-online/lancestral-1902-rose/", "x")).toMatchObject({ tipo: "espumoso", denominacion: "Vino de España" });
    const l = "https://masllunes.es/vins/";
    expect(vinoMasLlunes(`${l}garnatxa-emporda-ambre/`, "Garnatxa d’Empordà Ambre")).toEqual({ nombre: "Garnatxa d'Empordà Ambre", tipo: "dulce" });
    expect(vinoMasLlunes(`${l}garnatxa-roja/`, "Garnatxa Roja").tipo).toBe("blanco");
    expect(vinoMasComtal("https://www.mascomtal.com/botiga-online/gran-angular-xarel-lo-2019/", "<strong>Gran Angular</strong>Xarel·lo")).toMatchObject({ nombre: "Gran Angular Xarel·lo", denominacion: "D.O. Penedès" });
    expect(vinoTorreVeguer(`${P}el-cucut/`, "x")).toEqual({ nombre: "Torre del Veguer El Cucut", tipo: "tinto", denominacion: "D.O. Conca de Barberà" });
    expect(vinoTorreVeguer(`${P}llum-del-cadi-blanc/`, "x").denominacion).toBe("Vino de España");
  });
});
