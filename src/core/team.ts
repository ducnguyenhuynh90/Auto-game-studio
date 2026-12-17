// Your team: how many staff you may have, what each job does per hour, and why a hire isn't possible.
// You start by doing every step yourself; each hire hands one step to staff, who work even while the
// game is closed. The team grows with fame (Road stages) and brand, so automation is earned.
import { BRAND_STAGES } from './brand';
import { CAREER, career } from './career';
import { BUILDINGS, BUILDINGS_BY_ID, ROLE, STAFF_MAX_LEVEL, brewSeconds, buildingUpgradeCost, fishSeconds, hireCost, saltSeconds, sellSeconds, slots, tourSeconds, type BuildingId, type Role } from './island';
import type { GameState } from './state';

/** You start with room for 2 staff; every Road stage adds 2, every brand stage 1. */
export function teamCap(s: GameState): number {
  return 2 + 2 * career(s).stage + (s.brand?.level ?? 0);
}

export function teamSize(s: GameState): number {
  return s.island.staff.length;
}

/** What raises the team limit next, for the "how do I get more staff?" line. */
export function nextTeamGrowth(s: GameState): string {
  const st = CAREER[career(s).stage];
  const br = BRAND_STAGES[(s.brand?.level ?? 0) + 1];
  const parts: string[] = [];
  if (st) parts.push(`+2 when you become “${st.title}”`);
  if (br) parts.push(`+1 for the “${br.name}” brand`);
  return parts.length ? parts.join(' · ') : 'Your team is as big as it gets.';
}

export const JOBS: Role[] = ['fisher', 'salter', 'brewer', 'seller', 'guide'];

/** The building each job works at. */
export function workplace(role: Role): BuildingId {
  return BUILDINGS.find((b) => b.role === role)!.id;
}

/** One worker's output per hour at a level, in plain words. */
export function jobRate(role: Role, lvl: number): string {
  const perH = (sec: number) => Math.round(3600 / sec);
  switch (role) {
    case 'fisher':
      return `${perH(fishSeconds(lvl))} fish/h`;
    case 'salter':
      return `${perH(saltSeconds(lvl))} salt/h`;
    case 'brewer':
      return `fills a jar every ${Math.round(brewSeconds)}s when 3 fish + 1 salt are ready`;
    case 'seller':
      return `${perH(sellSeconds(lvl))} bottles sold/h`;
    case 'guide':
      return `${perH(tourSeconds(lvl))} tour groups/h`;
  }
}

/** What the job is, in one line, for players who have never hired anyone. */
export const JOB_PITCH: Record<Role, string> = {
  fisher: 'Catches fish for your bucket, so you don’t have to go out every time.',
  salter: 'Rakes sea salt. Brewers need 1 salt for every jar.',
  brewer: 'Fills, seals and opens jars with bucket fish + salt. Leaves your own jars alone.',
  seller: 'Sells the bottles your Brewers made, at your shop’s price (brand raises it).',
  guide: 'Brings tourists: tickets, souvenir bottles and reputation.',
};

/** What training adds, from level 1 up. */
export function trainingGain(role: Role): string {
  switch (role) {
    case 'fisher':
      return 'Each level: +25% speed and rarer fish';
    case 'salter':
      return 'Each level: +25% speed';
    case 'brewer':
      return 'Each level: +1°N per jar, and waits for longer aging (stronger sauce)';
    case 'seller':
      return 'Each level: +25% speed and +5% price';
    case 'guide':
      return 'Each level: +25% more tours';
  }
}

/** Why you can't hire this job right now (null = you can), as a message core/help.ts explains. */
export function hireProblem(s: GameState, role: Role): string | null {
  const place = workplace(role);
  const def = BUILDINGS_BY_ID[place];
  const sites = s.island.buildings.filter((b) => b.id === place);
  if (!sites.length) return `Build a ${def.name} first`;
  if (teamSize(s) >= teamCap(s)) return `Team full (${teamSize(s)}/${teamCap(s)})`;
  const open = sites.find((b) => s.island.staff.filter((x) => x.tile === b.tile).length < slots(b));
  if (!open) {
    const up = sites.map((b) => buildingUpgradeCost(b)).find((c) => c !== null);
    return up ? `Every place at your ${def.name} is taken: upgrade it (${up} coins) for one more` : `Every place at your ${def.name} is taken: build another`;
  }
  const cost = hireCost(s, role);
  if (s.coins < cost) return `Needs ${cost} coins`;
  return null;
}

/** The building tile a new hire of this job would join (the first with a free place). */
export function hireSite(s: GameState, role: Role): number | null {
  const place = workplace(role);
  const b = s.island.buildings.find((x) => x.id === place && s.island.staff.filter((st) => st.tile === x.tile).length < slots(x));
  return b ? b.tile : null;
}

