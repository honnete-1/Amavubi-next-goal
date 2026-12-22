// Tab 1: the story, in a hero and six chapters.
import {useState} from 'react';
import {Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, XAxis, YAxis} from 'recharts';
import {FaArrowRight} from 'react-icons/fa';
import heroImg from './hero_stadium.svg';
import {S} from './strings';
import {C, F, axisLabel, tick} from './theme';
import {
  ATTACK_WINS_QUESTION,
  FIT,
  GAINS_03,
  GAIN_CURVE,
  GUESS,
  LA,
  LF,
  N,
  RECENT_GAINS,
  RECENT_WORLDS,
  WORLDS,
} from './coreNumbers';
import {one, pct, wdl, two} from './poissonModel';
import {Training} from './assumptions';
import {
  Chapter,
  ChartBox,
  GroupPicker,
  GroupTable,
  Heatmap,
  PoissonCheck,
  QualifyPanel,
  ScoreCurve,
  Tag,
  TrainingPanel,
  WhatWouldItTake,
  WorldsStrip,
  useGroup,
} from './widgets';
import {TestReport, guessVerdict} from './testReport';

interface Props {
  training: Training;
  setTraining: (t: Training) => void;
  group: string[];
  setGroup: (g: string[]) => void;
  g: number;
  qualifyTop: number;
  goTo: (tab: 'coach' | 'lab' | 'method') => void;
  report: TestReport;
}

export default function StoryTab(p: Props) {
  return (
    <>
      <Hero />
      <ChapterProblem />
      <ChapterModel />
      <ChapterQuestion />
      <ChapterCoach {...p} />
      <ChapterWorld />
      <ChapterSure report={p.report} goTo={p.goTo} />
    </>
  );
}

function Hero() {
  return (
    <header className="am-hero">
      <img className="am-hero-img" src={heroImg} alt="" />
      <div className="am-hero-dim" />
      <div className="am-hero-content">
        <div className="am-kicker" style={{color: C.mist}}>
          {S.hero.kicker}
        </div>
        <h1>
          {S.hero.title[0]}
          <br />
          <span className="am-lime">{S.hero.title[1]}</span>
          <br />
          {S.hero.title[2]}
        </h1>
        <p className="am-hero-sub">{S.hero.sub}</p>
        <a className="am-btn" href="#ch4">
          {S.hero.cta} <FaArrowRight aria-hidden="true" />
        </a>
      </div>
      <div className="am-credit">{S.hero.credit}</div>
    </header>
  );
}

function ChapterProblem() {
  const a = FIT.all;
  const tiles = [
    {num: pct(a.wins / a.n), label: 'matches won', sub: `${a.wins} wins, ${a.draws} draws, ${a.losses} losses`},
    {num: one(LF), label: 'goals scored per match', sub: `${a.countsFor.reduce((s, c, k) => s + c * k, 0)} goals in ${a.n} matches`},
    {num: one(LA), label: 'goals conceded per match', sub: `${a.countsAgainst.reduce((s, c, k) => s + c * k, 0)} goals in ${a.n} matches`},
  ];
  const dec = FIT.decades.map(d => ({decade: d.decade, scored: +d.gf.toFixed(2), conceded: +d.ga.toFixed(2), n: d.n}));
  return (
    <Chapter id="ch1" num="01" label={S.ch1.label} title={S.ch1.title} tone="light">
      <p className="am-lead">{S.ch1.body}</p>
      <div className="am-grid am-grid-3" style={{margin: '24px 0'}}>
        {tiles.map(t => (
          <div className="am-tile" key={t.label}>
            <div className="am-tile-num">{t.num}</div>
            <div className="am-tile-label">{t.label}</div>
            <div className="am-small" style={{color: C.mist, marginTop: 6}}>
              {t.sub}
            </div>
          </div>
        ))}
      </div>
      <p className="am-small am-muted">
        Training data: all {a.n} of Rwanda's matches from {FIT.firstMatch} to {FIT.lastMatch}. Matches from 2024 on are locked
        away for the final test.
      </p>
      <h3 style={{fontSize: 30, marginTop: 24}}>Goals per match, by decade</h3>
      <ChartBox
        label={`Goals scored and conceded per match by decade: ${dec.map(d => `${d.decade} scored ${d.scored}, conceded ${d.conceded} (${d.n} matches)`).join('; ')}`}
        height={240}
      >
        <LineChart data={dec} margin={{top: 10, right: 20, bottom: 28, left: 10}}>
          <CartesianGrid stroke="#dde2d6" />
          <XAxis dataKey="decade" tick={tick(C.pitch)} stroke={C.pitch} />
          <YAxis tick={tick(C.pitch)} stroke={C.pitch} width={48} domain={[0, 'auto']} />
          <Legend wrapperStyle={{fontSize: 16, fontFamily: F.body}} formatter={v => <span style={{color: C.ink}}>{v}</span>} />
          <Line dataKey="scored" name="scored" stroke={C.olive} strokeWidth={3} dot={{r: 5}} isAnimationActive={false} />
          <Line dataKey="conceded" name="conceded" stroke={C.royal} strokeWidth={3} strokeDasharray="6 4" dot={{r: 5}} isAnimationActive={false} />
        </LineChart>
      </ChartBox>
      <p className="am-small am-muted">
        The 1970s and 1980s have only {dec[0].n + dec[1].n} matches between them, so those points are shaky. Football changes over
        47 years; chapter 6 checks whether the answer changes if we use 2010–2023 only.
      </p>
    </Chapter>
  );
}

