import { NEU } from './flag.js';
import { CITY_EDGE } from '../layout.js';
import { nearCity, BOX, coastX } from './plan.js';

// „Bin ich in der Stadt?“ – einheitlich für alle Module.

/** In der Stadt? m = Rand in Metern, der noch dazu zählt. */
export const inTown = (x, z, m = 0) => (NEU ? nearCity(x, z, m) : Math.max(Math.abs(x), Math.abs(z)) < CITY_EDGE + m);

/** Abstand zur Stadt in Metern (grob, 0 = drin) */
export function townOut(x, z) {
  if (!NEU) return Math.hypot(Math.max(0, Math.abs(x) - CITY_EDGE), Math.max(0, Math.abs(z) - CITY_EDGE));
  const c = Math.min(BOX.x1, coastX(z));
  return Math.hypot(Math.max(0, BOX.x0 + 20 - x, x - c), Math.max(0, BOX.z0 + 60 - z, z - BOX.z1 + 20));
}
