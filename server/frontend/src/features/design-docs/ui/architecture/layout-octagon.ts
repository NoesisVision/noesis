import type { BuildingBlockKind } from '#backend/app/system-model/system-model.ts';
import {
  type Hexagon,
  moduleChangeOf,
  type PlacedBlock,
} from '../../architecture-outline.ts';
import {
  BUILDING_BLOCK_READING_ORDER,
  patternLabelOf,
} from '../model-tree/model-outline.ts';
import {
  adapterInId,
  adapterOutId,
  type ArchitectureLayout,
  type Caption,
  coreId,
  driversOf,
  hexagonId,
  labelOf,
  type LaidOutEdge,
  type LaidOutNode,
} from './layout-architecture.ts';

const PORT = { width: 240, height: 44 } as const;
const DRIVEN = { width: 240, height: 52 } as const;
const CARD = { width: 176, height: 52 } as const;
const ACTOR = { width: 176, height: 40 } as const;
const ADAPTER = { width: 152, height: 44 } as const;
const PORT_GAP = 8;
const DRIVER_GAP = 24;
const CARD_GAP = 12;
const CORE_COLUMNS = 4;
const SECTION_TITLE = 22;
const SECTION_GAP = 14;
const GAP = 32;
const LABEL_BAND = 40;
const MODULE_LABEL_BAND = 56;
const DIAGONAL = Math.SQRT2 - 1;
const COLUMN_GAP = 56;
const COLUMN_CAPTION = 28;
const OUTSIDE_GAP = 48;
const LANES = { margin: 24, apart: 8, anchors: 8, clear: 6 } as const;
const HEXAGON_GAP = 96;
const CORE_CUT = 40;
const RING_CUT = 32;
const MODULE_CUT = { min: 24, max: 200 } as const;

export function layoutOctagon(hexagons: Hexagon[]): ArchitectureLayout {
  const nodes: LaidOutNode[] = [];
  const edges: LaidOutEdge[] = [];
  let left = 0;
  let height = 0;
  for (const hexagon of hexagons) {
    const placed = placeHexagon(hexagon, left);
    nodes.push(...placed.nodes);
    edges.push(...placed.edges);
    left = placed.right + HEXAGON_GAP;
    height = Math.max(height, placed.bottom);
  }
  return {
    nodes,
    edges,
    width: Math.max(0, left - HEXAGON_GAP),
    height,
  };
}

interface Section {
  title: string;
  elements: PlacedBlock[];
}

function sectionsOf(core: readonly PlacedBlock[]): Section[] {
  const groups = new Map<BuildingBlockKind | null, PlacedBlock[]>();
  for (const element of core) {
    const group = groups.get(element.pattern);
    if (group) group.push(element);
    else groups.set(element.pattern, [element]);
  }
  const rank = (pattern: BuildingBlockKind | null) => {
    const index = (BUILDING_BLOCK_READING_ORDER as readonly string[]).indexOf(
      pattern ?? '',
    );
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };
  return [...groups]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([pattern, elements]) => ({ title: titleOf(pattern), elements }));
}

const titleOf = (pattern: BuildingBlockKind | null) => {
  const word = patternLabelOf(pattern) ?? 'Other';
  if (pattern === null) return word;
  return /[^aeiou]y$/u.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
};

