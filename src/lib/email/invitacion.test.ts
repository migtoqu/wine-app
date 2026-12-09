import { describe, expect, it } from "vitest";
import { correoInvitacion, registroUrl } from "./invitacion";

const base = { origin: "https://wine.example", email: "ana+vino@example.com" };

describe("registroUrl", () => {
  it("lleva el idioma y el email codificado", () => {
    expect(registroUrl(base.origin, "es", base.email)).toBe(
      "https://wine.example/es/registro?email=ana%2Bvino%40example.com",
    );
  });
});

describe("correoInvitacion", () => {
  it("explica los pasos y enlaza al registro y a la app", () => {
    const c = correoInvitacion({ ...base, lang: "es", caduca: new Date("2026-12-23T12:00:00Z") });
    expect(c.subject).toMatch(/invitación/);
    expect(c.text).toContain("https://wine.example/es/registro?email=ana%2Bvino%40example.com");
    expect(c.text).toContain("https://wine.example/es");
    expect(c.text).toContain("1. ");
    expect(c.text).toContain("ana+vino@example.com");
    expect(c.text).toContain("23 de diciembre de 2026");
    expect(c.html).toContain('href="https://wine.example/es/registro?email=ana%2Bvino%40example.com"');
    expect(c.html).toContain('lang="es"');
  });

  it("en inglés y sin caducidad", () => {
    const c = correoInvitacion({ ...base, lang: "en", caduca: null });
    expect(c.subject).toMatch(/invited/);
    expect(c.text).toContain("/en/registro?");
    expect(c.text).toContain("does not expire");
  });

  it("escapa el HTML del email", () => {
    const c = correoInvitacion({ ...base, email: "<b>@x.com", lang: "es", caduca: null });
    expect(c.html).not.toContain("<b>@x.com");
    expect(c.html).toContain("&lt;b&gt;@x.com");
  });
});
