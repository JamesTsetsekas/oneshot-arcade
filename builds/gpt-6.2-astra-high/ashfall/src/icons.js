const shapes={
 crest:'<path d="m32 2 6 16 14-8-6 16 12 5-16 5-10 25-10-25-16-5 12-5-6-16 14 8z" fill="none"/><path d="m32 9 3 17 10 5-10 3-3 19-4-19-10-3 10-5z" fill="currentColor"/><circle cx="32" cy="31" r="18" fill="none" stroke-dasharray="18 5"/>',
 weapon:'<path d="m16 53 24-31 4 3-24 32z" fill="#916749"/><path d="m30 25 2-12 10-7 2 8 10-2-3 11-10 8z" fill="#bab49b"/><path d="m32 13 7 8 4-11m-5 16 13-7M13 51l9 6" fill="none"/><path d="m9 36 11-15 6-3M10 41l8-8" opacity=".6"/>',
 arc:'<path d="M7 48c12 1 29-9 40-29l-9 3L54 6c5 23-9 45-47 49l16-8z" fill="#e9904e"/><path d="M14 47c15-7 23-17 27-29l-7 5 4-13C27 24 27 31 14 38l9-1z" fill="#f4c174"/><path d="m7 39 10-9m-3-5 9-8" fill="none"/>',
 ring:'<path d="M6 46c7-5 11-14 11-24l7 9 7-24 7 25 8-14 2 18 9 11c-12 10-38 11-51-1z" fill="#bb5d36"/><path d="m18 45 8-12 5 5 3-17 6 23z" fill="#ffd88d"/><ellipse cx="32" cy="47" rx="25" ry="8" fill="none"/><path d="m9 16 4-6m37 1 3-6" />',
 dash:'<path d="m8 42 12-13 12-4 5-10 9 4-1 7-9 5-3 10-18 10 9-13z" fill="#a6c7ae"/><path d="m26 20 9-10m-27 22 14-12m-16 24 12-8m22 3 14-9m-15 15 11-6" fill="none"/>',
 potion:'<path d="M24 8h16v6h-3v11c1 5 13 10 13 20 0 16-36 16-36 0 0-9 12-15 13-20V14h-3z" fill="#545153"/><path d="M18 39c8-5 18 6 28-1 9 21-34 23-28 1z" fill="#be5140"/><path d="M25 7h14v6H25z" fill="#b69765"/><path d="M22 38c-5 9-2 12 2 14" fill="none"/>',
 bow:'<path d="M12 54Q54 52 52 8L12 54zM13 51l35-39m-8 0 10-3-2 10" fill="none" stroke-width="3"/>',
 bag:'<path d="M17 19h30l4 32H13zM21 19c0-14 22-14 22 0m-28 12h34m-20-3h6v8h-6z" fill="none" stroke-width="3"/>',
 book:'<path d="M9 14q13-4 23 3 10-7 23-3v35q-13-4-23 3-10-7-23-3zM32 17v35m-17-29 10 2m13 0 11-2" fill="none" stroke-width="3"/>',
 map:'<path d="m9 17 15-5 15 6 16-5v36l-16 5-15-6-15 5zm15-5v36m15-30v36" fill="none" stroke-width="3"/>',
 sound:'<path d="M10 26h11l14-12v36L21 38H10zM41 23q11 9 0 18m5-25q18 16 0 32" fill="none" stroke-width="3"/>',
 pause:'<path d="M21 15v34m21-34v34" stroke-width="6"/>'}
export const icon=(id)=>'<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+shapes[id]+'</svg>'

