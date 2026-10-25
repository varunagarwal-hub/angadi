// Write-behind persistence to Neon (SPEC §15). The browser stays the source of truth; nothing ever waits on this.
// Changes are queued in sessionStorage, sent in batches every 2 s, and retried with backoff (2 s, 5 s, 15 s, 60 s).
import { create } from "zustand";
import { APP_VERSION, DEFAULT_CONFIG, type EngineConfig } from "../engine/config";
import { applyUpdates, type StatusChange, type Update } from "../engine/updates";
import { EMPTY_OVERRIDES, type EngineInput, type Overrides } from "../engine/types";
import { useStore, type HistoryEntry } from "../state/store";

export type SyncStatus = "off" | "idle" | "saving" | "saved" | "paused";

export const useSync = create<{ status: SyncStatus; set: (s: SyncStatus) => void }>((set) => ({ status: "idle", set: (status) => set({ status }) }));

interface QueuedEvent {
  kind: string;
  message: string | null;
  payload: unknown;
  statusDiff: StatusChange[] | null;
  at: string;
}

const QUEUE_KEY = "angadi-sync-queue";
const BACKOFF = [2000, 5000, 15000, 60000];
let queue: QueuedEvent[] = loadQueue();
let failures = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let snapshotTimer: ReturnType<typeof setTimeout> | null = null;
let creating = false;
let started = false;
let loadingFromServer = false;

function loadQueue(): QueuedEvent[] {
  try {
    return JSON.parse(sessionStorage.getItem(QUEUE_KEY) ?? "[]");
  } catch {
    return [];
  }
}
function saveQueue() {
  try {
    sessionStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-500)));
  } catch {
    /* storage full or blocked: the queue still lives in memory */
  }
}

async function req(method: string, url: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> | null }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, { method, signal: ctrl.signal, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    let json: Record<string, unknown> | null = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, json };
  } catch {
    return { status: 0, json: null };
  } finally {
    clearTimeout(t);
  }
}

function setUrl(id: string | null) {
  try {
    const target = id ? `/w/${id}` : "/";
    const keep = location.search.includes("ai=off") ? "?ai=off" : "";
    if (location.pathname !== target) history.replaceState(null, "", target + keep);
  } catch {
    /* ignore */
  }
}

function schedule(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, ms);
}

function onFailure(status: number) {
  // 503 "not configured" means saving is switched off for this deployment; stop quietly.
  if (status === 503 && failures === 0 && !useStore.getState().workspaceId) {
    useSync.getState().set("off");
  } else {
    useSync.getState().set("paused");
  }
  const wait = BACKOFF[Math.min(failures, BACKOFF.length - 1)];
  failures += 1;
  schedule(wait);
}

function summary() {
  const r = useStore.getState().result;
  return r ? { total: r.appOrder.length, ...r.counts } : undefined;
}

async function ensureWorkspace(): Promise<string | null> {
  const s = useStore.getState();
  if (s.workspaceId) return s.workspaceId;
  if (!s.input || creating) return null;
  creating = true;
  try {
    const r = await req("POST", "/api/workspace", { fileName: s.fileName, appVersion: APP_VERSION, input: s.input, config: s.config, summary: summary() });
    if (r.status === 201 && typeof r.json?.id === "string") {
      useStore.getState().setWorkspaceId(r.json.id);
      setUrl(r.json.id);
      // Snapshot whatever changed before the workspace existed.
      scheduleSnapshot(0);
      const up = useStore.getState().uploadedAt;
      if (up) enqueue({ kind: "first_view", message: null, payload: { ms: Date.now() - up }, statusDiff: null, at: new Date().toISOString() });
      return r.json.id;
    }
    onFailure(r.status);
    return null;
  } finally {
    creating = false;
  }
}

async function flush() {
  timer = null;
  const id = await ensureWorkspace();
  if (!id) {
    if (useSync.getState().status !== "off" && !timer) schedule(BACKOFF[Math.min(failures, BACKOFF.length - 1)]);
    return;
  }
  if (!queue.length) {
    failures = 0;
    useSync.getState().set("saved");
    return;
  }
  useSync.getState().set("saving");
  const batch = queue.slice(0, 50);
  const r = await req("POST", "/api/events", { workspaceId: id, events: batch });
  if (r.status === 201) {
    queue = queue.slice(batch.length);
    saveQueue();
    failures = 0;
    if (queue.length) schedule(200);
    else useSync.getState().set("saved");
  } else if (r.status === 400 || r.status === 413) {
    // A bad batch would block the queue forever: drop it and carry on.
    queue = queue.slice(batch.length);
    saveQueue();
    schedule(200);
  } else {
    onFailure(r.status);
  }
}

function enqueue(e: QueuedEvent) {
  queue.push(e);
  saveQueue();
  if (!timer) schedule(2000);
}

function scheduleSnapshot(ms = 3000) {
  if (snapshotTimer) clearTimeout(snapshotTimer);
  snapshotTimer = setTimeout(async () => {
    const s = useStore.getState();
    if (!s.workspaceId) return;
    const r = await req("PATCH", "/api/workspace", { id: s.workspaceId, overrides: s.overrides, config: s.config, summary: summary() });
    if (r.status !== 200) {
      useSync.getState().set(r.status === 404 ? "paused" : "paused");
      scheduleSnapshot(BACKOFF[Math.min(failures, BACKOFF.length - 1)]);
    }
  }, ms);
}