export { ROLE, STAFF_MAX_LEVEL };

// ---------- The team roadmap: how the team grows, step by step ----------

export interface TeamStep {
  kind: 'road' | 'brand';
  /** Road stage index (0-based) or brand level (1-based). */
  index: number;
  title: string;
  plus: number;
  done: boolean;
  /** The next step of its kind: the one to work on now. */
  next: boolean;
  /** Progress in plain words (for the next steps). */
  detail: string;
}

/** Every Road stage (+2 staff) and brand stage (+1), in the order a player usually reaches them. */
export function teamRoadmap(s: GameState): TeamStep[] {
  const stage = career(s).stage;
  const brand = s.brand?.level ?? 0;
  const out: TeamStep[] = [];
  const road = (i: number) => {
    const st = CAREER[i];
    const done = stage > i;
    const next = stage === i;
    let detail = st.theme;
    if (next) {
      const left = st.goals.filter((g) => !career(s).done.includes(g.id) && g.progress(s)[0] < g.progress(s)[1]);
      detail = left.length ? `${st.goals.length - left.length}/${st.goals.length} goals · next: ${left[0].text}` : 'All goals done: open the Road to claim it';
    }
    out.push({ kind: 'road', index: i, title: `Become “${st.title}”`, plus: 2, done, next, detail });
  };
  const brandStep = (lvl: number) => {
    const b = BRAND_STAGES[lvl];
    if (!b) return;
    const done = brand >= lvl;
    const next = brand + 1 === lvl;
    const detail = next ? `${Math.min(s.brand.rep, b.rep)}/${b.rep} reputation · ${b.cost} coins` : `${b.rep} reputation · ${b.cost} coins`;
    out.push({ kind: 'brand', index: lvl, title: `Brand: “${b.name}”`, plus: 1, done, next, detail });
  };
  for (let i = 0; i < CAREER.length; i++) {
    road(i);
    brandStep(i + 1);
  }
  return out;
}

/** The single most useful thing to do next to get (more) staff working, with where to do it. */
export function nextHireStep(s: GameState): { text: string; go: 'team' | 'island' | 'road' | 'brand' | 'market'; role?: Role } {
  const can = JOBS.find((r) => hireProblem(s, r) === null && !s.island.staff.some((x) => x.role === r));
  if (can) return { text: `You can hire a ${ROLE[can].title} right now`, go: 'team', role: can };
  const any = JOBS.find((r) => hireProblem(s, r) === null);
  if (any) return { text: `You can hire another ${ROLE[any].title} right now`, go: 'team', role: any };
  if (teamSize(s) >= teamCap(s)) {
    const r = teamRoadmap(s).find((x) => x.next);
    if (!r) return { text: 'Your team is as big as it gets', go: 'team' };
    return { text: `Team full. Next room: ${r.title} (+${r.plus})`, go: r.kind === 'road' ? 'road' : 'brand' };
  }
  // room on the team: what blocks the first job you don't have yet?
  const missing = JOBS.find((r) => !s.island.staff.some((x) => x.role === r)) ?? JOBS[0];
  const p = hireProblem(s, missing) ?? '';
  if (p.startsWith('Build a ')) return { text: `${p} to hire a ${ROLE[missing].title}`, go: 'island', role: missing };
  if (p.startsWith('Every place')) return { text: `Upgrade your ${BUILDINGS_BY_ID[workplace(missing)].name}: +1 place`, go: 'island', role: missing };
  if (p.startsWith('Needs')) return { text: `Earn ${hireCost(s, missing)} coins to hire a ${ROLE[missing].title}`, go: 'market', role: missing };
  return { text: p || 'Open the island to build workplaces', go: 'island', role: missing };
}

/** The three things every hire needs, checked for one job. */
export function hireChecklist(s: GameState, role: Role): { ok: boolean; text: string }[] {
  const place = BUILDINGS_BY_ID[workplace(role)].name;
  const has = s.island.buildings.some((b) => b.id === workplace(role));
  const room = hireSite(s, role) !== null;
  const cost = hireCost(s, role);
  return [
    { ok: teamSize(s) < teamCap(s), text: `Room on your team (${teamSize(s)}/${teamCap(s)})` },
    { ok: has && room, text: has ? (room ? `A free place at your ${place}` : `A free place at your ${place}: upgrade it`) : `A ${place} on your island` },
    { ok: s.coins >= cost, text: cost === 0 ? 'Free hire' : `${cost} coins (you have ${s.coins})` },
  ];
}
