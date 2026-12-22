# Amavubi: The Next Goal — build spec

**Probability for AI · Final project · Website version**
Hand this file to your coding agent (Claude Code) together with the starter
bundle. Put it in the bundle's root folder, next to `AGENTS.md`.

> **To the coding agent:** read `AGENTS.md` first. It always wins over this
> file. This spec records what the student has already decided, describes
> the design, and lists the work in order. Some steps are marked
> **STOP — ask the student**. Do not go past one of these until the student
> answers in chat, and write each answer into `AI-NOTES.md`.

---

## 0. Status at a glance

| Item | State | Decided by |
| --- | --- | --- |
| Question: attack or defence? | Decided | Student |
| Format: website (React app), not PDF | Decided | Student |
| Data: martj42 international results | Proposed by AI, accepted | Student |
| Training data: every Rwanda match up to 31 Dec 2023 | Decided | Student |
| Locked test set: every Rwanda match from 1 Jan 2024 onward | Decided | Student |
| Guess before looking, with a % | **OPEN: STOP gate 1** | Student |
| Time window for opponent ratings | **OPEN: STOP gate 2** | Student |
| Opening the locked test set | **OPEN: STOP gate 3** (at the end) | Student |
| Palette | Chosen by student (from a photo palette) | Student |
| Fonts, layout, story structure | Proposed by AI, accepted | Student |
| Coach game and Match Lab (animated) | Requested by student, designed by AI | Both |

**Deadline:** the course closes **Monday, 21 December 2026**. Check the exact
closing time on the course page. Build the **Must** items first (section 11).

**Visual reference:** the student has a design canvas on claude.ai with two
screens: "Amavubi story and coach game" and "Match Lab simulator". To share
it with the agent, export it as HTML (Share › Export › HTML) into
`reference/`. That folder is never uploaded. Use it only as a picture of the
look: the website itself must be written as React, following section 7.

---

## 1. The question, and who cares

> **Is Rwanda's national team losing because of its attack or its defence?
> If coaches could improve one end of the pitch by the same amount, which
> improvement would win more matches?**

**Who would care:** Rwanda's coaches and the federation (FERWAFA), deciding
where training time and money should go; players; and the fans who watch the
Amavubi struggle.

**Why it isn't obvious:** under a Poisson model, scoring 0.3 more goals a
match and conceding 0.3 fewer are *not* worth the same number of wins. The
answer depends on both rates, so the data has to decide it. This is the
project's "probability highlight".

---

## 2. Data

### 2.1 Source

- **International football results, 1872–present**, by Mart Jürisoo.
  - Repository: https://github.com/martj42/international_results
  - Files: `results.csv`, plus `goalscorers.csv` (optional, for goal
    minutes) and `shootouts.csv` (not used).
  - License: CC0 (public domain). The agent confirms this on the
    repository page and records it in `SOURCES.md`.
- `results.csv` columns: `date, home_team, away_team, home_score,
  away_score, tournament, city, country, neutral`.

### 2.2 Preparing the data (scripts live outside `app/`)

Create `scripts/prepare_data.py` (Python, or Node if you prefer). It:

1. Reads `data/raw/results.csv`.
2. Keeps the Rwanda matches, where `home_team == "Rwanda"` or
   `away_team == "Rwanda"`.
3. For each match, writes `goals_for`, `goals_against`, `venue`
   (`home` when Rwanda is `home_team` and `neutral` is FALSE; `away` when
   Rwanda is `away_team` and `neutral` is FALSE; otherwise `neutral`),
   `competitive` (true unless `tournament == "Friendly"`), the opponent and
   the date.
4. **Splits by date:**
   - training data: `date < 2024-01-01` → `data/rwanda_train.csv`
   - **locked test set:** `date >= 2024-01-01` → `data/locked/rwanda_test.csv`
5. Prints **only the number of rows** in each file. It must not print scores,
   averages or results. That rule protects the student's guess.

**Rules for the locked test set:**

- Nothing reads `data/locked/` until STOP gate 3.
- The script that opens it (`scripts/open_test.py`) only runs with a
  `--student-approved` flag, and it appends the date and time it was opened
  to `AI-NOTES.md`.
- Keep `data/` out of `app/`. Only small, processed `.json` files go into
  `app/`.

### 2.3 STOP gate 1: the student's guess

Before you compute any average from the training data, **ask the student**:

> "Before we look: which do you think helps Rwanda more, scoring 0.3 more
> goals a match or conceding 0.3 fewer? And how sure are you, as a
> percentage?"

