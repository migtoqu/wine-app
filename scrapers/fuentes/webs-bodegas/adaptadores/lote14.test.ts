import { describe, expect, it } from "vitest";
import { vinoGranbazan } from "./bodegasgranbazan.com.ts";
import granbazan from "./bodegasgranbazan.com.ts";
import { vinoPenafiel } from "./bodegaspenafiel.com.ts";
import { vinoCanalsMunne } from "./canalsimunne.com.ts";
import { vinoCarchelo } from "./carchelo.com.ts";
import { vinoCastellDor } from "./castelldor.com.ts";
import { vinoCastelo } from "./castelodemedina.com.ts";
import { vinoClosAgon } from "./closdagon.com.ts";
import { vinoDeMuller } from "./demuller.es.ts";
import { vinoOlivera } from "./olivera.org.ts";
import { vinoValsarte } from "./valsarte.com.ts";
import valtravieso, { vinoValtravieso } from "./valtravieso.com.ts";
import vives, { vinoVivesAmbros } from "./vivesambros.com.ts";

const P = "https://x.es/producto/";

describe("lote 14", () => {
  it("Granbazán: fuera Baigorri y las conservas", () => {
    expect(vinoGranbazan(`${P}granbazan-extra-brut-albarino/`, "Granbazán Extra Brut Albariño").tipo).toBe("espumoso");
    expect(granbazan.rutas!.patronFicha!.test(`${P}baigorri-belus/`)).toBe(false);
    expect(granbazan.rutas!.patronFicha!.test(`${P}limousin/`)).toBe(true);
  });
  it("Carchelo y Clos d'Agon: no se afirma la D.O. que la ficha no da", () => {
    expect(vinoCarchelo(`${P}vino-tinto-de-autor-carchelo-extenso-2009/`, "E X T E N S O")).toMatchObject({ nombre: "Extenso", formato: "Magnum", denominacion: "D.O. Jumilla" });
    expect(vinoCarchelo(`${P}vino-tinto-crianza-submarina-vina-maris-selected-2016/`, "Vina Maris").denominacion).toBeUndefined();
    expect(vinoClosAgon(`${P}clos-dagon-rose-alba-del-tinar-2023/`, "Clos d’Agon Rosado Alba del Tinar")).toEqual({ nombre: "Clos d'Agon Rosado Alba del Tinar", tipo: "rosado" });
  });
  it("Castelo de Medina: la caja es el mismo vino", () => {
    const u = "https://castelodemedina.com/es/tienda/";
    expect(vinoCastelo(`${u}vinos-tintos/caja-6-botellas-syte-2014/`, "Caja de 6 botellas Syté")).toEqual({ nombre: "Castelo de Medina Syté", tipo: "tinto", denominacion: "Vino de la Tierra de Castilla y León", formato: "Caja de 6 botellas" });
    expect(vinoCastelo(`${u}vinos-blancos/castelo-de-medina-verdejo-2021-magnum-6-botellas/`, "Castelo de Medina Verdejo Mágnum (6 botellas)")).toMatchObject({ nombre: "Castelo de Medina Verdejo", formato: "Caja de 6 Magnum", denominacion: "D.O. Rueda" });
    expect(vinoCastelo(`${u}vinos-blancos/castelo-de-medina-verdejo-prefiloxerico-2020/`, "Castelo de Medina Verdejo Prefiloxérico").denominacion).toBe("D.O. Rueda");
  });
  it("Peñafiel, De Muller y Castell d'Or: D.O. por vino", () => {
    expect(vinoPenafiel(`${P}la-casa-de-las-locas-godello/`, "x")).toMatchObject({ tipo: "blanco", denominacion: "D.O. Monterrei" });
    expect(vinoPenafiel(`${P}mironia-verdejo/`, "x").denominacion).toBe("D.O. Rueda");
    expect(vinoDeMuller(`${P}legitim/`, "Legítim").denominacion).toBe("D.O.Ca. Priorat");
    expect(vinoDeMuller(`${P}vino-tinto-merlot/`, "Vino tinto Merlot")).toEqual({ nombre: "De Muller Merlot", tipo: "tinto", denominacion: "D.O. Tarragona" });
    expect(vinoDeMuller(`${P}aureo-1954-seco/`, "Aureo 1954 seco")).toEqual({ nombre: "Aureo 1954 seco", anio: null, tipo: "generoso" });
    expect(vinoCastellDor("https://castelldor.com/producte/cava-brut-rosat-flama-dor/", "Cava Brut Rosat Flama d’Or")).toEqual({ nombre: "Flama d'Or Cava Brut Rosat", tipo: "espumoso", denominacion: "D.O. Cava" });
    expect(vinoCastellDor("https://castelldor.com/producte/vi-negre-jove-templer/", "x").denominacion).toBe("D.O. Montsant");
  });
  it("Canals & Munné y Vives Ambròs: cavas y tranquilos", () => {
    expect(vinoCanalsMunne(`${P}lola-ice-sweet/`, "x")).toMatchObject({ tipo: "espumoso", denominacion: "D.O. Cava" });
    expect(vinoCanalsMunne(`${P}adn-canals-brut-nature-mitja-0375l/`, "x")).toMatchObject({ nombre: "ADN Canals Brut Nature Gran Reserva", formato: "37,5 cl" });
    expect(vinoCanalsMunne(`${P}priorat-negre-reserva-2016/`, "x").denominacion).toBe("D.O.Ca. Priorat");
    expect(vinoVivesAmbros("https://vivesambros.com/es/producto/vino-tinto-aida/", "x")).toMatchObject({ nombre: "Aïda Tinto", denominacion: "D.O. Tarragona" });
    expect(vives.rutas!.patronFicha!.test("https://vivesambros.com/producto/cava-brut-reserva/")).toBe(false);
  });
  it("L'Olivera, Valsarte y Valtravieso", () => {
    const o = "https://olivera.org/ca/producte/";
    expect(vinoOlivera(`${o}lolivera-reserva-superior/`, "L’Olivera Reserva Superior")).toMatchObject({ nombre: "L'Olivera Reserva Superior", tipo: "espumoso" });
    expect(vinoOlivera(`${o}vi-de-cada-dia-negre-3l/`, "Vi de Cada Dia negre 3L")).toMatchObject({ nombre: "Vino de Cada Día tinto", tipo: "tinto", formato: "3 litros", denominacion: "Vino de España" });
    expect(vinoOlivera(`${o}vinyes-de-barcelona/`, "Vinyes de Barcelona negre")).toMatchObject({ tipo: "tinto", denominacion: "D.O. Catalunya" });
    expect(vinoValsarte("https://valsarte.com/vino-tinto-rioja/magnum-gran-reserva-2010/", "x")).toMatchObject({ nombre: "Valsarte Gran Reserva", formato: "Magnum" });
    expect(vinoValsarte("https://valsarte.com/brick-5-l-farolero-blanco/", "x")).toMatchObject({ nombre: "Farolero Blanco", formato: "5 litros", denominacion: "Vino de España" });
    const v = "https://valtravieso.com/es/tienda/";
    expect(vinoValtravieso(`${v}valtravieso-pie-firme/`, "Pie Firme")).toMatchObject({ denominacion: "D.O. Jumilla", formato: "Estuche 3 botellas" });
    expect(vinoValtravieso(`${v}muniadona-blanco-fermentado-en-barrica/`, "Muniadona")).toMatchObject({ tipo: "blanco", denominacion: "D.O. Arlanza" });
    expect(valtravieso.rutas!.excluir!.test(`${v}estuche-mixto-3-botellas/`)).toBe(true);
  });
});
