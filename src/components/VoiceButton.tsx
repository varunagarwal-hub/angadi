import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";

// Minimal typing for the browser's Web Speech API (not in TypeScript's DOM lib).
interface SpeechResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string; confidence?: number }> & { isFinal: boolean }>;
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
export function VoiceButton({
  onText,
  onInterim,
  disabled,
  choose,
}: {
  onText: (t: string) => void;
  onInterim: (t: string) => void;
  disabled?: boolean;
  /** Picks the transcription the desk understands best from the browser's alternatives. */
  choose?: (alternatives: string[]) => string;
}) {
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
    r.maxAlternatives = 3;
    r.onresult = (e) => {
      let text = "";
      let final = false;
      // Build each alternative sentence (the browser offers up to 3 guesses for every phrase).
      const alts = ["", "", ""];
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        text += res[0].transcript;
        for (let k = 0; k < 3; k++) alts[k] += (res[k] ?? res[0]).transcript;
        if (res.isFinal) final = true;
      }
      if (final) {
        const options = [...new Set(alts.map((a) => a.trim()).filter(Boolean))];
        onText((choose ? choose(options) : options[0] ?? text).trim());
      } else onInterim(text);
    };
    r.onerror = (e) =>
      setError(
        e.error === "not-allowed"
          ? "Microphone access was blocked. Allow it in the browser's address bar."
          : e.error === "no-speech"
            ? "No speech heard. Press the mic and speak right away."
            : e.error === "network"
              ? "Voice needs an internet connection in this browser."
              : "Didn't catch that. Try again, or type it.",
      );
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
        title="The language you will speak in. Speaking Hinglish? Choose EN."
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
