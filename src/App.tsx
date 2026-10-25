import { Component, useState, type ReactNode } from "react";
import { Landing } from "./components/Landing";
import { Processing } from "./components/Processing";
import { ErrorScreen } from "./components/ErrorScreen";
import { Banner, Workspace } from "./components/Workspace";
import { useStore } from "./state/store";
import { MapView } from "./components/MapView";
import { MessageTab, PlanTab, TrainingTab } from "./components/PlanTabs";

export default function App() {
  return (
    <ErrorBoundary>
      <Main />
    </ErrorBoundary>
  );
}

function Main() {
  const phase = useStore((s) => s.phase);
  const error = useStore((s) => s.error);
  const fileName = useStore((s) => s.fileName);
  const loadFile = useStore((s) => s.loadFile);
  const reset = useStore((s) => s.reset);
  const result = useStore((s) => s.result);
  const [busy, setBusy] = useState(false);

  async function onSample() {
    setBusy(true);
    try {
      const res = await fetch("/sample_applications.xlsx");
      loadFile(await res.arrayBuffer(), "sample_applications.xlsx");
    } catch {
      useStore.setState({ phase: "error", error: { title: "We couldn't load the sample file", message: "Check your connection and try again, or upload your own file." } });
    } finally {
      setBusy(false);
    }
  }

  if (phase === "error" && error) return <ErrorScreen error={error} fileName={fileName} onReset={reset} onSample={onSample} />;
  if (phase === "processing" && result) return <Processing />;
  if (phase === "workspace" && result) return <WorkspaceScreen />;
  return <Landing onFile={(buf, name) => loadFile(buf, name)} onSample={onSample} busy={busy} />;
}

function WorkspaceScreen() {
  const input = useStore((s) => s.input)!;
  const overrides = useStore((s) => s.overrides);
  const dismissed = useStore((s) => s.exampleBannerDismissed);
  const dismiss = useStore((s) => s.dismissExampleBanner);
  const apply = useStore((s) => s.apply);
  const undo = useStore((s) => s.undo);
  const ex = input.exampleApplication;

  const banners =
    ex && !dismissed ? (
      <Banner onClose={dismiss}>
        {overrides.includeExample ? (
          <>
            We included the template's example row ({ex.id} {ex.name}).{" "}
            <button className="underline font-medium" onClick={() => apply([{ kind: "include_example", value: false }], "Exclude the template's example row")}>
              Skip it again
            </button>
          </>
        ) : (
          <>
            We skipped the template's example row ({ex.id} {ex.name}).{" "}
            <button className="underline font-medium" onClick={() => apply([{ kind: "include_example", value: true }], "Include the template's example row")}>
              Include it
            </button>
          </>
        )}
      </Banner>
    ) : null;

  return (
    <Workspace
      map={<MapView />}
      dossierTabs={{ plan: (d) => <PlanTab d={d} />, training: (d) => <TrainingTab d={d} />, message: (d) => <MessageTab d={d} /> }}
      commandBar={<CommandBarStub />}
      onExport={() => alert("Export arrives in Phase 8.")}
      onUndo={() => undo()}
      banners={banners}
    />
  );
}

function CommandBarStub() {
  return (
    <div className="px-4 lg:px-5 py-2.5 flex items-center gap-3">
      <span className="hidden sm:inline text-xs text-ink-2 border border-rule rounded px-1.5 py-0.5">Ctrl K</span>
      <input
        id="command-input"
        disabled
        placeholder="Ask about a decision or tell me something new (coming soon)"
        className="flex-1 h-10 px-3 rounded-ctl border border-rule bg-paper text-sm placeholder:text-ink-2"
      />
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
