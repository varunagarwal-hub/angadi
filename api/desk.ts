// The desk: partners the team has confirmed, kept across uploads (see src/desk/desk.ts).
// GET ?id= loads it · PUT {id, data} saves it (upsert, last write wins by updatedAt). No listing endpoint.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { ID_RE, body, db, guarded, send, tooLarge, writeLimited } from "./_db.js";

const Put = z.object({
  id: z.string().regex(ID_RE),
  data: z.object({
    partners: z.array(z.record(z.unknown())).max(2000),
    slotsAlreadyCounted: z.boolean(),
    updatedAt: z.string().max(40),
  }),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET") {
    const id = String(req.query.id ?? "");
    if (!ID_RE.test(id)) return send(res, 400, { ok: false, error: "That desk link isn't valid." });
    const row = await guarded(res, async () => {
      const rows = await db()!`select data from desks where id = ${id}`;
      return rows[0] ?? null;
    });
    if (row === undefined) return;
    if (row === null) return send(res, 404, { ok: false, error: "No saved desk yet." });
    return send(res, 200, { ok: true, data: (row as { data: unknown }).data });
  }

  if (req.method === "PUT") {
    if (writeLimited(req)) return send(res, 429, { ok: false, error: "Too many saves; retrying shortly." });
    const b = body(req);
    if (tooLarge(b)) return send(res, 413, { ok: false, error: "The desk is too large to save." });
    const parsed = Put.safeParse(b);
    if (!parsed.success) return send(res, 400, { ok: false, error: "Invalid desk." });
    const { id, data } = parsed.data;
    const ok = await guarded(res, async () => {
      await db()!`insert into desks (id, data, updated_at) values (${id}, ${JSON.stringify(data)}::jsonb, now())
        on conflict (id) do update set data = excluded.data, updated_at = now()
        where coalesce(desks.data->>'updatedAt', '') <= ${data.updatedAt}`;
      return true;
    });
    if (!ok) return;
    return send(res, 200, { ok: true });
  }

  return send(res, 405, { ok: false, error: "Method not allowed." });
}
