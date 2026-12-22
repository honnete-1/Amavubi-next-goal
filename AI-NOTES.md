# AI notes

A running list of what the AI did and what the student did or decided.

## Student decided

- The question: is Rwanda losing because of its attack or its defence, and
  which equal-sized improvement would win more matches?
- To build a website (React app) instead of a PDF writeup.
- The palette (from a photo palette they chose).
- Accepted the dataset proposed by the AI (martj42 international results).
- Training data: every Rwanda match up to 31 Dec 2023.
- Locked test set: every Rwanda match from 1 Jan 2024 on.
- STOP gate 1 (the guess), answered in chat on 2026-12-19, before any
  average was computed. The student first asked the AI to choose; the AI
  declined (the guess must be the student's), and the student then chose:
  **"It could go either way; I'm 50/50."** (50% sure)
- STOP gate 2 (opponent-rating window), answered in chat on 2026-12-19:
  "All teams 2016–2023" (every international match from 2016 to 2023).
- STOP gate 3 (open the locked test set): the student answered "Yes, open it
  now" in chat on 2026-12-19.
- Asked for a story flow, a coach game, real photos and a PES-like animated
  match.

## AI did (Claude, in chat, before coding)

- Suggested project directions and the dataset; counted Rwanda matches
  without looking at results.
- Designed the mockups, fonts and story structure; researched what other
  nations and clubs do; drew a placeholder stadium illustration (not in the
  starter bundle, so the coding agent drew a new one, see below); wrote
  `PROJECT-SPEC.md`.

## AI did (Claude Code, coding agent)

1. Unpacked the starter bundle into the project folder, removed the example
   (`app/flips.json`), ran `npm install` and `node tools/check.mjs`.
2. Downloaded `results.csv` and `goalscorers.csv` from
   github.com/martj42/international_results and confirmed the CC0 licence.
3. Wrote `scripts/prepare_data.py`: keeps Rwanda's matches, splits them by
   date, and prints only row counts (262 training, 23 locked test). No
   scores or averages were shown.
4. After STOP gate 1, wrote `scripts/fit_core.py` → `app/rwanda_fit.json`:
   λ̂ for/against (sample means, the score's peak), standard errors
   √(λ̂/n), goal-count histograms, a by-decade series, the 2010–2023
   robustness fit, the international average goals rate (baseline for the
   test) and Rwanda's training matches for the opponent dossier.
5. After STOP gate 2, wrote `scripts/fit_ratings.py` → `app/team_ratings.json`
   (the 54 CAF teams plus Zanzibar) and `data/team_ratings_all.json` (all 293
   teams, for the test). Maher model fitted by climbing the score one block of
   parameters at a time, L2 penalty 3. The first version (all parameters
   updated at once) had not converged and under-predicted African goals by
   40%; the AI found this with a check and fixed it (now 2.30 predicted vs
   2.27 actual goals per CAF match). Ratings are centred so 0 = average team.
6. Subset the three fonts to Latin and embedded them as `data:` addresses in
   `app/fonts.css` (`scripts/build_fonts.py`; WOFF, 154 KB).
7. Built the React app: `App.tsx` (tabs, shared state), `StoryTab.tsx`
   (hero + six chapters), `CoachTab.tsx` (white dashboard, dossier, editable
   assumptions, print brief), `MatchLabTab.tsx` + `MatchEngine.ts` +
   `PitchView.tsx` (animated match drawn from the model's timeline),
   `MethodTab.tsx` (KaTeX as MathML), `poissonModel.ts`, `groupSim.ts`,
   `assumptions.ts`, `coreNumbers.ts`, `widgets.tsx`, `strings.ts`,
   `theme.ts`, `App.css`, and drew `app/hero_stadium.svg` as a placeholder.
8. Wrote the chapter 5 card text in its own words; the source links in
   `SOURCES.md` are from the AI's memory and are marked for the student to
   check.
9. Tested: the checker passes; a headless test of 300 simulated matches
   confirmed the animation always ends with exactly the model's goals at the
   model's minutes; checked every tab at desktop and phone width for overflow,
   text under 16 px, unlabelled controls and contrast, and fixed what it
   found.
10. Wrote `scripts/open_test.py` (runs only with `--student-approved`, runs
    once, appends the time it was opened here). Before the real run, it was
    tried on a copy of the last 23 *training* matches, written to a scratch
    folder, so the locked file was never read.
11. Drew the thumbnail (`scripts/make_thumbnail.py` → `thumbnail/thumbnail.png`).
12. Drafted `video/VIDEO-SCRIPT.md`.

## Numbers labelled "assumption" in the app

- The training-point effect g (default 0.05 goals a point).
- The five game-plan multipliers.
- The qualifying format (top 2 of 4; "example format; real formats vary").

## Still for the student to do

- Replace the placeholder hero with a real Amavubi match photo (your own or
  freely licensed), save it as `app/amavubi_match.webp`, and credit it.
- Open each chapter 5 link in `SOURCES.md` and confirm it.
- Kinyarwanda (a "Could" item) was not built.

- **Locked test set opened** on 2026-12-19T21:44:10 with `python scripts/open_test.py --student-approved`, after the student approved it in chat.

## Locked test results (written by scripts/open_test.py, 23 matches)

- Score (log10 likelihood, higher is better): opponent model −24.4
  (−1.06 per match), core model −27.1 (−1.18), baseline −28.0 (−1.22).
- W/D/L: actual 8–4–11. Core model predicted 7.3–6.6–9.2 (average gap 7%);
  it predicted more draws than happened.
- Calibration (opponent model, 3 coarse bins): average gap 10 points with no
  clear pattern, so by the rule written into the script before opening it is
  "calibrated". With 23 matches this is rough: the top bin (5 matches)
  won 80% against 57% predicted.
- On the test matches alone, Rwanda scored 0.91 and conceded 1.17 a match;
  +0.3 scored adds 0.86 wins per 10, −0.3 conceded adds 0.61. The answer
  (attack) still holds.
- Was the guess right? The student said "either way, 50/50"; the model says
  attack in 100 of 100 plausible worlds, and the test agrees.

## Submission (2026-12-21)

- The AI wrote the 60-second video script (video/VIDEO-SCRIPT.md). The student
  chose its purpose: helping Rwanda's coaches prepare for the next match. The
  student asked for it to be shorter and simpler, and chose to show 3 things
  in 2 tabs.
- The first website upload was refused because the whole project folder was
  uploaded. The AI made SUBMIT_THIS/app, holding only the 21 website files,
  and checked it with tools/check.mjs. The student uploaded it, and the
  course's check accepted it.
- Thumbnail: the student chose to follow the course template's layout, with
  their own photo and the site's colours. The AI drew it with
  scripts/make_thumbnail_photo.py (thumbnail/thumbnail.png). The earlier
  AI-drawn pitch thumbnail is kept as thumbnail/thumbnail-old-pitch.png.
- Chapter 5 cards: after submitting, the student asked where the card links
  were. The AI opened each source and found three cards said more than their
  sources showed (Japan's 2050 goal, TacticAI's 7,000 corners, and xG beating
  goal difference). The student chose to fix the site. The AI rewrote the
  cards to say only what the sources support, added a source link to each
  card, and rebuilt SUBMIT_THIS/app.
