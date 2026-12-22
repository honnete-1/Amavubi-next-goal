// The SVG pitch. Units are metres (viewBox 105 × 68). Player and ball
// positions are written straight to the SVG through refs, so React does not
// re-render 22 players 60 times a second.
import {forwardRef, useImperativeHandle, useRef} from 'react';
import {MatchEngine, PITCH} from './MatchEngine';
import {C} from './theme';

export interface PitchHandle {
  draw: (e: MatchEngine) => void;
}

const LINE = {fill: 'none', stroke: '#F3F5EE', strokeWidth: 0.25, opacity: 0.85};

export default forwardRef<PitchHandle, {label: string}>(function PitchView({label}, ref) {
  const playerRefs = useRef<(SVGGElement | null)[]>([]);
  const ballRef = useRef<SVGGElement | null>(null);
  const shadowRef = useRef<SVGEllipseElement | null>(null);

  useImperativeHandle(ref, () => ({
    draw(e: MatchEngine) {
      e.players.forEach((p, i) => {
        const g = playerRefs.current[i];
        if (g) g.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
      });
      if (ballRef.current) ballRef.current.setAttribute('transform', `translate(${e.ball.x.toFixed(2)} ${e.ball.y.toFixed(2)})`);
      if (shadowRef.current) {
        shadowRef.current.setAttribute('cx', (e.ball.x + 0.35).toFixed(2));
        shadowRef.current.setAttribute('cy', (e.ball.y + 0.45).toFixed(2));
      }
    },
  }));

  const stripes = Array.from({length: 10}, (_, i) => (
    <rect key={i} x={i * 10.5} y={0} width={10.5} height={PITCH.h} fill={i % 2 ? C.sage : '#5a7158'} />
  ));

  // 22 fixed slots: Rwanda 0-10, opponent 11-21 (shirt numbers set by the engine order)
  const rw = [1, 2, 4, 5, 3, 6, 8, 10, 7, 9, 11];
  const op = [1, 2, 5, 4, 3, 7, 6, 8, 11, 9, 10];

  return (
    <svg className="am-pitch-svg" viewBox="-3 -2 111 72" role="img" aria-label={label}>
      <title>{label}</title>
      <g aria-hidden="true">
        {stripes}
        <rect x={0} y={0} width={PITCH.w} height={PITCH.h} {...LINE} />
        <line x1={52.5} y1={0} x2={52.5} y2={68} {...LINE} />
        <circle cx={52.5} cy={34} r={9.15} {...LINE} />
        <circle cx={52.5} cy={34} r={0.4} fill="#F3F5EE" />
        {[0, 1].map(s => {
          const x = s === 0 ? 0 : PITCH.w;
          const d = s === 0 ? 1 : -1;
          return (
            <g key={s}>
              <rect x={s === 0 ? 0 : PITCH.w - 16.5} y={13.84} width={16.5} height={40.32} {...LINE} />
              <rect x={s === 0 ? 0 : PITCH.w - 5.5} y={24.84} width={5.5} height={18.32} {...LINE} />
              <circle cx={x + d * 11} cy={34} r={0.35} fill="#F3F5EE" />
              <path d={`M ${x + d * 16.5} 26.7 A 9.15 9.15 0 0 ${s === 0 ? 1 : 0} ${x + d * 16.5} 41.3`} {...LINE} />
              <rect x={s === 0 ? -2 : PITCH.w} y={30.34} width={2} height={7.32} fill="rgba(243,245,238,0.25)" stroke="#F3F5EE" strokeWidth={0.25} />
            </g>
          );
        })}
        <ellipse ref={shadowRef} cx={52.85} cy={34.45} rx={0.7} ry={0.4} fill="rgba(9,13,16,0.45)" />
        {[...rw, ...op].map((num, i) => {
          const rwanda = i < 11;
          const keeper = num === 1;
          const fill = rwanda ? (keeper ? C.lime : C.royal) : keeper ? C.yellow : '#ffffff';
          const ring = rwanda ? C.lime : C.ink;
          const text = rwanda ? (keeper ? C.ink : '#ffffff') : C.ink;
          return (
            <g key={i} ref={el => (playerRefs.current[i] = el)} transform="translate(-10 -10)">
              <circle r={2.2} fill={fill} stroke={ring} strokeWidth={0.45} />
              <text y={0.8} textAnchor="middle" fontSize={2.3} fontWeight={700} fill={text} fontFamily="'Instrument Sans', system-ui, sans-serif">
                {num}
              </text>
            </g>
          );
        })}
        <g ref={ballRef} transform="translate(52.5 34)">
          <circle r={0.75} fill="#ffffff" stroke={C.ink} strokeWidth={0.25} />
        </g>
      </g>
    </svg>
  );
});
