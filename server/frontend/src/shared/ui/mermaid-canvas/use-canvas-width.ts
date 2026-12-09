import { useEffect, useRef, useState } from 'react';
import '@xyflow/react/dist/base.css';

/*
 * The width a canvas has to lay out in, in steps, so a small resize does
 * not lay it out again.
 */

/** How finely the canvas follows its column's width, so a scrollbar coming and going does not move it. */
const WIDTH_STEP = 24;
/**
 * How long the width is to hold before the canvas takes it: a panel beside
 * it sliding open or shut, or a window being dragged wider, is laid out
 * once, at the end, not at every step on the way.
 */
const SETTLE_MS = 120;

/**
 * The width of what the ref is on, in steps, read once it has held still
 * (never while the browser is still delivering the resize: the canvas's
 * height follows it, and that would loop it). The first is read at once.
 */
export function useWidth() {
  const ref = useRef<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    let frame = 0;
    let settle: ReturnType<typeof setTimeout> | undefined;
    let first = true;
    const observer = new ResizeObserver(([entry]) => {
      const take = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const measured = entry?.contentRect.width ?? 0;
          setWidth(Math.floor(measured / WIDTH_STEP) * WIDTH_STEP);
        });
      };
      clearTimeout(settle);
      if (first) take();
      else settle = setTimeout(take, SETTLE_MS);
      first = false;
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      observer.disconnect();
    };
  }, []);
  return { ref, width };
}
