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
  /** None for building blocks: their pattern captions already say what they are. */
  title?: string;
  /** The kind listed: a module's submodules, or its building blocks. */
  kind: Extract<OutlineKind, 'module' | 'building_block'>;
  /** Each as the tree has it, in the tree's order. */
  nodes: OutlineNode[];
  /** Where a card finds what the design says about its element. */
  doc: DesignDocumentInput;
}

/**
 * A module's submodules or building blocks as cards, drawn as properties are
 * drawn: each with the icon the tree gives it, its name — which opens its
 * row — what the design does to it, edged in its colour with its badge on
 * the edge as a rule's card has it, and the start of what the design says
 * about it. Cards of one pattern go together under it, the groups in the
 * order the tree reads them; elements with no pattern, modules among them,
 * are one grid with no caption.
 */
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

/** Nodes by their pattern label, each group where its first node stands. */
const groupsOf = (nodes: OutlineNode[]) => {
  const groups = new Map<string | null, OutlineNode[]>();
  for (const node of nodes) {
    const group = groups.get(node.patternLabel);
    if (group) group.push(node);
    else groups.set(node.patternLabel, [node]);
  }
  return [...groups].map(([label, grouped]) => ({ label, nodes: grouped }));
};

/** One pattern's cards under its caption, with how many there are; no caption when there is no pattern. */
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
          <ElementCard node={node} description={descriptionOf(doc, node)} />
        ),
      }))}
    />
  );
  if (label === null) return grid;
  return (
    <div className={classes.group}>
      <span className={classes.caption}>
        {/* The pattern's own icon, as its cards and the tree draw it. */}
        <span className={classes.icon} aria-hidden="true">
          <KindIcon kind={nodes[0]!.kind} pattern={nodes[0]!.pattern} />
        </span>
        {`${label} · ${nodes.length}`}
      </span>
      {grid}
    </div>
  );
}

/** What a card with no pattern says it is, under its name. */

function ElementCard({
  node,
  description,
}: {
  node: OutlineNode;
  description: string | null;
}) {
  const { has } = useElementNavigation();
  const marked = useChangeMarks() && node.change !== 'unchanged';
  const opens = has(node.path);
  return (
    // By its address on hover, and what the design gives it.
    <ElementTooltip name={addressOf(node.path)}>
      <div
        className={classes.card}
        data-opens={opens || undefined}
        // Edged in the colour of what the design does to it, as a rule is.
        data-change={marked ? node.change : undefined}
      >
        {/* Its badge on the card's top edge, as a rule's card has it. */}
        <span className={classes.change}>
          <ChangeBadge change={node.change} inline />
        </span>
        <span className={classes.tile} aria-hidden="true">
          <KindIcon kind={node.kind} pattern={node.pattern} size={18} />
        </span>
        <div className={classes.text}>
          {/* The name is the card's one link; it stretches over the card,
              so the whole card opens the row. */}
          <ElementLinkOrText
            path={node.path}
            className={classes.name}
            removed={node.change === 'removed'}
          >
            {node.name}
          </ElementLinkOrText>
          {/* What it is, unless its group's caption already says so. */}
          {node.patternLabel === null && (
            <span className={classes.kind}>
              {kindLabelOf(node.kind as ElementCardsSectionProps['kind'])}
            </span>
          )}
          {description !== null && (
            <div className={classes.description}>
              <MarkdownReading markdown={description} />
            </div>
          )}
        </div>
      </div>
    </ElementTooltip>
  );
}

/**
 * The first paragraph of what the design says about an element, in markdown:
 * a diagram's fence or a heading is no way to start a card. None for an
 * element the document does not describe.
 */
const descriptionOf = (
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

/** Shown only when there is something under the element to list. */
ElementCardsSection.shows = ({ nodes }: ElementCardsSectionProps) =>
  nodes.length > 0;
