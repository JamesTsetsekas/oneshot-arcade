const paths:Record<string,string>={
  crown:'<path d="M4 8l5 4 3-8 3 8 5-4-2 10H6L4 8zm3 13h10"/><circle cx="12" cy="3" r="1"/>',
  bolt:'<path d="M13 2 5 13h6l-1 9 9-12h-6l1-8z"/>',
  dash:'<path d="M3 7h9m-7 5h15m-8-6 7 6-7 6m-9-1h6"/>',
  mark:'<path d="M12 3 4 8v8l8 5 8-5V8l-8-5zM4 8l8 5 8-5m-8 5v8"/><path d="M12 3v6m-3 2h6"/>',
  beam:'<path d="M3 19 20 3M5 9l3-4 1 5M15 20l4-4-5-1M8 17l-4-1 1 4 4-1 1-4m6-6 4 1-1-4-4 1-1 4"/>',
  fan:'<path d="M3 19 5 7l7-4 7 2 2 7L3 19zM3 19l9-16M3 19 19 5M3 19l18-7"/>',
  wall:'<path d="M4 8 12 4l8 4v11H4V8zm0 1h16M4 14h16M9 9v5m6 0v5m0-13v3"/>',
  ring:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
  shield:'<path d="M12 3 5 6v5c0 5 4 8 7 10 3-2 7-5 7-10V6l-7-3zm0 4v10m-3-5h6"/>',
  ward:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zm10 6v4m-4 0h8"/><circle cx="12" cy="12" r="2.6"/>',
  tower:'<path d="M5 3h3v4h3V3h2v4h3V3h3v8l-3 3 2 7H6l2-7-3-3V3zm3 11h8M6 21h12"/>',
  gem:'<path d="m12 2 7 10-7 10-7-10 7-10zM5 12h14M12 2l3 10-3 10-3-10 3-10z"/>',
  cross:'<path d="M5 5l14 14M19 5 5 19"/>',
  blade:'<path d="m4 20 3-3m-2-4 6 6m-4-4L19 3l2 0v3L10 18m11-9v6m-3-3h6"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  chevron:'<path d="m6 9 6 6 6-6"/>',
  arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>',
  sound:'<path d="M3 9v6h4l5 4V5L7 9H3zm13 0c2 2 2 4 0 6m2-9c4 3 4 9 0 12"/>',
  mute:'<path d="M3 9v6h4l5 4V5L7 9H3zm13 0 5 6m0-6-5 6"/>',
  book:'<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1zm0 0v15"/>',
  shop:'<path d="M5 8h14l2 13H3L5 8zm3 0V6a4 4 0 0 1 8 0v2"/>',
  gold:'<path d="M12 3 21 8v8l-9 5-9-5V8l9-5zm0 4 5 5-5 5-5-5 5-5z"/>',
};
export const icon=(name:string,extra='')=>`<svg ${extra} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]??paths.gem}</svg>`;
export const heroIcon:Record<string,string>={suri:'bolt',brannoch:'shield',oru:'ward',kesh:'fan',ilyra:'book',vey:'mark'};

