const drawings = {
  rifle:
    '<path fill="#334b50" d="M5 26l14-6 9 1 5-5h25l5 3 18-1v4l-19 2-6 4-11 1-4 11-7-2 2-10-7 1-4 6-5-2 3-8-16 6z"/><path fill="#e7c68d" d="M28 19l7-5h22l4 4-9 7H28z"/><path fill="#438c8c" d="M40 15h15l-3 6H37z"/><path fill="#32424a" d="M34 13v-3h16v4z"/><path fill="#cf8353" d="M7 26l12-5 5 1-8 6-9 3z"/>',
  pistol:
    '<path fill="#243e46" d="M19 16h47v11H41l-5 14-11-2 4-15H18z"/><path fill="#d5b77d" d="M18 14h45l4 7H19z"/><path fill="#3d8580" d="M22 14h17v6H22z"/><path fill="#a67750" d="M30 27h9l-4 11-8-1z"/>',
  shot: '<path fill="#364c50" d="M7 29l15-9h14l4-4h38v7H53l-6 6H32l-6 7-5-3 2-5-14 7z"/><path fill="#bb7750" d="M7 28l16-9 8 3-6 6-16 5z"/><path fill="#ebc78e" d="M36 19h33v7H33z"/><path fill="#588980" d="M57 19h16v4H57z"/>',
  med: '<g transform="rotate(32 40 26)"><path fill="#50696a" d="M36 5h10v6h-3v4h4v21H35V15h4v-4h-3z"/><path fill="#ead6a6" d="M33 16h16v16H33z"/><path fill="#bf5a42" d="M39 18h4v3h4v4h-4v4h-4v-4h-4v-4h4z"/><path fill="#45626b" d="M39 34h4v9h-4z"/></g>',
  shield:
    '<path fill="#425965" d="M35 6h14v10l7 7-2 16-8 4H35l-7-6 1-15 6-7z"/><path fill="#86dfd7" d="M33 23h19l-2 13-7 4-10-4z"/><path fill="#eccc9f" d="M34 8h16v6H34z"/><path fill="#f4e9c6" d="M38 25l7-4-2 7h4l-8 8 2-8h-4z"/>',
  wing: '<path fill="currentColor" d="M4 8l29 8 8 12 8-12 29-8-13 14-14 3-10 14-10-14-14-3z"/><path fill="currentColor" d="M39 8h4l2 7-4 6-4-6z"/>',
};
export function icon(k) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 84 48">' +
    (drawings[k] || "") +
    "</svg>"
  );
}
