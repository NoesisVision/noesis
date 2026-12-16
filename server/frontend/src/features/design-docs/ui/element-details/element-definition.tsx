import { clsx } from 'clsx';
import { Text } from '#/shared/design-system/text.tsx';
import { MarkdownEditor } from '#/shared/ui/markdown-editor.tsx';
import type { UnitRef } from '../../design-doc-edit.ts';
import {
  type DesignDocFieldInput,
  isUnchanged,
  valueOf,
} from '../../design-doc-field.ts';
import { InlineMarkdown } from '../unit-editor/inline-markdown.tsx';
import { useWritableUnit } from '../unit-editor/writable-unit.ts';
import { humanText, WrittenBy, writtenByHuman } from './human-mark.tsx';
import classes from './element-detail.module.css';

export function ElementDefinition({
  element,
  field,
}: {
  element: UnitRef | null;
  field: DesignDocFieldInput<string> | undefined;
}) {
  const writable = useWritableUnit(element);
  const value = field === undefined ? null : valueOf(field);
  const unchanged = field === undefined || isUnchanged(field) || value === null;
  const blank = unchanged || value.trim() === '';
  if (writable === null)
    return blank ? null : (
      <div className={classes.definition}>
        <WrittenBy fields={[field]}>
          <Reading markdown={value} />
        </WrittenBy>
      </div>
    );
  return (
    <div className={clsx(classes.definition, humanText([field]))}>
      <InlineMarkdown
        human={writtenByHuman([field])}
        label="Definition"
        value={value ?? ''}
        onSave={(definition) => writable.save({ definition })}
      >
        {blank ? (
          <Text span size="sm" c="dimmed" fs="italic">
            {unchanged ? 'Unchanged' : 'No definition yet'}
          </Text>
        ) : (
          <Reading markdown={value} />
        )}
      </InlineMarkdown>
    </div>
  );
}

const Reading = ({ markdown }: { markdown: string }) => (
  <MarkdownEditor markdown={markdown} headingLevel={3} readOnly noMargin />
);
