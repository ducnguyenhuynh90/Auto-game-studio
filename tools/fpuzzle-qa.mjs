// Fishing puzzle regression: plays every fishing puzzle in the real FishingScene by following the
// in-game Hint (core/fishpuzzle.ts), landing each fish with a fresh reel. Checks that every level ends
// by itself once the goal is met, earns 3 stars (goal + fresh + bonus), and throws no errors.
// Needs the dev server (npm run dev) on :5173. node tools/fpuzzle-qa.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--mute-audio'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto('http://localhost:5173/?reset=1&scene=fpuzzle&level=1');
await p.waitForTimeout(1500);
const n = await p.evaluate(() => window.__mam.game.scene.constructor && 15);
const fails = [];
for (let lvl = 0; lvl < n; lvl++) {
  const r = await p.evaluate(async (i) => {
    const g = window.__mam.game;
    g.overlays = [];
    g.goFishingPuzzle(i);
    const sc = g.scene;
    if (!sc.brief) return { err: 'no level card' };
    sc.brief = false;
    for (let k = 0; k < 12 && sc.phase !== 'summary'; k++) {
      sc.showHint();
      const f = sc.hintFish;
      if (!f) return { err: `hint found no fish at cast ${k + 1}` };
      sc.castsLeft--;
      sc.target = f;
      f.state = 'hooked';
      sc.reel = { freshness: 0.9 };
      sc.landFish();
      g.overlays = []; // story cards
      sc.closeCard();
    }
    return { phase: sc.phase, res: sc.puzzleResult, castsLeft: sc.castsLeft };
  }, lvl);
  const ok = r.phase === 'summary' && r.res?.met && r.res.stars === 3;
  console.log(`level ${lvl + 1}: ${ok ? 'OK' : 'FAIL'} ${JSON.stringify(r)}`);
  if (!ok) fails.push(lvl + 1);
}
await b.close();
if (errs.length) console.log('ERRORS:\n' + errs.join('\n'));
console.log(fails.length || errs.length ? `fishing puzzle QA failed: ${fails.join(', ')}` : 'fishing puzzle QA passed, no errors');
process.exit(fails.length || errs.length ? 1 : 0);
