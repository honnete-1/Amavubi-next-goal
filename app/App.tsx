// Amavubi: The Next Goal. One page with four tabs; switching tabs is state.
import {useEffect, useRef, useState, KeyboardEvent} from 'react';
import './fonts.css';
import './App.css';
import StoryTab from './StoryTab';
import CoachTab from './CoachTab';
import MatchLabTab from './MatchLabTab';
import MethodTab from './MethodTab';
import {S} from './strings';
import {Assumptions, DEFAULT_ASSUMPTIONS, Training} from './assumptions';
import {DEFAULT_DOSSIER, DEFAULT_GROUP} from './coreNumbers';
import {REPORT} from './testReport';

type Tab = 'story' | 'coach' | 'lab' | 'method';
const TABS: Tab[] = ['story', 'coach', 'lab', 'method'];

export default function App() {
  const [tab, setTab] = useState<Tab>('story');
  const [training, setTraining] = useState<Training>({attack: 4, defence: 4, setPieces: 2});
  const [group, setGroup] = useState<string[]>(DEFAULT_GROUP);
  const [assumptions, setAssumptions] = useState<Assumptions>(DEFAULT_ASSUMPTIONS);
  const [opponent, setOpponent] = useState(DEFAULT_DOSSIER);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
  }, [tab]);

  const goTo = (t: Tab) => setTab(t);

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') j = (i + TABS.length - 1) % TABS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = TABS.length - 1;
    if (j >= 0) {
      e.preventDefault();
      setTab(TABS[j]);
      tabRefs.current[j]?.focus();
    }
  };

  return (
    <div className="am-root">
      <a className="am-skip" href="#am-main">
        Skip to content
      </a>
      <nav className="am-topbar" aria-label="Sections">
        <div className="am-brand">
          {S.brand[0]} <span>· {S.brand[1]}</span>
        </div>
        <div className="am-tabs" role="tablist" aria-label="Sections of the site">
          {TABS.map((t, i) => (
            <button
              key={t}
              ref={el => (tabRefs.current[i] = el)}
              id={`tab-${t}`}
              role="tab"
              type="button"
              className="am-tab"
              aria-selected={tab === t}
              aria-controls="am-main"
              tabIndex={tab === t ? 0 : -1}
              onClick={() => setTab(t)}
              onKeyDown={e => onTabKey(e, i)}
            >
              {S.tabs[t]}
            </button>
          ))}
        </div>
      </nav>
      <main id="am-main" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={-1}>
        {tab === 'story' && (
          <StoryTab
            training={training}
            setTraining={setTraining}
            group={group}
            setGroup={setGroup}
            g={assumptions.g}
            qualifyTop={assumptions.qualifyTop}
            goTo={goTo}
            report={REPORT}
          />
        )}
        {tab === 'coach' && (
          <CoachTab
            training={training}
            setTraining={setTraining}
            group={group}
            setGroup={setGroup}
            assumptions={assumptions}
            setAssumptions={setAssumptions}
            opponent={opponent}
            setOpponent={setOpponent}
            openLab={() => goTo('lab')}
          />
        )}
        {tab === 'lab' && <MatchLabTab opponent={opponent} setOpponent={setOpponent} assumptions={assumptions} training={training} />}
        {tab === 'method' && <MethodTab report={REPORT} />}
      </main>
      <footer className="am-footer">
        <p>
          {S.footer.data.replace(' martj42/international_results on GitHub (CC0).', ' ')}
          <a href="https://github.com/martj42/international_results">martj42/international_results on GitHub</a> (CC0).
        </p>
        <p>{S.footer.fonts}</p>
        <p>{S.footer.photo}</p>
        <p style={{marginBottom: 0}}>{S.footer.ai}</p>
      </footer>
    </div>
  );
}
