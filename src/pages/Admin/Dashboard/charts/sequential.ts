// Number of steps of the sequential ramp (--seq-0 ... --seq-6 in Dashboard.less)
export const SEQ_STEPS = 7;

// Step of the ramp for a value between 0 and max. 0 stays on the surface.
export const seqStep = (value: number, max: number): number | null => {
  if (value <= 0 || max <= 0) return null;
  return Math.min(SEQ_STEPS - 1, Math.floor((value / max) * SEQ_STEPS));
};

export const seqFill = (step: number | null): string =>
  step === null ? "var(--viz-empty)" : `var(--seq-${step})`;
