import { IconSearch } from '@tabler/icons-react';
import {
  ElementSearch,
  type Listing,
} from '#/features/design-docs/element-reader.ts';
import { Button } from '#/shared/design-system/button.tsx';
import { useLocalStorage } from '#/shared/design-system/hooks.ts';
import { Popover } from '#/shared/design-system/popover.tsx';
import { Switch } from '#/shared/design-system/switch.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import classes from './exploration.module.css';

const LISTING_KEY = 'noesis.exploration.find-listing';

const FIRST_LISTING: Listing = { onlyOnDiagram: true };

export function FindElement({
  opened,
  onOpened,
  document,
  isDrawn,
  onFind,
}: {
  opened: boolean;
  onOpened: (opened: boolean) => void;
  document: DesignDocumentInput;
  isDrawn: (id: string) => boolean;
  onFind: (id: string) => void;
}) {
  const surface = useThemedSurface('find', `nowheel nopan ${classes.find}`);
  const [listing, setListing] = useLocalStorage<Listing>({
    key: LISTING_KEY,
    defaultValue: FIRST_LISTING,
    getInitialValueInEffect: false,
  });
  return (
    <Popover
      opened={opened}
      onChange={onOpened}
      position="bottom-start"
      offset={8}
      width="min(420px, calc(100vw - 32px))"
      shadow="md"
      trapFocus
      returnFocus
      clickOutsideEvents={['pointerdown']}
    >
      <Popover.Target>
        <Tooltip label="Find an element (Ctrl F)" disabled={opened}>
          <Button
            variant={opened ? 'light' : 'subtle'}
            color={opened ? undefined : 'gray'}
            leftSection={<IconSearch size={16} stroke={1.6} aria-hidden />}
            aria-haspopup="dialog"
            aria-expanded={opened}
            aria-keyshortcuts="Control+F Meta+F"
            onClick={() => onOpened(!opened)}
          >
            Find
          </Button>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown p={0} aria-label="Find an element" {...surface}>
        <ElementSearch
          document={document}
          isOnDiagram={isDrawn}
          listing={listing}
          beneathFilter={
            <Switch
              size="xs"
              mt="xs"
              label="Only on the diagram"
              checked={listing.onlyOnDiagram}
              onChange={(event) =>
                setListing({ onlyOnDiagram: event.currentTarget.checked })
              }
            />
          }
          onPick={(id) => {
            onOpened(false);
            onFind(id);
          }}
        />
      </Popover.Dropdown>
    </Popover>
  );
}