function entryToEvent(h: HistoryEntry): QueuedEvent {
  return {
    kind: h.kind,
    message: h.message,
    payload: { entryId: h.id, updates: h.updates, config: h.configAfter ?? null },
    statusDiff: h.diff,
    at: h.at,
  };
}

/** Rebuild the change history from saved events, so Undo and the History drawer work after reopening a link. */
export function replayEvents(events: { kind: string; message: string | null; payload: unknown; status_diff: unknown; at: string }[], baseConfig: EngineConfig): HistoryEntry[] {
  const history: HistoryEntry[] = [];
  let overrides: Overrides = EMPTY_OVERRIDES;
  let config: EngineConfig = { ...DEFAULT_CONFIG, ...baseConfig };
  let n = 1;
  for (const e of events) {
    if (e.kind === "first_view" || e.kind === "action_done") continue;
    if (e.kind === "undo") {
      const last = history.pop();
      if (last) {
        overrides = last.before;
        if (last.configBefore) config = last.configBefore;
      }
      continue;
    }
    const p = (e.payload ?? {}) as { updates?: Update[]; config?: EngineConfig | null };
    const updates = Array.isArray(p.updates) ? p.updates : [];
    const before = overrides;
    let after = overrides;
    try {
      after = updates.length ? applyUpdates(overrides, updates, e.at) : overrides;
    } catch {
      after = overrides;
    }
    const configBefore = config;
    if (e.kind === "config" && p.config) config = { ...DEFAULT_CONFIG, ...p.config };
    history.push({
      id: n++,
      at: e.at,
      message: e.message ?? "",
      kind: e.kind,
      updates,
      before,
      after,
      configBefore: e.kind === "config" ? configBefore : undefined,
      configAfter: e.kind === "config" ? config : undefined,
      diff: (Array.isArray(e.status_diff) ? e.status_diff : []) as StatusChange[],
    });
    overrides = after;
  }
  return history;
}

/** Load /w/{id}: fetch the saved input and changes and re-run the engine locally. */
export async function openFromUrl(): Promise<void> {
  const m = location.pathname.match(/^\/w\/([A-Za-z0-9_-]{21})\/?$/);
  if (!m) return;
  const id = m[1];
  const s = useStore.getState();
  if (s.workspaceId === id && s.input && s.result) return; // same tab: already here
  loadingFromServer = true;
  useStore.setState({ phase: "processing", result: null });
  const r = await req("GET", `/api/workspace?id=${id}`);
  loadingFromServer = false;
  if (r.status === 200 && r.json?.ok) {
    const w = r.json.workspace as { id: string; fileName: string | null; input: EngineInput; config: EngineConfig; overrides: Overrides };
    const events = (r.json.events ?? []) as Parameters<typeof replayEvents>[0];
    const history = replayEvents(events, w.config);
    queue = [];
    saveQueue();
    useStore.getState().loadSaved({ id: w.id, fileName: w.fileName, input: w.input, config: w.config, overrides: { ...EMPTY_OVERRIDES, ...w.overrides }, history });
    useSync.getState().set("saved");
    return;
  }
  useStore.setState({
    phase: "error",
    fileName: null,
    error:
      r.status === 404
        ? { title: "This workspace link doesn't exist", message: "It may have been deleted, or the link was copied incompletely. You can start again with the same file." }
        : { title: "We couldn't open the saved copy right now", message: "The database didn't answer. Try again in a moment, or upload the file again; decisions are recalculated in your browser either way.", retry: true },
  });
}

export function startSync() {
  if (started) return;
  started = true;
  let prev = useStore.getState();
  useStore.subscribe((s) => {
    const p = prev;
    prev = s;
    if (loadingFromServer) return;
    // New upload: save it, and move the address to /w/{id}.
    if (s.input && s.input !== p.input && !s.workspaceId) {
      queue = [];
      saveQueue();
      failures = 0;
      schedule(0);
    }
    if (!s.input && p.input) setUrl(null);
    // History grew: log new entries. History shrank: an undo.
    if (s.input === p.input && s.history !== p.history) {
      if (s.history.length > p.history.length) {
        for (const h of s.history.slice(p.history.length)) enqueue(entryToEvent(h));
      } else if (s.history.length < p.history.length) {
        const undone = p.history[p.history.length - 1];
        enqueue({ kind: "undo", message: "Undo", payload: { undoneId: undone?.id ?? null }, statusDiff: null, at: new Date().toISOString() });
      }
    }
    if (s.input === p.input && (s.overrides !== p.overrides || s.config !== p.config)) scheduleSnapshot();
  });
  // Resume anything left from before a refresh.
  if (useStore.getState().input && (queue.length || !useStore.getState().workspaceId)) schedule(1000);
  else if (useStore.getState().workspaceId) setUrl(useStore.getState().workspaceId);
}

export async function deleteWorkspace(): Promise<boolean> {
  const id = useStore.getState().workspaceId;
  if (!id) return false;
  const r = await req("DELETE", `/api/workspace?id=${id}`);
  return r.status === 200;
}

/** Log a non-history event (e.g. an action ticked off). */
export function logEvent(kind: string, payload: unknown, message: string | null = null) {
  enqueue({ kind, message, payload, statusDiff: null, at: new Date().toISOString() });
}
