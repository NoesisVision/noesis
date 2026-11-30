/** Waits until the page has finished what the last act set off. */
export type Settle = () => Promise<void>;

/** The button with that label in a part of the page, when the page offers one. */
export function buttonIn(
  part: Element,
  label: string,
): HTMLButtonElement | undefined {
  return [...part.querySelectorAll('button')].find(
    (button) => button.textContent === label,
  );
}

/** The field of that name in a part of the page; a page object asks only for fields it knows are there. */
export function fieldIn(part: Element, name: string): Element {
  const found = part.querySelector(`[name="${name}"]`);
  if (found === null) throw new Error(`The page has no field ${name} here`);
  return found;
}
