// Prints each fishing puzzle's shortest solution, whether the bonus is possible, and how many cast
// orders win (a level where almost every order wins needs no thinking). npx vite-node tools/fpuzzle-check.ts
import { FISHING_LEVELS } from '../src/core/puzzles';
import { bonusPossible, outcomes, solve } from '../src/core/fishpuzzle';

FISHING_LEVELS.forEach((l, i) => {
  const sol = solve(l);
  const o = outcomes(l);
  const names = sol?.map((k) => `${l.fish[k].species}@${l.fish[k].depth}`).join(' → ') ?? 'NO SOLUTION';
  console.log(`${String(i + 1).padStart(2)} ${l.title.padEnd(22)} casts ${l.casts} | bonus ${bonusPossible(l) ? 'ok ' : 'NO '} | wins ${o.wins}/${o.total} | ${names}`);
});
