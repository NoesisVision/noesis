import type { Rect } from './geometry.ts';

export const selectionAfterClick = (
  held: readonly string[],
  id: string,
  adding: boolean,
): readonly string[] =>
  !adding
    ? held.length === 1 && held[0] === id
      ? []
      : [id]
    : held.includes(id)
      ? held.filter((each) => each !== id)
      : [...held, id];

export interface BoxedCard {
  id: string;
  rect: Rect;
  holds: boolean;
}

const touches = (a: Rect, b: Rect) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

const takesIn = (box: Rect, rect: Rect) =>
  rect.x >= box.x &&
  rect.y >= box.y &&
  rect.x + rect.width <= box.x + box.width &&
  rect.y + rect.height <= box.y + box.height;

export const selectionInBox = (
  box: Rect,
  cards: readonly BoxedCard[],
): string[] =>
  cards
    .filter(
      ({ rect, holds }) => touches(box, rect) && !(holds && takesIn(rect, box)),
    )
    .map(({ id }) => id);
