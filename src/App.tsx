import { Component, useEffect, useState, type ReactNode } from "react";
import { Landing } from "./components/Landing";
import { Processing } from "./components/Processing";
import { ErrorScreen } from "./components/ErrorScreen";
import { Workspace } from "./components/Workspace";
import { useStore } from "./state/store";
import { lazy, Suspense } from "react";
import { CommandBar } from "./components/CommandBar";
import { Settings } from "./components/Settings";
import { HealthPanel } from "./components/HealthPanel";
import { DeskBanner } from "./components/Onboarding";
import { startDeskSync, useDesk } from "./desk/desk";
import { onChecksChanged, pollChecks } from "./partner/checks";
import { READINESS } from "./i18n/templates";
import { ActionsTab } from "./components/ActionsTab";
import { PipelineTab } from "./components/PipelineTab";
import { acquisitionFrom } from "./components/AcquisitionTab";
import { PartnerView } from "./pages/PartnerView";
import { aiAvailable, checkHealth } from "./ai/client";
import { enrich } from "./ai/bridge";
import { openFromUrl, startSync } from "./persist/sync";
import { Wordmark } from "./components/Wordmark";
import { Loader2 } from "lucide-react";

// Start write-behind saving and open /w/{id} links once, before the first render.
startSync();
void openFromUrl();
void startDeskSync();
import { MessageTab, PlanTab, TrainingTab } from "./components/PlanTabs";

export default function App() {
  return (
    <ErrorBoundary>
      <Main />
    </ErrorBoundary>
  );
}

function Main() {
  // Partner pages (/p/{token}) are a separate, read-only view.
  const partner = location.pathname.match(/^\/p\/([A-Za-z0-9_-]{21})\/?$/);
  if (partner) return <PartnerView token={partner[1]} />;
  return <DeskApp />;
}

function DeskApp() {
  const phase = useStore((s) => s.phase);
  const error = useStore((s) => s.error);
  const fileName = useStore((s) => s.fileName);
  const loadFile = useStore((s) => s.loadFile);
  const reset = useStore((s) => s.reset);
  const result = useStore((s) => s.result);
  const [busy, setBusy] = useState(false);

  // Keep partner-link checklists in sync both ways: the partner's ticks update this workspace and the desk log.
  useEffect(() => {
    const off = onChecksChanged((token, before, after) => {
      const s = useStore.getState();
      const appId = Object.keys(s.partnerLinks).find((id) => s.partnerLinks[id] === token);
      if (appId) s.setReadiness(appId, Object.fromEntries(Object.entries(after).map(([k, v]) => [k, v.done])));
      if (!before) return; // first load: nothing new to log
      const p = useDesk.getState().partners.find((x) => x.partnerToken === token);
      if (!p) return;
      for (const [k, v] of Object.entries(after)) {
        if (v.by !== "partner" || before[k]?.at === v.at) continue;
        const label = READINESS.find((r) => r.key === k)?.text.en ?? k;
        useDesk.getState().addLog(p.key, `The partner ${v.done ? "ticked" : "unticked"} "${label}" on their page`);
      }
    });
    const stop = pollChecks(() => [...Object.values(useStore.getState().partnerLinks), ...useDesk.getState().partners.map((x) => x.partnerToken ?? "").filter(Boolean)]);
    return () => {
      off();
      stop();
    };
  }, []);

  // Fetch the Excel reader in the background once the page is idle, so the first upload is instant.
  useEffect(() => {
    const t = setTimeout(() => void import("./engine/parse"), 1500);
    return () => clearTimeout(t);
  }, []);

  async function onSample() {
    setBusy(true);
    try {
      const res = await fetch("/sample_applications.xlsx");
      await loadFile(await res.arrayBuffer(), "sample_applications.xlsx");
    } catch {
      useStore.setState({ phase: "error", error: { title: "We couldn't load the sample file", message: "Check your connection and try again, or upload your own file." } });
    } finally {
      setBusy(false);
    }
  }

  if (phase === "error" && error) return <ErrorScreen error={error} fileName={fileName} onReset={reset} onSample={onSample} />;
  if (phase === "processing" && result) return <Processing />;
  if (phase === "processing" && !result) return <OpeningSaved />;
  if (phase === "workspace" && result) return <WorkspaceScreen />;
  return (
    <Landing
      onFile={async (buf, name) => {
        setBusy(true);
        try {
          await loadFile(buf, name);
        } finally {
          setBusy(false);
        }
      }}
      onSample={onSample}
      busy={busy}
    />
  );
}

