import { describe, expect, it } from "vitest";
import { vinoScalaDei } from "./cellersdescaladei.com.ts";
import closPons, { vinoClosPons } from "./clospons.com.ts";
import { vinoEspelt } from "./espeltviticultors.com.ts";
import gomezCruzado, { vinoGomezCruzado } from "./gomezcruzado.com.ts";
import { adaptadorPara } from "./index.ts";
import monteabellon, { vinoMonteabellon } from "./monteabellon.com.ts";
import { vinoOrto } from "./ortovins.com.ts";
import otto, { vinoBestue } from "./ottobestue.com.ts";
import { vinoParesBalta } from "./paresbalta.com.ts";
import { vinoTorello } from "./torello.com.ts";
import { vinoZorzal } from "./vinazorzalwines.com.ts";

describe("lote 9", () => {
  it("dominios que redirigen", () => {
    expect(adaptadorPara("pons1945.com")).toBe(closPons);
    expect(adaptadorPara("bodega-ottobestue.com")).toBe(otto);
  });
  it("Parés Baltà: cada casa con su D.O.", () => {
    const t = "https://paresbalta.com/tienda/";
    expect(vinoParesBalta(`${t}x/rocaforts/`, "Rocaforts, Vi de Paratge", ["Gratavinum", "Botellas"])).toMatchObject({ nombre: "Rocaforts", bodega: "Gratavinum", denominacion: "D.O.Ca. Priorat" });
    expect(vinoParesBalta(`${t}x/cava-pink/`, "Parés Baltà Pink", ["Cavas", "Botellas"])).toMatchObject({ tipo: "espumoso", denominacion: "D.O. Cava" });
    expect(vinoParesBalta(`${t}x/honeymoon-afrutado/`, "Honeymoon", ["Origen", "Botellas"]).denominacion).toBeUndefined();
    expect(vinoParesBalta(`${t}x/vino-dos-pi-erre/`, "2&pi;r", ["Gratavinum", "Botellas"]).nombre).toBe("2πr");
    expect(vinoParesBalta(`${t}x/vino-rdr-tinto-fino/`, "Rdr", ["Dominio Romano", "Botellas"])).toMatchObject({ nombre: "RDR", bodega: "Dominio Romano" });
    expect(vinoParesBalta(`${t}x/miel/miel-de-romero-ecologica/`, "Miel", ["Miel", "Botellas"]).nombre).toBe("");
  });
  it("Monteabellón: D.O. de la categoría y fuera lotes", () => {
    const t = "https://www.monteabellon.com/nuestros-vinos/";
    expect(vinoMonteabellon(`${t}finca-athus/`, "Athus Crianza", ["D.O.Ca RIOJA"])).toEqual({ nombre: "Athus Crianza", tipo: "tinto", denominacion: "D.O.Ca. Rioja" });
    expect(vinoMonteabellon(`${t}monteabellon-14-meses/`, "14 meses", ["D.O. RIBERA DEL DUERO"]).nombre).toBe("Monteabellón 14 Meses");
    expect(vinoMonteabellon(`${t}al-oeste-do-monte-albarino/`, "Al oeste do Monte Albariño", ["DO RÍAS BAÍXAS"])).toMatchObject({ tipo: "blanco", denominacion: "D.O. Rías Baixas" });
    expect(monteabellon.rutas!.patronFicha!.test(`${t}la-blanquera-2/`)).toBe(false);
    expect(monteabellon.rutas!.patronFicha!.test(`${t}monteabellon-finca-la-blanquera/`)).toBe(true);
  });
  it("Espelt, Orto Vins y Torelló: el mágnum es el mismo vino", () => {
    expect(vinoEspelt("https://x/producte/lledoner-roig-magnum-2023/", "Lledoner Roig Magnum 2023 – 1,5 L")).toEqual({ nombre: "Espelt Lledoner Roig", tipo: "blanco", denominacion: "D.O. Empordà", formato: "Magnum" });
    expect(vinoOrto("https://x/producte/blanc-dorto-gran-format/", "Blanc d’Orto Gran Format 1,5L")).toMatchObject({ nombre: "Blanc d'Orto", tipo: "blanco", formato: "Magnum" });
    expect(vinoTorello("https://x/producto/torello-3-anyades-19-20-21-magnum/", "Torelló 3 anyades 19/20/21 MAGNUM", ["PRESENTACIONS ESPECIALS"])).toMatchObject({ nombre: "Torelló 3 Anyades Brut Nature", tipo: "espumoso", denominacion: "Vino de España", formato: "Magnum" });
    expect(vinoTorello("https://x/producto/petjades/", "Petjades 2025", ["Vins DO Penedès"])).toMatchObject({ nombre: "Torelló Petjades", tipo: "rosado", denominacion: "D.O. Penedès" });
  });
  it("Gómez Cruzado: el mismo nombre en web y tienda", () => {
    const w = "https://www.gomezcruzado.com/";
    expect(vinoGomezCruzado(`${w}tienda-de-vinos-finos/cajas-de-vino/gomez-cruzado-crianza/`)).toEqual(vinoGomezCruzado(`${w}vinos-de-rioja/familia-gomez-cruzado-rioja/crianza-gomez-cruzado-rioja/`));
    expect(vinoGomezCruzado(`${w}tienda-de-vinos-finos/magnums/vina-motulleri-gran-reserva-2011-magnum/`).nombre).toBe("Gómez Cruzado Viña Motúlleri Gran Reserva");
    expect(gomezCruzado.rutas!.patronFicha!.test(`${w}vinos-de-rioja/seleccion-terroir-rioja/`)).toBe(false);
  });
  it("Scala Dei, Clos Pons, Bestué y Zorzal: nombres limpios", () => {
    expect(vinoScalaDei("https://x/products/scala-dei-massipa-2016-reserva-del-celler", "Scala Dei Massipa 2016 Reserva del Celler")).toMatchObject({ nombre: "Scala Dei Massipa Reserva del Celler", tipo: "blanco" });
    expect(vinoClosPons("https://x/products/clos-pons-cingles-20", "Cingles de Clos Pons  750 Ml -Colección- 2018").nombre).toMatch(/^Clos Pons Cingles/);
    expect(vinoClosPons("https://x/products/clos-pons-alges-2012", "Alges 3L Doble Magnum Caja Madera 2012")).toMatchObject({ nombre: "Clos Pons Alges", formato: "3 litros" });
    expect(vinoClosPons("https://x/products/clos-pons-813-750ml", "813 750 ml 2013").nombre).toBe("Clos Pons 813");
    expect(vinoClosPons("https://x/products/flocs-cava-brut-rose-15-ml", "FLOCS Cava Rosé Reserva Magnum 1,5 L")).toMatchObject({ nombre: "Flocs Brut Rosé", formato: "Magnum", denominacion: "D.O. Cava" });
    expect(closPons.rutas!.excluir!.test("https://pons1945.com/products/pons-vinagre-balsami")).toBe(true);
    expect(vinoBestue("https://ottobestue.com/vinos/rableros-magnum", "BESTUÉ Finca Rableros Mágnum").nombre).toBe("Bestué Finca Rableros");
    expect(vinoZorzal("https://x/products/zorxz", "Zorzal Crianza").nombre).toBe("Viña Zorzal Crianza");
    expect(vinoZorzal("https://x/products/el-inquilino-viura", "El Inquilino Viura")).toEqual({ nombre: "El Inquilino Viura", tipo: "blanco", denominacion: "D.O.Ca. Rioja" });
  });
});
