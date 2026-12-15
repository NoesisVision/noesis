import { useEffect } from 'react';

const ELSEWHERE_ROLES = ['tree', 'dialog', 'menu'] as const;
type ElsewhereRole = (typeof ELSEWHERE_ROLES)[number];

export const isElsewhere = (
  target: EventTarget | null,
  roles: readonly ElsewhereRole[] = ELSEWHERE_ROLES,
): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (roles.length > 0 &&
      target.closest(roles.map((role) => `[role="${role}"]`).join(', ')) !==
        null));

export function useLetGoOnEscape(
  holding: boolean,
  letGo: () => void,
  roles: readonly ElsewhereRole[] = ELSEWHERE_ROLES,
): void {
  useEffect(() => {
    if (!holding) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || isElsewhere(event.target, roles)) return;
      letGo();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [holding, letGo, roles]);
}