Offer the three options from the chat, one line each: defence (60%),
attack (60%), or "could go either way" (50%). Record the exact sentence in
`AI-NOTES.md` and show it in chapter 6. **The AI must not choose it.**

### 2.4 Notes on data quality, for "what didn't work"

- The training data goes back to Rwanda's first matches. Teams change a lot
  over 40 years. **Robustness check:** also fit on 2010–2023 only, and report
  whether the answer changes. The student's choice stays the main result.
- Some old results may be missing or wrong. Say so.
- Matches decided on penalties count by their score after extra time.

---

## 3. The models (write each story before any code)

Use the course's words: *model*, *story*, *parameter* (never "knob"),
*score* (log₁₀ likelihood, higher is better), *locked test set*,
*calibrated / overconfident / underconfident*, *average gap*.

### 3.1 Core model: the answer to the question (Must)

**Story.** In each match, the number of goals Rwanda scores is a Poisson
random variable with rate λ_for. The number it concedes is an independent
Poisson random variable with rate λ_against.

**Parameters:** λ_for, λ_against.

**Finding them:** the maximum-likelihood estimate of a Poisson rate is the
sample mean. In the app, show this with a score curve: score(λ) is the sum of
log₁₀ Poisson(kᵢ; λ), plotted over a grid of λ values, with the peak at the
mean. This mirrors the starter example and is exactly what the course taught.

**Answering the question:**

- P(win) = Σ over i > j of Pois(i; λ_for) · Pois(j; λ_against), and the same
  for draws. Truncate at 12 goals and renormalize.
- Compare expected wins per 10 matches in three cases:
  1. today's rates (λ_for, λ_against)
  2. "score 0.3 more": (λ_for + 0.3, λ_against)
  3. "concede 0.3 fewer": (λ_for, max(0.05, λ_against − 0.3))
- Also show the answer for improvements from 0.1 to 0.5, so 0.3 isn't a
  magic number. Plot the gain in wins against the size of the improvement,
  with one line for attack and one for defence.

**How sure are we: "plausible worlds" (Must).** The rate estimates are
uncertain. With n training matches, the standard error of λ̂ is about
√(λ̂ / n) (a Normal approximation, which the course taught). Draw 2,000
pairs λ_for ~ Normal(λ̂_for, SE), λ_against ~ Normal(λ̂_against, SE),
clipped at 0.05, using a seeded random number generator. In each pair,
check which improvement wins more. Report:

> "In X of 100 plausible worlds, defence (or attack) helps more."

This is the headline "how sure" number. Compare it with the student's guess.

**Checking the story (Should).** Plot the observed histogram of goals for
and goals against beside the Poisson predictions. If the observed variance
is clearly larger than the mean (overdispersion), say so. Also compare the
predicted and actual share of draws: independent Poisson models often get
draws wrong.

### 3.2 Opponent model: powers the Match Lab and the group simulator (Should)

The core model treats every opponent as average. To scout a real opponent,
fit an **attack and defence rating for every team**. This is the classic
Maher (1982) model, which is still Poisson.

**Story.** When team A plays team B, A's goals are Poisson with rate
`exp(base + attack_A − defence_B + home·[A at home])`, and B's goals are
Poisson the same way.

**Parameters:** `base`, `home`, and one `attack` and one `defence` value
per team.

**Finding them:** climb the score (gradient ascent on the log₁₀
likelihood), with a small pull toward 0 for every team's ratings (an L2
penalty, weight about 1–5). That keeps teams with few matches near average.
Explain this in plain words in the app: "teams we've seen little of are
assumed to be about average."

**STOP gate 2: ask the student** which matches to fit the opponent ratings
on. Offer:

- a) all international matches 2016–2023 (recent form, many teams; recommended)
- b) African teams' matches only, 2016–2023 (smaller, focused)
- c) the same window as the core model (all years to 2023; old form
  dominates)

Fit only on matches before 2024-01-01, so the locked test set stays clean.

**Output:** `app/team_ratings.json`, with CAF members (about 54 teams) plus
any team Rwanda faced from 2016 onward:
`{name, attack, defence, matches}`, plus `base` and `home`.

### 3.3 Scenario layers (clearly labelled as assumptions, not data)

The coach game and the Match Lab need effects that **no dataset contains**:
what a training point does, and what a game plan does. These are invented
scenario numbers. They must:

- appear in a visible **"Assumptions" table** in the app, which the user can
  adjust
- never be called "data" or "results"
- be labelled in the coach's report as "best plan *under these
  assumptions*"

