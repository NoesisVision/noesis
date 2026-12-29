import { IconChevronDown } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { STACK_NAMES, stacksToOffer } from '#/features/agent/agent.model.ts';
import { useStartSetup } from '#/features/agent/use-start-setup.ts';
import { Button } from '#/shared/design-system/button.tsx';
import { Menu } from '#/shared/design-system/menu.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import type { ScannerStack } from '#backend/app/scanners/scanner-setup.ts';

export function SetUpScanning({ found }: { found: ScannerStack | null }) {
  const startSetup = useStartSetup();
  const navigate = useNavigate();
  const pick = (stack: ScannerStack) => {
    startSetup(stack);
    void navigate({ to: '/' });
  };
  return (
    <Menu position="bottom-end" shadow="md">
      <Menu.Target>
        <Button rightSection={<IconChevronDown size={14} aria-hidden />}>
          Set up scanning
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>What the code is written in</Menu.Label>
        {stacksToOffer(found).map((stack) => (
          <Menu.Item
            key={stack}
            onClick={() => pick(stack)}
            rightSection={
              stack === found ? (
                <Text size="xs" c="dimmed">
                  In the build files
                </Text>
              ) : null
            }
          >
            {STACK_NAMES[stack]}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
