import type { Character } from '../progression/character';

export interface QuestStep { title: string; text: string; zone?: string; target?: string }
export const MAIN_QUEST: QuestStep[] = [
  { title: 'The Last Hearth', text: 'Speak with Prioress Hale by the fire.', zone: 'refuge', target: 'npc:prioress' },
  { title: 'The Ashway', text: 'Cross the Soot March and wake the Ashway waypoint.', zone: 'march', target: 'wp:ashway' },
  { title: 'The Toll', text: 'Find the tollhouse and end the Toll-Keeper.', zone: 'march', target: 'boss' },
  { title: 'The Caged Hand', text: 'Enter the Hollow Archive and free the Artificer on its first floor.', zone: 'archive1', target: 'cage' },
  { title: 'The Castellan’s Key', text: 'Descend to the Redaction. The Castellan holds the way down.', zone: 'archive2', target: 'guardian' },
  { title: 'The Orison', text: 'Descend to the lowest floor and silence the Orison Engine.', zone: 'archive3', target: 'boss' },
  { title: 'Quiet, For Now', text: 'The act is complete. Hunt, or begin a new expedition from any waypoint.' },
];
export const SIDE = {
  hunter: { title: 'The Hunter’s Cache', text: 'Clear the hunter camp in the March and take what they left. (+1 potion capacity)' },
  forge: { title: 'A Lit Forge', text: 'Visit Artificer Ioan in the refuge.' },
};
export interface Line { who: string; role: string; text: string[]; give?: string }

export function talk(npc: string, c: Character): Line {
  const q = c.quests.main ?? 0, rescued = !!c.flags.artificer, n = c.name;
  if (npc === 'prioress') {
    const role = 'Keeper of the refuge';
    if (q === 0) return { who: 'Prioress Hale', role, text: [`You walked in out of the ash on your own two feet, ${n}. That makes you a Warden, whether you like the word or not.`, 'A star fell on Varrow and went on falling, down through the archive, into the old engine under it. Now the engine prays and the dead answer.', 'Take the south gate. Wake the Ashway stone so you can find your way home, then deal with the thing collecting tolls on the archive road.'], give: 'start' };
    if (q === 1) return { who: 'Prioress Hale', role, text: ['The Ashway stone stands in a ring of others, north and east through the March. Touch it. It remembers people.'] };
    if (q === 2) return { who: 'Prioress Hale', role, text: ['The Toll-Keeper was a kind man. Watch his chain: he swings it wide, but he has to stop to breathe. Go sideways, not back.'] };
    if (q === 3) return { who: 'Prioress Hale', role, text: ['Our artificer went down to the Index a month ago with a lamp and a good coat. If the cage is still locked, he is still arguing with it.'] };
    if (q === 4) return { who: 'Prioress Hale', role, text: ['Ioan says the second floor is keyed to its Castellan. Shields face one way. You need not.'] };
    if (q === 5) return { who: 'Prioress Hale', role, text: ['When it opens itself, break the conduits. When it starts the last prayer, do not let it finish.'] };
    return { who: 'Prioress Hale', role, text: [c.difficulty === 'veteran' ? 'Twice, then. You are either very good or very stubborn. The ash does not mind which.' : 'It has gone quiet down there. I have lived long enough to distrust quiet. The stones will take you back, if you want to be sure.'] };
  }
  if (npc === 'quartermaster') return { who: 'Quartermaster Dunmore', role: 'Trade and repairs', text: [q === 0 ? 'Talk to the Prioress before you buy anything. She hates it when I outfit people for the wrong death.' : 'Everything here belonged to someone. Prices are firm. Sympathy is free.'] };
  if (npc === 'healer') return { who: 'Sister Wren', role: 'Mending and unlearning', text: ['Sit. That arm, then the other one. If you have learned something you wish you had not, I can help with that too.'] };
  return { who: 'Artificer Ioan', role: 'Identification, salvage and craft', text: [rescued && !c.flags.forge ? 'A cage, a month, and not one of them asked what I was reading. Here, some dust to start with. Bring me anything with writing on it and I will tell you what it says.' : 'Metal remembers one thing at a time. Tell me which thing you would like it to forget.'], ...(rescued && !c.flags.forge ? { give: 'forge' } : {}) };
}
export const HINTS: { id: string; text: string }[] = [
  { id: 'move', text: 'Hold the left mouse button to walk. Speak with Prioress Hale by the fire.' },
  { id: 'fight', text: 'Left-click an enemy to attack and build Focus. Right-click spends it on your core skill.' },
  { id: 'evade', text: '{evade} evades toward the cursor. Leave the marked ground before the mark fills.' },
  { id: 'potion', text: 'Low on Health? Press {potion0} for a Red Draught.' },
  { id: 'loot', text: 'Click a label to pick up an item. Press {inventory} to open your pack.' },
  { id: 'skill', text: 'You have a skill point. Press {skills} to spend it.' },
  { id: 'gate', text: 'Press {gate} to open a gate back to the refuge.' },
];
export const CREDITS = ['Ashfall Covenant', 'An original browser action RPG', 'Design, code, models, effects, sound and score made for this build', 'Set in Grenze, Grenze Gotisch and Alegreya Sans (SIL Open Font License)', 'Rendered with Babylon.js (Apache 2.0). Interface built with React (MIT)'];
