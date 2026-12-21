import type { CheckedProject } from '#backend/app/projects/check-project.ts';
import type { ProjectFolder } from '#backend/app/projects/projects.ts';
import type { ScannerStack } from '#backend/app/scanners/scanner-setup.ts';

export const SETUP_PARAM = 'setup';

const PROBLEM_WORDS = {
  not_absolute: 'Give the whole path, starting with /.',
  not_a_folder: 'There is no folder at this path.',
  not_a_project: 'This folder is not a Git checkout.',
  did_not_start: 'Noesis did not start for this project. Try again.',
} as const;

export type ProjectProblem = keyof typeof PROBLEM_WORDS;

export function problemInWords(problem: ProjectProblem): string {
  return PROBLEM_WORDS[problem];
}

export function folderProblem(
  path: string,
  tried: string | null,
  checked: CheckedProject | undefined,
): string | null {
  if (tried === null || tried !== path || checked?.ok !== false) return null;
  return problemInWords(checked.problem);
}

export function stackToSetUp(project: ProjectFolder): ScannerStack | null {
  return project.scanning === 'ready' ? null : project.stack;
}

export function openedUrl(url: string, setup: ScannerStack | null): string {
  if (setup === null) return url;
  const opened = new URL(url);
  opened.searchParams.set(SETUP_PARAM, setup);
  return opened.toString();
}

export function setupAsked(search: string): ScannerStack | null {
  const asked = new URLSearchParams(search).get(SETUP_PARAM);
  return asked === 'java' || asked === 'dotnet' ? asked : null;
}
