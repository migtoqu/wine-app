import { describe, expect, it } from "vitest";
import { huella, ipDe } from "./huella";

const h = (o: Record<string, string>) => new Headers(o);

describe("límite de intentos", () => {
  it("toma la primera IP de x-forwarded-for y si no, x-real-ip", () => {
    expect(ipDe(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(ipDe(h({ "x-real-ip": " 198.51.100.2 " }))).toBe("198.51.100.2");
    expect(ipDe(h({}))).toBeNull();
  });

  it("la huella no contiene el dato y no distingue mayúsculas ni espacios", () => {
    const a = huella("Ana@Example.com ");
    expect(a).toBe(huella("ana@example.com"));
    expect(a).not.toContain("ana");
    expect(a).toHaveLength(32);
    expect(huella("otra@example.com")).not.toBe(a);
  });
});
