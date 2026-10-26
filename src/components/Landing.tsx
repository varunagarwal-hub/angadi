import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ArrowRight, Check, CheckCircle2, Download, FileSpreadsheet, Loader2, Moon, Rocket, ShieldCheck, Sun, Upload } from "lucide-react";
import { useTheme } from "../ui/theme";
import { PinBox } from "./PinBox";
import { Wordmark } from "./Wordmark";
import { LangSwitch } from "./LangSwitch";
import { Ticker } from "./Ticker";
import { OnboardingBoard } from "./Onboarding";
import { Sheet } from "./ui";
import { gsap, reducedMotion, useGsap } from "../motion/gsap";
import { UI, useT, useUiLang } from "../i18n/ui";
import { progress, useDesk } from "../desk/desk";
import { todayIST } from "../engine/dates";

export function Landing({
  onFile,
  onSample,
  busy,
}: {
  onFile: (buf: ArrayBuffer, name: string) => void;
  onSample: () => void;
  busy: boolean;
}) {
  const t = useT();
  const lang = useUiLang((s) => s.lang);
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const theme = useTheme((s) => s.theme);
  const dark = theme === "dark";

  // Entrance: the hero lines rise in, then the upload card, then the two floating notes drop onto it.
  const root = useGsap<HTMLDivElement>((_, q) => {
    gsap.from(q("[data-rise]"), { y: 20, autoAlpha: 0, duration: 0.8, ease: "power3.out", stagger: 0.08 });
    gsap.from(q("[data-card]"), { y: 28, autoAlpha: 0, duration: 0.9, ease: "power3.out", delay: 0.2 });
    gsap.from(q("[data-float]"), { y: 14, autoAlpha: 0, scale: 0.94, duration: 0.7, ease: "back.out(1.8)", delay: 0.9, stagger: 0.25 });
    q("[data-float]").forEach((el, i) => gsap.to(el, { y: i ? 6 : -6, duration: 3 + i, ease: "sine.inOut", yoyo: true, repeat: -1, delay: 1.8 }));
  });

  async function handleFiles(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    onFile(await f.arrayBuffer(), f.name);
  }

  const rules = [
    [t("rule1"), t("rule1Body")],
    [t("rule2"), t("rule2Body")],
    [t("rule3"), t("rule3Body")],
  ];

  return (
    <div ref={root} className={`landing min-h-screen flex flex-col bg-paper text-ink overflow-x-hidden transition-colors duration-300 ${dark ? "theme-dark" : ""}`}>
      {/* Hero */}
      <div className="relative isolate">
        <Backdrop />
        <header className="relative">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
            <Wordmark tone={dark ? "light" : "ink"} />
            <div className="flex items-center gap-2">
              <DeskPill onOpen={() => setTrackerOpen(true)} />
              <LangSwitch />
              <ThemeButton />
            </div>
          </div>
        </header>

        <main className="relative mx-auto w-full max-w-[1200px] px-4 sm:px-8 pt-8 pb-14 lg:pt-16 lg:pb-24">
          <div className="grid lg:grid-cols-[1fr_480px] gap-10 lg:gap-16 items-center">
            <section>
              <p data-rise className="inline-flex items-center gap-2 min-h-8 py-1 pl-1.5 pr-3 rounded-[16px] border border-rule bg-surface text-xs text-ink-2 shadow-[0_1px_2px_rgba(27,42,74,0.06)]">
                <span className="inline-flex items-center gap-1.5 h-5 px-2 rounded-full bg-[#C62828] text-white text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                  Karnataka
                </span>
                {t("pill")}
              </p>
              <h1 data-rise className="mt-6 text-[36px] leading-[40px] sm:text-[54px] sm:leading-[58px] font-bold tracking-[-0.03em] text-ink max-w-[16ch]">
                {t("heroA")} <span className="hero-mark">{t("heroB")}</span>
              </h1>
              <p data-rise className="mt-5 text-ink-2 text-[17px] leading-relaxed max-w-[50ch]">
                {t("heroBody")}
              </p>
              <div data-rise className="mt-7 flex flex-wrap gap-3">
                <button className="btn-primary h-12 px-5 text-[15px] rounded-full group/btn shadow-[0_10px_30px_-12px_rgba(27,42,74,0.7)]" onClick={onSample} disabled={busy}>
                  {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet size={17} aria-hidden="true" />} {t("loadSample")}
                  <ArrowRight size={16} className="transition-transform group-hover/btn:translate-x-1" aria-hidden="true" />
                </button>
                <a className="btn-secondary h-12 px-5 text-[15px] rounded-full" href="/Case1_Franchise_Test_Data_Format.xlsx" download>
                  <Download size={16} aria-hidden="true" /> {t("downloadTemplate")}
                </a>
              </div>
              <dl data-rise className="mt-10 grid grid-cols-3 gap-6 max-w-[480px]">
                <Stat value={500} suffix="+" label={t("statDecided")} />
                <Stat value={0} label={t("statRules")} />
                <Stat value={3} label={t("statLangs")} />
              </dl>
            </section>

            <section aria-label={t("drop")} data-card>
              <div className="relative">
                <FloatNote className="-left-10 top-16" icon="ok" title={t("rulesPassed")} sub="5 / 5" />
                <FloatNote className="-right-6 bottom-20" icon="pin" title="Approved" sub="APP-012, pin 560043" />
                <div className="beam-border-light relative rounded-[22px] p-[1.5px] shadow-[0_40px_80px_-30px_rgba(27,42,74,0.35)]">
                  <div className="rounded-[21px] bg-surface p-4 sm:p-5">
                    <div className="flex items-center justify-between mb-3">
                      <span className="flex gap-1.5" aria-hidden="true">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E5484D]/70" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E0A936]/70" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#4FBF85]/70" />
                      </span>
                      <span className="text-[11px] text-ink-2">applications.xlsx</span>
                    </div>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={`${t("drop")}. ${t("orChoose")}`}
                      onClick={() => !busy && inputRef.current?.click()}
                      onKeyDown={(e) => {
                        if ((e.key === "Enter" || e.key === " ") && !busy) {
                          e.preventDefault();
                          inputRef.current?.click();
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDrag(true);
                      }}
                      onDragLeave={() => setDrag(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDrag(false);
                        if (!busy) handleFiles(e.dataTransfer.files);
                      }}
                      className={`group relative block w-full h-[270px] sm:h-[300px] rounded-[14px] border-2 border-dashed cursor-pointer overflow-hidden transition-all duration-300 ${
                        drag ? "border-approved bg-[rgba(47,122,85,0.06)] scale-[1.01]" : "border-rule bg-paper hover:border-ink-2"
                      }`}
                    >
                      <EnvelopeFlap />
                      <Stamp />
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pt-12 pb-14">
                        <span className="w-12 h-12 rounded-2xl bg-ink text-white flex items-center justify-center transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-[-4deg] shadow-[0_10px_24px_-10px_rgba(27,42,74,0.8)]">
                          {busy ? <Loader2 className="animate-spin" size={20} aria-hidden="true" /> : <Upload size={20} aria-hidden="true" />}
                        </span>
                        <p className="mt-3 font-display text-lg font-semibold">{drag ? t("dropNow") : t("drop")}</p>
                        <p className="text-sm text-ink-2">{t("orChoose")}</p>
                      </div>
                      <div className="absolute left-5 bottom-4 flex items-end gap-3">
                        <span className="text-xs text-ink-2 pb-1">PIN</span>
                        <TypingPin />
                      </div>
                    </div>
                    <input
                      ref={inputRef}
                      type="file"
                      accept=".xlsx,.xls,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                      className="sr-only"
                      aria-label={t("orChoose")}
                      tabIndex={-1}
                      onChange={(e) => {
                        handleFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />
                    <p className="mt-3.5 text-xs text-ink-2 leading-relaxed">{t("privacy")}</p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>

      <CityMarquee />

      {/* Bento: how it works */}
      <section className="relative mx-auto w-full max-w-[1200px] px-4 sm:px-8 pb-12" aria-labelledby="bento-h">
        <h2 id="bento-h" className="text-xl font-bold tracking-[-0.02em]">
          {t("bentoTitle")}
        </h2>
        <div className="mt-6 grid gap-4 md:grid-cols-6">
          <BentoCard className="md:col-span-3" step={1} title={t("b1")} body={t("b1Body")}>
            <SheetDemo />
          </BentoCard>
          <BentoCard className="md:col-span-3" step={2} title={t("b2")} body={t("b2Body")}>
            <RulesDemo />
          </BentoCard>
          <BentoCard className="md:col-span-2" step={3} title={t("b3")} body={t("b3Body")}>
            <PinGridDemo />
          </BentoCard>
          <BentoCard className="md:col-span-4" step={4} title={t("b4")} body={t("b4Body")}>
            <TrackerDemo />
          </BentoCard>
        </div>
      </section>

      {/* Rules */}
      <section className="mx-auto w-full max-w-[1200px] px-4 sm:px-8 pb-16" aria-labelledby="rules-h">
        <div className="rounded-[20px] bg-[#0F1626] border border-[#1F2A3D] text-white p-6 sm:p-8 grid lg:grid-cols-[1fr_1.4fr] gap-8 relative overflow-hidden">
          <div className="absolute inset-0 rules-grid" aria-hidden="true" />
          <div className="relative">
            <h2 id="rules-h" className="text-xl font-bold inline-flex items-center gap-2 text-white">
              <ShieldCheck size={22} className="text-[#F28B82]" aria-hidden="true" /> {t("rulesTitle")}
            </h2>
            <p className="mt-3 text-sm text-[#C9D5CF] leading-relaxed">{t("rulesNote")}</p>
          </div>
          <ul className="relative grid sm:grid-cols-3 gap-4">
            {rules.map(([title, text]) => (
              <li key={title} className="rounded-[14px] bg-white/[0.06] border border-white/10 p-4">
                <span className="w-7 h-7 rounded-lg bg-[#C62828] flex items-center justify-center" aria-hidden="true">
                  <Check size={15} strokeWidth={3} />
                </span>
                <p className="mt-3 font-semibold text-white">{title}</p>
                <p className="text-sm text-[#C9D5CF] mt-1">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Sheet open={trackerOpen} onClose={() => setTrackerOpen(false)} title={UI.onboarding[lang]} side="full">
        <OnboardingBoard />
      </Sheet>
    </div>
  );
}

/** Behind the hero: a spotlight from above and a grid floor in perspective that slowly moves toward you. */
function Backdrop() {
  return (
    <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden="true">
      <div className="absolute inset-0 hero-spot" />
      <div className="absolute inset-x-0 bottom-0 h-[62%] [perspective:640px]">
        <div className="hero-floor absolute inset-x-[-40%] bottom-[-10%] h-[140%]" />
      </div>
      <div className="absolute inset-0 hero-noise" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[var(--paper)]" />
    </div>
  );
}

function ThemeButton() {
  const theme = useTheme((s) => s.theme);
  const toggle = useTheme((s) => s.toggle);
  const dark = theme === "dark";
  return (
    <button
      onClick={toggle}
      className="w-8 h-8 rounded-full border border-rule bg-surface inline-flex items-center justify-center text-ink-2 hover:text-ink hover:border-ink-2 transition-colors"
      aria-label={dark ? "Switch to the light look" : "Switch to the dark look"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      {dark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
    </button>
  );
}

/** A small card that floats beside the upload card, showing what comes out the other side. */
function FloatNote({ className, icon, title, sub }: { className: string; icon: "ok" | "pin"; title: string; sub: string }) {
  return (
    <div data-float className={`hidden xl:flex absolute z-10 items-center gap-2.5 rounded-[14px] border border-rule bg-surface pl-2.5 pr-3.5 py-2.5 shadow-[0_18px_40px_-18px_rgba(10,15,26,0.45)] ${className}`} aria-hidden="true">
      <span className={`w-8 h-8 rounded-[10px] flex items-center justify-center ${icon === "ok" ? "bg-[rgba(47,122,85,0.12)] text-approved" : "bg-[rgba(198,40,40,0.10)] text-postal"}`}>
        {icon === "ok" ? <CheckCircle2 size={17} /> : <Check size={17} strokeWidth={3} />}
      </span>
      <span>
        <span className="block text-[13px] font-semibold leading-tight">{title}</span>
        <span className="block text-[11px] text-ink-2 tabular">{sub}</span>
      </span>
    </div>
  );
}

const MARQUEE: [string, string][] = [
  ["Bengaluru", "560001"],
  ["Mysuru", "570001"],
  ["Mangaluru", "575001"],
  ["Hubballi", "580020"],
  ["Belagavi", "590001"],
  ["Kalaburagi", "585101"],
  ["Davanagere", "577001"],
  ["Shivamogga", "577201"],
  ["Tumakuru", "572101"],
  ["Udupi", "576101"],
  ["Ballari", "583101"],
  ["Vijayapura", "586101"],
];

/** Karnataka's cities and their pin codes, scrolling past like a postal ledger. */
function CityMarquee() {
  const row = MARQUEE.map(([city, pin]) => (
    <span key={city} className="flex items-center gap-3 shrink-0 pr-10">
      <PinBox pin={pin} size="xs" color="var(--ink-2)" label={`${city} ${pin}`} />
      <span className="text-sm text-ink-2 whitespace-nowrap">{city}</span>
    </span>
  ));
  return (
    <div className="relative mx-auto w-full max-w-[1200px] px-4 sm:px-8 pb-12" aria-hidden="true">
      <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <div className="marquee flex w-max">
          {row}
          {row}
        </div>
      </div>
    </div>
  );
}

function DeskPill({ onOpen }: { onOpen: () => void }) {
  const partners = useDesk((s) => s.partners);
  const t = useT();
  if (!partners.length) return null;
  const today = todayIST();
  const overdue = partners.filter((p) => progress(p, today).overdue.length > 0).length;
  return (
    <button onClick={onOpen} className="hidden sm:inline-flex items-center gap-2 h-8 px-3 rounded-full border border-rule bg-surface text-xs font-medium hover:border-ink-2 transition-colors">
      <Rocket size={14} className="text-postal" aria-hidden="true" />
      <span className="tabular">{partners.length}</span> {t("deskPill")}
      {overdue > 0 && (
        <span className="inline-flex items-center h-5 px-1.5 rounded-full bg-[#C628281A] text-[#A12020] tabular">
          {overdue} {t("overdueShort")}
        </span>
      )}
    </button>
  );
}

function Stat({ value, suffix, label }: { value: number; suffix?: string; label: string }) {
  return (
    <div>
      <dd className="font-display text-[30px] leading-8 font-bold text-ink">
        <Ticker value={value} />
        {suffix}
      </dd>
      <dt className="text-xs text-ink-2 mt-1.5 leading-snug">{label}</dt>
    </div>
  );
}

/** A card with a soft spotlight that follows the cursor. */
function BentoCard({ className = "", step, title, body, children }: { className?: string; step: number; title: string; body: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <div ref={ref} onMouseMove={onMove} className={`spotlight-card group relative rounded-[18px] border border-rule bg-surface p-5 overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_50px_-28px_rgba(27,42,74,0.45)] ${className}`}>
      <div className="h-[132px] rounded-[12px] bg-paper border border-rule overflow-hidden relative" aria-hidden="true">
        {children}
      </div>
      <p className="mt-4 text-xs font-semibold text-ink-2 tabular">0{step}</p>
      <h3 className="mt-1 font-sans text-base font-semibold tracking-normal">{title}</h3>
      <p className="mt-1 text-sm text-ink-2">{body}</p>
    </div>
  );
}

function SheetDemo() {
  const rows = [
    ["APP-007", "8,00,000", "Bengaluru"],
    ["APP-012", "₹12 lakh", "Mysore"],
    ["APP-019", "10L", "Hubli"],
  ];
  const clean = ["₹8 lakh", "₹12 lakh", "₹10 lakh"];
  const city = ["Bengaluru", "Mysuru", "Hubballi"];
  return (
    <div className="h-full p-3 text-[11px] tabular flex flex-col justify-center gap-1.5">
      {rows.map((r, i) => (
        <div key={r[0]} className="grid grid-cols-[60px_1fr_1fr] gap-2 items-center">
          <span className="text-ink-2">{r[0]}</span>
          <span className="relative h-5">
            <span className="absolute inset-0 flex items-center px-1.5 rounded bg-surface border border-rule sheet-raw" style={{ animationDelay: `${i * 0.5}s` }}>
              {r[1]}
            </span>
            <span className="absolute inset-0 flex items-center px-1.5 rounded bg-[color-mix(in_srgb,var(--approved)_14%,transparent)] text-approved font-medium sheet-clean" style={{ animationDelay: `${i * 0.5}s` }}>
              {clean[i]}
            </span>
          </span>
          <span className="relative h-5">
            <span className="absolute inset-0 flex items-center px-1.5 rounded bg-surface border border-rule sheet-raw" style={{ animationDelay: `${i * 0.5 + 0.25}s` }}>
              {r[2]}
            </span>
            <span className="absolute inset-0 flex items-center px-1.5 rounded bg-[color-mix(in_srgb,var(--approved)_14%,transparent)] text-approved font-medium sheet-clean" style={{ animationDelay: `${i * 0.5 + 0.25}s` }}>
              {city[i]}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

function RulesDemo() {
  const items: [string, string, string][] = [
    ["Approved", "var(--approved)", "Priya Sharma"],
    ["Conditional", "var(--conditional-text)", "Rahul Jain"],
    ["On hold", "var(--hold)", "Suresh Gowda"],
    ["Waitlisted", "var(--waitlist)", "Kavya Reddy"],
  ];
  return (
    <div className="h-full p-3 flex flex-col justify-center gap-1.5">
      {items.map(([s, c, n], i) => (
        <div key={s} className="flex items-center gap-2 text-[11px] rules-row" style={{ animationDelay: `${i * 0.35}s` }}>
          <span className="w-2 h-2 rounded-full" style={{ background: c }} />
          <span className="flex-1 truncate">{n}</span>
          <span className="px-1.5 h-5 inline-flex items-center rounded font-medium" style={{ background: `color-mix(in srgb, ${c} 14%, transparent)`, color: c }}>
            {s}
          </span>
        </div>
      ))}
    </div>
  );
}

function PinGridDemo() {
  // 0 free, 1 existing store, 2 new store, 3 confirmed earlier
  const cells = [0, 1, 0, 2, 0, 0, 3, 0, 0, 2, 0, 1, 0, 0, 2, 0, 0, 0, 3, 0, 0, 1, 0, 0];
  const color = ["var(--rule)", "var(--postal)", "var(--approved)", "var(--waitlist)"];
  return (
    <div className="h-full p-3 grid grid-cols-8 gap-1.5 content-center">
      {cells.map((c, i) => (
        <span key={i} className={`aspect-square rounded-[3px] ${c ? "pin-pop" : ""}`} style={{ background: c ? color[c] : "transparent", border: `1px solid ${color[c]}`, animationDelay: `${(i % 8) * 0.12}s` }} />
      ))}
    </div>
  );
}

function TrackerDemo() {
  const tasks = ["KYC documents", "Agreement signed", "Site audit", "Fit-out", "Training", "Store opens"];
  return (
    <div className="h-full p-3 flex flex-col justify-center gap-2.5">
      <div className="flex items-center gap-2 text-[11px]">
        <span className="font-semibold">Priya Sharma</span>
        <span className="text-ink-2">CP-01, pin 560008</span>
        <span className="ml-auto text-approved font-medium">Opening 3 Jan</span>
      </div>
      <div className="h-1.5 rounded-full bg-rule overflow-hidden">
        <div className="h-full rounded-full bg-[linear-gradient(90deg,#2F7A55,#4FBF85)] tracker-fill" />
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {tasks.map((x, i) => (
          <span key={x} className="tracker-task flex items-center gap-1 text-[10px] px-1.5 h-6 rounded-md border border-rule bg-surface" style={{ animationDelay: `${i * 0.45}s` }}>
            <span className="tracker-dot w-2.5 h-2.5 rounded-full border border-[#B5C0BA] shrink-0" style={{ animationDelay: `${i * 0.45}s` }} />
            <span className="truncate">{x}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** The PIN box filling in, digit by digit, like a postal form. */
function TypingPin() {
  const [pin, setPin] = useState(reducedMotion() ? "560041" : "");
  const ref = useGsap<HTMLSpanElement>(() => {
    const full = "560041";
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.2, delay: 1 });
    for (let i = 1; i <= full.length; i++) tl.call(() => setPin(full.slice(0, i)), [], i * 0.18);
    tl.call(() => setPin(""), [], full.length * 0.18 + 2.6);
    return () => tl.kill();
  });
  return (
    <span ref={ref}>
      <PinBox pin={pin} size="sm" color="var(--ink)" label="Pin code field" />
    </span>
  );
}

function EnvelopeFlap() {
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 0 L50 26 L100 0" fill="none" stroke="#D3DBD6" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Stamp() {
  return (
    <div
      className="absolute top-4 right-4 w-[58px] h-[68px] rounded-[3px] flex flex-col items-center justify-center bg-surface rotate-[4deg] transition-transform duration-300 group-hover:rotate-0 shadow-sm"
      style={{ border: "1.5px dashed var(--postal)" }}
      aria-hidden="true"
    >
      <span className="font-kn text-[13px] leading-tight text-postal font-semibold text-center" lang="kn">
        ನಮ್ಮ
        <br />
        ಅಂಗಡಿ
      </span>
      <span className="text-[9px] mt-1 text-postal tracking-wide">Karnataka</span>
    </div>
  );
}
