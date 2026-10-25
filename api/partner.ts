// POST create a partner link · GET the partner-facing view by token (SPEC §16.9).
// The link stores only what that partner may see (their decision, plan, training, message), never the whole file.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { ID_RE, body, db, guarded, newId, send, tooLarge, writeLimited } from "./_db.js";

const Create = z.object({
  workspaceId: z.string().regex(ID_RE),
  appId: z.string().min(1).max(60),
  view: z.record(z.unknown()),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET") {
    const token = String(req.query.token ?? "");
    if (!ID_RE.test(token)) return send(res, 400, { ok: false, error: "That link isn't valid." });
    const rows = await guarded(res, () => db()!`select app_id, view, created_at from partner_links where token = ${token}`);
    if (rows === undefined) return;
    if (!rows.length) return send(res, 404, { ok: false, error: "This link has expired or doesn't exist." });
    const r = rows[0] as Record<string, unknown>;
    return send(res, 200, { ok: true, appId: r.app_id, view: r.view, createdAt: r.created_at });
  }
  if (req.method === "POST") {
    if (writeLimited(req)) return send(res, 429, { ok: false, error: "Too many requests; try again shortly." });
    const b = body(req);
    if (tooLarge(b)) return send(res, 413, { ok: false, error: "Too large." });
    const parsed = Create.safeParse(b);
    if (!parsed.success) return send(res, 400, { ok: false, error: "Invalid request." });
    const token = newId();
    const p = parsed.data;
    const ok = await guarded(res, async () => {
      const exists = await db()!`select 1 from workspaces where id = ${p.workspaceId}`;
      if (!exists.length) return false;
      await db()!`insert into partner_links (token, workspace_id, app_id, view) values (${token}, ${p.workspaceId}, ${p.appId}, ${JSON.stringify(p.view)}::jsonb)`;
      return true;
    });
    if (ok === undefined) return;
    if (!ok) return send(res, 404, { ok: false, error: "Save the workspace first." });
    return send(res, 201, { ok: true, token });
  }
  return send(res, 405, { ok: false, error: "Method not allowed." });
}
