import { type BackgroundProps, BackgroundVariant } from '@xyflow/react';

const DOT_GAP = 20;

export const DOT_GRID: BackgroundProps = {
  variant: BackgroundVariant.Dots,
  gap: DOT_GAP,
  size: 1,
  color: 'var(--noesis-diagram-dots)',
  bgColor: 'var(--noesis-diagram-canvas)',
};
