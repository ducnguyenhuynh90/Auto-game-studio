// How to play each puzzle section, in plain words, plus the card for each new fishing rule.
// Shown on the first visit to a section, on the level card before a fishing puzzle, and behind every "?".
import type { FishingLevel, Section } from './puzzles';

export interface RuleCard {
  title: string;
  lines: string[];
}

export const HOW_TO: Record<Section, RuleCard> = {
  fishing: {
    title: 'How fishing puzzles work',
    lines: [
      '🎯 Each puzzle has a goal, a few casts and a fixed school of fish. Plan before you cast!',
      '🔢 Every fish has a level: 1 small … 4 giant. The chip under a fish shows it.',
      '🍤 Land a level-1 fish and ONE level-2 fish gets HUNGRY: the one swimming closest in depth to the fish you landed.',
      '⬆️ A hungry fish rises within reach of your line, even from the deep. Catch it to add a link.',
      '💔 Catch any other fish instead and the chain breaks: the hungry fish swims away for good.',
      '👀 While you hold to aim, a dotted arrow shows which fish your catch would wake.',
      '💡 Stuck? Tap Hint and the next fish to catch lights up.',
      '⭐ 1 star: the goal. 2: every catch fresh. 3: the bonus goal too.',
    ],
  },
  salt: {
    title: 'How salt field puzzles work',
    lines: [
      '🌊 Sea water flows from the SEA gate along the channels.',
      '🔄 Tap a channel tile to turn it a quarter turn.',
      '🧂 Connect the water to EVERY salt pan. The counter under the field shows how many are filled.',
      '⭐ Fewer taps = more stars: the ★★★ number is the fewest taps possible.',
      '💡 Start at the gate and follow the water outward, one tile at a time.',
    ],
  },
  shop: {
    title: 'How shop puzzles work',
    lines: [
      '🧑 Every customer says what they will accept: strong enough (°N), not too strong, one recipe, or anything but one.',
      '🍶 Tap a bottle on the shelf, then tap the customer to give it to them.',
      '❤️ Some have a favourite recipe and tip for it: a ♥ shows next to the price.',
      '🎯 Serve everyone. ★★★ for the best total possible, so give the tips to the right people.',
      '💡 Serve the fussiest customer first: the easy ones take almost anything.',
    ],
  },
};

/** The card for a rule a fishing level introduces. */
export const NEW_RULE: Record<NonNullable<FishingLevel['teaches']>, RuleCard> = {
  chain: { title: 'Big fish eat small fish', lines: ['Catch a level-1 fish first.', 'A level-2 fish gets hungry and swims to you. Catch it: that is a chain ×2!'] },
  deep: { title: 'Out of reach? Make it hungry', lines: ['Fish deeper than your line can’t be caught… until they are hungry.', 'A hungry fish rises within reach. Wake the deep one with the right catch.'] },
  closest: { title: 'The closest one wakes', lines: ['Only ONE fish gets hungry: the next level up that swims closest in DEPTH to the fish you landed.', 'Two small fish at different depths can wake two different big fish. Pick the right one!'] },
  links: { title: 'More than one chain', lines: ['Each catch after the first in a chain is a link.', 'When a chain reaches the top, start a new one from the bottom for more links.'] },
  jelly: { title: 'New: jellyfish', lines: ['Jellyfish drift across your lane. A bait that lands on one gets stung:', 'the cast is lost and the chain breaks. Wait for a gap, then cast.'] },
  greedy: { title: 'Hungry fish are greedy', lines: ['A hungry fish grabs ANY bait cast near its depth.', 'To catch something else you must cast far from it, and that breaks the chain.'] },
};

/** The rules every fishing puzzle card repeats (short). */
export const FISHING_RULES_SHORT = [
  'Land level L → the level L+1 fish closest in depth gets hungry and rises.',
  'Catch the hungry fish to add a link. Catch anything else: the chain breaks.',
];
