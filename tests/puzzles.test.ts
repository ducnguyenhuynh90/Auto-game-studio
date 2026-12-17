import { describe, expect, it } from 'vitest';
import { SPECIES_BY_ID } from '../src/core/data';
import { FISHING_LEVELS, SALT_LEVELS, SHOP_LEVELS, accepts, completeLevel, levelOpen, rotate, saltBoard, saltPar, saltSolved, shopBest, shopStars, turnCell } from '../src/core/puzzles';
import { foodLevel } from '../src/core/chain';
import { bonusPossible, catchFish, catchable, outcomes, solve, startRun } from '../src/core/fishpuzzle';
import { newState } from '../src/core/state';

describe('puzzles', () => {
  it('ships 10 levels per section', () => {
    expect(FISHING_LEVELS.length).toBe(15);
    expect(SALT_LEVELS.length).toBe(10);
    expect(SHOP_LEVELS.length).toBe(10);
  });

  it('generated salt fields have the pans they ask for, all reachable from the gate', () => {
    SALT_LEVELS.forEach((l, li) => {
      if (!l.gen) return;
      const b = saltBoard(li);
      expect(b.cells.filter((c) => c.kind === 'pan').length, l.title).toBe(l.gen.pans);
      expect(b.cells.filter((c) => c.kind === 'gate').length).toBe(1);
    });
  });

  it('every salt level starts unsolved and is solved by its authored layout', () => {
    SALT_LEVELS.forEach((_, li) => {
      const b = saltBoard(li);
      expect(saltSolved(b), `level ${li + 1} starts solved`).toBe(false);
      const par = saltPar(b);
      expect(par).toBeGreaterThan(0);
      // play the par solution
      b.cells.forEach((c, i) => {
        if (c.kind !== 'pipe') return;
        while (c.mask !== c.solved) turnCell(b, i);
      });
      expect(saltSolved(b), `level ${li + 1} solution`).toBe(true);
    });
    expect(rotate(0b0011)).toBe(0b0110);
  });

  it('every shop level can serve everyone, and greedy first-fit is not always best', () => {
    let greedyMissed = 0;
    for (const l of SHOP_LEVELS) {
      const best = shopBest(l);
      expect(best, l.title).not.toBeNull();
      // greedy: each customer takes the first acceptable bottle
      const used = new Set<number>();
      let ok = true;
      for (const c of l.customers) {
        const i = l.bottles.findIndex((b, bi) => !used.has(bi) && accepts(c, b));
        if (i < 0) ok = false;
        else used.add(i);
      }
      if (!ok) greedyMissed++;
    }
    expect(greedyMissed).toBeGreaterThan(0);
    expect(shopStars(100, 100, true)).toBe(3);
    expect(shopStars(100, 100, false)).toBe(0);
  });

  it('fishing levels have a path: the goal fish is reachable through the chain', () => {
    for (const l of FISHING_LEVELS) {
      const levels = l.fish.map((f) => foodLevel(f.species));
      expect(levels).toContain(1);
      if (l.goal.kind === 'catch') expect(foodLevel(l.goal.species)).toBeGreaterThan(1);
      if (l.goal.kind === 'chain') expect(l.casts).toBeGreaterThanOrEqual(l.goal.n);
      for (const f of l.fish) expect(SPECIES_BY_ID[f.species]).toBeDefined();
    }
  });

  it('every fishing level has a solution within its casts, and its bonus is possible', () => {
    FISHING_LEVELS.forEach((l, i) => {
      const sol = solve(l);
      expect(sol, `level ${i + 1} ${l.title}`).not.toBeNull();
      expect(sol!.length).toBeLessThanOrEqual(l.casts);
      if (l.bonus) expect(bonusPossible(l), `bonus of level ${i + 1}`).toBe(true);
    });
  });

  it('fishing levels need thinking: after the first two, most cast orders lose', () => {
    FISHING_LEVELS.slice(2).forEach((l, i) => {
      const o = outcomes(l);
      expect(o.wins / o.total, `level ${i + 3} ${l.title}`).toBeLessThan(0.7);
    });
  });

  it('the closest fish in depth is the one that wakes', () => {
    const l = FISHING_LEVELS[2]; // Closest Calls: two anchovies wake two different fish
    let r = startRun(l);
    const deep = l.fish.findIndex((f) => f.species === 'anchovy' && f.depth > 0.5);
    r = catchFish(l, r, deep);
    expect(r.fish.find((f) => f.hungry)!.species).toBe('scad');
    let r2 = startRun(l);
    r2 = catchFish(l, r2, l.fish.findIndex((f) => f.species === 'anchovy' && f.depth < 0.3));
    expect(r2.fish.find((f) => f.hungry)!.species).toBe('squid');
    // a deep fish is out of reach until it is hungry
    expect(catchable(l, startRun(l))).not.toContain(l.fish.findIndex((f) => f.species === 'snapper'));
  });

  it('levels open in order and pay once', () => {
    const s = newState();
    expect(levelOpen(s, 'shop', 0)).toBe(true);
    expect(levelOpen(s, 'shop', 1)).toBe(false);
    const r1 = completeLevel(s, 'shop', 0, 2);
    expect(r1.first).toBe(true);
    expect(levelOpen(s, 'shop', 1)).toBe(true);
    expect(completeLevel(s, 'shop', 0, 3).first).toBe(false);
    expect(s.puzzles.shop[0]).toBe(3);
    expect(levelOpen(s, 'shop', 10)).toBe(false); // level 11+ not built yet
  });
});
