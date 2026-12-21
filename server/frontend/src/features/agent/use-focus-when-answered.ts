import { useEffect, useRef } from 'react';

export function useFocusWhenAnswered<T extends HTMLElement>(answered: boolean) {
  const target = useRef<T>(null);
  const wasAnswered = useRef(answered);
  useEffect(() => {
    const lost =
      document.activeElement === null ||
      document.activeElement === document.body;
    if (answered && !wasAnswered.current && lost) target.current?.focus();
    wasAnswered.current = answered;
  }, [answered]);
  return target;
}
