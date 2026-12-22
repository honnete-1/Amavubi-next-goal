// Tab 2: a compact white dashboard of the same tools, for a coach who
// doesn't want the story.
import {useState} from 'react';
import {FaPrint, FaUndo} from 'react-icons/fa';
import {Assumptions, DEFAULT_ASSUMPTIONS, PlanRule, Training} from './assumptions';
import {FIT, LA, LF, OPPONENTS, RATINGS, RWANDA, WORLDS, teamByName} from './coreNumbers';
import {pct, ratesVs, two, wdl} from './poissonModel';
import {C} from './theme';
import {GroupPicker, GroupTable, Heatmap, QualifyPanel, Tag, TrainingPanel, WDLBar, WhatWouldItTake, useGroup} from './widgets';
import {RatingBar} from './MatchLabTab';

interface Props {
  training: Training;
  setTraining: (t: Training) => void;
  group: string[];
  setGroup: (g: string[]) => void;
  assumptions: Assumptions;
  setAssumptions: (a: Assumptions) => void;
  opponent: string;
  setOpponent: (n: string) => void;
  openLab: () => void;
}

export default function CoachTab(p: Props) {
  const a = FIT.all;
  const {before, after} = useGroup(p.group, p.training, p.assumptions.g, p.assumptions.qualifyTop);
  const side = WORLDS.per100 >= 50 ? 'Attack' : 'Defence';
  const count = WORLDS.per100 >= 50 ? WORLDS.per100 : 100 - WORLDS.per100;
  const kpis = [
    {num: pct(a.wins / a.n), label: 'Win % (all matches to 2023)'},
    {num: two(LF), label: 'Goals scored per match (rate for)'},
    {num: two(LA), label: 'Goals conceded per match (rate against)'},
    {num: `${count}/100`, label: `${side} helps more (plausible worlds)`},
  ];
  return (
    <div className="am-dash am-on-light">
      <div className="am-dash-inner">
        <div style={{display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end', justifyContent: 'space-between'}}>
          <div>
            <div className="am-kicker" style={{color: C.pitch}}>
              Coach dashboard
            </div>
            <h2 style={{margin: 0}}>Rwanda · coach brief</h2>
          </div>
          <button type="button" className="am-btn am-noprint" style={{background: C.navy, borderColor: C.navy, color: '#fff'}} onClick={() => window.print()}>
            <FaPrint aria-hidden="true" /> Print a one-page brief
          </button>
        </div>

        <div className="am-grid am-grid-4" style={{marginTop: 24}}>
          {kpis.map(k => (
            <div className="am-kpi" key={k.label}>
              <div className="am-tile-num">{k.num}</div>
              <div className="am-tile-label">{k.label}</div>
            </div>
          ))}
        </div>

        <h3 style={{marginTop: 36}}>Training and qualifying</h3>
        <div style={{marginBottom: 16}}>
          <GroupPicker group={p.group} setGroup={p.setGroup} idPrefix="coach" />
        </div>
        <div className="am-grid am-grid-2">
          <TrainingPanel training={p.training} setTraining={p.setTraining} g={p.assumptions.g} />
          <div className="am-grid" style={{alignContent: 'start'}}>
            <QualifyPanel before={before} after={after} qualifyTop={p.assumptions.qualifyTop} />
            <div className="am-panel">
              <GroupTable rows={after.example} />
            </div>
          </div>
        </div>
        <div style={{marginTop: 16}} className="am-noprint">
          <WhatWouldItTake group={p.group} qualifyTop={p.assumptions.qualifyTop} g={p.assumptions.g} idPrefix="coach" />
        </div>

        <h3 style={{marginTop: 36}}>Opponent dossier</h3>
        <Dossier opponent={p.opponent} setOpponent={p.setOpponent} openLab={p.openLab} />

        <h3 style={{marginTop: 36}}>
          Assumptions <Tag>not data</Tag>
        </h3>
        <AssumptionsTable a={p.assumptions} set={p.setAssumptions} />
      </div>
    </div>
  );
}

function Dossier({opponent, setOpponent, openLab}: {opponent: string; setOpponent: (n: string) => void; openLab: () => void}) {
  const [q, setQ] = useState('');
  const opp = teamByName(opponent);
  const list = OPPONENTS.filter(o => o.name.toLowerCase().includes(q.trim().toLowerCase()));
  const venues: {v: 'home' | 'away' | 'neutral'; label: string}[] = [
    {v: 'home', label: 'Rwanda at home'},
    {v: 'away', label: 'Rwanda away'},
    {v: 'neutral', label: 'Neutral ground'},
  ];
  const h2h = FIT.matches.filter(m => m.opp === opp.name);
  const home = ratesVs(RATINGS.base, RATINGS.home, RWANDA, opp, 'home');
  return (
    <div className="am-grid am-grid-dossier">
      <div className="am-panel am-noprint">
        <label htmlFor="dossier-search" style={{display: 'block', fontWeight: 600}}>
          Search teams
        </label>
        <input id="dossier-search" className="am-input" style={{width: '100%'}} value={q} onChange={e => setQ(e.target.value)} placeholder="e.g. Uganda" />
        <div className="am-listbox" role="group" aria-label="Opponents">
          {list.map(o => (
            <button key={o.name} type="button" aria-pressed={o.name === opp.name} onClick={() => setOpponent(o.name)}>
              <span>{o.name}</span>
              <span style={{fontFamily: 'var(--mono)', fontSize: 16}}>{o.matches}</span>
            </button>
          ))}
          {list.length === 0 && <p style={{padding: 10, margin: 0}}>No team matches “{q}”.</p>}
        </div>
        <p className="am-small am-muted" style={{marginTop: 6}}>
          Number = matches the ratings are based on (2016–2023).
        </p>
      </div>
      <div className="am-panel">
        <h4 style={{fontSize: 36}}>Rwanda v {opp.name}</h4>
        <div className="am-grid am-grid-2">
          <div>
            <RatingBar name="Rwanda attack" v={RWANDA.attack} c={C.olive} light />
            <RatingBar name={`${opp.name} attack`} v={opp.attack} c={C.cornflower} light />
            <RatingBar name="Rwanda defence" v={RWANDA.defence} c={C.olive} light />
            <RatingBar name={`${opp.name} defence`} v={opp.defence} c={C.cornflower} light />
            <p className="am-small am-muted">
              Ratings from {opp.matches} {opp.name} matches and {RWANDA.matches} Rwanda matches (all internationals 2016–2023). 0 is an
              average team; right of the line is better.
            </p>
            {venues.map(({v, label}) => {
              const r = ratesVs(RATINGS.base, RATINGS.home, RWANDA, opp, v);
              const res = wdl(r.lf, r.la);
              return (
                <div key={v} style={{margin: '10px 0'}}>
                  <div className="am-small">
                    <strong>{label}</strong>: expected goals {two(r.lf)}–{two(r.la)}
                  </div>
                  <WDLBar r={res} label={label} />
                </div>
              );
            })}
          </div>
          <div>
            <Heatmap lf={home.lf} la={home.la} opp={opp.name} caption="(Rwanda at home)" />
          </div>
        </div>
        <h4 style={{fontSize: 26, marginTop: 20}}>Rwanda v {opp.name} in the training data</h4>
        {h2h.length === 0 ? (
          <p>No meetings before 2024 in the data.</p>
        ) : (
          <div className="am-scroll" style={{maxHeight: 260, overflowY: 'auto'}}>
            <table className="am-table">
              <caption className="am-sr">Past results against {opp.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Score</th>
                  <th scope="col">Venue</th>
                  <th scope="col">Competition</th>
                </tr>
              </thead>
              <tbody>
                {h2h
                  .slice()
                  .reverse()
                  .map(m => (
                    <tr key={m.date + m.comp}>
                      <td>{m.date}</td>
                      <td>
                        {m.gf}–{m.ga}
                      </td>
                      <td>{m.venue}</td>
                      <td>{m.comp}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
        <button type="button" className="am-btn am-noprint" style={{marginTop: 14}} onClick={openLab}>
          Play {opp.name} in the Match Lab
        </button>
      </div>
    </div>
  );
}

function NumInput(props: {label: string; value: number; step: number; min: number; max: number; onChange: (v: number) => void}) {
  return (
    <input
      className="am-input am-input-num"
      type="number"
      aria-label={props.label}
      value={props.value}
      step={props.step}
      min={props.min}
      max={props.max}
      onChange={e => {
        const v = Number(e.target.value);
        if (Number.isFinite(v)) props.onChange(Math.max(props.min, Math.min(props.max, v)));
      }}
    />
  );
}

function AssumptionsTable({a, set}: {a: Assumptions; set: (a: Assumptions) => void}) {
  const setPlan = (i: number, patch: Partial<PlanRule>) => set({...a, plans: a.plans.map((p, j) => (j === i ? {...p, ...patch} : p))});
  return (
    <div className="am-panel">
      <p>
        No dataset says what a training session or a game plan is worth. These numbers are invented scenario settings. Change them
        and every simulated number on the site updates.
      </p>
      <div className="am-grid am-grid-2" style={{marginBottom: 16}}>
        <label style={{display: 'flex', gap: 12, alignItems: 'center'}}>
          <span>
            <strong>g</strong>: goals per training point
          </span>
          <NumInput label="Goals per training point" value={a.g} step={0.01} min={0} max={0.3} onChange={g => set({...a, g})} />
        </label>
        <label style={{display: 'flex', gap: 12, alignItems: 'center'}}>
          <span>
            <strong>Qualify format</strong>: top
          </span>
          <select className="am-select" value={a.qualifyTop} onChange={e => set({...a, qualifyTop: Number(e.target.value)})}>
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={3}>3</option>
          </select>
          <span>of 4 teams qualify</span>
        </label>
      </div>
      <div className="am-scroll">
        <table className="am-table">
          <caption className="am-small" style={{textAlign: 'left', paddingBottom: 6}}>
            Game plans. Goals for × (base + extra × how much stronger the opponent's attack is than average, or how much weaker its
            defence is). Goals against works the same way.
          </caption>
          <thead>
            <tr>
              <th scope="col">Plan</th>
              <th scope="col">× goals for</th>
              <th scope="col">+ per opp. attack</th>
              <th scope="col">+ per opp. weakness</th>
              <th scope="col">× goals against</th>
              <th scope="col">+ per opp. attack</th>
            </tr>
          </thead>
          <tbody>
            {a.plans.map((p, i) => (
              <tr key={p.id}>
                <th scope="row" style={{textTransform: 'none', fontFamily: 'var(--body)', letterSpacing: 0}}>
                  {p.name}
                </th>
                <td>
                  <NumInput label={`${p.name}: goals for multiplier`} value={p.forBase} step={0.05} min={0.3} max={2} onChange={v => setPlan(i, {forBase: v})} />
                </td>
                <td>
                  <NumInput label={`${p.name}: extra goals-for per opponent attack strength`} value={p.forOppAtt} step={0.05} min={0} max={1} onChange={v => setPlan(i, {forOppAtt: v})} />
                </td>
                <td>
                  <NumInput label={`${p.name}: extra goals-for per opponent defensive weakness`} value={p.forOppWeak} step={0.05} min={0} max={1} onChange={v => setPlan(i, {forOppWeak: v})} />
                </td>
                <td>
                  <NumInput label={`${p.name}: goals against multiplier`} value={p.againstBase} step={0.05} min={0.3} max={2} onChange={v => setPlan(i, {againstBase: v})} />
                </td>
                <td>
                  <NumInput label={`${p.name}: extra goals-against per opponent attack strength`} value={p.againstOppAtt} step={0.05} min={0} max={1} onChange={v => setPlan(i, {againstOppAtt: v})} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="am-btn am-btn-ghost am-noprint" style={{marginTop: 12}} onClick={() => set(DEFAULT_ASSUMPTIONS)}>
        <FaUndo aria-hidden="true" /> Reset to the defaults
      </button>
    </div>
  );
}
