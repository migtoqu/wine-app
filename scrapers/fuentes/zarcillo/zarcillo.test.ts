import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { TrozoPdf } from "../../lib/pdf.ts";
import { trozosPdf } from "../../lib/pdf.ts";
import { edicionesZarcillo } from "./index.ts";
import {
  denominacionZarcillo,
  enlacesPdf,
  filasDePdf,
  medallaDeFichero,
  nombreZarcillo,
  paisZarcillo,
  premioZarcillo,
  tipoZarcillo,
} from "./parsear.ts";

const pdf2023 = readFileSync(new URL("./fixtures/gran-zarcillo-oro-2023.pdf", import.meta.url));

/** Un trozo de texto de prueba; el ancho, a 0,5 pt por carácter y punto de cuerpo. */
const t = (x: number, y: number, texto: string, alto = 7, ancho = texto.length * alto * 0.5): TrozoPdf => ({ x, y, alto, texto, ancho });

describe("Premios Zarcillo: PDF de ganadores", () => {
  it("medalla por el nombre del fichero", () => {
    expect(medallaDeFichero("Premiados-Gran-Zarcillo-Oro-2023_ES.pdf")).toBe("gran_oro");
    expect(medallaDeFichero("GRAN-ZARCILLO-ORO.pdf")).toBe("gran_oro");
    expect(medallaDeFichero("Zarcillo-de-Oro-2018.pdf")).toBe("oro");
    expect(medallaDeFichero("ZARCILLO-DE-PLATA.pdf")).toBe("plata");
    expect(medallaDeFichero("kit-de-prensa.pdf")).toBeNull();
  });

  it("edición: del fichero, de la tarjeta o del año de subida, sin mirar tarjetas vecinas", () => {
    const html = `<main>
      <div class="card"><p>1306 Muestras presentadas</p>
        <a href="https://www.premioszarcillo.com/wp-content/uploads/2025/08/ZARCILLO-DE-ORO.pdf">Oro</a>
        <a href="/wp-content/uploads/2025/08/ZARCILLO-DE-PLATA.pdf">Plata</a></div>
      <div class="card"><p>Edición 202<strong>3</strong></p>
        <a href="/wp-content/uploads/2025/06/Premiados-Zarcillo-Oro.pdf">Oro</a>
        <a href="/wp-content/uploads/2025/06/Premiados-Zarcillo-Plata.pdf">Plata</a></div>
      <div class="card"><p>Edición 2018</p><a href="/wp-content/uploads/2025/01/Zarcillo-de-Oro-2018.pdf">Oro</a></div>
      <a href="/wp-content/uploads/2024/12/kit-de-prensa.pdf">Prensa</a>
    </main>`;
    expect(enlacesPdf(html).map((p) => [p.edicion, p.medalla, p.url.split("/").pop()])).toEqual([
      [2025, "oro", "ZARCILLO-DE-ORO.pdf"],
      [2025, "plata", "ZARCILLO-DE-PLATA.pdf"],
      [2023, "oro", "Premiados-Zarcillo-Oro.pdf"],
      [2023, "plata", "Premiados-Zarcillo-Plata.pdf"],
      [2018, "oro", "Zarcillo-de-Oro-2018.pdf"],
    ]);
  });

  it("ediciones a leer: las dos últimas legibles por defecto", () => {
    const publicadas = [2013, 2015, 2018, 2021, 2023, 2025, 2025];
    expect(edicionesZarcillo(undefined, publicadas)).toEqual([2023, 2025]);
    expect(edicionesZarcillo("todas", publicadas)).toEqual([2018, 2021, 2023, 2025]);
    expect(edicionesZarcillo("2015-2021", publicadas)).toEqual([2018, 2021]);
    expect(() => edicionesZarcillo("ayer", publicadas)).toThrow();
  });
});

