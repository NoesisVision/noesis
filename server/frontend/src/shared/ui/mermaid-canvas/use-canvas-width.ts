import { useEffect, useRef, useState } from 'react';
import '@xyflow/react/dist/base.css';

const WIDTH_STEP = 24;
const SETTLE_MS = 120;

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
