import {
  ModelTree,
  type TreeInactive,
  type TreeMoving,
  type TreeNote,
  type TreeToggling,
} from '#/features/design-docs/ui/model-tree/model-tree.tsx';
import type { ModelTreeController } from '#/features/design-docs/ui/model-tree/use-model-tree.ts';
import { Box } from '#/shared/design-system/box.tsx';
import { Text } from '#/shared/design-system/text.tsx';

export function Outline({
  controller,
  label = 'Design outline',
  empty = 'This design names no elements yet.',
  nothingFound = 'Nothing in this design is called that.',
  moving,
  toggling,
  inactive,
  noted,
}: {
  controller: ModelTreeController;
  label?: string;
  empty?: string;
  nothingFound?: string;
  moving?: TreeMoving;
  toggling?: TreeToggling;
  inactive?: TreeInactive;
  noted?: TreeNote;
}) {
  if (controller.tree.nodes.length === 0)
    return (
      <Box pt="md">
        <Text c="dimmed">{empty}</Text>
      </Box>
    );
  if (controller.search.active && controller.search.matched.size === 0) {
    return (
      <Box pt="md">
        <Text c="dimmed">{nothingFound}</Text>
      </Box>
    );
  }
  return (
    <ModelTree
      controller={controller}
      label={label}
      moving={moving}
      toggling={toggling}
      inactive={inactive}
      noted={noted}
    />
  );
}
