import { describe, expect, it } from "vitest";
import { evaluarSalud, informeSalud, type EjecucionSalud, type FuenteSalud } from "./evaluar.ts";

const AHORA = new Date("2026-12-08T12:00:00Z");
const f = (slug: string, frecuencia = "semanal", tipo = "consejo_regulador"): FuenteSalud => ({ id: slug, slug, nombre: slug, tipo, frecuencia });
const e = (fuente: string, inicio: string, estado: EjecucionSalud["estado"]): EjecucionSalud => ({
  fuente_id: fuente,
  inicio,
  estado,
  run_url: null,
});

describe("salud de las fuentes", () => {
  it("no avisa de una fuente sana", () => {
    expect(evaluarSalud([f("cr-rioja")], [e("cr-rioja", "2026-12-05T03:00:00Z", "ok")], AHORA)).toEqual([]);
  });

  it("avisa de un error y cuenta la racha", () => {
    const p = evaluarSalud(
      [f("cr-toro")],
      [e("cr-toro", "2026-12-07T03:00:00Z", "error"), e("cr-toro", "2026-11-30T03:00:00Z", "error"), e("cr-toro", "2026-11-23T03:00:00Z", "ok")],
      AHORA,
    );
    expect(p).toMatchObject([{ slug: "cr-toro", tipo: "error", detalle: "Error en las 2 últimas ejecuciones" }]);
  });

  it("una ejecución parcial suelta no avisa; dos seguidas sí", () => {
    const fuentes = [f("vinatis")];
    expect(evaluarSalud(fuentes, [e("vinatis", "2026-12-05T03:00:00Z", "parcial"), e("vinatis", "2026-11-28T03:00:00Z", "ok")], AHORA)).toEqual([]);
    expect(
      evaluarSalud(fuentes, [e("vinatis", "2026-12-05T03:00:00Z", "parcial"), e("vinatis", "2026-11-28T03:00:00Z", "parcial")], AHORA),
    ).toMatchObject([{ tipo: "parcial" }]);
  });

  it("detecta fuentes sin ejecutar según su frecuencia", () => {
    const p = evaluarSalud(
      [f("cr-navarra"), f("decanter-wwa", "mensual")],
      [e("cr-navarra", "2026-11-20T03:00:00Z", "ok"), e("decanter-wwa", "2026-11-16T03:00:00Z", "ok")],
      AHORA,
    );
    expect(p).toMatchObject([{ slug: "cr-navarra", tipo: "sin_ejecutar", detalle: "Sin ejecutarse desde hace 18 días (semanal)" }]);
  });

  it("detecta ejecuciones colgadas pero no las recién empezadas", () => {
    const fuentes = [f("vinopremier")];
    expect(evaluarSalud(fuentes, [e("vinopremier", "2026-12-08T10:00:00Z", "en_curso")], AHORA)).toEqual([]);
    expect(evaluarSalud(fuentes, [e("vinopremier", "2026-12-07T20:00:00Z", "en_curso")], AHORA)).toMatchObject([
      { tipo: "colgada", detalle: "En curso desde hace 16 h" },
    ]);
  });

  it("ignora webs de bodega y fuentes manuales; avisa de las vigiladas que nunca se ejecutaron", () => {
    const p = evaluarSalud([f("bodega-x", "semanal", "bodega"), f("google-places", "manual", "otra"), f("nueva")], [], AHORA);
    expect(p.map((x) => [x.slug, x.tipo])).toEqual([["nueva", "nunca"]]);
  });

  it("el informe está vacío si no hay avisos y lista los avisos si los hay", () => {
    expect(informeSalud([], 40, AHORA)).toBe("");
    const texto = informeSalud(
      [{ slug: "cr-toro", nombre: "Toro", tipo: "error", detalle: "Error en la última ejecución", ultima: "2026-12-07T03:00:00Z", runUrl: "https://github.com/x/y/actions/runs/1" }],
      40,
      AHORA,
    );
    expect(texto).toContain("1 aviso(s) en 40 fuentes vigiladas");
    expect(texto).toContain("| `cr-toro` | Error | Error en la última ejecución ([ejecución](https://github.com/x/y/actions/runs/1)) | 2026-12-07 |");
  });

  it("añade los errores de la web aunque las fuentes estén bien", () => {
    const texto = informeSalud([], 40, AHORA, [
      { origen: "servidor", ruta: "/[lang]/vino/[slug]", mensaje: "Error: falla | algo\nmás", veces: 3, ultimo: "2026-12-08T10:15:00Z" },
    ]);
    expect(texto).toContain("las 40 fuentes vigiladas están bien");
    expect(texto).toContain("(1 distintos, 3 en total)");
    expect(texto).toContain("| `/[lang]/vino/[slug]` | servidor | Error: falla \\| algo más | 3 | 2026-12-08 10:15 |");
  });
});