function laneEdgesOf(
  drivers: ReturnType<typeof driversOf>,
  nodes: readonly LaidOutNode[],
  fromX: number,
  toX: number,
): LaidOutEdge[] {
  const at = new Map(nodes.map((node) => [node.id, node]));
  const middleOf = (id: string) => {
    const node = at.get(id);
    return node === undefined ? 0 : node.y + node.height / 2;
  };
  const spread = (centre: number, count: number, height: number) => {
    const step = Math.min(
      LANES.anchors,
      (height - 2 * LANES.anchors) / Math.max(1, count - 1),
    );
    return (index: number) => centre + (index - (count - 1) / 2) * step;
  };
  const lines = drivers.flatMap((driver) =>
    driver.ports.map((port) => ({
      driver: driver.id,
      adapter: adapterInId(port),
    })),
  );
  const fromY = new Map<string, number>();
  for (const driver of drivers) {
    const own = lines
      .filter((line) => line.driver === driver.id)
      .sort((a, b) => middleOf(a.adapter) - middleOf(b.adapter));
    const y = spread(middleOf(driver.id), own.length, ACTOR.height);
    own.forEach((line, index) => fromY.set(line.adapter + driver.id, y(index)));
  }
  const toY = new Map<string, number>();
  for (const adapter of new Set(lines.map((line) => line.adapter))) {
    const into = lines
      .filter((line) => line.adapter === adapter)
      .sort((a, b) => middleOf(a.driver) - middleOf(b.driver));
    const y = spread(middleOf(adapter), into.length, ADAPTER.height);
    into.forEach((line, index) => toY.set(adapter + line.driver, y(index)));
  }
  const reach = (line: (typeof lines)[number]) =>
    Math.abs(
      (toY.get(line.adapter + line.driver) ?? 0) -
        (fromY.get(line.adapter + line.driver) ?? 0),
    );
  return [...lines]
    .sort((a, b) => reach(b) - reach(a))
    .map((line, index) => ({
      id: `${line.driver}->${line.adapter}`,
      source: line.driver,
      target: line.adapter,
      kind: 'drives',
      lane: {
        from: {
          x: fromX + LANES.clear,
          y: fromY.get(line.adapter + line.driver) ?? 0,
        },
        to: {
          x: toX - LANES.clear,
          y: toY.get(line.adapter + line.driver) ?? 0,
        },
        x: fromX + LANES.margin + index * LANES.apart,
      },
    }));
}

const rowWidth = (count: number, width: number, gap: number) =>
  count === 0 ? 0 : count * width + (count - 1) * gap;

const stackHeight = (count: number, height: number) =>
  count === 0 ? 0 : count * height + (count - 1) * PORT_GAP;

