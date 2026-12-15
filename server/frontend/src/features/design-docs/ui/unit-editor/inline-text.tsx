import { clsx } from 'clsx';
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { HoverMarks } from './hover-marks.tsx';
import classes from './inline-edit.module.css';

export function InlineText({
  label,
  human = false,
  value,
  onSave,
  multiline = false,
  placeholder,
  className,
  children,
}: {
  label: string;
  human?: boolean;
  value: string;
  onSave: (next: string) => Promise<string | null>;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
  children?: ReactNode;
}) {
  const [editing, setEditing] = useState<{ text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLSpanElement>(null);
  const point = useRef<{ x: number; y: number } | null>(null);
  const cancelled = useRef(false);

  useLayoutEffect(() => {
    const element = field.current;
    if (editing === null || element === null) return;
    element.focus();
    placeCaret(element, point.current);
  }, [editing]);

  const start = (event: MouseEvent) => {
    point.current =
      event.detail === 0 ? null : { x: event.clientX, y: event.clientY };
    cancelled.current = false;
    setError(null);
    setEditing({ text: value });
  };
  const written = () => {
    const text = field.current?.textContent ?? '';
    if (multiline) return text;
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .join(' ');
  };
  const commit = async () => {
    if (cancelled.current || busy) return;
    const next = written();
    if (next.trim() === value.trim()) {
      setEditing(null);
      return;
    }
    setBusy(true);
    const problem = await onSave(next.trim());
    setBusy(false);
    if (problem === null) setEditing(null);
    else setError(problem);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancelled.current = true;
      setEditing(null);
    } else if (
      event.key === 'Enter' &&
      (!multiline || event.metaKey || event.ctrlKey)
    ) {
      event.preventDefault();
      void commit();
    }
  };

  if (editing === null) {
    const empty = value.trim() === '';
    return (
      <UnstyledButton
        className={clsx(classes.editable, empty && classes.empty, className)}
        data-edit={label.toLowerCase()}
        onClick={start}
      >
        {empty
          ? (placeholder ?? `No ${label.toLowerCase()}`)
          : (children ?? value)}
        <HoverMarks editable human={human} />
      </UnstyledButton>
    );
  }
  return (
    <>
      <span
        ref={field}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="textbox"
        aria-label={label}
        aria-multiline={multiline || undefined}
        aria-invalid={error !== null || undefined}
        aria-busy={busy || undefined}
        contentEditable={busy ? false : 'plaintext-only'}
        suppressContentEditableWarning
        spellCheck
        tabIndex={0}
        data-placeholder={placeholder ?? `No ${label.toLowerCase()}`}
        data-multiline={multiline || undefined}
        className={clsx(classes.editing, className)}
        onKeyDown={onKeyDown}
        onBlur={() => void commit()}
      >
        {editing.text}
      </span>
      {error !== null && (
        <Text component="span" display="block" size="xs" c="red">
          {error}
        </Text>
      )}
    </>
  );
}

function placeCaret(
  element: HTMLElement,
  point: { x: number; y: number } | null,
) {
  const selection = window.getSelection();
  if (selection === null) return;
  const range = rangeAt(point) ?? document.createRange();
  if (!element.contains(range.startContainer)) {
    range.selectNodeContents(element);
    range.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(range);
}

function rangeAt(point: { x: number; y: number } | null): Range | null {
  if (point === null) return null;
  if (typeof document.caretPositionFromPoint === 'function') {
    const position = document.caretPositionFromPoint(point.x, point.y);
    if (position === null) return null;
    const range = document.createRange();
    range.setStart(position.offsetNode, position.offset);
    range.collapse(true);
    return range;
  }
  return document.caretRangeFromPoint?.(point.x, point.y) ?? null;
}
