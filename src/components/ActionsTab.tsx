import { useMemo, useState } from "react";
import { Copy, Check, MessageCircle, MapPin } from "lucide-react";
import { useStore } from "../state/store";
import { todaysActions, type Action } from "../engine/actions";
import { recruitmentGaps, type Gap } from "../engine/gaps";
import { LANG_FONT, LANG_OF, partnerMessage, recruitmentPost } from "../i18n/templates";
import { logEvent } from "../persist/sync";
import { PinBox } from "./PinBox";
import { SectionTitle } from "./ui";

/** Today's actions (SPEC §16.3) and recruitment gaps (§16.4): the expansion team's work list. */
export function ActionsTab() {
  const result = useStore((s) => s.result)!;
  const config = useStore((s) => s.config);
  const done = useStore((s) => s.actionsDone);
  const actions = useMemo(() => todaysActions(result, config), [result, config]);
  const gaps = useMemo(() => recruitmentGaps(result, config), [result, config]);
  const today = actions.filter((a) => a.when === "Today");
  const week = actions.filter((a) => a.when === "This week" && a.kind !== "recruit");
  const left = actions.filter((a) => !done[a.id]).length;

  return (
    <div className="h-full overflow-y-auto">
      <div className="px-4 lg:px-5 py-4 max-w-[880px] space-y-7">
        <p className="text-sm text-ink-2">
          {left} of {actions.length} open. Calls for held applications come first, then approvals to send, then reviews and recruitment. Ticking an item is saved and logged.
        </p>
        <ActionGroup title="Today" items={today} />
        <ActionGroup title="This week" items={week} />
        <section>
          <SectionTitle aside={<span className="text-xs text-ink-2">Free pins ranked by distance from our stores</span>}>Recruitment gaps</SectionTitle>
          {gaps.length === 0 ? (
            <p className="text-sm text-ink-2">Every open slot has a partner. Gaps appear here if someone withdraws or the brand adds slots.</p>
          ) : (
            <ul className="space-y-4">
              {gaps.map((g) => (
                <GapCard key={g.territoryId} g={g} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function ActionGroup({ title, items }: { title: string; items: Action[] }) {
  if (!items.length) return null;
  return (
    <section>
      <SectionTitle>{title}</SectionTitle>
      <ul className="divide-y divide-[var(--rule)] border-y border-rule">
        {items.map((a) => (
          <ActionRow key={a.id} a={a} />
        ))}
      </ul>
    </section>
  );
}

function ActionRow({ a }: { a: Action }) {
  const result = useStore((s) => s.result)!;
  const config = useStore((s) => s.config);
  const done = useStore((s) => !!s.actionsDone[a.id]);
  const toggle = useStore((s) => s.toggleAction);
  const select = useStore((s) => s.select);
  const [showMsg, setShowMsg] = useState(false);
  const [copied, setCopied] = useState(false);
  const d = a.appId ? result.decisions[a.appId] : null;
  const lang = d ? LANG_OF[result.applications[d.appId].language] : "en";
  const hasMessage = d && (a.kind === "hold" || a.kind === "onboard" || a.kind === "condition") && a.id.startsWith(a.kind === "onboard" ? "kyc" : a.kind === "hold" ? "hold" : "cond");
  const msg = hasMessage && d ? partnerMessage(d, { result, config }, lang) : "";
  const id = `act-${a.id}`;
  return (
    <li className="py-3">
      <div className="grid grid-cols-[22px_1fr] gap-2">
        <input
          id={id}
          type="checkbox"
          checked={done}
          onChange={() => {
            toggle(a.id);
            logEvent("action_done", { id: a.id, done: !done }, a.text);
          }}
          className="mt-1 w-4 h-4 accent-[var(--ink)]"
        />
        <div className="min-w-0">
          <label htmlFor={id} className={`text-sm ${done ? "line-through text-ink-2" : ""}`}>
            {a.text}
          </label>
          {a.detail && <p className="text-xs text-ink-2 mt-0.5">{a.detail}</p>}
          <div className="mt-1.5 flex flex-wrap gap-2">
            {a.appId && result.decisions[a.appId] && (
              <button className="text-xs underline text-ink-2 hover:text-ink" onClick={() => select(a.appId!, { open: true, tab: "why" })}>
                Open {a.appId}
              </button>
            )}
            {hasMessage && (
              <button className="text-xs underline text-ink-2 hover:text-ink" onClick={() => setShowMsg((v) => !v)} aria-expanded={showMsg}>
                {showMsg ? "Hide message" : a.kind === "hold" ? `Info request in ${result.applications[a.appId!].language}` : `Message in ${result.applications[a.appId!].language}`}
              </button>
            )}
          </div>
          {showMsg && (
            <div className="mt-2">
              <div className={`rounded-panel bg-[#E7F3EC] border border-[#CFE5D8] p-3 text-sm whitespace-pre-wrap ${LANG_FONT[lang]}`} lang={lang}>
                {msg}
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  className="btn-secondary btn-sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(msg);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    } catch {
                      /* clipboard blocked */
                    }
                  }}
                >
                  {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} {copied ? "Copied" : "Copy"}
                </button>
                <a className="btn-primary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={14} aria-hidden="true" /> WhatsApp
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function GapCard({ g }: { g: Gap }) {
  const [lang, setLang] = useState<"en" | "kn">("kn");
  const [copied, setCopied] = useState(false);
  const select = useStore((s) => s.select);
  const post = recruitmentPost(g, lang);
  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="font-display text-lg font-semibold">{g.territoryId}</h3>
        <span className="text-sm">{g.city}</span>
        <span className="text-sm text-ink-2">
          {g.priority} priority, Tier {g.tier}
        </span>
        <span className="ml-auto text-sm font-medium">
          {g.unfilled} of {g.openSlots} slot{g.openSlots === 1 ? "" : "s"} unfilled
        </span>
      </div>
      <p className="text-xs text-ink-2 mt-3 mb-1.5 flex items-center gap-1">
        <MapPin size={13} aria-hidden="true" /> Best free pins
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {g.freePins.slice(0, 5).map((p) => (
          <li key={p.pin} className="flex flex-col gap-1">
            <PinBox pin={p.pin} size="xs" color="var(--ink-2)" dashed label={`Free pin ${p.pin}`} />
            <span className="text-[11px] text-ink-2">{p.area ?? ""}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm mt-3">
        <span className="font-medium">Ideal partner:</span> ₹{g.profile.minLakh}–{g.profile.recLakh} lakh, a ground-floor or mall space of {g.profile.minSqft}+ sq ft, {g.profile.experience}.
      </p>
      {g.suggestions.length > 0 && (
        <p className="text-sm mt-1">
          <span className="font-medium">Could offer it to:</span>{" "}
          {g.suggestions.map((s, i) => (
            <span key={s.appId}>
              {i > 0 && ", "}
              <button className="underline" onClick={() => select(s.appId, { open: true })}>
                {s.name} ({s.appId})
              </button>
            </span>
          ))}{" "}
          <span className="text-ink-2">(waitlisted elsewhere in {g.city}, no space yet)</span>
        </p>
      )}
      <div className="mt-3">
        <div role="radiogroup" aria-label="Post language" className="inline-flex rounded-ctl border border-rule p-0.5 bg-paper">
          {(["kn", "en"] as const).map((l) => (
            <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={`h-7 px-3 rounded-[5px] text-sm ${LANG_FONT[l]} ${lang === l ? "bg-surface shadow-sm font-semibold" : "text-ink-2"}`}>
              {l === "kn" ? "ಕನ್ನಡ" : "English"}
            </button>
          ))}
        </div>
        <div className={`mt-2 rounded-panel bg-paper border border-rule p-3 text-sm whitespace-pre-wrap ${LANG_FONT[lang]}`} lang={lang}>
          {post}
        </div>
        <div className="mt-2 flex gap-2">
          <button
            className="btn-secondary btn-sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(post);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              } catch {
                /* clipboard blocked */
              }
            }}
          >
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} {copied ? "Copied" : "Copy post"}
          </button>
          <a className="btn-primary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(post)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={14} aria-hidden="true" /> Share on WhatsApp
          </a>
        </div>
      </div>
    </li>
  );
}
