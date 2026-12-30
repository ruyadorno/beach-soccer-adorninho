import { SEA } from '../tuning';

/** How far up the sand the water has come, in pixels: in fast, out slowly. */
export function surge(t: number): number {
  const ph = (t / SEA.period) % 1;
  return SEA.reach * (ph < 0.36 ? Math.sin(((ph / 0.36) * Math.PI) / 2) : (1 - (ph - 0.36) / 0.64) ** 1.5);
}

/** The row where the water ends at a point along the pitch. */
export function seaEdge(x: number, t: number): number {
  return SEA.rest - surge(t) + 2.4 * Math.sin(x / 31 + t * 0.6) + 1.3 * Math.sin(x / 12 - t * 0.9);
}
