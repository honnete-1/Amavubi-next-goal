// Scenario layers. These are ASSUMPTIONS, not data: no dataset says what a
// training point or a game plan does. The app shows them in an editable
// "Assumptions" table and labels everything built on them.

export type PlanId = 'compact' | 'counter' | 'press' | 'possession' | 'setpiece';

export interface PlanRule {
  id: PlanId;
  name: string;
  /** × goals for = forBase + forOppAtt·max(0, oppAttack − 1) + forOppWeak·max(0, oppDefenceWeakness − 1) */
  forBase: number;
  forOppAtt: number;
  forOppWeak: number;
  /** × goals against = againstBase + againstOppAtt·max(0, oppAttack − 1) */
  againstBase: number;
  againstOppAtt: number;
  shape: string;
}

export interface Assumptions {
  /** goals per training point */
  g: number;
  /** how many of the 4 teams qualify from the group */
  qualifyTop: number;
  plans: PlanRule[];
}

export const DEFAULT_PLANS: PlanRule[] = [
  {id: 'compact', name: 'Compact block', forBase: 0.75, forOppAtt: 0, forOppWeak: 0, againstBase: 0.65, againstOppAtt: 0, shape: 'Deep, narrow back line; everyone behind the ball.'},
  {id: 'counter', name: 'Counter-attack', forBase: 0.85, forOppAtt: 0.35, forOppWeak: 0, againstBase: 0.85, againstOppAtt: 0, shape: 'Deep line, fast forwards waiting high.'},
  {id: 'press', name: 'High press', forBase: 1.2, forOppAtt: 0, forOppWeak: 0, againstBase: 1.1, againstOppAtt: 0.25, shape: 'High line, pressing in the opponent half.'},
  {id: 'possession', name: 'Possession', forBase: 1.0, forOppAtt: 0, forOppWeak: 0.2, againstBase: 0.95, againstOppAtt: 0, shape: 'Medium-high line, wide and patient.'},
  {id: 'setpiece', name: 'Set-piece focus', forBase: 1.12, forOppAtt: 0, forOppWeak: 0, againstBase: 0.97, againstOppAtt: 0, shape: 'Normal shape; extra drilled corners and free kicks.'},
];

export const DEFAULT_ASSUMPTIONS: Assumptions = {g: 0.05, qualifyTop: 2, plans: DEFAULT_PLANS};

/** The plan's multipliers against an opponent with multiplicative attack exp(attack) and weakness exp(−defence). */
export function planMultipliers(plan: PlanRule, oppAttack: number, oppDefenceWeakness: number) {
  return {
    forMult: plan.forBase + plan.forOppAtt * Math.max(0, oppAttack - 1) + plan.forOppWeak * Math.max(0, oppDefenceWeakness - 1),
    againstMult: plan.againstBase + plan.againstOppAtt * Math.max(0, oppAttack - 1),
  };
}

export interface Training {
  attack: number;
  defence: number;
  setPieces: number;
}

export const TRAINING_POINTS = 10;

/** Change in (goals for, goals against) per match from a training plan. */
export function trainingEffect(t: Training, g: number) {
  return {
    dFor: g * (t.attack + 0.6 * t.setPieces),
    dAgainst: g * (t.defence + 0.4 * t.setPieces),
  };
}
