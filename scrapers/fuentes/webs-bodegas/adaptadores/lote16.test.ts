import { describe, expect, it } from "vitest";
import { vinoBagordi } from "./bagordi.com.ts";
import { vinoBalbas } from "./balbas.es.ts";
import { vinoSanGregorio } from "./bodegasangregorio.com.ts";
import { vinoSanMartin } from "./bodegasanmartin.com.ts";
import lan, { vinoLan } from "./bodegaslan.com.ts";
import { vinoLoliCasado } from "./bodegaslolicasado.com.ts";
import { vinoTaron } from "./bodegastaron.com.ts";
import serres, { vinoSerres } from "./carlosserres.com.ts";
import masCandi, { vinoMasCandi } from "./cellermascandi.com.ts";
import chozas, { vinoChozas } from "./chozascarrascal.com.ts";
import { vinoEncima } from "./encimawines.com.ts";
import { vinoPiedemonte } from "./piedemonte.com.ts";
import { vinoRealRubio } from "./realrubio.es.ts";
import { vinoResalte } from "./resalte.com.ts";
import { vinoVallobera } from "./vallobera.com.ts";
import { vinoCarmen } from "./vinicoladelcarmen.com.ts";

const P = "https://x.es/producto/";

describe("lote 16", () => {
  it("LAN: 50 cl en Crianza y Reserva; sin la tienda inglesa", () => {
    const t = "https://bodegaslan.com/tienda/";
    expect(vinoLan(`${t}lan-crianza/`, "LAN Crianza")).toEqual({ nombre: "LAN Crianza", tipo: "tinto", denominacion: "D.O.Ca. Rioja", formato: "50 cl" });
    expect(vinoLan(`${t}lan-gran-reserva/`, "LAN Gran Reserva").formato).toBe("75 cl");
    expect(vinoLan(`${t}lan-verdejo/`, "LAN Verdejo")).toMatchObject({ tipo: "blanco", denominacion: "D.O. Rueda" });
    expect(lan.rutas!.patronFicha!.test("https://bodegaslan.com/en/tienda/lan-crianza-en/")).toBe(false);
  });
  it("Rioja: tipo por ficha", () => {
    expect(vinoLoliCasado(`${P}polus-vendimia-tardia/`, "POLUS VENDIMIA TARDÍA 2016 – Vino blanco dulce")).toMatchObject({ nombre: "POLUS VENDIMIA TARDÍA 2016", tipo: "dulce" });
    expect(vinoLoliCasado(`${P}loli-casado-la-cancilla/`, "LOLI CASADO LA CANCILLA").tipo).toBe("blanco");
    expect(vinoSerres(`${P}viura-tempranillo-garnacha/`, "Carlos Serres Tempranillo Viura Garnacha").tipo).toBe("rosado");
    expect(vinoSerres(`${P}blanco-reserva/`, "1896 Finca el Estanque Blanco Reserva")).toMatchObject({ nombre: "Carlos Serres 1896 Finca el Estanque Blanco Reserva", tipo: "blanco" });
    expect(serres.rutas!.excluir!.test("https://carlosserres.com/producto/carlos-serres-crianza-caja-6-botellas/")).toBe(true);
    expect(vinoTaron(`${P}patiens/`, "Patiens 2017").tipo).toBe("blanco");
    expect(vinoVallobera(`${P}yoana-de-vallobera/`, "Yoana de Vallobera").tipo).toBe("rosado");
    expect(vinoBagordi(`${P}blanco-garnacha/`, "Blanco Garnacha")).toMatchObject({ nombre: "Bagordi Blanco Garnacha", tipo: "blanco" });
    expect(vinoRealRubio(`${P}real-rubio-crianza/`, "Real Rubio Crianza2021")).toEqual({ nombre: "Real Rubio Crianza", tipo: "tinto", denominacion: "D.O.Ca. Rioja", anio: 2021 });
    expect(vinoRealRubio(`${P}real-rubio-dulce-moscatel/`, "x")).toEqual({ nombre: "Real Rubio Vino Dulce Mar y Luz", tipo: "dulce", formato: "50 cl" });
  });
  it("Cada vino a su D.O.", () => {
    expect(vinoChozas(`${P}las-dosces-blanco/`, "Las Dosces Blanco")).toEqual({ nombre: "Las Dosces Blanco", tipo: "blanco", denominacion: "D.O. Utiel-Requena" });
    expect(vinoChozas(`${P}las-ocho/`, "Las Ocho")).toEqual({ nombre: "Las Ocho", tipo: "tinto" });
    expect(chozas.rutas!.excluir!.test(`${P}domaine-perna-batut/`)).toBe(true);
    expect(vinoBalbas("https://balbas.es/e-shop-balbas/balbas-verdejo/", "Balbás Verdejo").denominacion).toBe("D.O. Rueda");
    expect(vinoCarmen(`${P}airen-dgigantes/`, "Airén D’Gigantes")).toEqual({ nombre: "D'Gigantes Airén", tipo: "blanco", denominacion: "Vino de la Tierra de Castilla" });
    expect(vinoCarmen(`${P}cardenio-airen/`, "Cardenio Airén").denominacion).toBe("Vino de España");
    expect(vinoMasCandi("https://cellermascandi.com/producte/tort-xarel%c2%b7lo/", "Tort – Xarel·lo")).toEqual({ nombre: "Tort Xarel·lo", tipo: "espumoso", denominacion: "Vino de España" });
    expect(masCandi.rutas!.excluir!.test("https://cellermascandi.com/producte/mas-candi-brut-nature/")).toBe(false);
    expect(vinoEncima(`${P}ciguena-albarin/`, "Cigüeña Albarín")).toMatchObject({ tipo: "blanco", denominacion: "Vino de España" });
    expect(vinoSanGregorio(`${P}la-muela-2022`, "La Muela 2022").tipo).toBe("blanco");
    expect(vinoSanMartin(`${P}ilagares-rosado/`, "Ilagares Rosado").tipo).toBe("rosado");
    expect(vinoResalte(`${P}albor-de-resalte/`, "Albor de Resalte").tipo).toBe("blanco");
  });
  it("Piedemonte: el precio es de la caja", () => {
    expect(vinoPiedemonte(`${P}merlot/`, "Merlot")).toEqual({ nombre: "Piedemonte Merlot", tipo: "tinto", denominacion: "D.O. Navarra", formato: "Caja de 3 botellas" });
    expect(vinoPiedemonte(`${P}blanc-de-noir-garnacha/`, "Blanc de Noir Garnacha")).toMatchObject({ tipo: "blanco", formato: "Caja de 6 botellas" });
    expect(vinoPiedemonte(`${P}dquince/`, "+dQUINCE").formato).toBe("1 botella");
  });
});
