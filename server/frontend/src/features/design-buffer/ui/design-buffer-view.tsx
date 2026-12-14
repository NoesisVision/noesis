import { StatusPanel } from '#/shared/ui/status-panel.tsx';

/** The design buffer: named in the rail already, built later. */
export function DesignBufferView() {
  return (
    <StatusPanel
      headingLevel={2}
      title="The design buffer is not here yet"
      description="It will hold designs that are not yet in the system model."
    />
  );
}
