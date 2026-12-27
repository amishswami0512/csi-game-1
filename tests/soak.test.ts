import { it } from 'vitest';
import { ARENA_ORDER, BULLET } from '../src/config/balance';
import { soak } from './soak';

it.each(ARENA_ORDER)('soak in %s, normal: nothing gets stuck or breaks the rules', (id) => soak(id, BULLET.maxBounces), 60000);
