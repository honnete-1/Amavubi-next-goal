// All long-form text for the site, in English. (A Kinyarwanda version is a
// "Could" item; if it is added, every line must be checked by the student.)

export const S = {
  brand: ['Amavubi', 'The Next Goal'],
  tabs: {story: 'Story', coach: 'Coach', lab: 'Match Lab', method: 'Method'},
  hero: {
    kicker: 'Probability for AI · Final project',
    title: ['Amavubi:', 'The next', 'goal'],
    sub: "A story in six chapters about Rwanda's national team, a probability model, and one question: should training time go to attack or defence?",
    cta: 'Skip to the coach game',
    credit: 'Illustration: placeholder drawing (no real photo yet)',
  },
  ch1: {
    label: 'The problem',
    title: 'Close games, too few wins',
    body: "Rwanda's national team, the Amavubi (\"the wasps\"), has played international football since 1976. Most of its matches are tight: few goals at either end. But tight matches still end in more defeats than wins. Here is the record the model learns from.",
  },
  ch2: {
    label: 'The model',
    title: 'Goals arrive like rain',
    story:
      'The story: in every match, goals for Rwanda arrive at random, one at a time, at a steady average rate. So the number Rwanda scores is a Poisson random variable with rate λ_for. The number it concedes is another, independent Poisson random variable with rate λ_against. Those two rates are the parameters.',
    find: "How we find them: the score (log₁₀ likelihood of every training match) is highest when each rate equals the average number of goals. Drag the slider to try other values and watch the score fall away from the peak.",
    check:
      'Checking the story: the bars are what the model predicts; the dots are what actually happened. If the dots sit on the bars, the story fits.',
  },
  ch3: {
    label: 'The question',
    title: 'Same effort. Which end of the pitch?',
    body: 'Suppose coaches can make one end of the pitch better by the same amount: either Rwanda scores 0.3 more goals a match, or it concedes 0.3 fewer. Under the Poisson model, those are not worth the same number of wins.',
  },
  ch4: {
    label: 'Coach mode',
    title: 'You are the coach',
    body: 'You have 10 training points. Spend them on attack, defence or set pieces, then pick a qualifying group. The app plays the whole group 5,000 times with the opponent model and tells you how often Rwanda finishes in the qualifying places.',
  },
  ch5: {
    label: 'What the world does',
    title: 'Small nations, smart bets',
    body: 'Other countries and clubs have found cheap, clever ways to get better. Each card ends with what it could mean for Rwanda.',
  },
  ch6: {
    label: 'How sure are we',
    title: 'How sure are we?',
  },
  ignores: [
    'Who scores, and when goals come during a match.',
    'Injuries, suspensions and which players were available.',
    'Opponent strength (the core model treats every opponent as average; only the Match Lab and group use the opponent model).',
    'Any link between goals for and goals against within a match (the two counts are assumed independent).',
    'Changes over time: one rate for 47 years of football.',
  ],
  changeMind: [
    'If the locked test set (2024 on) showed the current team concedes far more than it scores, defence could become the better bet.',
    'If the gap between the two improvements were inside the plausible-worlds noise, the honest answer would be "either".',
    'If a model with opponent strength gave the opposite answer.',
  ],
  cards: [
    {who: 'Morocco', title: 'A national academy', color: '#a5b848',
      body: 'Morocco opened a national football academy around 2010. Several of its graduates were in the squad that reached the 2022 World Cup semi-final.',
      rw: 'one elite academy and one national playing style, from under-13s to the senior team.',
      link: 'https://en.wikipedia.org/wiki/Mohammed_VI_Football_Academy', linkText: 'Wikipedia: Mohammed VI Football Academy'},
    {who: 'Brentford', title: 'Set-piece specialists', color: '#6a91c1',
      body: 'A club praised for its use of data science, with a set-piece coach on its staff who works on corners and free kicks.',
      rw: 'a set-piece coach may be the cheapest source of goals there is.',
      link: 'https://en.wikipedia.org/wiki/Brentford_F.C.', linkText: 'Wikipedia: Brentford F.C.'},
    {who: 'Liverpool · Google DeepMind', title: 'AI for corners', color: '#FAD201',
      body: "TacticAI suggests how to set up for corner kicks. Liverpool's experts preferred its suggestions to the real set-ups 90% of the time.",
      rw: 'film every corner now, so the data exists later.',
      link: 'https://deepmind.google/discover/blog/tacticai-ai-assistant-for-football-tactics/', linkText: 'Google DeepMind: TacticAI'},
    {who: 'Grassroots clubs', title: 'One AI camera', color: '#a3bbd7',
      body: 'A single camera with built-in AI can now record the whole pitch and follow the action, with no camera crew.',
      rw: 'one camera per league ground, with the footage shared with scouts.',
      link: 'https://www.veo.com/', linkText: 'Veo'},
    {who: 'Japan', title: 'A long-term dream', color: '#8a9137',
      body: 'In 2005 the Japan Football Association published a declaration of its long-term dream for Japanese football.',
      rw: 'a long plan that outlives any single coach.',
      link: 'https://www.jfa.jp/eng/about_jfa/dream/', linkText: 'JFA Declaration 2005'},
    {who: 'Every data team', title: 'Expected goals (xG)', color: '#babd59',
      body: 'xG gives each shot a probability of becoming a goal. Analysts now report it beside the real score.',
      rw: 'judge the team by the chances it makes, not only by results.',
      link: 'https://en.wikipedia.org/wiki/Expected_goals', linkText: 'Wikipedia: Expected goals'},
  ],
  footer: {
    data: 'Data: International football results, martj42/international_results on GitHub (CC0).',
    fonts: 'Fonts: Big Shoulders Display, Instrument Sans and Martian Mono, under the SIL Open Font License.',
    photo: 'Hero image: placeholder illustration drawn for this project.',
    ai: 'AI use: see the submission form.',
  },
};
