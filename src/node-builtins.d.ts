interface ImportMeta {
  url: string;
}

declare const process: {
  env: { PORT?: string; HOST?: string };
  argv: string[];
};

declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string;
}

declare module "node:path" {
  export function dirname(path: string): string;
  export function join(...paths: string[]): string;
  export function resolve(...paths: string[]): string;
}

declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}

declare module "node:sqlite" {
  export type SqlValue = string | number | null | bigint;
  export class StatementSync {
    run(...params: SqlValue[]): { changes: number; lastInsertRowid: number | bigint };
    get(...params: SqlValue[]): unknown;
    all(...params: SqlValue[]): unknown[];
  }
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
  }
}

declare module "node:http" {
  export interface IncomingMessage {
    method?: string;
    url?: string;
    statusCode?: number;
    headers: Record<string, string | string[] | undefined>;
    on(event: "data", listener: (chunk: Uint8Array) => void): void;
    on(event: "end", listener: () => void): void;
    on(event: "error", listener: (error: Error) => void): void;
    removeListener(event: "data", listener: (chunk: Uint8Array) => void): void;
    removeListener(event: "end", listener: () => void): void;
    removeListener(event: "error", listener: (error: Error) => void): void;
    pause(): void;
    destroy(): void;
  }
  export interface ServerResponse {
    writeHead(status: number, headers?: Record<string, string | string[]>): void;
    end(body?: Uint8Array, callback?: () => void): void;
  }
  export interface Server {
    listen(port: number, hostname: string, callback?: () => void): void;
    close(callback?: (error?: Error) => void): void;
    address(): { address: string; port: number } | null;
    on(event: "listening", listener: () => void): void;
    requestTimeout: number;
  }
  export interface ClientRequest {
    on(event: "error", listener: (error: Error) => void): void;
    write(chunk: Uint8Array): void;
    flushHeaders(): void;
    end(): void;
    destroy(): void;
  }
  export function createServer(
    listener: (request: IncomingMessage, response: ServerResponse) => void,
  ): Server;
  export function request(
    options: {
      host: string;
      port: number;
      method: string;
      path: string;
      headers?: Record<string, string>;
    },
    callback: (response: IncomingMessage) => void,
  ): ClientRequest;
}
