import { titleCase } from '#/shared/ui/title-case.ts';
import type { ChangeStatus, ChangeType } from '#backend/app/changes/change.ts';

export const CHANGE_STATUS_META: Record<
  ChangeStatus,
  { label: string; color: string }
> = {
  discovery: { label: 'Discovery', color: 'gray' },
  design: { label: 'Design', color: 'violet' },
  implementation: { label: 'Implementation', color: 'brand' },
  done: { label: 'Done', color: 'green' },
};

export const CHANGE_TYPE_META: Record<
  ChangeType,
  { label: string; color: string }
> = {
  feature: { label: 'feature', color: 'green' },
  fix: { label: 'fix', color: 'red' },
  improvement: { label: 'improvement', color: 'teal' },
  chore: { label: 'chore', color: 'gray' },
};

const SWATCH_COLORS = [
  'blue',
  'grape',
  'teal',
  'orange',
  'pink',
  'cyan',
  'lime',
  'indigo',
  'violet',
  'yellow',
] as const;

const SWATCH_HASH_MODULUS = 2_147_483_647;

export function changeSwatchColor(id: string): (typeof SWATCH_COLORS)[number] {
  let hash = 0;
  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) % SWATCH_HASH_MODULUS;
  }
  return SWATCH_COLORS[hash % SWATCH_COLORS.length] ?? SWATCH_COLORS[0];
}

export function changeInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
}

export const CHANGE_STAGES = Object.keys(CHANGE_STATUS_META) as ChangeStatus[];

const DAY_MS = 86_400_000;

export function changeAge(id: string, now: Date): string {
  const made = /^(\d{4})-(\d{2})-(\d{2})/.exec(id);
  if (made === null) return '';
  const [, year, month, day] = made;
  const days = Math.floor(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
      Date.UTC(Number(year), Number(month) - 1, Number(day))) /
      DAY_MS,
  );
  if (days < 1) return 'today';
  if (days < 7) return `${days}d`;
  if (days < 30) return `${Math.floor(days / 7)}w`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;
  return `${Math.floor(days / 365)}y`;
}

export function changeKindLine(change: {
  key?: string | null;
  type: ChangeType;
  status: ChangeStatus;
}): string {
  return [
    change.key,
    titleCase(CHANGE_TYPE_META[change.type].label),
    CHANGE_STATUS_META[change.status].label,
  ]
    .filter(Boolean)
    .join(' · ');
}
