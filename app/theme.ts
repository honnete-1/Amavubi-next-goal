// Palette (the student's choice, from a photo palette) and type scale.
export const C = {
  navy: '#10255a',
  royal: '#133b87',
  ink: '#090d10',
  pitch: '#3a4f44',
  sage: '#627960',
  lime: '#a5b848',
  chartreuse: '#babd59',
  olive: '#8a9137',
  cornflower: '#6a91c1',
  sky: '#a3bbd7',
  mist: '#c2cfe0',
  paper: '#F3F5EE',
  white: '#ffffff',
  yellow: '#FAD201',
};

export const F = {
  display: "'Big Shoulders Display', 'Arial Narrow', sans-serif",
  body: "'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif",
  mono: "'Martian Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace",
};

/** Recharts text: 16 px minimum, in the body font. */
export const tick = (fill: string) => ({fontSize: 16, fill, fontFamily: F.body});
export const axisLabel = (value: string, fill: string, angle = 0) => ({
  value,
  angle,
  fill,
  fontSize: 16,
  fontFamily: F.body,
  position: angle ? ('insideLeft' as const) : ('insideBottom' as const),
  offset: angle ? 10 : -14,
  style: {textAnchor: 'middle' as const},
});

/** Relative luminance of a hex colour (WCAG). */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Ink or white, whichever has more contrast on this background. */
export const textOn = (bg: string) => (luminance(bg) > 0.18 ? '#090d10' : '#ffffff');

/** Mix two hex colours, t in [0, 1]. */
export function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
