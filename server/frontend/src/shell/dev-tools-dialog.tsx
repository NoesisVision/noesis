import { IconTool } from '@tabler/icons-react';
import { DevToolsView } from '#/features/dev-tools/ui/dev-tools-view.tsx';
import { ModalBody, ModalFrame } from '#/shared/ui/modal-frame.tsx';

interface DevToolsDialogProps {
  opened: boolean;
  onClose: () => void;
}

export function DevToolsDialog({ opened, onClose }: DevToolsDialogProps) {
  return (
    <ModalFrame
      opened={opened}
      onClose={onClose}
      icon={<IconTool size={22} aria-hidden />}
      title="Dev tools"
    >
      <ModalBody>
        <DevToolsView />
      </ModalBody>
    </ModalFrame>
  );
}
