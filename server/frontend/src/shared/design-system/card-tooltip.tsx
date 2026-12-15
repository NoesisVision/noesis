import { Tooltip, type TooltipProps } from './tooltip';
import { wrapComponent } from './wrap-component';

const EDGE =
  '1px dashed light-dark(var(--mantine-color-brand-4), var(--mantine-color-dark-3))';

export const CardTooltip = wrapComponent<typeof Tooltip, TooltipProps>(
  Tooltip,
  'CardTooltip',
  {
    color:
      'light-dark(var(--mantine-color-white), var(--mantine-color-dark-6))',
    styles: {
      tooltip: {
        boxShadow: 'var(--mantine-shadow-lg)',
        border: EDGE,
        color:
          'light-dark(var(--mantine-color-black), var(--mantine-color-dark-0))',
      },
      arrow: {
        border: EDGE,
      },
    },
  },
);
