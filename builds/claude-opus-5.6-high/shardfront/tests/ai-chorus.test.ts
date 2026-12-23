import { it } from 'vitest';
import { fullMatch } from './ai-match';

// This seed once ended in a permanent standoff with both economies mined out.
it('normal AI plays a whole match: Chorus against Helix, through a mined-out endgame', () => fullMatch(['chorus', 'helix'], 2054));
