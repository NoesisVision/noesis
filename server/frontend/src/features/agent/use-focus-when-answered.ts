import { useEffect, useRef } from 'react';

export function takesFocus(
  answered: boolean,
  wasAnswered: boolean,
  focused: Element | null,
  body: Element,
): boolean {
  return answered && !wasAnswered && (focused === null || focused === body);
}

export function useFocusWhenAnswered<T extends HTMLElement>(answered: boolean) {
  const target = useRef<T>(null);
  const wasAnswered = useRef(answered);
  useEffect(() => {
    if (
      takesFocus(
        answered,
        wasAnswered.current,
        document.activeElement,
        document.body,
      )
    )
      target.current?.focus();
    wasAnswered.current = answered;
  }, [answered]);
  return target;
}
