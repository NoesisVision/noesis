import { IconBraces } from '@tabler/icons-react';
import { clsx } from 'clsx';
import {
  cloneElement,
  Fragment,
  type ReactElement,
  type ReactNode,
} from 'react';
import { KindIcon } from '#/features/design-docs/ui/model-tree/kind-icon.tsx';
import { CardTooltip } from '#/shared/design-system/card-tooltip.tsx';
import {
  behaviorIdAt,
  blockIdAt,
  moduleIdAt,
  nameOf,
  ownerOf,
  parentOf,
} from '#/shared/model/element-id.ts';
import {
  qualifiedOf,
  shortLabel,
  shortName,
} from '#/shared/ui/qualified-name.tsx';
import type {
  DesignDocumentInput,
  DesignedBehaviorInput,
} from '#backend/app/design-docs/design-doc.ts';
import { findById, writtenIn } from '../../change-set.ts';
import { valueOf } from '../../design-doc-field.ts';
import {
  CardinalityMark,
  CardinalityNote,
  type MarkedCardinality,
} from './cardinality-mark.tsx';
import {
  type ChangeListItem,
  parameterItems,
  propertyItems,
  resultItems,
} from './change-list-items.ts';
import { useDesignDocument } from './design-document-context.ts';
import classes from './element-tooltip.module.css';

interface Line {
  key: string;
  name?: ReactNode;
  type?: string;
  cardinality?: MarkedCardinality;
  icon?: ReactNode;
}

const ICON_SIZE = 12;

interface Shape {
  properties?: Line[];
  input?: Line[];
  output?: Line[];
  buildingBlocks?: Line[];
  behaviors?: Line[];
}

const lines = (items: ChangeListItem[]): Line[] =>
  items
    .filter(({ change }) => change !== 'removed')
    .map(({ label, name, type, cardinality }) =>
      name === undefined && type === undefined
        ? { key: label, name: label }
        : {
            key: label,
            name,
            type: type === undefined ? undefined : shortName(type).type,
            ...(cardinality === undefined ? {} : { cardinality }),
          },
    );

const signatureOf = (
  doc: DesignDocumentInput,
  behavior: DesignedBehaviorInput,
): Line => {
  const inputs = lines(parameterItems(doc, behavior.id));
  const [output] = lines(resultItems(doc, behavior.id));
  return {
    key: behavior.id,
    name: (
      <>
        {nameOf(behavior.id)}(
        {inputs.map(({ key, name, type, cardinality }, index) => (
          <Fragment key={key}>
            {index > 0 && ', '}
            {name}
            {type !== undefined && ': '}
            {type}
            {cardinality !== undefined && (
              <CardinalityMark cardinality={cardinality} />
            )}
          </Fragment>
        ))}
        )
      </>
    ),
    icon: <KindIcon kind="behavior" pattern={null} size={ICON_SIZE} />,
    ...(output?.type === undefined
      ? {}
      : {
          type: output.type,
          ...(output.cardinality === undefined
            ? {}
            : { cardinality: output.cardinality }),
        }),
  };
};

const behaviorsOf = (doc: DesignDocumentInput, blockId: string): Line[] =>
  writtenIn(doc.behaviors)
    .filter(({ id }) => ownerOf(id) === blockId)
    .map((behavior) => signatureOf(doc, behavior));

const buildingBlocksOf = (doc: DesignDocumentInput, moduleId: string): Line[] =>
  writtenIn(doc.buildingBlocks)
    .filter(({ id }) => parentOf(id) === moduleId)
    .map((block) => ({
      key: block.id,
      name: nameOf(block.id),
      type: valueOf(block.type) ?? undefined,
    }));

const isEmpty = (shape: Shape) =>
  Object.values(shape).every((group: Line[] | undefined) => !group?.length);

const shapeOf = (doc: DesignDocumentInput, address: string): Shape | null => {
  const behaviorId = behaviorIdAt(address);
  const input = lines(parameterItems(doc, behaviorId));
  const output = lines(resultItems(doc, behaviorId));
  if (input.length + output.length > 0) return { input, output };
  if (findById(doc.behaviors, behaviorId)) return null;
  const blockId = blockIdAt(address);
  const shape: Shape = {
    behaviors: behaviorsOf(doc, blockId),
    properties: lines(propertyItems(doc, blockId)).map((line) => ({
      ...line,
      icon: <IconBraces size={ICON_SIZE} stroke={2} aria-hidden />,
    })),
  };
  if (!isEmpty(shape)) return shape;
  const moduleId = moduleIdAt(address);
  const buildingBlocks = buildingBlocksOf(doc, moduleId);
  return buildingBlocks.length > 0 ? { buildingBlocks } : null;
};

