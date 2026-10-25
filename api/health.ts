// Reports whether AI and the database are configured. Never exposes secrets.
// /api/health?keys=1 also checks each Gemini key with a tiny request (cached for a minute to protect the quota).
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { db } from "./_db.js";
import { backupModelLabel, backupProvider, callBackup } from "./_backup.js";

const DEFAULT_MODELS = "gemini-3.8-flash,gemini-3.5-flash-lite";
let keyCheck: { at: number; result: { key: number | string; ok: boolean; status: number; detail?: string }[] } | null = null;

async function checkKey(key: string, model: string): Promise<{ ok: boolean; status: number }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with the word ok." }] }], generationConfig: { maxOutputTokens: 5, temperature: 0 } }),
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 504 };
  } finally {
    clearTimeout(timer);
  }
}

/** select 1 with a 4 s timeout; Neon's free compute may need a moment to wake. */
async function dbOk(): Promise<boolean> {
  const sql = db();
  if (!sql) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([sql`select 1`, new Promise((_, reject) => (timer = setTimeout(() => reject(new Error("timeout")), 4000)))]);
    return true;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  const keys = [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_2].map((k) => (k ?? "").trim().replace(/^["']|["']$/g, "")).filter((k) => k.length > 0);
  const backup = backupProvider();
  const ai = keys.length > 0 || !!backup;
  const body: Record<string, unknown> = { ok: true, ai, db: await dbOk() };
  if (req.query?.keys === "1" && ai) {
    if (!keyCheck || Date.now() - keyCheck.at > 60000) {
      const model = (process.env.GEMINI_MODELS || DEFAULT_MODELS).split(",")[0].trim();
      const result: { key: number | string; ok: boolean; status: number; detail?: string }[] = await Promise.all(keys.map(async (k, i) => ({ key: i + 1, ...(await checkKey(k, model)) })));
      if (backup) {
        const r = await callBackup(backup, "Reply with the JSON {\"ok\":true}.", { ping: true }, 8000);
        result.push({ key: `backup (${backup.name}: ${r.ok ? r.model : backupModelLabel(backup)})`, ok: r.ok, status: r.ok ? 200 : r.status, ...(r.ok ? {} : { detail: r.detail }) });
      }
      keyCheck = { at: Date.now(), result };
    }
    body.keys = keyCheck.result;
  }
  res.status(200).json(body);
}
