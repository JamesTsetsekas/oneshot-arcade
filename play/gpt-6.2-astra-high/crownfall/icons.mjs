const paths=[
'<path d="M5 44 32 12 43 7 38 18 12 44 23 25Z" fill="#ffd074"/><path d="m12 42 22-26-6 2 13-9-7 14-1-4z" fill="#fff4c7"/><path d="m6 31 14-16-5 12zm13 15 13-16-3 9z" fill="#e08045"/>',
'<path d="M4 33Q14 13 42 10L32 22 37 13Q21 19 11 33L18 30 6 42z" fill="#b7edd8"/><path d="m20 33 17-13-5 9 7-2-14 12 2-8z" fill="#77ccb6"/><path d="m6 23 9-12 8-2-9 6z" fill="#e3ebae"/>',
'<path d="m12 26 13-13 13 13-13 13Z" fill="#c66c4f" stroke="#ffcc83" stroke-width="2"/><path d="m25 17 5 9-5 8-5-8Z" fill="#ffe6a3"/><path d="m7 15 7 4-5-10 10 7-3-12 7 9m7 17 12-11-6 11 9-2-12 8" fill="#f6ad6e"/>',
'<path d="m4 42 12-18 8-2 7-11 12-6-6 15-12 8-3 7z" fill="#f4ad7e"/><path d="m7 41 20-24-1 6 14-15-10 19-4-1z" fill="#fff3d0"/><path d="m4 30 7-13 12-9-10 13zm20 13 12-16 8-5-9 15z" fill="#d78eac"/>',
'<path d="m9 39 17-21 5 4-17 21z" fill="#d9aa69"/><path d="m15 17 8-9 17 12-7 10z" fill="#bad3be" stroke="#f5e1ad" stroke-width="2"/><path d="m4 35 5-12 2 5zm18 7 10-11 7-2z" fill="#97bda3"/>',
'<path d="M9 14 24 7l15 7-2 15-13 13-13-14z" fill="#77ad99" stroke="#edd9a1" stroke-width="2"/><path d="m24 12 8 5-3 10-5 7z" fill="#d3e3b4"/>',
'<path d="m23 4 4 13 14 7-14 6-3 14-5-14-13-5 14-7z" fill="#e2b5f0"/><path d="m23 15 3 7 6 2-7 4-2 6-2-7-5-3 6-3z" fill="#fff7d3"/><path d="m8 8 3 2-1 4-3-2zm28 25 4 2-2 6-3-3z" fill="#e9d4a6"/>'];
export function icon(k,i){let n=[[0,1,2,3],[4,1,5,4],[6,1,2,6]][k][i],bg=['#653e2b','#285452','#713d35','#634057','#40564c','#365344','#59416c'][n];return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" fill="'+bg+'"/><path d="m0 35 35-35h9L0 44zm18 13L48 18v7L25 48z" fill="#fff" opacity=".055"/><path d="M3 13V3h10m22 42h10V35" fill="none" stroke="#fff1bb" opacity=".38"/>'+paths[n]+'</svg>'}