// The map library and the Excel exporter load only when needed, to keep the first load small on phones.
const MapView = lazy(() => import("./components/MapView").then((m) => ({ default: m.MapView })));

function WorkspaceScreen() {
  const input = useStore((s) => s.input)!;
  const overrides = useStore((s) => s.overrides);
  const apply = useStore((s) => s.apply);
  const undo = useStore((s) => s.undo);
  const ex = input.exampleApplication;
  const setAi = useStore((s) => s.setAi);

  // Check whether AI is available, then run one batched enrichment for this upload (never blocks the UI).
  useEffect(() => {
    let cancelled = false;
    checkHealth().then(async () => {
      const s = useStore.getState();
      if (cancelled || !aiAvailable() || !s.input || Object.keys(s.ai).length) return;
      const signals = await enrich([...s.input.applications, ...s.overrides.addedApps]);
      if (!cancelled && signals) setAi(signals);
    });
    return () => {
      cancelled = true;
    };
  }, [input, setAi]);

  // The template's example row is mentioned inside the file health strip, so there's one strip, not two.
  const exampleNote = ex ? (
    overrides.includeExample ? (
      <>
        {" "}
        The template's example row ({ex.id}) is included.{" "}
        <button className="underline" onClick={() => apply([{ kind: "include_example", value: false }], "Exclude the template's example row")}>
          Skip it
        </button>
        .
      </>
    ) : (
      <>
        {" "}
        We skipped the template's example row ({ex.id} {ex.name}).{" "}
        <button className="underline" onClick={() => apply([{ kind: "include_example", value: true }], "Include the template's example row")}>
          Include it
        </button>
        .
      </>
    )
  ) : null;
  const banners = (
    <>
      <DeskBanner />
      <HealthPanel exampleNote={exampleNote} />
    </>
  );

  return (
    <Workspace
      map={
        <Suspense fallback={<div className="h-full flex items-center justify-center text-sm text-ink-2">Loading the map…</div>}>
          <MapView />
        </Suspense>
      }
      dossierTabs={{ plan: (d) => <PlanTab d={d} />, training: (d) => <TrainingTab d={d} />, message: (d) => <MessageTab d={d} /> }}
      commandBar={<CommandBar />}
      onExport={() => {
        const s = useStore.getState();
        if (s.result) void import("./export/exportXlsx").then((m) => m.downloadWorkbook(s.result!, s.history, s.fileName, acquisitionFrom(s, useDesk.getState().partners)));
      }}
      settings={<Settings />}
      actions={<ActionsTab />}
      pipeline={<PipelineTab />}
      onUndo={() => undo()}
      banners={banners}
    />
  );
}

function OpeningSaved() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center" role="status">
      <Wordmark />
      <p className="inline-flex items-center gap-2 text-ink-2">
        <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Opening the saved workspace…
      </p>
    </div>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    if (this.state.error) {
      return (
        <ErrorScreen
          error={{
            title: "Something went wrong on this screen",
            message: "Your work in this tab is saved. Reload the page to continue, or start again with a new file.",
            technical: `${this.state.error.name}: ${this.state.error.message}`,
          }}
          fileName={null}
          onReset={() => {
            useStore.getState().reset();
            this.setState({ error: null });
          }}
          onSample={() => location.reload()}
        />
      );
    }
    return this.props.children;
  }
}
