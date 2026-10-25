import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";

// Minimal typing for the browser's Web Speech API (not in TypeScript's DOM lib).
interface SpeechResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function recognitionCtor(): (new () => Recognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const LANGS = [
  { code: "en-IN", label: "EN" },
  { code: "kn-IN", label: "ಕ" },
  { code: "hi-IN", label: "हि" },
];

/** Voice input (SPEC §16.12). Hidden when the browser has no speech recognition. */
export function VoiceButton({ onText, onInterim, disabled }: { onText: (t: string) => void; onInterim: (t: string) => void; disabled?: boolean }) {
  const [supported] = useState(() => typeof window !== "undefined" && !!recognitionCtor());
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem("angadi-voice-lang") ?? "en-IN";
    } catch {
      return "en-IN";
    }
  });
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);

  useEffect(() => () => rec.current?.stop(), []);
  if (!supported) return null;

  function start() {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    setError(null);
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      let text = "";
      let final = false;
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
        if (e.results[i].isFinal) final = true;
      }
      if (final) onText(text.trim());
      else onInterim(text);
    };
    r.onerror = (e) => setError(e.error === "not-allowed" ? "Microphone access was blocked." : "Didn't catch that. Try again.");
    r.onend = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  }

  return (
    <div className="relative flex items-center shrink-0">
      <select
        value={lang}
        onChange={(e) => {
          setLang(e.target.value);
          try {
            localStorage.setItem("angadi-voice-lang", e.target.value);
          } catch {
            /* ignore */
          }
        }}
        aria-label="Voice language"
        className="h-10 pl-2 pr-1 rounded-l-ctl border border-r-0 border-rule bg-surface text-xs text-ink-2"
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={disabled}
        onClick={() => (listening ? rec.current?.stop() : start())}
        aria-pressed={listening}
        aria-label={listening ? "Stop listening" : "Speak your question"}
        className={`h-10 w-10 inline-flex items-center justify-center rounded-r-ctl border ${listening ? "bg-declined border-declined text-white" : "border-rule bg-surface text-ink-2 hover:text-ink"}`}
      >
        {listening ? <MicOff size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
      </button>
      {error && (
        <span role="status" className="absolute bottom-full mb-1 right-0 whitespace-nowrap text-xs text-declined bg-surface border border-rule rounded-ctl px-2 py-1">
          {error}
        </span>
      )}
    </div>
  );
}
