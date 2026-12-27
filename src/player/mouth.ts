import { FEEL } from '../config/balance';

/**
 * How far open his mouth is, from 0 to 1. It snaps open with each shot and shuts before the next,
 * so quick guns make it chatter instead of hanging open. `gap` is the time between shots.
 */
export function mouthOpen(sinceShot: number, gap: number): number {
  const { hold, close } = FEEL.mouth;
  const shut = sinceShot - Math.min(hold, gap * 0.3);
  return shut <= 0 ? 1 : Math.exp(-shut / Math.min(close, gap * 0.3));
}
