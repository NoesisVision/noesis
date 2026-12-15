import { KindIcon } from '#/features/design-docs/ui/model-tree/kind-icon.tsx';
import type {
  OutlineKind,
  OutlineNode,
} from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { addressOf } from '#/shared/model/element-id.ts';
import { kindLabelOf } from '#/shared/model/element-words.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { findById } from '../../../../change-set.ts';
import { valueOf } from '../../../../design-doc-field.ts';
import { ChangeBadge } from '../../change-badge.tsx';
import { useChangeMarks } from '../../change-marks-context.ts';
import { ElementLinkOrText } from '../../element-link-or-text.tsx';
import { useElementNavigation } from '../../element-navigation.ts';
import type { ElementRef } from '../../element-ref.ts';
import { ElementTooltip } from '../../element-tooltip.tsx';
import { MarkdownReading } from '../../markdown-reading.tsx';
import { DetailSection } from './detail-section.tsx';
import { BoxGrid } from './property-grid.tsx';
import classes from './element-cards-section.module.css';

interface ElementCardsSectionProps {
  element: ElementRef;
  title?: string;
  kind: Extract<OutlineKind, 'module' | 'building_block'>;
  nodes: OutlineNode[];
  doc: DesignDocumentInput;
}

export function ElementCardsSection({
  title,
  kind,
  nodes,
  doc,
}: ElementCardsSectionProps) {
  return (
    <DetailSection title={title} icon={<KindIcon kind={kind} pattern={null} />}>
      <div className={classes.groups}>
        {groupsOf(nodes).map(({ label, nodes: grouped }) => (
          <PatternGroup
            key={label ?? ''}
            label={label}
            nodes={grouped}
            doc={doc}
          />
        ))}
      </div>
    </DetailSection>
  );
}

const groupsOf = (nodes: OutlineNode[]) => {
  const groups = new Map<string | null, OutlineNode[]>();
  for (const node of nodes) {
    const group = groups.get(node.patternLabel);
    if (group) group.push(node);
    else groups.set(node.patternLabel, [node]);
  }
  return [...groups].map(([label, grouped]) => ({ label, nodes: grouped }));
};

function PatternGroup({
  label,
  nodes,
  doc,
}: {
  label: string | null;
  nodes: OutlineNode[];
  doc: DesignDocumentInput;
}) {
  const grid = (
    <BoxGrid
      cells={nodes.map((node) => ({
        key: node.path,
        content: (
          <ElementCard node={node} definition={definitionOf(doc, node)} />
        ),
      }))}
    />
  );
  if (label === null) return grid;
  return (
    <div className={classes.group}>
      <span className={classes.caption}>
        <span className={classes.icon} aria-hidden="true">
          <KindIcon kind={nodes[0]!.kind} pattern={nodes[0]!.pattern} />
        </span>
        {`${label} · ${nodes.length}`}
      </span>
      {grid}
    </div>
  );
}

function ElementCard({
  node,
  definition,
}: {
  node: OutlineNode;
  definition: string | null;
}) {
  const { has } = useElementNavigation();
  const marked = useChangeMarks() && node.change !== 'unchanged';
  const opens = has(node.path);
  return (
    <ElementTooltip name={addressOf(node.path)}>
      <div
        className={classes.card}
        data-opens={opens || undefined}
        data-change={marked ? node.change : undefined}
      >
        <span className={classes.change}>
          <ChangeBadge change={node.change} inline />
        </span>
        <span className={classes.tile} aria-hidden="true">
          <KindIcon kind={node.kind} pattern={node.pattern} size={18} />
        </span>
        <div className={classes.text}>
          <ElementLinkOrText
            path={node.path}
            className={classes.name}
            removed={node.change === 'removed'}
          >
            {node.name}
          </ElementLinkOrText>
          {node.patternLabel === null && (
            <span className={classes.kind}>
              {kindLabelOf(node.kind as ElementCardsSectionProps['kind'])}
            </span>
          )}
          {definition !== null && (
            <div className={classes.definition}>
              <MarkdownReading markdown={definition} />
            </div>
          )}
        </div>
      </div>
    </ElementTooltip>
  );
}

const definitionOf = (
  doc: DesignDocumentInput,
  node: OutlineNode,
): string | null => {
  if (node.elementId === null) return null;
  const element =
    node.kind === 'module'
      ? findById(doc.modules, node.elementId)
      : findById(doc.buildingBlocks, node.elementId);
  const text = valueOf(element?.definition) ?? '';
  const paragraph = text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .find((part) => part !== '' && !part.startsWith('```'));
  return paragraph === undefined ? null : paragraph.replace(/^#+\s*/, '');
};

ElementCardsSection.shows = ({ nodes }: ElementCardsSectionProps) =>
  nodes.length > 0;