export function ElementTooltip({
  name,
  kind,
  placed = true,
  shown = shortLabel(name),
  hint,
  disabled = false,
  openDelay = 300,
  opened,
  tooltipProps,
  cardinality,
  children,
}: {
  name: string;
  kind?: string | undefined;
  placed?: boolean;
  cardinality?: MarkedCardinality | undefined;
  shown?: string;
  hint?: boolean;
  disabled?: boolean;
  openDelay?: number;
  opened?: boolean;
  tooltipProps?: { className?: string } & Record<`data-${string}`, string>;
  children: ReactElement<{ className?: string }>;
}) {
  const doc = useDesignDocument();
  const address = qualifiedOf(name);
  const shape = doc === null ? null : shapeOf(doc, address);
  if (
    shape === null &&
    shown === name.trim() &&
    cardinality === undefined &&
    kind === undefined
  ) {
    return children;
  }
  return (
    <CardTooltip
      {...tooltipProps}
      openDelay={openDelay}
      multiline
      disabled={disabled}
      opened={opened}
      label={
        <Details
          address={address}
          kind={kind}
          placed={placed}
          shape={shape}
          cardinality={cardinality}
        />
      }
    >
      {hint
        ? cloneElement(children, {
            className: clsx(children.props.className, classes.hint),
          })
        : children}
    </CardTooltip>
  );
}

function Details({
  address,
  kind,
  placed,
  shape,
  cardinality,
}: {
  address: string;
  kind: string | undefined;
  placed: boolean;
  shape: Shape | null;
  cardinality: MarkedCardinality | undefined;
}) {
  return (
    <span className={classes.details}>
      <Address
        address={address}
        kind={kind}
        placed={placed}
        cardinality={cardinality}
      />
      <Lines label="Behaviors" lines={shape?.behaviors} />
      <Lines label="Properties" lines={shape?.properties} />
      <Lines label="Input" lines={shape?.input} />
      <Lines label="Output" lines={shape?.output} />
      <Lines label="Building blocks" lines={shape?.buildingBlocks} />
    </span>
  );
}

function Address({
  address,
  kind,
  placed,
  cardinality,
}: {
  address: string;
  kind: string | undefined;
  placed: boolean;
  cardinality: MarkedCardinality | undefined;
}) {
  const dot = address.lastIndexOf('.');
  const place = placed && dot !== -1 ? address.slice(0, dot) : null;
  return (
    <span className={classes.address}>
      <span className={classes.heading}>
        <span className={classes.name}>{address.slice(dot + 1)}</span>
        {cardinality !== undefined && (
          <CardinalityNote cardinality={cardinality} />
        )}
      </span>
      {(kind !== undefined || place !== null) && (
        <span className={classes.place}>
          {kind}
          {kind !== undefined && place !== null && ' · '}
          {place}
        </span>
      )}
    </span>
  );
}

function Lines({ label, lines }: { label: string; lines: Line[] | undefined }) {
  if (lines === undefined || lines.length === 0) return null;
  return (
    <span className={classes.group}>
      <span className={classes.label}>{label}</span>
      {lines.map(({ key, name, type, cardinality, icon }) => (
        <span
          key={key}
          className={classes.line}
          data-marked={icon === undefined ? undefined : true}
        >
          {icon !== undefined && <span className={classes.icon}>{icon}</span>}
          {name}
          {name !== undefined && type !== undefined && ': '}
          {type !== undefined && (
            <span className={classes.type}>
              {type}
              {cardinality !== undefined && (
                <CardinalityMark cardinality={cardinality} />
              )}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

export function ListTooltip({
  title,
  label,
  items,
  children,
}: {
  title: string;
  label: string;
  items: readonly string[];
  children: ReactElement;
}) {
  if (items.length === 0) return children;
  return (
    <CardTooltip
      openDelay={300}
      multiline
      label={
        <span className={classes.details}>
          <span className={classes.title}>{title}</span>
          <Lines
            label={label}
            lines={items.map((item, index) => ({
              key: `${index}`,
              name: item,
            }))}
          />
        </span>
      }
    >
      {children}
    </CardTooltip>
  );
}
