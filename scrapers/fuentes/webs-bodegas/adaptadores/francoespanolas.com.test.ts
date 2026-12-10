import { describe, expect, it } from "vitest";
import adaptador from "./francoespanolas.com.ts";

describe("adaptador francoespanolas.com", () => {
  it("sin D.O. en la ficha es Rioja; con D.O. manda la ficha", () => {
    const f = (texto: string) => ({ texto }) as never;
    expect(adaptador.extraerVino!(f("Bordón Crianza, Tempranillo 100%"))).toEqual({ denominacion: "D.O.Ca. Rioja" });
    expect(adaptador.extraerVino!(f("Diamante Verdejo D.O. Rueda"))).toBeNull();
    expect(adaptador.extraerVino!(f("Valparaíso Roble, Ribera del Duero"))).toBeNull();
  });
});
