// The Match Lab engine, with no React.
//
// TIMELINE FIRST: at kick-off the whole match is drawn from the model. The
// number of goals for each side is Poisson(λ), and each goal gets a minute
// drawn uniformly from 1 to 90. Every goal and minute the user sees comes from
// this timeline. The running, passing and dribbling in between is VISUAL ONLY:
// it acts out the timeline and does not change it.
import {PlanId} from './assumptions';
import {samplePoisson} from './poissonModel';

export type Side = 0 | 1; // 0 = Rwanda (attacks to the right), 1 = opponent
export type Role = 'GK' | 'DF' | 'MF' | 'FW';

export interface Player {
  side: Side;
  num: number;
  role: Role;
  ax: number; // anchor from formation and plan, in metres
  ay: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number; // top speed, metres per simulated second (visual only)
}

export interface GoalEvent {
  minute: number;
  side: Side;
}

export interface FeedItem {
  minute: number;
  text: string;
  kind: 'info' | 'goal';
  side?: Side;
}

type Phase = 'ready' | 'play' | 'goal' | 'break' | 'full';

interface Tween {
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  t: number;
  dur: number;
  to: number | null; // receiving player index, or null for a shot
}

export const PITCH = {w: 105, h: 68};
/** Real seconds per match minute at 1× speed. */
export const SECONDS_PER_MINUTE = 0.5;

// formations, as (x from own goal line, y), shirt number and role
const RW_433: [number, number, number, Role][] = [
  [5, 34, 1, 'GK'],
  [22, 56, 2, 'DF'],
  [20, 41, 4, 'DF'],
  [20, 27, 5, 'DF'],
  [22, 12, 3, 'DF'],
  [36, 34, 6, 'MF'],
  [41, 49, 8, 'MF'],
  [43, 20, 10, 'MF'],
  [56, 57, 7, 'FW'],
  [59, 34, 9, 'FW'],
  [56, 11, 11, 'FW'],
];
const OPP_442: [number, number, number, Role][] = [
  [5, 34, 1, 'GK'],
  [21, 12, 2, 'DF'],
  [19, 27, 5, 'DF'],
  [19, 41, 4, 'DF'],
  [21, 56, 3, 'DF'],
  [37, 10, 7, 'MF'],
  [35, 27, 6, 'MF'],
  [35, 41, 8, 'MF'],
  [37, 58, 11, 'MF'],
  [54, 28, 9, 'FW'],
  [54, 40, 10, 'FW'],
];

