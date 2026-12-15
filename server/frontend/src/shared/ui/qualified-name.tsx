export const shortName = (ref: string): { type: string; name?: string } => {
  const colon = ref.indexOf(':');
  const qualified = ref.slice(colon + 1).trim();
  const type = qualified.slice(qualified.lastIndexOf('.') + 1);
  return colon === -1 ? { type } : { type, name: ref.slice(0, colon).trim() };
};

export const qualifiedOf = (ref: string): string =>
  ref
    .slice(ref.indexOf(':') + 1)
    .trim()
    .replace(/\s*\[[^\]]*\]$/, '');

export const shortLabel = (ref: string): string => {
  const { type, name } = shortName(ref);
  return name ? `${name}: ${type}` : type;
};

export function QualifiedName({ name }: { name: string }) {
  return <>{shortLabel(name)}</>;
}
