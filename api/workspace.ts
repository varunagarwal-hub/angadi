// POST create · GET load by id · PATCH save snapshot · DELETE remove (SPEC §15.1).
// There is deliberately no endpoint that lists workspaces.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { ID_RE, body, db, guarded, newId, send, tooLarge, writeLimited } from "./_db.js";

const Input = z.object({
  applications: z.array(z.unknown()).max(5000),
  territories: z.array(z.unknown()).max(1000),
  stores: z.array(z.unknown()).max(1000),
  exampleApplication: z.unknown().optional(),
  exampleTerritory: z.unknown().optional(),
});

const Create = z.object({
  fileName: z.string().max(300).nullable().optional(),
  appVersion: z.string().max(40).optional(),
  input: Input,
  config: z.record(z.unknown()),
  summary: z.record(z.unknown()).optional(),
});

const Patch = z.object({
  id: z.string().regex(ID_RE),
  overrides: z.record(z.unknown()),
  config: z.record(z.unknown()),
  summary: z.record(z.unknown()).optional(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET") {
    const id = String(req.query.id ?? "");
    if (!ID_RE.test(id)) return send(res, 400, { ok: false, error: "That workspace link isn't valid." });
    const out = await guarded(res, async () => {
      const sql = db()!;
      const rows = await sql`select id, file_name, app_version, input, config, overrides, created_at, updated_at from workspaces where id = ${id}`;
      if (!rows.length) return null;
      const events = await sql`select id, at, kind, message, payload, status_diff from events where workspace_id = ${id} order by at asc, id asc limit 2000`;
      return { w: rows[0], events };
    });
    if (out === undefined) return;
    if (out === null) return send(res, 404, { ok: false, error: "We couldn't find this workspace. It may have been deleted." });
    const w = out.w as Record<string, unknown>;
    return send(res, 200, {
      ok: true,
      workspace: { id: w.id, fileName: w.file_name, appVersion: w.app_version, input: w.input, config: w.config, overrides: w.overrides, createdAt: w.created_at, updatedAt: w.updated_at },
      events: out.events,
    });
  }

  if (req.method === "POST" || req.method === "PATCH" || req.method === "DELETE") {
    if (writeLimited(req)) return send(res, 429, { ok: false, error: "Too many saves; retrying shortly." });
  }

  if (req.method === "POST") {
    const b = body(req);
    if (tooLarge(b)) return send(res, 413, { ok: false, error: "This file is too large to save (over 2 MB)." });
    const parsed = Create.safeParse(b);
    if (!parsed.success) return send(res, 400, { ok: false, error: "Invalid workspace." });
    const id = newId();
    const p = parsed.data;
    const ok = await guarded(res, async () => {
      await db()!`insert into workspaces (id, file_name, app_version, input, config, summary)
        values (${id}, ${p.fileName ?? null}, ${p.appVersion ?? null}, ${JSON.stringify(p.input)}::jsonb, ${JSON.stringify(p.config)}::jsonb, ${p.summary ? JSON.stringify(p.summary) : null}::jsonb)`;
      return true;
    });
    if (!ok) return;
    return send(res, 201, { ok: true, id });
  }

  if (req.method === "PATCH") {
    const b = body(req);
    if (tooLarge(b)) return send(res, 413, { ok: false, error: "Too large to save." });
    const parsed = Patch.safeParse(b);
    if (!parsed.success) return send(res, 400, { ok: false, error: "Invalid snapshot." });
    const p = parsed.data;
    const found = await guarded(res, async () => {
      const rows = await db()!`update workspaces
        set overrides = ${JSON.stringify(p.overrides)}::jsonb, config = ${JSON.stringify(p.config)}::jsonb,
            summary = coalesce(${p.summary ? JSON.stringify(p.summary) : null}::jsonb, summary), updated_at = now()
        where id = ${p.id} returning id`;
      return rows.length > 0;
    });
    if (found === undefined) return;
    if (!found) return send(res, 404, { ok: false, error: "Workspace not found." });
    return send(res, 200, { ok: true });
  }

  if (req.method === "DELETE") {
    const id = String(req.query.id ?? "");
    if (!ID_RE.test(id)) return send(res, 400, { ok: false, error: "That workspace link isn't valid." });
    const done = await guarded(res, async () => {
      await db()!`delete from workspaces where id = ${id}`;
      return true;
    });
    if (!done) return;
    return send(res, 200, { ok: true });
  }

  return send(res, 405, { ok: false, error: "Method not allowed." });
}
