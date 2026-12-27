import { it } from 'vitest';
import { MODES } from '../src/config/balance';
import { soak } from './soak';

it('soak in yard, chaos: nothing gets stuck or breaks the rules', () => soak('yard', MODES.chaos), 60000);
