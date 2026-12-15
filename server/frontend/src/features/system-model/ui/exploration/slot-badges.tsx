import { type ReactNode, useContext, useState } from 'react';
import {
  CardinalityMark,
  isMarked,
} from '#/features/design-docs/element-reader.ts';
import { Popover } from '#/shared/design-system/popover.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import type { Badge } from '../../system-model-exploration.ts';
import { badgeSaidOf, NO_OUTPUT, signatureLinesOf } from './badge-signature.ts';
import {
  ExplorationReadingContext,
  useSelectedAmong,
} from './exploration-reading.ts';
import { SlotExplorer } from './slot-explorer.tsx';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import { useLazyOpening } from './use-lazy-opening.ts';
import classes from './slot-badges.module.css';

export function SlotBadges({
  badges,
  noOutput,
  frame,
}: {
  badges: readonly Badge[];
  noOutput: boolean;
  frame: boolean;
}) {
  const { elements } = useContext(ExplorationReadingContext);
  const selected = useSelectedAmong(badges.map(({ type }) => type));
  const lines = signatureLinesOf(badges, noOutput);
  if (lines.length === 0) return null;
  const slot = (badge: Badge, className: string, children: ReactNode) => {
    const shared = {
      className,
      'data-relation': badge.relation,
      'data-related': selected.has(badge.type) || undefined,
    };
    return elements.has(badge.type) ? (
      <Walked badge={badge} {...shared}>
        {children}
      </Walked>
    ) : (
      <span {...shared}>{children}</span>
    );
  };
  return (
    <div className={classes.badges} data-part="badges" data-frame={frame}>
      <div className={classes.signature}>
        {lines.map((line, at) => (
          <div key={at} className={classes.signatureLine}>
            {line.map((part, index) =>
              typeof part === 'string' ? (
                <span key={index} className={classes.punctuation} aria-hidden>
                  {part}
                </span>
              ) : part === NO_OUTPUT ? (
                <span key={index} className={classes.noOutput}>
                  void
                </span>
              ) : (
                <span key={index} className={classes.signatureItem}>
                  {slot(
                    part.badge,
                    classes.token!,
                    <>
                      {part.named ? (
                        <>
                          <span className={classes.tokenName}>
                            {part.badge.name}
                          </span>
                          <span className={classes.punctuation}>: </span>
                        </>
                      ) : (
                        <VisuallyHidden>{part.badge.name}: </VisuallyHidden>
                      )}
                      <TypeOf badge={part.badge} />
                    </>,
                  )}
                </span>
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function TypeOf({ badge }: { badge: Badge }) {
  return (
    <span className={classes.type}>
      <span className={classes.typeName}>{badge.typeName}</span>
      {isMarked(badge.cardinality) && (
        <CardinalityMark cardinality={badge.cardinality} />
      )}
      {badge.onDiagram && (
        <>
          <span className={classes.mark} aria-hidden>
            ↗
          </span>
          <VisuallyHidden>, also on the diagram</VisuallyHidden>
        </>
      )}
    </span>
  );
}

function Walked({
  badge,
  children,
  ...shared
}: {
  badge: Badge;
  children: ReactNode;
  className: string;
  'data-relation': string;
  'data-related': true | undefined;
}) {
  const { slots, elements, onGoTo } = useContext(ExplorationReadingContext);
  const [opened, setOpened] = useState(false);
  const surface = useThemedSurface('slot-explorer');
  const { mounted, opener } = useLazyOpening(opened, setOpened);
  return (
    <>
      <UnstyledButton
        {...shared}
        className={`nodrag nopan ${shared.className}`}
        aria-label={`${badgeSaidOf(badge)}${badge.onDiagram ? ', also on the diagram' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={opened}
        {...opener}
      >
        {children}
      </UnstyledButton>
      {mounted && (
        <Popover
          opened={opened}
          onChange={(now) => {
            if (!now) setOpened(false);
          }}
          position="bottom-start"
          offset={4}
          shadow="md"
          trapFocus
          returnFocus
          clickOutsideEvents={['pointerdown']}
        >
          <Popover.Target>
            <span aria-hidden className={classes.opening} />
          </Popover.Target>
          <Popover.Dropdown
            p={0}
            aria-label={`What ${badge.typeName} relates to`}
            {...surface}
          >
            {opened && (
              <SlotExplorer
                root={badge}
                slots={slots}
                elements={elements}
                onGoTo={
                  badge.onDiagram
                    ? () => {
                        setOpened(false);
                        onGoTo(badge.type);
                      }
                    : undefined
                }
              />
            )}
          </Popover.Dropdown>
        </Popover>
      )}
    </>
  );
}
