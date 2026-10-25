// Shared database helpers for api/* (SPEC §15.3). Files starting with "_" are not deployed as endpoints.
// Parameterised queries only (Neon's sql tagged template); the connection string never leaves the server.
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { randomBytes } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";

let client: NeonQueryFunction<false, false> | null = null;

export function db(): NeonQueryFunction<false, false> | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  if (!client) client = neon(url);
  return client;
}

/** Unguessable 21-character URL-safe ID (same alphabet and length as nanoid). */
export function newId(): string {
  const alphabet = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";
  const bytes = randomBytes(21);
  let id = "";
  for (let i = 0; i < 21; i++) id += alphabet[bytes[i] & 63];
  return id;
}

export const ID_RE = /^[A-Za-z0-9_-]{21}$/;
export const MAX_BODY = 2 * 1024 * 1024;
const WRITES_PER_MIN = 60;
const hits = new Map<string, number[]>();

export function clientIp(req: VercelRequest): string {
  return String(req.headers["x-forwarded-for"] ?? req.socket?.remoteAddress ?? "unknown").split(",")[0].trim();
}

/** In-memory per-instance limit on writes; good enough to protect the free plan (see DECISIONS_LOG). */
export function writeLimited(req: VercelRequest): boolean {
  const ip = clientIp(req);
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > WRITES_PER_MIN;
}

export function body(req: VercelRequest): unknown {
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  return req.body ?? null;
}

export function tooLarge(value: unknown): boolean {
  try {
    return JSON.stringify(value ?? null).length > MAX_BODY;
  } catch {
    return true;
  }
}

export function send(res: VercelResponse, status: number, data: unknown) {
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json(data);
}

/** Runs a database call with a timeout; any failure becomes a friendly error the client handles quietly. */
export async function guarded<T>(res: VercelResponse, fn: () => Promise<T>, timeoutMs = 8000): Promise<T | undefined> {
  if (!db()) {
    send(res, 503, { ok: false, error: "Saving is not configured." });
    return undefined;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
      }),
    ]);
  } catch (e) {
    console.error("db error", e instanceof Error ? e.message : e);
    send(res, 503, { ok: false, error: "Saving is paused; the app keeps working." });
    return undefined;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
