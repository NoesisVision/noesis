import { useMemo } from 'react';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import type { GovernedRules } from '../../governed-rules.ts';
import { messageFlowOf, type MessageIndex } from '../../message-flow.ts';
import type { ExploredElement } from '../../system-model-exploration.ts';
import type { ExploredDesign } from './in-hand-panel.tsx';
import { MessageFlowPicture } from './message-flow-picture.tsx';
import { PictureDialog } from './picture-dialog.tsx';

export function MessageFlowModal({
  id,
  messages,
  rules,
  elements,
  model,
  design,
  onShowOnExploration,
  onClose,
}: {
  id: string;
  messages: MessageIndex;
  rules: GovernedRules;
  elements: ReadonlyMap<string, ExploredElement>;
  model: DesignDocumentInput;
  design: ExploredDesign | undefined;
  onShowOnExploration: (id: string) => void;
  onClose: () => void;
}) {
  const steps = useMemo(
    () => messageFlowOf(messages, elements, id),
    [messages, elements, id],
  );
  return (
    <PictureDialog
      stop={{ kind: 'flow', id }}
      name={`Message flow of ${elements.get(id)?.name ?? id}`}
      opened={null}
      shape=""
      elements={elements}
      model={model}
      design={design}
      rules={rules}
      onShowOnExploration={onShowOnExploration}
      onClose={onClose}
    >
      {(reading) => (
        <MessageFlowPicture steps={steps} reading={{ ...reading, rules }} />
      )}
    </PictureDialog>
  );
}
