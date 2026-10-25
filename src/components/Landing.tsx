import { useMemo, useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload, Loader2, Cpu, Store, ShieldCheck, ArrowRight } from "lucide-react";
import { PinBox } from "./PinBox";
import { Wordmark } from "./Wordmark";
import { LangSwitch } from "./LangSwitch";
import { Ticker } from "./Ticker";
import { gsap, useGsap } from "../motion/gsap";
import { UI, useT, useUiLang } from "../i18n/ui";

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

  // Entrance: the hero lines rise in, then the upload card, then the flow beam starts.
  const hero = useGsap<HTMLDivElement>((_, q) => {
    gsap.from(q("[data-rise]"), { y: 18, autoAlpha: 0, duration: 0.7, ease: "power3.out", stagger: 0.08 });
    gsap.from(q("[data-card]"), { y: 24, autoAlpha: 0, scale: 0.98, duration: 0.8, ease: "power3.out", delay: 0.25 });
  });

  async function handleFiles(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    onFile(await f.arrayBuffer(), f.name);
  }

  const steps = [
    [UI.step1[lang], UI.step1Body[lang]],
    [UI.step2[lang], UI.step2Body[lang]],
    [UI.step3[lang], UI.step3Body[lang]],
  ];
  const rules = [
    [t("rule1"), t("rule1Body")],
    [t("rule2"), t("rule2Body")],
    [t("rule3"), t("rule3Body")],
  ];

  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <div className="relative overflow-hidden bg-[#0F1A30] text-white" ref={hero}>
        <PinField />
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(60%_80%_at_80%_20%,rgba(47,122,85,0.28),transparent_60%),radial-gradient(50%_60%_at_10%_90%,rgba(106,95,176,0.22),transparent_60%)]" aria-hidden="true" />
        <header className="relative">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
            <Wordmark tone="light" />
            <LangSwitch tone="light" />
          </div>
        </header>

        <main className="relative mx-auto w-full max-w-[1200px] px-4 sm:px-8 pt-8 pb-14 lg:pt-14 lg:pb-20">
          <div className="grid lg:grid-cols-[1fr_500px] gap-10 lg:gap-14 items-center">
            <section>
              <p data-rise className="inline-flex items-center gap-2 h-7 px-3 rounded-full border border-white/15 bg-white/5 text-xs text-[#DDE5E1]">
                <span className="relative flex w-2 h-2" aria-hidden="true">
                  <span className="absolute inset-0 rounded-full bg-[#4FBF85] animate-ping opacity-60" />
                  <span className="relative w-2 h-2 rounded-full bg-[#4FBF85]" />
                </span>
                {t("pill")}
              </p>
              <h1 data-rise className="mt-5 text-[34px] leading-[38px] sm:text-[48px] sm:leading-[52px] font-bold max-w-[18ch] text-white">
                {t("heroTitle")}
              </h1>
              <p data-rise className="mt-5 text-[#C9D5CF] text-base max-w-[52ch]">
                {t("heroBody")}
              </p>
              <div data-rise>
                <FlowBeam />
              </div>
              <dl data-rise className="mt-8 grid grid-cols-3 gap-4 max-w-[520px]">
                <Stat value={500} suffix="+" label={t("statDecided")} />
                <Stat value={0} label={t("statRules")} />
                <Stat value={3} label={t("statLangs")} />
              </dl>
            </section>

            <section aria-label={t("drop")} data-card>
              <div className="beam-border rounded-[14px] p-[1.5px]">
                <div className="rounded-[13px] bg-surface p-4 sm:p-5 text-ink shadow-[0_30px_80px_-20px_rgba(0,0,0,0.55)]">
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
                    className={`group relative block w-full h-[270px] sm:h-auto sm:aspect-[1.55/1] sm:min-h-[230px] rounded-panel border bg-paper cursor-pointer overflow-hidden transition-all duration-300 ${
                      drag ? "border-ink border-2 scale-[1.01]" : "border-rule hover:border-ink-2 hover:shadow-[0_8px_30px_-12px_rgba(27,42,74,0.35)]"
                    }`}
                  >
                    <EnvelopeFlap />
                    <Stamp />
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pt-14 pb-12">
                      <span className="w-11 h-11 rounded-full bg-ink text-white flex items-center justify-center transition-transform duration-300 group-hover:-translate-y-1">
                        {busy ? <Loader2 className="animate-spin" size={20} aria-hidden="true" /> : <Upload size={20} aria-hidden="true" />}
                      </span>
                      <p className="mt-2.5 font-display text-lg font-semibold">{drag ? t("dropNow") : t("drop")}</p>
                      <p className="text-sm text-ink-2">{t("orChoose")}</p>
                    </div>
                    <div className="absolute left-5 sm:left-6 bottom-4 sm:bottom-5 flex items-end gap-3">
                      <span className="text-xs text-ink-2 pb-1">PIN</span>
                      <PinBox size="sm" color="var(--ink-2)" label="Empty pin code field" />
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
                  <div className="mt-4 grid sm:grid-cols-2 gap-2.5">
                    <button className="btn-primary h-11 group/btn" onClick={onSample} disabled={busy}>
                      <FileSpreadsheet size={16} aria-hidden="true" /> {t("loadSample")}
                      <ArrowRight size={15} className="transition-transform group-hover/btn:translate-x-0.5" aria-hidden="true" />
                    </button>
                    <a className="btn-secondary h-11" href="/Case1_Franchise_Test_Data_Format.xlsx" download>
                      <Download size={16} aria-hidden="true" /> {t("downloadTemplate")}
                    </a>
                  </div>
                  <p className="mt-3.5 text-xs text-ink-2">{t("privacy")}</p>
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>

      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-8 py-12 lg:py-16 grid lg:grid-cols-2 gap-12">
        <section aria-label={t("step1")}>
          <ol className="relative space-y-7">
            <span className="absolute left-[17px] top-9 bottom-9 w-px bg-rule" aria-hidden="true" />
            {steps.map(([title, text], i) => (
              <li key={i} className="relative grid grid-cols-[36px_1fr] gap-4">
                <span className="font-display tabular text-base font-semibold w-9 h-9 rounded-full bg-ink text-white flex items-center justify-center ring-4 ring-paper">{i + 1}</span>
                <div>
                  <h2 className="font-sans text-base font-semibold tracking-normal">{title}</h2>
                  <p className="text-ink-2 mt-0.5">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="rules-h" className="panel p-6">
          <h2 id="rules-h" className="text-lg font-semibold inline-flex items-center gap-2">
            <ShieldCheck size={20} className="text-approved" aria-hidden="true" /> {t("rulesTitle")}
          </h2>
          <ul className="mt-5 space-y-4">
            {rules.map(([title, text]) => (
              <li key={title} className="flex gap-3">
                <span className="mt-1.5 w-2.5 h-2.5 shrink-0 rounded-[2px] bg-postal" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-ink-2 mt-0.5">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 pt-4 border-t border-rule text-sm text-ink-2">{t("rulesNote")}</p>
        </section>
      </div>
    </div>
  );
}

function Stat({ value, suffix, label }: { value: number; suffix?: string; label: string }) {
  return (
    <div className="border-l border-white/15 pl-3">
      <dd className="font-display text-[28px] leading-8 font-bold text-white">
        <Ticker value={value} />
        {suffix}
      </dd>
      <dt className="text-xs text-[#AFC0B8] mt-1">{label}</dt>
    </div>
  );
}

/** Excel → rules engine → stores, with a light travelling along the wire. */
function FlowBeam() {
  const t = useT();
  const ref = useGsap<HTMLDivElement>((_, q) => {
    gsap.fromTo(q(".beam-dash"), { strokeDashoffset: 240 }, { strokeDashoffset: 0, duration: 2.2, ease: "none", repeat: -1, stagger: 0.7 });
    gsap.from(q("[data-node]"), { scale: 0.85, autoAlpha: 0, duration: 0.5, stagger: 0.15, ease: "back.out(2)", delay: 0.4 });
  });
  const nodes = [
    { icon: FileSpreadsheet, label: t("flowExcel"), tint: "#4FBF85" },
    { icon: Cpu, label: t("flowRules"), tint: "#9C93E0" },
    { icon: Store, label: t("flowStores"), tint: "#F2B8AE" },
  ];
  return (
    <div ref={ref} className="mt-8 relative max-w-[520px]" aria-hidden="true">
      <svg className="absolute left-0 right-0 top-[22px] w-full h-2" viewBox="0 0 520 8" preserveAspectRatio="none">
        <defs>
          <linearGradient id="beam" x1="0" x2="1">
            <stop offset="0" stopColor="#4FBF85" stopOpacity="0" />
            <stop offset="0.5" stopColor="#9FD4B5" />
            <stop offset="1" stopColor="#9C93E0" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="60" y1="4" x2="460" y2="4" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
        <line className="beam-dash" x1="60" y1="4" x2="260" y2="4" stroke="url(#beam)" strokeWidth="2" strokeDasharray="60 180" strokeLinecap="round" />
        <line className="beam-dash" x1="260" y1="4" x2="460" y2="4" stroke="url(#beam)" strokeWidth="2" strokeDasharray="60 180" strokeLinecap="round" />
      </svg>
      <div className="relative grid grid-cols-3">
        {nodes.map(({ icon: Icon, label, tint }) => (
          <div key={label} data-node className="flex flex-col items-center text-center gap-2">
            <span className="w-11 h-11 rounded-xl border border-white/15 bg-[#16233F] flex items-center justify-center shadow-[0_0_24px_-6px_currentColor]" style={{ color: tint }}>
              <Icon size={20} />
            </span>
            <span className="text-xs text-[#DDE5E1]">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A quiet field of pin dots; a few light up in decision colours, like stores being placed. */
function PinField() {
  const dots = useMemo(() => {
    const out: { x: number; y: number; c: string | null; d: number }[] = [];
    const colors = ["#4FBF85", "#E0A936", "#9C93E0", "#E5484D"];
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 34; x++) {
        const lit = rnd() < 0.09;
        out.push({ x: x * 40 + 20, y: y * 40 + 20, c: lit ? colors[Math.floor(rnd() * colors.length)] : null, d: rnd() * 6 });
      }
    return out;
  }, []);
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none [mask-image:radial-gradient(80%_70%_at_50%_40%,#000,transparent)]" aria-hidden="true" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1360 560">
      {dots.map((p, i) =>
        p.c ? (
          <circle key={i} cx={p.x} cy={p.y} r="3" fill={p.c} className="pin-pulse" style={{ animationDelay: `${p.d}s` }} />
        ) : (
          <circle key={i} cx={p.x} cy={p.y} r="1.3" fill="rgba(255,255,255,0.16)" />
        ),
      )}
    </svg>
  );
}

function EnvelopeFlap() {
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 0 L50 26 L100 0" fill="none" stroke="#C9D2CD" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Stamp() {
  return (
    <div
      className="absolute top-4 right-4 sm:top-5 sm:right-5 w-[58px] h-[68px] rounded-[3px] flex flex-col items-center justify-center bg-surface rotate-[4deg] transition-transform duration-300 group-hover:rotate-0"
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
