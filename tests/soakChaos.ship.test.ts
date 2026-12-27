import { it } from 'vitest';
import { MODES } from '../src/config/balance';
import { soak } from './soak';

it('soak in ship, chaos: nothing gets stuck or breaks the rules', () => soak('ship', MODES.chaos), 60000);
