import { type ComponentProps, type ReactNode, useRef, useState } from 'react';
import { Menu } from '#/shared/design-system/menu.tsx';
import { useCardActions } from './exploration-reading.ts';
import type { CanvasPoint } from './place-locally.ts';
import { NODE_MENU, NodeMenuDropdown } from './reach-menu.tsx';
import { hasNodeMenu } from './use-reaches.ts';
import classes from './exploration.module.css';

interface MenuCard {
  id: string;
  name: string;
  holds: boolean;
  at: CanvasPoint | null;
}

interface PagePoint {
  clientX: number;
  clientY: number;
}

type Presses = Pick<
  ComponentProps<'div'>,
  | 'onContextMenu'
  | 'onMouseDown'
  | 'onTouchStart'
  | 'onTouchEnd'
  | 'onTouchCancel'
  | 'onTouchMove'
>;

export function CardContextMenu({
  toCanvas,
  children,
}: {
  toCanvas: ((point: { x: number; y: number }) => CanvasPoint) | null;
  children: ReactNode;
}) {
  const reading = useCardActions();
  const [card, setCard] = useState<MenuCard | null>(null);
  const [open, setOpen] = useState(false);
  const pressed = useRef<MenuCard | null>(null);
  const press = (target: EventTarget, at: PagePoint) => {
    const node =
      target instanceof Element ? target.closest('.react-flow__node') : null;
    const id = node?.getAttribute('data-id') ?? null;
    const element = id === null ? undefined : reading.elements.get(id);
    if (node === null || id === null || element === undefined)
      return 'elsewhere';
    const holds = node.querySelector('[data-part="container"]') !== null;
    if (!hasNodeMenu(id, holds, reading)) return 'bare';
    pressed.current = {
      id,
      name: element.name,
      holds,
      at:
        holds && toCanvas !== null
          ? toCanvas({ x: at.clientX, y: at.clientY })
          : null,
    };
    return 'card';
  };
  return (
    <Menu
      opened={open && card !== null}
      onChange={(now) => {
        if (now) setCard(pressed.current);
        setOpen(now);
      }}
      {...NODE_MENU}
    >
      <Menu.ContextMenu>
        <Cards onPress={press}>{children}</Cards>
      </Menu.ContextMenu>
      {card !== null && (
        <NodeMenuDropdown
          id={card.id}
          name={card.name}
          holds={card.holds}
          at={card.at}
        />
      )}
    </Menu>
  );
}

function Cards({
  onPress,
  children,
  onContextMenu,
  onMouseDown,
  onTouchStart,
  onTouchEnd,
  onTouchCancel,
  onTouchMove,
}: Presses & {
  onPress: (
    target: EventTarget,
    at: PagePoint,
  ) => 'card' | 'bare' | 'elsewhere';
  children: ReactNode;
}) {
  const touching = useRef(false);
  return (
    <div
      role="presentation"
      className={classes.cards}
      onContextMenu={(event) => {
        const on = onPress(event.target, event);
        if (on === 'elsewhere') return;
        if (on === 'bare') return event.preventDefault();
        onContextMenu?.(event);
      }}
      onMouseDown={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('.react-flow__node') !== null
        )
          onMouseDown?.(event);
      }}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        touching.current =
          touch !== undefined && onPress(event.target, touch) === 'card';
        if (touching.current) onTouchStart?.(event);
      }}
      onTouchMove={(event) => {
        if (touching.current) onTouchMove?.(event);
      }}
      onTouchEnd={(event) => {
        if (touching.current) onTouchEnd?.(event);
      }}
      onTouchCancel={(event) => {
        if (touching.current) onTouchCancel?.(event);
      }}
    >
      {children}
    </div>
  );
}