function ChapterModel() {
  const a = FIT.all;
  const [which, setWhich] = useState<'for' | 'against'>('for');
  const predDraw = wdl(LF, LA).draw;
  return (
    <Chapter id="ch2" num="02" label={S.ch2.label} title={S.ch2.title} tone="dark">
      <p className="am-lead">{S.ch2.story}</p>
      <p className="am-lead">
        Rwanda's estimates: <strong style={{color: C.lime}}>λ̂_for = {two(LF)}</strong> goals scored and{' '}
        <strong style={{color: C.sky}}>λ̂_against = {two(LA)}</strong> goals conceded per match.
      </p>

      <h3 style={{fontSize: 32, marginTop: 32}}>Finding the parameters: the score curve</h3>
      <p>{S.ch2.find}</p>
      <div className="am-plans" role="group" aria-label="Which rate to show" style={{marginBottom: 12}}>
        <button type="button" className="am-plan" aria-pressed={which === 'for'} onClick={() => setWhich('for')}>
          Goals scored
        </button>
        <button type="button" className="am-plan" aria-pressed={which === 'against'} onClick={() => setWhich('against')}>
          Goals conceded
        </button>
      </div>
      <ScoreCurve
        key={which}
        counts={which === 'for' ? a.countsFor : a.countsAgainst}
        lamHat={which === 'for' ? LF : LA}
        name={which === 'for' ? 'goals scored' : 'goals conceded'}
        dark
        idSuffix="story"
      />

      <h3 style={{fontSize: 32, marginTop: 32}}>Checking the story</h3>
      <p>{S.ch2.check}</p>
      <div className="am-grid am-grid-2">
        <PoissonCheck counts={a.countsFor} lam={LF} color={C.lime} title="Goals scored" dark />
        <PoissonCheck counts={a.countsAgainst} lam={LA} color={C.cornflower} title="Goals conceded" dark />
      </div>
      <ul style={{paddingLeft: 20}}>
        <li>
          A Poisson count has variance equal to its mean. Observed variance: {two(a.varFor)} for goals scored (mean {two(LF)})
          and {two(a.varAgainst)} for goals conceded (mean {two(LA)}). Both are larger than the mean: the goals are{' '}
          <strong>overdispersed</strong>, mostly because of a few big wins and big defeats.
        </li>
        <li>
          Draws: the model predicts {pct(predDraw)} of matches end level; in fact {pct(a.draws / a.n)} did ({a.draws} of{' '}
          {N}). Independent Poisson models often get draws a little wrong.
        </li>
      </ul>

      <h3 style={{fontSize: 32, marginTop: 32}}>Where wins, draws and losses come from</h3>
      <div className="am-card" style={{maxWidth: 600}}>
        <Heatmap lf={LF} la={LA} opp="opponent" caption="(an average opponent, from the core model)" />
      </div>
    </Chapter>
  );
}