**Training points (coach mode).** There are 10 points. Each point adds
`g` goals to λ_for (attack), takes `g` from λ_against (defence), or does
0.6·g and 0.4·g of each (set pieces). `g` defaults to 0.05 and is
adjustable.

**Game plans (Match Lab).** Each plan multiplies λ_for and λ_against. The
defaults, as in the mockup:

| Plan | × goals for | × goals against |
| --- | --- | --- |
| Compact block | 0.75 | 0.65 |
| Counter-attack | 0.85 + 0.35·max(0, oppAttack − 1) | 0.85 |
| High press | 1.20 | 1.10 + 0.25·max(0, oppAttack − 1) |
| Possession | 1.00 + 0.20·max(0, oppDefenceWeakness − 1) | 0.95 |
| Set-piece focus | 1.12 | 0.97 |

Here oppAttack and oppDefenceWeakness are the opponent's multiplicative
ratings, exp(attack) and exp(−defence).

### 3.4 Testing (Must): STOP gate 3

At the very end, **ask the student**: "Ready to open the locked test set?
We can only do this once." Then run `scripts/open_test.py
--student-approved`, which writes `app/test_report.json`:

1. **Score** (log₁₀ likelihood) of the test matches' goal counts under:
   - the core model (λ̂_for, λ̂_against)
   - a baseline: every team gets the average international rates
     (computed from training data)
   - the opponent model (if built)

   Higher is better. Report the score per match too.
2. **W/D/L calibration.** For each test match, take the predicted P(win),
   P(draw) and P(loss) from each model. Show predicted against actual counts,
   with the **average gap** between them. There will only be a few dozen
   matches, so say that the calibration check is rough, and use coarse bins.
3. **The question on the test set.** Re-estimate the rates on the test
   matches alone, and say whether the answer (attack or defence) holds for
   the current team.
4. Say whether the model is **calibrated, overconfident or
   underconfident**, and whether the student's guess was right.

---

## 4. Existing solutions, and the gap this project fills

| Existing | What it does | What's missing for Rwanda |
| --- | --- | --- |
| FIFA ranking, World Football Elo Ratings (eloratings.net) | One strength number per team | No attack/defence split, no "what if", no uncertainty |
| FiveThirtyEight SPI | Offence/defence ratings and Poisson forecasts | **Shut down in 2023**; focused on clubs and big tournaments |
| Opta Analyst and betting models | Match probabilities | Black boxes, club-focused, no coaching decisions |
| Football Manager, PES/eFootball, EA FC | Rich match simulation | Player ratings invented by the game company; no evidence or uncertainty |
| Hudl/Wyscout, StatsBomb | Pro video and event data | Expensive; thin coverage of Rwanda |
| Veo and other AI cameras | Record and track matches | Collect data, but don't make decisions |
| Google DeepMind TacticAI | Corner-kick tactics | Needs tracking data; corners only |

**The gap, in one sentence:** nothing free, open and explainable lets a
coach in Kigali ask *"where should we improve, and which plan gives us the
best chance against this team?"* while showing honestly how sure the answer
is.

**What this project adds:**

1. A **decision**, not a ranking: attack against defence, in wins.
2. **Uncertainty in plain words** ("in X of 100 plausible worlds…").
3. **Honest testing** on a locked test set, with calibration.
4. **Game-like simulation tied to the model**: the animation acts out what
   the probability model predicts.
5. **Offline, phone-friendly and free**, with no network, which suits
   low-bandwidth settings.
6. **Kinyarwanda** alongside English (Could; see section 10).

---

## 5. Look and feel (design system)

### 5.1 Palette (the student's choice)

| Token | Hex | Use |
| --- | --- | --- |
| navy | `#10255a` | main dark background, hero, Match Lab |
| royal | `#133b87` | panels on navy, chapter numbers on light |
| ink | `#090d10` | darkest background, text on light |
| pitch | `#3a4f44` | chapter 3 background, secondary text on light |
| sage | `#627960` | pitch stripes, illustration |
| lime | `#a5b848` | **the one accent**: buttons, highlights, chapter numbers on dark |
| chartreuse | `#babd59` | illustration only |
| olive | `#8a9137` | "today's team" bars |
| cornflower | `#6a91c1` | second chart series (goals against) |
| sky | `#a3bbd7` | third chart series |
| mist | `#c2cfe0` | secondary text on dark |
| paper | `#F3F5EE` | light section background |
| rwanda yellow | `#FAD201` | small touches: crowd, opponent goalkeeper |

