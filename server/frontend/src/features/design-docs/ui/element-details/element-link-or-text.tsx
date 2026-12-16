import type { ComponentPropsWithRef, ReactNode } from 'react';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { useElementNavigation } from './element-navigation.ts';

export function ElementLinkOrText({
  path,
  className,
  removed = false,
  children,
  ...rest
}: {
  path: string | null | undefined;
  className?: string | undefined;
  removed?: boolean;
  children: ReactNode;
} & Omit<ComponentPropsWithRef<'span'>, 'children' | 'className'> &
  Record<`data-${string}`, unknown>) {
  const { has, select } = useElementNavigation();
  const struck = removed || undefined;
  return path != null && has(path) ? (
    <UnstyledButton
      {...(rest as ComponentPropsWithRef<'button'>)}
      className={className}
      data-link
      data-removed={struck}
      onClick={() => select(path)}
    >
      {children}
    </UnstyledButton>
  ) : (
    <span {...rest} className={className} data-removed={struck}>
      {children}
    </span>
  );
}
