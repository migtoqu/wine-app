import { describe, expect, it } from "vitest";
import { vinoBarahonda } from "./barahonda.com.ts";
import estraunza, { vinoEstraunza } from "./bodegasestraunza.com.ts";
import { vinoGancedo } from "./bodegasgancedo.com.ts";
import { vinoSanDionisio } from "./bodegassandionisio.com.ts";
import tritium, { vinoTritium } from "./bodegastritium.com.ts";
import { vinoBogarve } from "./bogarve1915.com.ts";
import { vinoMarevia } from "./cavasmarevia.com.ts";
import { vinoColet } from "./colet.cat.ts";
import { vinoCopaboca } from "./copaboca.com.ts";
import cuscoBerga, { vinoCuscoBerga } from "./cuscoberga.com.ts";
import malon, { vinoMalon } from "./malondeechaide.com.ts";
import { vinoMontecierzo } from "./marquesdemontecierzo.com.ts";
import reinosa, { vinoReinosa } from "./marquesdereinosa.com.ts";
import { vinoRamirezPiscina } from "./ramirezdelapiscina.com.ts";
import { vinoTobelos } from "./tobelos.com.ts";
import { vinoSanz } from "./vinossanz.com.ts";

const P = "https://x.es/producto/";

describe("lote 17", () => {
  it("El precio es de la caja", () => {
    expect(vinoMontecierzo(`${P}emergente-blanco-moscatel-montecierzo/`, "x")).toEqual({ nombre: "Emergente Blanco Moscatel", tipo: "dulce", denominacion: "D.O. Navarra", formato: "Caja de 3 botellas de 50 cl" });
    expect(vinoMontecierzo(`${P}emergente-tiento-joven-montecierzo/`, "x").formato).toBe("Caja de 6 botellas");
    expect(vinoEstraunza("https://bodegasestraunza.com/tienda/solar-estraunza-crianza-2010/", "x")).toMatchObject({ nombre: "Solar de Estraunza Crianza", formato: "Caja de 6 botellas" });
    expect(vinoEstraunza("https://bodegasestraunza.com/tienda/blas-de-lezo-crianza-2018/", "x")).toMatchObject({ nombre: "Blas de Lezo Crianza", formato: "Caja de 12 botellas" });
    expect(estraunza.rutas!.patronFicha!.test("https://bodegasestraunza.com/en/tienda/solar-de-estraunza-crianza/")).toBe(false);
    expect(vinoMarevia(`${P}marevia-reserva-brut-chardonnay/`, "Marevia Chardonnay")).toEqual({ nombre: "Marevia Reserva Brut Chardonnay", tipo: "espumoso", denominacion: "D.O. Cava", formato: "Caja de 6 botellas" });
    expect(vinoSanz("https://vinossanz.com/shop/sanz-la-capital-caja-de-6-botellas-de-75cl/", "Sanz La Capital 2025 – Caja de 6 botellas de 75cl.")).toEqual({ nombre: "Sanz La Capital", tipo: "tinto", denominacion: "D.O. Vinos de Madrid", formato: "Caja de 6 botellas", anio: 2025 });
    expect(vinoSanz("https://vinossanz.com/shop/finca-la-colina-verdejo-cien-x-cien-formato-magnum-caja-de-6-botellas-de-1-5l/", "Finca la Colina Verdejo Cien X Cien 2025 – Formato Magnum- Caja de 6").formato).toBe("Caja de 6 Magnum");
    expect(vinoRamirezPiscina(`${P}gran-reserva-s-m-de-la-piscina/`, "x").nombre).toBe("Santa María de la Piscina Gran Reserva");
    expect(vinoMalon(`${P}60-noches-blanco-fermentado/`, "«60 NOCHES» Fermentado en barrica (caja 6 uds.)")).toEqual({ nombre: "Malón de Echaide 60 NOCHES Fermentado en barrica", tipo: "blanco", denominacion: "D.O. Navarra", formato: "Caja de 6 botellas" });
    expect(malon.rutas!.excluir!.test(`${P}2022-07-lote-degustacion-jpg/`)).toBe(true);
  });
  it("Cada vino a su D.O.", () => {
    expect(vinoCuscoBerga("https://cuscoberga.com/producte/cusco-berga-brut-nature-reserva-premium/", "Cava Brut Nature Reserva Premium Ecològic Guarda Superior")).toEqual({ nombre: "Cuscó Berga Brut Nature Reserva Premium Ecològic", tipo: "espumoso", denominacion: "D.O. Cava" });
    expect(vinoCuscoBerga("https://cuscoberga.com/producte/cusco-berga-vi-rosat-natural-merlot-2020/", "Vi Rosat Natural Merlot 2025Cova Gran")).toEqual({ nombre: "Cuscó Berga Rosat Natural Merlot Cova Gran", tipo: "rosado", denominacion: "Vino de España" });
    expect(cuscoBerga.rutas!.patronFicha!.test("https://cuscoberga.com/producte/cusco-berga-simon-coll/")).toBe(false);
    expect(vinoBogarve(`${P}lacruz-vega-roble-vino-tinto-crianza-toledo/`, "LaCruz Vega – Roble")).toEqual({ nombre: "LaCruz Vega Roble", tipo: "tinto", denominacion: "D.O. La Mancha" });
    expect(vinoBogarve(`${P}lacruz-vega-airen-espumoso-vino-espumoso-toledo/`, "LaCruz Vega – Airén Espumoso")).toMatchObject({ tipo: "espumoso", denominacion: "Vino de la Tierra de Castilla" });
    expect(vinoBogarve(`${P}alma-de-vega-rosado-de-aguja-vino-espumoso-toledo/`, "x").tipo).toBe("rosado");
    expect(vinoCopaboca("https://copaboca.com/tienda/tintos/gorgorito-crianza-ribera/", "Gorgorito Ribera del Duero Crianza").denominacion).toBe("D.O. Ribera del Duero");
    expect(vinoCopaboca("https://copaboca.com/tienda/blancos/gorgorito-verdejo/", "Gorgorito Verdejo")).toMatchObject({ tipo: "blanco", denominacion: "D.O. Rueda" });
  });
  it("Tipo, formato y marca", () => {
    expect(vinoSanDionisio(`${P}magnum-mainetes-crianza/`, "x")).toEqual({ nombre: "Mainetes Crianza", tipo: "tinto", denominacion: "D.O. Jumilla", formato: "Magnum" });
    expect(vinoSanDionisio(`${P}monastrell-%c2%b7-garnacha-tintorera-txopo/`, "x")).toEqual({ nombre: "Txopo Monastrell Garnacha Tintorera", tipo: "tinto", formato: "75 cl" });
    expect(vinoBarahonda(`${P}barahonda-blanco-organic-2024-magnum-15l-2/`, "Barahonda Blanco Organic 2026 Magnum (1,5L)")).toEqual({ nombre: "Barahonda Blanco Organic 2026", tipo: "blanco", denominacion: "D.O. Yecla", formato: "Magnum" });
    expect(vinoBarahonda(`${P}bellum-el-remate-2020/`, "Bellum “El Remate” 2021")).toMatchObject({ nombre: "Bellum El Remate 2021", tipo: "dulce", formato: "50 cl" });
    expect(vinoColet("https://colet.cat/producte/colet-navazos-2021-verd-brut-nature/", "Colet Navazos 2021 verd Brut Nature")).toEqual({ nombre: "Colet Navazos verd Brut Nature", tipo: "espumoso", formato: "75 cl", anio: 2021 });
    expect(vinoColet("https://colet.cat/producte/vatua-rose-brut-nature/", "").nombre).toBe("Colet Vatua Rosé Brut Nature");
    expect(vinoTobelos(`${P}tobelos-506m/`, "Tobelos 506m 2023").tipo).toBe("blanco");
    expect(vinoGancedo(`${P}xestal-magnum-2022-1-5l/`, "Xestal Magnum 2022 – 1.5L")).toEqual({ nombre: "Xestal Mencía", tipo: "tinto", denominacion: "D.O. Bierzo", formato: "Magnum" });
    expect(vinoGancedo(`${P}senda-de-la-higuera-05l/`, "Senda de la higuera 0,5L")).toEqual({ nombre: "Senda de la higuera", tipo: "dulce", formato: "50 cl" });
    expect(vinoReinosa("https://x.es/vinos/marques-de-reinosa-garnacha-blanca/", "Marqués de Reinosa Garnacha Blanca").tipo).toBe("blanco");
    expect(reinosa.rutas!.patronFicha!.test("https://x.es/vinos/seleccion-garnacha/")).toBe(false);
    expect(vinoTritium("https://bodegastritium.com/tienda/tritium-blanco/", "Tritium Blanco").tipo).toBe("blanco");
    expect(tritium.rutas!.patronFicha!.test("https://bodegastritium.com/tienda/tempranillo-51/")).toBe(false);
  });
});
