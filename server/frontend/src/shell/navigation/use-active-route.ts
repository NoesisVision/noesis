import { useMatches } from '@tanstack/react-router';
import { APP_PUBLIC_NAV } from './nav-items.ts';

const allItems = Object.values(APP_PUBLIC_NAV).flat();

export function useActiveRoute() {
  const matches = useMatches();

  const activeItem = [...matches]
    .reverse()
    .map((match) => allItems.find((item) => item.routeId === match.routeId))
    .find((item) => item !== undefined);

  return { activeItem };
}
