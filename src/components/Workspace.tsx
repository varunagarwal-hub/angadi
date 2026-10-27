import { useEffect, useState, type ReactNode } from "react";
import { List, Map as MapIcon, LayoutGrid, ListChecks, BarChart3, X, Rocket, Filter } from "lucide-react";
import { AcquisitionTab } from "./AcquisitionTab";
import { OnboardingBoard, useOnboardingFocus } from "./Onboarding";
import { useDesk } from "../desk/desk";
import { useStore, type CenterTab, type DossierTab } from "../state/store";
import { Header } from "./Header";
import { Queue } from "./Queue";
import { Dossier } from "./Dossier";
import { TerritoryBoard } from "./TerritoryBoard";
import { HistoryDrawer } from "./HistoryDrawer";
import { Sheet, Tabs, useMediaQuery } from "./ui";
import { StatusLegend } from "./StatusLegend";
import { Tour, tourSeen, useTour } from "./Tour";
import type { Decision } from "../engine/types";
import { useT } from "../i18n/ui";
import { LangSwitch } from "./LangSwitch";
import { ThemeButton } from "./Landing";

export interface WorkspaceSlots {
  map: ReactNode;
  actions?: ReactNode;
  pipeline?: ReactNode;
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
  const t = useT();
  const mobileTabs: ["queue" | CenterTab, string, typeof List][] = [
    ["queue", t("queue"), List],
    ["map", t("map"), MapIcon],
    ["acquisition", t("acquisition"), Filter],
    ["territories", t("territoriesTab"), LayoutGrid],
    ...(slots.actions ? ([["actions", t("actions"), ListChecks]] as ["queue" | CenterTab, string, typeof List][]) : []),
    ...(slots.pipeline ? ([["pipeline", t("pipeline"), BarChart3]] as ["queue" | CenterTab, string, typeof List][]) : []),
    ["onboarding", t("onboarding"), Rocket],
  ];
  const focus = useOnboardingFocus((s) => s.key);
  const deskCount = useDesk((s) => s.partners.length);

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

  const centerTabs: { id: CenterTab; label: string; badge?: number }[] = [
    { id: "map", label: t("map") },
    { id: "acquisition", label: t("acquisition") },
    { id: "territories", label: t("territoriesTab") },
    ...(slots.actions ? [{ id: "actions" as CenterTab, label: t("actions") }] : []),
    ...(slots.pipeline ? [{ id: "pipeline" as CenterTab, label: t("pipeline") }] : []),
    { id: "onboarding" as CenterTab, label: t("onboarding"), badge: deskCount || undefined },
  ];
  const center = (tab: CenterTab) =>
    tab === "map" ? slots.map : tab === "acquisition" ? <AcquisitionTab /> : tab === "actions" ? slots.actions : tab === "pipeline" ? slots.pipeline : tab === "onboarding" ? <OnboardingBoard key={focus ?? "all"} focus={focus} /> : <TerritoryBoard />;

  const header = <Header onSettings={() => setSettingsOpen(true)} onExport={slots.onExport} onHelp={() => setHelpOpen(true)} />;
  // First visit: start the tour once the processing moment is over.
  useEffect(() => {
    if (tourSeen()) return;
    const t = setTimeout(() => useTour.getState().start(), 600);
    return () => clearTimeout(t);
  }, []);

  const overlays = (
    <>
      <Tour />
      <HistoryDrawer onUndo={slots.onUndo} />
      <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="How we decide" width="w-[min(100vw,640px)]">
        {slots.settings ?? <p className="p-5 text-sm text-ink-2">Settings are being prepared.</p>}
      </Sheet>
      <Sheet open={helpOpen} onClose={() => setHelpOpen(false)} title={t("guide")}>
        <div className="px-5 pt-4 flex items-center justify-between gap-3">
          <span className="text-sm text-ink-2">{t("language")}</span>
          <span className="flex items-center gap-1.5">
            <LangSwitch />
            <ThemeButton />
          </span>
        </div>
        <StatusLegend
          onTour={() => {
            setHelpOpen(false);
            setTimeout(() => useTour.getState().start(), 50);
          }}
        />
      </Sheet>
    </>
  );

  if (mobile) {
    return (
      <div className="h-[100dvh] flex flex-col bg-paper">
        {header}
        {slots.banners}
        <main className="flex-1 min-h-0 bg-surface" data-tour="center">
          <div key={mobileTab} className="h-full rise-in">{mobileTab === "queue" ? <Queue /> : center(mobileTab)}</div>
        </main>
        <div className="border-t border-rule bg-surface" data-tour="command">{slots.commandBar}</div>
        <nav className="grid border-t border-rule bg-surface" style={{ gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))` }} aria-label="Views">
          {mobileTabs.map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setMobileTab(id)}
              aria-current={mobileTab === id}
              className={`h-14 min-w-0 flex flex-col items-center justify-center gap-0.5 text-[10px] leading-tight ${mobileTab === id ? "text-ink font-semibold" : "text-ink-2"}`}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="max-w-full truncate px-0.5">{label}</span>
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
      <div className={`flex-1 min-h-0 grid grid-rows-[minmax(0,1fr)] ${desktop ? "grid-cols-[360px_minmax(0,1fr)_460px]" : "grid-cols-[minmax(0,1fr)_400px] lg:grid-cols-[minmax(0,1fr)_420px]"}`}>
        {desktop && (
          <aside className="min-h-0 border-r border-rule bg-surface">
            <Queue />
          </aside>
        )}
        <section className="min-h-0 flex flex-col" aria-label="Map and territories" data-tour="center">
          <div className="flex items-center gap-2 px-3 border-b border-rule bg-surface">
            {!desktop && (
              <button className="btn-ghost px-2 shrink-0" onClick={() => setQueueOpen(true)} aria-label="Open the applications queue" title="Applications queue">
                <List size={17} aria-hidden="true" /> <span className="hidden min-[900px]:inline">{t("queue")}</span>
              </button>
            )}
            <Tabs tabs={centerTabs} value={centerTab} onChange={setCenterTab} label="Views" size={desktop ? "md" : "sm"} />
          </div>
          <div key={centerTab} className="flex-1 min-h-0 rise-in">{center(centerTab)}</div>
        </section>
        <aside className="min-h-0 border-l border-rule" data-tour="dossier">
          <Dossier extraTabs={slots.dossierTabs} />
        </aside>
      </div>
      <div className="border-t border-rule bg-surface" data-tour="command">{slots.commandBar}</div>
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
