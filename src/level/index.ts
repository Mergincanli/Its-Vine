import type { VineConfig } from '../sim/config.ts';
import type { Level } from '../sim/types.ts';
import { emptyLevel } from './empty.ts';
import { houseLevel } from './house.ts';
import { sandboxLevel } from './sandbox.ts';

export function levelByName(name: string): Level {
  if (name === 'house') return houseLevel();
  if (name === 'sandbox') return sandboxLevel();
  if (name === 'empty') return emptyLevel();
  throw new Error(`unknown level ${name}`);
}

/** Config overrides a level runs with. The sandbox starts with the length of beat 2. */
export function configFor(name: string): Partial<VineConfig> {
  return name === 'sandbox' ? { startMax: 18 } : {};
}
