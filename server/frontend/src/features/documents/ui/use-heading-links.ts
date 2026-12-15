import { type RefObject, useEffect } from 'react';
import {
  type DocumentHeading,
  headingOfFragment,
} from '../document-outline.ts';
import { headingIn } from './use-current-section.ts';

const OPENING_WAIT_MS = 3000;

export function useHeadingLinks(
  body: RefObject<HTMLElement | null>,
  headings: DocumentHeading[],
) {
  useEffect(() => {
    const root = body.current;
    if (root === null || headings.length === 0) return;
    const headingAt = (fragment: string) => {
      const index = headingOfFragment(headings, decodeURIComponent(fragment));
      return index === null ? undefined : headingIn(root, headings, index);
    };
    const goTo = (fragment: string, behavior: ScrollBehavior) => {
      const heading = headingAt(fragment);
      heading?.scrollIntoView({ behavior, block: 'start' });
      return heading !== undefined;
    };

    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
      const fragment = link?.getAttribute('href');
      if (fragment == null || fragment === '#') return;
      if (headingAt(fragment) === undefined) return;
      requestAnimationFrame(() => goTo(fragment, 'smooth'));
    };
    root.addEventListener('click', onClick);

    const onHashChange = () => {
      if (window.location.hash !== '') goTo(window.location.hash, 'smooth');
    };
    window.addEventListener('hashchange', onHashChange);

    let frame = 0;
    const opened = performance.now();
    const fragment = window.location.hash;
    const arrive = () => {
      frame = 0;
      if (goTo(fragment, 'auto')) return;
      if (performance.now() - opened < OPENING_WAIT_MS)
        frame = requestAnimationFrame(arrive);
    };
    if (fragment !== '') arrive();

    return () => {
      root.removeEventListener('click', onClick);
      window.removeEventListener('hashchange', onHashChange);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, [body, headings]);
}
