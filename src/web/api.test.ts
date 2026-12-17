import { afterEach, describe, expect, it, vi } from "vitest";
import { loadClock } from "./api.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("requestJson", () => {
  it("translates a dropped connection into Spanish", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );

    await expect(loadClock()).rejects.toThrow("No se pudo conectar con el servidor.");
  });

  it("translates a body that is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not-json", { status: 502 })));

    await expect(loadClock()).rejects.toThrow("La respuesta no se pudo leer.");
  });

  it("keeps the error string that arrived in the API JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "Transición no permitida" }), {
            status: 409,
            headers: { "content-type": "application/json" },
          }),
      ),
    );

    await expect(loadClock()).rejects.toThrow("Transición no permitida");
  });
});
