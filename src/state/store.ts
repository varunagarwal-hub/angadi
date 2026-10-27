import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DEFAULT_CONFIG, type EngineConfig } from "../engine/config";
import { todayIST } from "../engine/dates";
import { runEngine, toEngineInput } from "../engine/run";
import { computeStability } from "../engine/sensitivity";
import { EMPTY_OVERRIDES, ParseError, type AiSignal, type EngineInput, type EngineResult, type Overrides, type SkippedRow, type Status } from "../engine/types";
import { applyUpdates, diffResults, type StatusChange, type Update } from "../engine/updates";
import { CONFIRM_REASON, alreadyConfirmed, buildTasks, fromOtherUploads, randomId, useDesk, withDesk, type ConfirmedPartner, type DeskContext } from "../desk/desk";

export type ContactVia = "WhatsApp" | "Email" | "Copied message" | "Partner link";
export type Phase = "landing" | "processing" | "workspace" | "error";
export type CenterTab = "map" | "acquisition" | "territories" | "actions" | "pipeline" | "onboarding";
export type DossierTab = "why" | "next" | "money" | "plan" | "training" | "message" | "data";

export interface HistoryEntry {
  id: number;
  at: string;
  message: string;
  kind: string;
  updates: Update[];
  before: Overrides;
  after: Overrides;
  configBefore?: EngineConfig;
  configAfter?: EngineConfig;
  diff: StatusChange[];
}

export interface AppError {
  title: string;
  message: string;
  found?: string[];
  missing?: string[];
  sheet?: string;
  technical?: string;
  /** Show a "Try again" button that reloads the page. */
  retry?: boolean;
}

interface State {
  phase: Phase;
  fileName: string | null;
  input: EngineInput | null;
  fileNotes: string[];
  skipped: SkippedRow[];
  storesSource: "file" | "builtin";
  overrides: Overrides;
  config: EngineConfig;
  today: string;
  ai: Record<string, AiSignal>;
  result: EngineResult | null;
  error: AppError | null;
  history: HistoryEntry[];
  selectedId: string | null;
  centerTab: CenterTab;
  dossierTab: DossierTab;
  dossierOpen: boolean;
  search: string;
  statusFilter: Status[];
  /** Queue filter set from the file health report: a label and the matching application IDs. */
  idFilter: { label: string; ids: string[] } | null;
  healthDismissed: boolean;
  /** Today's actions ticked off (by action ID). */
  actionsDone: Record<string, boolean>;
  /** Pre-opening checklist ticks, per application (SPEC §16.11). */
  readiness: Record<string, Record<string, boolean>>;
  /** Best training-check score per application and module. */
  quiz: Record<string, Record<string, number>>;
  /** A message another part of the UI wants the command bar to send (e.g. Compare). */
  pendingAsk: string | null;
  highlight: { ids: string[]; at: number } | null;
  historyOpen: boolean;
  exampleBannerDismissed: boolean;
  /** Set once per upload; the processing moment plays only then. */
  playIntro: boolean;
  /** Unguessable ID of the saved copy in Neon (null until saved, or if saving is off). */
  workspaceId: string | null;
  /** When the current file was uploaded (ms), for the time-to-first-decision metric. */
  uploadedAt: number | null;
  /** Identifies this upload on the desk, so its own confirmed partners aren't treated as earlier stores. */
  uploadId: string | null;
  /** Partner link token per application, so the shared checklist stays in sync. */
  partnerLinks: Record<string, string>;
  setPartnerLink: (appId: string, token: string) => void;
  /** First time the team reached out to each applicant from the app (WhatsApp, email, copied message or partner link). */
  contacts: Record<string, { at: string; via: ContactVia }>;
  recordContact: (appId: string, via: ContactVia) => void;
  /** Set the readiness ticks for one application (used when the partner's ticks arrive). */
  setReadiness: (appId: string, ticks: Record<string, boolean>) => void;
  /** Rows of this file that are partners confirmed earlier (not decided again). */
  carriedOut: { appId: string; name: string; code: string; at: string }[];

