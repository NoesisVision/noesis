import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void): () => void {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
}

function current(): HTMLElement | null {
  const element = document.fullscreenElement;
  return element instanceof HTMLElement ? element : null;
}

export function useFullscreenRoot(): HTMLElement | null {
  return useSyncExternalStore(subscribe, current, () => null);
}
