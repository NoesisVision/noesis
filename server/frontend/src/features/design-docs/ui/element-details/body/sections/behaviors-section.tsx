import { IconBolt } from '@tabler/icons-react';
import { Fragment, type ReactNode } from 'react';
import { KindIcon } from '#/features/design-docs/ui/model-tree/kind-icon.tsx';
import type {
  OutlineChange,
  OutlineNode,
} from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import { QualifiedName } from '#/shared/ui/qualified-name.tsx';
import type { DesignedBehaviorInput } from '#backend/app/design-docs/design-doc.ts';
import type { PartOwner } from '../../../../design-doc-edit.ts';
import { valueOf } from '../../../../design-doc-field.ts';
import {
  CardinalityMark,
  type MarkedCardinality,
} from '../../cardinality-mark.tsx';
import { ChangeBadge } from '../../change-badge.tsx';
import {
  type ChangeListItem,
  parameterItems,
  resultItems,
} from '../../change-list-items.ts';
import {
  OwnerChangeContext,
  useChangeMarks,
  useMarksPart,
} from '../../change-marks-context.ts';
import { useDesignDocument } from '../../design-document-context.ts';
import { ElementLinkOrText } from '../../element-link-or-text.tsx';
import type { ElementRef } from '../../element-ref.ts';
import { ElementTooltip } from '../../element-tooltip.tsx';
import { MarkdownReading } from '../../markdown-reading.tsx';
import { DetailSection } from './detail-section.tsx';
import { WritableDeclarationName } from './writable-declaration-box.tsx';
import classes from './behaviors-section.module.css';

interface BehaviorsSectionProps {
  element: ElementRef;
  behaviors: { node: OutlineNode; behavior: DesignedBehaviorInput | null }[];
}

