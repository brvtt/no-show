import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./api/app.ts";
import { createClock } from "./api/clock.ts";
import { loadPackage, openMemoryDatabase } from "./db/database.ts";
import { REFERENCE_AT } from "./domain/time.ts";

const REQUEST_TIMEOUT_MS = 10_000;

export function listen(port = Number(process.env.PORT ?? "3000")): void {
  const db = openMemoryDatabase();
  loadPackage(db);
  const app = createApp({
    db,
    clock: createClock(REFERENCE_AT),
  });
  const server = createServer((request, response) => {
    void forward(app, request, response);
  });
  server.requestTimeout = REQUEST_TIMEOUT_MS;
  server.listen(port, () => {
    console.info(`Escuchando en el puerto ${port}`);
  });
}

async function forward(
  app: { fetch: (request: Request) => Response | Promise<Response> },
  incoming: IncomingMessage,
  outgoing: ServerResponse,
): Promise<void> {
  try {
    const hostHeader = incoming.headers["host"];
    const host = typeof hostHeader === "string" ? hostHeader : "127.0.0.1";
    const url = new URL(incoming.url ?? "/", `http://${host}`);
    if (!url.pathname.startsWith("/api")) {
      serveStatic(url.pathname, outgoing);
      return;
    }
    const chunks: Uint8Array[] = [];
    for await (const chunk of incomingStream(incoming)) {
      chunks.push(chunk);
    }
    const method = incoming.method ?? "GET";
    const body = method === "GET" || method === "HEAD" ? undefined : new TextDecoder().decode(concat(chunks));
    const request = new Request(url, {
      method,
      headers: headersFrom(incoming.headers),
      body,
    });
    const response = await app.fetch(request);
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key] = value;
    });
    outgoing.writeHead(response.status, headers);
    outgoing.end(new Uint8Array(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    outgoing.writeHead(500, { "content-type": "application/json; charset=utf-8" });
    outgoing.end(new TextEncoder().encode('{"error":"Error interno"}'));
  }
}

function serveStatic(pathname: string, outgoing: ServerResponse): void {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../dist");
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const target = resolve(root, relative);
  if (target !== root && !target.startsWith(`${root}/`)) {
    writePlain(outgoing, 404, "No encontrado");
    return;
  }
  let text: string;
  try {
    text = readFileSync(target, "utf8");
  } catch {
    writePlain(outgoing, 404, "No encontrado");
    return;
  }
  outgoing.writeHead(200, {
    "content-type": contentType(target),
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
  });
  outgoing.end(new TextEncoder().encode(text));
}

function writePlain(outgoing: ServerResponse, status: number, text: string): void {
  outgoing.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
  outgoing.end(new TextEncoder().encode(text));
}

function contentType(file: string): string {
  if (file.endsWith(".css")) {
    return "text/css; charset=utf-8";
  }
  if (file.endsWith(".js")) {
    return "text/javascript; charset=utf-8";
  }
  if (file.endsWith(".svg")) {
    return "image/svg+xml";
  }
  return "text/html; charset=utf-8";
}

function incomingStream(incoming: IncomingMessage): AsyncIterable<Uint8Array> {
  return {
    async *[Symbol.asyncIterator]() {
      const chunks: Uint8Array[] = [];
      await new Promise<void>((resolvePromise, reject) => {
        incoming.on("data", (chunk) => {
          chunks.push(chunk);
        });
        incoming.on("end", () => {
          resolvePromise();
        });
        incoming.on("error", reject);
      });
      yield* chunks;
    },
  };
}

function headersFrom(input: IncomingMessage["headers"]): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string") {
      headers.set(key, value);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(key, item);
      }
    }
  }
  return headers;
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

const entry = process.argv[1];
if (entry !== undefined && resolve(entry) === fileURLToPath(import.meta.url)) {
  listen();
}
