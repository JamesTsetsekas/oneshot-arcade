import { it } from 'vitest';
import { fullMatch } from './ai-match';

it('normal AI plays a whole match: Helix against Chorus', () => fullMatch(['helix', 'chorus'], 1077));
