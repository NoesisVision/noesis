import type { ReactNode } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { ViewHeader } from './view-header.tsx';

type ViewComponent = () => ReactNode;

const READING_MEASURE = 900;

interface ViewHeaderOptions {
  centred?: boolean;
  titleOnly?: boolean;
}

export function withViewHeader(
  View: ViewComponent,
  { centred = false, titleOnly = false }: ViewHeaderOptions = {},
): ViewComponent {
  return function HeadedView() {
    const content = (
      <>
        <ViewHeader titleOnly={titleOnly} />
        <View />
      </>
    );
    return centred ? (
      <Box maw={READING_MEASURE} mx="auto">
        {content}
      </Box>
    ) : (
      content
    );
  };
}
