import { describe, expect, it } from "vitest";
import { esErrorDeChunk } from "./errores";

describe("esErrorDeChunk", () => {
  it("reconoce los fallos de carga de chunks de Next, Webpack y Vite", () => {
    const e = new Error("Failed to load chunk /_next/static/chunks/1jnejdkfxblce.js from module 64893");
    e.name = "ChunkLoadError";
    expect(esErrorDeChunk(e)).toBe(true);
    expect(esErrorDeChunk(new Error("Loading chunk 123 failed."))).toBe(true);
    expect(esErrorDeChunk(new TypeError("Failed to fetch dynamically imported module: /x.js"))).toBe(true);
  });

  it("no confunde otros errores", () => {
    expect(esErrorDeChunk(new Error("getBodega(x): timeout"))).toBe(false);
    expect(esErrorDeChunk("algo")).toBe(false);
  });
});