function ChapterQuestion() {
  const today = GAINS_03.base.win * 10;
  const bars = [
    {name: 'Today', wins: +today.toFixed(2), fill: C.olive},
    {name: 'Score 0.3 more', wins: +(GAINS_03.att.win * 10).toFixed(2), fill: C.lime},
    {name: 'Concede 0.3 fewer', wins: +(GAINS_03.def.win * 10).toFixed(2), fill: C.cornflower},
  ];
  const side = WORLDS.per100 >= 50 ? 'attack' : 'defence';
  const count = side === 'attack' ? WORLDS.per100 : 100 - WORLDS.per100;
  return (
    <Chapter id="ch3" num="03" label={S.ch3.label} title={S.ch3.title} tone="pitchbg">
      <p className="am-lead">{S.ch3.body}</p>
      <h3 style={{fontSize: 30, marginTop: 24}}>Expected wins per 10 matches</h3>
      <ChartBox label={bars.map(b => `${b.name}: ${b.wins} wins per 10 matches`).join('; ')} height={230}>
        <BarChart data={bars} layout="vertical" margin={{top: 6, right: 60, bottom: 28, left: 10}}>
          <XAxis type="number" domain={[0, 5]} tick={tick('#e3e9e0')} stroke="#e3e9e0" label={axisLabel('expected wins per 10 matches', '#e3e9e0')} />
          <YAxis type="category" dataKey="name" width={170} tick={tick('#fff')} stroke="#e3e9e0" />
          <Bar dataKey="wins" isAnimationActive={false} radius={[0, 4, 4, 0]}>
            {bars.map(b => (
              <Cell key={b.name} fill={b.fill} />
            ))}
            <LabelList dataKey="wins" position="right" style={{fill: '#fff', fontSize: 18, fontFamily: F.mono}} />
          </Bar>
        </BarChart>
      </ChartBox>
      <p className="am-lead">
        Scoring 0.3 more adds <strong>{two(GAINS_03.attackWins)}</strong> wins per 10 matches. Conceding 0.3 fewer adds{' '}
        <strong>{two(GAINS_03.defenceWins)}</strong>. {ATTACK_WINS_QUESTION ? 'Attack' : 'Defence'} wins more matches.
      </p>
      <p>
        Why aren't they equal? A win needs Rwanda to score <em>more</em> than the opponent. With so few goals, many matches end
        0–0 or 1–1; an extra goal turns those draws into wins, while a goal saved mostly turns a defeat into a draw. Counting{' '}
        <em>defeats avoided</em> instead, defence is ahead: {two(GAINS_03.defenceLossesAvoided)} fewer losses per 10 matches against{' '}
        {two(GAINS_03.attackLossesAvoided)} for attack.
      </p>

      <h3 style={{fontSize: 30, marginTop: 24}}>Is 0.3 a magic number?</h3>
      <ChartBox
        label={`Extra wins per 10 matches against the size of the improvement: ${GAIN_CURVE.map(r => `${r.d}: attack ${r.attack.toFixed(2)}, defence ${r.defence.toFixed(2)}`).join('; ')}`}
        height={280}
      >
        <LineChart data={GAIN_CURVE} margin={{top: 10, right: 20, bottom: 28, left: 10}}>
          <CartesianGrid stroke="rgba(255,255,255,0.18)" />
          <XAxis dataKey="d" tick={tick('#e3e9e0')} stroke="#e3e9e0" label={axisLabel('improvement (goals per match)', '#e3e9e0')} />
          <YAxis tick={tick('#e3e9e0')} stroke="#e3e9e0" width={48} label={axisLabel('extra wins / 10', '#e3e9e0', -90)} />
          <Legend verticalAlign="top" wrapperStyle={{fontSize: 16, fontFamily: F.body}} formatter={v => <span style={{color: '#fff'}}>{v}</span>} />
          <Line dataKey="attack" name="score more (attack)" stroke={C.lime} strokeWidth={4} dot={{r: 6}} isAnimationActive={false} />
          <Line dataKey="defence" name="concede fewer (defence)" stroke={C.sky} strokeWidth={4} strokeDasharray="7 4" dot={{r: 6}} isAnimationActive={false} />
        </LineChart>
      </ChartBox>
      <p>At every size from 0.1 to 0.5 goals, the attack line is {ATTACK_WINS_QUESTION ? 'above' : 'below'} the defence line.</p>

      <h3 style={{fontSize: 30, marginTop: 24}}>How sure? 100 plausible worlds</h3>
      <p>
        The two rates are estimates from {N} matches, so they are uncertain: each has a standard error of about √(λ̂/n) (
        {two(FIT.all.seFor)} and {two(FIT.all.seAgainst)}). We drew {WORLDS.draws.toLocaleString('en')} pairs of rates from Normal
        distributions around the estimates (a seeded simulation) and, in each one, asked the question again.
      </p>
      <WorldsStrip per100={WORLDS.per100} />
      <p className="am-lead" style={{fontWeight: 700}}>
        In {count} of 100 plausible worlds, {side} helps more. <Tag>simulated</Tag>
      </p>
      <p className="am-small am-muted">
        Lime: attack helps more. Blue: defence helps more. Fitted on 2010–2023 only, the answer is the same:
        {' '}
        {RECENT_WORLDS.per100 >= 50 ? `attack in ${RECENT_WORLDS.per100}` : `defence in ${100 - RECENT_WORLDS.per100}`} of 100
        worlds (+{two(RECENT_GAINS.attackWins)} against +{two(RECENT_GAINS.defenceWins)} wins per 10).
      </p>
    </Chapter>
  );
}

