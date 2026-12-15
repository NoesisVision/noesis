import { type RefObject, useEffect, useRef, useState } from 'react';
import { ElementTooltip } from '#/features/design-docs/element-reader.ts';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { useThemedSurface } from './themes/diagram-theme-context.ts';

const ELEMENT_DELAY = 600;

type Tip =
  | { kind: 'plain'; label: string; rect: DOMRect }
  | { kind: 'element'; name: string; what: string | undefined; rect: DOMRect };

const TIPPED = '[data-tip], [data-element-tip]';

export function CanvasTooltips({
  within,
  dragging,
}: {
  within: RefObject<HTMLElement | null>;
  dragging: boolean;
}) {
  const [tip, setTip] = useState<Tip | null>(null);
  const surface = useThemedSurface('tooltip');
  const held = useRef(dragging);
  const shut = useRef<() => void>(() => {});
  useEffect(() => {
    held.current = dragging;
    if (dragging) shut.current();
  }, [dragging]);

  useEffect(() => {
    const root = within.current;
    if (root === null) return;
    let over: Element | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hide = () => {
      clearTimeout(timer);
      over = null;
      setTip(null);
    };
    shut.current = hide;
    const show = (event: Event) => {
      if (held.current) return;
      const target =
        event.target instanceof Element ? event.target.closest(TIPPED) : null;
      if (target === over) return;
      if (target === null || !root.contains(target)) return hide();
      clearTimeout(timer);
      over = target;
      setTip(null);
      const label = target.getAttribute('data-tip');
      if (label !== null)
        return setTip({
          kind: 'plain',
          label,
          rect: target.getBoundingClientRect(),
        });
      const name = target.getAttribute('data-element-tip') ?? '';
      const what = target.getAttribute('data-element-kind') ?? undefined;
      timer = setTimeout(
        () =>
          setTip({
            kind: 'element',
            name,
            what,
            rect: target.getBoundingClientRect(),
          }),
        ELEMENT_DELAY,
      );
    };
    root.addEventListener('pointerover', show);
    root.addEventListener('focusin', show);
    root.addEventListener('pointerleave', hide);
    root.addEventListener('focusout', hide);
    root.addEventListener('pointerdown', hide, true);
    root.addEventListener('contextmenu', hide, true);
    root.addEventListener('wheel', hide, { passive: true });
    return () => {
      clearTimeout(timer);
      root.removeEventListener('pointerover', show);
      root.removeEventListener('focusin', show);
      root.removeEventListener('pointerleave', hide);
      root.removeEventListener('focusout', hide);
      root.removeEventListener('pointerdown', hide, true);
      root.removeEventListener('contextmenu', hide, true);
      root.removeEventListener('wheel', hide);
    };
  }, [within]);

  if (tip === null) return null;
  const anchor = (
    <span
      aria-hidden
      style={{
        position: 'fixed',
        left: tip.rect.left,
        top: tip.rect.top,
        width: tip.rect.width,
        height: tip.rect.height,
        pointerEvents: 'none',
      }}
    />
  );
  return tip.kind === 'plain' ? (
    <Tooltip label={tip.label} opened {...surface}>
      {anchor}
    </Tooltip>
  ) : (
    <ElementTooltip
      name={tip.name}
      kind={tip.what}
      placed={false}
      opened
      openDelay={0}
      tooltipProps={surface}
    >
      {anchor}
    </ElementTooltip>
  );
}
