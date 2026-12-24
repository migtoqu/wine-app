import { describe, expect, it } from "vitest";
import { vinoAvgvstvs } from "./avgvstvsforvm.com.ts";
import barbadillo, { formatoBarbadillo, vinoBarbadillo } from "./barbadillo.com.ts";
import { vinoLaus } from "./bodegalaus.es.ts";
import { vinoBaigorri } from "./bodegasbaigorri.com.ts";
import { vinoFrontonio } from "./bodegasfrontonio.com.ts";
import valdelana, { vinoValdelana } from "./bodegasvaldelana.com.ts";
import bujanda, { vinoBujanda } from "./familiamartinezbujanda.com.ts";
import { adaptadorPara } from "./index.ts";
import { vinoPerezBarquero } from "./perezbarquero.com.ts";
import { vinoIberian } from "./vinosiberian.com.ts";

const P = "https://x.es/producto/";
const T = "https://x.es/tienda/";

describe("lote 13", () => {
  it("Barbadillo: cada vino a su bodega del grupo, con la D.O. de su ficha", () => {
    expect(vinoBarbadillo(`${P}solear/`, "Solear", ["Manzanillas"])).toMatchObject({ nombre: "Barbadillo Manzanilla Solear", tipo: "generoso", bodega: "Bodegas Barbadillo", denominacion: "D.O. Manzanilla-Sanlúcar de Barrameda" });
    expect(vinoBarbadillo(`${P}la-cilla/`, "La Cilla", ["Jereces"])).toMatchObject({ tipo: "dulce", denominacion: "D.O. Jerez-Xérès-Sherry" });
    expect(vinoBarbadillo(`${P}3404-rosado/`, "3404 Rosado", ["Rosados"])).toMatchObject({ tipo: "rosado", bodega: "Pirineos", denominacion: "D.O. Somontano" });
    expect(vinoBarbadillo(`${P}finca-el-empecinado-crianza-magnum/`, "Finca El Empecinado Crianza Magnum", ["Tintos"])).toMatchObject({ nombre: "Finca El Empecinado Crianza", formato: "Magnum", denominacion: "D.O. Ribera del Duero" });
    expect(vinoBarbadillo(`${P}vega-real-rueda/`, "Finca El Empecinado Rueda", ["Blancos"])).toMatchObject({ tipo: "blanco", denominacion: "D.O. Rueda" });
    expect(vinoBarbadillo(`${P}sabalo/`, "Sábalo", ["Blancos"])).toMatchObject({ tipo: "blanco", denominacion: "Vino de la Tierra de Cádiz" });
    expect(vinoBarbadillo(`${P}barbadillo-blanco/`, "x", ["Blancos"])).toMatchObject({ nombre: "Castillo de San Diego", denominacion: "Vino de España" });
    for (const r of ["brandy-solera-bb", "estuche-v-o-r-s", "barbadillo-vi-zero-2", "alquezar-frizzante-ice-zero", "v-ataman"]) expect(barbadillo.rutas!.excluir!.test(`${P}${r}/`)).toBe(true);
    expect(barbadillo.rutas!.excluir!.test(`${P}barbadillo-vi-cool/`)).toBe(false);
  });
  it("Barbadillo: el precio de la ficha es el de la botella más barata", () => {
    expect(formatoBarbadillo(`${P}solear/`)).toBe("37,5 cl");
    expect(formatoBarbadillo(`${P}manzanillamuyfina/`)).toBeNull();
    expect(formatoBarbadillo(`${P}magnumchardonnay/`)).toBe("Magnum");
  });
  it("Martínez Bujanda: finca y D.O. por vino", () => {
    expect(adaptadorPara("fincaantigua.com")).toBe(bujanda);
    expect(vinoBujanda(`${T}vinos/magnum/clavis-magnum-vino-de-autor/`, "Clavis Magnum – Vino de Autor")).toEqual({ nombre: "Clavis", bodega: "Finca Antigua", tipo: "tinto", denominacion: "D.O. La Mancha", formato: "Magnum" });
    expect(vinoBujanda(`${T}05cl/05-fa/finca-antigua-crianza-unico-0-50cl/`, "Finca Antigua Crianza Único 0.50cl")).toMatchObject({ nombre: "Finca Antigua Crianza Único", formato: "50 cl" });
    expect(vinoBujanda(`${T}cosecheros-y-criadores/casa-solar/casa-solar-3-meses-en-barrica/`, "CASA SOLAR 3 MESES EN BARRICA")).toMatchObject({ nombre: "Casa Solar 3 Meses en Barrica", bodega: "Finca Valpiedra", denominacion: "Vino de la Tierra de Castilla" });
    expect(vinoBujanda(`${T}vinos/reservas/vina-bujanda-reserva/`, "Viña Bujanda Reserva")).toMatchObject({ bodega: "Finca Valpiedra", denominacion: "D.O.Ca. Rioja" });
    expect(vinoBujanda(`${T}vinos/blancos-y-dulces/finca-montepedroso-verdejo-2/`, "Finca Montepedroso Verdejo")).toMatchObject({ bodega: "Finca Montepedroso", tipo: "blanco", denominacion: "D.O. Rueda" });
  });
  it("Vinos Iberian: Ribera, Priorat, Toro y Rueda", () => {
    expect(vinoIberian(`${P}magnum-vino-la-petit-agnes-2022/`, "Todo un priorato")).toEqual({ nombre: "La Petite Agnès", bodega: "Bodegas y Viñedos de Cal Grau", tipo: "tinto", denominacion: "D.O.Ca. Priorat", formato: "Magnum" });
    expect(vinoIberian(`${P}yaso-2022/`, "Yaso 2022")).toMatchObject({ nombre: "Yaso", denominacion: "D.O. Toro" });
    expect(vinoIberian(`${P}valdejaros-2025/`, "Valdejaros 2025")).toMatchObject({ tipo: "blanco", denominacion: "D.O. Rueda" });
  });
  it("Laus y Valdelana: cajas de 6", () => {
    expect(vinoLaus(`${P}laus-tinto-crianza/`, "LAUS Crianza").formato).toBe("Caja de 6 botellas");
    expect(vinoLaus(`${P}laus-tinto-crianza-bot/`, "LAUS Crianza").formato).toBeUndefined();
    expect(vinoValdelana(`${T}eder-crianza/`, "EDER Crianza")).toMatchObject({ tipo: "tinto", formato: "Caja de 6 botellas" });
    expect(vinoValdelana(`${T}finca-santa-crvz/`, "Finca Santa Crvz").formato).toBe("Botella de 75 cl");
    expect(vinoValdelana(`${T}botellon-3-litros-valdelana-crianza/`, "x")).toMatchObject({ nombre: "Familia Valdelana Crianza", formato: "3 litros" });
    expect(vinoValdelana(`${T}estuches-jvv/`, "Viñedos Singulares Juan Valdelana Blanco").tipo).toBe("blanco");
    expect(valdelana.rutas!.excluir!.test(`${T}estuches-jvv/`)).toBe(false);
    expect(valdelana.rutas!.excluir!.test(`${T}estuche-madera-agnvs-crianza/`)).toBe(true);
  });
  it("Pérez Barquero: nombre, tipo y capacidad", () => {
    expect(vinoPerezBarquero(`${T}1955-palo-cortado/`, "1955 Palo Cortado Solera Cincuentenario con Estuche de Madera", ["Palo Cortado", "Vinos"])).toMatchObject({ nombre: "1955 Palo Cortado Solera Cincuentenario", tipo: "generoso", anio: null });
    expect(vinoPerezBarquero(`${T}1955-oloroso/`, "Oloroso Solera Cincuentenario").nombre).toBe("1955 Oloroso Solera Cincuentenario");
    expect(vinoPerezBarquero(`${T}g1-brut-nature/`, "G1 Brut Nature", ["Espumosos"])).toMatchObject({ tipo: "espumoso", denominacion: "Vino de España" });
  });
  it("Frontonio, Avgvstvs y Baigorri", () => {
    expect(vinoFrontonio(`${P}supersonico-2019-15l/`, "Supersónico 2019 1,5L")).toEqual({ nombre: "Frontonio Supersónico", tipo: "tinto", denominacion: "Vino de la Tierra de Valdejalón", formato: "Magnum" });
    expect(vinoFrontonio(`${P}la-tejera-2020-3l/`, "La Tejera 2020 3L")).toMatchObject({ nombre: "La Tejera", formato: "3 L" });
    expect(vinoFrontonio(`${P}el-jardin-de-las-iguales-garnacha-2023-075l/`, "El Jardín de las Iguales Garnacha 2023 0,75L").nombre).toBe("El Jardín de las Iguales Garnacha");
    expect(vinoAvgvstvs("https://x.com/es/producto/avgvstvs-v-2/", "Avgvstvs V (Magnum)")).toEqual({ nombre: "Avgvstvs V", tipo: "tinto", denominacion: "D.O. Penedès", formato: "Magnum" });
    expect(vinoAvgvstvs("https://x.com/es/producto/avgvstvs-primer-rosat-2/", "Avgvstvs Primer Rosat").tipo).toBe("rosado");
    expect(vinoBaigorri(`${P}finca-la-quintanilla/`, "Baigorri Finca la quintanilla", ["Baigorri"])).toMatchObject({ nombre: "Baigorri Finca La Quintanilla", bodega: "Bodegas Baigorri" });
    expect(vinoBaigorri(`${P}veigalobos/`, "Veigalobos", ["Granbazan"])).toMatchObject({ nombre: "Granbazán Veigalobos Albariño", bodega: "Bodegas Granbazan", denominacion: "D.O. Rías Baixas" });
  });
});
