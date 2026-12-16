export function revealRow(
  within: HTMLElement | null,
  path: string,
  behavior?: ScrollBehavior,
): () => void {
  const pending = setTimeout(() => {
    const items = within?.querySelectorAll<HTMLElement>('[data-path]');
    for (const item of items ?? []) {
      if (item.dataset.path !== path) continue;
      item.querySelector<HTMLElement>(':scope > [data-row]')?.scrollIntoView({
        block: 'center',
        ...(behavior === undefined ? {} : { behavior }),
      });
      return;
    }
  }, 0);
  return () => clearTimeout(pending);
}
