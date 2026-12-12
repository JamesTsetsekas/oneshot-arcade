import { heroes } from './data'
const icons: Record<string, string> = {
  arrow: 'M8 50L29 26 23 23 55 8 42 41 38 33 12 54 17 42ZM6 38L24 18 36 15 18 31ZM28 56L49 35 44 48Z',
  wind: 'M3 28Q25 24 35 8L57 10Q40 30 3 28M5 41Q27 38 47 21L58 22Q40 43 5 41M10 54Q31 49 43 40L53 40Q38 56 10 54',
  fire: 'M28 57Q4 50 16 22L22 35Q18 21 34 5Q31 22 43 30L44 18Q65 45 38 57Q46 42 33 34Q34 45 28 45Z',
  meteor: 'M7 57L20 33 19 44 55 6 37 37 58 21 33 49 35 39Z M7 38L23 13 39 7Z M27 57L57 35 43 53Z',
  shield: 'M32 5L56 15Q55 45 32 59Q9 45 8 15ZM32 13L17 20Q21 41 32 49L47 20ZM32 21L39 29 32 42 25 29Z',
  star: 'M31 3L38 25 59 32 38 39 31 61 25 39 4 32 25 25ZM31 24L26 32 31 40 36 32ZM47 5L50 12 57 15 50 18 47 24 44 18 38 15 44 12Z',
  moon: 'M47 8A26 26 0 1 0 56 44Q35 57 24 34Q18 15 47 8ZM42 16L47 26 57 30 47 34 42 44 38 34 28 30 38 26Z',
  blade: 'M13 40L44 9 57 6 53 20 24 49 35 53 30 58 6 34 11 30ZM21 40L49 15 24 44ZM6 54L13 45 19 51 10 59Z',
  claw: 'M7 48Q10 19 38 7Q19 23 7 48M17 54Q21 22 54 7Q32 27 17 54M29 58Q33 33 57 21Q40 38 29 58',
  hammer: 'M8 48L28 28 36 36 16 56 10 57ZM14 19L29 4 60 35 44 50ZM28 13L22 19 44 41 50 35Z',
  hook: 'M11 8L21 9 31 20 25 27ZM25 31L31 25 43 37Q56 50 38 56Q23 59 11 42L6 49 7 26 30 34 20 37Q36 56 42 44Z',
  quake:
    'M32 5L42 25 32 42 22 25ZM4 18L21 31 26 45 9 36ZM60 18L44 31 38 45 55 36ZM7 48L31 50 56 48 42 56 32 53 24 57Z',
  wing: 'M30 53Q7 52 5 8Q24 16 31 31Q42 15 59 8Q56 50 35 53L32 59ZM26 41L12 20 20 41ZM38 41L52 20 44 41Z',
  book: 'M7 12Q22 9 30 19L30 55Q24 47 7 48ZM57 12Q42 9 34 19L34 55Q40 47 57 48ZM12 22L25 27 25 24 12 19ZM39 26L52 22 52 19 39 23Z',
  heart:
    'M32 56Q-5 26 12 13Q22 5 32 18Q42 5 52 13Q69 26 32 56ZM30 22L30 30 22 30 22 35 30 35 30 43 35 43 35 35 43 35 43 30 35 30 35 22Z',
  shard: 'M32 4L48 22 32 60 16 22ZM32 13L23 23 32 45ZM7 28L14 35 21 56 8 43ZM57 28L50 35 43 56 56 43Z',
  wave: 'M5 39Q20 6 38 12Q58 18 45 33Q45 21 32 32Q30 44 59 39Q35 65 6 49Q20 48 18 32Z',
  quill: 'M7 58L17 39 21 22 27 30 28 16Q41 5 57 6Q57 30 42 35L33 34 38 39 23 45 17 45ZM20 41L51 11 27 39Z',
  crown: 'M5 14L20 27 32 6 44 27 59 14 51 46 13 46ZM14 50L50 50 48 56 16 56ZM32 24L26 33 32 42 38 33Z',
  eye: 'M3 32Q30 -5 61 32Q32 69 3 32ZM13 32Q31 9 51 32Q32 55 13 32ZM32 21L40 32 32 43 24 32Z',
  sound:
    'M7 24H18L32 12V52L18 40H7ZM38 21Q49 32 38 43L42 46Q56 32 42 17ZM46 13Q66 32 46 51L50 55Q73 32 50 9Z',
  mute: 'M7 24H18L32 12V52L18 40H7ZM39 21L46 28 53 21 57 25 50 32 57 39 53 43 46 36 39 43 35 39 42 32 35 25Z',
}
export function icon(name: string, color = 'currentColor') {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="${color}" fill-rule="evenodd" d="${icons[name] || icons.star}"/></svg>`
}
export function tile(name: string, color: string) {
  return `<span class="tile" style="--c:${color}">${icon(name)}</span>`
}
export function portrait(i: number) {
  const col = heroes[i].color,
    skin = ['#bf7855', '#ffb57b', '#645599', '#6aaf86', '#ffe0c0', '#b495bc'][i],
    shadow = ['#8a4537', '#d46149', '#383364', '#337074', '#d89590', '#765493'][i]
  const hair = ['#a8bacf', '#e63816', '#234659', '#145153', '#874ad2', '#ecdeff'][i],
    shine = ['#f6feff', '#ff9231', '#43d7c5', '#65b650', '#e698ff', '#fffdf9'][i]
  const ink = '#16172f',
    gold = '#ffcc66',
    brass = '#a75c32'
  const path = (c: string, d: string, stroke = '', w = 2) =>
    `<path fill="${c}" d="${d}" ${stroke ? 'stroke="' + stroke + '" stroke-width="' + w + '"' : ''}/>`
  const both = (p: string) => p + '<g transform="translate(220 0) scale(-1 1)">' + p + '</g>'
  const uid = 'p' + i + 'a' + Math.floor(Math.random() * 1e8)
  const gem = (x: number, y: number, r: number, c = col) =>
    `<g transform="translate(${x} ${y}) scale(${r / 10})">${path(gold, 'M0 -17L13 0 0 18 -13 0Z') + path(c, 'M0 -13L9 0 0 14 -9 0Z') + path('#fff9db', 'M0 -12L-7 0 0 3Z')}</g>`
  let art = both(
    path(hair, 'M110 51Q55 38 42 113Q29 185 1 193L27 191 6 228 97 217Z', ink, 4) +
      path(shine, 'M75 72Q50 103 48 148L59 129 49 164 75 139Z'),
  )
  art += path(ink, 'M-5 304V243L36 216 73 206 78 173H142L147 206 184 216 225 243V304Z')
  art += path(shadow, 'M82 164H138L144 216 110 255 76 216Z')
  art += both(
    path(hair, 'M-8 311V246L57 209 95 273 103 310Z') +
      path(ink, 'M-8 239L54 192 69 213 35 237 17 288 -9 293Z') +
      path(brass, 'M-5 229L53 186 72 216 29 247 0 285Z', ink, 3) +
      path(gold, 'M-3 230L54 191 60 202 18 231 0 259Z') +
      path(col, 'M8 237L42 213 18 242 6 269Z'),
  )
  art += both(
    path(shadow, 'M61 126L24 102 40 151 69 172Z', ink, 3) +
      path(skin, 'M55 129L32 114 44 145Z') +
      gem(46, 162, 6),
  )
  art += path(skin, 'M55 96Q61 58 110 58Q159 58 165 96L157 157 144 179 110 202 76 179 63 157Z', ink, 4)
  art += both(
    path(shadow, 'M54 98L64 157 77 179 110 202 84 176 74 146 86 127 81 102Z') +
      path(shadow, 'M61 119L89 127 104 134 83 118Z'),
  )
  art +=
    path(shadow, 'M110 136L102 156 114 159 118 155 111 155Z') +
    path(ink, 'M94 170Q110 174 126 167L112 175 103 175Z')
  art += both(
    path(ink, 'M63 124L99 137 101 143 76 139Z') +
      path('#fff5c7', 'M72 130L97 138 86 143 78 140Z') +
      path(ink, 'M80 132L93 136 91 142 84 144 80 140Z') +
      path(col, 'M83 135L89 136 88 142 84 141Z') +
      path(ink, 'M64 111L97 123 103 132 79 121Z'),
  )
  if (i === 1 || i === 4 || i === 5) {
    art += path(
      hair,
      'M38 146L35 91Q35 39 97 34L82 8 118 31 161 20 153 37Q197 51 186 114L198 168 172 139 167 187 148 130 144 88Q109 113 80 113L99 94 65 108 52 161Z',
      ink,
      4,
    )
    art += path(shine, 'M39 108Q47 42 108 43L96 27 127 40 151 30Q141 53 95 70L122 67 69 90 85 71Z')
    art += path(shine, 'M153 47L180 76 180 116 163 87 154 118 150 68 132 71Z')
    art += path(gold, 'M49 101Q106 49 164 69L170 77Q113 65 49 101Z') + gem(126, 71, 9)
  }
  if (i === 1) {
    art += path('#c92519', 'M-2 162Q38 200 95 192L153 166 184 191 155 245 107 267 42 220Z', ink, 4)
    art += path('#ff6022', 'M0 166L62 194 129 185 73 206 159 184 178 192 101 226 47 219Z')
    art += path('#ffad38', 'M0 166L57 193 40 194Z M163 186L179 192 83 220Z')
    art += path('#8b1824', 'M54 219L103 235 157 212 106 258Z') + gem(154, 216, 12)
    art +=
      path(gold, 'M30 99L50 103 72 78 63 111 47 136 36 122Z') +
      path('#fff7bd', 'M32 100L51 106 62 95 46 119Z')
  }
  if (i === 0) {
    art += both(
      path(hair, 'M48 133L67 151 91 172 110 162V281L82 258 53 245 57 220 39 198Z', ink, 3) +
        path(shine, 'M51 152L74 173 61 171 81 209 58 191 73 225 49 197Z') +
        path(ink, 'M110 161L78 158 53 186 83 173 110 186Z') +
        path(shine, 'M110 159L81 155 60 174 83 167 110 176Z'),
    )
    art += path('#51638a', 'M41 123V74Q110 0 179 74V123L110 102Z', ink, 5)
    art += both(
      path('#a7c8df', 'M46 80L77 50 63 88 91 95 45 103Z') +
        path(gold, 'M106 96L56 90 11 49 21 99 44 117 48 156 64 141 59 111 108 120Z', ink, 3) +
        path(brass, 'M56 103L20 72 31 97 51 111 57 137Z'),
    )
    art += path(gold, 'M110 15L131 57 110 148 89 57Z', ink, 3) + gem(110, 81, 13) + gem(110, 245, 10)
  }
  if (i === 3) {
    art += both(
      path('#194856', 'M110 27L81 51 32 33 51 71 21 76 43 104 56 149 110 138Z', ink, 4) +
        path('#69b546', 'M42 45L84 68 110 38 110 108 88 82 71 101Z') +
        path('#c6e357', 'M28 80L73 94 94 123 60 107Z') +
        path(ink, 'M47 111L104 129 88 147 64 144Z') +
        path('#f6ef63', 'M57 118L94 132 79 138Z') +
        path(ink, 'M74 123L80 125 79 136Z'),
    )
    art += path('#5c9877', 'M78 141L110 127 142 141 155 174 132 203 88 203 65 174Z', ink, 3)
    art +=
      path('#19363f', 'M66 162L110 176 154 162 129 190 91 190Z') +
      both(
        path('#fff2c6', 'M68 143L92 184 74 178Z', ink, 2) +
          path(ink, 'M88 150L104 156 94 159Z') +
          path('#86bf41', 'M44 158L89 203 110 241 52 214 18 181 57 193Z', ink, 3),
      ) +
      gem(110, 89, 12)
  }
  if (i === 2) {
    art += both(
      path('#226084', 'M110 23L83 56 16 10 39 78 8 57 32 114 59 139 99 118 110 146Z', ink, 4) +
        path(shine, 'M26 27L71 67 86 91 55 78Z M18 69L73 107 45 108Z') +
        path(gold, 'M32 110L68 115 100 132 93 116 110 88 110 149 87 130Z') +
        path(ink, 'M48 120L99 135 90 151 64 147Z') +
        path(col, 'M62 128L96 138 76 142Z'),
    )
    art += gem(110, 90, 16)
    art += both(
      path(col, 'M50 196L15 157 23 213 85 249 106 285 101 225Z', ink, 4) +
        path('#2a4372', 'M23 177L45 202 91 225 66 221 85 236 35 208Z') +
        gem(70, 207, 7),
    )
  }
  if (i === 4) {
    art += path(
      '#382456',
      'M-8 122Q4 85 45 69L118 6 186 16 135 36 169 57Q214 53 227 83Q130 54 -8 122Z',
      ink,
      4,
    )
    art +=
      path('#a772ff', 'M12 102Q65 48 184 64Q89 65 12 102Z') +
      path(gold, 'M62 59L104 32 147 51 109 42Z') +
      gem(111, 52, 12)
    art += both(
      path('#48306e', 'M13 162L79 204 110 257 109 287 40 226Z', ink, 3) +
        path(gold, 'M19 171L72 204 102 255 64 210Z'),
    )
  }
  if (i === 5) {
    art += path(ink, 'M55 135L110 155 165 135 150 194 110 230 70 194Z')
    art += both(
      path('#625489', 'M59 141L105 162 94 184 104 211 74 188Z') +
        path(col, 'M66 153L99 174 73 167 99 193 70 177Z') +
        path('#fff', 'M49 99L88 58 79 91 101 79 61 115Z'),
    )
    art += gem(110, 192, 9)
  }
  art += gem(110, 271, 12)
  return `<svg class="portrait" viewBox="0 0 220 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="${uid}" cy="33%" r="72%"><stop stop-color="${col}"/><stop offset="1" stop-color="#12142d"/></radialGradient></defs><path d="M0 0H220V300H0Z" fill="url(#${uid})"/><g stroke="#fff2b7" fill="none" opacity=".45"><circle cx="110" cy="120" r="98"/><circle cx="110" cy="120" r="93"/><path d="M0 9L220 229M220 9L0 229M0 119H220"/></g><g stroke-linejoin="round">${art}</g></svg>`
}
