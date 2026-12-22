// The locked test report. test_report.json says {"opened": false} until the
// student approves opening the locked test set (STOP gate 3); then
// scripts/open_test.py --student-approved writes the full report.
import raw from './test_report.json';
import {GUESS} from './coreNumbers';

export interface CalibBin {
  label: string;
  n: number;
  predicted: number;
  actual: number;
}

export interface OpenedReport {
  opened: true;
  openedAt: string;
  n: number;
  models: {name: string; score: number; perMatch: number}[];
  totals: {model: string; win: number; draw: number; loss: number; actualWin: number; actualDraw: number; actualLoss: number; avgGap: number}[];
  bins: CalibBin[];
  coreAvgGap: number;
  binModel: string;
  verdictModel: string;
  verdict: 'calibrated' | 'overconfident' | 'underconfident';
  verdictWhy: string;
  question: {lamFor: number; lamAgainst: number; attackWins: number; defenceWins: number; answer: 'attack' | 'defence'; sentence: string};
  matches: {date: string; opp: string; gf: number; ga: number; venue: string; pWin: number; pDraw: number; pLoss: number}[];
}

export type TestReport = {opened: false} | OpenedReport;

export const REPORT = raw as unknown as TestReport;

/** Compare the student's guess with the plausible-worlds result. */
export function guessVerdict(side: 'attack' | 'defence', count: number): string {
  if (GUESS.side === 'either') {
    if (count >= 90) {
      return `Not really: I said it could go either way, but ${side} helps more in ${count} of 100 plausible worlds, so the model is much more sure than I was.`;
    }
    if (count >= 65) {
      return `Partly: ${side} helps more in ${count} of 100 plausible worlds, so the model leans one way, but not overwhelmingly.`;
    }
    return `Yes: the plausible worlds are close to evenly split (${count} of 100 for ${side}).`;
  }
  return GUESS.side === side
    ? `Yes: I picked ${side}, and it helps more in ${count} of 100 plausible worlds.`
    : `No: I picked ${GUESS.side}, but ${side} helps more in ${count} of 100 plausible worlds.`;
}
