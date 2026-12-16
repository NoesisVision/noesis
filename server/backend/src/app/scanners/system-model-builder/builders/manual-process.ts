import { ManualProcessId } from '#backend/app/element-id';
import type { ScannedManualProcess } from '#backend/app/system-model/system-model';
import type { BuildContext } from './build-context';
import { namedSpecElementsOf, type SpecElements } from './spec-element';

export type ManualProcesses = SpecElements<
  ManualProcessId,
  ScannedManualProcess
>;

export function manualProcessesOf(context: BuildContext): ManualProcesses {
  return namedSpecElementsOf(
    (specs) => specs.manualProcesses,
    (name) => ManualProcessId.of(name),
    'manual process',
    context,
  );
}
