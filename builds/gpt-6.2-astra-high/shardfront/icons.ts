export const icons: Record<string, string> = {
  ore: '<path d="m5 15 3-10 6-3 6 8-5 11-7 1zM8 5l4 6 2-9m-2 9 3 10m-3-10-7 4m7-4 8-1"/>',
  flux: '<path d="m14 2-9 12h6l-1 8 9-13h-6z"/>',
  people:
    '<circle cx="9" cy="7" r="3"/><path d="M2 20v-3a7 7 0 0 1 14 0v3zM16 4a3 3 0 0 1 0 6m2 3q4 0 4 7"/>',
  supply: '<path d="m3 8 9-5 9 5-9 5zm0 4 9 5 9-5M3 16l9 5 9-5"/>',
  core: '<path d="m2 16 10 6 10-6-5-3V9l-5-7-5 7v4zm5-3 5 4 5-4M7 9l5 4 5-4m-5 4v4m-7 0 7 4 7-4"/>',
  worker:
    '<path d="m3 10 6-3 8 1 5 4-8 4-11-3zm1 4-2 4 3 2 4-4m8 0 1 4 4-2-1-4M9 7l2-4 5 1 1 4M4 11l9 3 8-3"/>',
  guard:
    '<path d="m4 6 7-3 8 3v7l-7 4-8-4zm0 2 8 3 7-4m-7 4v6M6 15l-2 5 4 1 2-5m5 1 2 4 4-2-3-5m-2-5 6-2"/>',
  scout: '<path d="m2 14 9-9 11 4-9 10zm9-9 2 8 9-4M5 15l-2 3m11 1-1 3"/>',
  lancer: '<path d="m2 13 9-5 10 4-9 5zm2 2v4l8 3 8-4v-4M11 9l8-7 2 2-7 7"/>',
  grid: '<path d="m4 19 8-4 8 4-8 3zm8-3V2M6 5l6 3 6-3M6 9l6 3 6-3"/>',
  tap: '<path d="M12 2 7 9l5 5 5-5zm0 12v7m-9-4 9 5 9-5M3 12l4 2v3m14-5-4 2v3"/>',
  bay: '<path d="m2 10 8-5 12 6v7l-8 4-12-6zm0 0 12 6 8-5m-8 5v6M6 8l12 5M8 18v-4"/>',
  rally: '<path d="M5 22V3m0 1q5-5 9 0t7 0v9q-4 4-8 0t-8 0"/>',
  attack: '<path d="m4 20 4-4m-5-3 8 8m-4-7L18 3l4-1-1 5-11 11"/>',
  stop: '<path d="M5 5h14v14H5z"/>',
  brace: '<path d="m12 2 8 4v7l-8 9-8-9V6z"/>',
  move: '<path d="M12 21V3m-7 7 7-7 7 7"/>',
  army: '<path d="m2 15 4-5 4 5-4 4zm6-8 4-5 4 5-4 4zm6 8 4-5 4 5-4 4z"/>',
  build: '<path d="m3 20 10-11 2 2L5 22zm7-14 5-4 7 7-4 4z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zm13-2q6 5 0 10m3-13q9 8 0 16"/>',
  target:
    '<circle cx="12" cy="12" r="7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
  time: '<circle cx="12" cy="12" r="8"/><path d="M12 6v6l4 2"/>',
  book: '<path d="M3 4q5-2 9 2 4-4 9-2v15q-5-2-9 1-4-3-9-1zm9 2v14"/>',
};
export function icon(k: string) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
    (icons[k] || icons.target) +
    "</svg>"
  );
}
export const logo =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#cab5ff" d="m21 1-8 18 7 12 4-16zM10 10l-6 9 12 16 1-7zm18 0 8 7-13 20 3-15z"/></svg>';
