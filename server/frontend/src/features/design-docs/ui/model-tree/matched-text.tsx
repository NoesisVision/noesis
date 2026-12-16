import { Highlight } from '#/shared/design-system/highlight.tsx';
import { Text } from '#/shared/design-system/text.tsx';

export function MatchedText({
  tokens,
  className,
  dimmed,
  children,
}: {
  tokens: readonly string[];
  className: string;
  dimmed?: boolean;
  children: string;
}) {
  const size = dimmed ? 'xs' : 'sm';
  if (tokens.length === 0) {
    return (
      <Text component="span" size={size} className={className}>
        {children}
      </Text>
    );
  }
  return (
    <Highlight
      component="span"
      size={size}
      className={className}
      highlight={[...tokens]}
    >
      {children}
    </Highlight>
  );
}
