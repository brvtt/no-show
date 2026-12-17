import { request, type IncomingMessage, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { BODY_LIMIT } from "./api/app.ts";
import { listen } from "./server.ts";

let server: Server;
let port = 0;

beforeAll(async () => {
  server = listen(0);
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("listen timed out")), 3_000);
    server.on("listening", () => {
      clearTimeout(timer);
      resolve();
    });
  });
  const address = server.address();
  if (!address) {
    throw new Error("missing bind address");
  }
  port = address.port;
});

afterAll(async () => {
  if (!server) {
    return;
  }
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
});

describe("listen", () => {
  it("binds only the loopback address", () => {
    expect(server.address()).toMatchObject({ address: "127.0.0.1" });
  });

  it("binds every interface when HOST is 0.0.0.0", async () => {
    const previous = process.env.HOST;
    process.env.HOST = "0.0.0.0";
    const exposed = listen(0);
    try {
      await waitUntilListening(exposed);
      expect(exposed.address()).toMatchObject({ address: "0.0.0.0" });
    } finally {
      restoreHost(previous);
      await closeServer(exposed);
    }
  });

  it("rejects a HOST other than loopback or every interface", () => {
    const previous = process.env.HOST;
    process.env.HOST = "10.0.0.8";
    try {
      expect(() => listen(0)).toThrow("HOST must be 127.0.0.1 or 0.0.0.0");
    } finally {
      restoreHost(previous);
    }
  });

  it("logs method, path, status and duration without the query", async () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/reloj?paciente=PAC-001`);
      expect(response.status).toBe(200);
      const lines = spy.mock.calls.map((call) => call.map(String).join(" "));
      expect(lines.some((line) => /^GET \/api\/reloj 200 \d+ms$/.test(line))).toBe(true);
      expect(lines.join("\n")).not.toContain("PAC-001");
    } finally {
      spy.mockRestore();
    }
  });

  it("forwards a small JSON body", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/api/reloj`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ en: "2026-12-16 13:00" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ en: "2026-12-16 13:00" });
  });

  it("rejects a declared body over the limit before those bytes arrive", async () => {
    const result = await postUntilResponse({
      headers: {
        "content-type": "application/json",
        "content-length": String(BODY_LIMIT + 1),
      },
    });

    expect(result.status).toBe(400);
    expect(result.body).toBe('{"error":"Cuerpo inválido"}');
  });

  it("stops reading a stream once it passes the limit", async () => {
    const result = await postUntilResponse({
      headers: { "content-type": "application/json" },
      chunk: new Uint8Array(BODY_LIMIT + 1),
    });

    expect(result.status).toBe(400);
    expect(result.body).toBe('{"error":"Cuerpo inválido"}');
  });
});

function waitUntilListening(target: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("listen timed out")), 3_000);
    target.on("listening", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

function closeServer(target: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    target.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function restoreHost(previous: string | undefined): void {
  if (previous === undefined) {
    delete process.env.HOST;
    return;
  }
  process.env.HOST = previous;
}

function postUntilResponse(options: {
  headers: Record<string, string>;
  chunk?: Uint8Array;
}): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const req = request(
      {
        host: "127.0.0.1",
        port,
        method: "POST",
        path: "/api/ofertas",
        headers: options.headers,
      },
      (response) => {
        collect(response).then(
          (body) => succeed({ status: response.statusCode ?? 0, body }),
          (error: Error) => fail(error),
        );
      },
    );
    const timer = setTimeout(() => {
      req.destroy();
      fail(new Error("timed out waiting for the response"));
    }, 2_000);

    function fail(error: Error) {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      reject(error);
    }

    function succeed(result: { status: number; body: string }) {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(result);
    }

    req.on("error", (error) => fail(error));
    if (options.chunk) {
      req.write(options.chunk);
      return;
    }
    req.flushHeaders();
  });
}

function collect(response: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    response.on("data", (chunk) => chunks.push(chunk));
    response.on("end", () => resolve(new TextDecoder().decode(concat(chunks))));
    response.on("error", reject);
  });
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}
