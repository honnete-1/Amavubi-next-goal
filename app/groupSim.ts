// A 4-team group, home and away (12 matches), simulated with the opponent
// model. Everything here is SIMULATED.
import {MIN_RATE, TeamRating, maherRate, mulberry32, samplePoisson} from './poissonModel';

export interface GroupRow {
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface GroupResult {
  qualifyShare: number;
  sims: number;
  example: GroupRow[];
  avgPoints: number;
}

interface Setup {
  base: number;
  home: number;
  rwanda: TeamRating;
  opponents: TeamRating[];
  /** goals added to Rwanda's rate and taken from the rate Rwanda concedes, every match */
  dFor: number;
  dAgainst: number;
  qualifyTop: number;
}

/** Rates for every one of the 12 fixtures; team 0 is Rwanda. */
function fixtures(s: Setup) {
  const teams = [s.rwanda, ...s.opponents];
  const list: {h: number; a: number; lh: number; la: number}[] = [];
  for (let h = 0; h < 4; h++) {
    for (let a = 0; a < 4; a++) {
      if (h === a) continue;
      let lh = maherRate(s.base, s.home, teams[h], teams[a], true);
      let la = maherRate(s.base, s.home, teams[a], teams[h], false);
      if (h === 0) {
        lh += s.dFor;
        la = Math.max(MIN_RATE, la - s.dAgainst);
      } else if (a === 0) {
        la += s.dFor;
        lh = Math.max(MIN_RATE, lh - s.dAgainst);
      }
      list.push({h, a, lh, la});
    }
  }
  return {teams, list};
}

export function simulateGroup(s: Setup, sims = 5000, seed = 2026): GroupResult {
  const rng = mulberry32(seed);
  const {teams, list} = fixtures(s);
  let qualified = 0;
  let pointsSum = 0;
  let example: GroupRow[] = [];
  const pts = new Float64Array(4);
  const gd = new Float64Array(4);
  const gfa = new Float64Array(4);
  for (let n = 0; n < sims; n++) {
    pts.fill(0);
    gd.fill(0);
    gfa.fill(0);
    const rows: GroupRow[] | null = n === 0
      ? teams.map(t => ({name: t.name, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0}))
      : null;
    for (const f of list) {
      const x = samplePoisson(rng, f.lh);
      const y = samplePoisson(rng, f.la);
      gfa[f.h] += x;
      gfa[f.a] += y;
      gd[f.h] += x - y;
      gd[f.a] += y - x;
      if (x > y) pts[f.h] += 3;
      else if (x < y) pts[f.a] += 3;
      else {
        pts[f.h] += 1;
        pts[f.a] += 1;
      }
      if (rows) {
        const H = rows[f.h];
        const A = rows[f.a];
        H.played++;
        A.played++;
        H.gf += x;
        H.ga += y;
        A.gf += y;
        A.ga += x;
        if (x > y) H.won++, A.lost++;
        else if (x < y) A.won++, H.lost++;
        else H.drawn++, A.drawn++;
      }
    }
    // rank: points, then goal difference, then goals scored, then a coin toss
    const tie = [rng(), rng(), rng(), rng()];
    const order = [0, 1, 2, 3].sort(
      (i, j) => pts[j] - pts[i] || gd[j] - gd[i] || gfa[j] - gfa[i] || tie[j] - tie[i],
    );
    if (order.indexOf(0) < s.qualifyTop) qualified++;
    pointsSum += pts[0];
    if (rows) {
      rows.forEach((r, i) => (r.points = pts[i]));
      example = order.map(i => rows[i]);
    }
  }
  return {qualifyShare: qualified / sims, sims, example, avgPoints: pointsSum / sims};
}
