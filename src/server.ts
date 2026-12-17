import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BODY_LIMIT, createApp, type AccessLog } from "./api/app.ts";
import { createClock } from "./api/clock.ts";
import { loadPackage, openMemoryDatabase } from "./db/database.ts";
import { REFERENCE_AT } from "./domain/time.ts";

const REQUEST_TIMEOUT_MS = 10_000;
const LOOPBACK_HOST = "127.0.0.1";
const PUBLIC_HOST = "0.0.0.0";
const INVALID_BODY = new TextEncoder().encode('{"error":"Cuerpo inválido"}');

export function listen(port = Number(process.env.PORT ?? "3000")): Server {
  const host = bindHost();
  const db = openMemoryDatabase();
  loadPackage(db);
  const app = createApp({
    db,
    clock: createClock(REFERENCE_AT),
    log: writeAccessLog,
  });
  const server = createServer((request, response) => {
    void forward(app, request, response, host);
  });
  server.requestTimeout = REQUEST_TIMEOUT_MS;
  server.listen(port, host, () => {
    const bound = server.address();
    const actualPort = bound ? bound.port : port;
    console.info(`Escuchando en ${host}:${actualPort}`);
  });
  return server;
}

function bindHost(): string {
  const configured = process.env.HOST?.trim();
  if (!configured || configured === LOOPBACK_HOST) {
    return LOOPBACK_HOST;
  }
  if (configured === PUBLIC_HOST) {
    return PUBLIC_HOST;
  }
  throw new Error("HOST must be 127.0.0.1 or 0.0.0.0");
}

function writeAccessLog(entry: AccessLog): void {
  const path = entry.path.split("?")[0] ?? entry.path;
  console.info(`${entry.method} ${path} ${entry.status} ${entry.durationMs}ms`);
}

async function forward(
  app: { fetch: (request: Request) => Response | Promise<Response> },
  incoming: IncomingMessage,
  outgoing: ServerResponse,
  boundHost: string,
): Promise<void> {
  const started = Date.now();
  try {
    const hostHeader = incoming.headers["host"];
    const host = typeof hostHeader === "string" ? hostHeader : boundHost;
    const url = new URL(incoming.url ?? "/", `http://${host}`);
    if (!url.pathname.startsWith("/api")) {
      serveStatic(url.pathname, outgoing);
      return;
    }
    const method = incoming.method ?? "GET";
    const bounded = await readBoundedBody(incoming, BODY_LIMIT);
    if (bounded === "too-large") {
      // Same cap as the API. The rest of the socket is not copied into memory.
      rejectOversized(incoming, outgoing, started, method, url.pathname);
      return;
    }
    const body = method === "GET" || method === "HEAD" ? undefined : new TextDecoder().decode(bounded);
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

function declaredLength(incoming: IncomingMessage): number | null {
  const raw = incoming.headers["content-length"];
  if (typeof raw !== "string" || raw === "") {
    return null;
  }
  const size = Number.parseInt(raw, 10);
  if (!Number.isFinite(size) || size < 0) {
    return null;
  }
  return size;
}

function readBoundedBody(incoming: IncomingMessage, limit: number): Promise<Uint8Array | "too-large"> {
  const transferEncoding = incoming.headers["transfer-encoding"];
  const declared = declaredLength(incoming);
  if (declared !== null && declared > limit && typeof transferEncoding !== "string") {
    return Promise.resolve("too-large");
  }
  return new Promise((resolvePromise, reject) => {
    const chunks: Uint8Array[] = [];
    let received = 0;
    let settled = false;

    const finish = (result: Uint8Array | "too-large") => {
      if (settled) {
        return;
      }
      settled = true;
      incoming.removeListener("data", onData);
      incoming.removeListener("end", onEnd);
      incoming.removeListener("error", onError);
      resolvePromise(result);
    };

    const onData = (chunk: Uint8Array) => {
      if (received + chunk.byteLength > limit) {
        incoming.pause();
        finish("too-large");
        return;
      }
      received += chunk.byteLength;
      chunks.push(chunk);
    };

    const onEnd = () => {
      finish(concat(chunks));
    };

    const onError = (error: Error) => {
      if (settled) {
        return;
      }
      settled = true;
      incoming.removeListener("data", onData);
      incoming.removeListener("end", onEnd);
      incoming.removeListener("error", onError);
      reject(error);
    };

    incoming.on("data", onData);
    incoming.on("end", onEnd);
    incoming.on("error", onError);
  });
}

function rejectOversized(
  incoming: IncomingMessage,
  outgoing: ServerResponse,
  started: number,
  method: string,
  path: string,
): void {
  incoming.pause();
  outgoing.writeHead(400, {
    "content-type": "application/json; charset=utf-8",
    connection: "close",
  });
  writeAccessLog({ method, path, status: 400, durationMs: Date.now() - started });
  outgoing.end(INVALID_BODY, () => {
    incoming.on("error", () => undefined);
    incoming.destroy();
  });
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
