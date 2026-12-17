// Fishing puzzle rules as a turn-based model: the same rules the fishing scene plays in real time, so
// every level can be checked for a solution in tests and the in-game Hint can point at the next fish.
//
// The rules (shown to the player on the level card):
//  1. Landing a level-L fish makes ONE level-L+1 fish hungry: the one swimming closest in depth to the
//     fish you landed. It rises within reach of your line.
//  2. A hungry fish grabs any bait cast near its depth (within STEAL_DEPTH). Catching it adds a link.
//  3. Catching any other fish breaks the chain: the hungry fish loses interest and leaves for good.
//  4. Fish deeper than the line are out of reach until they get hungry and rise.
//  Jellyfish (timing, not logic) sting a bait that lands on them: the cast is lost and the chain breaks.
import { foodLevel, topLevel } from './chain';
import { BALANCE, SPECIES_BY_ID } from './data';
import type { FishingLevel } from './puzzles';

/** A hungry fish takes a bait landing within this depth of it (screen: ~140 px). */
export const STEAL_DEPTH = 0.33;

/** Where a hungry fish waits: within reach of the line, never right under the boat. */
export function riseDepth(depth: number, reach: number): number {
  return Math.max(0.2, Math.min(depth, reach - 0.1));
}

export function lockedAt(depth: number, reach: number): boolean {
  return depth > reach + 0.02;
}

/** Of the fish that could rise after landing a level-`level` fish at `depth`, the one that does. */
export function pickRiser<T extends { species: string; depth: number; hungry?: boolean }>(fish: T[], level: number, depth: number, top: number, tiebreak: (f: T) => number = () => 0): T | null {
  if (level < 1 || level >= top) return null;
  const pool = fish.filter((f) => !f.hungry && foodLevel(f.species) === level + 1);
  pool.sort((a, b) => Math.abs(a.depth - depth) - Math.abs(b.depth - depth) || tiebreak(a) - tiebreak(b));
  return pool[0] ?? null;
}

interface PFish {
  i: number;
  species: string;
  depth: number;
  hungry: boolean;
}

export interface PuzzleRun {
  fish: PFish[];
  casts: number;
  chain: number;
  bestChain: number;
  links: number;
  breaks: number;
  caught: string[];
}

export function startRun(l: FishingLevel): PuzzleRun {
  return { fish: l.fish.map((f, i) => ({ i, species: f.species, depth: f.depth, hungry: false })), casts: l.casts, chain: 0, bestChain: 0, links: 0, breaks: 0, caught: [] };
}

export function reachOf(l: FishingLevel): number {
  return BALANCE.lineReach[l.line];
}

/** Fish (by level index) that a cast can hook right now. */
export function catchable(l: FishingLevel, r: PuzzleRun): number[] {
  if (r.casts <= 0) return [];
  const reach = reachOf(l);
  const h = r.fish.find((f) => f.hungry);
  return r.fish
    .filter((f) => (f.hungry || !lockedAt(f.depth, reach)) && (!h || f === h || Math.abs(f.depth - h.depth) >= STEAL_DEPTH))
    .map((f) => f.i);
}

/** Lands fish `i` (assumes the reel is won). Returns a new run. */
export function catchFish(l: FishingLevel, r0: PuzzleRun, i: number): PuzzleRun {
  const r: PuzzleRun = { ...r0, fish: r0.fish.map((f) => ({ ...f })), caught: [...r0.caught], casts: r0.casts - 1 };
  const f = r.fish.find((x) => x.i === i)!;
  r.fish = r.fish.filter((x) => x !== f);
  r.caught.push(f.species);
  const lvl = foodLevel(f.species);
  if (f.hungry) r.chain++;
  else {
    const h = r.fish.find((x) => x.hungry);
    if (h) r.fish = r.fish.filter((x) => x !== h); // it loses interest and swims off
    if (h) r.breaks++; // a waiting hungry fish was passed over
    r.chain = lvl ? 1 : 0;
  }
  if (r.chain >= 2) r.links++;
  r.bestChain = Math.max(r.bestChain, r.chain);
  const riser = pickRiser(r.fish, lvl, f.depth, topLevel(l.sea), (x) => x.i);
  if (riser) {
    riser.hungry = true;
    riser.depth = riseDepth(riser.depth, reachOf(l));
  }
  return r;
}

export function goalMet(l: FishingLevel, r: { bestChain: number; links: number; caught: string[] }): boolean {
  if (l.goal.kind === 'chain') return r.bestChain >= l.goal.n;
  if (l.goal.kind === 'links') return r.links >= l.goal.n;
  return r.caught.includes(l.goal.species);
}

/** The bonus (third star) objective, checked when the goal is met. */
export function bonusMet(l: FishingLevel, r: { casts: number; breaks: number; caught: string[] }): boolean {
  const b = l.bonus;
  if (!b) return false;
  if (b.kind === 'spare') return r.casts >= b.n;
  if (b.kind === 'also') return r.caught.includes(b.species);
  return r.breaks === 0;
}

export function bonusText(l: FishingLevel): string {
  const b = l.bonus;
  if (!b) return '';
  if (b.kind === 'spare') return b.n === 1 ? 'Finish with a cast to spare' : `Finish with ${b.n} casts to spare`;
  if (b.kind === 'also') return `Also catch the ${SPECIES_BY_ID[b.species].name}`;
  return 'Never break a chain';
}

/**
 * Shortest list of fish (level indices) that meets the goal from this run, preferring one that also
 * meets the bonus. null = no solution from here.
 */
export function solve(l: FishingLevel, r: PuzzleRun = startRun(l), wantBonus = true): number[] | null {
  let best: number[] | null = null;
  let bestBonus = false;
  const walk = (run: PuzzleRun, path: number[]) => {
    if (goalMet(l, run)) {
      const b = bonusMet(l, run);
      if (!best || (b && !bestBonus) || (b === bestBonus && path.length < best.length)) {
        best = path;
        bestBonus = b;
      }
      return;
    }
    if (best && bestBonus && path.length >= best.length) return;
    for (const i of catchable(l, run)) walk(catchFish(l, run, i), [...path, i]);
  };
  walk(r, []);
  if (wantBonus && l.bonus && !bestBonus) return best;
  return best;
}

/** Whether the bonus can be reached from the start (tests: every bonus is possible). */
export function bonusPossible(l: FishingLevel): boolean {
  let ok = false;
  const walk = (run: PuzzleRun) => {
    if (ok) return;
    if (goalMet(l, run)) {
      ok = bonusMet(l, run);
      return;
    }
    for (const i of catchable(l, run)) walk(catchFish(l, run, i));
  };
  walk(startRun(l));
  return ok;
}

/** Every sequence of casts that meets the goal, counted (tests: levels shouldn't be all-roads-lead-home). */
export function outcomes(l: FishingLevel): { wins: number; total: number } {
  let wins = 0;
  let total = 0;
  const walk = (run: PuzzleRun) => {
    if (goalMet(l, run)) {
      wins++;
      total++;
      return;
    }
    const next = catchable(l, run);
    if (!next.length) {
      total++;
      return;
    }
    for (const i of next) walk(catchFish(l, run, i));
  };
  walk(startRun(l));
  return { wins, total };
}