  loadFile: (buf: ArrayBuffer | Uint8Array, name: string) => Promise<void>;
  finishProcessing: () => void;
  reset: () => void;
  select: (id: string | null, opts?: { open?: boolean; tab?: DossierTab }) => void;
  setCenterTab: (t: CenterTab) => void;
  setDossierTab: (t: DossierTab) => void;
  setDossierOpen: (v: boolean) => void;
  setSearch: (s: string) => void;
  toggleStatus: (s: Status) => void;
  clearFilters: () => void;
  setIdFilter: (f: { label: string; ids: string[] } | null) => void;
  dismissHealth: () => void;
  toggleAction: (id: string) => void;
  toggleReadiness: (appId: string, key: string) => void;
  setQuiz: (appId: string, module: string, score: number) => void;
  ask: (message: string | null) => void;
  setHistoryOpen: (v: boolean) => void;
  dismissExampleBanner: () => void;
  apply: (updates: Update[], message: string, kind?: string) => { diff: StatusChange[]; result: EngineResult } | null;
  preview: (updates: Update[]) => { diff: StatusChange[]; result: EngineResult } | null;
  setConfig: (cfg: EngineConfig, message: string) => StatusChange[];
  undo: () => { entry: HistoryEntry; diff: StatusChange[] } | null;
  setAi: (ai: Record<string, AiSignal>) => void;
  setWorkspaceId: (id: string | null) => void;
  /** Lock an Approved or Conditional decision and start tracking the partner's onboarding on the desk. */
  confirm: (appId: string) => ConfirmedPartner | null;
  /** Remove a confirmation made in this upload (and the decision lock that came with it). */
  unconfirm: (appId: string) => void;
  recompute: () => void;
  loadSaved: (w: { id: string; fileName: string | null; input: EngineInput; config: EngineConfig; overrides: Overrides; history: HistoryEntry[] }) => void;
}

// Which upload is open, for the desk (kept outside the store so `compute` can read it during hydration).
const deskCtx: DeskContext = { uploadId: null, workspaceId: null };
let carriedOutNow: State["carriedOut"] = [];

function compute(rawInput: EngineInput, overrides: Overrides, config: EngineConfig, today: string, ai: Record<string, AiSignal>, stability = true): EngineResult {
  const desk = useDesk.getState();
  const adj = withDesk(rawInput, desk.partners, deskCtx, desk.slotsAlreadyCounted);
  const input = adj.input;
  const opts = { today, config, overrides, ai };
  const result = runEngine(input, opts);
  result.desk = { stores: adj.stores, slotNotes: adj.slotNotes, skipped: carriedOutNow };
  if (stability) {
    try {
      result.stability = computeStability(input, opts, result);
    } catch (e) {
      console.error(e);
    }
  }
  return result;
}

function crashError(e: unknown): AppError {
  return {
    title: "Something went wrong while deciding",
    message: "The rules engine hit a problem it couldn't recover from. Your file is fine; try loading it again, or use the sample file.",
    technical: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
  };
}

let historySeq = 1;

// Hydration from sessionStorage runs while the store is still being created, before `useStore` exists,
// so the rehydrate hook writes through the store's own setter captured here.
let setDuringHydrate: ((p: Partial<State>) => void) | null = null;