**Contrast rules:** never put lime text on white. On light backgrounds,
use ink, navy or pitch for text. On dark backgrounds, use white, mist or
lime. The AGENTS.md minimum contrast of 3:1 applies everywhere, and body
text should reach 4.5:1.

### 5.2 Typography

| Role | Font | Notes |
| --- | --- | --- |
| Display (headlines, big numbers, scoreboard) | **Big Shoulders Display** 800/900, UPPERCASE | condensed, stadium-signage feel |
| Body | **Instrument Sans** 400/600/700 | 18 px body; never below 16 px |
| Labels, data, feed | **Martian Mono** 400/600 | 14 px only for labels; tactics-board feel |

**Type scale:** hero 128 px (72 px on phones); chapter numbers 160 px
(96 px on phones); chapter titles 56 px; card titles 30–36 px; body 18 px;
small 16 px. Section labels are mono, 14 px, letter-spacing 2 px. AGENTS.md
asks for text of at least 16 px: keep mono labels at 14 px only where they
are decorative repeats of nearby text. Otherwise use 16 px.

**How to load fonts with no network.** The checker refuses font files, but
it does allow `data:` addresses inside a `.css` file's `url()`.

1. Download the three families' `.woff2` files from Google Fonts or the
   `google/fonts` GitHub repository. All three are under the SIL Open Font
   License (confirm this, and add each license to `SOURCES.md`).
2. Subset them to Latin, with only the weights listed above. `pyftsubset`
   from `fonttools` can do this.
3. Write `app/fonts.css` with `@font-face` rules whose `src` is
   `url(data:font/woff2;base64,...)`. Import it on its own line:
   `import './fonts.css'`.
4. Check the size. CSS counts as code, and the limit for all code is 1 MB.
   If it's too big, drop a weight or Martian Mono (fall back to
   `ui-monospace`).
5. Always give fallback stacks, for example
   `'Big Shoulders Display', 'Arial Narrow', sans-serif`.

### 5.3 Visual rules

- Square-ish corners (4–6 px radius), solid colour blocks, strong type, and
  no gradients except the pitch stripes. No emoji. Icons come from
  `react-icons/fa` only.
- Every chapter has the same layout: a huge chapter number with a mono
  label on the left, and the title, text and visual on the right. On
  phones these stack.
- Charts use recharts, with the palette above, labelled axes and a text
  alternative (`aria-label` or `<title>`) for each.
- Every simulated number carries the label **"simulated"** or
  **"assumption"**.
- Photos: the hero uses a dimmed real match photo (see the hero in
  section 6). Use `hero_stadium.svg` (the illustration from the canvas,
  already sent to the student) until the real photo is ready. Use only photos the
  student took or ones with a free licence, credited in the footer and
  `SOURCES.md`. No photos of identifiable players.

---

## 6. Screens (the whole app)

The app is one page, so the course's preview can show it. A sticky top bar
holds four tabs: **Story · Coach · Match Lab · Method**. Each tab is a
section of the same React app, and switching tabs is just state. Each tab
uses a different file name for its component (see section 7).

### Tab 1: Story (six chapters, scroll)

**Hero: a real Amavubi match behind the title.** The hero is full width,
at least 720 px tall (100vh on phones, with min-height 560 px). Layers,
from back to front:

1. **Photo:** a wide shot of a real Amavubi match, for example from the
   stands at Amahoro Stadium, showing the pitch, the players in the
   distance and the crowd. Use `<img>` with `object-fit: cover` and
   `alt=""` (it's decoration; the headline carries the meaning). Save it as
   `amavubi_match.webp`, about 1920 px wide at quality 70–75, ideally under
   400 KB. Until there's a real photo, use `hero_stadium.svg`.
2. **Dim layer:** solid navy, `rgba(16, 37, 90, 0.72)`, over the whole
   photo. Use a solid colour, not a gradient. Check that white text on the
   *brightest* part of the dimmed photo still reaches 4.5:1. If it doesn't,
   raise the opacity toward 0.8.
3. **Slow drift:** the photo scales from 1.02 to 1.10 over 24 s and back,
   so the page feels alive without video. It's switched off under
   `prefers-reduced-motion: reduce`.
4. **Content:** mono kicker "PROBABILITY FOR AI · FINAL PROJECT"; headline
   "AMAVUBI: / THE NEXT / GOAL" in Big Shoulders 128 px, with "THE NEXT" in
   lime; subline (22 px, mist): "A story in six chapters about Rwanda's
   national team, a probability model, and one question: should training
   time go to attack or defence?"; and a lime button, "Skip to the coach
   game →".
5. **Photo credit:** a small mono caption in the bottom-right corner, e.g.
   "Photo: [name], [licence]".

**Why not a video background:** the course website only accepts pictures
(`.png/.jpg/.gif/.webp/.svg`), so `.mp4` files are refused, and a GIF of a
match would be several MB and blurry. The still photo with a slow drift
gives most of the feeling. On the platform after the course, a short muted,
looping clip (with a pause button) can replace it, if the rights allow.

**Where the photo comes from: rights matter, because the showcase is
public.** In order of preference:

- a) a photo the student or a friend took at an Amavubi match
- b) a photo with a free licence (Wikimedia Commons; check that it really
  is CC BY or CC BY-SA, and credit it)
