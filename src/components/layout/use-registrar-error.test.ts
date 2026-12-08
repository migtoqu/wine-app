import { describe, expect, it } from "vitest";
import { esErrorDeChunk } from "./use-registrar-error";

describe("esErrorDeChunk", () => {
  it("reconoce los fallos de carga de trozos tras un despliegue", () => {
    expect(esErrorDeChunk("ChunkLoadError: Failed to load chunk /_next/static/chunks/1jnejdkfxblce.js")).toBe(true);
    expect(esErrorDeChunk("TypeError: Failed to fetch dynamically imported module: https://x/a.js")).toBe(true);
    expect(esErrorDeChunk("Loading chunk 123 failed.")).toBe(true);
  });
  it("no confunde otros errores", () => {
    expect(esErrorDeChunk("Error: getBodega(x): canceling statement due to statement timeout")).toBe(false);
    expect(esErrorDeChunk("TypeError: Cannot read properties of undefined")).toBe(false);
  });
});
