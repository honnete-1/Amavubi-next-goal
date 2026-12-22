// Shared pieces used by more than one tab.
import {ReactNode, useMemo, useState} from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import {FaMinus, FaPlus} from 'react-icons/fa';
import {C, F, axisLabel, mix, textOn, tick} from './theme';
import {WDL, pct, pmfVector, scoreOfCounts, scorelineMatrix, two, bisect} from './poissonModel';
import {TRAINING_POINTS, Training, trainingEffect} from './assumptions';
import {GroupResult, simulateGroup} from './groupSim';
import {OPPONENTS, RATINGS, RWANDA, teamByName} from './coreNumbers';

// ---------- layout ----------

export function Chapter(props: {
  id: string;
  num: string;
  label: string;
  title: string;
  tone: 'dark' | 'light' | 'ink' | 'pitchbg';
  children: ReactNode;
}) {
  return (
    <section id={props.id} className={`am-chapter am-${props.tone} ${props.tone === 'light' ? 'am-on-light' : ''}`} aria-labelledby={`${props.id}-h`}>
      <div className="am-chapter-inner">
        <div>
          <div className="am-chapter-num" aria-hidden="true">
            {props.num}
          </div>
          <span className="am-kicker am-chapter-label">{props.label}</span>
        </div>
        <div>
          <h2 id={`${props.id}-h`}>{props.title}</h2>
          {props.children}
        </div>
      </div>
    </section>
  );
}

export function Tag({children}: {children: ReactNode}) {
  return <span className="am-tag">{children}</span>;
}

/** A chart wrapper with a text alternative. */
export function ChartBox(props: {label: string; height?: number; children: ReactNode}) {
  return (
    <div className="am-chart" role="img" aria-label={props.label} style={props.height ? {height: props.height} : undefined}>
      <ResponsiveContainer width="100%" height="100%">
        {props.children as any}
      </ResponsiveContainer>
    </div>
  );
}

// ---------- the model check: Poisson bars against observed dots ----------