- c) written permission from the photographer or from FERWAFA

Don't use frames from TV broadcasts or photos copied from news sites or
social media. Prefer a wide shot in which no single player is the subject.

**01 · The problem.** "Close games, too few wins." Three stat tiles: win %,
goals scored per match, and goals conceded per match, from the training
data. Add a small sparkline of goals for and against by decade, so the
"era" question is visible.

**02 · The model.** "Goals arrive like rain." Plain-words story, then a
grouped bar chart of Pois(k; λ̂_for) and Pois(k; λ̂_against) for k = 0–5+,
with the **observed** shares overlaid as dots. That's the "check the story"
step.
- **Innovation: score curve.** A small chart of score(λ) over λ, with a
  marker at λ̂. A slider lets the reader try λ and watch the score fall
  away from the peak. This is the course's core idea.
- **Innovation: scoreline heatmap.** A 6×6 grid of P(Rwanda i, opponent j),
  coloured from paper to navy, labelled "most likely scoreline: 0–1 (18%)"
  (example). It shows where wins, draws and losses come from.

**03 · The question.** "Same effort. Which end of the pitch?" Three
horizontal bars (today, +0.3 scored, −0.3 conceded) in expected wins per
10 matches. Below that: the line chart of wins gained against improvement
size, from 0.1 to 0.5. Below that: the **plausible worlds** strip, 100 small
squares coloured lime (attack wins) or cornflower (defence wins), with the
caption "In X of 100 plausible worlds, … helps more."

