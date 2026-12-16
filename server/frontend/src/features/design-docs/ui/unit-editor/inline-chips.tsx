import { clsx } from 'clsx';
import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Chip } from '#/shared/design-system/chip.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { HoverMarks } from './hover-marks.tsx';
import classes from './inline-edit.module.css';

export function InlineChips({
  label,
  human = false,
  value,
  data,
  onSave,
  className,
  children,
}: {
  label: string;
  human?: boolean;
  value: string[];
  data: { value: string; label: string }[];
  onSave: (next: string[]) => Promise<string | null>;
  className?: string;
  children: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editing) group.current?.querySelector('input')?.focus();
  }, [editing]);

  const pick = async (next: string[]) => {
    if (busy) return;
    setBusy(true);
    setError(await onSave(next));
    setBusy(false);
  };
  const close = () => {
    setError(null);
    setEditing(false);
  };
  const onBlur = (event: FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null))
      close();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    close();
  };

  if (!editing)
    return (
      <UnstyledButton
        className={clsx(classes.editable, className)}
        data-edit={label.toLowerCase()}
        onClick={() => setEditing(true)}
      >
        {children}
        <HoverMarks editable human={human} />
      </UnstyledButton>
    );
  return (
    <Stack
      ref={group}
      gap={4}
      className={className}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      onMouseDown={(event) => event.preventDefault()}
    >
      <Chip.Group multiple value={value} onChange={(next) => void pick(next)}>
        <Group
          component="fieldset"
          aria-label={label}
          gap="xs"
          m={0}
          p={0}
          bd="none"
        >
          {data.map((choice) => (
            <Chip
              key={choice.value}
              value={choice.value}
              variant="outline"
              size="xs"
            >
              {choice.label}
            </Chip>
          ))}
        </Group>
      </Chip.Group>
      {error !== null && (
        <Text size="xs" c="red">
          {error}
        </Text>
      )}
    </Stack>
  );
}
