import { type ComponentProps, createElement, type ElementType } from 'react';

export function wrapComponent<T extends ElementType, Props = never>(
  Component: T,
  name: string,
  defaults?: NoInfer<[Props] extends [never] ? never : Partial<Props>>,
): T {
  function Wrapped(props: ComponentProps<T>) {
    return createElement(Component, { ...defaults, ...props });
  }
  for (const [key, value] of Object.entries(Component)) {
    if (
      !['$$typeof', 'render', 'compare', 'type', 'displayName'].includes(key)
    ) {
      Object.defineProperty(Wrapped, key, {
        value,
        writable: true,
        configurable: true,
      });
    }
  }
  Wrapped.displayName = `DesignSystem.${name}`;
  return Wrapped as unknown as T;
}
