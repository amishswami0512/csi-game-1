/** Rounds to at most one decimal place, without trailing zeros. */
export const short = (n: number): string => String(Math.round(n * 10) / 10);
export const percent = (fraction: number): string => `+${Math.round(fraction * 100)}%`;
export const seconds = (n: number): string => `${short(n)} s`;
