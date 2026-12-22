// Numbers derived once from the training fit, shared by every tab.
import fit from './rwanda_fit.json';
import ratings from './team_ratings.json';
import {TeamRating, improvementGains, plausibleWorlds} from './poissonModel';

export const FIT = fit;
export const RATINGS = ratings as {
  window: string;
  matchesUsed: number;
  teamsFitted: number;
  penalty: number;
  cafCheck: {matches: number; predicted: number; actual: number};
  base: number;
  home: number;
  teams: TeamRating[];
};
export const TEAMS: TeamRating[] = RATINGS.teams;
export const RWANDA: TeamRating = TEAMS.find(t => t.name === 'Rwanda')!;
export const OPPONENTS: TeamRating[] = TEAMS.filter(t => t.name !== 'Rwanda');
export const teamByName = (n: string) => TEAMS.find(t => t.name === n) ?? OPPONENTS[0];

export const LF = fit.all.lamFor;
export const LA = fit.all.lamAgainst;
export const N = fit.all.n;
export const SE_F = fit.all.seFor;
export const SE_A = fit.all.seAgainst;

export const GAINS_03 = improvementGains(LF, LA, 0.3);
export const GAIN_CURVE = [0.1, 0.2, 0.3, 0.4, 0.5].map(d => {
  const g = improvementGains(LF, LA, d);
  return {d: d.toFixed(1), attack: +g.attackWins.toFixed(3), defence: +g.defenceWins.toFixed(3)};
});

export const WORLDS = plausibleWorlds(LF, LA, SE_F, SE_A);
export const ATTACK_WINS_QUESTION = GAINS_03.attackWins > GAINS_03.defenceWins;

// robustness check: the same question, fitted on 2010-2023 only
const R = fit.recent;
export const RECENT_GAINS = improvementGains(R.lamFor, R.lamAgainst, 0.3);
export const RECENT_WORLDS = plausibleWorlds(R.lamFor, R.lamAgainst, R.seFor, R.seAgainst);

/** The student's guess at STOP gate 1, recorded before any average was computed. */
export const GUESS = {
  sentence: "It could go either way; I'm 50/50.",
  side: 'either' as 'attack' | 'defence' | 'either',
  sure: 0.5,
  date: '2026-12-19',
};

export const DEFAULT_GROUP = ['Nigeria', 'Benin', 'Lesotho'];
export const DEFAULT_DOSSIER = 'Uganda';
