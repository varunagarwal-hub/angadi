import { useEffect, useMemo, useRef } from "react";
import { Search, X } from "lucide-react";
import { filteredIds, useStore } from "../state/store";
import { StatusIcon } from "./StatusChip";
import { Chip } from "./ui";
import type { Decision } from "../engine/types";

/** One short line per decision for the queue (the dossier has the full explanation). */
function queueLine(d: Decision): string {
  switch (d.status) {
    case "Approved":
      return `${d.territoryId}, pin ${d.assignedPin}${d.manager ? ", decided by a manager" : ""}`;
    case "Conditional":
      return `${d.territoryId}, pin ${d.assignedPin}. ${d.conditions.length} condition${d.conditions.length === 1 ? "" : "s"} to meet${d.relocated ? ", needs a new space" : ""}`;
    case "On hold":
      return d.reasons[0]?.text ?? "Needs details before we can decide";
    case "Waitlisted":
      if (d.waitReason === "OUTSIDE_TERRITORY") return "Pin is outside our expansion areas";
      if (d.waitReason === "NO_SLOTS") return `No open slots in ${d.territoryId}${d.nextInLine ? "; first in line" : ""}`;
      if (d.waitReason === "SITE_BLOCKED") return "Space is on one of our stores' pins";
      if (d.waitReason === "PIN_TAKEN") return "Their pin went to a higher-ranked applicant";
      return d.nextInLine ? `Next in line for ${d.territoryId}` : `#${d.rank ?? "?"} of ${d.rankOf ?? "?"} for ${d.territoryId}`;
    case "Declined":
      return d.reasons[0]?.text ?? "Declined";
  }
}

export function Queue({ onOpen }: { onOpen?: (id: string) => void }) {
  const result = useStore((s) => s.result)!;
  const search = useStore((s) => s.search);
  const setSearch = useStore((s) => s.setSearch);
  const statusFilter = useStore((s) => s.statusFilter);
  const idFilter = useStore((s) => s.idFilter);
  const clearFilters = useStore((s) => s.clearFilters);
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const highlight = useStore((s) => s.highlight);
  const ids = useMemo(() => filteredIds(result, search, statusFilter, idFilter), [result, search, statusFilter, idFilter]);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!selectedId) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(selectedId)}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  function onKey(e: React.KeyboardEvent) {
    if (!ids.length) return;
    const i = selectedId ? ids.indexOf(selectedId) : -1;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = e.key === "ArrowDown" ? Math.min(ids.length - 1, i + 1) : Math.max(0, i - 1);
      select(ids[n], { open: false });
      listRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(ids[n])}"]`)?.focus();
    } else if (e.key === "Enter" && selectedId) {
      e.preventDefault();
      select(selectedId, { open: true });
      onOpen?.(selectedId);
    }
  }

  const recent = highlight && Date.now() - highlight.at < 4000 ? new Set(highlight.ids) : null;

  return (
    <section className="flex flex-col min-h-0 h-full" aria-label="Applications">
      <div className="p-3 border-b border-rule space-y-2">
        <label className="relative block">
          <span className="sr-only">Search applications</span>
          <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-2" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, pin or territory"
            className="w-full h-9 pl-8 pr-8 rounded-ctl border border-rule bg-surface text-sm placeholder:text-[#8A95AB] focus:outline-none focus:border-ink"
          />
          {search && (
            <button className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-ink-2" onClick={() => setSearch("")} aria-label="Clear search">
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </label>
        <p className="text-xs text-ink-2">
          {ids.length} of {result.appOrder.length} shown{statusFilter.length ? `, filtered to ${statusFilter.join(", ").toLowerCase()}` : ""}
          {idFilter ? `, showing ${idFilter.label.toLowerCase()}` : ""}
          {(statusFilter.length > 0 || search || idFilter) && (
            <button className="ml-2 underline text-ink" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </p>
      </div>
      {ids.length === 0 ? (
        <div className="p-6 text-sm text-ink-2">
          No applications match this filter.{" "}
          <button className="underline text-ink" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <ul ref={listRef} className="flex-1 min-h-0 overflow-y-auto" aria-label="Applications queue" onKeyDown={onKey}>
          {ids.map((id) => {
            const d = result.decisions[id];
            const a = result.applications[id];
            const sel = id === selectedId;
            const line = d.aiSummary ?? queueLine(d);
            return (
              <li key={id}>
                <button
                  data-id={id}
                  aria-current={sel ? "true" : undefined}
                  tabIndex={sel || (!selectedId && id === ids[0]) ? 0 : -1}
                  onClick={() => {
                    select(id, { open: true });
                    onOpen?.(id);
                  }}
                  className={`w-full text-left grid grid-cols-[18px_1fr_auto] gap-x-2.5 px-3 py-2.5 border-b border-rule transition-colors ${
                    sel ? "bg-[#1B2A4A0A] shadow-[inset_3px_0_0_var(--ink)]" : "hover:bg-[#1B2A4A05]"
                  } ${recent?.has(id) ? "animate-[flash_2.4s_ease-out]" : ""}`}
                >
                  <span className="pt-0.5">
                    <StatusIcon status={d.status} />
                    <span className="sr-only">{d.status}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2 min-w-0">
                      <span className="font-medium truncate">{a.name ?? "Unnamed applicant"}</span>
                      <span className="text-xs text-ink-2 tabular shrink-0">{id}</span>
                    </span>
                    <span className="block text-xs text-ink-2 mt-0.5 line-clamp-2">{line}</span>
                    {(d.manager || result.stability?.[id]?.closeCall || result.stability?.[id]?.stable === false) && (
                      <span className="mt-1 flex flex-wrap gap-1">
                        {d.manager && <Chip>Decided by manager</Chip>}
                        {result.stability?.[id]?.closeCall && <Chip tone="warn">Close call</Chip>}
                        {result.stability?.[id]?.stable === false && <Chip tone="warn">Sensitive</Chip>}
                      </span>
                    )}
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-semibold tabular">{d.score}</span>
                    <span className="block text-xs text-ink-2 tabular">{d.assignedPin ?? a.pin ?? "no pin"}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="hidden lg:block px-3 py-2 border-t border-rule text-xs text-ink-2">Use ↑ and ↓ to move, Enter to open.</p>
    </section>
  );
}
