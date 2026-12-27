import { it } from 'vitest';
import { ARENA_ORDER, CHAOS } from '../src/config/balance';
import { soak } from './soak';

it.each(ARENA_ORDER)('soak in %s, chaos: nothing gets stuck or breaks the rules', (id) => soak(id, CHAOS.maxBounces), 60000);
