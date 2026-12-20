import { IconSparkles } from '@tabler/icons-react';
import { Button } from '#/shared/design-system/button.tsx';
import { useStoreValue } from '#/shared/store.ts';
import { updateChat, viewAgentChat } from '../../view-agent-chat.ts';

export function AgentToggle() {
  const isOpen = useStoreValue(viewAgentChat, ({ open }) => open);
  return (
    <Button
      variant={isOpen ? 'light' : 'default'}
      aria-pressed={isOpen}
      leftSection={<IconSparkles size={16} stroke={1.7} aria-hidden />}
      onClick={() => updateChat({ open: !isOpen })}
    >
      Agent
    </Button>
  );
}
