import { describe, expect, it } from "vitest";
import { decidirDenominacion, denominacionesDeSemillas, detectarDenominacion, ResolutorDenominaciones } from "./denominacion.ts";
import { esNombreDeVino } from "./extraer.ts";
import { IndiceMarcas } from "./marcas-ajenas.ts";

const bodegas = [
  { id: "reina", nombre: "Bodega Reina de Castilla" },
  { id: "pariente", nombre: "Bodegas José Pariente" },
  { id: "protos", nombre: "Protos B. Ribera Duero de Peñafiel" },
  { id: "valdubon", nombre: "Bodegas Valdubón" },
  { id: "solarviejo", nombre: "Bodegas Solar Viejo" },
  { id: "samaniego", nombre: "Bodegas Solar de Samaniego" },
  { id: "granbazan", nombre: "Bodegas Granbazan" },
  { id: "beronia", nombre: "Beronia" },
  { id: "vilacorona", nombre: "Vila Corona" },
  { id: "baigorri", nombre: "Bodegas Baigorri" },
  { id: "quintavendimia", nombre: "La Quinta Vendimia" },
  { id: "esencia", nombre: "Esencia Wines Cellars" },
];
const vinos = [
  { nombre: "Protos Verdejo", bodegaId: "protos" },
  { nombre: "Esencia de Paniza", bodegaId: "a" },
  { nombre: "La Esencia de Rioja", bodegaId: "b" },
  { nombre: "Nº4 Esencia", bodegaId: "c" },
  { nombre: "Esencia Tinta", bodegaId: "d" },
];
const indice = new IndiceMarcas(bodegas, ["Peñafiel", "Rueda", "Ribera del Duero", "Verdejo", "Albariño"], vinos);
const reina = bodegas[0]!;

describe("marca de otra bodega", () => {
  it.each([
    ["Blanco José Pariente", "pariente"],
    ["Protos blanco verdejo", "protos"],
    ["Valdubón Crianza", "valdubon"],
    ["Solar Viejo Crianza", "solarviejo"],
    ["Beronia vino blanco", "beronia"],
  ])("«%s» en la tienda de Reina de Castilla es de %s", (vino, id) => {
    expect(indice.ajena(vino, reina)?.id).toBe(id);
  });

  it.each([
    "El Primero De La Reina Verdejo", // su propia marca
    "Origen de Prieto Pariente", // solo una palabra de «José Pariente»
    "Gran Vino de Protos", // marca de una palabra que no va delante
    "Tinto Vendimia Seleccionada", // «La Quinta Vendimia» necesita las dos palabras
    "Esencia Reina", // «Esencia» sale en vinos de muchas bodegas: no es una marca
    "Blanco Rioja Solar de Estraunza", // «Solar» suelto no es «Solar Viejo» ni «Solar de Samaniego»
    "Corona de Aragón Crianza", // «Corona» va seguida de más marca: es otro vino, no de Vila Corona
    "Granbazán Etiqueta Verde", // «Etiqueta Verde» no es descriptivo: lo resuelve la regla de tienda multimarca
  ])("«%s» no lleva marca ajena", (vino) => {
    expect(indice.ajena(vino, reina)).toBeNull();
  });

  it("la propia marca nunca es ajena", () => {
    expect(indice.ajena("Baigorri Crianza", bodegas.find((b) => b.id === "baigorri")!)).toBeNull();
    expect(indice.ajena("Valdubón Crianza", bodegas.find((b) => b.id === "valdubon")!)).toBeNull();
  });
});

describe("tienda multimarca: la D.O. es del vino, no de la bodega", () => {
  const resolutor = new ResolutorDenominaciones(denominacionesDeSemillas());
  const rioja = resolutor.porSlugDe("rioja")!;
  it("sin pista ni marca, un vino de una tienda multimarca no hereda la D.O. de la bodega (Granbazán en Baigorri)", () => {
    const marca = { vino: "Granbazán Etiqueta Verde", bodega: "Bodegas Baigorri" };
    expect(decidirDenominacion(null, [rioja], marca)).toMatchObject({ estado: "asignada", denominacion: { slug: "rioja" } });
    expect(decidirDenominacion(null, [rioja], marca, { multimarca: true })).toMatchObject({ estado: "revision", motivo: "reventa_sin_pista" });
  });
  it("con la marca de la bodega sí la hereda; con la D.O. en la ficha manda la ficha", () => {
    expect(decidirDenominacion(null, [rioja], { vino: "Baigorri B70", bodega: "Bodegas Baigorri" }, { multimarca: true })).toMatchObject({ estado: "asignada", denominacion: { slug: "rioja" } });
    const ficha = detectarDenominacion({ titulo: "Baigorri Crianza", texto: "D.O.Ca. Rioja", url: "https://x.es/x" }, resolutor);
    expect(decidirDenominacion(ficha, [rioja], { vino: "Baigorri Crianza", bodega: "Bodegas Baigorri" }, { multimarca: true })).toMatchObject({ estado: "asignada" });
  });
});

describe("páginas y productos que no son vinos", () => {
  it.each([
    "La elaboración del vino", "Origen del Vino", "Ruta del Vino de Rueda", "Coupages", "Tintos Españoles", "Marcas de vinos dulces españoles",
    "16.40€", "18 Meses de Barrica", "B O D E G A P U E N T E D E R U S", "Gafas de sol Taró", "Cerveza Artesana Cuatro Rayas Grape Lager",
    "Tapón para vino espumoso", "Spa Vinothérapie® Caudalie", "Carolina Sangría Premium", "Expresión Mojito Spritz", "Proveedor de vinos sin alcohol para empresas",
    "Productos presentados", "Proyectos destacados", "El Vermú Blanco", "Glühwein",
    "La garnacha, la uva autóctona española", "Nuestros blancos", "Nuestros rosados", "Viticultura ecológica",
  ])("«%s» no es un vino", (n) => {
    expect(esNombreDeVino(n)).toBe(false);
  });
  it.each(["Coupage Tinto Roble Perdiz", "Baigorri B70", "Granbazán Etiqueta Verde", "Brut Nature (+36m) – Etiqueta Negra", "Valdubón 9 Meses", "9 Meses", "14 Meses", "La Causa, Cinsault-País-Carignan"])("«%s» sí", (n) => {
    expect(esNombreDeVino(n)).toBe(true);
  });
});
