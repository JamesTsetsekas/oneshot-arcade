/** Original cursor art, drawn as small SVGs. */
const svg = (body: string, x: number, y: number, fallback: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32' fill='none' stroke-linejoin='round'>${body}</svg>`)}") ${x} ${y}, ${fallback}`;

const two = (d: string, c: string, w = 2) => `<path d='${d}' stroke='#05090d' stroke-width='${w + 2.6}'/><path d='${d}' stroke='${c}' stroke-width='${w}'/>`;

export const CURSORS = {
  normal: svg(`<path d='M4 3 L23 13 L14.5 15.5 L11.5 24 Z' fill='#e9f2f7' stroke='#05090d' stroke-width='1.8'/><path d='M8 8 L16 12.4 L11.8 13.7' stroke='#2f9bff' stroke-width='1.6'/>`, 4, 3, 'default'),
  attack: svg(two('M16 3v7M16 22v7M3 16h7M22 16h7', '#ff5a44') + two('M10 10l2.5 2.5M22 10l-2.5 2.5M10 22l2.5-2.5M22 22l-2.5-2.5', '#ff5a44', 1.6) + `<circle cx='16' cy='16' r='1.8' fill='#ff5a44'/>`, 16, 16, 'crosshair'),
  gather: svg(two('M16 5l6 8-6 14-6-14z', '#8fe9ff') + two('M10 13h12', '#8fe9ff', 1.4), 16, 16, 'pointer'),
  repair: svg(two('M16 6v20M6 16h20', '#ffc24f', 3.4), 16, 16, 'pointer'),
  target: svg(two('M16 2v6M16 24v6M2 16h6M24 16h6', '#ffd27a') + `<circle cx='16' cy='16' r='8' stroke='#05090d' stroke-width='4.4'/><circle cx='16' cy='16' r='8' stroke='#ffd27a' stroke-width='1.8'/>`, 16, 16, 'crosshair'),
  invalid: svg(`<circle cx='16' cy='16' r='9' stroke='#05090d' stroke-width='5'/><circle cx='16' cy='16' r='9' stroke='#ff5a44' stroke-width='2.2'/>` + two('M10 22L22 10', '#ff5a44', 2.2), 16, 16, 'not-allowed'),
  select: svg(two('M7 12V7h5M20 7h5v5M25 20v5h-5M12 25H7v-5', '#7dffb0', 2), 16, 16, 'pointer'),
  grab: 'grabbing',
} as const;
export type CursorName = keyof typeof CURSORS;
