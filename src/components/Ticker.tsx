import { useLayoutEffect, useRef } from "react";
import { tweenNumber } from "../motion/gsap";

/** A number that counts to its new value when it changes. The text is written here, not by React. */
export function Ticker({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    tweenNumber(el, prev.current ?? 0, value, prev.current === null ? 0.9 : 0.5);
    prev.current = value;
  }, [value]);
  return <span ref={ref} className={`tabular ${className ?? ""}`} />;
}
