import { IconTrash } from '@tabler/icons-react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { nameOf } from '#/shared/model/element-id.ts';
import { UNIT_LABEL, type UnitRef } from '../../design-doc-edit.ts';
import { useUnitEditing } from './unit-editing.ts';
import { useWritableUnit } from './writable-unit.ts';
import quiet from './icon-button.module.css';

export function RemoveButton({ unit }: { unit: UnitRef }) {
  const editing = useUnitEditing();
  const writable = useWritableUnit(unit);
  if (editing === null || writable === null) return null;
  return (
    <Tooltip label="Delete" openDelay={300}>
      <ActionIcon
        className={quiet.quiet}
        data-danger
        variant="subtle"
        color="red"
        size="md"
        aria-label={`Delete the ${UNIT_LABEL[unit.kind]} ${labelOf(unit)}`}
        onClick={() => editing.remove(unit)}
      >
        <IconTrash size={18} aria-hidden />
      </ActionIcon>
    </Tooltip>
  );
}

const labelOf = (unit: UnitRef): string =>
  unit.kind === 'rule' || unit.kind === 'scenario' ? nameOf(unit.id) : unit.id;
