// JSON over HTTP with bigints: bigint <-> {"$n":"123"}.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

export function toWire(v: unknown): string {
  return JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? { $n: x.toString() } : x));
}

export function fromWire<T = unknown>(s: string): T {
  return JSON.parse(s, (_k, x) => (x && typeof x === "object" && typeof x.$n === "string" && Object.keys(x).length === 1 ? BigInt(x.$n) : x)) as T;
}

export async function postJson<T = unknown>(url: string, body: unknown, timeoutMs = 60_000): Promise<T> {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: toWire(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await r.text();
  const j = text ? fromWire<T & { error?: string }>(text) : ({} as T & { error?: string });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status} ${(j as { error?: string }).error ?? text.slice(0, 200)}`);
  return j;
}

export async function getJson<T = unknown>(url: string, timeoutMs = 30_000): Promise<T> {
  const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  const text = await r.text();
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status} ${text.slice(0, 200)}`);
  return fromWire<T>(text);
}

export type Handler = (
  req: { method: string; path: string; query: URLSearchParams; headers: IncomingMessage["headers"]; body: unknown },
) => Promise<{ status?: number; body: unknown; headers?: Record<string, string> }>;

/** Tiny JSON HTTP server with CORS (the dashboard reads it from the browser). */
export function serveJson(port: number, routes: Record<string, Handler>, host = "127.0.0.1"): Promise<Server> {
  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type, x-payment",
      "access-control-expose-headers": "x-payment-response",
    };
    if (req.method === "OPTIONS") {
      res.writeHead(204, cors);
      res.end();
      return;
    }
    const url = new URL(req.url ?? "/", "http://x");
    const key = `${req.method} ${url.pathname}`;
    const h = routes[key];
    try {
      if (!h) {
        res.writeHead(404, { "content-type": "application/json", ...cors });
        res.end(JSON.stringify({ error: `no route ${key}` }));
        return;
      }
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const out = await h({
        method: req.method ?? "GET",
        path: url.pathname,
        query: url.searchParams,
        headers: req.headers,
        body: raw ? fromWire(raw) : undefined,
      });
      res.writeHead(out.status ?? 200, { "content-type": "application/json", ...cors, ...(out.headers ?? {}) });
      res.end(toWire(out.body));
    } catch (e) {
      res.writeHead(500, { "content-type": "application/json", ...cors });
      res.end(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }));
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve(server));
  });
}

export function closeServer(s: Server): Promise<void> {
  return new Promise((r) => {
    s.closeAllConnections?.();
    s.close(() => r());
  });
}
