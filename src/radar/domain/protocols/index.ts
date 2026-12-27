import type { TargetingProtocol } from '../targeting-protocol';
import { AssistAllies } from './assist-allies';
import { AvoidCrossfire } from './avoid-crossfire';
import { AvoidMech } from './avoid-mech';
import { ClosestEnemies } from './closest-enemies';
import { FurthestEnemies } from './furthest-enemies';
import { PrioritizeMech } from './prioritize-mech';

// Preferences apply in this order: prioritize-mech must precede assist-allies.
export const TARGETING_PROTOCOLS: readonly TargetingProtocol[] = [
  new AvoidMech(),
  new AvoidCrossfire(),
  new PrioritizeMech(),
  new AssistAllies(),
  new ClosestEnemies(),
  new FurthestEnemies(),
];
