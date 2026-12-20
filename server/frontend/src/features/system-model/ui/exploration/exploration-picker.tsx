import {
  IconAffiliate,
  IconPlus,
  IconSparkles,
  IconX,
} from '@tabler/icons-react';
import { useId, useState } from 'react';
import { ElementSearch } from '#/features/design-docs/element-reader.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Popover } from '#/shared/design-system/popover.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { ThemeIcon } from '#/shared/design-system/theme-icon.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import type { HowMuchDrawn } from '../../system-model-exploration.ts';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import classes from './exploration.module.css';

export interface ExplorationPickerProps {
  opened: boolean;
  onOpened: (opened: boolean) => void;
  drawn: number;
  total: number;
  document: DesignDocumentInput;
  isShown: (id: string) => HowMuchDrawn;
  onPick: (id: string) => void;
  onAddAll: () => void;
  onClear: () => void;
  blank?: { title: string; onAsk: () => void };
}

export function ExplorationPicker({
  opened,
  onOpened,
  drawn,
  total,
  document,
  isShown,
  onPick,
  onAddAll,
  onClear,
  blank,
}: ExplorationPickerProps) {
  const empty = drawn === 0;
  const [centred, setCentred] = useState(false);
  const [wasOpened, setWasOpened] = useState(opened);
  if (opened !== wasOpened) {
    setWasOpened(opened);
    if (opened) setCentred(empty);
  }
  const title = useId();
  const surface = useThemedSurface('picker', `nowheel nopan ${classes.picker}`);
  return (
    <>
      {empty && (
        <Stack
          align="center"
          gap="sm"
          maw={420}
          className={classes.start}
          data-part="start"
        >
          <ThemeIcon size={56} radius="md" variant="light" aria-hidden>
            <IconAffiliate size={28} stroke={1.6} />
          </ThemeIcon>
          <Title order={2} size="h4">
            {blank?.title ?? 'Nothing drawn yet'}
          </Title>
          <Text fz="sm" ta="center" c="var(--noesis-secondary-text)">
            Pick elements from the model, or right-click the canvas to put one
            where you click. The relations between them are drawn too.
          </Text>
          <Button
            size="md"
            mt={6}
            leftSection={<IconPlus size={20} stroke={2} aria-hidden />}
            aria-haspopup="dialog"
            aria-expanded={opened}
            onClick={() => onOpened(!opened)}
          >
            Start exploration
          </Button>
          {blank !== undefined && (
            <Button
              variant="subtle"
              leftSection={<IconSparkles size={18} stroke={1.7} aria-hidden />}
              onClick={blank.onAsk}
            >
              Ask the agent to fill it
            </Button>
          )}
          <Text fz="xs" c="var(--noesis-secondary-text)">
            {`${total} elements in the model`}
          </Text>
        </Stack>
      )}
      <Popover
        opened={opened}
        onChange={onOpened}
        position={centred ? 'top' : 'top-end'}
        offset={16}
        onExitTransitionEnd={() => setCentred(false)}
        width="min(480px, calc(100vw - 32px))"
        shadow="xl"
        trapFocus
        returnFocus
        clickOutsideEvents={['pointerdown']}
      >
        <Popover.Target>
          <Box className={classes.anchor} data-centred={centred || undefined}>
            {!empty && !centred && (
              <ActionIcon
                size={56}
                variant="filled"
                color={opened ? 'dark' : undefined}
                aria-label={opened ? 'Close' : 'Add to the exploration'}
                title={opened ? 'Close' : 'Add to the exploration'}
                aria-haspopup="dialog"
                aria-expanded={opened}
                className={classes.plus}
                data-part="add"
                onClick={() => onOpened(!opened)}
              >
                {opened ? (
                  <IconX size={26} stroke={2} aria-hidden />
                ) : (
                  <IconPlus size={26} stroke={2} aria-hidden />
                )}
              </ActionIcon>
            )}
          </Box>
        </Popover.Target>
        <Popover.Dropdown p={0} aria-labelledby={title} {...surface}>
          <VisuallyHidden id={title}>Add to the exploration</VisuallyHidden>
          <PickerContents
            drawn={drawn}
            total={total}
            document={document}
            isShown={isShown}
            onPick={onPick}
            onAddAll={onAddAll}
            onClear={onClear}
            onDone={() => onOpened(false)}
          />
        </Popover.Dropdown>
      </Popover>
    </>
  );
}

export function PickerContents({
  drawn,
  total,
  document,
  isShown,
  onPick,
  onAddAll,
  onClear,
  onDone,
}: Pick<
  ExplorationPickerProps,
  'drawn' | 'total' | 'document' | 'isShown' | 'onPick' | 'onAddAll' | 'onClear'
> & {
  onDone: () => void;
}) {
  return (
    <>
      <ElementSearch
        document={document}
        isShown={isShown}
        onShow={(id) => onPick(id)}
      />
      <Stack gap={8} px="md" py={10} className={classes.pickerFoot}>
        <Text fz="xs" c="var(--noesis-secondary-text)">
          Click once to draw an element, again for all inside it, once more to
          take them off.
        </Text>
        <Group gap="xs" wrap="nowrap">
          <Text
            component="output"
            fz="sm"
            flex={1}
            className={classes.drawnCount}
          >
            <b>{drawn}</b>
            {` of ${total} drawn`}
          </Text>
          <Button
            size="xs"
            variant="default"
            disabled={drawn === total}
            onClick={onAddAll}
          >
            Add all
          </Button>
          <Button
            size="xs"
            variant="default"
            disabled={drawn === 0}
            onClick={onClear}
          >
            Clear
          </Button>
          <Button size="xs" onClick={onDone}>
            Done
          </Button>
        </Group>
      </Stack>
    </>
  );
}
