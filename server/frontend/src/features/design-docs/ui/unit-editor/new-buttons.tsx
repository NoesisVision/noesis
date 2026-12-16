import { IconPlus } from '@tabler/icons-react';
import { clsx } from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Textarea } from '#/shared/design-system/textarea.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { nameOf } from '#/shared/model/element-id.ts';
import { newRuleOf, type PartOwner, rulesOf } from '../../design-doc-edit.ts';
import { useUnitEditing } from './unit-editing.ts';
import { useWritableUnit } from './writable-unit.ts';
import classes from './add-item.module.css';
import quiet from './icon-button.module.css';

export function NewRuleButton({ owner }: { owner: PartOwner }) {
  const editing = useUnitEditing();
  const writable = useWritableUnit({ kind: owner.kind, id: owner.id });
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const drafting = draft !== null;
  useEffect(() => {
    if (drafting) field.current?.focus();
  }, [drafting]);
  if (editing === null || writable === null) return null;
  const name = draft?.trim() ?? '';
  const close = () => {
    setDraft(null);
    setError(null);
  };
  const add = async () => {
    if (name === '' || busy) return;
    if (rulesOf(editing.document, owner).some((id) => nameOf(id) === name)) {
      setError(`A rule is already called ${name}.`);
      return;
    }
    setBusy(true);
    const problem = await editing.apply(
      newRuleOf(editing.document, owner, name),
    );
    setBusy(false);
    if (problem === null) close();
    else setError(problem);
  };
  if (draft === null)
    return (
      <UnstyledButton className={classes.ghost} onClick={() => setDraft('')}>
        <span className={classes.tile} aria-hidden>
          <IconPlus size={16} />
        </span>
        Add rule
      </UnstyledButton>
    );
  return (
    <div className={classes.draft}>
      <Textarea
        ref={field}
        label="Rule name"
        description="What must always hold. Its kind, description and needs are written on its card after."
        placeholder="e.g. Value must not be empty"
        autosize
        minRows={2}
        value={draft}
        error={error ?? undefined}
        disabled={busy}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
          setError(null);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            close();
          } else if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            void add();
          }
        }}
      />
      <Group justify="flex-end" gap="xs">
        <Button variant="default" size="xs" disabled={busy} onClick={close}>
          Cancel
        </Button>
        <Button
          size="xs"
          busy={busy}
          disabled={name === ''}
          onClick={() => void add()}
        >
          Add rule
        </Button>
      </Group>
    </div>
  );
}

export function useNewScenarioOwner(
  owner: PartOwner | undefined,
): PartOwner | null {
  const editing = useUnitEditing();
  const writable = useWritableUnit(
    owner === undefined ? null : { kind: owner.kind, id: owner.id },
  );
  if (editing === null || writable === null || owner === undefined) return null;
  if (owner.rule !== undefined) return owner;
  const first = rulesOf(editing.document, owner)[0];
  return first === undefined ? null : { ...owner, rule: first };
}

export function NewScenarioButton({
  owner,
  icon = false,
}: {
  owner: PartOwner;
  icon?: boolean;
}) {
  const editing = useUnitEditing();
  const preset = useNewScenarioOwner(owner);
  if (editing === null || preset === null) return null;
  const add = () =>
    editing.write({ mode: 'add', kind: 'scenario', owner: preset });
  if (icon)
    return (
      <Tooltip label="New scenario" openDelay={300}>
        <ActionIcon
          className={quiet.quiet}
          variant="subtle"
          size="md"
          aria-label={`New scenario${preset.rule === undefined ? '' : ` for the rule ${nameOf(preset.rule)}`}`}
          onClick={add}
        >
          <IconPlus size={18} aria-hidden />
        </ActionIcon>
      </Tooltip>
    );
  return (
    <UnstyledButton
      className={clsx(classes.ghost, classes.inset)}
      onClick={add}
    >
      <span className={classes.tile} aria-hidden>
        <IconPlus size={16} />
      </span>
      Add scenario
    </UnstyledButton>
  );
}
