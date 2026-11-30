import { IconSearch } from '@tabler/icons-react';
import {
  ElementSearch,
  type Listing,
} from '#/features/design-docs/element-reader.ts';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { useLocalStorage } from '#/shared/design-system/hooks.ts';
import { Popover } from '#/shared/design-system/popover.tsx';
import { Switch } from '#/shared/design-system/switch.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import classes from './exploration.module.css';

/** How Find lists the model, as the reader last left it. */
const LISTING_KEY = 'noesis.exploration.find-listing';

/** At first: what is drawn, flat, by name. */
const FIRST_LISTING: Listing = { flat: true, onlyOnDiagram: true };

/*
 * Finding an element on the exploration: a button at the start of the
 * toolbar, or Ctrl+F, opens the model's elements under a search box, which
 * takes the focus. Listing all of them, each one drawn says so; any picked is taken in
 * hand in the middle of the canvas — put on the diagram first when it was
 * not on it — and the search shuts. Two switches under it list the
 * elements flat, by name, and only those on the diagram: both on at first,
 * and kept as the reader leaves them.
 */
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
  /** Whether the diagram draws an element already, which its row says. */
  isDrawn: (id: string) => boolean;
  /** The element picked: drawn if it is not, then in hand in the middle. */
  onFind: (id: string) => void;
}) {
  const surface = useThemedSurface('find', `nowheel nopan ${classes.find}`);
  const [listing, setListing] = useLocalStorage<Listing>({
    key: LISTING_KEY,
    defaultValue: FIRST_LISTING,
    getInitialValueInEffect: false,
  });
  const set = (change: Partial<Listing>) =>
    setListing((was) => ({ ...was, ...change }));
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
      // The canvas stops a mouse press from reaching the page; a pointer's does.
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
          onPick={(id) => {
            onOpened(false);
            onFind(id);
          }}
        />
        <Group gap="lg" px="md" py={10} className={classes.pickerFoot}>
          <Switch
            size="xs"
            label="Flat list, by name"
            checked={listing.flat}
            onChange={(event) => set({ flat: event.currentTarget.checked })}
          />
          <Switch
            size="xs"
            label="Only on the diagram"
            checked={listing.onlyOnDiagram}
            onChange={(event) =>
              set({ onlyOnDiagram: event.currentTarget.checked })
            }
          />
        </Group>
      </Popover.Dropdown>
    </Popover>
  );
}
