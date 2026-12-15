import { createContext, type ReactNode, useContext, useState } from 'react';
import type { ScenarioEntry } from './scenarios-of.ts';

interface ScenarioFocus {
  open: string[];
  setOpen: (open: string[]) => void;
  rule: string | null;
  showRule: (rule: string) => void;
  release: () => void;
}

const ScenarioFocusContext = createContext<ScenarioFocus | null>(null);

export const SCENARIO_TRANSITION = 200;

const revealScenario = (value: string) =>
  setTimeout(() => {
    const item = document.querySelector<HTMLElement>(
      `[data-scenario="${value}"]`,
    );
    item?.scrollIntoView({ block: 'start' });
    item?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }, SCENARIO_TRANSITION);

export const scenariosOfRule = (
  scenarios: ScenarioEntry[],
  rule: string,
): string[] =>
  scenarios.flatMap((entry, index) =>
    entry.rule === rule ? [String(index)] : [],
  );

export const focusRule = (
  scenarios: ScenarioEntry[],
  current: string | null,
  asked: string,
): { rule: string | null; open: string[] } =>
  asked === current
    ? { rule: null, open: [] }
    : { rule: asked, open: scenariosOfRule(scenarios, asked) };

export const useScenarioFocus = () => useContext(ScenarioFocusContext);

export function ScenarioFocusProvider({
  scenarios,
  children,
}: {
  scenarios: ScenarioEntry[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState<string[]>([]);
  const [rule, setRule] = useState<string | null>(null);
  const showRule = (asked: string) => {
    const next = focusRule(scenarios, rule, asked);
    setRule(next.rule);
    setOpen(next.open);
    if (next.open[0] !== undefined) revealScenario(next.open[0]);
  };
  const release = () => setRule(null);
  return (
    <ScenarioFocusContext.Provider
      value={{ open, setOpen, rule, showRule, release }}
    >
      {children}
    </ScenarioFocusContext.Provider>
  );
}
