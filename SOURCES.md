# Sources

Every dataset and outside source used in the project.

## Data

| Data | Where it came from | License |
| --- | --- | --- |
| `data/raw/results.csv` (international match results, 1872–present) → `app/rwanda_fit.json`, `app/team_ratings.json`, `app/test_report.json` | Mart Jürisoo, *International football results from 1872 to 2017+*, https://github.com/martj42/international_results (downloaded 19 Dec 2026) | CC0 1.0 Universal (public domain); confirmed in the repository's `LICENSE` file |
| `data/raw/goalscorers.csv` | Same repository | CC0 1.0 — downloaded but **not used** (goal-timing chapter not built) |

All other numbers in the app (training-point effect `g`, game-plan multipliers,
the qualifying format) are **assumptions**, labelled as such in the app.

## Fonts

All three are embedded in `app/fonts.css` as Latin subsets (scripts/build_fonts.py).

| Font | Source | License |
| --- | --- | --- |
| Big Shoulders Display (800, 900) | https://github.com/google/fonts/tree/main/ofl/bigshouldersdisplay — © 2019 The Big Shoulders Project Authors | SIL Open Font License 1.1 |
| Instrument Sans (400, 600, 700) | https://github.com/google/fonts/tree/main/ofl/instrumentsans — © 2022 The Instrument Sans Project Authors | SIL Open Font License 1.1 |
| Martian Mono (400, 600) | https://github.com/google/fonts/tree/main/ofl/martianmono — © 2021 The Martian Mono Project Authors | SIL Open Font License 1.1 |

## Pictures

| Picture | Source | License |
| --- | --- | --- |
| `app/hero_stadium.svg` | Placeholder illustration drawn by the AI (Claude Code) for this project. Replace with a real Amavubi match photo (`amavubi_match.webp`) the student took, or one with a free licence, and credit it here and in the footer. | Made for this project |
| `thumbnail/thumbnail.png` | Drawn by `scripts/make_thumbnail.py` | Made for this project |

## Model

- Maher, M. J. (1982). Modelling association football scores. *Statistica Neerlandica*, 36(3), 109–118. (The opponent model.)

## Chapter 5 cards ("What the world does")

The card text is written in our own words, and each card on the site links to
its source. The AI first added these links from memory. On 2026-12-21 the AI
opened each source, and the cards were rewritten to say only what the source
supports.

| Card | Source | What the source supports |
| --- | --- | --- |
| Morocco: a national academy | https://en.wikipedia.org/wiki/Mohammed_VI_Football_Academy | Inaugurated 2009–2010; trains young Moroccan players; graduates in the 2022 World Cup squad. |
| Brentford: set-piece specialists | https://en.wikipedia.org/wiki/Brentford_F.C. | Praised for its "use of data science"; its coaching staff lists a "Set Piece Coach". |
| Liverpool · Google DeepMind: TacticAI | https://deepmind.google/discover/blog/tacticai-ai-assistant-for-football-tactics/ (paper: Wang et al. 2024, *Nature Communications* 15) | A Google DeepMind and Liverpool FC collaboration on corner kicks; its suggestions were favoured 90% of the time. |
| Grassroots clubs: one AI camera | https://www.veo.com/ | One camera with built-in AI records the whole pitch and follows the action. |
| Japan: a long-term dream | https://www.jfa.jp/eng/about_jfa/dream/ | The JFA Declaration, 2005 ("Dream"). A "World Cup by 2050" goal was not found in any source checked, so the card no longer says it. |
| Every data team: expected goals (xG) | https://en.wikipedia.org/wiki/Expected_goals | xG assigns each shot a probability of becoming a goal, and is commonly reported beside goals. |
