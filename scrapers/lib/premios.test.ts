import { describe, expect, it } from "vitest";
import { claveDenominacion, EmparejadorPremios, nombreBodegaNueva, separarAnada, tipoDeNombre, type PremioLeido, type VinoPremiable } from "./premios.ts";

const bodegas = [
  { id: "b-salvueros", nombre: "Bodegas Hijos de Marcos Gómez", municipio: "Cigales" },
  { id: "b-pinna", nombre: "Pinna Fidelis", municipio: "Roa" },
  { id: "b-murviedro", nombre: "Murviedro", municipio: "Requena" },
];
const vinos: VinoPremiable[] = [
  { id: "v-salvueros", bodegaId: "b-salvueros", nombre: "Salvueros Rosado", tipo: "rosado", crianza: null, denominacion: "Cigales" },
  { id: "v-pinna-rosado", bodegaId: "b-pinna", nombre: "Pinna Fidelis Rosado", tipo: "rosado", crianza: null, denominacion: "Ribera del Duero" },
  { id: "v-pinna-roble", bodegaId: "b-pinna", nombre: "Pinna Fidelis Roble", tipo: "tinto", crianza: "roble", denominacion: "Ribera del Duero" },
  { id: "v-serrano", bodegaId: "b-murviedro", nombre: "Finca El Serrano", tipo: "tinto", crianza: null, denominacion: "Alicante" },
];

const premio = (o: Partial<PremioLeido>): PremioLeido => ({
  idExterno: "x", url: null, nombre: "", anio: null, edicion: 2026, medalla: "oro", puntos: null, distincion: null,
  mencion: null, productor: null, denominacion: null, tipo: null, crudo: {}, ...o,
});

describe("premios: normalización", () => {
  it("separa la añada final", () => {
    expect(separarAnada("Marques de Reinosa Crianza 2023")).toEqual({ nombre: "Marques de Reinosa Crianza", anio: 2023 });
    expect(separarAnada("Barril Nº7 (18 meses) 2019")).toEqual({ nombre: "Barril Nº7 (18 meses)", anio: 2019 });
    expect(separarAnada("Bertola Cream 12 Años")).toEqual({ nombre: "Bertola Cream 12 Años", anio: null });
  });

  it("tipo por el nombre o la categoría", () => {
    expect(tipoDeNombre("Corcovo Rose")).toBe("rosado");
    expect(tipoDeNombre("Innocence 15 Meses Barrica Blanco")).toBe("blanco");
    expect(tipoDeNombre("Rovellats Gran Reserva", "Vino - Espumoso")).toBe("espumoso");
    expect(tipoDeNombre("Antima")).toBeNull();
  });

  it("claves de D.O. comparables", () => {
    expect(claveDenominacion("Rioja DOCa")).toBe("rioja");
    expect(claveDenominacion("Cava Gran Reserva")).toBe("cava");
    expect(claveDenominacion("Vino de la Tierra de Castilla")).toBe("castilla");
  });
});

describe("premios: nombre de la bodega nueva", () => {
  it("sin forma jurídica ni la razón social tras un guion", () => {
    expect(nombreBodegaNueva("SCEA La Renardière")).toBe("La Renardière");
    expect(nombreBodegaNueva("SCEA de Tholomies")).toBe("Tholomies");
    expect(nombreBodegaNueva("Sa Château Roquegrave")).toBe("Château Roquegrave");
    expect(nombreBodegaNueva("Champagne Yannick Prevoteau - EARL Prevoteau Père et Fils")).toBe("Champagne Yannick Prevoteau");
    expect(nombreBodegaNueva("CWL SARL Cattin Frères")).toBe("CWL Cattin Frères");
    expect(nombreBodegaNueva("Tenuta San Guido S.r.l.")).toBe("Tenuta San Guido");
    expect(nombreBodegaNueva("Weingut Dr. Loosen GmbH")).toBe("Weingut Dr. Loosen");
    expect(nombreBodegaNueva("Pago de Larrea, S.A.")).toBe("Pago de Larrea");
    expect(nombreBodegaNueva("BODEGAS SALVUEROS SL")).toBe("Bodegas Salvueros");
    // Sin forma jurídica, o si no quedaría nombre, se deja como está.
    expect(nombreBodegaNueva("Sacred Hill")).toBe("Sacred Hill");
    expect(nombreBodegaNueva("Castel Frères Blanquefort")).toBe("Castel Frères Blanquefort");
    expect(nombreBodegaNueva("SA")).toBe("Sa");
  });
});