export function BehaviorsSection({ behaviors }: BehaviorsSectionProps) {
  const marked = useChangeMarks();
  return (
    <DetailSection
      title="Behaviors"
      icon={<IconBolt />}
      count={behaviors.length}
    >
      <ul className={classes.list}>
        {behaviors.map(({ node, behavior }) => (
          <li
            key={node.path}
            className={classes.behavior}
            data-change={
              marked && node.change !== 'unchanged' ? node.change : undefined
            }
          >
            <span className={classes.change}>
              <ChangeBadge change={node.change} inline />
            </span>
            <div className={classes.signature}>
              <Mark node={node} />
              <code className={classes.code}>
                <BehaviorName node={node} />
                {behavior !== null && (
                  <span className={classes.shape}>
                    <OwnerChangeContext.Provider value={node.change}>
                      <BehaviorShape behavior={behavior} />
                    </OwnerChangeContext.Provider>
                  </span>
                )}
              </code>
            </div>
            {behavior !== null && <Definition behavior={behavior} />}
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}

function Mark({ node }: { node: OutlineNode }) {
  return (
    <>
      <span className={classes.mark} aria-hidden="true">
        <KindIcon kind="behavior" pattern={node.pattern} />
      </span>
      {node.patternLabel !== null && (
        <VisuallyHidden>{node.patternLabel}</VisuallyHidden>
      )}
    </>
  );
}

function BehaviorName({ node }: { node: OutlineNode }) {
  return (
    <ElementLinkOrText
      path={node.path}
      className={classes.name}
      removed={node.change === 'removed'}
    >
      {node.name}
    </ElementLinkOrText>
  );
}

function BehaviorShape({ behavior }: { behavior: DesignedBehaviorInput }) {
  const doc = useDesignDocument();
  return (
    <Shape
      inputs={doc === null ? [] : parameterItems(doc, behavior.id)}
      outputs={doc === null ? [] : resultItems(doc, behavior.id)}
    />
  );
}

export function SignatureCard({
  inputs,
  outputs,
  owner = null,
}: {
  inputs: readonly ChangeListItem[];
  outputs: readonly ChangeListItem[];
  owner?: PartOwner | null;
}) {
  return (
    <div className={`${classes.behavior} ${classes.alone}`}>
      <code className={classes.code}>
        <span className={classes.shape}>
          <Shape inputs={inputs} outputs={outputs} owner={owner} struck />
        </span>
      </code>
    </div>
  );
}

export function StateCard({
  items,
  owner = null,
}: {
  items: readonly ChangeListItem[];
  owner?: PartOwner | null;
}) {
  return (
    <div className={`${classes.behavior} ${classes.alone}`}>
      <code className={`${classes.code} ${classes.state}`}>
        {items.map((item) => (
          <span
            key={`${item.change}:${item.label}`}
            className={classes.field}
            data-removed={item.change === 'removed' || undefined}
          >
            <WritableDeclarationName
              item={item}
              kind="property"
              owner={owner}
              className={classes.inputName}
            />
            <span className={classes.punctuation}>: </span>
            <SlotType
              label={item.type ?? item.name ?? 'unknown'}
              cardinality={item.cardinality}
              path={item.typePath ?? null}
              change={item.change}
            />
          </span>
        ))}
      </code>
    </div>
  );
}

function Shape({
  inputs: allInputs,
  outputs: allOutputs,
  owner = null,
  struck = false,
}: {
  inputs: readonly ChangeListItem[];
  outputs: readonly ChangeListItem[];
  owner?: PartOwner | null;
  struck?: boolean;
}) {
  const kept = ({ change }: { change: string }) =>
    struck || change !== 'removed';
  const inputs = allInputs.filter(kept);
  const outputs = allOutputs.filter(kept);
  const removed = (change: string) => change === 'removed' || undefined;
  return (
    <>
      <span className={classes.punctuation}>(</span>
      {inputs.map((item, index) => (
        <Fragment key={`${item.change}:${item.label}`}>
          {index > 0 && <span className={classes.punctuation}>, </span>}
          <span
            className={classes.punctuation}
            data-removed={removed(item.change)}
          >
            <WritableDeclarationName
              item={item}
              kind="parameter"
              owner={owner}
              className={classes.inputName}
            />
            {': '}
            <SlotType
              label={item.type ?? item.name ?? 'unknown'}
              cardinality={item.cardinality}
              path={item.path}
              change={item.change}
            />
          </span>
        </Fragment>
      ))}
      <span className={classes.punctuation}>)</span>
      <span className={classes.punctuation}> → </span>
      {outputs.length === 0 ? (
        <span className={classes.punctuation}>void</span>
      ) : (
        <>
          {outputs.map(({ change, label, type, cardinality, path }, index) => (
            <Fragment key={`${change}:${label}`}>
              {index > 0 && <span className={classes.punctuation}>, </span>}
              <Struck removed={change === 'removed'}>
                <SlotType
                  label={type ?? label}
                  cardinality={cardinality}
                  path={path}
                  change={change}
                />
              </Struck>
            </Fragment>
          ))}
        </>
      )}
    </>
  );
}

function Struck({
  removed,
  children,
}: {
  removed: boolean;
  children: ReactNode;
}) {
  return removed ? <span data-removed>{children}</span> : children;
}

function SlotType({
  label,
  cardinality,
  path,
  change,
}: {
  label: string;
  cardinality?: MarkedCardinality | undefined;
  path: string | null;
  change: OutlineChange;
}) {
  const marked = useMarksPart(change);
  return (
    <ElementTooltip name={label} hint cardinality={cardinality}>
      <ElementLinkOrText
        path={path}
        className={classes.slotType}
        data-change={marked ? change : undefined}
      >
        {marked && <span className={classes.slotChange} aria-hidden="true" />}
        <QualifiedName name={label} />
        {cardinality !== undefined && (
          <CardinalityMark cardinality={cardinality} />
        )}
        {marked && <VisuallyHidden>{`, ${change}`}</VisuallyHidden>}
      </ElementLinkOrText>
    </ElementTooltip>
  );
}

function Definition({ behavior }: { behavior: DesignedBehaviorInput }) {
  const definition = valueOf(behavior.definition)?.trim();
  return definition ? (
    <div className={classes.definition}>
      <MarkdownReading markdown={definition} />
    </div>
  ) : null;
}

BehaviorsSection.shows = ({ behaviors }: BehaviorsSectionProps) =>
  behaviors.length > 0;
