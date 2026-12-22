// Tab 4: the method, in place of the PDF writeup. Formulas use KaTeX,
// rendered as MathML (no KaTeX CSS needed).
import {useEffect, useRef} from 'react';
import katex from 'katex';
import {Bar, BarChart, CartesianGrid, Legend, XAxis, YAxis} from 'recharts';
import {ATTACK_WINS_QUESTION, FIT, GAINS_03, GUESS, LA, LF, N, RATINGS, RECENT_GAINS, RECENT_WORLDS, WORLDS} from './coreNumbers';
import {pct, two} from './poissonModel';
import {C, F, axisLabel, tick} from './theme';
import {ChartBox, PoissonCheck, ScoreCurve} from './widgets';
import {TestReport, guessVerdict} from './testReport';

function M({tex, block = true}: {tex: string; block?: boolean}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (ref.current) katex.render(tex, ref.current, {output: 'mathml', displayMode: block, throwOnError: false});
  }, [tex, block]);
  return block ? <div className="am-math"><span ref={ref} /></div> : <span ref={ref} />;
}

export default function MethodTab({report}: {report: TestReport}) {
  const a = FIT.all;
  const r = FIT.recent;
  const side = WORLDS.per100 >= 50 ? 'attack' : 'defence';
  const count = side === 'attack' ? WORLDS.per100 : 100 - WORLDS.per100;
  return (
    <div className="am-method am-on-light">
      <div className="am-method-inner">
        <div className="am-kicker" style={{color: C.pitch}}>
          Method · replaces the written report
        </div>
        <h2 style={{marginTop: 8}}>The question</h2>
        <p>
          Is Rwanda's men's national team losing because of its attack or its defence? If coaches could improve one end of the pitch
          by the same amount, which improvement would win more matches? This matters to Rwanda's coaches and federation, who decide
          where training time and money go, and to players and fans.
        </p>
        <p>
          <strong>My guess before looking</strong> (recorded on {GUESS.date}, before any average was computed): “{GUESS.sentence}”
        </p>

        <h2>The data</h2>
        <p>
          International football results, 1872 to the present, by Mart Jürisoo (github.com/martj42/international_results, CC0 public
          domain). I kept every match where Rwanda was the home or away team: {a.n + 0} matches from {FIT.firstMatch} to{' '}
          {FIT.lastMatch} for training. A venue is "home" or "away" unless the match was on neutral ground; matches decided on penalties
          count by their score after extra time.
        </p>
        <p>
          <strong>Locked test set:</strong> every Rwanda match from 1 January 2024 on was split off by a script before anything was
          computed, and opened once, at the end (see The test).
        </p>
        <p>
          <strong>Opponent ratings:</strong> {RATINGS.matchesUsed.toLocaleString('en')} international matches between{' '}
          {RATINGS.teamsFitted} teams, 2016–2023 (my choice of window). Some old results may be missing or wrong, and Rwanda's early
          years have very few matches.
        </p>

        <h2>The model</h2>
        <h3>Core model: two Poisson rates</h3>
        <p>
          <strong>Story.</strong> In each match, the number of goals Rwanda scores, <M block={false} tex="X" />, is Poisson with rate{' '}
          <M block={false} tex="\lambda_{\text{for}}" />. The number it concedes, <M block={false} tex="Y" />, is an independent Poisson
          with rate <M block={false} tex="\lambda_{\text{against}}" />. These two rates are the parameters.
        </p>
        <M tex="P(X = k) = \frac{\lambda^k e^{-\lambda}}{k!}" />
        <p>
          <strong>Finding them by climbing the score.</strong> The score of a rate is the log₁₀ likelihood of all {N} training matches:
        </p>
        <M tex="\text{score}(\lambda) = \sum_{i=1}^{n} \log_{10} P(k_i;\lambda)" />
        <p>
          It is highest at the average, <M block={false} tex="\hat\lambda = \bar{k}" />: λ̂_for = {two(LF)} and λ̂_against = {two(LA)}.
        </p>
        <ScoreCurve counts={a.countsFor} lamHat={LF} name="goals scored" dark={false} idSuffix="method" />
        <h3>Checking the story</h3>
        <div className="am-grid am-grid-2">
          <PoissonCheck counts={a.countsFor} lam={LF} color={C.olive} title="Goals scored: model bars, observed dots" dark={false} />
          <PoissonCheck counts={a.countsAgainst} lam={LA} color={C.cornflower} title="Goals conceded: model bars, observed dots" dark={false} />
        </div>
        <p>
          The shape fits well around 0–2 goals, but the observed variance ({two(a.varFor)} and {two(a.varAgainst)}) is larger than the
          mean: the counts are overdispersed, with more big wins and defeats than a Poisson story expects.
        </p>

        <h3>Answering the question</h3>
        <M tex="P(\text{win}) = \sum_{i > j} P(X=i;\lambda_{\text{for}})\,P(Y=j;\lambda_{\text{against}})" />
        <p>
          (summed up to 12 goals and renormalised). Expected wins per 10 matches: today {two(GAINS_03.base.win * 10)}; scoring 0.3 more{' '}
          {two(GAINS_03.att.win * 10)}; conceding 0.3 fewer {two(GAINS_03.def.win * 10)}.
        </p>
        <h3>Plausible worlds</h3>
        <p>With n matches, the standard error of each rate is about</p>
        <M tex="\text{SE}(\hat\lambda) \approx \sqrt{\hat\lambda / n}" />
        <p>
          (a Normal approximation): {two(a.seFor)} and {two(a.seAgainst)}. I drew {WORLDS.draws.toLocaleString('en')} pairs of rates from
          Normal distributions with these means and SEs (clipped at 0.05, seeded random numbers) and asked the question in each.
        </p>
        <h3>Opponent model (for the Match Lab and the group)</h3>
        <p>
          <strong>Story.</strong> When team A plays team B, A's goals are Poisson with rate
        </p>
        <M tex="\lambda_{A \to B} = \exp(\text{base} + \text{attack}_A - \text{defence}_B + \text{home}\cdot[A\text{ at home}])" />
        <p>
          (Maher, 1982). Parameters: base, home, and an attack and a defence rating per team. I found them by climbing the score one
          block of parameters at a time, with a small pull toward 0 on every rating (penalty weight {RATINGS.penalty}), so teams we've
          seen little of are assumed to be about average. Home advantage multiplies goals by {two(Math.exp(RATINGS.home))}. The
          ratings reproduce real scoring in African matches ({RATINGS.cafCheck.predicted.toFixed(2)} predicted against {RATINGS.cafCheck.actual.toFixed(2)} actual goals per match, {RATINGS.cafCheck.matches.toLocaleString("en")} matches).
        </p>
        <h3>Assumptions (not data)</h3>
        <p>
          The coach game and Match Lab need two invented effects: what a training point is worth (g = 0.05 goals by default) and what each
          game plan does (multipliers on both rates). They are labelled "assumption" wherever they appear and can be changed in the
          Coach tab.
        </p>

        <h2>The test</h2>
        <TestSection report={report} />

        <h2>Results</h2>
        <ul>
          <li>
            Scoring 0.3 more adds {two(GAINS_03.attackWins)} wins per 10 matches; conceding 0.3 fewer adds {two(GAINS_03.defenceWins)}.{' '}
            <strong>{ATTACK_WINS_QUESTION ? 'Attack' : 'Defence'}</strong> wins more matches, at every improvement size from 0.1 to 0.5.
          </li>
          <li>
            Defence prevents more <em>defeats</em> ({two(GAINS_03.defenceLossesAvoided)} against {two(GAINS_03.attackLossesAvoided)} per 10),
            so the answer depends on whether the goal is wins or not losing.
          </li>
        </ul>
        <h3>Robustness check: 2010–2023 only</h3>
        <div className="am-scroll">
          <table className="am-table">
            <thead>
              <tr>
                <th scope="col">Fit</th>
                <th scope="col" className="am-num">Matches</th>
                <th scope="col" className="am-num">Rate for</th>
                <th scope="col" className="am-num">Rate against</th>
                <th scope="col" className="am-num">+0.3 scored</th>
                <th scope="col" className="am-num">−0.3 conceded</th>
                <th scope="col">Plausible worlds</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">All years to 2023 (main)</th>
                <td className="am-num">{a.n}</td>
                <td className="am-num">{two(LF)}</td>
                <td className="am-num">{two(LA)}</td>
                <td className="am-num">+{two(GAINS_03.attackWins)}</td>
                <td className="am-num">+{two(GAINS_03.defenceWins)}</td>
                <td>
                  {side} in {count}/100
                </td>
              </tr>
              <tr>
                <th scope="row">2010–2023</th>
                <td className="am-num">{r.n}</td>
                <td className="am-num">{two(r.lamFor)}</td>
                <td className="am-num">{two(r.lamAgainst)}</td>
                <td className="am-num">+{two(RECENT_GAINS.attackWins)}</td>
                <td className="am-num">+{two(RECENT_GAINS.defenceWins)}</td>
                <td>{RECENT_WORLDS.per100 >= 50 ? `attack in ${RECENT_WORLDS.per100}/100` : `defence in ${100 - RECENT_WORLDS.per100}/100`}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="am-small am-muted">Wins gained per 10 matches. The answer does not change with the shorter window.</p>

        <h2>How sure are you?</h2>
        <p>
          In {count} of 100 plausible worlds, {side} helps more. {guessVerdict(side, count)}
        </p>
        <p>
          What didn't work or might be wrong: goals are overdispersed, so the Poisson story underrates big scores; the core model treats
          every opponent as average; it uses one rate for 47 years; and it assumes goals for and against are independent. What would
          change my mind: a locked test that shows the current team has very different rates, or a model with opponent strength that
          gives the opposite answer.
        </p>

        <h2>Sources</h2>
        <ul>
          <li>
            Data: International football results 1872–present, Mart Jürisoo,{' '}
            <a href="https://github.com/martj42/international_results">github.com/martj42/international_results</a> (CC0).
          </li>
          <li>Fonts: Big Shoulders Display, Instrument Sans, Martian Mono (SIL Open Font License 1.1), from Google Fonts.</li>
          <li>Maher, M. J. (1982). Modelling association football scores. Statistica Neerlandica 36(3).</li>
          <li>Chapter 5 cards: each card links to its source (Wikipedia, Google DeepMind, Veo and the Japan Football Association).</li>
        </ul>

        <h2>AI use</h2>
        <p>
          <strong>I decided:</strong> the question; building a website; the palette; training on all matches to 2023 and locking 2024
          on; my guess; the opponent-rating window (2016–2023); when to open the test; and asking for a story, a game and an animated
          match.
        </p>
        <p>
          <strong>AI did:</strong> Claude (chat) suggested directions and the dataset, designed the mockups and story, and wrote the
          build spec. Claude Code (coding agent) wrote the data scripts, the model fits, this website and its simulations, and drafted
          the text, following my decisions. Full list in the submission form.
        </p>
      </div>
    </div>
  );
}

