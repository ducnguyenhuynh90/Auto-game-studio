// "Your Team": every job on one screen. What a worker does, how much per hour, what training adds,
// who you have, and Hire / Train buttons that explain themselves when they can't be used yet.
// Rules in core/team.ts (team size grows with fame and brand) and core/island.ts (hire, train).
import { analytics } from '../core/analytics';
import { explain } from '../core/help';
import { ROLE, hire, hireCost, isAuto, ROLE_STEP, staffUpgradeCost, trainProblem, trainStaff, type Role } from '../core/island';
import { JOBS, JOB_PITCH, hireChecklist, hireProblem, hireSite, jobRate, nextHireStep, nextTeamGrowth, teamCap, teamRoadmap, teamSize, trainingGain } from '../core/team';
import { sfx } from '../render/audio';
import { COLORS, H, W, font, islandImage, outlinedText, rr, text, type Ctx } from '../render/draw';
import type { Game, Scene } from '../game';
import { helpRoutes, showHelp } from './info';

function fit(ctx: Ctx, s: string, maxW: number, max: number, min: number): number {
  for (let size = max; size > min; size -= 0.5) {
    ctx.font = font(size, 700);
    if (ctx.measureText(s).width <= maxW) return size;
  }
  return min;
}

export class TeamOverlay implements Scene {
  name = 'team';
  covers3d = true;
  t = 0;

  constructor(
    private game: Game,
    /** Highlight one job (opened from a production step). */
    private focus?: Role,
  ) {
    analytics.track('team_open', { size: teamSize(game.state), cap: teamCap(game.state), focus: focus ?? '' });
  }

  update(dt: number): void {
    this.t += dt;
  }