describe("premios: emparejamiento", () => {
  const emp = new EmparejadorPremios(bodegas, vinos);

  it("bodega por razón social y vino por nombre canónico", () => {
    const r = emp.emparejar(premio({ nombre: "Pinna Fidelis Rosado", productor: "Bodegas Pinna Fidelis" }));
    expect(r).toMatchObject({ estado: "emparejado", vinoId: "v-pinna-rosado", bodegaId: "b-pinna" });
  });

  it("un nombre de vino único y de la misma D.O. basta aunque el productor no se reconozca", () => {
    const r = emp.emparejar(premio({ nombre: "Finca El Serrano", productor: "Bodegas Murviedro SA", denominacion: "Alicante" }));
    expect(r).toMatchObject({ estado: "emparejado", vinoId: "v-serrano" });
    const otra = emp.emparejar(premio({ nombre: "Finca El Serrano", productor: "Otra SL", denominacion: "Jumilla" }));
    expect(otra.estado).toBe("pendiente");
  });

  it("el atajo de nombre único no casa un vino sin tipo con otro que sí lo lleva", () => {
    const e = new EmparejadorPremios([], [
      { id: "v-t", bodegaId: "b", nombre: "Salvueros Tinto", tipo: "tinto", crianza: null, denominacion: "Cigales" },
    ]);
    expect(e.emparejar(premio({ nombre: "Salvueros", denominacion: "Cigales" })).estado).toBe("pendiente");
    expect(e.emparejar(premio({ nombre: "Salvueros Tinto", denominacion: "Cigales", tipo: "tinto" })).estado).toBe("emparejado");
  });

  it("vino fuera del catálogo de una bodega conocida y sin tipo: pendiente, no revisión", () => {
    const r = emp.emparejar(premio({ nombre: "Pinna Fidelis Vendimia Seleccionada", productor: "Bodegas Pinna Fidelis" }));
    expect(r.estado).toBe("pendiente");
    expect(r.motivo).toMatch(/sin tipo/);
  });

  it("bodega inequívoca, tipo conocido y ningún vino parecido: se crea el vino", () => {
    const r = emp.emparejar(premio({ nombre: "PINNA FIDELIS VENDIMIA SELECCIONADA RESERVA", productor: "Bodegas Pinna Fidelis", tipo: "tinto" }));
    expect(r).toMatchObject({
      estado: "crear", bodegaId: "b-pinna", motivo: "vino_creado",
      nuevo: { nombre: "Pinna Fidelis Vendimia Seleccionada Reserva", tipo: "tinto", crianza: "reserva" },
    });
  });

  it("no se crea con una bodega solo candidata ni si hay un vino parecido", () => {
    // «Pinna Fidelis Roble» frente a «Pinna Fidelis Roble Tinto»: mismo canónico → se empareja, no se crea.
    expect(emp.emparejar(premio({ nombre: "Pinna Fidelis Roble", productor: "Bodegas Pinna Fidelis", tipo: "tinto" })).estado).toBe("emparejado");
    const dudosa = emp.emparejar(premio({ nombre: "Vino Nuevo", productor: "Pinna", tipo: "tinto" }));
    expect(dudosa.estado).not.toBe("crear");
    const sinAlcohol = emp.emparejar(premio({ nombre: "Pinna Fidelis 0,0% Sparkling", productor: "Bodegas Pinna Fidelis", tipo: "espumoso" }));
    expect(sinAlcohol.estado).toBe("pendiente");
  });

  it("un vino creado se recuerda para los premios siguientes", () => {
    const e = new EmparejadorPremios(bodegas, vinos);
    const p = premio({ nombre: "Pinna Fidelis Garnacha", productor: "Bodegas Pinna Fidelis", tipo: "tinto" });
    expect(e.emparejar(p).estado).toBe("crear");
    e.anadirVino({ id: "v-nuevo", bodegaId: "b-pinna", nombre: "Pinna Fidelis Garnacha", tipo: "tinto", crianza: null, denominacion: null });
    expect(e.emparejar({ ...p, anio: 2020, edicion: 2024 })).toMatchObject({ estado: "emparejado", vinoId: "v-nuevo" });
  });

  it("productor desconocido y vino desconocido: pendiente", () => {
    expect(emp.emparejar(premio({ nombre: "Antima", productor: "Empordàlia SCCL", denominacion: "Empordà" })).estado).toBe("pendiente");
  });
});

