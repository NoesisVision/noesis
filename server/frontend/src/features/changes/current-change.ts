import { useParams } from '@tanstack/react-router';

const KEY = 'noesis.shell.lastChangeId';

export function useChangeId() {
  const { changeId } = useParams({ strict: false });
  return { changeId: changeId ?? readLastChange() ?? null };
}

export function readLastChange(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function writeLastChange(changeId: string): void {
  try {
    window.localStorage.setItem(KEY, changeId);
  } catch {}
}