  draw(ctx: Ctx): void {
    const s = this.game.state;
    ctx.fillStyle = '#f6ead2';
    ctx.fillRect(-W, -H, W * 3, H * 3); // the whole screen, past the game view on tall phones
    outlinedText(ctx, 'Your Team', W / 2 - 16, 38, 26, '#fff', COLORS.ink, 6);
    this.game.button(ctx, 'team_close', W - 58, 14, 44, 40, 'x', () => this.game.pop(this), { color: '#8a7a66', dark: '#5f5244', size: 18 });

    // team size: grows with fame and brand
    const size = teamSize(s);
    const cap = teamCap(s);
    ctx.fillStyle = '#fff';
    rr(ctx, 14, 66, W - 28, 92, 14);
    ctx.fill();
    text(ctx, `Team ${size}/${cap}`, 28, 86, 17, COLORS.ink, 'left', 900);
    for (let i = 0; i < Math.min(cap, 14); i++) {
      ctx.fillStyle = i < size ? COLORS.good : 'rgba(43,33,24,0.15)';
      ctx.beginPath();
      ctx.arc(140 + i * 16, 86, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    const grow = `Grows: ${nextTeamGrowth(s)}`;
    text(ctx, grow, 28, 108, fit(ctx, grow, W - 70, 11, 8.5), '#7a5aa8', 'left', 800);
    text(ctx, 'At first you do every step yourself. Each worker takes one step', 28, 128, 10.5, 'rgba(43,33,24,0.8)', 'left', 700);
    text(ctx, 'off your hands, even while the game is closed (up to 4 h).', 28, 143, 10.5, 'rgba(43,33,24,0.8)', 'left', 700);
    this.game.hitArea('team_grow', 14, 66, W - 28, 52, () => this.game.push(new TeamRoadmapOverlay(this.game)));

    // the one next step, and the full roadmap
    const step = nextHireStep(s);
    this.game.button(ctx, 'team_roadmap', 14, 782, W - 28, 46, `🗺 Next: ${step.text.length > 44 ? step.text.slice(0, 43) + '…' : step.text}  ›`, () => this.game.push(new TeamRoadmapOverlay(this.game)), { color: '#7a5aa8', dark: '#4f3a70', size: 13, pulse: this.t < 3 });

    // one card per job
    const cardH = 116;
    JOBS.forEach((role, i) => {
      const y = 166 + i * (cardH + 6);
      const team = s.island.staff.filter((x) => x.role === role);
      const focus = this.focus === role;
      ctx.fillStyle = '#fff';
      rr(ctx, 14, y, W - 28, cardH, 14);
      ctx.fill();
      ctx.strokeStyle = focus ? `rgba(230,126,34,${0.6 + 0.4 * Math.sin(this.t * 5)})` : 'rgba(43,33,24,0.15)';
      ctx.lineWidth = focus ? 3 : 2;
      ctx.stroke();
      const img = islandImage('worker', role);
      if (img) ctx.drawImage(img, 20, y + 8, 48, 48);
      text(ctx, ROLE[role].title, 76, y + 16, 15, COLORS.ink, 'left', 900);
      // who you have
      const hp = hireProblem(s, role);
      const who = team.length
        ? `×${team.length} · Lv ${team.map((x) => x.level).join(', ')}${isAuto(s, ROLE_STEP[role]) ? '' : ' · resting'}`
        : hp?.startsWith('Build a ')
          ? `needs a ${hp.slice(8, -6)}`
          : 'not hired yet';
      text(ctx, who, 76, y + 34, 10.5, team.length ? COLORS.good : '#7a5aa8', 'left', 800);
      text(ctx, JOB_PITCH[role], 22, y + 66, fit(ctx, JOB_PITCH[role], W - 50, 10.5, 8.5), COLORS.ink, 'left', 700);
      const lvl = Math.max(1, ...team.map((x) => x.level));
      const rate = `${team.length ? `Lv ${lvl}` : 'Lv 1'}: ${jobRate(role, lvl)}`;
      text(ctx, rate, 22, y + 84, fit(ctx, rate, W - 50, 10.5, 8.5), '#2a7fb5', 'left', 800);
      text(ctx, trainingGain(role), 22, y + 101, fit(ctx, trainingGain(role), W - 50, 10, 8), 'rgba(43,33,24,0.6)', 'left', 700);

      // Hire
      const cost = hireCost(s, role);
      this.game.button(ctx, `team_hire_${role}`, W - 196, y + 10, 84, 34, cost === 0 ? 'Hire free' : `Hire ${cost}`, () => {
        const tile = hireSite(s, role);
        if (tile === null) return;
        const st = hire(s, tile);
        if (!st) return;
        sfx.upgrade();
        analytics.track('staff_hire', { role, cost, staff: s.island.staff.length, from: 'team' });
        this.game.toast(`${st.name} joined as ${ROLE[role].title}!`, COLORS.good, jobRate(role, 1));
        this.game.commit();
      }, { color: COLORS.good, dark: '#2f7a3b', size: 12, disabled: !!hp, whyNot: () => showHelp(this.game, explain(s, hp ?? '')), pulse: focus && !hp });

      // Train the least experienced worker of this job
      const pupil = [...team].sort((a, b) => a.level - b.level)[0];
      if (pupil) {
        const tp = trainProblem(s, pupil);
        const tc = staffUpgradeCost(pupil);
        this.game.button(ctx, `team_train_${role}`, W - 104, y + 10, 84, 34, tc === null ? 'Max Lv' : `Train ${tc}`, () => {
          if (!trainStaff(s, pupil.uid)) return;
          sfx.upgrade();
          analytics.track('staff_train', { role, level: pupil.level, from: 'team' });
          this.game.toast(`${pupil.name} is now Lv ${pupil.level}!`, '#a35bd6', jobRate(role, pupil.level));
          this.game.commit();
        }, { color: '#a35bd6', dark: '#6f3a96', size: 12, disabled: !!tp, whyNot: () => showHelp(this.game, explain(s, tp ?? '')) });
      }
    });
  }
}

/** "How do I get more staff?": what every hire needs, the next step, and every way the team grows. */
export class TeamRoadmapOverlay implements Scene {
  name = 'team_roadmap';
  covers3d = true;
  t = 0;

  constructor(private game: Game) {
    analytics.track('team_roadmap_open', { size: teamSize(game.state), cap: teamCap(game.state) });
  }

  update(dt: number): void {
    this.t += dt;
  }

  private go(where: 'team' | 'island' | 'road' | 'brand' | 'market'): void {
    analytics.track('team_roadmap_go', { where });
    this.game.pop(this);
    if (where !== 'team') helpRoutes[where]?.(this.game);
  }

  draw(ctx: Ctx): void {
    const s = this.game.state;
    ctx.fillStyle = '#f6ead2';
    ctx.fillRect(-W, -H, W * 3, H * 3); // the whole screen, past the game view on tall phones
    outlinedText(ctx, 'Grow your team', W / 2 - 16, 38, 24, '#fff', COLORS.ink, 6);
    this.game.button(ctx, 'tr_close', W - 58, 14, 44, 40, 'x', () => this.game.pop(this), { color: '#8a7a66', dark: '#5f5244', size: 18 });

    // 1. what a hire needs (shown for the job you most need)
    const step = nextHireStep(s);
    const role = step.role ?? 'brewer';
    ctx.fillStyle = '#fff';
    rr(ctx, 14, 62, W - 28, 128, 14);
    ctx.fill();
    text(ctx, `To hire a ${ROLE[role].title} you need:`, 28, 80, 13.5, COLORS.ink, 'left', 900);
    hireChecklist(s, role).forEach((c, i) => {
      const y = 104 + i * 22;
      ctx.fillStyle = c.ok ? COLORS.good : '#d8473b';
      ctx.beginPath();
      ctx.arc(36, y, 8, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, c.ok ? '✓' : '✗', 36, y + 1, 11, '#fff', 'center', 900);
      text(ctx, c.text, 52, y, 12.5, c.ok ? COLORS.good : COLORS.ink, 'left', 800);
    });
    text(ctx, 'Each worker takes one step off your hands, even offline.', 28, 174, 10.5, 'rgba(43,33,24,0.65)', 'left', 700);

    // 2. the next step, with a button that goes there
    ctx.fillStyle = '#efe4fb';
    rr(ctx, 14, 198, W - 28, 58, 14);
    ctx.fill();
    text(ctx, 'NEXT STEP', 28, 213, 10, '#7a5aa8', 'left', 900);
    ctx.font = font(13, 900);
    let line = step.text;
    while (line.length > 8 && ctx.measureText(line).width > W - 150) line = line.slice(0, -2);
    if (line !== step.text) line = line.trimEnd() + '…';
    text(ctx, line, 28, 236, 13, COLORS.ink, 'left', 900);
    this.game.button(ctx, 'tr_next', W - 104, 210, 82, 36, step.go === 'team' ? 'Hire ›' : 'Go ›', () => this.go(step.go), { color: COLORS.good, dark: '#2f7a3b', size: 14, pulse: true });

    // 3. the roadmap: every way the team grows
    text(ctx, `TEAM ROADMAP · room for ${teamCap(s)} now`, W / 2, 276, 12, 'rgba(43,33,24,0.7)', 'center', 900);
    const steps = teamRoadmap(s);
    const rowH = 43;
    steps.forEach((st, i) => {
      const y = 292 + i * rowH;
      ctx.fillStyle = st.next ? '#fff' : st.done ? 'rgba(92,184,92,0.14)' : 'rgba(255,255,255,0.45)';
      rr(ctx, 14, y, W - 28, rowH - 5, 10);
      ctx.fill();
      if (st.next) {
        ctx.strokeStyle = `rgba(122,90,168,${0.6 + 0.4 * Math.sin(this.t * 4)})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      // the +N badge
      ctx.fillStyle = st.done ? COLORS.good : st.kind === 'road' ? '#e67e22' : '#3a8fd9';
      rr(ctx, 20, y + 7, 40, 24, 8);
      ctx.fill();
      text(ctx, st.done ? '✓' : `+${st.plus}`, 40, y + 20, 13, '#fff', 'center', 900);
      const title = `${st.kind === 'road' ? '🛤' : '🏷'} ${st.title}`;
      const maxW = st.next ? W - 150 : W - 90;
      ctx.font = font(12, 900);
      let tl = title;
      while (tl.length > 8 && ctx.measureText(tl).width > maxW) tl = tl.slice(0, -2);
      if (tl !== title) tl = tl.trimEnd() + '…';
      text(ctx, tl, 68, y + 13, 12, st.done ? 'rgba(43,33,24,0.55)' : COLORS.ink, 'left', 900);
      ctx.font = font(10, 700);
      let dl = st.done ? 'Done' : st.detail;
      while (dl.length > 8 && ctx.measureText(dl).width > maxW) dl = dl.slice(0, -2);
      if (dl !== (st.done ? 'Done' : st.detail)) dl = dl.trimEnd() + '…';
      text(ctx, dl, 68, y + 28, 10, st.next ? '#7a5aa8' : 'rgba(43,33,24,0.55)', 'left', 700);
      if (st.next) this.game.button(ctx, `tr_go_${i}`, W - 82, y + 5, 60, 28, 'Go ›', () => this.go(st.kind), { color: st.kind === 'road' ? '#e67e22' : '#3a8fd9', dark: st.kind === 'road' ? '#a85a14' : '#22609e', size: 13 });
    });
  }
}
