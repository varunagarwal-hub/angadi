import { useEffect, useState, type ReactNode } from "react";
import { List, Map as MapIcon, LayoutGrid, X } from "lucide-react";
import { useStore, type CenterTab, type DossierTab } from "../state/store";
import { Header } from "./Header";
import { Queue } from "./Queue";
import { Dossier } from "./Dossier";
import { TerritoryBoard } from "./TerritoryBoard";
import { HistoryDrawer } from "./HistoryDrawer";
import { Sheet, Tabs, useMediaQuery } from "./ui";
import { StatusLegend } from "./StatusLegend";
import type { Decision } from "../engine/types";

export interface WorkspaceSlots {
  map: ReactNode;
  actions?: ReactNode;
  commandBar: ReactNode;
  dossierTabs?: Partial<Record<DossierTab, (d: Decision) => ReactNode>>;
  settings?: ReactNode;
  onExport: () => void;
  onUndo: () => void;
  banners?: ReactNode;
}

export function Workspace(slots: WorkspaceSlots) {
  const desktop = useMediaQuery("(min-width: 1280px)");
  const mobile = useMediaQuery("(max-width: 767px)");
  const centerTab = useStore((s) => s.centerTab);
  const setCenterTab = useStore((s) => s.setCenterTab);
  const dossierOpen = useStore((s) => s.dossierOpen);
  const setDossierOpen = useStore((s) => s.setDossierOpen);
  const [queueOpen, setQueueOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<"queue" | CenterTab>("queue");

  // Global shortcuts: Ctrl/⌘K focuses the command bar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("command-input")?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const centerTabs: { id: CenterTab; label: string }[] = [
    { id: "map", label: "Map" },
    { id: "territories", label: "Territories" },
    ...(slots.actions ? [{ id: "actions" as CenterTab, label: "Today's actions" }] : []),
  ];
  const center = (tab: CenterTab) => (tab === "map" ? slots.map : tab === "actions" ? slots.actions : <TerritoryBoard />);

  const header = <Header onSettings={() => setSettingsOpen(true)} onExport={slots.onExport} onHelp={() => setHelpOpen(true)} />;
  const overlays = (
    <>
      <HistoryDrawer onUndo={slots.onUndo} />
      <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="How we decide" width="w-[min(100vw,640px)]">
        {slots.settings ?? <p className="p-5 text-sm text-ink-2">Settings are being prepared.</p>}
      </Sheet>
      <Sheet open={helpOpen} onClose={() => setHelpOpen(false)} title="What the decisions mean">
        <StatusLegend />
      </Sheet>
    </>
  );

  if (mobile) {
    return (
      <div className="h-[100dvh] flex flex-col bg-paper">
        {header}
        {slots.banners}
        <main className="flex-1 min-h-0 bg-surface">{mobileTab === "queue" ? <Queue /> : center(mobileTab)}</main>
        <div className="border-t border-rule bg-surface">{slots.commandBar}</div>
        <nav className="grid grid-cols-3 border-t border-rule bg-surface" aria-label="Views">
          {(
            [
              ["queue", "Queue", List],
              ["map", "Map", MapIcon],
              ["territories", "Territories", LayoutGrid],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setMobileTab(id)}
              aria-current={mobileTab === id}
              className={`h-14 flex flex-col items-center justify-center gap-0.5 text-xs ${mobileTab === id ? "text-ink font-semibold" : "text-ink-2"}`}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <Sheet open={dossierOpen} onClose={() => setDossierOpen(false)} title="Decision" side="full">
          <Dossier extraTabs={slots.dossierTabs} />
        </Sheet>
        {overlays}
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-paper">
      <a href="#dossier" className="sr-only focus:not-sr-only focus:absolute focus:z-[3000] focus:top-2 focus:left-2 focus:bg-surface focus:px-3 focus:py-2 focus:rounded-ctl focus:border focus:border-ink">
        Skip to the decision
      </a>
      {header}
      {slots.banners}
      <div className={`flex-1 min-h-0 grid grid-rows-[minmax(0,1fr)] ${desktop ? "grid-cols-[360px_minmax(0,1fr)_460px]" : "grid-cols-[minmax(0,1fr)_420px]"}`}>
        {desktop && (
          <aside className="min-h-0 border-r border-rule bg-surface">
            <Queue />
          </aside>
        )}
        <section className="min-h-0 flex flex-col" aria-label="Map and territories">
          <div className="flex items-center gap-2 px-3 border-b border-rule bg-surface">
            {!desktop && (
              <button className="btn-ghost px-2.5" onClick={() => setQueueOpen(true)} aria-label="Open the applications queue">
                <List size={17} aria-hidden="true" /> Queue
              </button>
            )}
            <Tabs tabs={centerTabs} value={centerTab} onChange={setCenterTab} label="Views" />
          </div>
          <div className="flex-1 min-h-0">{center(centerTab)}</div>
        </section>
        <aside className="min-h-0 border-l border-rule">
          <Dossier extraTabs={slots.dossierTabs} />
        </aside>
      </div>
      <div className="border-t border-rule bg-surface">{slots.commandBar}</div>
      {!desktop && (
        <Sheet open={queueOpen} onClose={() => setQueueOpen(false)} title="Applications" side="left" width="w-[min(100vw,380px)]">
          <Queue onOpen={() => setQueueOpen(false)} />
        </Sheet>
      )}
      {overlays}
    </div>
  );
}

export function Banner({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 lg:px-5 py-2 bg-[#1B2A4A08] border-b border-rule text-sm">
      <div className="flex-1 min-w-0">{children}</div>
      {onClose && (
        <button className="p-1 text-ink-2 hover:text-ink" onClick={onClose} aria-label="Dismiss">
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
