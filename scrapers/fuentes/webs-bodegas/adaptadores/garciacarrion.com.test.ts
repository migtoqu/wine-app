import { describe, expect, it } from "vitest";
import adaptador, { bodegaCarrion, formatoCarrion, denominacionCarrion, nombreCarrion, tipoCarrion } from "./garciacarrion.com.ts";
import { rastrearCon } from "./prueba.ts";

const P = "https://garciacarrion.com/products/";
const ficha = (o: { nombre: string; zona: string; marca: string; color: string; precio: string; formato: string }) => `<html lang="es"><head><title>${o.nombre}</title></head><body><main>
<div class="product__content"><div class="wim-jgc-metafields wim-jgc-metafields--eyebrow"><h2><span>${o.zona}</span></h2></div>
<h1 class="product__title"><span>${o.nombre}</span></h1>
<div class="wim-jgc-metafields wim-jgc-metafields--body"><p><span>${o.marca}</span></p></div>
<div class="wim-jgc-metafields wim-jgc-metafields--body"><p><span>${o.color}</span></p></div>
<div class="product__price"><span data-product-price>${o.precio} </span></div>
<span data-wim-formato-value><p>${o.formato}</p></span></div>
<p>Color rojo rubí. Un ligero toque especiado se siente en el fondo. Temperatura óptima de servicio: 18º C.</p></main></body></html>`;

describe("adaptador garciacarrion.com (tienda del grupo)", () => {
  it("cada vino va a la bodega del grupo que lo hace", () => {
    expect(bodegaCarrion("Pata Negra Brut", "D.O.P. Cava")).toBe("Jaume Serra");
    expect(bodegaCarrion("Pata Negra Verdejo", "D.O.P. Rueda")).toBe("Bodegas y Viñedos Mayor de Castilla");
    expect(bodegaCarrion("Mayor de Castilla Roble", "D.O.P. Ribera del Duero")).toBe("Bodegas y Viñedos Mayor de Castilla");
    expect(bodegaCarrion("Viña Arnáiz Roble", "D.O.P. Ribera del Duero")).toBe("Garcia Carrion 1890, S.l. Viña Arnaiz");
    expect(bodegaCarrion("Señorío de los Llanos Crianza", "D.O.P. Valdepeñas")).toBe("García Carrión 1890");
  });

  it("nombre: la D.O. distingue los que se repiten; color y tildes", () => {
    expect(nombreCarrion("Pata Negra Crianza", "D.O.P. Valdepeñas", `${P}vino-pata-negra-crianza-valde`, "Tinto")).toBe("Pata Negra Valdepeñas Crianza");
    expect(nombreCarrion("Pata Negra Rioja Reserva", "D.O.Ca. Rioja", `${P}vi-p-negra-rioja-reserva`, "Tinto")).toBe("Pata Negra Rioja Reserva");
    expect(nombreCarrion("Viña Arnaiz Crianza", "D.O.P. Ribera del Duero", `${P}vino-vina-arnaiz-crianza`, "Tinto")).toBe("Viña Arnáiz Crianza");
    expect(nombreCarrion("Pata Negra Brut", "D.O.P. Cava", `${P}cava-pata-negra-rosado-6-botellas`, "Cava")).toBe("Pata Negra Brut Rosado");
    expect(nombreCarrion("Vino Pata Negra Oro", "D.O.P. Valdepeñas", `${P}vi-pata-negra-oro-blanco`, "Blanco")).toBe("Pata Negra Oro");
    expect(nombreCarrion("Don Luciano Pink Moscato", "Sin DO", `${P}espumoso-don-luciano-pink-moscato`, "Rosado")).toBe("Don Luciano Pink Moscato");
  });

  it("D.O. y tipo", () => {
    expect([denominacionCarrion("D.O.P. Ribera del Duero"), denominacionCarrion("D.O.Ca. Rioja"), denominacionCarrion("Sin DO"), denominacionCarrion("")])
      .toEqual(["D.O. Ribera del Duero", "D.O.Ca. Rioja", "Vino de España", undefined]);
    expect(tipoCarrion("Jaume Serra Semi Seco", `${P}cava-jaume-serra-semi-seco`, "Cava", "D.O.P. Cava")).toBe("espumoso");
    expect(tipoCarrion("Señorío de los Llanos Roble", `${P}vino-senorio-de-los-llanos-roble`, "Blanco", "D.O.P. Valdepeñas")).toBe("tinto");
  });

  it("formato de la URL cuando la ficha no lo dice; rosé y mágnum en el nombre", () => {
    expect(formatoCarrion(`${P}cava-pata-negra-brut-6-botellas-de-750-ml-01`)).toBe("Caja de 6 botellas de 750 ml");
    expect(formatoCarrion(`${P}vi-pata-negra-rioj-crianza-vdf3-3-4x6-nd-01`)).toBe("Caja de 6 botellas de 750 ml");
    expect(formatoCarrion(`${P}jaume-serra-brut`)).toBeNull();
    expect(nombreCarrion("Cappo Rose", "Sin DO", `${P}vino-rosado-cappo-rose-6`, "Rosado")).toBe("Cappo Rosé");
    expect(nombreCarrion("Viña Arnaiz Magnum Verdejo", "D.O.P. Rueda", `${P}vina-arnaiz-magnum-verdejo`, "Blanco")).toBe("Viña Arnáiz Verdejo");
    expect(nombreCarrion("Antaño", "D.O.P. rioja", `${P}vino-antano-rosado-rioja-6-botellas`, "")).toBe("Antaño Rosado");
  });

  it("rutas: fuera estuches, cócteles, mesa y el catálogo interno", () => {
    const { patronFicha: p, excluir: x, canonica } = adaptador.rutas!;
    expect(canonica!("https://garciacarrion.com/collections/tinto/products/pata-negra-crianza-01?variant=2")).toBe(`${P}pata-negra-crianza-01`);
    expect(p!.test(`${P}8411277207498_2`)).toBe(false);
    for (const u of ["estuche-3-botellas-de-vino", "charm-o-prima-bellini", "sangria-blanca-don-simon"]) expect(x!.test(P + u)).toBe(true);
  });

  it("el precio de la caja lleva sus unidades y los crianza de dos D.O. no se juntan", async () => {
    const c = { nombre: "Pata Negra Crianza", marca: "Vino pata negra", color: "Tinto", formato: "Caja De 6 botellas de 750 ml." };
    const r = await rastrearCon(adaptador, {
      web: "https://garciacarrion.com/",
      paginas: {
        "https://garciacarrion.com/collections/tinto": `<html lang="es"><body><main><a href="/products/vi-a-crianza">A</a><a href="/products/vi-b-crianza">B</a></main></body></html>`,
        [`${P}vi-a-crianza`]: ficha({ ...c, zona: "D.O.Ca. Rioja", precio: "€36,00" }),
        [`${P}vi-b-crianza`]: ficha({ ...c, zona: "D.O.P. Valdepeñas", precio: "€15,00" }),
      },
      bodegas: [{ id: "b1", nombre: "García Carrión 1890", municipio: "Jumilla" }],
    });
    const v = Object.fromEntries(r.vinos.map((x) => [x.nombre, x]));
    expect(Object.keys(v).sort()).toEqual(["Pata Negra Rioja Crianza", "Pata Negra Valdepeñas Crianza"]);
    expect(v["Pata Negra Rioja Crianza"]!.ofertas[0]).toMatchObject({ precio: 36, unidades: 6, formato_ml: 750 });
  });
});