**04 · Coach mode.** "You are the coach." 10 training points with −/+
buttons for attack, defence and set pieces. The big lime panel shows
"CHANCE TO QUALIFY XX%", with the chance without your plan and the
difference.
- **Correction from the mockup:** replace "11+ points from six matches"
  with a **real group simulation**. The user picks 3 opponents from
  `team_ratings.json` (defaults: three CAF teams of different strengths).
  The app simulates all 12 group matches, home and away, including the
  opponents' matches against each other, with the opponent model and home
  advantage. **Top 2 qualify** (labelled "example format; real formats
  vary"). It runs 5,000 seeded simulations synchronously; this takes well
  under 100 ms. It shows the qualify % and the full table of one simulated
  group.
- **Innovation: "What would it take?"** The user picks a target, say 50% to
  qualify, and the app finds by bisection the smallest attack-only,
  defence-only or mixed improvement that reaches it. It answers the coach's
  real question: how much better must we get?
- A link reads "Open the Match Lab: play a full match →".

**05 · What the world does.** "Small nations, smart bets." Six cards, each
with a coloured top border, a mono "WHO" line, a title, a two-line body and
a bold "For Rwanda:" line. Write all card text in your own words:

| Who | Title | Gist | For Rwanda |
| --- | --- | --- | --- |
| Morocco | A national academy | National academy from about 2010; four graduates in the 2022 World Cup semi-final squad | one elite academy and a single national playing style |
| Brentford · Midtjylland | Set-piece specialists | Data-led clubs train set pieces as a weapon, with their own set-piece coach | a set-piece coach is the cheapest goals available |
| Liverpool · Google DeepMind | AI for corners | TacticAI learned from about 7,000 corners; Liverpool's experts preferred its ideas in 90% of cases | film every corner now, so there is data later |
| Grassroots clubs | One AI camera | One tripod camera can follow the ball and track all 22 players | one camera per league ground, with footage shared with scouts |
| Japan | A 50-year plan | Aiming to win a World Cup by 2050, built on national teams, youth, coach education and grassroots | a long plan that outlives any single coach |
| Every data team | Expected goals (xG) | Rates each chance by how often similar shots go in; predicts better than goal difference | judge the team by its chances, not only its results |

**06 · How sure are we.** Four bordered cards on ink: **My guess before
looking** (the student's own sentence and %), **Locked test set** (2024
onward, the date it was opened, scores, and calibrated/overconfident/
underconfident), **What the model ignores** (who scores, when goals come,
injuries, opponent strength in the core model, possible dependence between
goals for and against), and **What would change my mind**. Add a "Was I
right?" line comparing the guess with the plausible-worlds result.

**Footer.** "Data: International football results, martj42/
international_results on GitHub (CC0)." Fonts: SIL OFL. Photo credits. "AI
use: see the submission form."

### Tab 2: Coach (a compact dashboard of the same tools)

This is the "white dashboard" view for a coach who doesn't want the story.
It uses a **paper/white background**, and the same numbers as the Story.

- Row 1: four KPI tiles: win %, λ̂_for, λ̂_against, and the plausible-worlds
  verdict.
- Row 2: the training-points panel and the qualify panel, side by side.
- Row 3: the opponent picker (search box plus list from `team_ratings.json`)
  and an **opponent dossier**: the opponent's attack and defence ratings
  against Rwanda's, a predicted scoreline heatmap, W/D/L for home, away and
  neutral, and the matches the ratings are based on.
- Row 4: the assumptions table (editable `g`, plan multipliers, qualify
  format).
- **Print button:** "Print a one-page brief" uses `window.print()` with a
  print stylesheet. This is allowed; `window.open` is not.

### Tab 3: Match Lab (animated: it must not be static)

The layout follows the canvas mockup's "Match Lab" screen:

1. **Scout the opponent.** Choose from `team_ratings.json`; the default is
   the dossier's opponent. Show the attack and defence bars.
2. **Choose the game plan.** Five plan buttons (`aria-pressed`). Each one
   changes the λs *and* the team's shape on the pitch.
3. **Matchday.** A scoreboard (RWANDA · score · OPPONENT · clock), then the
   **animated pitch** and a **live match feed**.
4. **Coach's report.** The best plan under the assumptions, with win
   chances, and all five plans ranked as W/D/L stacked bars.

#### Animation engine (the key "PES-like" feature)

- **Timeline first.** At kick-off, draw the match from the model. Goals are
  a Poisson process: draw the number of goals from Poisson(λ), then give
  each a minute uniformly from 1 to 90. Store the events. Everything the
  user sees about **goals and minutes comes from the model**. The movement
  between goals is "visual only", which the page says in a small note.
- **Loop.** `requestAnimationFrame` with a fixed time step, and an
  adjustable match clock: 1× means one match-minute per 0.5 s, so a match
  lasts about 45 s; 2× and 4× are faster. There are Pause/Play and Skip to
  full time buttons, and Space toggles pause when the pitch has focus.
  Stop the loop when the component unmounts and when the tab changes.
- **Players.** 22 entities (Rwanda 4-3-3, opponent 4-4-2), each with an
  anchor position from its formation *and the chosen plan*: compact block
  is a deep, narrow line; high press is a high line; counter-attack is a
  deep line with fast forwards. Every frame, each player steers toward its
  target, which is the anchor plus a ball-side shift, with a top speed and
  easing. The goalkeepers move less. Players are numbered circles: Rwanda
  in royal with a lime ring and a lime keeper; the opponent in white with
  an ink ring and a yellow keeper.
- **Ball.** Possession spells alternate, weighted by λ_for / (λ_for +
  λ_against). The carrier dribbles toward goal; passes tween the ball to a
  teammate over 0.4–0.8 s along a straight line, with a small shadow.
- **Goals.** About 6 s of match-time before each scheduled goal, run a
  build-up for the scoring team that ends in a shot into the net. Then show
  a "GOAL!" banner for 2 s, update the score and feed, and reset to
  kick-off.
- **Feed.** Template commentary in English (and Kinyarwanda if built):
  kick-off, half-time, goals with shirt numbers, full time. The feed is an
  `aria-live="polite"` region.
- **Drawing.** An SVG pitch (viewBox 105×68, so the units are metres) with
  lines, boxes and goals. Update positions through refs, so React doesn't
  re-render 22 players 60 times a second. Update the clock and score in
  React state about 4 times a second.
- **Reduced motion.** If `prefers-reduced-motion: reduce` matches, there is
  no continuous animation: players sit in formation, and a "Next event"
  button steps through the timeline. Listen for changes to the setting.
- **"Replay 1,000 times"** next to the single match shows the W/D/L shares
  of 1,000 quick simulated matches (no animation), so users learn that one
  match is luck and the chance is what matters.
- **Squad sheet (Could).** The coach can type names onto shirt numbers for
  the session only. This is kept in React state, never saved, and doesn't
  change the model. No real player names ship in the app.

### Tab 4: Method (replaces the PDF writeup)

The website replaces the two-page writeup, so the methods must live here.
Follow the writeup template's headings: The question · The data · The
model · The test · Results · How sure are you? · Sources.

- Show formulas with KaTeX, rendered as **MathML** with
  `katex.render(tex, ref.current, { output: 'mathml' })`. The checker
  refuses the KaTeX CSS file (`katex/dist/...` is not an allowed import) and
  `dangerouslySetInnerHTML`. Browsers draw MathML without that CSS.
- Include the score curve, the observed-against-Poisson histograms, the
  calibration chart from the locked test, and the robustness check
  (2010–2023 against all years).
- End with "AI use", in short: what the AI did and what the student
  decided, matching `AI-NOTES.md`.

---

## 7. Technical rules and file layout

All the rules in `AGENTS.md` apply. In short: `app/App.tsx` default-exports
the app; imports only from `react`, `recharts`, `styled-components`,
`react-icons/fa`, `sweetalert2`, `katex` and relative files; no network, no
storage, no `eval`, no `dangerouslySetInnerHTML`, and no
`<script>/<iframe>/<object>/<embed>`; at most 1 MB of code and 5 MB of data
and pictures; text at least 16 px; every control works by keyboard and has
a label; contrast of at least 3:1.

**Flat `app/`, with every file name different** (students on phones upload
files without folders):

```
app/
  App.tsx              tabs, layout, shared state
  StoryTab.tsx         hero + chapters 1–6
  CoachTab.tsx         white dashboard
  MatchLabTab.tsx      picker, plans, report
  MatchEngine.ts       timeline, steering, ball, loop (no React)
  PitchView.tsx        SVG pitch and players (refs)
  MethodTab.tsx        writeup with KaTeX (MathML)
  poissonModel.ts      pmf, W/D/L, scoreline matrix, seeded RNG, sampling, bisection
  groupSim.ts          4-team group simulation
  strings.ts           all text (en, and rw if built)
  theme.ts             palette, type scale
  fonts.css            @font-face with data: URIs
  App.css              base styles, print styles, reduced motion
  rwanda_fit.json      λ̂s, n, SEs, histograms, by-decade series, robustness fit
  team_ratings.json    base, home, per-team attack/defence/matches
  test_report.json     written only at STOP gate 3
  amavubi_match.webp   hero background photo (real Amavubi match, credited)
  hero_stadium.svg     placeholder until the photo is ready
scripts/               not uploaded: prepare_data.py, fit_core.py, fit_ratings.py, open_test.py
data/                  not uploaded: raw/, rwanda_train.csv, locked/rwanda_test.csv
reference/             not uploaded: exported canvas HTML
```

**Seeded random numbers:** use a small seeded generator (for example
mulberry32) for every simulation, except the single animated match, so the
numbers on the page don't jump around when it re-renders. Display numbers
rounded: whole percentages and 1 decimal for rates.

**Before saying any step is done:** `node tools/check.mjs` passes, and
`npm run dev` shows the change working.

---

## 8. Extra innovations, ranked

| # | Idea | Why it matters | Priority |
| --- | --- | --- | --- |
| 1 | Plausible worlds (section 3.1) | Turns uncertainty into one sentence a coach understands | Must |
| 2 | Score curve with slider | The course's core idea, made interactive | Must |
| 3 | Animated Match Lab tied to the model | The game, and the video's best 10 seconds | Must |
| 4 | Scoreline heatmap | Shows where wins and draws come from | Should |
| 5 | Real group simulation with chosen opponents | Replaces the invented "11 points" rule | Should |
| 6 | Opponent dossier | Scouting from data | Should |
| 7 | "What would it take?" | Answers the coach's real question | Should |
| 8 | Robustness check (2010–2023) | Honest "what didn't work" | Should |
| 9 | Replay 1,000 times | Teaches luck against chance | Should |
| 10 | Kinyarwanda toggle | Makes it usable by local coaches and fans | Could |
| 11 | Goal-timing chapter (from `goalscorers.csv`) | "Do we concede late?", with an honest small-sample warning | Could |
| 12 | Print a one-page coach brief | Something to take into the dressing room | Could |
| 13 | Squad sheet names (session only) | PES-like feel without inventing ratings | Could |

**Kinyarwanda:** keep all text in `strings.ts`. The AI may draft
translations, but the **student (a native speaker) must check every line**
before it ships. Say this in `AI-NOTES.md`.

---

## 9. Thumbnail and video

**Thumbnail** (16:9, at least 1280×720): navy background, with "ATTACK OR
DEFENCE?" in Big Shoulders 900 (with "DEFENCE?" in lime), a strip of the
pitch with numbered dots, and a small mono line: "Amavubi · a probability
model". Start from `thumbnail/thumbnail-template.svg`, then export a PNG.

**60-second video** (about 140 words; fill in the numbers after STOP gate 3):

| Time | Say | Show |
| --- | --- | --- |
| 0–15 s | "Rwanda's national team plays with heart, but loses too many close games. If coaches could fix one end of the pitch, which one?" | hero, then the stat tiles |
| 15–40 s | "I modelled goals as a Poisson process: one rate for goals scored, one for goals conceded, found by climbing the score. Then I asked: what's worth more, scoring 0.3 more, or conceding 0.3 fewer?" | the score curve, then the chapter 3 bars |
| 40–60 s | "The answer: [attack/defence], in [X] of 100 plausible worlds. I guessed [guess]. On matches the model never saw, from 2024 on, it was [calibrated/overconfident]. And here's what that looks like on the pitch." | plausible-worlds strip, the test card, a Match Lab goal |

---

## 10. Honesty checklist (AI policy)

`AI-NOTES.md` must list these, with the agent adding to it as it works:

- **Student decided:** the question (attack or defence); building a
  website; the palette (from a photo palette they chose); training on all
  matches to 2023; the locked test set from 2024 on; the guess (STOP 1); the
  opponent-rating window (STOP 2); when to open the test (STOP 3); asking
  for a story flow, a game, real photos and a PES-like animated match.
- **AI did (Claude, in chat):** suggested the project directions and the
  dataset; counted Rwanda matches without looking at results; designed the
  mockups, fonts and story structure; researched what other nations and
  clubs do; drew the placeholder stadium illustration; wrote this spec.
- **AI did (coding agent):** everything it builds from this spec, listed
  step by step.
- Every invented number (training-point effect, plan multipliers, qualify
  format) is labelled "assumption" in the app.

`SOURCES.md` lists: martj42 results (CC0); `goalscorers.csv` if used; each
font (SIL OFL); each photo (with its license); and the published reporting
behind chapter 5 (one link per card).

---

## 11. Build order

**Must (submit by Monday):**

1. Set up: `npm install`, delete the example (`flips.json`), make sure
   `node tools/check.mjs` runs.
2. `prepare_data.py`: split and lock; print counts only.
3. **STOP gate 1: the guess.**
4. `fit_core.py` → `rwanda_fit.json`.
5. App shell: tabs, theme, `fonts.css`, hero.
6. Story chapters 1–3, with the score curve and plausible worlds.
7. Coach mode, with simple qualify rules if `groupSim` isn't ready (label
   the rule).
