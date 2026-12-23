/** Rarity is always communicated by colour + shape + name prefix (never colour alone). */
export interface RarityDef { name: string; shape: 'circle' | 'chevron' | 'diamond' | 'crown' | 'star'; color: string; cbColor: string }

export const RARITIES: readonly RarityDef[] = [
  { name: 'Field', shape: 'circle', color: '#b9c0bd', cbColor: '#c9c9c9' },
  { name: 'Tuned', shape: 'chevron', color: '#69d27a', cbColor: '#009e73' },
  { name: 'Advanced', shape: 'diamond', color: '#4fa8ff', cbColor: '#56b4e9' },
  { name: 'Masterwork', shape: 'crown', color: '#b47cff', cbColor: '#cc79a7' },
  { name: 'Prototype', shape: 'star', color: '#ffc04a', cbColor: '#f0e442' },
];

export const R_FIELD = 0, R_TUNED = 1, R_ADVANCED = 2, R_MASTER = 3, R_PROTO = 4;