describe("Premios Zarcillo: tablas", () => {
  it("PDF real (Gran Zarcillo de Oro 2023): bodega antes que la marca y cabecera repetida", async () => {
    const filas = filasDePdf(await trozosPdf(new Uint8Array(pdf2023)));
    expect(filas).toHaveLength(18);
    expect(filas[1]).toEqual({
      marca: "PRIUS",
      anio: 2016,
      bodega: "BODEGA SOLAR DE MUÑOSANCHO, S.L.",
      grupo: "3 Tintos",
      origen: "DO RIBERA DEL DUERO",
      pais: null,
    });
    expect(filas.find((f) => f.marca.startsWith("PEDRO XIMENEZ"))).toMatchObject({ anio: null, grupo: "6 Licor" });
  });

  it("celdas en varias líneas, palabras sueltas justificadas y marca que invade el grupo (2018)", () => {
    const pagina = [
      t(33, 501, "Marca Comercial"), t(167, 501, "GrupoValor"), t(295, 501, "Añada"), t(327, 501, "Bodega"),
      t(474, 501, "Origen"), t(631, 501, "Pais"),
      // Fila 1: marca en tres líneas; dos palabras de la marca caen bajo «GrupoValor».
      t(33, 489, "2015ER CHARDONNAY"), t(128, 489, "SPÄTLESE"),
      t(33, 480, "TROCKEN IM"), t(128, 480, "GEREIFT"), t(163, 480, "-"), t(167, 480, "VINOS BLANCOS"),
      t(295, 480, "2015"), t(327, 480, "WEINGUT ANSELMANN"), t(476, 480, "SIN D.O."), t(631, 480, "Alemania"),
      t(33, 472, "EDESHEIMER"),
      // Fila 2: bodega en dos líneas con las palabras separadas y la D.O. pegada.
      t(326.7, 455, "BODEGAS", 7, 34.9), t(366.5, 455, "BRIEGO", 7, 27.4), t(398.4, 455, "ALBERTO", 7, 32.7),
      t(435.9, 455, "Y", 7, 4.7), t(445.2, 455, "BENITO", 7, 26.1),
      t(33, 450, "BRIEGO TIEMPO CRIANZA 2014"), t(167, 450, "VINOS TINTOS"), t(295, 450, "2014"),
      t(474, 450, "DO RIBERA DEL DUERO"), t(631, 450, "España"),
      t(327, 446, "S.A"),
      // Filas de relleno: las columnas alineadas a la izquierda se reconocen por repetición.
      ...[430, 420, 410].flatMap((y, i) => [
        t(33, y, `VINO ${i}`), t(167, y, "VINOS TINTOS"), t(295, y, "2016"), t(327, y, `BODEGA ${i}`), t(474, y, "DO TORO"), t(631, y, "España"),
      ]),
    ];
    const filas = filasDePdf([pagina]);
    expect(filas).toHaveLength(5);
    expect(filas[0]).toMatchObject({
      marca: "2015ER CHARDONNAY SPÄTLESE TROCKEN IM GEREIFT - EDESHEIMER",
      anio: 2015,
      bodega: "WEINGUT ANSELMANN",
      grupo: "VINOS BLANCOS",
      origen: "SIN D.O.",
      pais: "Alemania",
    });
    expect(filas[1]).toMatchObject({
      marca: "BRIEGO TIEMPO CRIANZA 2014",
      bodega: "BODEGAS BRIEGO ALBERTO Y BENITO S.A",
      origen: "DO RIBERA DEL DUERO",
    });
  });

  it("dos capas de distinto cuerpo, una encima de otra, y filas repetidas (2025)", () => {
    const cab = [t(88, 459, "MARCA", 6.3), t(300, 459, "AÑADA", 6.3), t(430, 459, "BODEGA", 6.3), t(563, 459, "GRUPO", 6.3), t(628, 459, "DOP, IGP O EQUIVALENTE", 6.3)];
    const capaA = [t(80, 445, "100"), t(304, 445, "2021"), t(396, 445, "DOMINIO DE SEXMIL S.L."), t(555, 445, "Vinos tintos"), t(620, 445, "DO TIERRA DEL VINO DE ZAMORA")];
    const capaB = [
      t(117, 441, "ABEL FURLAN RESERVA", 4.5), t(304, 441, "2022", 4.5), t(416, 441, "BODEGA FAMILIA FURLAN", 4.5),
      t(565, 441, "Vinos tintos", 4.5), t(637, 441, "IGP VALLE DE UCO- MENDOZA", 4.5),
    ];
    const filas = filasDePdf([[...cab, ...capaA, ...capaB], [...cab, ...capaA]]);
    expect(filas.map((f) => [f.marca, f.anio, f.bodega, f.origen])).toEqual([
      ["100", 2021, "DOMINIO DE SEXMIL S.L.", "DO TIERRA DEL VINO DE ZAMORA"],
      ["ABEL FURLAN RESERVA", 2022, "BODEGA FAMILIA FURLAN", "IGP VALLE DE UCO- MENDOZA"],
    ]);
  });
});