export function PoissonCheck(props: {counts: number[]; lam: number; color: string; title: string; dark: boolean}) {
  const n = props.counts.reduce((a, b) => a + b, 0);
  const pmf = pmfVector(props.lam);
  const data = [0, 1, 2, 3, 4, 5].map(k => {
    const pred = k < 5 ? pmf[k] : pmf.slice(5).reduce((a, b) => a + b, 0);
    const obsN = k < 5 ? props.counts[k] ?? 0 : props.counts.slice(5).reduce((a, b) => a + b, 0);
    return {k: k < 5 ? String(k) : '5+', model: +(pred * 100).toFixed(1), observed: +((obsN / n) * 100).toFixed(1)};
  });
  const fg = props.dark ? C.mist : C.pitch;
  const desc = data.map(d => `${d.k} goals: model ${d.model}%, observed ${d.observed}%`).join('; ');
  return (
    <figure style={{margin: 0}}>
      <figcaption className="am-kicker" style={{marginBottom: 4}}>
        {props.title}
      </figcaption>
      <ChartBox label={`${props.title}. Bars are the Poisson model, dots are observed matches. ${desc}`} height={260}>
        <ComposedChart data={data} margin={{top: 10, right: 10, bottom: 28, left: 10}}>
          <CartesianGrid stroke={props.dark ? 'rgba(194,207,224,0.18)' : '#dde2d6'} vertical={false} />
          <XAxis dataKey="k" tick={tick(fg)} stroke={fg} label={axisLabel('goals in a match', fg)} />
          <YAxis tick={tick(fg)} stroke={fg} unit="%" width={56} />
          <Bar dataKey="model" fill={props.color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          <Line
            dataKey="observed"
            stroke="none"
            isAnimationActive={false}
            dot={{r: 7, fill: props.dark ? '#fff' : C.ink, stroke: props.dark ? C.ink : '#fff', strokeWidth: 2}}
          />
        </ComposedChart>
      </ChartBox>
    </figure>
  );
}

// ---------- the score curve with a slider ----------

export function ScoreCurve(props: {counts: number[]; lamHat: number; name: string; dark: boolean; idSuffix: string}) {
  const [lam, setLam] = useState(Math.round(props.lamHat * 20) / 20 + 0.4);
  const fg = props.dark ? C.mist : C.pitch;
  const accent = props.dark ? C.lime : C.royal;
  const curve = useMemo(
    () =>
      Array.from({length: 45}, (_, i) => {
        const l = 0.3 + i * 0.05;
        return {lam: +l.toFixed(2), score: +scoreOfCounts(props.counts, l).toFixed(1)};
      }),
    [props.counts],
  );
  const peak = scoreOfCounts(props.counts, props.lamHat);
  const here = scoreOfCounts(props.counts, lam);
  const id = `lam-${props.idSuffix}`;
  return (
    <div>
      <label htmlFor={id} style={{display: 'block', fontWeight: 600}}>
        Try a rate for {props.name}: λ = <strong>{lam.toFixed(2)}</strong>, score {here.toFixed(1)} (best is{' '}
        {peak.toFixed(1)} at λ̂ = {props.lamHat.toFixed(2)}, {(peak - here).toFixed(1)} lower)
      </label>
      <input
        id={id}
        className="am-range"
        type="range"
        min={0.3}
        max={2.5}
        step={0.05}
        value={lam}
        onChange={e => setLam(Number(e.target.value))}
      />
      <ChartBox
        label={`Score curve for ${props.name}: the score (log10 likelihood) rises to a peak of ${peak.toFixed(1)} at lambda ${props.lamHat.toFixed(2)}, the average, and falls on both sides.`}
        height={280}
      >
        <LineChart data={curve} margin={{top: 10, right: 20, bottom: 28, left: 20}}>
          <CartesianGrid stroke={props.dark ? 'rgba(194,207,224,0.18)' : '#dde2d6'} />
          <XAxis dataKey="lam" type="number" domain={[0.3, 2.5]} ticks={[0.5, 1, 1.5, 2, 2.5]} tick={tick(fg)} stroke={fg} label={axisLabel('rate λ (goals per match)', fg)} />
          <YAxis tick={tick(fg)} stroke={fg} width={64} domain={['auto', 'auto']} label={axisLabel('score', fg, -90)} />
          <Line dataKey="score" stroke={accent} strokeWidth={3} dot={false} isAnimationActive={false} />
          <ReferenceLine x={props.lamHat} stroke={accent} strokeDasharray="5 4" />
          <ReferenceDot x={lam} y={+here.toFixed(1)} r={8} fill={props.dark ? '#fff' : C.ink} stroke={accent} strokeWidth={3} />
        </LineChart>
      </ChartBox>
    </div>
  );
}

// ---------- scoreline heatmap ----------

export function Heatmap(props: {lf: number; la: number; opp: string; caption?: string}) {
  const m = scorelineMatrix(props.lf, props.la, 6);
  const max = Math.max(...m.flat());
  let best = {i: 0, j: 0, p: 0};
  m.forEach((row, i) => row.forEach((p, j) => p > best.p && (best = {i, j, p})));
  const label = (k: number) => (k === 5 ? '5+' : String(k));
  return (
    <figure style={{margin: 0}}>
      <figcaption style={{marginBottom: 8}}>
        <strong>
          Most likely scoreline: Rwanda {best.i}–{best.j} {props.opp} ({pct(best.p)})
        </strong>
        {props.caption ? <span className="am-muted"> {props.caption}</span> : null}
      </figcaption>
      <div className="am-heat" role="table" aria-label={`Chance of each scoreline, Rwanda goals by row, ${props.opp} goals by column`}>
        <div role="row" style={{display: 'contents'}}>
          <div className="am-heat-head" role="columnheader" style={{fontSize: 16}}>
            <span className="am-sr">Rwanda goals, then {props.opp} goals</span>
            <span aria-hidden="true">RW↓ OPP→</span>
          </div>
          {[0, 1, 2, 3, 4, 5].map(j => (
            <div key={j} className="am-heat-head" role="columnheader">
              {label(j)}
            </div>
          ))}
        </div>
        {m.map((row, i) => (
          <div role="row" key={i} style={{display: 'contents'}}>
            <div className="am-heat-head" role="rowheader">
              {label(i)}
            </div>
            {row.map((p, j) => {
              const t = Math.sqrt(p / max);
              const bg = mix('#F3F5EE', C.navy, t);
              return (
                <div
                  key={j}
                  role="cell"
                  className="am-heat-cell"
                  style={{background: bg, color: textOn(bg), outline: i === best.i && j === best.j ? `3px solid ${C.lime}` : undefined}}
                >
                  {Math.round(p * 100)}%
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </figure>
  );
}

// ---------- W/D/L bar ----------

export function WDLBar({r, label}: {r: WDL; label: string}) {
  const seg = (p: number, bg: string, name: string) => (
    <div style={{width: `${p * 100}%`, background: bg, color: C.ink}} title={`${name} ${pct(p)}`}>
      {p >= 0.12 ? `${name[0]} ${pct(p)}` : ''}
    </div>
  );
  return (
    <div className="am-wdl" role="img" aria-label={`${label}: win ${pct(r.win)}, draw ${pct(r.draw)}, loss ${pct(r.loss)}`}>
      {seg(r.win, C.lime, 'Win')}
      {seg(r.draw, C.mist, 'Draw')}
      {seg(r.loss, C.cornflower, 'Loss')}
    </div>
  );
}

// ---------- plausible worlds strip ----------

export function WorldsStrip({per100}: {per100: number}) {
  return (
    <div className="am-worlds" role="img" aria-label={`${per100} of 100 squares are attack (lime), ${100 - per100} are defence (blue)`}>
      {Array.from({length: 100}, (_, i) => (
        <div key={i} className="am-world" style={{background: i < per100 ? C.lime : C.cornflower}} />
      ))}
    </div>
  );
}

// ---------- coach mode: training points ----------

export function TrainingPanel(props: {training: Training; setTraining: (t: Training) => void; g: number}) {
  const t = props.training;
  const used = t.attack + t.defence + t.setPieces;
  const left = TRAINING_POINTS - used;
  const eff = trainingEffect(t, props.g);
  const rows: {key: keyof Training; name: string; what: string}[] = [
    {key: 'attack', name: 'Attack', what: `+${props.g} goals scored per point`},
    {key: 'defence', name: 'Defence', what: `−${props.g} goals conceded per point`},
    {key: 'setPieces', name: 'Set pieces', what: `+${two(0.6 * props.g)} scored and −${two(0.4 * props.g)} conceded per point`},
  ];
  return (
    <div className="am-panel">
      <h3 style={{fontSize: 30}}>
        Training points <Tag>assumption</Tag>
      </h3>
      <div className="am-dots" aria-hidden="true">
        {Array.from({length: TRAINING_POINTS}, (_, i) => (
          <span key={i} className="am-dot" style={{background: i < used ? 'currentColor' : 'transparent'}} />
        ))}
      </div>
      <p aria-live="polite" className="am-small">
        {left} of {TRAINING_POINTS} points left
      </p>
      {rows.map(r => (
        <div key={r.key} className="am-train-row">
          <div>
            <strong>{r.name}</strong>
            <div className="am-small am-muted">{r.what}</div>
          </div>
          <button
            type="button"
            className="am-step"
            aria-label={`Remove a point from ${r.name}`}
            disabled={t[r.key] === 0}
            onClick={() => props.setTraining({...t, [r.key]: t[r.key] - 1})}
          >
            <FaMinus aria-hidden="true" />
          </button>
          <span className="am-train-count" aria-label={`${r.name}: ${t[r.key]} points`}>
            {t[r.key]}
          </span>
          <button
            type="button"
            className="am-step"
            aria-label={`Add a point to ${r.name}`}
            disabled={left === 0}
            onClick={() => props.setTraining({...t, [r.key]: t[r.key] + 1})}
          >
            <FaPlus aria-hidden="true" />
          </button>
        </div>
      ))}
      <p className="am-small" style={{marginTop: 12}}>
        Your plan: <strong>+{two(eff.dFor)}</strong> goals scored and <strong>−{two(eff.dAgainst)}</strong> conceded
        per match. <span className="am-muted">These effects are invented assumptions, not data; change g in the Coach tab.</span>
      </p>
    </div>
  );
}

// ---------- coach mode: the group ----------

export function useGroup(group: string[], training: Training, g: number, qualifyTop: number) {
  return useMemo(() => {
    const opps = group.map(teamByName);
    const eff = trainingEffect(training, g);
    const common = {base: RATINGS.base, home: RATINGS.home, rwanda: RWANDA, opponents: opps, qualifyTop};
    const t0 = performance.now();
    const before = simulateGroup({...common, dFor: 0, dAgainst: 0});
    const after = simulateGroup({...common, dFor: eff.dFor, dAgainst: eff.dAgainst});
    return {before, after, ms: performance.now() - t0};
  }, [group.join('|'), training.attack, training.defence, training.setPieces, g, qualifyTop]);
}

export function GroupPicker(props: {group: string[]; setGroup: (g: string[]) => void; idPrefix: string}) {
  return (
    <div className="am-grid am-grid-3" style={{gap: 12}}>
      {props.group.map((name, i) => (
        <div key={i}>
          <label htmlFor={`${props.idPrefix}-opp-${i}`} className="am-small" style={{display: 'block', fontWeight: 600}}>
            Opponent {i + 1}
          </label>
          <select
            id={`${props.idPrefix}-opp-${i}`}
            className="am-select"
            style={{width: '100%'}}
            value={name}
            onChange={e => {
              const next = [...props.group];
              next[i] = e.target.value;
              props.setGroup(next);
            }}
          >
            {OPPONENTS.map(o => (
              <option key={o.name} value={o.name} disabled={props.group.includes(o.name) && o.name !== name}>
                {o.name}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}

export function QualifyPanel(props: {before: GroupResult; after: GroupResult; qualifyTop: number}) {
  const diff = props.after.qualifyShare - props.before.qualifyShare;
  const sign = diff >= 0 ? '+' : '−';
  return (
    <div className="am-limepanel" aria-live="polite">
      <div className="am-kicker">
        Chance to qualify <span className="am-tag">simulated</span>
      </div>
      <div className="am-big">{pct(props.after.qualifyShare)}</div>
      <p style={{margin: '8px 0 0', fontSize: 18}}>
        Without your plan: <strong>{pct(props.before.qualifyShare)}</strong>. Difference:{' '}
        <strong>
          {sign}
          {Math.abs(Math.round(diff * 100))} points
        </strong>
        . Average points with your plan: {props.after.avgPoints.toFixed(1)} from 6 matches.
      </p>
      <p className="am-small" style={{margin: '6px 0 0'}}>
        {props.after.sims.toLocaleString('en')} simulated groups. Top {props.qualifyTop} of 4 qualify (example format; real
        formats vary).
      </p>
    </div>
  );
}

export function GroupTable({rows}: {rows: GroupRow[]}) {
  return (
    <div className="am-scroll">
      <table className="am-table">
        <caption className="am-small" style={{textAlign: 'left', paddingBottom: 6}}>
          One simulated group (simulated, with your plan)
        </caption>
        <thead>
          <tr>
            <th scope="col">Team</th>
            <th scope="col" className="am-num">P</th>
            <th scope="col" className="am-num">W</th>
            <th scope="col" className="am-num">D</th>
            <th scope="col" className="am-num">L</th>
            <th scope="col" className="am-num">GF</th>
            <th scope="col" className="am-num">GA</th>
            <th scope="col" className="am-num">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.name} style={r.name === 'Rwanda' ? {fontWeight: 700} : undefined}>
              <th scope="row" style={{fontFamily: F.body, textTransform: 'none', letterSpacing: 0}}>
                {r.name}
              </th>
              <td className="am-num">{r.played}</td>
              <td className="am-num">{r.won}</td>
              <td className="am-num">{r.drawn}</td>
              <td className="am-num">{r.lost}</td>
              <td className="am-num">{r.gf}</td>
              <td className="am-num">{r.ga}</td>
              <td className="am-num">{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
type GroupRow = GroupResult['example'][number];

// ---------- "What would it take?" ----------

export function WhatWouldItTake(props: {group: string[]; qualifyTop: number; g: number; idPrefix: string}) {
  const [target, setTarget] = useState(50);
  const [result, setResult] = useState<null | {target: number; rows: {name: string; x: number | null}[]}>(null);
  const run = () => {
    const opps = props.group.map(teamByName);
    const common = {base: RATINGS.base, home: RATINGS.home, rwanda: RWANDA, opponents: opps, qualifyTop: props.qualifyTop};
    const q = (dFor: number, dAgainst: number) => simulateGroup({...common, dFor, dAgainst}, 2000, 7).qualifyShare;
    const goal = target / 100;
    const rows = [
      {name: 'Attack only (more goals scored)', x: bisect(x => q(x, 0), goal, 0, 1.5, 12)},
      {name: 'Defence only (fewer goals conceded)', x: bisect(x => q(0, x), goal, 0, 1.5, 12)},
      {name: 'Half and half', x: bisect(x => q(x / 2, x / 2), goal, 0, 3, 12)},
    ];
    setResult({target, rows});
  };
  const id = `${props.idPrefix}-target`;
  return (
    <div className="am-panel">
      <h3 style={{fontSize: 30}}>
        What would it take? <Tag>simulated</Tag>
      </h3>
      <label htmlFor={id} style={{display: 'block', fontWeight: 600}}>
        Target chance to qualify: {target}%
      </label>
      <input id={id} className="am-range" type="range" min={10} max={90} step={5} value={target} onChange={e => setTarget(Number(e.target.value))} />
      <button type="button" className="am-btn" onClick={run} style={{marginTop: 8}}>
        Find the smallest improvement
      </button>
      {result && (
        <div aria-live="polite" style={{marginTop: 14}}>
          <p className="am-small">
            Smallest change per match that reaches {result.target}% (bisection, 2,000 simulated groups each try):
          </p>
          <ul style={{paddingLeft: 20, margin: 0}}>
            {result.rows.map(r => (
              <li key={r.name} style={{marginBottom: 6}}>
                <strong>{r.name}:</strong>{' '}
                {r.x === null
                  ? 'not reachable even with 1.5 goals a match'
                  : r.x === 0
                    ? 'already there with no change'
                    : `${two(r.x)} goals a match (about ${Math.ceil(r.x / props.g)} training points at g = ${props.g}, an assumption)`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
