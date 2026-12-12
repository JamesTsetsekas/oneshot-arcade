export function sky() {
  let seed = 1234
  const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296
  let s = `<svg class="sky" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs>
 <radialGradient id="dusk" cy="56%" r="67%"><stop stop-color="#ffdda3"/><stop offset=".32" stop-color="#de8476"/><stop offset=".64" stop-color="#525087"/><stop offset=".86" stop-color="#172c54"/><stop offset="1" stop-color="#091127"/></radialGradient>
 <linearGradient id="mist" x2="0" y2="1"><stop stop-color="#131737" stop-opacity="0"/><stop offset="1" stop-color="#060c1f"/></linearGradient>
 </defs><path fill="url(#dusk)" d="M0 0H1600V900H0Z"/>`
  for (let i = 0; i < 320; i++)
    s +=
      '<circle fill="#fff9be" opacity="' +
      rnd() +
      '" cx="' +
      rnd() * 1600 +
      '" cy="' +
      rnd() * 420 +
      '" r="' +
      (rnd() * 1.5 + 0.24) +
      '"/>'
  for (let j = 0; j < 36; j++) {
    const x = rnd() * 1600,
      y = 270 + rnd() * 350
    s +=
      '<path fill="#ffcaa1" opacity=".16" d="M' +
      x +
      ' ' +
      y +
      'l-123 2 61 -7 9 -6 35 -2 17 -6 55 14 83 3Z"/>'
  }
  function ruins(x: number, y: number, scale: number, fill: string) {
    s +=
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ') scale(' +
      scale +
      ')" fill="' +
      fill +
      '"><path d="M-104 9L-73 -4 70 -4 95 5 63 33 54 81 18 121 10 92 -10 168 -35 98 -43 38 -72 73Z"/>'
    for (let i = -3; i <= 3; i++) {
      const h = rnd() * 81 + 34 + (3 - Math.abs(i)) * 18
      s +=
        '<g transform="translate(' +
        i * 21 +
        ' 0)"><path d="M-9 2V-' +
        h +
        'h18V2ZM-14 -' +
        h +
        'l14 -40 14 40Z"/><path stroke="#ffdfa2" opacity=".5" stroke-width="3" d="M-4 -' +
        (h - 13) +
        'v14"/></g>'
    }
    s += '</g>'
  }
  for (let j = 0; j < 12; j++) ruins(rnd() * 1600, 340 + rnd() * 290, 0.18 + rnd() * 0.43, '#63517c')
  ruins(70, 454, 1.38, '#222347')
  ruins(1549, 403, 1.13, '#26284d')
  for (let j = 0; j < 3; j++) {
    s += '<path fill="' + ['#242844', '#131a34', '#0a1427'][j] + '" d="M-10 900'
    for (let i = -2; i < 44; i++)
      s += 'L' + i * 40 + ' ' + (611 + j * 70 + rnd() * 76 - Math.abs(i - 20) * 9)
    s += 'V900Z"/>'
  }
  return s + '<path d="M0 430H1600V900H0Z" fill="url(#mist)"/></svg>'
}
