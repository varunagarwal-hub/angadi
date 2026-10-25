// Motion helpers. Every animation goes through here so reduced-motion users get the final state at once.
import { useLayoutEffect, useRef, type DependencyList, type RefObject } from "react";
import { gsap } from "gsap";

export { gsap };

export function reducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return true;
  // Headless test browsers get the final state, so screenshots and checks are stable (?motion=1 turns it back on).
  if (new URLSearchParams(location.search).get("motion") === "1") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.webdriver === true;
}

/** Run GSAP animations scoped to a container; they are reverted on unmount or when deps change. */
export function useGsap<T extends HTMLElement = HTMLDivElement>(
  setup: (root: T, q: (sel: string) => Element[]) => void | (() => void),
  deps: DependencyList = [],
): RefObject<T> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || reducedMotion()) return;
    let cleanup: void | (() => void);
    const ctx = gsap.context(() => {
      cleanup = setup(root, gsap.utils.selector(root));
    }, root);
    return () => {
      if (typeof cleanup === "function") cleanup();
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/** Count a number up from its previous value. */
export function tweenNumber(el: HTMLElement, from: number, to: number, duration = 0.7) {
  if (reducedMotion() || from === to) {
    el.textContent = String(to);
    return;
  }
  const o = { v: from };
  gsap.to(o, {
    v: to,
    duration,
    ease: "power2.out",
    onUpdate: () => {
      el.textContent = String(Math.round(o.v));
    },
  });
}
