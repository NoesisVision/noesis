import type { Measure } from './mermaid-layout.ts';

let measuring: CanvasRenderingContext2D | null = null;

export const measureText: Measure = (text, font) => {
  measuring ??= document.createElement('canvas').getContext('2d');
  if (measuring === null) return text.length * 7;
  measuring.font = font;
  return measuring.measureText(text).width;
};
