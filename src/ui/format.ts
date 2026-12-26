/** Rounds to at most one decimal place, without trailing zeros. */
export const short = (n: number): string => String(Math.round(n * 10) / 10);
export const percent = (fraction: number): string => `+${Math.round(fraction * 100)}%`;
export const seconds = (n: number): string => `${short(n)} s`;
export const whole = (n: number): string => Math.round(n).toLocaleString('en');

export function time(total: number): string {
  const s = Math.floor(total);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
