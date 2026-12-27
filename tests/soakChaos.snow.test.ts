import { it } from 'vitest';
import { MODES } from '../src/config/balance';
import { soak } from './soak';

it('soak in snow, chaos: nothing gets stuck or breaks the rules', () => soak('snow', MODES.chaos), 60000);
