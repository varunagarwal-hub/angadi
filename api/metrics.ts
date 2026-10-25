// Pilot metrics (SPEC §16.13): aggregate counts only, never names or IDs.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { db, guarded, send } from "./_db.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return send(res, 405, { ok: false, error: "Method not allowed." });
  const out = await guarded(res, async () => {
    const sql = db()!;
    const [w] = await sql`select count(*)::int as workspaces,
        coalesce(sum(jsonb_array_length(coalesce(input->'applications', '[]'::jsonb))), 0)::int as applications
      from workspaces`;
    const kinds = await sql`select kind, count(*)::int as n from events group by kind order by n desc`;
    const [o] = await sql`select count(distinct (workspace_id, payload->'updates'->0->>'appId'))::int as overridden from events where kind = 'override'`;
    const [h] = await sql`select count(*)::int as n from events, jsonb_array_elements(coalesce(status_diff, '[]'::jsonb)) e
      where e->>'from' = 'On hold' and e->>'to' not in ('On hold', 'Withdrawn')`;
    const [u] = await sql`select coalesce(avg(n), 0)::float as avg from (
        select w.id, count(e.id) as n from workspaces w left join events e on e.workspace_id = w.id and e.kind <> 'config' group by w.id) t`;
    const [t] = await sql`select percentile_cont(0.5) within group (order by (payload->>'ms')::float) as ms from events where kind = 'first_view'`;
    return { w, kinds, o, h, u, t };
  });
  if (!out) return;
  const apps = Number(out.w.applications) || 0;
  const overridden = Number(out.o.overridden) || 0;
  return send(res, 200, {
    ok: true,
    workspaces: out.w.workspaces,
    applicationsProcessed: apps,
    decidedAutomaticallyPct: apps ? Math.round(((apps - overridden) / apps) * 1000) / 10 : null,
    overrideRatePct: apps ? Math.round((overridden / apps) * 1000) / 10 : null,
    holdsResolvedByUpdates: out.h.n,
    avgUpdatesPerWorkspace: Math.round(Number(out.u.avg) * 10) / 10,
    medianSecondsToFirstDecisionView: out.t.ms !== null && out.t.ms !== undefined ? Math.round(Number(out.t.ms) / 100) / 10 : null,
    eventsByKind: out.kinds,
  });
}
