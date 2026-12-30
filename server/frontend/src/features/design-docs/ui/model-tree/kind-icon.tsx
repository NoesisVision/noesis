import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsSplit2,
  IconBlocks,
  IconBooks,
  IconBuildingFactory2,
  IconCategory,
  IconChecklist,
  IconChecks,
  IconCircleCheck,
  IconCircleLetterC,
  IconCircleLetterE,
  IconCircleLetterQ,
  IconDatabase,
  IconDiamond,
  IconFolder,
  IconHandClick,
  IconId,
  IconInfoCircle,
  IconListCheck,
  IconLogin2,
  IconLogout2,
  IconMathFunction,
  IconPackage,
  IconPackages,
  IconPlugConnected,
  IconPoint,
  IconRoute,
  IconScale,
  IconServer,
  IconSettings,
  IconStack2,
  IconShield,
  IconSitemap,
  IconSpeakerphone,
  IconStatusChange,
  IconTool,
  IconTarget,
  IconTransfer,
  IconUser,
  IconWorld,
} from '@tabler/icons-react';
import { BUILDING_BLOCK_KINDS } from '#/shared/model/building-block-kinds.ts';
import type { ElementKind } from '#backend/app/element-id.ts';
import type {
  BuildingBlockKind,
  RuleKind,
} from '#backend/app/system-model/system-model.ts';
import { RULE_KINDS } from '../../rules.ts';
import type { OutlineKind, OutlineNode } from './model-outline.ts';
import classes from './model-tree.module.css';

type IconKind = OutlineKind | Exclude<ElementKind, 'system'>;

const KIND_ICONS = {
  module: IconFolder,
  actor: IconUser,
  manual_process: IconHandClick,
  building_block: IconBlocks,
  behavior: IconActivity,
  property: IconPoint,
  rule: IconScale,
  scenario: IconListCheck,
  group: IconCategory,
  problem: IconTarget,
  decision: IconArrowsSplit2,
  check: IconChecklist,
  deployable_unit: IconPackage,
  library: IconBooks,
  layer: IconStack2,
  deployment_container: IconServer,
} as const satisfies Record<IconKind, unknown>;

const PATTERNS: readonly string[] = [...BUILDING_BLOCK_KINDS, ...RULE_KINDS];
type Pattern = BuildingBlockKind | RuleKind;

const PATTERN_ICONS = {
  aggregate: IconPackages,
  entity: IconId,
  value_object: IconDiamond,
  domain_service: IconSettings,
  application_service: IconRoute,
  repository: IconDatabase,
  factory: IconBuildingFactory2,
  gateway: IconWorld,
  provider: IconPlugConnected,
  publisher: IconSpeakerphone,
  in_adapter: IconLogin2,
  out_adapter: IconLogout2,
  technical_service: IconTool,
  command: IconCircleLetterC,
  event: IconCircleLetterE,
  query: IconCircleLetterQ,
  dto: IconTransfer,
  validation: IconShield,
  state_change: IconStatusChange,
  post: IconChecks,
  computation: IconMathFunction,
  coordination: IconSitemap,
  configuration: IconAdjustments,
} as const satisfies Record<Pattern, unknown>;

const PATTERN_TONES: Partial<Record<Pattern, 'event' | 'query' | 'command'>> = {
  event: 'event',
  query: 'query',
  command: 'command',
};

const CHECK_ICONS = {
  warning: IconAlertTriangle,
  note: IconInfoCircle,
  pass: IconCircleCheck,
} as const;
type CheckLevel = keyof typeof CHECK_ICONS;

const CHECK_TONES: Partial<Record<CheckLevel, 'warning' | 'pass'>> = {
  warning: 'warning',
  pass: 'pass',
};

const isCheckLevel = (value: string): value is CheckLevel =>
  Object.hasOwn(CHECK_ICONS, value);

const isPattern = (value: string): value is Pattern => PATTERNS.includes(value);

function drawingOf(kind: IconKind, pattern: string | null | undefined) {
  if (pattern != null) {
    if (kind === 'check' && isCheckLevel(pattern))
      return { Icon: CHECK_ICONS[pattern], tone: CHECK_TONES[pattern] };
    if (kind !== 'property' && isPattern(pattern))
      return { Icon: PATTERN_ICONS[pattern], tone: PATTERN_TONES[pattern] };
  }
  return { Icon: KIND_ICONS[kind], tone: undefined };
}

export const kindIconOf = (
  kind: OutlineKind,
  pattern: string | null | undefined,
) => drawingOf(kind, pattern).Icon;

export function KindIcon({
  kind,
  pattern,
  size = 20,
}: {
  kind: IconKind;
  pattern: OutlineNode['pattern'] | undefined;
  size?: number;
}) {
  const { Icon, tone } = drawingOf(kind, pattern);
  return (
    <Icon
      size={size}
      stroke={2}
      className={classes.icon}
      data-tone={tone}
      aria-hidden
    />
  );
}
