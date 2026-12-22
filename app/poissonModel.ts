// The probability model, with no React. Everything here is plain maths that
// the course taught: the Poisson distribution, the score (log10
// likelihood), and the Normal distribution for "plausible worlds".

export const MAX_GOALS = 12;

/** Poisson probability of exactly k goals when the rate is lam. */
export function pois(k: number, lam: number): number {
  if (lam <= 0) return k === 0 ? 1 : 0;
  let logp = -lam + k * Math.log(lam);
  for (let i = 2; i <= k; i++) logp -= Math.log(i);
  return Math.exp(logp);
}

/** Probabilities for 0..MAX_GOALS goals, renormalised to sum to 1. */
export function pmfVector(lam: number, max = MAX_GOALS): number[] {
  const v = Array.from({length: max + 1}, (_, k) => pois(k, lam));
  const s = v.reduce((a, b) => a + b, 0);
  return v.map(p => p / s);
}

export interface WDL {
  win: number;
  draw: number;
  loss: number;
}

/** P(win), P(draw), P(loss) when goals for ~ Pois(lf) and against ~ Pois(la), independent. */
export function wdl(lf: number, la: number): WDL {
  const pf = pmfVector(lf);
  const pa = pmfVector(la);
  let win = 0;
  let draw = 0;
  let loss = 0;
  for (let i = 0; i <= MAX_GOALS; i++) {
    for (let j = 0; j <= MAX_GOALS; j++) {
      const p = pf[i] * pa[j];
      if (i > j) win += p;
      else if (i === j) draw += p;
      else loss += p;
    }
  }
  return {win, draw, loss};
}

/** P(Rwanda i, opponent j) for i, j in 0..size-1 (the last row/column is "size-1 or more"). */
export function scorelineMatrix(lf: number, la: number, size = 6): number[][] {
  const pf = pmfVector(lf);
  const pa = pmfVector(la);
  const fold = (v: number[]) => {
    const out = v.slice(0, size);
    out[size - 1] = v.slice(size - 1).reduce((a, b) => a + b, 0);
    return out;
  };
  const f = fold(pf);
  const a = fold(pa);
  return f.map(pi => a.map(pj => pi * pj));
}

/** Score (log10 likelihood) of goal counts under Pois(lam). counts[k] = matches with k goals. */
export function scoreOfCounts(counts: number[], lam: number): number {
  let s = 0;
  counts.forEach((c, k) => {
    if (c > 0) s += c * Math.log10(pois(k, lam));
  });
  return s;
}

/** Score of one match's goal counts: log10 P(gf) + log10 P(ga). */
export function matchScore(gf: number, ga: number, lf: number, la: number): number {
  return Math.log10(pois(gf, lf)) + Math.log10(pois(ga, la));
}

// ---------- seeded random numbers ----------

/** mulberry32: a small seeded generator, so simulated numbers don't jump on re-render. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A Normal(mean, sd) draw (Box–Muller). */
export function normal(rng: () => number, mean: number, sd: number): number {
  const u = Math.max(rng(), 1e-12);
  const v = rng();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** A Poisson(lam) draw by inversion: walk up the cumulative probabilities. */
export function samplePoisson(rng: () => number, lam: number): number {
  const u = rng();
  let k = 0;
  let p = Math.exp(-lam);
  let c = p;
  while (u > c && k < 30) {
    k++;
    p *= lam / k;
    c += p;
  }
  return k;
}

// ---------- the question ----------

export const MIN_RATE = 0.05;

/** Extra wins per 10 matches from scoring d more, and from conceding d fewer. */
export function improvementGains(lf: number, la: number, d: number) {
  const base = wdl(lf, la);
  const att = wdl(lf + d, la);
  const def = wdl(lf, Math.max(MIN_RATE, la - d));
  return {
    base,
    att,
    def,
    attackWins: (att.win - base.win) * 10,
    defenceWins: (def.win - base.win) * 10,
    attackLossesAvoided: (base.loss - att.loss) * 10,
    defenceLossesAvoided: (base.loss - def.loss) * 10,
  };
}

export interface PlausibleWorlds {
  draws: number;
  attackBetter: number; // count of worlds where +d scored wins more than -d conceded
  per100: number; // rounded to a whole number of 100
}

/**
 * "Plausible worlds": draw (lam_for, lam_against) from Normal(estimate, SE),
 * clipped at 0.05, and in each world check which improvement wins more.
 */
export function plausibleWorlds(
  lf: number,
  la: number,
  seF: number,
  seA: number,
  d = 0.3,
  draws = 2000,
  seed = 20231231,
): PlausibleWorlds {
  const rng = mulberry32(seed);
  let attackBetter = 0;
  for (let i = 0; i < draws; i++) {
    const f = Math.max(MIN_RATE, normal(rng, lf, seF));
    const a = Math.max(MIN_RATE, normal(rng, la, seA));
    const g = improvementGains(f, a, d);
    if (g.attackWins > g.defenceWins) attackBetter++;
  }
  return {draws, attackBetter, per100: Math.round((attackBetter / draws) * 100)};
}

/** Bisection: smallest x in [lo, hi] with f(x) >= target, assuming f increases. */
export function bisect(f: (x: number) => number, target: number, lo: number, hi: number, steps = 14): number | null {
  if (f(hi) < target) return null;
  if (f(lo) >= target) return lo;
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) >= target) hi = mid;
    else lo = mid;
  }
  return hi;
}

// ---------- opponent model (Maher) ----------

export interface TeamRating {
  name: string;
  attack: number;
  defence: number;
  matches: number;
  caf: boolean;
}

export type Venue = 'home' | 'away' | 'neutral';

/** Expected goals for team A against team B under the opponent model. */
export function maherRate(base: number, home: number, a: TeamRating, b: TeamRating, aAtHome: boolean): number {
  return Math.exp(base + a.attack - b.defence + (aAtHome ? home : 0));
}

/** Rwanda's (goals for, goals against) rates against an opponent at a venue. */
export function ratesVs(
  base: number,
  home: number,
  rwanda: TeamRating,
  opp: TeamRating,
  venue: Venue,
): {lf: number; la: number} {
  return {
    lf: maherRate(base, home, rwanda, opp, venue === 'home'),
    la: maherRate(base, home, opp, rwanda, venue === 'away'),
  };
}

// ---------- formatting ----------

export const pct = (p: number) => `${Math.round(p * 100)}%`;
export const one = (x: number) => x.toFixed(1);
export const two = (x: number) => x.toFixed(2);