export const useStore = create<State>()(
  persist(
    (set, get) => (setDuringHydrate = set, {
      phase: "landing",
      fileName: null,
      input: null,
      fileNotes: [],
      skipped: [],
      storesSource: "file",
      overrides: EMPTY_OVERRIDES,
      config: DEFAULT_CONFIG,
      today: todayIST(),
      ai: {},
      result: null,
      error: null,
      history: [],
      selectedId: null,
      centerTab: "map",
      dossierTab: "why",
      dossierOpen: false,
      search: "",
      statusFilter: [],
      idFilter: null,
      healthDismissed: false,
      actionsDone: {},
      readiness: {},
      quiz: {},
      pendingAsk: null,
      highlight: null,
      historyOpen: false,
      exampleBannerDismissed: false,
      playIntro: false,
      workspaceId: null,
      uploadedAt: null,
      uploadId: null,
      carriedOut: [],
      partnerLinks: {},
      contacts: {},
      recordContact: (appId, via) =>
        set((s) => (s.contacts[appId] || !s.result?.applications[appId] ? s : { contacts: { ...s.contacts, [appId]: { at: new Date().toISOString(), via } } })),
      setPartnerLink: (appId, token) => {
        get().recordContact(appId, "Partner link");
        set((s) => ({ partnerLinks: { ...s.partnerLinks, [appId]: token } }));
        const s = get();
        const p = useDesk.getState().partners.find((x) => x.appId === appId && (x.uploadId === s.uploadId || (!!s.workspaceId && x.workspaceId === s.workspaceId)));
        if (p) useDesk.getState().setPartnerToken(p.key, token);
      },
      setReadiness: (appId, ticks) => set((s) => ({ readiness: { ...s.readiness, [appId]: ticks } })),

      loadFile: async (buf, name) => {
        try {
          // The Excel reader is large, so it's loaded only when a file is chosen.
          const { parseWorkbook } = await import("../engine/parse");
          const wb = parseWorkbook(buf);
          const uploadId = randomId();
          deskCtx.uploadId = uploadId;
          deskCtx.workspaceId = null;
          // Partners already confirmed in an earlier upload are not decided again; their pins are taken instead.
          const again = alreadyConfirmed(wb.applications, useDesk.getState().partners, deskCtx);
          carriedOutNow = [...again].map(([appId, p]) => ({ appId, name: p.name, code: p.code, at: p.confirmedAt }));
          const input = toEngineInput({ ...wb, applications: wb.applications.filter((a) => !again.has(a.id)) });
          const today = todayIST();
          const result = compute(input, EMPTY_OVERRIDES, DEFAULT_CONFIG, today, {});
          const first = result.appOrder.find((id) => result.decisions[id].status === "On hold") ?? result.appOrder[0] ?? null;
          set({
            phase: "processing",
            playIntro: true,
            fileName: name,
            input,
            fileNotes: wb.notes,
            skipped: wb.skipped,
            storesSource: wb.storesSource,
            overrides: EMPTY_OVERRIDES,
            config: DEFAULT_CONFIG,
            today,
            ai: {},
            result,
            error: null,
            history: [],
            selectedId: first,
            dossierTab: "why",
            dossierOpen: false,
            search: "",
            statusFilter: [],
            exampleBannerDismissed: false,
            healthDismissed: false,
            idFilter: null,
            actionsDone: {},
            contacts: {},
            readiness: {},
            quiz: {},
            workspaceId: null,
            uploadedAt: Date.now(),
            uploadId,
            carriedOut: carriedOutNow,
            partnerLinks: {},
          });
        } catch (e) {
          if (e instanceof ParseError) {
            set({
              phase: "error",
              fileName: name,
              error: {
                title: e.detail.kind === "missing_columns" ? "Some columns are missing" : e.detail.kind === "no_rows" ? "No applications found" : "We couldn't read this file",
                message: e.message,
                found: e.detail.found,
                missing: e.detail.missing,
                sheet: e.detail.sheet,
              },
            });
          } else {
            console.error(e);
            set({ phase: "error", fileName: name, error: crashError(e) });
          }
        }
      },

      finishProcessing: () => set({ phase: "workspace", playIntro: false }),

      reset: () =>
        set({
          phase: "landing",
          fileName: null,
          input: null,
          result: null,
          error: null,
          history: [],
          overrides: EMPTY_OVERRIDES,
          ai: {},
          selectedId: null,
          fileNotes: [],
          skipped: [],
          workspaceId: null,
        }),

      select: (id, opts) =>
        set((s) => ({
          selectedId: id,
          dossierOpen: opts?.open ?? (id ? true : s.dossierOpen),
          dossierTab: opts?.tab ?? s.dossierTab,
        })),
      setCenterTab: (t) => set({ centerTab: t }),
      setDossierTab: (t) => set({ dossierTab: t }),
      setDossierOpen: (v) => set({ dossierOpen: v }),
      setSearch: (s) => set({ search: s }),
      toggleStatus: (st) =>
        set((s) => ({ statusFilter: s.statusFilter.includes(st) ? s.statusFilter.filter((x) => x !== st) : [...s.statusFilter, st] })),
      clearFilters: () => set({ search: "", statusFilter: [], idFilter: null }),
      setIdFilter: (f) => set({ idFilter: f, statusFilter: [], search: "" }),
      dismissHealth: () => set({ healthDismissed: true }),
      toggleAction: (id) => set((s) => ({ actionsDone: { ...s.actionsDone, [id]: !s.actionsDone[id] } })),
      toggleReadiness: (appId, key) =>
        set((s) => ({ readiness: { ...s.readiness, [appId]: { ...(s.readiness[appId] ?? {}), [key]: !s.readiness[appId]?.[key] } } })),
      setQuiz: (appId, module, score) =>
        set((s) => ({ quiz: { ...s.quiz, [appId]: { ...(s.quiz[appId] ?? {}), [module]: Math.max(score, s.quiz[appId]?.[module] ?? 0) } } })),
      ask: (message) => set({ pendingAsk: message }),
      setHistoryOpen: (v) => set({ historyOpen: v }),
      dismissExampleBanner: () => set({ exampleBannerDismissed: true }),

      apply: (updates, message, kind) => {
        const s = get();
        if (!s.input || !s.result) return null;
        try {
          const after = applyUpdates(s.overrides, updates, new Date().toISOString());
          const result = compute(s.input, after, s.config, s.today, s.ai);
          const diff = diffResults(s.result, result);
          const entry: HistoryEntry = {
            id: historySeq++,
            at: new Date().toISOString(),
            message: message.slice(0, 1000),
            kind: kind ?? updates[0]?.kind ?? "update",
            updates,
            before: s.overrides,
            after,
            diff,
          };
          set({ overrides: after, result, history: [...s.history, entry], highlight: { ids: diff.map((d) => d.appId), at: Date.now() } });
          return { diff, result };
        } catch (e) {
          console.error(e);
          return null;
        }
      },

      preview: (updates) => {
        const s = get();
        if (!s.input || !s.result) return null;
        try {
          const after = applyUpdates(s.overrides, updates);
          const result = compute(s.input, after, s.config, s.today, s.ai, false);
          return { diff: diffResults(s.result, result), result };
        } catch (e) {
          console.error(e);
          return null;
        }
      },

      setConfig: (cfg, message) => {
        const s = get();
        if (!s.input || !s.result) return [];
        const result = compute(s.input, s.overrides, cfg, s.today, s.ai);
        const diff = diffResults(s.result, result);
        const entry: HistoryEntry = {
          id: historySeq++,
          at: new Date().toISOString(),
          message,
          kind: "config",
          updates: [],
          before: s.overrides,
          after: s.overrides,
          configBefore: s.config,
          configAfter: cfg,
          diff,
        };
        set({ config: cfg, result, history: [...s.history, entry], highlight: { ids: diff.map((d) => d.appId), at: Date.now() } });
        return diff;
      },

      undo: () => {
        const s = get();
        const last = s.history[s.history.length - 1];
        if (!last || !s.input || !s.result) return null;
        const config = last.configBefore ?? s.config;
        // Undoing a confirmation also takes the partner off the desk.
        if (last.kind === "confirm") {
          for (const u of last.updates) {
            if (u.kind !== "override") continue;
            const p = useDesk.getState().partners.find((x) => x.appId === u.appId && x.uploadId === s.uploadId);
            if (p) useDesk.getState().unconfirm(p.key);
          }
        }
        const result = compute(s.input, last.before, config, s.today, s.ai);
        const diff = diffResults(s.result, result);
        set({ overrides: last.before, config, result, history: s.history.slice(0, -1), highlight: { ids: diff.map((d) => d.appId), at: Date.now() } });
        return { entry: last, diff };
      },

      setWorkspaceId: (id) => {
        deskCtx.workspaceId = id;
        // Confirmations made before the workspace was saved learn its ID, so a /w/ link knows they belong here.
        if (id) {
          const d = useDesk.getState();
          if (d.partners.some((p) => p.uploadId === deskCtx.uploadId && !p.workspaceId))
            d.replace({ ...d, partners: d.partners.map((p) => (p.uploadId === deskCtx.uploadId && !p.workspaceId ? { ...p, workspaceId: id } : p)), updatedAt: new Date().toISOString() });
        }
        set({ workspaceId: id });
      },

      confirm: (appId) => {
        const s = get();
        const d = s.result?.decisions[appId];
        const a = s.result?.applications[appId];
        if (!d || !a || (d.status !== "Approved" && d.status !== "Conditional") || !d.assignedPin || !s.uploadId) return null;
        const done = useDesk.getState().partners.find((p) => p.uploadId === s.uploadId && p.appId === appId);
        if (done) return done;
        const r = get().apply(
          [{ kind: "override", appId, status: d.status, reason: CONFIRM_REASON, pin: d.assignedPin }],
          `Confirm ${appId} (${d.name}): ${d.status} on pin ${d.assignedPin}`,
          "confirm",
        );
        const d2 = r?.result.decisions[appId] ?? d;
        return useDesk.getState().confirm({
          appId,
          name: d2.name,
          city: a.city ?? null,
          pin: d2.assignedPin ?? d.assignedPin,
          territoryId: d2.territoryId,
          status: d2.status === "Conditional" ? "Conditional" : "Approved",
          language: a.language ?? null,
          openingDate: d2.plan?.openingDate ?? null,
          sourceFile: s.fileName,
          uploadId: s.uploadId,
          workspaceId: s.workspaceId,
          tasks: buildTasks(d2),
          planMonthlyLakh: d2.payback?.monthlyRevenueLakh ?? null,
          partnerToken: s.partnerLinks[appId],
        });
      },

      unconfirm: (appId) => {
        const s = get();
        const p = useDesk.getState().partners.find((x) => x.appId === appId && (x.uploadId === s.uploadId || (!!s.workspaceId && x.workspaceId === s.workspaceId)));
        if (p) useDesk.getState().unconfirm(p.key);
        if (s.overrides.decisions[appId]?.reason.startsWith("Confirmed for onboarding"))
          get().apply([{ kind: "clear_override", appId }], `Undo the confirmation of ${appId}`, "unconfirm");
      },

      recompute: () => {
        const s = get();
        if (!s.input || !s.result) return;
        try {
          set({ result: compute(s.input, s.overrides, s.config, s.today, s.ai) });
        } catch (e) {
          console.error(e);
        }
      },

      loadSaved: (w) => {
        try {
          const config = { ...DEFAULT_CONFIG, ...w.config };
          const today = get().today;
          deskCtx.uploadId = `w:${w.id}`;
          deskCtx.workspaceId = w.id;
          carriedOutNow = [];
          const result = compute(w.input, w.overrides, config, today, {});
          if (w.history.length) historySeq = Math.max(historySeq, ...w.history.map((h) => h.id)) + 1;
          const first = result.appOrder.find((id) => result.decisions[id].status === "On hold") ?? result.appOrder[0] ?? null;
          set({
            phase: "workspace",
            playIntro: false,
            fileName: w.fileName,
            input: w.input,
            fileNotes: [],
            skipped: [],
            overrides: w.overrides,
            config,
            ai: {},
            result,
            error: null,
            history: w.history,
            selectedId: first,
            workspaceId: w.id,
            uploadedAt: null,
            uploadId: `w:${w.id}`,
            carriedOut: [],
            contacts: {},
          });
        } catch (e) {
          console.error(e);
          set({ phase: "error", error: crashError(e) });
        }
      },

      setAi: (ai) => {
        const s = get();
        if (!s.input) return;
        try {
          const result = compute(s.input, s.overrides, s.config, s.today, ai);
          set({ ai, result });
        } catch (e) {
          console.error(e);
        }
      },
    }),
    {
      name: "namma-angadi-workspace",
      version: 1,
      storage: createJSONStorage(() => {
        try {
          return sessionStorage;
        } catch {
          return undefined as unknown as Storage;
        }
      }),
      partialize: (s) => ({
        phase: s.phase === "processing" ? "workspace" : s.phase === "error" ? "landing" : s.phase,
        fileName: s.fileName,
        input: s.input,
        fileNotes: s.fileNotes,
        skipped: s.skipped,
        storesSource: s.storesSource,
        overrides: s.overrides,
        config: s.config,
        today: s.today,
        ai: s.ai,
        history: s.history,
        selectedId: s.selectedId,
        centerTab: s.centerTab,
        exampleBannerDismissed: s.exampleBannerDismissed,
        healthDismissed: s.healthDismissed,
        actionsDone: s.actionsDone,
        readiness: s.readiness,
        quiz: s.quiz,
        workspaceId: s.workspaceId,
        uploadId: s.uploadId,
        carriedOut: s.carriedOut,
        partnerLinks: s.partnerLinks,
        contacts: s.contacts,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        if (state.history.length) historySeq = Math.max(...state.history.map((h) => h.id)) + 1;
        deskCtx.uploadId = state.uploadId ?? null;
        deskCtx.workspaceId = state.workspaceId ?? null;
        carriedOutNow = state.carriedOut ?? [];
        if (state.input && state.phase === "workspace") {
          try {
            const result = compute(state.input, state.overrides, state.config, state.today, state.ai);
            setDuringHydrate!({ result });
          } catch (e) {
            console.error(e);
            setDuringHydrate!({ phase: "error", error: crashError(e) });
          }
        } else if (state.phase === "workspace") {
          setDuringHydrate!({ phase: "landing" });
        }
      },
    },
  ),
);

/** Applications in the queue after search and status filters, in file order. */
export function filteredIds(result: EngineResult, search: string, statusFilter: Status[], idFilter: { ids: string[] } | null = null): string[] {
  const q = search.trim().toLowerCase();
  const only = idFilter ? new Set(idFilter.ids) : null;
  return result.appOrder.filter((id) => {
    if (only && !only.has(id)) return false;
    const d = result.decisions[id];
    if (statusFilter.length && !statusFilter.includes(d.status)) return false;
    if (!q) return true;
    const a = result.applications[id];
    return [id, a.name ?? "", a.pin ?? "", a.city ?? "", d.territoryId ?? "", d.assignedPin ?? ""].some((v) => v.toLowerCase().includes(q));
  });
}

// When the desk changes in a way that affects this upload (a partner from another upload removed, or the
// slot setting changed), decide again so the pins and slots are right.
let deskSignature = "";
function signature() {
  const d = useDesk.getState();
  return JSON.stringify([d.slotsAlreadyCounted, fromOtherUploads(d.partners, deskCtx).map((p) => p.code + p.pin)]);
}
deskSignature = signature();
useDesk.subscribe(() => {
  const sig = signature();
  if (sig === deskSignature) return;
  deskSignature = sig;
  useStore.getState().recompute();
});
