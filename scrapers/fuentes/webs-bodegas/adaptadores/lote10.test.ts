import { describe, expect, it } from "vitest";
import { vinoOsca } from "./bodegasosca.com.ts";
import { vinoMuga } from "./bodegasmuga.com.ts";
import canRafols, { vinoCanRafols } from "./canrafols.com.ts";
import castell, { vinoCastellRemei } from "./castelldelremei.com.ts";
import { vinoBertha } from "./cavabertha.com.ts";
import { vinoFerretGuasch } from "./ferretguasch.com.ts";
import { adaptadorPara } from "./index.ts";
import menade, { vinoMenade } from "./menade.es.ts";
import { vinoMicrobio } from "./microbiowines.com.ts";
import { vinoRamonCanals } from "./ramoncanals.com.ts";
import { vinoReinaCastilla } from "./reinadecastilla.es.ts";
import { vinoTomasCusine } from "./tomascusine.com.ts";
import { vinoTorremilanos } from "./torremilanos.com.ts";

const P = "https://x.es/producto/";
const T = "https://x.cat/producte/";

describe("lote 10", () => {
  it("Can Ràfols: dominio antiguo y espumosos sin D.O.", () => {
    expect(adaptadorPara("canrafolsdelscaus.com")).toBe(canRafols);
    expect(vinoCanRafols(`${T}gran-caus-rosat/`, "Gran Caus Rosat 2024")).toEqual({ nombre: "Gran Caus Rosat", tipo: "rosado", denominacion: "D.O. Penedès" });
    expect(vinoCanRafols(`${T}parisad-brut/`, "Climax Brut Nature Reserva 2017")).toMatchObject({ tipo: "espumoso", denominacion: "Vino de España" });
  });
  it("Castell del Remei y Tomàs Cusiné: un vino por nombre", () => {
    expect(vinoCastellRemei(`${T}1780-2015-5-00cl/`)).toEqual(vinoCastellRemei(`${T}1780/`));
    expect(vinoCastellRemei(`${T}cava-la-cuvee-0-75cl/`)).toMatchObject({ tipo: "espumoso", denominacion: "D.O. Cava" });
    expect(castell.rutas!.patronFicha!.test(`${T}estoig-1-ampolla-cava-la-cuvee/`)).toBe(false);
    expect(vinoTomasCusine(`${T}vilosell-2015-1-50cl/`).nombre).toBe("Tomàs Cusiné Vilosell");
  });
  it("Osca: nombres, packs de 3 y mágnum", () => {
    expect(vinoOsca(`${P}osca-roble/`, "Osca Roble vino tinto")).toEqual({ nombre: "Osca Roble", tipo: "tinto", denominacion: "D.O. Somontano", formato: "Pack de 3 botellas" });
    expect(vinoOsca(`${P}lainsa-tinto-joven/`, "L’Ainsa vino tinto joven").nombre).toBe("L'Ainsa tinto joven");
    expect(vinoOsca(`${P}impar-crianza-vino-tinto/`, "Impar Crianza vino tinto Cabernet")).toEqual({ nombre: "Impar Crianza Cabernet", tipo: "tinto", denominacion: "D.O. Somontano" });
    expect(vinoOsca(`${P}botella-magnum-mascun-garnacha-crianza-150-ml/`, "Botella Magnum Mascún Garnacha Crianza 150 ml.")).toMatchObject({ nombre: "Mascún Garnacha Crianza", formato: "Magnum" });
  });
  it("Muga y Microbio", () => {
    expect(vinoMuga("https://x/tienda/comprar/muga/", "Muga 2023")).toEqual({ nombre: "Muga Crianza", tipo: "tinto", denominacion: "D.O.Ca. Rioja" });
    expect(vinoMuga("https://x/tienda/comprar/cava-conde-de-haro-rose/", "Cava Conde de Haro Rosé 2023")).toMatchObject({ tipo: "espumoso", denominacion: "D.O. Cava" });
    expect(vinoMicrobio(`${P}evolucion/`, "EvoluciÓn")).toEqual({ nombre: "Evolución", tipo: "blanco", formato: "50 cl" });
    expect(vinoMicrobio(`${P}brutal/`, "Brutal Orange", ["Orange Microbio"]).tipo).toBe("blanco");
  });
  it("Ferret Guasch: solo el español", () => {
    expect(vinoFerretGuasch(`${P}x/`, "Gebre White Dry 2025", ["EN", "Wine"]).nombre).toBe("");
    expect(vinoFerretGuasch(`${P}x/`, "Nadia 100% Sauvignon Blanc ECO 2025", ["Blanco"])).toEqual({ nombre: "Nadia Sauvignon Blanc", tipo: "blanco" });
    expect(vinoFerretGuasch(`${P}x/`, "Reserva Brut Nature Rosado ECO 2022", ["Cava"])).toMatchObject({ nombre: "Ferret Guasch Reserva Brut Nature Rosado", tipo: "espumoso" });
  });
  it("Torremilanos y Menade: Castilla y León donde toca", () => {
    const t = "https://x/tienda/vinos-torremilanos/";
    expect(vinoTorremilanos(`${t}el-porron-de-lara-blanco/`, "Porrón de Lara Blanco")).toMatchObject({ tipo: "blanco", denominacion: "Vino de la Tierra de Castilla y León" });
    expect(vinoTorremilanos(`${t}torremilanos-crianza/`, "Torremilanos")).toMatchObject({ nombre: "Torremilanos Crianza", denominacion: "D.O. Ribera del Duero" });
    expect(vinoMenade(`${P}la-mision-150-cl/`, "La Misión 1,50 L. 2024 Secala – Menade 1820")).toEqual({ nombre: "Menade La Misión", tipo: "blanco" });
    expect(vinoMenade(`${P}sobrenatural/`, "Sobrenatural . Secala").nombre).toBe("Menade Sobrenatural");
    expect(menade.formatoDeUrl!(`${P}la-mision-150-cl/`)).toBe("Magnum");
    expect(vinoMenade(`${P}adorado-1967/`, "Adorado  (solera de 1900) Secala – Menade 1820").nombre).toBe("Menade Adorado");
    expect(vinoMenade(`${P}zorro-de-menade/`, "Zorro de Menade 2026").nombre).toBe("Zorro de Menade");
  });
  it("Reina de Castilla, Ramon Canals y Bertha", () => {
    expect(vinoReinaCastilla(`${P}bufon-verdejo-magnum/`, "Bufon Verdejo Magnum")).toEqual({ nombre: "Bufón Verdejo", tipo: "blanco", denominacion: "D.O. Rueda", formato: "Magnum" });
    expect(vinoRamonCanals(`${T}onna-malva-ecologic/`, "Onna Malva 2026 Ecòlogic i vegà", ["Onna", "Vi Blancs"]).nombre).toBe("Onna Malva");
    expect(vinoRamonCanals(`${T}onna-negre/`, "ONNA NEGRE 2023 ECOLO\u0300GIC i veg\u00e0", ["Vi Negre"]).nombre).toBe("Onna Negre");
    expect(vinoRamonCanals(`${T}vi-sentiments-2011/`, "Vi Sentiments DOQ Priorat 2022", ["DO Montsant", "Vi Negre"])).toMatchObject({ nombre: "Vi Sentiments", tipo: "tinto", denominacion: "D.O.Ca. Priorat", sinOferta: true });
    expect(vinoBertha(`${T}umami/`, "Umami", ["Vi"])).toEqual({ nombre: "Bertha Umami", tipo: "blanco", denominacion: "D.O. Penedès", formato: "Caja de 6 botellas" });
    expect(vinoBertha(`${T}visita/`, "Visita", ["Enoturisme"]).nombre).toBe("");
  });
});