function placeHexagon(
  hexagon: Hexagon,
  start: number,
): {
  nodes: LaidOutNode[];
  edges: LaidOutEdge[];
  right: number;
  bottom: number;
} {
  const moduleId = hexagon.module.id;
  const { drivingPorts, applicationServices, domainCore, drivenPorts } =
    hexagon;
  const drivers = driversOf(hexagon);
  const sections = sectionsOf(domainCore);
  const columns = Math.min(
    CORE_COLUMNS,
    Math.max(0, ...sections.map(({ elements }) => elements.length)),
  );
  const gridWidth = rowWidth(columns, CARD.width, CARD_GAP);
  const sectionHeight = ({ elements }: Section) => {
    const rows = Math.ceil(elements.length / columns);
    return SECTION_TITLE + rows * CARD.height + (rows - 1) * CARD_GAP;
  };
  const sectionsHeight =
    sections.reduce((sum, section) => sum + sectionHeight(section), 0) +
    Math.max(0, sections.length - 1) * SECTION_GAP;
  const core =
    sections.length === 0
      ? null
      : {
          width: gridWidth + 2 * GAP,
          height: LABEL_BAND + sectionsHeight + GAP,
          cut: CORE_CUT,
        };
  const servicesWidth = rowWidth(
    applicationServices.length,
    CARD.width,
    CARD_GAP,
  );
  const services = applicationServices.length > 0;
  const ring =
    !services && core === null
      ? null
      : {
          width: Math.max(core?.width ?? 0, servicesWidth) + 2 * GAP,
          height:
            LABEL_BAND +
            (services ? CARD.height + GAP : 0) +
            (core?.height ?? 0) +
            (core === null ? 0 : GAP),
          cut: core === null ? RING_CUT : core.cut + Math.round(GAP * DIAGONAL),
        };
  const drivingHeight = stackHeight(drivingPorts.length, PORT.height);
  const drivenHeight = stackHeight(drivenPorts.length, DRIVEN.height);
  const columnsHeight = Math.max(drivingHeight, drivenHeight);
  const sides = [drivingPorts.length > 0, drivenPorts.length > 0];
  const inner =
    ring === null
      ? sides.filter(Boolean).length * PORT.width +
        (sides.every(Boolean) ? COLUMN_GAP : 0)
      : ring.width + (sides.some(Boolean) ? 2 * (PORT.width + COLUMN_GAP) : 0);
  const moduleWidth = inner + 2 * GAP;
  const contentHeight = Math.max(
    ring?.height ?? 0,
    columnsHeight === 0 ? 0 : columnsHeight + 2 * COLUMN_CAPTION,
  );
  const moduleHeight = MODULE_LABEL_BAND + contentHeight + GAP;
  const driven = drivers.reduce((sum, { ports }) => sum + ports.length, 0);
  const driversGap = Math.max(
    OUTSIDE_GAP,
    2 * LANES.margin + Math.max(0, driven - 1) * LANES.apart,
  );
  const driversWidth = drivers.length > 0 ? ACTOR.width + driversGap : 0;
  const inWidth = drivingPorts.length > 0 ? ADAPTER.width + OUTSIDE_GAP : 0;
  const moduleLeft = start + driversWidth + inWidth;
  const centreX = moduleLeft + moduleWidth / 2;
  const centreY = MODULE_LABEL_BAND + contentHeight / 2;
  const nodes: LaidOutNode[] = [];
  const edges: LaidOutEdge[] = [];
  const card = (
    element: PlacedBlock | Hexagon['drivingPorts'][number]['behavior'],
    kind: LaidOutNode['kind'],
    x: number,
    y: number,
    size: { width: number; height: number } = CARD,
  ) =>
    nodes.push({
      id: element.id,
      kind,
      x,
      y,
      ...size,
      label: element.name,
      element,
      selects: element.id,
    });

  const drivingTop = centreY - drivingHeight / 2;
  const drivenTop = centreY - drivenHeight / 2;
  const portLeft = moduleLeft + GAP;
  const drivenLeft = moduleLeft + moduleWidth - GAP - DRIVEN.width;
  const captions: Caption[] = [];
  if (drivingPorts.length > 0)
    captions.push({
      text: 'Driving ports',
      x: portLeft - moduleLeft,
      y: drivingTop - COLUMN_CAPTION,
      width: PORT.width,
    });
  if (drivenPorts.length > 0)
    captions.push({
      text: 'Driven ports',
      x: drivenLeft - moduleLeft,
      y: drivenTop - COLUMN_CAPTION,
      width: DRIVEN.width,
    });
  const columnTop = centreY - columnsHeight / 2 - COLUMN_CAPTION;
  const clearOfColumns =
    columnsHeight === 0
      ? MODULE_CUT.max
      : Math.min(columnTop, moduleHeight - (centreY + columnsHeight / 2)) -
        PORT_GAP;
  const clearOfRing =
    ring === null ? MODULE_CUT.max : ring.cut + Math.round(GAP * DIAGONAL);
  nodes.push({
    id: hexagonId(moduleId),
    kind: 'hexagon',
    x: moduleLeft,
    y: 0,
    width: moduleWidth,
    height: moduleHeight,
    label: hexagon.module.name,
    element: null,
    selects: moduleId,
    change: moduleChangeOf(hexagon),
    cut: Math.max(
      MODULE_CUT.min,
      Math.min(MODULE_CUT.max, clearOfColumns, clearOfRing),
    ),
    captions,
  });

  if (ring !== null) {
    const ringTop = centreY - ring.height / 2;
    nodes.push({
      id: `application:${moduleId}`,
      kind: 'application',
      x: centreX - ring.width / 2,
      y: ringTop,
      width: ring.width,
      height: ring.height,
      label: labelOf('application'),
      element: null,
      selects: moduleId,
      cut: ring.cut,
    });
    let y = ringTop + LABEL_BAND;
    if (services) {
      const first = centreX - servicesWidth / 2;
      for (const [index, service] of applicationServices.entries())
        card(service, 'service', first + index * (CARD.width + CARD_GAP), y);
      y += CARD.height + GAP;
    }
    if (core !== null) {
      const titles: Caption[] = [];
      let top = y + LABEL_BAND;
      for (const section of sections) {
        titles.push({
          text: section.title,
          x: GAP,
          y: top - y,
          width: gridWidth,
        });
        top += SECTION_TITLE;
        for (const [index, element] of section.elements.entries()) {
          const row = Math.floor(index / columns);
          const inRow = Math.min(
            columns,
            section.elements.length - row * columns,
          );
          const first = centreX - rowWidth(inRow, CARD.width, CARD_GAP) / 2;
          card(
            element,
            'element',
            first + (index % columns) * (CARD.width + CARD_GAP),
            top + row * (CARD.height + CARD_GAP),
          );
        }
        top += sectionHeight(section) - SECTION_TITLE + SECTION_GAP;
      }
      nodes.push({
        id: coreId(moduleId),
        kind: 'domainCore',
        x: centreX - core.width / 2,
        y,
        width: core.width,
        height: core.height,
        label: labelOf('domainCore'),
        element: null,
        selects: moduleId,
        cut: core.cut,
        captions: titles,
      });
    }
  }

  const inLeft = moduleLeft - OUTSIDE_GAP - ADAPTER.width;
  for (const [index, { behavior }] of drivingPorts.entries()) {
    const top = drivingTop + index * (PORT.height + PORT_GAP);
    card(behavior, 'drivingPort', portLeft, top, PORT);
    nodes.push({
      id: adapterInId(behavior.id),
      kind: 'adapterIn',
      x: inLeft,
      y: top + (PORT.height - ADAPTER.height) / 2,
      ...ADAPTER,
      label: labelOf('adapterIn'),
      element: null,
      selects: adapterInId(behavior.id),
    });
    edges.push({
      id: `${adapterInId(behavior.id)}->${behavior.id}`,
      source: adapterInId(behavior.id),
      target: behavior.id,
      kind: 'adapts',
    });
  }

  const driverStep = ACTOR.height + DRIVER_GAP;
  const driversTop = centreY - (drivers.length * driverStep - DRIVER_GAP) / 2;
  for (const [index, driver] of drivers.entries())
    nodes.push({
      id: driver.id,
      kind: driver.known ? 'actor' : 'caller',
      x: start,
      y: driversTop + index * driverStep,
      ...ACTOR,
      label: driver.label,
      element: null,
      selects: driver.id,
    });
  edges.push(...laneEdgesOf(drivers, nodes, start + ACTOR.width, inLeft));

  const outLeft = moduleLeft + moduleWidth + OUTSIDE_GAP;
  for (const [index, port] of drivenPorts.entries()) {
    const top = drivenTop + index * (DRIVEN.height + PORT_GAP);
    card(port, 'drivenPort', drivenLeft, top, DRIVEN);
    nodes.push({
      id: adapterOutId(port.id),
      kind: 'adapterOut',
      x: outLeft,
      y: top + (DRIVEN.height - ADAPTER.height) / 2,
      ...ADAPTER,
      label: labelOf('adapterOut'),
      element: null,
      selects: adapterOutId(port.id),
    });
    edges.push({
      id: `${port.id}<-${adapterOutId(port.id)}`,
      source: port.id,
      target: adapterOutId(port.id),
      kind: 'implements',
    });
  }

  return {
    nodes,
    edges,
    right:
      moduleLeft +
      moduleWidth +
      (drivenPorts.length > 0 ? OUTSIDE_GAP + ADAPTER.width : 0),
    bottom: moduleHeight,
  };
}
