import type { ItemId } from '../items/items';

const svg = (body: string): string => `<svg viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
const INK = '#0f232c';
const line = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;

/** One small drawing per item, made here so there are no image files. */
export const ITEM_ICON: Record<ItemId, string> = {
  corkVest: svg(`<path d="M9 5l4 3h6l4-3 4 6-4 3v13H9V14l-4-3z" fill="#d9a868" ${line}/><path d="M16 8v19" ${line}/><circle cx="12" cy="17" r="1.3" fill="${INK}"/><circle cx="21" cy="21" r="1.3" fill="${INK}"/>`),
  lodestone: svg(`<path d="M6 6h7v11a3 3 0 006 0V6h7v11a10 10 0 01-20 0z" fill="#8f9fb0" ${line}/><path d="M6 6h7v5H6zM19 6h7v5h-7z" fill="#f1e3c8" ${line}/>`),
  barleySugar: svg(`<path d="M4 10l6 4v4l-6 4zM28 10l-6 4v4l6 4z" fill="#ffd34d" ${line}/><circle cx="16" cy="16" r="7" fill="#ffb347" ${line}/><path d="M12 14c3-3 5 5 8 2" fill="none" ${line}/>`),
  luckyRivet: svg(`<path d="M13 14h6v13l-3 2-3-2z" fill="#9fbac2" ${line}/><path d="M6 14a10 9 0 0120 0z" fill="#93d860" ${line}/><circle cx="16" cy="9" r="1.6" fill="#fff"/>`),
  redThimble: svg(`<path d="M9 27l2-18a5 5 0 0110 0l2 18z" fill="#c9485b" ${line}/><path d="M9 23h14" ${line}/><circle cx="14" cy="12" r="1" fill="#fff"/><circle cx="18" cy="12" r="1" fill="#fff"/><circle cx="16" cy="16" r="1" fill="#fff"/>`),
  springHeel: svg(`<path d="M7 4h9l2 7 8 3v4H7z" fill="#5fa8a0" ${line}/><path d="M9 21h12l-12 3h12l-12 4h12" fill="none" ${line}/>`),
  dampFog: svg(`<path d="M13 4h6v6l5 6v10a3 3 0 01-3 3H11a3 3 0 01-3-3V16l5-6z" fill="#cfe4ea" ${line}/><path d="M10 19c3-3 4 2 7 0s3 1 5-1M10 24c3-3 4 2 7 0s3 1 5-1" fill="none" stroke="#6d93a3" stroke-width="2"/>`),
  tuningPin: svg(`<path d="M10 4v10a6 6 0 0012 0V4M16 20v9" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M10 4v10a6 6 0 0012 0V4M16 20v9" fill="none" stroke="#62adff" stroke-width="3" stroke-linecap="round"/>`),
  thornCuff: svg(`<circle cx="16" cy="16" r="8" fill="none" stroke="${INK}" stroke-width="7"/><circle cx="16" cy="16" r="8" fill="none" stroke="#7d8f55" stroke-width="4"/><path d="M16 1l2 6h-4zM16 31l2-6h-4zM1 16l6 2v-4zM31 16l-6 2v-4z" fill="#d8e0a8" ${line}/>`),
  spareHeartbeat: svg(`<path d="M16 28C4 19 4 8 11 7c3 0 5 3 5 3s2-3 5-3c7 1 7 12-5 21z" fill="#c78bff" ${line}/><path d="M6 17h6l2-4 3 7 2-3h7" fill="none" stroke="#fff" stroke-width="2"/>`),
  paddedWalls: svg(`<path d="M7 4h18v24H7z" fill="#9b7be0" ${line}/><path d="M12 11a7 7 0 010 10M16 9a10 10 0 010 14M20 7a13 13 0 010 18" fill="none" stroke="#fff" stroke-width="2"/>`),
  oldGrudge: svg(`<path d="M5 27L22 6l5-1-1 5L9 28z" fill="#d6c6ff" ${line}/><path d="M6 18l9 9" stroke="#7a4fd0" stroke-width="4" stroke-linecap="round"/>`),
  stoppedClock: svg(`<circle cx="16" cy="17" r="11" fill="#ffd97a" ${line}/><circle cx="16" cy="17" r="8" fill="#fffaf0"/><path d="M16 11v6h5M13 3h6" fill="none" ${line}/><path d="M9 28l14-22" stroke="#ff8f2e" stroke-width="2"/>`),
  bellClapper: svg(`<path d="M16 4c7 0 7 8 8 13l3 5H5l3-5c1-5 1-13 8-13z" fill="#ffb52e" ${line}/><circle cx="16" cy="25" r="4" fill="#fff0c2" ${line}/><path d="M12 9c-1 2-1 4-1 6" fill="none" stroke="#fff" stroke-width="2"/>`),
};
