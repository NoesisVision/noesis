import { Stack } from '#/shared/design-system/stack.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import {
  fieldOf,
  isEditableField,
  UNIT_FIELDS,
  type Unit,
  type UnitKind,
  type UnitState,
} from '../../design-doc-edit.ts';
import { authorOf, fieldFrom } from '../../design-doc-field.ts';
import { DesignedField } from './designed-field.tsx';
import { FieldInput } from './field-input.tsx';
import { labelOf, type UnitForm } from './unit-form.ts';

export * from './unit-form.ts';
export * from './ref-input.tsx';
export * from './diagram-input.tsx';
export * from './field-input.tsx';

export function UnitFields({
  kind,
  form,
  original,
  state,
  document: doc,
}: {
  kind: UnitKind;
  form: UnitForm;
  original: Unit | null;
  state: UnitState;
  document: DesignDocumentInput;
}) {
  const revisable = state !== 'added';
  return (
    <Stack gap="md">
      {UNIT_FIELDS[kind].map((spec) => {
        const draft = form.values.fields[spec.name]!;
        const originalField =
          original === null || spec.key
            ? undefined
            : fieldOf(original, spec.prop);
        return (
          <DesignedField
            key={spec.name}
            label={labelOf(kind, spec)}
            written={draft.written}
            revisable={revisable && !spec.key}
            author={
              spec.key
                ? null
                : authorOf(fieldFrom<unknown>(draft, originalField))
            }
            error={form.errors[`fields.${spec.name}.value`]}
            onWrite={() =>
              form.setFieldValue(`fields.${spec.name}.written`, true)
            }
            onReset={() =>
              form.setFieldValue(`fields.${spec.name}.written`, false)
            }
          >
            <FieldInput
              kind={kind}
              spec={spec}
              form={form}
              document={doc}
              disabled={!isEditableField(spec, state)}
            />
          </DesignedField>
        );
      })}
    </Stack>
  );
}
