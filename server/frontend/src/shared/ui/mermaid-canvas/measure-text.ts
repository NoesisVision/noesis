import type { Measure } from './mermaid-layout.ts';

let measuring: CanvasRenderingContext2D | null = null;

/** A line of words' width in a font, as the page will draw it. */
export const measureText: Measure = (text, font) => {
  measuring ??= document.createElement('canvas').getContext('2d');
  if (measuring === null) return text.length * 7;
  measuring.font = font;
  return measuring.measureText(text).width;
};