describe("premios: bodegas nuevas y vinos de fuera", () => {
  const catalogo = [
    ...bodegas,
    { id: "b-bichot", nombre: "Albert Bichot", pais: "FR" },
  ];
  const nuevo = () => new EmparejadorPremios(catalogo, vinos, {}, { crearBodegas: true });

  it("un premio destacado de un productor desconocido crea la bodega (con país y región) y el vino", () => {
    const r = nuevo().emparejar(premio({
      nombre: "Maelma", productor: "CHÂTEAU CAPITOUL", tipo: "tinto", medalla: "gran_oro", pais: "FR", region: "Languedoc-Roussillon",
    }));
    expect(r).toMatchObject({
      estado: "crear", bodegaId: null, motivo: "bodega_creada",
      nuevaBodega: { nombre: "Château Capitoul", pais: "FR", region: "Languedoc-Roussillon" },
      nuevo: { nombre: "Maelma", tipo: "tinto" },
    });
  });

  it("sin distinción destacada, o con el certamen sin permiso, no crea bodegas", () => {
    expect(nuevo().emparejar(premio({ nombre: "Maelma", productor: "Château Capitoul", tipo: "tinto", medalla: "oro", pais: "FR" })).estado)
      .toBe("pendiente");
    expect(new EmparejadorPremios(catalogo, vinos).emparejar(
      premio({ nombre: "Maelma", productor: "Château Capitoul", tipo: "tinto", medalla: "gran_oro", pais: "FR" })).estado).toBe("pendiente");
  });

  it("tampoco si hay una bodega parecida o falta el tipo", () => {
    const conocida = nuevo().emparejar(premio({ nombre: "Otro", productor: "Pinna Fidelis Bodegas", tipo: "tinto", medalla: "gran_oro" }));
    expect(conocida).toMatchObject({ estado: "crear", bodegaId: "b-pinna" });
    expect(conocida.nuevaBodega).toBeUndefined();
    expect(nuevo().emparejar(premio({ nombre: "Maelma", productor: "Château Capitoul", medalla: "gran_oro", pais: "FR" })).estado)
      .toBe("pendiente");
  });

  it("una bodega española sin D.O. de un premio destacado también se crea", () => {
    const r = nuevo().emparejar(premio({ nombre: "La Bruja Avería", productor: "Comando G", tipo: "tinto", medalla: "gran_oro", region: "Madrid" }));
    expect(r).toMatchObject({ estado: "crear", nuevaBodega: { nombre: "Comando G", pais: "ES", region: "Madrid" } });
  });

  it("un productor de otro país nunca empareja con una bodega española del mismo nombre", () => {
    const r = nuevo().emparejar(premio({ nombre: "Pinna Fidelis Rosado", productor: "Pinna Fidelis", tipo: "rosado", medalla: "oro", pais: "IT" }));
    expect(r.estado).toBe("pendiente");
    expect(r.candidatos).toEqual([]);
  });

  it("fuera de España, una bodega conocida solo suma vinos con premio destacado", () => {
    const e = nuevo();
    const oro = e.emparejar(premio({ nombre: "Clos de Vougeot", productor: "Albert Bichot", tipo: "tinto", medalla: "oro", pais: "FR" }));
    expect(oro.estado).toBe("pendiente");
    const platino = e.emparejar(premio({ nombre: "Clos de Vougeot", productor: "Albert Bichot", tipo: "tinto", medalla: "gran_oro", pais: "FR" }));
    expect(platino).toMatchObject({ estado: "crear", bodegaId: "b-bichot", motivo: "vino_creado" });
  });

  it("la bodega creada se recuerda: el siguiente premio del productor la encuentra", () => {
    const e = nuevo();
    e.anadirBodega({ id: "b-capitoul", nombre: "Château Capitoul", pais: "FR" });
    const r = e.emparejar(premio({ nombre: "Rocaille", productor: "Château Capitoul", tipo: "blanco", medalla: "gran_oro", pais: "FR" }));
    expect(r).toMatchObject({ estado: "crear", bodegaId: "b-capitoul", motivo: "vino_creado" });
  });
});

