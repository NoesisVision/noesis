import { type RefObject, useEffect, useState } from 'react';
import type { DocumentHeading } from '../document-outline.ts';

const READ_LINE = 9 * 16 + 8;

export function headingIn(
  root: HTMLElement | null,
  headings: DocumentHeading[],
  index: number,
): HTMLElement | undefined {
  const heading = headings[index];
  if (root === null || heading === undefined) return undefined;
  const before = headings
    .slice(0, index)
    .filter(({ text }) => text === heading.text).length;
  return [
    ...root.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'),
  ].filter((element) => element.textContent?.trim() === heading.text)[before];
}

export function useCurrentSection(
  body: RefObject<HTMLElement | null>,
  headings: DocumentHeading[],
): number | null {
  const [current, setCurrent] = useState<number | null>(
    headings.length > 0 ? 0 : null,
  );

  useEffect(() => {
    const root = body.current;
    if (root === null || headings.length === 0) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const tops = headings.map(
        (_, index) =>
          headingIn(root, headings, index)?.getBoundingClientRect().top,
      );
      const scroller =
        document.fullscreenElement ?? document.scrollingElement ?? null;
      const atEnd =
        scroller !== null &&
        scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 2;
      const line = atEnd ? window.innerHeight : READ_LINE;
      let found = 0;
      tops.forEach((top, index) => {
        if (top !== undefined && top <= line) found = index;
      });
      setCurrent(found);
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(read);
    };

    read();
    document.addEventListener('scroll', schedule, {
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      document.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, [body, headings]);

  return current;
}
