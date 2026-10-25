import { useStore } from "../state/store";
import { PinBox } from "./PinBox";
import { STATUS_META, StatusIcon } from "./StatusChip";
import type { TerritoryResult } from "../engine/types";

export function TerritoryBoard() {
  const result = useStore((s) => s.result)!;
  const sorted = [...result.territories].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  return (
    <div className="h-full overflow-y-auto">
      <div className="px-4 lg:px-5 py-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-2 border-b border-rule bg-surface sticky top-0 z-10">
        <Legend />
      </div>
      <ul className="divide-y divide-[var(--rule)]">
        {sorted.map((t) => (
          <TerritoryRow key={t.id} t={t} />
        ))}
      </ul>
    </div>
  );
}

function Legend() {
  return (
    <>
      <span className="inline-flex items-center gap-1.5">
        <PinBox pin="560001" size="xs" color="var(--postal)" fill="rgba(198,40,40,0.08)" label="Example of an existing-store pin" /> Existing store
      </span>
      <span className="inline-flex items-center gap-1.5">
        <PinBox pin="560043" size="xs" color="var(--approved)" fill="rgba(47,122,85,0.10)" label="Example of an assigned pin" /> Assigned
      </span>
      <span className="inline-flex items-center gap-1.5">
        <PinBox pin="572101" size="xs" color="var(--ink)" striped label="Example of a contested pin" /> Contested
      </span>
      <span className="inline-flex items-center gap-1.5">
        <PinBox pin="560005" size="xs" color="var(--ink-2)" label="Example of a free pin" /> Free
      </span>
    </>
  );
}

function TerritoryRow({ t }: { t: TerritoryResult }) {
  const result = useStore((s) => s.result)!;
  const select = useStore((s) => s.select);
  const sockets = Math.max(t.openSlots, t.placed.length);
  return (
    <li className="px-4 lg:px-5 py-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="font-display text-lg font-semibold">{t.id}</h3>
        <span className="text-sm">{t.city ?? "Unknown city"}</span>
        <span className="text-sm text-ink-2">Tier {t.tier ?? "?"}</span>
        <span className="text-sm text-ink-2">{t.priority} priority</span>
        <span className="ml-auto text-sm text-ink-2 tabular">
          {t.placed.length} of {t.openSlots} slot{t.openSlots === 1 ? "" : "s"} filled
        </span>
      </div>

      <div className="mt-3 grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-x-8 gap-y-4">
        <div>
          <p className="text-xs text-ink-2 mb-1.5">Slots</p>
          {sockets === 0 ? (
            <p className="text-sm text-ink-2">No open slots in this territory right now.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: sockets }, (_, i) => {
                const id = t.placed[i];
                if (!id) {
                  return (
                    <span key={i} className="inline-flex items-center h-9 px-3 rounded-ctl border border-dashed border-[#A9B2C4] text-xs text-ink-2">
                      Open slot
                    </span>
                  );
                }
                const d = result.decisions[id];
                const M = STATUS_META[d.status];
                return (
                  <button
                    key={id}
                    onClick={() => select(id, { open: true, tab: "why" })}
                    className="inline-flex items-center gap-2 h-9 px-3 rounded-ctl text-sm font-medium"
                    style={{ background: M.tint, color: M.text, boxShadow: `inset 0 0 0 1px ${M.color}` }}
                    title={`${d.name}: ${d.status} on ${d.assignedPin}`}
                  >
                    <StatusIcon status={d.status} size={15} />
                    <span className="tabular">{id}</span>
                    <span className="hidden sm:inline text-ink-2 font-normal truncate max-w-[9rem]">{d.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <p className="text-xs text-ink-2 mb-1.5">Pin codes</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-3">
            {t.pins.map((p) => {
              const holder = p.appId ? result.decisions[p.appId] : null;
              const color =
                p.state === "existing" ? "var(--postal)" : p.state === "assigned" || (p.state === "contested" && holder) ? (holder ? STATUS_META[holder.status].text : "var(--ink)") : p.state === "contested" ? "var(--ink)" : "var(--ink-2)";
              const fill = p.state === "existing" ? "rgba(198,40,40,0.08)" : holder ? STATUS_META[holder.status].tint : undefined;
              const caption =
                p.state === "existing"
                  ? `Our store ${p.storeId}`
                  : holder
                    ? `${holder.appId}`
                    : p.contenders.length
                      ? `${p.contenders.length > 1 ? `${p.contenders.length} want it` : `${p.contenders[0]} asked`}`
                      : "Free";
              const label = `Pin ${p.pin}: ${p.state === "existing" ? `has our store ${p.storeId}` : holder ? `assigned to ${holder.appId}` : p.state === "contested" ? `contested by ${p.contenders.join(", ")}` : "free"}`;
              return (
                <li key={p.pin} className="flex flex-col items-start gap-1">
                  <button
                    onClick={() => holder && select(holder.appId, { open: true })}
                    disabled={!holder}
                    className="disabled:cursor-default"
                    aria-label={label}
                    title={label}
                  >
                    <PinBox pin={p.pin} size="sm" color={color} fill={fill} striped={p.state === "contested"} dashed={p.state === "free"} label={label} />
                  </button>
                  <span className={`text-[11px] leading-none ${p.state === "existing" ? "text-postal" : "text-ink-2"}`}>{caption}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {t.waitlist.length > 0 && (
        <div className="mt-4">
          <p className="text-xs text-ink-2 mb-1.5">Waitlist, in rank order</p>
          <ol className="flex flex-wrap gap-2">
            {t.waitlist.map((id, i) => {
              const d = result.decisions[id];
              return (
                <li key={id}>
                  <button
                    onClick={() => select(id, { open: true })}
                    className="inline-flex items-center gap-2 h-8 px-2.5 rounded-ctl border border-rule bg-surface text-sm hover:border-ink-2"
                  >
                    <span className="tabular text-ink-2">{i + 1}</span>
                    <span className="tabular font-medium">{id}</span>
                    <span className="text-ink-2 tabular">{d.score}</span>
                    {i === 0 && <span className="text-xs font-medium text-waitlist">Next in line</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </li>
  );
}
