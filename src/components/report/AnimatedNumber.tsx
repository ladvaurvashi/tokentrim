"use client";

import { useEffect, useRef, useState } from "react";

const DURATION_MS = 900;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Counts from the previous value to the new one. Screen readers get the final
 * value straight away (the animated text is aria-hidden); reduced-motion users
 * see no animation at all.
 */
export function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const start = from.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = reduce ? 1 : Math.min((now - t0) / DURATION_MS, 1);
      const current = start + (value - start) * easeOut(t);
      setShown(current);
      from.current = current;
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
