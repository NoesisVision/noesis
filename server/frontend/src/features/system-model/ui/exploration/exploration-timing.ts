import { type FitViewOptions } from '@xyflow/react';
import '@xyflow/react/dist/base.css';
import { DOCK_ROOM } from '#/shared/ui/diagram-canvas/centre-on.ts';
import { FIT } from '#/shared/ui/diagram-canvas/fit.ts';

export const focusOn = (alone: boolean): FitViewOptions => ({
  padding: alone ? { x: '64px', y: '64px', right: `${DOCK_ROOM}px` } : '64px',
  maxZoom: 1,
  duration: 400,
});

export const ENTRY_ANIMATION: boolean = true;

export const FIT_UNDER_CORNER = {
  padding: { top: '96px', x: FIT.padding, bottom: FIT.padding },
} as const satisfies FitViewOptions;

export const FIT_BESIDE = {
  padding: { left: '252px', top: '32px', right: '32px', bottom: '32px' },
} as const satisfies FitViewOptions;

export const LEAVING_MS = 200;

export const GLIDE_MS = 320;

export const LIVE_DRAG = 10;

export const RAISED_Z = 2000;

export const SHOW_ARRANGING_AFTER_MS = 500;