describe("Premios Zarcillo: normalización", () => {
  it("tipo por el grupo", () => {
    expect(tipoZarcillo("3 Tintos")).toBe("tinto");
    expect(tipoZarcillo("VINOS BLANCOS")).toBe("blanco");
    expect(tipoZarcillo("5 Espumoso")).toBe("espumoso");
    expect(tipoZarcillo("Vinos de licor")).toBe("generoso");
    expect(tipoZarcillo("OTROS VINOS DULCES")).toBe("dulce");
    expect(tipoZarcillo("8 Variedades arom.")).toBeNull();
  });

  it("país: columna, D.O. extranjera o forma jurídica", () => {
    expect(paisZarcillo({ pais: "Alemania", origen: "SIN D.O.", bodega: "X" })).toBe("DE");
    expect(paisZarcillo({ pais: null, origen: "DOP VINHO VERDE", bodega: "X" })).toBe("PT");
    expect(paisZarcillo({ pais: null, origen: "IGP VALLE DE UCO- MENDOZA", bodega: "X" })).toBe("AR");
    expect(paisZarcillo({ pais: null, origen: "VM Clare Valley", bodega: "X" })).toBe("AU");
    expect(paisZarcillo({ pais: null, origen: null, bodega: "QUINTA DO VALE, LDA" })).toBe("PT");
    expect(paisZarcillo({ pais: null, origen: "DO RUEDA", bodega: "BODEGA GOTICA, S.L." })).toBe("ES");
  });

  it("D.O. sin prefijo", () => {
    expect(denominacionZarcillo("DO RIBERA DEL DUERO")).toBe("RIBERA DEL DUERO");
    expect(denominacionZarcillo("DOCa RIOJA")).toBe("RIOJA");
    expect(denominacionZarcillo("DO JEREZ - XÉRÈS-SHERRY")).toBe("JEREZ");
    expect(denominacionZarcillo("VT CASTILLA Y LEÓN")).toBe("CASTILLA Y LEÓN");
    expect(denominacionZarcillo("SIN D.O.")).toBeNull();
  });

  it("premio: añada fuera del nombre e id sin la medalla", () => {
    expect(nombreZarcillo({ marca: "ARCUM ROBLE 2020", anio: 2020 })).toBe("ARCUM ROBLE");
    const fila = { marca: "ADAMÁ 2005", anio: 2005, bodega: "PROYECTOS SANCTVS, S.L.", grupo: "3 Tintos", origen: "DO RIBERA DEL DUERO", pais: null };
    const gran = premioZarcillo(fila, { url: "https://x/g.pdf", edicion: 2023, medalla: "gran_oro" });
    const oro = premioZarcillo(fila, { url: "https://x/o.pdf", edicion: 2023, medalla: "oro" });
    expect(gran).toMatchObject({
      nombre: "ADAMÁ",
      anio: 2005,
      edicion: 2023,
      medalla: "gran_oro",
      distincion: "Gran Zarcillo de Oro",
      productor: "PROYECTOS SANCTVS, S.L.",
      denominacion: "RIBERA DEL DUERO",
      tipo: "tinto",
      pais: "ES",
      region: null,
    });
    expect(oro.idExterno).toBe(gran.idExterno);
    const luso = premioZarcillo({ ...fila, origen: "DOP DOURO", bodega: "CAVES SANTA MARTA, CRL" }, { url: "u", edicion: 2023, medalla: "plata" });
    expect(luso).toMatchObject({ pais: "PT", denominacion: null, region: "DOURO" });
  });
});
