import { BAND, STEP_DEG } from '../data/flavours';

export interface LayoutMetrics {
  portrait: boolean;
  u: number;
  stageW: number;
  stageH: number;
  R: number;
  big: number;
  small: number;
  bowlY: number;
  cx: number;
  cy: number;
  D: number;
  copyTop: number;
  titleTop: number;
  titleTargetW: number;
  props: Record<string, [number, number, number, number]>;
}

export interface BowlState {
  diff: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  zIndex: number;
}

export function createBezierEase(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDerivX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  return function ease(x: number): number {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return sampleY(t);
      const d = sampleDerivX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 12; i++) {
      const xt = sampleX(t);
      if (Math.abs(xt - x) < 1e-6) break;
      if (x > xt) lo = t;
      else hi = t;
      t = 0.5 * (lo + hi);
    }
    return sampleY(t);
  };
}

export const easeInOut = createBezierEase(0.42, 0, 0.58, 1);

export function parseHex(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function lerpRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
): string {
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

export function computeLayoutMetrics(W: number, H: number): LayoutMetrics {
  const portrait = W / H < 0.9;
  let u: number;
  let stageW: number;
  let stageH: number;
  let R: number;
  let big: number;
  let small: number;
  let bowlY: number;
  let copyTop: number;
  let titleTop: number;
  let titleTargetW: number;

  if (portrait) {
    u = Math.min(W / 390, H / 760);
    stageW = 390;
    stageH = H / u;
    R = 222;
    big = 262;
    small = 158;
    const stackH = big + 22 + 138 + 20 + 50;
    const top = 82;
    const avail = stageH - 70 - top;
    bowlY = top + Math.max(0, (avail - stackH) * 0.45) + big / 2;
    copyTop = bowlY + big / 2 + 22;
    titleTop = copyTop + 158;
    titleTargetW = 350;
  } else {
    u = H < 560 ? Math.min(W / 1440, H / 770) : Math.min(W / 1440, H / 900);
    stageW = 1440;
    stageH = 900;
    R = 430;
    big = 470;
    small = 292;
    bowlY = 418;
    copyTop = 455;
    titleTop = 632;
    titleTargetW = 1062;
  }

  const cx = stageW / 2;
  const cy = bowlY - R;
  const D = (2 * R) / BAND;

  const props: Record<string, [number, number, number, number]> = portrait
    ? (() => {
        const c = bowlY;
        const t = Math.max(titleTop, stageH - 170);
        return {
          cone: [-50, c + 150, 104, -14],
          rasp: [-26, c + 250, 70, 0],
          blue: [312, c + 170, 96, 0],
          spoonL: [-44, t + 62, 150, 0],
          spoonR: [284, t + 62, 150, 0],
        };
      })()
    : {
        cone: [-34, 168, 190, -14],
        rasp: [34, 340, 118, 0],
        blue: [1238, 360, 168, 0],
        spoonL: [86, 760, 210, 0],
        spoonR: [1146, 760, 210, 0],
      };

  return {
    portrait,
    u,
    stageW,
    stageH,
    R,
    big,
    small,
    bowlY,
    cx,
    cy,
    D,
    copyTop,
    titleTop,
    titleTargetW,
    props,
  };
}

export function computeBowlState(i: number, p: number, m: LayoutMetrics): BowlState {
  let diff = (((i - p) % 5) + 5) % 5;
  if (diff >= 2.5) diff -= 5;
  const angleDeg = 90 - diff * STEP_DEG;
  const angleRad = (angleDeg * Math.PI) / 180;
  const x = m.cx + m.R * Math.cos(angleRad);
  const y = m.cy + m.R * Math.sin(angleRad);
  const ad = Math.abs(diff);
  const ratio = m.small / m.big;
  const scale = ad <= 1 ? 1 + (ratio - 1) * ad : ratio - (ad - 1) * 0.08;
  const rotation = (p - i) * STEP_DEG;
  const zIndex = 4 + Math.round(100 - ad * 20);
  return { diff, x, y, scale, rotation, zIndex };
}
