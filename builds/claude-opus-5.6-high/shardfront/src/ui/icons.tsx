import type { JSX } from 'react';

/** Original line glyphs on a 24-unit grid. */
const P: Record<string, JSX.Element> = {
  amove: <><path d="M4 20 15 9M12 5l7-1-1 7" /><path d="M5 9l4-4M15 20l5-5" opacity=".55" /></>,
  stop: <path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z M9 9h6v6H9z" />,
  hold: <path d="M5 21V8l7-5 7 5v13M9 21v-8h6v8" />,
  patrol: <path d="M4 9a8 8 0 0 1 14-3l2 2M20 3v5h-5M20 15a8 8 0 0 1-14 3l-2-2M4 21v-5h5" />,
  guard: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM12 8v7M9 12l3 3 3-3" />,
  build: <path d="M4 20h16M6 20V10l6-5 6 5v10M10 20v-5h4v5M12 5V2" />,
  repair: <path d="M14 6a4 4 0 0 1 5-2l-3 3 1 2 2 1 3-3a4 4 0 0 1-6 5L8 20a2 2 0 0 1-3-3l8-8a4 4 0 0 1 1-3z" />,
  return: <path d="M12 3v9M8 8l4 4 4-4M4 14l2 6h12l2-6" />,
  rally: <path d="M6 21V4M6 4l12 3-12 5M3 21h7" />,
  back: <path d="M10 5l-6 6 6 6M4 11h11a5 5 0 0 1 5 5v3" />,
  cancel: <path d="M5 5l14 14M19 5L5 19" />,
  atk: <path d="M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" />,
  arm: <path d="M4 5h16v7l-8 9-8-9zM8 9h8M9.5 13h5" />,
  siege: <path d="M3 20h18M6 20l3-7 9-9M9 13l4 3M17 3l3 3" />,
  lattice: <path d="M12 2l8 5v10l-8 5-8-5V7zM4 7l8 5 8-5M12 12v10" />,
  rift: <path d="M3 21l5-9 3 4 3-11 3 8 4 8zM11 5l2-3" />,
  crown: <path d="M3 18l1-10 5 5 3-9 3 9 5-5 1 10zM4 21h16" />,
  weld: <path d="M13 2L5 13h6l-2 9 9-13h-6z" />,
  spike: <path d="M12 2v20M8 6h8M9 22h6M5 10a8 8 0 0 0 0 6M19 10a8 8 0 0 1 0 6" />,
  brace: <path d="M12 3v8M5 21l4-10h6l4 10M3 21h5M16 21h5M8 7h8" />,
  emplace: <path d="M12 3v11M7 10l5 5 5-5M4 20h16M7 17h10" />,
  rootstep: <path d="M5 4v7a5 5 0 0 0 5 5h9M15 12l4 4-4 4M5 4l-2 3M5 4l3 2" />,
  curl: <path d="M12 21a9 9 0 1 1 9-9 6 6 0 1 1-9-5 3.5 3.5 0 1 0 1 6" />,
  mend: <path d="M12 21C6 17 3 13 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 4-3 8-9 12zM12 9v6M9 12h6" />,
  silence: <path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6" />,
  play: <path d="M7 4l13 8-13 8z" />,
  pause: <path d="M8 4v16M16 4v16" />,
  cancelBuild: <path d="M5 5l14 14M19 5L5 19" />,
};
export const Glyph = ({ id, size = 24 }: { id: string; size?: number }): JSX.Element => (
  <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{P[id] ?? P.stop}</svg>
);

export const OreIcon = (): JSX.Element => <svg className="res ore" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1l4.5 5L8 15 3.5 6z" fill="var(--ore)" /><path d="M8 1L6 6l2 9M3.5 6h9" stroke="#0b1a22" strokeWidth=".9" fill="none" /></svg>;
export const FluxIcon = (): JSX.Element => <svg className="res flux" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="var(--flux)" strokeWidth="2" /><circle cx="8" cy="8" r="2.4" fill="var(--flux)" /></svg>;
export const SupplyIcon = (): JSX.Element => <svg className="res" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 13h12M4 13V7l4-4 4 4v6" fill="none" stroke="var(--ink)" strokeWidth="1.7" /></svg>;
export const WorkerIcon = (): JSX.Element => <svg className="res" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13L10 6M8 3a4 4 0 0 1 5 5" fill="none" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" /></svg>;
export const TimeIcon = (): JSX.Element => <svg className="res" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="var(--ink)" strokeWidth="1.5" /><path d="M8 4.500V8l2.5 1.5" fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" /></svg>;
