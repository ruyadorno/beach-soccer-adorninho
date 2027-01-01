/** Seven-segment digits drawn as SVG polygons, with dim ghost segments behind the lit ones. */
const SEGS: Readonly<Record<string, string>> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abfgcd',
  '-': 'g',
  ' ': '',
};

const H = 100; // digit height in SVG units
const W = H * 0.54;
const T = H * 0.135;
const G = H * 0.022;
const SLANT = 0.1;
const STEP = W + H * 0.2;
const NS = 'http://www.w3.org/2000/svg';

function segmentPoints(x: number): Record<string, string> {
  const P = (px: number, py: number): string => `${(x + px + (H - py) * SLANT).toFixed(2)},${py.toFixed(2)}`;
  const hz = (yc: number): string => {
    const xa = T / 2 + G;
    const xb = W - T / 2 - G;
    return [P(xa, yc), P(xa + T / 2, yc - T / 2), P(xb - T / 2, yc - T / 2), P(xb, yc), P(xb - T / 2, yc + T / 2), P(xa + T / 2, yc + T / 2)].join(' ');
  };
  const vt = (xc: number, ya: number, yb: number): string => {
    const a = ya + G;
    const b = yb - G;
    return [P(xc, a), P(xc + T / 2, a + T / 2), P(xc + T / 2, b - T / 2), P(xc, b), P(xc - T / 2, b - T / 2), P(xc - T / 2, a + T / 2)].join(' ');
  };
  return {
    a: hz(T / 2),
    g: hz(H / 2),
    d: hz(H - T / 2),
    f: vt(T / 2, T / 2, H / 2),
    b: vt(W - T / 2, T / 2, H / 2),
    e: vt(T / 2, H / 2, H - T / 2),
    c: vt(W - T / 2, H / 2, H - T / 2),
  };
}

/** Which segments are lit for a character. Exported for tests. */
export function litSegments(ch: string): string {
  return SEGS[ch] ?? '';
}

export class SevenSeg {
  private readonly digits: Map<string, SVGPolygonElement>[] = [];
  private text = '';

  constructor(
    private readonly svg: SVGSVGElement,
    private readonly length: number,
    /** A clock's two dots, after this many digits. */
    colon?: number,
    /** The digits it has while the text is short. It grows up to `length` for a longer one. */
    private readonly least = length,
  ) {
    for (let i = 0; i < length; i++) {
      const map = new Map<string, SVGPolygonElement>();
      for (const [name, points] of Object.entries(segmentPoints(i * STEP))) {
        const poly = document.createElementNS(NS, 'polygon');
        poly.setAttribute('points', points);
        svg.appendChild(poly);
        map.set(name, poly);
      }
      this.digits.push(map);
    }
    if (colon !== undefined) {
      for (const y of [32, 68]) {
        const dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('cx', String(colon * STEP - H * 0.06 + (H - y) * SLANT));
        dot.setAttribute('cy', String(y));
        dot.setAttribute('r', '6.5');
        dot.classList.add('on');
        svg.appendChild(dot);
      }
    }
    this.fit(least);
  }

  /** Takes the room of this many digits, and hides the others. */
  private fit(n: number): void {
    const width = STEP * n - H * 0.2 + H * SLANT;
    this.svg.setAttribute('viewBox', `0 0 ${width.toFixed(2)} ${H}`);
    this.svg.style.aspectRatio = `${width} / ${H}`;
    this.digits.forEach((d, i) => d.forEach((poly) => (poly.style.display = i < n ? '' : 'none')));
  }

  /** Shows text right-aligned. Characters the display cannot draw show as blanks. */
  set(text: string): void {
    const n = Math.min(this.length, Math.max(this.least, text.length));
    const t = text.slice(-n).padStart(n, ' ');
    if (t === this.text) return;
    if (n !== this.text.length) this.fit(n);
    this.text = t;
    for (let i = 0; i < n; i++) {
      const lit = litSegments(t[i]!);
      for (const [name, poly] of this.digits[i]!) poly.classList.toggle('on', lit.includes(name));
    }
  }
}
