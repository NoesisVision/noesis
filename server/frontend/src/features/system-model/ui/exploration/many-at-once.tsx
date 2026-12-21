import { IconAlertTriangle, IconPlus } from '@tabler/icons-react';
import { Button } from '#/shared/design-system/button.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import {
  ModalBody,
  ModalFooter,
  ModalFrame,
} from '#/shared/ui/modal-frame.tsx';

const MANY_AT_ONCE = 500;

export const isManyAtOnce = (count: number) => count > MANY_AT_ONCE;

export function ManyAtOnce({
  count,
  onCancel,
  onAdd,
}: {
  count: number;
  onCancel: () => void;
  onAdd: () => void;
}) {
  return (
    <ModalFrame
      onClose={onCancel}
      icon={<IconAlertTriangle size={24} stroke={1.8} />}
      iconColor="yellow"
      title={`Add ${count} elements?`}
    >
      <ModalBody>
        <Text fz="sm">
          Drawing this many at once makes the canvas slow to arrange and to move
          around. Fewer elements, such as one module at a time, keep it quick.
        </Text>
      </ModalBody>
      <ModalFooter note={`More than ${MANY_AT_ONCE} at once.`}>
        <Button variant="default" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          leftSection={<IconPlus size={16} stroke={2} aria-hidden />}
          onClick={onAdd}
          data-autofocus
        >
          {`Add ${count}`}
        </Button>
      </ModalFooter>
    </ModalFrame>
  );
}