function TestSection({report}: {report: TestReport}) {
  if (!report.opened) {
    return (
      <p>
        The locked test set (every Rwanda match from 1 January 2024 on) has <strong>not been opened yet</strong>. It will be opened once,
        at the end, and the scores, the calibration check and the answer on the new matches will appear here.
      </p>
    );
  }
  const binData = report.bins.map(b => ({bin: `${b.label} (n=${b.n})`, predicted: +(b.predicted * 100).toFixed(0), actual: +(b.actual * 100).toFixed(0)}));
  return (
    <>
      <p>
        Opened once on {report.openedAt.replace('T', ' ').slice(0, 16)} with {report.n} matches. Score (log₁₀ likelihood of the goal
        counts; higher is better):
      </p>
      <div className="am-scroll">
        <table className="am-table">
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col" className="am-num">Score</th>
              <th scope="col" className="am-num">Per match</th>
            </tr>
          </thead>
          <tbody>
            {report.models.map(m => (
              <tr key={m.name}>
                <th scope="row">{m.name}</th>
                <td className="am-num">{m.score.toFixed(1)}</td>
                <td className="am-num">{m.perMatch.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Win/draw/loss calibration</h3>
      <div className="am-scroll">
        <table className="am-table">
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col">Predicted W–D–L</th>
              <th scope="col">Actual W–D–L</th>
              <th scope="col" className="am-num">Average gap</th>
            </tr>
          </thead>
          <tbody>
            {report.totals.map(t => (
              <tr key={t.model}>
                <th scope="row">{t.model}</th>
                <td>
                  {t.win.toFixed(1)}–{t.draw.toFixed(1)}–{t.loss.toFixed(1)}
                </td>
                <td>
                  {t.actualWin}–{t.actualDraw}–{t.actualLoss}
                </td>
                <td className="am-num">{pct(t.avgGap)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ChartBox label={`Calibration of P(win), ${report.binModel}, coarse bins: ${binData.map(b => `${b.bin}: predicted ${b.predicted}%, actual ${b.actual}%`).join('; ')}`} height={280}>
        <BarChart data={binData} margin={{top: 10, right: 10, bottom: 28, left: 10}}>
          <CartesianGrid stroke="#dde2d6" vertical={false} />
          <XAxis dataKey="bin" tick={tick(C.pitch)} stroke={C.pitch} label={axisLabel('predicted P(win) bin', C.pitch)} />
          <YAxis unit="%" tick={tick(C.pitch)} stroke={C.pitch} width={56} />
          <Legend verticalAlign="top" wrapperStyle={{fontSize: 16, fontFamily: F.body}} formatter={v => <span style={{color: C.ink}}>{v}</span>} />
          <Bar dataKey="predicted" name="predicted win %" fill={C.olive} isAnimationActive={false} />
          <Bar dataKey="actual" name="actual win %" fill={C.royal} isAnimationActive={false} />
        </BarChart>
      </ChartBox>
      <p>
        Bins use the {report.binModel.toLowerCase()}, because the core model gives every match the same chance. The{' '}
        {report.verdictModel.toLowerCase()} is <strong>{report.verdict}</strong>: {report.verdictWhy} With only {report.n} matches this
        check is rough.
      </p>
      <h3>The question on the test set</h3>
      <p>{report.question.sentence}</p>
    </>
  );
}
