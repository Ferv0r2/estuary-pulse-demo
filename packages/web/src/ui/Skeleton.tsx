import type { CSSProperties } from 'react';

/** A placeholder block with a moving light sweep. */
export const Shimmer = ({ w = '100%', h = 14, r = 8, style }: { w?: number | string; h?: number; r?: number; style?: CSSProperties }) => (
  <span className="shimmer" style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />
);
