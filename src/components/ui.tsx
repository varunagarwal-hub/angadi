import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

export function useMediaQuery(q: string): boolean {
  const [m, setM] = useState(() => (typeof window !== "undefined" ? window.matchMedia(q).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

export function useReducedMotionPref(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  size = "md",
}: {
  tabs: { id: T; label: string; badge?: number }[];
  value: T;
  onChange: (t: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto no-scrollbar">
      {tabs.map((t, i) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => (refs.current[i] = el)}
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const n = (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
                onChange(tabs[n].id);
                refs.current[n]?.focus();
              }
            }}
            className={`relative shrink-0 ${size === "sm" ? "h-8 px-2 sm:px-2.5 text-[13px]" : "h-10 px-3 text-sm"} font-medium transition-colors ${
              active ? "text-ink" : "text-ink-2 hover:text-ink"
            }`}
          >
            {t.label}
            {t.badge ? (
              <span className="ml-1.5 inline-flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-ink text-white text-[11px] tabular">{t.badge}</span>
            ) : null}
            {active && <span className="absolute left-2 right-2 -bottom-px h-[2px] bg-ink rounded-full" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

export function Popover({ open, onClose, children, align = "right", className = "" }: { open: boolean; onClose: () => void; children: ReactNode; align?: "left" | "right"; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    setTimeout(() => document.addEventListener("mousedown", onDoc), 0);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      ref={ref}
      role="dialog"
      className={`absolute z-50 mt-2 ${align === "right" ? "right-0" : "left-0"} w-[min(92vw,380px)] panel shadow-[0_8px_30px_rgba(27,42,74,0.12)] p-4 ${className}`}
    >
      {children}
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  side = "right",
  width = "w-[min(100vw,440px)]",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  side?: "right" | "left" | "full";
  width?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    setTimeout(() => ref.current?.focus(), 0);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  const pos = side === "full" ? "inset-0" : side === "right" ? `top-0 right-0 bottom-0 ${width} border-l` : `top-0 left-0 bottom-0 ${width} border-r`;
  return (
    <div className="fixed inset-0 z-[2000]">
      {side !== "full" && <div className="absolute inset-0 bg-[#1B2A4A33]" onClick={onClose} aria-hidden="true" />}
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`absolute ${pos} bg-surface border-rule flex flex-col outline-none`}>
        <div className="flex items-center justify-between h-14 px-4 border-b border-rule shrink-0">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="btn-ghost w-10 px-0" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-2">
      <h3 className="font-sans text-sm font-semibold tracking-normal text-ink">{children}</h3>
      {aside}
    </div>
  );
}

export function Chip({ children, tone = "neutral", title }: { children: ReactNode; tone?: "neutral" | "ai" | "danger" | "warn"; title?: string }) {
  const cls = {
    neutral: "bg-[#1B2A4A0D] text-ink-2",
    ai: "bg-[#6A5FB014] text-[#4C428F]",
    danger: "bg-[#C628281A] text-[#A12020]",
    warn: "bg-[#C98A0B1F] text-[#8A5D00]",
  }[tone];
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-ctl px-2 h-6 text-xs font-medium ${cls}`}>
      {children}
    </span>
  );
}
