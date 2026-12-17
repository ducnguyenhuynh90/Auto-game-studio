// Mực (the dog) and Rùa (the turtle) help with the sea's current mission, not just keep you company.
//  Mực (needs his dog house, so he rides the boat):
//   - barks at the fish your mission needs when one swims by (an honest hint at a real shadow);
//   - once a trip, if none is around, he sniffs one out and it swims in;
//   - when he dives for a fish of his own, he goes for a small mission fish if there is one.
//  Rùa (joins after the Phú Quốc story, the Turtle Buddy relic):
//   - once a trip, dives and guides a mission fish up within reach of your line, and it fights less;
//   - on "fresh catch" missions he calms the water (a wider green zone);
//   - on crate missions he nudges a Mystery Crate your way.
// Legendary fish can't be summoned (they stay rare), but both still point them out.
import { SPECIES_BY_ID, type SeaId } from './data';
import { dogAboard } from './dog';
import { hasRelic } from './items';
import { SEAS_BY_ID, nextMission, type Mission } from './seas';
import type { GameState } from './state';

export interface MissionHelp {
  mission: Mission;
  /** Species the mission needs, if it is a catch mission. */
  species: string | null;
  fresh: boolean;
  crate: boolean;
}

/** The current mission of this sea, as something the helpers can work on (null = nothing to help with). */
export function missionHelp(s: GameState, sea: SeaId): MissionHelp | null {
  const m = nextMission(s, SEAS_BY_ID[sea]);
  if (!m || !m.help) return null;
  const [c, t] = m.progress(s);
  if (c >= t) return null;
  const h = m.help;
  return { mission: m, species: 'species' in h ? h.species : null, fresh: 'fresh' in h, crate: 'crate' in h };
}

export const ruaAboard = (s: GameState): boolean => hasRelic(s.relics, 'turtle');

/** Can a helper bring this species in? Legendaries never come on demand. */
export function summonable(species: string, sea: SeaId): boolean {
  const sp = SPECIES_BY_ID[species];
  return !!sp && sp.rarity < 5 && sp.seas.includes(sea);
}

/** Can Mực carry it back himself? Only small, common-ish fish. */
export function fetchable(species: string, sea: SeaId): boolean {
  const sp = SPECIES_BY_ID[species];
  return !!sp && sp.rarity <= 2 && sp.seas.includes(sea) && !sp.treasure && !sp.crate && sp.size[1] <= 40;
}

/** Rùa's calm water on fresh-catch missions: the reel's green zone is this much wider. */
export const RUA_CALM_ZONE = 1.2;
/** A fish Rùa guides up fights this much less. */
export const RUA_GUIDE_DIFFICULTY = 0.8;
/** Mission barks per trip. */
export const MISSION_BARKS = 3;
/** Mực's fetch chance after a catch, when there is a mission fish he can carry. */
export const MISSION_FETCH_CHANCE = 0.35;

/** One line per helper for the fishing HUD and the Captain's Log ("who is helping with what"). */
export function helperLines(s: GameState, sea: SeaId): string[] {
  const h = missionHelp(s, sea);
  if (!h) return [];
  const out: string[] = [];
  const name = h.species ? SPECIES_BY_ID[h.species].name : '';
  if (dogAboard(s)) {
    if (h.species) out.push(fetchable(h.species, sea) ? `🐕 Mực hunts ${name}s for your mission` : `🐕 Mực barks when a ${name} swims by`);
  } else if (s.stats.sold >= 1 && (h.species || h.crate)) out.push('🐕 Build Mực a dog house and he helps with missions');
  if (ruaAboard(s)) {
    if (h.species) out.push(summonable(h.species, sea) ? `🐢 Rùa guides a ${name} up to your line` : `🐢 Rùa watches for the ${name}`);
    else if (h.fresh) out.push('🐢 Rùa calms the water: easier fresh catches');
    else if (h.crate) out.push('🐢 Rùa nudges a Mystery Crate your way');
  }
  return out;
}
