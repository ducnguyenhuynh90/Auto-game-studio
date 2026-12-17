import { describe, expect, it } from 'vitest';
import { dogFetch } from '../src/core/dog';
import { fetchable, helperLines, missionHelp, summonable } from '../src/core/helpers';
import { makeRng } from '../src/core/rng';
import { newState } from '../src/core/state';
import { SEAS } from '../src/core/seas';
import { SPECIES_BY_ID } from '../src/core/data';
import { hireChecklist, nextHireStep, teamCap, teamRoadmap } from '../src/core/team';
import { explain } from '../src/core/help';

describe('Mực and Rùa help with missions', () => {
  it('every catch mission names a real fish of its own sea', () => {
    for (const sea of SEAS)
      for (const m of sea.missions)
        if (m.help && 'species' in m.help) {
          const sp = SPECIES_BY_ID[m.help.species];
          expect(sp, m.id).toBeDefined();
          expect(sp.seas, m.id).toContain(sea.id);
        }
  });

  it('the current mission is what they work on', () => {
    const s = newState();
    expect(missionHelp(s, 'lagoon')!.fresh).toBe(true); // first mission: fresh catches
    s.missionsDone.push('l_good');
    expect(missionHelp(s, 'lagoon')!.species).toBe('sardine');
  });

  it('legendaries are never summoned; Mực only carries small fish', () => {
    expect(summonable('carp', 'bay')).toBe(false);
    expect(summonable('mackerel', 'lagoon')).toBe(true);
    expect(fetchable('sardine', 'lagoon')).toBe(true);
    expect(fetchable('mackerel', 'lagoon')).toBe(false);
  });

  it('Mực fetches the mission fish when he can, and it counts', () => {
    const s = newState();
    s.dog.house = true;
    const f = dogFetch(s, 'lagoon', makeRng(1), 'sardine')!;
    expect(f.species).toBe('sardine');
    expect(s.dex.sardine.count).toBe(1);
  });

  it('the HUD says who is helping, and nudges toward the dog house', () => {
    const s = newState();
    s.missionsDone.push('l_good');
    s.stats.sold = 1;
    expect(helperLines(s, 'lagoon').join(' ')).toMatch(/dog house/);
    s.dog.house = true;
    s.relics.push('turtle');
    const lines = helperLines(s, 'lagoon').join(' ');
    expect(lines).toMatch(/Mực hunts Sardines/);
    expect(lines).toMatch(/Rùa guides a Sardine/);
  });
});

describe('team roadmap', () => {
  it('adds up to the real team limit', () => {
    const s = newState();
    const all = teamRoadmap(s);
    expect(2 + all.reduce((a, x) => a + x.plus, 0)).toBe(2 + 2 * 7 + 5);
    s.career = { stage: 2, done: [] };
    s.brand = { level: 1, rep: 0 };
    const done = teamRoadmap(s).filter((x) => x.done).reduce((a, x) => a + x.plus, 0);
    expect(2 + done).toBe(teamCap(s));
    expect(teamRoadmap(s).filter((x) => x.next).map((x) => x.kind).sort()).toEqual(['brand', 'road']);
  });

  it('the next step for a new player is to build a workplace', () => {
    const s = newState();
    const n = nextHireStep(s);
    expect(n.go).toBe('island');
    expect(n.text).toMatch(/Build a/);
    expect(hireChecklist(s, 'fisher')[0].ok).toBe(true);
  });

  it('a full team points at the roadmap', () => {
    const s = newState();
    expect(explain(s, 'Team full (2/2)').actions.map((a) => a.action)).toContain('team');
  });
});
