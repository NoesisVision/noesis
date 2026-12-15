import { BackgroundVariant } from '@xyflow/react';
import type { DiagramTheme } from '../diagram-theme.ts';
import classes from './cyberarch.module.css';

export const cyberarch = {
  id: 'cyberarch',
  label: 'Cyberarch 2027',
  className: classes.theme,
  background: {
    variant: BackgroundVariant.Lines,
    gap: 40,
    lineWidth: 1,
    color: 'light-dark(rgb(0 137 163 / 0.1), rgb(2 215 242 / 0.08))',
    bgColor: 'light-dark(#eef2f7, #07070d)',
  },
} as const satisfies DiagramTheme;
