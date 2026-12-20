import { IconArrowLeft } from '@tabler/icons-react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Modal } from '#/shared/design-system/modal.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import { useFullscreenRoot } from './use-fullscreen-root.ts';
import { ZoomControls } from './zoom-controls.tsx';
import classes from './mermaid-viewer.module.css';

export interface View {
  scale: number;
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

const MIN_SCALE = 0.1;
const MAX_SCALE = 8;
const MAX_FIT_SCALE = 2;
const FIT_SHARE = 0.95;
const BUTTON_STEP = 1.25;
const KEY_STEP = 40;
const SHIFT_KEY_STEP = 200;
const KEY_DIRECTION: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: 1, y: 0 },
  ArrowRight: { x: -1, y: 0 },
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
};

const clampScale = (scale: number) =>
  Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

export function fitView(picture: Size, box: Size): View {
  const scale = clampScale(
    Math.min(
      MAX_FIT_SCALE,
      (box.width / picture.width) * FIT_SHARE,
      (box.height / picture.height) * FIT_SHARE,
    ),
  );
  return centred(picture, box, scale);
}

export function actualView(picture: Size, box: Size): View {
  return centred(picture, box, 1);
}

function centred(picture: Size, box: Size, scale: number): View {
  return {
    scale,
    x: (box.width - picture.width * scale) / 2,
    y: (box.height - picture.height * scale) / 2,
  };
}

export function zoomAt(view: View, factor: number, point: Point): View {
  const scale = clampScale(view.scale * factor);
  const change = scale / view.scale;
  return {
    scale,
    x: point.x - (point.x - view.x) * change,
    y: point.y - (point.y - view.y) * change,
  };
}

interface MermaidViewerProps {
  svg?: string;
  children?: ReactNode;
  name: string;
  opened: boolean;
  onClose: () => void;
  closeOnEscape?: boolean;
  back?: { to: string; onBack: () => void } | null;
}

export function MermaidViewer({
  svg,
  children,
  name,
  opened,
  onClose,
  closeOnEscape = true,
  back = null,
}: MermaidViewerProps) {
  const root = useFullscreenRoot();

  const shownIn = useRef(root);
  useEffect(() => {
    const left = shownIn.current !== null && root === null;
    shownIn.current = root;
    if (left) onClose();
  }, [root, onClose]);

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      closeOnEscape={closeOnEscape}
      fullScreen
      title={
        <Group gap="xs" wrap="nowrap">
          {back !== null && (
            <Tooltip label={`Back to ${back.to}`} position="bottom">
              <ActionIcon
                variant="subtle"
                color="gray"
                size="lg"
                aria-label={`Back to ${back.to}`}
                onClick={back.onBack}
              >
                <IconArrowLeft size={20} stroke={1.8} aria-hidden />
              </ActionIcon>
            </Tooltip>
          )}
          <Text span fz="h3" fw={600}>
            {name}
          </Text>
        </Group>
      }
      classNames={{
        root: classes.viewer,
        inner: classes.inner,
        content: classes.content,
        body: classes.body,
      }}
    >
      {children ?? (svg !== undefined && <Canvas svg={svg} name={name} />)}
    </Modal>
  );
}

function Canvas({ svg, name }: { svg: string; name: string }) {
  const hint = useId();
  const frame = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const size = useRef<Size>({ width: 1, height: 1 });
  const dragFrom = useRef<Point | null>(null);
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const html = useMemo(() => ({ __html: svg }), [svg]);

  const boxOf = useCallback((): Size => {
    const element = frame.current;
    return element === null
      ? { width: 1, height: 1 }
      : { width: element.clientWidth, height: element.clientHeight };
  }, []);

  const fit = useCallback(
    () => setView(fitView(size.current, boxOf())),
    [boxOf],
  );

  useLayoutEffect(() => {
    const drawn = picture.current?.querySelector('svg');
    if (drawn === null || drawn === undefined) return;
    const box = drawn.viewBox.baseVal;
    const measured =
      box !== null && box.width > 0 ? box : drawn.getBoundingClientRect();
    size.current = { width: measured.width, height: measured.height };
    drawn.setAttribute('width', String(measured.width));
    drawn.setAttribute('height', String(measured.height));
    drawn.style.maxWidth = 'none';
    fit();
  }, [svg, fit]);

  useEffect(() => {
    const element = frame.current;
    if (element === null) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = element.getBoundingClientRect();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
      const factor = Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.002));
      setView((current) =>
        zoomAt(current, factor, {
          x: event.clientX - bounds.left,
          y: event.clientY - bounds.top,
        }),
      );
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  const panBy = (by: Point) =>
    setView((current) => ({
      ...current,
      x: current.x + by.x,
      y: current.y + by.y,
    }));

  const zoomBy = (factor: number) => {
    const box = boxOf();
    setView((current) =>
      zoomAt(current, factor, { x: box.width / 2, y: box.height / 2 }),
    );
  };

  return (
    <>
      <Group justify="flex-end">
        <ZoomControls
          quiet
          zoom={view.scale}
          onZoomOut={() => zoomBy(1 / BUTTON_STEP)}
          onZoomIn={() => zoomBy(BUTTON_STEP)}
          onFit={fit}
          onActualSize={() => setView(actualView(size.current, boxOf()))}
        />
      </Group>
      <Box
        ref={frame}
        className={classes.canvas}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-label={name}
        aria-describedby={hint}
        tabIndex={0}
        onKeyDown={(event) => {
          const direction = KEY_DIRECTION[event.key];
          if (direction === undefined) return;
          event.preventDefault();
          const step = event.shiftKey ? SHIFT_KEY_STEP : KEY_STEP;
          panBy({ x: direction.x * step, y: direction.y * step });
        }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragFrom.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          const from = dragFrom.current;
          if (from === null) return;
          dragFrom.current = { x: event.clientX, y: event.clientY };
          panBy({ x: event.clientX - from.x, y: event.clientY - from.y });
        }}
        onPointerUp={() => {
          dragFrom.current = null;
        }}
        onPointerCancel={() => {
          dragFrom.current = null;
        }}
      >
        <div
          ref={picture}
          className={classes.picture}
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
          // oxlint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={html}
        />
      </Box>
      <VisuallyHidden id={hint}>
        Drag, or use the arrow keys, to move around the diagram; hold Shift to
        move further.
      </VisuallyHidden>
    </>
  );
}
