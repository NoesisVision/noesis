export interface ExpansionMemory {
  readonly recall: () => Set<string> | null;
  readonly remember: (paths: ReadonlySet<string>) => void;
}

export const FORGETFUL: ExpansionMemory = {
  recall: () => null,
  remember: () => {},
};

export function expansionMemory(key: string): ExpansionMemory {
  return {
    recall: () => {
      const paths = readPaths(key);
      return paths === null ? null : new Set(paths);
    },
    remember: (paths) => {
      try {
        window.sessionStorage.setItem(key, JSON.stringify([...paths]));
      } catch {}
    },
  };
}

function readPaths(key: string): string[] | null {
  try {
    const stored = window.sessionStorage.getItem(key);
    if (stored === null) return null;
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) && parsed.every((p) => typeof p === 'string')
      ? parsed
      : null;
  } catch {
    return null;
  }
}
