// Tab 3: the Match Lab. Scout an opponent, pick a game plan, watch a match
// drawn from the model, and read the coach's report.
import {useEffect, useMemo, useRef, useState, KeyboardEvent} from 'react';
import {FaForward, FaPause, FaPlay, FaRedo, FaStepForward} from 'react-icons/fa';
import {MatchEngine, FeedItem, replayMany} from './MatchEngine';
import PitchView, {PitchHandle} from './PitchView';
import {Assumptions, PlanId, Training, planMultipliers, trainingEffect} from './assumptions';
import {MIN_RATE, mulberry32, one, pct, ratesVs, two, wdl, Venue} from './poissonModel';
import {OPPONENTS, RATINGS, RWANDA, teamByName} from './coreNumbers';
import {Tag, WDLBar} from './widgets';
import {C} from './theme';

interface Props {
  opponent: string;
  setOpponent: (n: string) => void;
  assumptions: Assumptions;
  training: Training;
}

function usePrefersReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setReduced(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return reduced;
}

export default function MatchLabTab(props: Props) {
  const opp = teamByName(props.opponent);
  const [venue, setVenue] = useState<Venue>('home');
  const [plan, setPlan] = useState<PlanId>('possession');
  const [useTraining, setUseTraining] = useState(false);
  const reduced = usePrefersReducedMotion();

  // ---------- the model's rates for this match ----------
  const base = ratesVs(RATINGS.base, RATINGS.home, RWANDA, opp, venue);
  const eff = trainingEffect(props.training, props.assumptions.g);
  const oppAttack = Math.exp(opp.attack);
  const oppWeak = Math.exp(-opp.defence);
  const ratesFor = (id: PlanId) => {
    const rule = props.assumptions.plans.find(p => p.id === id)!;
    const m = planMultipliers(rule, oppAttack, oppWeak);
    let lf = base.lf * m.forMult;
    let la = base.la * m.againstMult;
    if (useTraining) {
      lf += eff.dFor;
      la = Math.max(MIN_RATE, la - eff.dAgainst);
    }
    return {lf, la, rule, m};
  };
  const current = ratesFor(plan);
  const report = useMemo(
    () =>
      props.assumptions.plans
        .map(p => {
          const r = ratesFor(p.id);
          const res = wdl(r.lf, r.la);
          return {id: p.id, name: p.name, ...r, res, points: 3 * res.win + res.draw};
        })
        .sort((a, b) => b.points - a.points),
    [opp.name, venue, useTraining, props.assumptions, props.training],
  );

  // ---------- the engine and the loop ----------
  const pitch = useRef<PitchHandle>(null);
  const engineRef = useRef<MatchEngine | null>(null);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [clock, setClock] = useState(0);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [phase, setPhase] = useState<'ready' | 'live' | 'full'>('ready');
  const [replay, setReplay] = useState<null | ReturnType<typeof replayMany>>(null);

  const newMatch = () => {
    const e = new MatchEngine(current.lf, current.la, plan, ['Rwanda', opp.name]);
    engineRef.current = e;
    setRunning(false);
    setClock(0);
    setScore([0, 0]);
    setFeed([]);
    setBanner(null);
    setPhase('ready');
    requestAnimationFrame(() => pitch.current?.draw(e));
    return e;
  };

  // a new plan, opponent or venue sets up a fresh match (and shows the new shape)
  useEffect(() => {
    newMatch();
  }, [plan, opp.name, venue, useTraining, props.assumptions]);

  const sync = (e: MatchEngine) => {
    const items = e.drainEvents();
    if (items.length) {
      setFeed(f => [...items.slice().reverse(), ...f]);
      const goal = items.find(i => i.kind === 'goal');
      if (goal && !reduced) setBanner(goal.side === 0 ? 'Rwanda' : opp.name);
    }
    setClock(e.minute);
    setScore([e.score[0], e.score[1]]);
    if (e.phase !== 'goal' && banner !== null) setBanner(null);
    if (e.phase === 'full') {
      setPhase('full');
      setRunning(false);
    }
  };

  useEffect(() => {
    const e = engineRef.current;
    if (!running || reduced || !e) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let lastUi = 0;
    const STEP = 1 / 60;
    const frame = (now: number) => {
      acc += Math.min(0.1, (now - last) / 1000);
      last = now;
      while (acc >= STEP) {
        e.step(STEP, speed);
        acc -= STEP;
      }
      pitch.current?.draw(e);
      const items = e.drainEvents();
      if (items.length) {
        setFeed(f => [...items.slice().reverse(), ...f]);
        const goal = items.find(i => i.kind === 'goal');
        if (goal) setBanner(goal.side === 0 ? 'Rwanda' : opp.name);
      }
      if (now - lastUi > 250) {
        lastUi = now;
        setClock(e.minute);
        setScore([e.score[0], e.score[1]]);
        if (e.phase !== 'goal') setBanner(null);
      }
      if (e.phase === 'full') {
        setClock(90);
        setScore([e.score[0], e.score[1]]);
        setBanner(null);
        setPhase('full');
        setRunning(false);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [running, speed, reduced]);

  const play = () => {
    let e = engineRef.current;
    if (!e || phase === 'full') e = newMatch();
    if (e.phase === 'ready') e.start();
    setPhase('live');
    setRunning(true);
  };
  const pause = () => setRunning(false);
  const toggle = () => (running ? pause() : play());
  const skip = () => {
    const e = engineRef.current;
    if (!e) return;
    setRunning(false);
    e.skipToEnd();
    pitch.current?.draw(e);
    sync(e);
    setBanner(null);
  };
  const next = () => {
    let e = engineRef.current;
    if (!e || phase === 'full') e = newMatch();
    e.nextEvent();
    setPhase(e.phase === 'full' ? 'full' : 'live');
    pitch.current?.draw(e);
    sync(e);
  };
  const onPitchKey = (ev: KeyboardEvent) => {
    if (ev.code === 'Space' || ev.key === ' ') {
      ev.preventDefault();
      if (reduced) next();
      else toggle();
    }
  };
  const runReplay = () => setReplay(replayMany(current.lf, current.la, 1000, mulberry32(1000 + Math.round(current.lf * 1e4))));

  const best = report[0];
  const pitchLabel = `Animated pitch: Rwanda (blue, 4-3-3, ${current.rule.name}) against ${opp.name} (white, 4-4-2). Minute ${Math.floor(clock)}, score ${score[0]}–${score[1]}.`;

  return (
    <div className="am-lab">
      <div className="am-lab-inner">
        <div className="am-kicker" style={{color: C.mist}}>
          Match Lab
        </div>
        <h2 style={{fontSize: 56}}>Play the match the model predicts</h2>

        {/* 1. scout */}
        <section aria-labelledby="scout-h" style={{marginTop: 28}}>
          <h3 id="scout-h" style={{fontSize: 32}}>
            1 · Scout the opponent
          </h3>
          <div className="am-grid am-grid-2">
            <div className="am-panel">
              <label htmlFor="lab-opp" style={{display: 'block', fontWeight: 600}}>
                Opponent
              </label>
              <select id="lab-opp" className="am-select" value={opp.name} onChange={e => props.setOpponent(e.target.value)} style={{width: '100%'}}>
                {OPPONENTS.map(o => (
                  <option key={o.name} value={o.name}>
                    {o.name}
                  </option>
                ))}
              </select>
              <label htmlFor="lab-venue" style={{display: 'block', fontWeight: 600, marginTop: 12}}>
                Where Rwanda plays
              </label>
              <select id="lab-venue" className="am-select" value={venue} onChange={e => setVenue(e.target.value as Venue)} style={{width: '100%'}}>
                <option value="home">Home (Kigali)</option>
                <option value="away">Away</option>
                <option value="neutral">Neutral ground</option>
              </select>
              <label style={{display: 'flex', gap: 10, alignItems: 'center', marginTop: 14}}>
                <input type="checkbox" checked={useTraining} onChange={e => setUseTraining(e.target.checked)} style={{width: 22, height: 22}} />
                <span>
                  Add my training plan from Coach mode (+{two(eff.dFor)} scored, −{two(eff.dAgainst)} conceded) <Tag>assumption</Tag>
                </span>
              </label>
            </div>
            <div className="am-panel">
              <RatingRows opp={opp.name} oppAtt={opp.attack} oppDef={opp.defence} />
              <p className="am-small" style={{marginTop: 10, color: C.mist}}>
                Ratings from {opp.matches} {opp.name} matches, 2016–2023. 0 = an average international team. Teams we've seen little
                of are assumed to be about average.
              </p>
            </div>
          </div>
        </section>

        {/* 2. plan */}
        <section aria-labelledby="plan-h" style={{marginTop: 28}}>
          <h3 id="plan-h" style={{fontSize: 32}}>
            2 · Choose the game plan
          </h3>
          <div className="am-plans" role="group" aria-label="Game plan">
            {props.assumptions.plans.map(p => (
              <button key={p.id} type="button" className="am-plan" aria-pressed={plan === p.id} onClick={() => setPlan(p.id)}>
                {p.name}
              </button>
            ))}
          </div>
          <p style={{marginTop: 12}}>
            <strong>{current.rule.name}:</strong> {current.rule.shape} Goals for ×{two(current.m.forMult)}, goals against ×
            {two(current.m.againstMult)} <Tag>assumption</Tag>
          </p>
          <p>
            Expected goals this match: Rwanda <strong style={{color: C.lime}}>{two(current.lf)}</strong>, {opp.name}{' '}
            <strong style={{color: C.sky}}>{two(current.la)}</strong>.
          </p>
        </section>

        {/* 3. matchday */}
        <section aria-labelledby="match-h" style={{marginTop: 28}}>
          <h3 id="match-h" style={{fontSize: 32}}>
            3 · Matchday
          </h3>
          <div className="am-scoreboard" aria-live="off">
            <div className="am-sb-team">Rwanda</div>
            <div className="am-sb-score" aria-label={`Score: Rwanda ${score[0]}, ${opp.name} ${score[1]}`}>
              {score[0]}–{score[1]}
            </div>
            <div className="am-sb-team" style={{textAlign: 'right'}}>
              {opp.name}
            </div>
            <div className="am-sb-clock" aria-label={`Minute ${Math.floor(clock)}`}>
              {Math.floor(clock)}'
            </div>
          </div>
          <div className="am-lab-grid" style={{marginTop: 4}}>
            <div>
              <div className="am-pitch-wrap" tabIndex={0} onKeyDown={onPitchKey} aria-label="Pitch. Press Space to play or pause.">
                <PitchView ref={pitch} label={pitchLabel} />
                {banner && (
                  <div className="am-goal-banner" aria-hidden="true">
                    <span>GOAL!</span>
                  </div>
                )}
              </div>
              <div className="am-controls">
                {reduced ? (
                  <button type="button" className="am-btn" onClick={next}>
                    <FaStepForward aria-hidden="true" /> Next event
                  </button>
                ) : (
                  <button type="button" className="am-btn" onClick={toggle}>
                    {running ? <FaPause aria-hidden="true" /> : <FaPlay aria-hidden="true" />}
                    {running ? 'Pause' : phase === 'ready' ? 'Kick off' : phase === 'full' ? 'Play again' : 'Play'}
                  </button>
                )}
                <button type="button" className="am-btn am-btn-ghost" onClick={skip} disabled={phase === 'full'}>
                  <FaForward aria-hidden="true" /> Skip to full time
                </button>
                <button type="button" className="am-btn am-btn-ghost" onClick={newMatch}>
                  <FaRedo aria-hidden="true" /> New match
                </button>
                {!reduced && (
                  <div role="group" aria-label="Match speed" style={{display: 'flex', gap: 6}}>
                    {[1, 2, 4].map(s => (
                      <button key={s} type="button" className="am-plan" aria-pressed={speed === s} onClick={() => setSpeed(s)}>
                        {s}×
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <p className="am-small" style={{color: C.mist, marginTop: 10}}>
                Goals and their minutes come from the model: at kick-off, the number of goals for each side is drawn from a Poisson
                distribution and each goal gets a random minute. The running and passing in between is visual only. Rwanda attacks
                left to right. {reduced ? 'Reduced motion is on, so the match moves one event at a time.' : '1× = one match-minute every half second.'}
              </p>
            </div>
            <div className="am-feed" aria-label="Live match feed">
              <div className="am-kicker" style={{color: C.mist, marginBottom: 6}}>
                Live feed
              </div>
              <ol aria-live="polite" aria-relevant="additions">
                {feed.length === 0 && <li style={{color: C.mist}}>Press Kick off.</li>}
                {feed.map((f, i) => (
                  <li key={feed.length - i} className={f.kind === 'goal' ? 'am-feed-goal' : undefined}>
                    <span className="am-feed-min">{f.minute}'</span>
                    {f.text}
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <div className="am-panel" style={{marginTop: 16}}>
            <div style={{display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center'}}>
              <button type="button" className="am-btn" onClick={runReplay}>
                <FaRedo aria-hidden="true" /> Replay 1,000 times
              </button>
              <span>One match is luck. The chance is what matters.</span>
            </div>
            {replay && (
              <div style={{marginTop: 12}} aria-live="polite">
                <WDLBar r={replay} label={`${replay.n} simulated matches`} />
                <p className="am-small" style={{marginTop: 6}}>
                  {replay.n.toLocaleString('en')} simulated matches with the {current.rule.name.toLowerCase()} plan: Rwanda won{' '}
                  {pct(replay.win)}, drew {pct(replay.draw)}, lost {pct(replay.loss)} <Tag>simulated</Tag>. The exact model chance is{' '}
                  {pct(wdl(current.lf, current.la).win)} to win.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 4. report */}
        <section aria-labelledby="report-h" style={{marginTop: 28}}>
          <h3 id="report-h" style={{fontSize: 32}}>
            4 · Coach's report
          </h3>
          <div className="am-limepanel">
            <div className="am-kicker">Best plan under these assumptions</div>
            <div className="am-big" style={{fontSize: 64}}>
              {best.name}
            </div>
            <p style={{margin: 0}}>
              Against {opp.name} ({venue}): win {pct(best.res.win)}, draw {pct(best.res.draw)}, loss {pct(best.res.loss)}; {one(best.points)}{' '}
              expected points. Plans are ranked by expected points (3 for a win, 1 for a draw). The plan effects are assumptions, not
              data.
            </p>
          </div>
          <div className="am-panel" style={{marginTop: 12}}>
            {report.map(r => (
              <div className="am-bar-row" key={r.id}>
                <div>
                  <strong>{r.name}</strong>
                  <div className="am-small" style={{color: C.mist}}>
                    {two(r.lf)}–{two(r.la)} xG · {one(r.points)} pts
                  </div>
                </div>
                <WDLBar r={r.res} label={r.name} />
              </div>
            ))}
            <p className="am-small" style={{marginTop: 8, color: C.mist}}>
              Lime = win, light = draw, blue = loss.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function RatingRows({opp, oppAtt, oppDef}: {opp: string; oppAtt: number; oppDef: number}) {
  const rows = [
    {name: 'Rwanda attack', v: RWANDA.attack, c: C.lime},
    {name: `${opp} attack`, v: oppAtt, c: '#ffffff'},
    {name: 'Rwanda defence', v: RWANDA.defence, c: C.lime},
    {name: `${opp} defence`, v: oppDef, c: '#ffffff'},
  ];
  return (
    <div role="list" aria-label="Attack and defence ratings">
      {rows.map(r => (
        <RatingBar key={r.name} {...r} />
      ))}
    </div>
  );
}

/** A bar centred on 0 (an average team); right is better. */
export function RatingBar({name, v, c, light}: {name: string; v: number; c: string; light?: boolean}) {
  const w = Math.min(50, (Math.abs(v) / 1.2) * 50);
  return (
    <div role="listitem" style={{margin: '8px 0'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 16}}>
        <span>{name}</span>
        <span style={{fontFamily: 'var(--mono)'}}>
          {Math.abs(v) < 0.005 ? '0.00' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`}
        </span>
      </div>
      <div style={{position: 'relative', height: 16, background: light ? '#e4e8de' : 'rgba(255,255,255,0.1)', borderRadius: 3}}>
        <div style={{position: 'absolute', left: '50%', top: -3, bottom: -3, width: 2, background: light ? C.ink : C.mist}} />
        <div
          className="am-ratingbar"
          style={{position: 'absolute', top: 0, left: v >= 0 ? '50%' : `${50 - w}%`, width: `${w}%`, background: c, border: light ? `1px solid ${C.ink}` : undefined}}
        />
      </div>
    </div>
  );
}
