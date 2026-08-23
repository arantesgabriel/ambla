"use client";

import {
  createElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";

export type RevealVariant = "rise" | "fade" | "settle" | "slide-start" | "slide-end";

export interface RevealProps {
  as?: ElementType | undefined;
  children?: ReactNode | undefined;
  className?: string | undefined;
  /** Stagger delay in multiples of --motion-stagger (70ms). */
  delay?: number | undefined;
  /** Custom displacement, e.g. "var(--motion-distance-sm)". */
  distance?: string | undefined;
  id?: string | undefined;
  /** "view" reveals when scrolled into view; "mount" reveals right after hydration. */
  mode?: "view" | "mount" | undefined;
  style?: CSSProperties | undefined;
  variant?: RevealVariant | undefined;
}

/**
 * Choreography primitive for the public experience.
 *
 * The pre-reveal hidden state only exists when JS is available and the user
 * allows motion (see public.css), so content is never trapped behind
 * animation for no-JS, reduced-motion or assistive-tech users.
 */
export function Reveal({
  as = "div",
  children,
  className,
  delay = 0,
  distance,
  id,
  mode = "view",
  style,
  variant = "rise",
}: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (revealed) {
      return;
    }
    const element = ref.current;
    if (!element) {
      return;
    }
    if (mode === "mount" || typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setRevealed(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.15 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [mode, revealed]);

  return createElement(
    as,
    {
      className,
      "data-reveal": variant,
      ...(revealed ? { "data-reveal-in": "" } : {}),
      ...(id === undefined ? {} : { id }),
      ref,
      style: {
        ...style,
        ...(delay > 0 ? { "--reveal-delay": `calc(${delay} * var(--motion-stagger))` } : {}),
        ...(distance === undefined ? {} : { "--reveal-distance": distance }),
      } as CSSProperties,
    },
    children,
  );
}

/**
 * Reports when a sentinel element enters the viewport, for section-level
 * demonstrations that should play once when the story reaches them.
 * Always true immediately under reduced motion so demonstrations resolve
 * to their final state.
 */
export function useInView<T extends HTMLElement>(): {
  inView: boolean;
  ref: React.RefObject<T | null>;
} {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (inView) {
      return;
    }
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -15% 0px", threshold: 0.25 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [inView]);

  return { inView, ref };
}
