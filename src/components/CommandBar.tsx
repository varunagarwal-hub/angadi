import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, CornerDownLeft, Loader2, Sparkles, Undo2, ChevronDown, ChevronUp, MessageSquareText, Info, AlertTriangle, Eye, Check } from "lucide-react";
import { useStore } from "../state/store";
import { parseMessage, type Intent } from "../engine/intent";
import { respond, suggestions, type Card } from "../commands/respond";
import { aiIntents, aiProse } from "../ai/bridge";
import { aiAvailable, useAi } from "../ai/client";
import { StatusChange } from "./StatusChange";
import { VoiceButton } from "./VoiceButton";
import { useT } from "../i18n/ui";

export function CommandBar() {
  const result = useStore((s) => s.result)!;
  const select = useStore((s) => s.select);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [cards, setCards] = useState<Card[]>([]);
  const [open, setOpen] = useState(false);
  const aiStatus = useAi((s) => s.status);
  const inputRef = useRef<HTMLInputElement>(null);
  const chips = useMemo(() => suggestions(result), [result]);
  const t = useT();

  async function send(raw: string) {
    const message = raw.trim().slice(0, 1000);
    if (!message || busy) return;
    setBusy(true);
    setText("");
    try {
      const s = useStore.getState();
      const r = s.result!;
      let { intents, confidence } = parseMessage(message, r);
      let source: Card["source"] = "rules";
      if (confidence === "low" && aiAvailable()) {
        const ai = await aiIntents(message, r);
        if (ai) {
          intents = ai;
          source = "ai";
        }
      }
      const card = respond(message, intents, { result: r, config: s.config, apply: s.apply, preview: s.preview, undo: s.undo });
      card.source = source;
      setCards((c) => [card, ...c].slice(0, 12));
      setOpen(true);
      const first = card.openIds?.[0];
      if (first && useStore.getState().result?.decisions[first]) select(first, { open: false });
      // Optional two-sentence AI summary for explanations, grounded in the decision data.
      if (intents.length === 1 && intents[0].kind === "explain" && aiAvailable()) {
        const appId = (intents[0] as Extract<Intent, { kind: "explain" }>).appId;
        const d = useStore.getState().result?.decisions[appId];
        if (d) {
          aiProse(d, useStore.getState().result!).then((prose) => {
            if (prose) setCards((cs) => cs.map((x) => (x.id === card.id ? { ...x, prose } : x)));
          });
        }
      }
    } catch (e) {
      console.error(e);
      setCards((c) => [
        { id: Date.now(), message, tone: "error", title: "Something went wrong", paragraphs: ["That message couldn't be handled. Nothing was changed."], source: "rules" },
        ...c,
      ]);
      setOpen(true);
    } finally {
      setBusy(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }

  // Other parts of the UI (e.g. Compare in the competition table) can ask a question here.
  const pendingAsk = useStore((s) => s.pendingAsk);
  useEffect(() => {
    if (!pendingAsk) return;
    useStore.getState().ask(null);
    void send(pendingAsk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAsk]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Esc closes the answer unless a sheet (settings, history, dossier) is open on top.
      if (e.key === "Escape" && open && !document.querySelector('[aria-modal="true"]')) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Clicking anywhere outside the answer (or the bar) tucks it away; "Last answer" brings it back.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || (t as Element).closest?.('[aria-modal="true"]')) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const latest = cards[0];
  return (
    <div className="relative" ref={rootRef}>
      {open && latest && (
        <div
          className="answer-bubble absolute z-[700] bottom-[calc(100%+10px)] left-3 right-3 md:right-auto md:left-[84px] xl:left-[376px] md:w-[min(520px,calc(100vw-120px))] xl:w-[min(560px,calc(100vw-880px))] max-h-[min(56vh,540px)] flex flex-col rounded-[16px] border border-rule bg-surface shadow-[0_24px_60px_-20px_rgba(10,15,26,0.45)]"
          role="region"
          aria-label="Answer"
          aria-live="polite"
        >
          <div className="flex items-center gap-2 px-4 pt-3 pb-2 border-b border-rule shrink-0">
            <span className="w-6 h-6 rounded-full bg-ink text-white flex items-center justify-center shrink-0" aria-hidden="true">
              <Sparkles size={13} />
            </span>
            <p className="flex-1 min-w-0 text-xs text-ink-2 truncate">
              {t("youAsked")}: “{latest.message}”
            </p>
            <button className="p-1 text-ink-2 hover:text-ink shrink-0" onClick={() => setOpen(false)} aria-label="Minimise answer" title="Minimise (Esc)">
              <ChevronDown size={16} aria-hidden="true" />
            </button>
          </div>
          <div key={latest.message + cards.length} className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 rise-in">
            <CardView card={latest} onSend={send} />
            {cards.length > 1 && <Earlier cards={cards.slice(1)} />}
          </div>
          <span className="absolute -bottom-[7px] left-8 w-3 h-3 rotate-45 bg-surface border-r border-b border-rule" aria-hidden="true" />
        </div>
      )}
      <form
        className="px-4 lg:px-5 py-2.5 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <span className="hidden md:inline text-[11px] text-ink-2 border border-rule rounded px-1.5 py-0.5 shrink-0" aria-hidden="true">
          Ctrl K
        </span>
        <label className="sr-only" htmlFor="command-input">
          {t("askPlaceholder")}
        </label>
        <div className={`ask-glow relative flex-1 min-w-0 rounded-full p-[1.5px] ${busy ? "is-busy" : ""}`}>
          <Sparkles size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 z-[1] ${busy ? "text-waitlist animate-pulse" : "text-ink-2"}`} aria-hidden="true" />
          <input
          id="command-input"
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 1000))}
          onFocus={() => cards.length && setOpen(true)}
          placeholder={busy ? "" : t("askPlaceholder")}
          autoComplete="off"
            className="relative w-full h-10 pl-9 pr-3 rounded-full bg-paper text-[15px] placeholder:text-[#8A95AB] focus:outline-none focus:bg-surface"
          />
        </div>
        {cards.length > 0 && !open && (
          <button
            type="button"
            className="shrink-0 inline-flex items-center gap-1.5 h-9 pl-2.5 pr-3 rounded-full border border-rule bg-surface text-sm text-ink-2 hover:text-ink hover:border-ink-2 rise-in"
            onClick={() => setOpen(true)}
            aria-label="Show the last answer"
          >
            <MessageSquareText size={15} aria-hidden="true" /> <span className="hidden sm:inline">Last answer</span>
          </button>
        )}
        <VoiceButton
          disabled={busy}
          onInterim={(t) => setText(t)}
          onText={(t) => {
            setText(t);
            void send(t);
          }}
          choose={(alts) => alts.find((a) => /APP[-\s]?\d/i.test(a) || parseMessage(a, result).intents[0]?.kind !== "unknown") ?? alts[0]}
        />
        <button type="submit" className="btn-primary w-10 px-0 shrink-0 rounded-full transition-transform active:scale-95" disabled={busy || !text.trim()} aria-label={t("send")}>
          {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <ArrowUp size={17} aria-hidden="true" />}
        </button>
      </form>
      <div className="px-4 lg:px-5 pb-2.5 -mt-0.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {aiStatus === "off" && (
          <span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-ink-2 bg-[#1B2A4A0A] rounded-ctl px-2 h-6" title="Answers come from the rules engine. Messy phrasing may need rewording.">
            <span className="sm:hidden">Rules only</span>
            <span className="hidden sm:inline">{t("aiOffline")}</span>
          </span>
        )}
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => send(c)} disabled={busy} className="shrink-0 h-7 px-2.5 rounded-full border border-rule text-[13px] text-ink-2 hover:text-ink hover:border-ink-2 hover:-translate-y-px transition-all bg-surface">
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

const TONE_ICON = {
  answer: Info,
  update: Check,
  preview: Eye,
  error: AlertTriangle,
  clarify: Info,
};

function CardView({ card, onSend }: { card: Card; onSend: (m: string) => void }) {
  const select = useStore((s) => s.select);
  const apply = useStore((s) => s.apply);
  const history = useStore((s) => s.history);
  const result = useStore((s) => s.result)!;
  const [applied, setApplied] = useState(false);
  const Icon = TONE_ICON[card.tone];
  const canUndo = card.undo && history.length > 0 && history[history.length - 1].message === card.message;
  return (
    <div className="mt-2">
      <div className="flex items-start gap-2">
        <Icon size={18} className={`mt-1 shrink-0 ${card.tone === "error" ? "text-declined" : card.tone === "update" ? "text-approved" : card.tone === "preview" ? "text-waitlist" : "text-ink-2"}`} aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold leading-snug">{card.title}</h3>
      </div>
      <div className="mt-2 space-y-2 text-[15px] max-w-[72ch]">
        {card.prose && (
          <p className="flex gap-2 text-ink-2 italic">
            <Sparkles size={14} className="mt-1 shrink-0 text-waitlist" aria-hidden="true" />
            <span>{card.prose}</span>
          </p>
        )}
        {card.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {card.bullets && card.bullets.length > 0 && (
        <div className="mt-3">
          {card.bulletsTitle && <p className="text-sm font-semibold mb-1">{card.bulletsTitle}</p>}
          <ul className="space-y-1.5 text-sm">
            {card.bullets.map((b, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-ink-2" aria-hidden="true">
                  –
                </span>
                {b.appId && result.decisions[b.appId] ? (
                  <button className="text-left hover:underline" onClick={() => select(b.appId!, { open: true, tab: "why" })}>
                    {b.text}
                  </button>
                ) : (
                  <span>{b.text}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {card.table && (
        <div className="mt-3 overflow-x-auto">
          <table className="text-sm min-w-[360px]">
            <thead>
              <tr className="text-left text-xs text-ink-2 border-b border-rule">
                {card.table.headers.map((h, i) => (
                  <th key={i} className="font-medium py-1.5 pr-6">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {card.table.rows.map((row, i) => (
                <tr key={i} className="border-b border-rule last:border-b-0">
                  {row.map((c, j) => (
                    <td key={j} className={`py-1.5 pr-6 ${j === 0 ? "text-ink-2" : "tabular"}`}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {card.notes && card.notes.length > 0 && (
        <div className="mt-3 text-sm">
          <p className="font-semibold mb-1">{card.tone === "preview" ? "What we tried" : "What changed in the data"}</p>
          <ul className="space-y-0.5 text-ink-2">
            {card.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}
      {card.changes && card.changes.length > 0 && (
        <div className="mt-3">
          <p className="text-sm font-semibold mb-1">{card.tone === "preview" ? "Would also change" : "Other decisions that changed"}</p>
          <ul className="space-y-1.5">
            {card.changes.map((c) => (
              <li key={c.appId}>
                <StatusChange c={c} onOpen={result.decisions[c.appId] ? () => select(c.appId, { open: true, tab: "why" }) : undefined} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {canUndo && (
          <button className="btn-secondary btn-sm" onClick={() => onSend("Undo")}>
            <Undo2 size={14} aria-hidden="true" /> Undo
          </button>
        )}
        {card.applyUpdates && !applied && (
          <button
            className="btn-primary btn-sm"
            onClick={() => {
              apply(card.applyUpdates!, card.message.replace(/^what if\s*/i, "").replace(/\?$/, ""), "update");
              setApplied(true);
            }}
          >
            Apply this change
          </button>
        )}
        {applied && <span className="text-sm text-approved inline-flex items-center gap-1">Applied and logged in History</span>}
        {(card.openIds ?? []).slice(0, 3).map((id) =>
          result.decisions[id] ? (
            <button key={id} className="btn-ghost btn-sm" onClick={() => select(id, { open: true, tab: "why" })}>
              <CornerDownLeft size={14} aria-hidden="true" /> Open {id}
            </button>
          ) : null,
        )}
        {(card.suggestions ?? []).map((s) => (
          <button key={s} className="btn-secondary btn-sm" onClick={() => onSend(s)}>
            {s}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-ink-2">{card.source === "ai" ? "Understood with AI help. The decision itself comes from the rules." : "Answered by the rules engine."}</p>
    </div>
  );
}

function Earlier({ cards }: { cards: Card[] }) {
  const [show, setShow] = useState(false);
  return (
    <div className="mt-5 border-t border-rule pt-3">
      <button className="text-xs text-ink-2 inline-flex items-center gap-1" onClick={() => setShow((v) => !v)} aria-expanded={show}>
        {show ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />} Earlier in this session ({cards.length})
      </button>
      {show && (
        <ul className="mt-2 space-y-2">
          {cards.map((c) => (
            <li key={c.id} className="text-sm">
              <span className="text-ink-2">“{c.message}”</span> <span>{c.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
