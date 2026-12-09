import { describe, expect, it } from "vitest";
import adaptador from "./murviedro.es.ts";
import { fixture, rastrearCon } from "./prueba.ts";

describe("adaptador murviedro.es", () => {
  it("fuera mágnum, spritz y 0,0", () => {
    const ficha = (u: string) => adaptador.rutas!.patronFicha!.test(u) && !adaptador.rutas!.excluir!.test(u);
    expect(ficha("https://murviedro.es/vino/sericis-bobal/")).toBe(true);
    expect(ficha("https://murviedro.es/vino/sericis-bobal-magnum/")).toBe(false);
    expect(ficha("https://murviedro.es/vino/expresion-mojito-spritz/")).toBe(false);
    expect(ficha("https://murviedro.es/vino/murviedro-0-espumoso-blanco/")).toBe(false);
  });

  it("la D.O. sale de «ORIGEN»", async () => {
    const r = await rastrearCon(adaptador, {
      web: "https://murviedro.es/",
      paginas: { "https://murviedro.es/vino/sericis-bobal/": fixture("murviedro-sericis-bobal.html") },
    });
    const v = r.vinos.find((x) => x.nombre === "Sericis Bobal");
    expect(v).toMatchObject({ tipo: "tinto", grado: 13.5 });
    expect(v!.denominacion?.denominacion?.slug).toBe("utiel-requena");
  });
});
