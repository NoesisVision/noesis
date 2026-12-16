import { clsx } from 'clsx';
import { type PartOwner, unitOf } from '../../../../design-doc-edit.ts';
import { InlineText } from '../../../unit-editor/inline-text.tsx';
import { useWritableUnit } from '../../../unit-editor/writable-unit.ts';
import type { ChangeListItem } from '../../change-list-items.ts';
import { useDesignDocument } from '../../design-document-context.ts';
import {
  nameFieldsOf,
  writtenByHuman,
  humanText,
  WrittenBy,
} from '../../human-mark.tsx';

export function WritableDeclarationName({
  item,
  kind,
  owner,
  className,
}: {
  item: ChangeListItem;
  kind: 'property' | 'parameter';
  owner: PartOwner | null;
  className?: string;
}) {
  const ref =
    owner === null || item.key === undefined
      ? null
      : { kind, id: item.key, owner };
  const writable = useWritableUnit(ref);
  const doc = useDesignDocument();
  const designed = doc === null || ref === null ? null : unitOf(doc, ref);
  const whole = nameFieldsOf(designed);
  const name = item.name ?? item.key ?? item.label;
  if (writable === null || item.key === undefined)
    return (
      <WrittenBy fields={whole}>
        <span className={className}>{name}</span>
      </WrittenBy>
    );
  return writable.state === 'added' ? (
    <InlineText
      label="Name"
      human={writtenByHuman(whole)}
      value={item.key}
      className={clsx(className, humanText(whole))}
      onSave={(next) => writable.save({ name: next })}
    />
  ) : (
    <WrittenBy fields={whole}>
      <span className={className}>{name}</span>
    </WrittenBy>
  );
}
