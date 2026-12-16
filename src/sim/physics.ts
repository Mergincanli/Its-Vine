import RAPIER from '@dimforge/rapier2d-compat';

let ready: Promise<typeof RAPIER> | null = null;

/** Load and initialise the physics engine once. */
export function loadPhysics(): Promise<typeof RAPIER> {
  if (!ready) ready = RAPIER.init().then(() => RAPIER);
  return ready;
}
