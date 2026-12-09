export interface Series {
  key: string;
  label: string;
  // A CSS color, usually one of the --viz-* variables
  color: string;
  // Dash pattern of a line (SVG stroke-dasharray), solid when not set
  dash?: string;
}

// Lines drawn together differ by their dash pattern, not only their shade
export const LINE_DASHES = [undefined, "7 4", "2 3"];

// Any record: the values are read by key
export type Row = object;

export const num = (row: Row, key: string): number =>
  Number((row as Record<string, unknown>)[key]) || 0;

export const str = (row: Row, key: string): string =>
  String((row as Record<string, unknown>)[key]);
