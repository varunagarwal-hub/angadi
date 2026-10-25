// POST append change-log events (batched by the browser) · GET list for a workspace.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { ID_RE, body, db, guarded, send, tooLarge, writeLimited } from "./_db.js";

const Event = z.object({
  kind: z.string().min(1).max(40),
  message: z.string().max(1000).nullable().optional(),
  payload: z.unknown(),
  statusDiff: z.array(z.object({ appId: z.string().max(60), from: z.string().max(20), to: z.string().max(20) }).passthrough()).max(2000).nullable().optional(),
  at: z.string().max(40).optional(),
});

const Append = z.object({ workspaceId: z.string().regex(ID_RE), events: z.array(Event).min(1).max(50) });

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET") {
    const id = String(req.query.workspaceId ?? "");
    if (!ID_RE.test(id)) return send(res, 400, { ok: false, error: "Invalid workspace." });
    const rows = await guarded(res, () => db()!`select id, at, kind, message, payload, status_diff from events where workspace_id = ${id} order by at asc, id asc limit 2000`);
    if (rows === undefined) return;
    return send(res, 200, { ok: true, events: rows });
  }
  if (req.method === "POST") {
    if (writeLimited(req)) return send(res, 429, { ok: false, error: "Too many saves; retrying shortly." });
    const b = body(req);
    if (tooLarge(b)) return send(res, 413, { ok: false, error: "Too large to save." });
    const parsed = Append.safeParse(b);
    if (!parsed.success) return send(res, 400, { ok: false, error: "Invalid events." });
    const { workspaceId, events } = parsed.data;
    const ok = await guarded(res, async () => {
      const sql = db()!;
      const exists = await sql`select 1 from workspaces where id = ${workspaceId}`;
      if (!exists.length) return false;
      for (const e of events) {
        const at = e.at && !Number.isNaN(Date.parse(e.at)) ? e.at : new Date().toISOString();
        await sql`insert into events (workspace_id, at, kind, message, payload, status_diff)
          values (${workspaceId}, ${at}, ${e.kind}, ${e.message ? e.message.slice(0, 1000) : null}, ${JSON.stringify(e.payload ?? null)}::jsonb, ${e.statusDiff ? JSON.stringify(e.statusDiff) : null}::jsonb)`;
      }
      await sql`update workspaces set updated_at = now() where id = ${workspaceId}`;
      return true;
    });
    if (ok === undefined) return;
    if (!ok) return send(res, 404, { ok: false, error: "Workspace not found." });
    return send(res, 201, { ok: true, saved: events.length });
  }
  return send(res, 405, { ok: false, error: "Method not allowed." });
}
