import type { LeaveRequestsDriver } from './driver.ts';
import { handlerDriver } from './handler-driver.ts';
import { httpDriver } from './http-driver.ts';
import { uiDriver } from './ui-driver.tsx';

const LAYERS: Record<string, () => LeaveRequestsDriver> = {
  handler: handlerDriver,
  http: httpDriver,
  ui: uiDriver,
};

/**
 * The application, fresh, at the layer this run is for: `LAYER=handler`
 * (the default), `http` or `ui`. A spec never says which.
 */
export function openLeaveRequests(): LeaveRequestsDriver {
  const layer = process.env.LAYER ?? 'handler';
  const open = LAYERS[layer];
  if (open === undefined) {
    throw new Error(
      `LAYER is ${layer}; it is one of ${Object.keys(LAYERS).join(', ')}`,
    );
  }
  return open();
}
