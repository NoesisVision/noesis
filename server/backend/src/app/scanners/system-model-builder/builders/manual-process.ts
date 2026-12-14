import { ManualProcessId } from '#backend/app/element-id';
import type { ScannedManualProcess } from '#backend/app/system-model/system-model';
import type { BuildContext } from './build-context';
import { namedSpecElementsOf, type SpecElements } from './spec-element';

export type ManualProcesses = SpecElements<
  ManualProcessId,
  ScannedManualProcess
>;

/** A field of a spec that declares a manual process: `manual_process|<name>`. */
export function manualProcessesOf(context: BuildContext): ManualProcesses {
  return namedSpecElementsOf(
    (specs) => specs.manualProcesses,
    (name) => ManualProcessId.of(name),
    'manual process',
    context,
  );
}