function ChapterCoach(p: Props) {
  const {before, after} = useGroup(p.group, p.training, p.g, p.qualifyTop);
  return (
    <Chapter id="ch4" num="04" label={S.ch4.label} title={S.ch4.title} tone="dark">
      <p className="am-lead">{S.ch4.body}</p>
      <div style={{margin: '16px 0 20px'}}>
        <GroupPicker group={p.group} setGroup={p.setGroup} idPrefix="story" />
      </div>
      <div className="am-grid am-grid-2">
        <TrainingPanel training={p.training} setTraining={p.setTraining} g={p.g} />
        <div className="am-grid" style={{alignContent: 'start'}}>
          <QualifyPanel before={before} after={after} qualifyTop={p.qualifyTop} />
          <div className="am-panel">
            <GroupTable rows={after.example} />
          </div>
        </div>
      </div>
      <div style={{marginTop: 20}}>
        <WhatWouldItTake group={p.group} qualifyTop={p.qualifyTop} g={p.g} idPrefix="story" />
      </div>
      <p className="am-small am-muted" style={{marginTop: 16}}>
        The group uses the opponent model (attack and defence ratings for every team, fitted on all international matches
        2016–2023) with home advantage. Best plan <em>under these assumptions</em>; what a training point is worth is a guess.
      </p>
      <button type="button" className="am-btn" onClick={() => p.goTo('lab')} style={{marginTop: 12}}>
        Open the Match Lab: play a full match <FaArrowRight aria-hidden="true" />
      </button>
    </Chapter>
  );
}

function ChapterWorld() {
  return (
    <Chapter id="ch5" num="05" label={S.ch5.label} title={S.ch5.title} tone="light">
      <p className="am-lead">{S.ch5.body}</p>
      <div className="am-grid am-grid-3" style={{marginTop: 20}}>
        {S.cards.map(c => (
          <article key={c.title} className="am-card" style={{borderTop: `8px solid ${c.color}`}}>
            <div className="am-kicker" style={{color: C.pitch}}>
              {c.who}
            </div>
            <h3 style={{fontSize: 32, marginTop: 8}}>{c.title}</h3>
            <p>{c.body}</p>
            <p style={{marginBottom: 0}}>
              <strong>For Rwanda:</strong> {c.rw}
            </p>
            <p className="am-small" style={{marginTop: 12, marginBottom: 0}}>
              Source: <a href={c.link}>{c.linkText}</a>
            </p>
          </article>
        ))}
      </div>
      <p className="am-small am-muted" style={{marginTop: 16}}>
        Summaries in our own words. Each card links to its source.
      </p>
    </Chapter>
  );
}

function ChapterSure({report, goTo}: {report: TestReport; goTo: Props['goTo']}) {
  const side = WORLDS.per100 >= 50 ? 'attack' : 'defence';
  const count = side === 'attack' ? WORLDS.per100 : 100 - WORLDS.per100;
  return (
    <Chapter id="ch6" num="06" label={S.ch6.label} title={S.ch6.title} tone="ink">
      <div className="am-grid am-grid-2">
        <article className="am-card am-card-dark">
          <h3>My guess before looking</h3>
          <p style={{fontSize: 22}}>“{GUESS.sentence}”</p>
          <p className="am-muted am-small">
            Made on {GUESS.date}, after the data was split and before any average was computed. {Math.round(GUESS.sure * 100)}% sure.
          </p>
          <p style={{marginBottom: 0}}>
            <strong>Was I right?</strong> {guessVerdict(side, count)}
          </p>
        </article>
        <article className="am-card am-card-dark">
          <h3>Locked test set</h3>
          {report.opened ? (
            <>
              <p>
                {report.n} matches from 2024 on, opened once on {report.openedAt.slice(0, 10)}.
              </p>
              <ul style={{paddingLeft: 20}}>
                {report.models.map(m => (
                  <li key={m.name}>
                    {m.name}: score {m.score.toFixed(1)} ({m.perMatch.toFixed(2)} per match)
                  </li>
                ))}
              </ul>
              <p>
                The {report.verdictModel.toLowerCase()} is <strong>{report.verdict}</strong>; the core model's average gap between
                predicted and actual wins, draws and losses is {pct(report.coreAvgGap)}.{' '}
                {report.question.sentence}
              </p>
            </>
          ) : (
            <p>
              Every Rwanda match from 1 January 2024 on is locked away. Nothing in this site has looked at it yet. It will be opened
              once, at the very end, to test the model.
            </p>
          )}
          <button type="button" className="am-btn am-btn-ghost am-btn-sm" onClick={() => goTo('method')}>
            Read the method
          </button>
        </article>
        <article className="am-card am-card-dark">
          <h3>What the model ignores</h3>
          <ul style={{paddingLeft: 20, marginBottom: 0}}>
            {S.ignores.map(x => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </article>
        <article className="am-card am-card-dark">
          <h3>What would change my mind</h3>
          <ul style={{paddingLeft: 20, marginBottom: 0}}>
            {S.changeMind.map(x => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </article>
      </div>
    </Chapter>
  );
}