/** How each game plan changes Rwanda's shape (visual). */
const SHAPE: Record<PlanId, {depth: number; width: number; fwDepth: number; fwSpeed: number}> = {
  compact: {depth: -9, width: 0.74, fwDepth: -10, fwSpeed: 1},
  counter: {depth: -8, width: 0.9, fwDepth: 2, fwSpeed: 1.35},
  press: {depth: 11, width: 1.0, fwDepth: 8, fwSpeed: 1.1},
  possession: {depth: 4, width: 1.06, fwDepth: 2, fwSpeed: 1},
  setpiece: {depth: 0, width: 1.0, fwDepth: 0, fwSpeed: 1},
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function drawTimeline(lf: number, la: number, rng: () => number): GoalEvent[] {
  const ev: GoalEvent[] = [];
  const nf = samplePoisson(rng, lf);
  const na = samplePoisson(rng, la);
  for (let i = 0; i < nf; i++) ev.push({minute: 1 + Math.floor(rng() * 90), side: 0});
  for (let i = 0; i < na; i++) ev.push({minute: 1 + Math.floor(rng() * 90), side: 1});
  return ev.sort((a, b) => a.minute - b.minute);
}

export class MatchEngine {
  players: Player[] = [];
  ball = {x: 52.5, y: 34, owner: null as number | null};
  tween: Tween | null = null;
  minute = 0;
  score: [number, number] = [0, 0];
  phase: Phase = 'ready';
  timeline: GoalEvent[];
  bannerSide: Side | null = null;
  private nextGoal = 0;
  private halfDone = false;
  private possession: Side = 0;
  private spell = 0;
  private action = 0;
  private buildUp = 0; // simulated seconds spent in the current build-up
  private pauseLeft = 0;
  private events: FeedItem[] = [];
  private rng: () => number;

  constructor(
    public lf: number,
    public la: number,
    public plan: PlanId,
    public names: [string, string],
    rng: () => number = Math.random,
  ) {
    this.rng = rng;
    this.timeline = drawTimeline(lf, la, rng);
    this.makePlayers();
    this.kickoffPositions(0, true);
  }

  // ---------- setup ----------

  private makePlayers() {
    const s = SHAPE[this.plan];
    this.players = [
      ...RW_433.map(([x, y, num, role]) => {
        const isFw = role === 'FW';
        const ax = role === 'GK' ? x : x + (isFw ? s.fwDepth : s.depth);
        const ay = role === 'GK' ? y : 34 + (y - 34) * s.width;
        return {side: 0 as Side, num, role, ax, ay, x: ax, y: ay, vx: 0, vy: 0, speed: role === 'GK' ? 4 : isFw ? 8 * s.fwSpeed : 7.5};
      }),
      ...OPP_442.map(([x, y, num, role]) => ({
        side: 1 as Side,
        num,
        role,
        ax: PITCH.w - x,
        ay: y,
        x: PITCH.w - x,
        y,
        vx: 0,
        vy: 0,
        speed: role === 'GK' ? 4 : role === 'FW' ? 8 : 7.5,
      })),
    ];
  }

  /** Everyone back to their own half; the given side kicks off. */
  kickoffPositions(side: Side, instant = false) {
    for (const p of this.players) {
      const x = p.side === 0 ? Math.min(p.ax, 48) : Math.max(p.ax, 57);
      if (instant) {
        p.x = x;
        p.y = p.ay;
        p.vx = p.vy = 0;
      }
    }
    const kicker = this.players.findIndex(p => p.side === side && p.role === 'FW');
    const k = this.players[kicker];
    k.x = 52.5 + (side === 0 ? -1 : 1);
    k.y = 34;
    this.ball = {x: 52.5, y: 34, owner: kicker};
    this.tween = null;
    this.possession = side;
    this.spell = 2 + this.rng() * 3;
    this.action = 0.6;
  }

  drainEvents(): FeedItem[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private say(text: string, kind: FeedItem['kind'] = 'info', side?: Side) {
    this.events.push({minute: Math.round(this.minute), text, kind, side});
  }

  start() {
    if (this.phase !== 'ready') return;
    this.phase = 'play';
    this.say(`Kick-off: ${this.names[0]} (4-3-3) against ${this.names[1]} (4-4-2).`);
  }

  // ---------- the loop ----------

  /** Advance by dtReal real seconds at the given speed (1, 2 or 4). */
  step(dtReal: number, speed: number) {
    if (this.phase === 'ready' || this.phase === 'full') {
      this.movePlayers(dtReal);
      return;
    }
    if (this.phase === 'goal' || this.phase === 'break') {
      this.pauseLeft -= dtReal; // banners last in real time
      this.movePlayers(dtReal * speed);
      if (this.pauseLeft <= 0) this.afterPause();
      return;
    }
    const dt = dtReal * speed;
    const goal = this.timeline[this.nextGoal];
    // the clock never runs past a scheduled goal, half-time or full time
    let cap = 90;
    if (!this.halfDone) cap = 45;
    if (goal) cap = Math.min(cap, goal.minute);
    this.minute = Math.min(cap, this.minute + dt / SECONDS_PER_MINUTE);

    if (goal && this.minute >= goal.minute - 5) this.runBuildUp(goal, dt);
    else this.runOpenPlay(dt);

    this.moveBall(dt);
    this.movePlayers(dt);

    if (!goal || goal.minute > 45 || this.halfDone) {
      if (!this.halfDone && this.minute >= 45 && !this.tween) {
        this.halfDone = true;
        this.say(`Half-time: ${this.names[0]} ${this.score[0]}–${this.score[1]} ${this.names[1]}.`);
        this.phase = 'break';
        this.pauseLeft = 1.5;
      } else if (this.halfDone && this.minute >= 90 && !goal) {
        this.minute = 90;
        this.phase = 'full';
        this.say(`Full time: ${this.names[0]} ${this.score[0]}–${this.score[1]} ${this.names[1]}.`);
      }
    }
  }

  private afterPause() {
    if (this.phase === 'goal') {
      const conceding: Side = this.bannerSide === 0 ? 1 : 0;
      this.bannerSide = null;
      this.kickoffPositions(conceding);
      this.phase = 'play';
    } else if (this.phase === 'break') {
      this.kickoffPositions(1);
      this.phase = 'play';
      this.say('Second half under way.');
    }
  }

  /** Jump straight to the final whistle, announcing what is left of the timeline. */
  skipToEnd() {
    if (this.phase === 'ready') this.start();
    while (this.nextGoal < this.timeline.length) {
      const g = this.timeline[this.nextGoal];
      if (!this.halfDone && g.minute > 45) {
        this.minute = 45;
        this.halfDone = true;
        this.say(`Half-time: ${this.names[0]} ${this.score[0]}–${this.score[1]} ${this.names[1]}.`);
      }
      this.minute = g.minute;
      this.scoreGoal(g.side, this.pickScorer(g.side));
    }
    if (!this.halfDone) {
      this.minute = 45;
      this.halfDone = true;
      this.say(`Half-time: ${this.names[0]} ${this.score[0]}–${this.score[1]} ${this.names[1]}.`);
    }
    this.minute = 90;
    this.phase = 'full';
    this.bannerSide = null;
    this.kickoffPositions(0, true);
    this.say(`Full time: ${this.names[0]} ${this.score[0]}–${this.score[1]} ${this.names[1]}.`);
  }

  /** For reduced motion: jump to the next event in the timeline without animating. */
  nextEvent() {
    if (this.phase === 'ready') {
      this.start();
      return;
    }
    if (this.phase === 'full') return;
    const g = this.timeline[this.nextGoal];
    if (!this.halfDone && (!g || g.minute > 45)) {
      this.minute = 45;
      this.halfDone = true;
      this.say(`Half-time: ${this.names[0]} ${this.score[0]}–${this.score[1]} ${this.names[1]}.`);
      return;
    }
    if (g) {
      this.minute = g.minute;
      this.scoreGoal(g.side, this.pickScorer(g.side));
      this.bannerSide = null;
      return;
    }
    this.minute = 90;
    this.phase = 'full';
    this.say(`Full time: ${this.names[0]} ${this.score[0]}–${this.score[1]} ${this.names[1]}.`);
  }

  private pickScorer(side: Side): number {
    const pool = this.players.map((p, i) => ({p, i})).filter(({p}) => p.side === side && p.role !== 'GK');
    const w = pool.map(({p}) => (p.role === 'FW' ? 5 : p.role === 'MF' ? 2 : 0.6));
    let u = this.rng() * w.reduce((a, b) => a + b, 0);
    for (let k = 0; k < pool.length; k++) {
      u -= w[k];
      if (u <= 0) return pool[k].i;
    }
    return pool[0].i;
  }

  private scoreGoal(side: Side, scorer: number) {
    this.score[side]++;
    this.nextGoal++;
    this.bannerSide = side;
    const who = side === 0 ? this.names[0] : this.names[1];
    this.say(`GOAL! ${who}, number ${this.players[scorer].num}. ${this.names[0]} ${this.score[0]}–${this.score[1]} ${this.names[1]}.`, 'goal', side);
  }

  // ---------- open play: possession spells ----------

  private teammates(side: Side) {
    return this.players.map((p, i) => ({p, i})).filter(({p}) => p.side === side);
  }

  private dir(side: Side) {
    return side === 0 ? 1 : -1;
  }

  private runOpenPlay(dt: number) {
    if (this.tween) return;
    this.spell -= dt;
    if (this.spell <= 0) {
      // a new spell: Rwanda has the ball with chance λ_for / (λ_for + λ_against)
      const pRw = this.lf / (this.lf + this.la);
      const side: Side = this.rng() < pRw ? 0 : 1;
      this.spell = 2.5 + this.rng() * 4;
      if (side !== this.possession) {
        // the other team wins the ball: nearest player intercepts
        const near = this.nearest(side, this.ball.x, this.ball.y);
        this.possession = side;
        this.passTo(near, 0.35);
        return;
      }
    }
    const c = this.ball.owner;
    if (c === null) return;
    const carrier = this.players[c];
    if (carrier.side !== this.possession) {
      this.possession = carrier.side;
    }
    this.action -= dt;
    // in open play the carrier never gets closer than ~22 m to goal
    const limit = carrier.side === 0 ? 82 : PITCH.w - 82;
    const tooFar = carrier.side === 0 ? carrier.x > limit : carrier.x < limit;
    if (this.action <= 0 || tooFar) {
      this.action = 0.6 + this.rng() * 0.8;
      this.passTo(this.choosePassTarget(c, tooFar), 0.4 + this.rng() * 0.4);
    }
  }

  private runBuildUp(goal: GoalEvent, dt: number) {
    this.buildUp += dt;
    if (this.tween) return;
    const owner = this.ball.owner;
    if (owner === null || this.players[owner].side !== goal.side) {
      // the scoring side wins the ball back
      this.possession = goal.side;
      this.passTo(this.nearest(goal.side, this.ball.x, this.ball.y), 0.35);
      return;
    }
    const carrier = this.players[owner];
    const d = this.dir(goal.side);
    const goalX = goal.side === 0 ? PITCH.w : 0;
    const distToGoal = Math.abs(goalX - carrier.x);
    // the clock waits at the goal's minute until the attack is close enough
    // (or has gone on long enough), then the shot goes in
    if (this.minute >= goal.minute && (distToGoal < 24 || this.buildUp > 4)) {
      this.shoot(owner, goal.side);
      return;
    }
    this.action -= dt;
    if (this.action <= 0 && distToGoal > 22) {
      this.action = 0.5 + this.rng() * 0.4;
      // forward passes only during a build-up, most advanced teammates first
      const fwd = this.teammates(goal.side)
        .filter(({p, i}) => i !== owner && p.role !== 'GK' && (p.x - carrier.x) * d > 2)
        .sort((a, b) => (b.p.x - a.p.x) * d);
      if (fwd.length) {
        const pick = fwd[Math.floor(this.rng() * Math.min(3, fwd.length))];
        this.passTo(pick.i, 0.4 + this.rng() * 0.3);
      }
    }
  }

  private shoot(owner: number, side: Side) {
    const gx = side === 0 ? PITCH.w + 1.2 : -1.2;
    const gy = 34 + (this.rng() - 0.5) * 6;
    this.tween = {fx: this.ball.x, fy: this.ball.y, tx: gx, ty: gy, t: 0, dur: 0.35, to: null};
    this.ball.owner = null;
    this.shooter = owner;
  }
  private shooter = 0;

  private nearest(side: Side, x: number, y: number): number {
    let best = 0;
    let bd = Infinity;
    this.players.forEach((p, i) => {
      if (p.side !== side || p.role === 'GK') return;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  private choosePassTarget(c: number, backwards: boolean): number {
    const carrier = this.players[c];
    const d = this.dir(carrier.side);
    const mates = this.teammates(carrier.side).filter(({i, p}) => i !== c && (p.role !== 'GK' || this.rng() < 0.05));
    const scored = mates.map(({p, i}) => {
      const ahead = (p.x - carrier.x) * d;
      const dist = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      let s = (backwards ? -ahead : ahead) * 0.6 - Math.abs(dist - 16) * 0.5 + this.rng() * 12;
      if (dist < 5) s -= 20;
      return {i, s};
    });
    scored.sort((a, b) => b.s - a.s);
    return scored[0].i;
  }

  private passTo(target: number, dur: number) {
    const t = this.players[target];
    // lead the receiver slightly
    const tx = clamp(t.x + t.vx * dur * 0.5, 1, PITCH.w - 1);
    const ty = clamp(t.y + t.vy * dur * 0.5, 1, PITCH.h - 1);
    this.tween = {fx: this.ball.x, fy: this.ball.y, tx, ty, t: 0, dur, to: target};
    this.ball.owner = null;
  }

  private moveBall(dt: number) {
    const tw = this.tween;
    if (tw) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      const e = k * (2 - k); // ease out
      this.ball.x = tw.fx + (tw.tx - tw.fx) * e;
      this.ball.y = tw.fy + (tw.ty - tw.fy) * e;
      if (k >= 1) {
        this.tween = null;
        if (tw.to === null) {
          // the shot is in the net: this is the goal the timeline scheduled
          const g = this.timeline[this.nextGoal];
          this.minute = g.minute;
          this.scoreGoal(g.side, this.shooter);
          this.buildUp = 0;
          this.phase = 'goal';
          this.pauseLeft = 2;
        } else {
          this.ball.owner = tw.to;
          this.possession = this.players[tw.to].side;
        }
      }
      return;
    }
    const o = this.ball.owner;
    if (o !== null) {
      const p = this.players[o];
      this.ball.x = p.x + this.dir(p.side) * 0.9;
      this.ball.y = p.y;
    }
  }

  // ---------- steering ----------

  private movePlayers(dt: number) {
    const bx = this.ball.x;
    const by = this.ball.y;
    const owner = this.ball.owner;
    const receiver = this.tween?.to ?? null;
    const shift = (bx - 52.5) * 0.38;
    const yShift = (by - 34) * 0.28;
    const presser = [this.nearest(0, bx, by), this.nearest(1, bx, by)];
    const live = this.phase === 'play';
    this.players.forEach((p, i) => {
      let tx: number;
      let ty: number;
      const d = this.dir(p.side);
      if (p.role === 'GK') {
        const goalX = p.side === 0 ? 4 : PITCH.w - 4;
        tx = goalX + d * Math.max(0, 12 - Math.abs(bx - goalX) / 6);
        ty = 34 + (by - 34) * 0.18;
      } else if (live && i === owner) {
        // the carrier dribbles toward goal, drifting toward the middle
        tx = p.x + d * 10;
        ty = p.y + (34 - p.y) * 0.25;
      } else if (live && i === receiver && this.tween) {
        tx = this.tween.tx;
        ty = this.tween.ty;
      } else if (live && p.side !== this.possession && i === presser[p.side]) {
        tx = bx;
        ty = by;
      } else {
        const attacking = p.side === this.possession;
        tx = p.ax + shift + (live ? (attacking ? 6 : -4) * d : 0);
        ty = p.ay + yShift;
        if (!live && this.phase !== 'full') {
          tx = p.side === 0 ? Math.min(tx, 48) : Math.max(tx, 57);
        }
      }
      tx = clamp(tx, 1, PITCH.w - 1);
      ty = clamp(ty, 1, PITCH.h - 1);
      // steer: accelerate toward the target, capped at top speed, with easing
      const dx = tx - p.x;
      const dy = ty - p.y;
      let vx = dx * 2.2;
      let vy = dy * 2.2;
      const sp = Math.hypot(vx, vy);
      const top = i === owner ? p.speed * 0.75 : p.speed;
      if (sp > top) {
        vx *= top / sp;
        vy *= top / sp;
      }
      p.vx += (vx - p.vx) * Math.min(1, dt * 6);
      p.vy += (vy - p.vy) * Math.min(1, dt * 6);
      p.x = clamp(p.x + p.vx * dt, 0.5, PITCH.w - 0.5);
      p.y = clamp(p.y + p.vy * dt, 0.5, PITCH.h - 0.5);
    });
  }
}

/** W/D/L shares of many quick simulated matches (no animation). */
export function replayMany(lf: number, la: number, n: number, rng: () => number) {
  let w = 0;
  let d = 0;
  for (let i = 0; i < n; i++) {
    const a = samplePoisson(rng, lf);
    const b = samplePoisson(rng, la);
    if (a > b) w++;
    else if (a === b) d++;
  }
  return {win: w / n, draw: d / n, loss: (n - w - d) / n, n};
}