8. Match Lab with the animated engine (Rwanda against a neutral "average
   opponent" is acceptable if the opponent model isn't ready).
9. Method tab and chapter 6.
10. **STOP gate 3: open the test** → `test_report.json`, then fill in
    chapter 6, the Method tab and the video numbers.
11. Accessibility pass, `check.mjs` clean, sizes OK.
12. Thumbnail, video script, `AI-NOTES.md`, `SOURCES.md`.

**Should** (if there's time before the deadline, otherwise after): **STOP
gate 2** → `fit_ratings.py` → opponent dossier, real group simulation, plans
against real opponents, scoreline heatmap, "what would it take?", the
robustness check, and replay ×1,000.

**Could** (after the course, as the platform grows): Kinyarwanda, goal
timing, print brief, squad sheet.

---

## 12. After the course: the platform vision

These need a server or network, so they are not part of the course website:

- A phone app for tagging events from match video (shots, corners,
  turnovers) → Rwanda's own xG model within a season.
- One AI camera per Rwanda Premier League ground, with shared footage for
  scouts and a national youth "football CV" database.
- Live updates of opponent ratings after every international window.
- A set-piece library, building toward a TacticAI-style tool.
- A database of Rwandan-heritage players abroad, as Morocco has done.
- A fan prediction game that checks whether fans or the model are better
  calibrated.
- A 2030 plan dashboard for the federation, tracking academy output, coach
  licences and grassroots numbers.
