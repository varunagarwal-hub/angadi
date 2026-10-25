import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload, Loader2 } from "lucide-react";
import { PinBox } from "./PinBox";
import { Wordmark } from "./Wordmark";

const STEPS = [
  { title: "Upload", text: "Drop the applications workbook. We read the Applications, Territories and Existing stores sheets as they are." },
  { title: "Review decisions", text: "Every applicant gets one decision with plain reasons, a pin code, and what would change it." },
  { title: "Ask or update", text: "Ask “Why is APP-007 on hold?” or tell us something new. Decisions re-run instantly." },
];

const RULES = [
  { title: "One store per pin code", text: "Two new stores never share a pin." },
  { title: "No store on an existing store's pin", text: "Pins with one of our 10 stores are blocked." },
  { title: "Never more stores than open slots", text: "Each territory's slot count is a hard cap." },
];

export function Landing({
  onFile,
  onSample,
  busy,
}: {
  onFile: (buf: ArrayBuffer, name: string) => void;
  onSample: () => void;
  busy: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  async function handleFiles(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    onFile(await f.arrayBuffer(), f.name);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 h-14 flex items-center justify-between">
          <Wordmark />
          <span className="text-sm text-ink-2 hidden sm:block">Franchise expansion desk</span>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1200px] px-4 sm:px-8 py-10 lg:py-16">
        <div className="grid lg:grid-cols-[1fr_520px] gap-10 lg:gap-16 items-start">
          <section>
            <h1 className="text-[32px] leading-[36px] sm:text-2xl font-bold max-w-[17ch]">
              Turn franchise applications into decided, ready-to-open stores.
            </h1>
            <p className="mt-5 text-ink-2 max-w-[52ch]">
              Shaakhe checks every application, places stores pin by pin across your territories, and explains each decision so
              your expansion team can act on it the same day.
            </p>
            <ol className="mt-10 space-y-6 max-w-[54ch]">
              {STEPS.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[36px_1fr] gap-4">
                  <span className="font-display tabular text-lg font-semibold w-9 h-9 rounded-ctl border border-ink flex items-center justify-center">
                    {i + 1}
                  </span>
                  <div>
                    <h2 className="font-sans text-base font-semibold tracking-normal">{s.title}</h2>
                    <p className="text-ink-2 mt-0.5">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-label="Upload a workbook">
            <div
              role="button"
              tabIndex={0}
              aria-label="Upload an Excel workbook. Press Enter to choose a file, or drop it here."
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
              className={`relative block w-full aspect-[1.55/1] min-h-[220px] rounded-panel border bg-surface cursor-pointer overflow-hidden transition-colors ${
                drag ? "border-ink border-2" : "border-rule hover:border-ink-2"
              }`}
            >
              <EnvelopeFlap />
              <Stamp />
              <div className="absolute inset-x-0 top-[44%] flex flex-col items-center text-center px-6">
                {busy ? (
                  <Loader2 className="animate-spin text-ink-2" size={22} aria-hidden="true" />
                ) : (
                  <Upload className="text-ink" size={22} aria-hidden="true" />
                )}
                <p className="mt-2 font-display text-lg font-semibold">{drag ? "Drop to upload" : "Drop the workbook here"}</p>
                <p className="text-sm text-ink-2">or click to choose an .xlsx file</p>
              </div>
              <div className="absolute left-5 sm:left-7 bottom-5 sm:bottom-6 flex items-end gap-3">
                <span className="text-xs text-ink-2 pb-1">PIN</span>
                <PinBox size="sm" color="var(--ink-2)" label="Empty pin code field" />
              </div>
              <div className="absolute right-5 sm:right-7 bottom-6 hidden sm:block text-right text-xs text-ink-2 leading-5">
                <div className="w-40 border-b border-rule mb-1.5" />
                <div className="w-40 border-b border-rule mb-1.5" />
                To the expansion desk
              </div>
              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button className="btn-primary" onClick={onSample} disabled={busy}>
                <FileSpreadsheet size={16} aria-hidden="true" /> Load sample file
              </button>
              <a className="btn-secondary" href="/Case1_Franchise_Test_Data_Format.xlsx" download>
                <Download size={16} aria-hidden="true" /> Download blank template
              </a>
            </div>
            <p className="mt-4 text-xs text-ink-2 max-w-[60ch]">
              Your file is processed in your browser. A copy is saved privately so you can reopen it from this link. Only the
              free-text answers are sent to our AI helper.
            </p>
          </section>
        </div>

        <section className="mt-16 border-t border-rule pt-8" aria-labelledby="rules-h">
          <h2 id="rules-h" className="text-lg font-semibold">
            Rules we never break
          </h2>
          <ul className="mt-5 grid sm:grid-cols-3 gap-6">
            {RULES.map((r) => (
              <li key={r.title} className="flex gap-3">
                <span className="mt-1 w-2.5 h-2.5 shrink-0 rounded-[1px] bg-postal" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{r.title}</p>
                  <p className="text-sm text-ink-2 mt-0.5">{r.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-ink-2">
            Decisions come from fixed rules, so the same file always gives the same answer. AI only helps read free text and
            write messages, and the app works fully without it.
          </p>
        </section>
      </main>
    </div>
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
      className="absolute top-4 right-4 sm:top-5 sm:right-5 w-[58px] h-[68px] rounded-[3px] flex flex-col items-center justify-center"
      style={{ border: "1.5px dashed var(--postal)" }}
      aria-hidden="true"
    >
      <span className="font-kn text-[15px] leading-none text-postal font-semibold">ಶಾಖೆ</span>
      <span className="text-[9px] mt-1 text-postal tracking-wide">Karnataka</span>
    </div>
  );
}
