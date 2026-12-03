import { useEffect, useRef, useState } from 'react';
import {
  FLAVOURS,
  PROP_BOXES,
  PROPS_SHEET_H,
  PROPS_SHEET_W,
  PROPS_URL,
  RING_CX,
  RING_CY,
  RING_INNER_R,
  RING_OUTER_R,
  RING_URL,
  COUPE_FILL,
  STEP_DEG,
} from '../data/flavours';
import {
  computeBowlState,
  computeLayoutMetrics,
  easeInOut,
  lerpRgb,
  parseHex,
  type LayoutMetrics,
} from '../utils/carouselMath';

interface HeroCarouselProps {
  activeIdx: number;
  paused: boolean;
  boxCount: number;
  onActiveFlavourChange: (idx: number) => void;
  onOpenIngredients: (idx: number) => void;
  onOpenMenu: () => void;
  onOpenBox: () => void;
}

const FLAVOUR_RGB = FLAVOURS.map((f) => ({
  bg: parseHex(f.bg),
  ink: parseHex(f.ink),
}));

function loadImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
}

export default function HeroCarousel({
  activeIdx,
  paused,
  boxCount,
  onActiveFlavourChange,
  onOpenIngredients,
  onOpenMenu,
  onOpenBox,
}: HeroCarouselProps) {
  const [ready, setReady] = useState(false);
  const [displayedFlavourIdx, setDisplayedFlavourIdx] = useState(activeIdx);

  const heroRef = useRef<HTMLElement | null>(null);
  const ringShadowRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const flavourRef = useRef<HTMLButtonElement | null>(null);
  const bowlRefs = useRef<(HTMLImageElement | null)[]>([]);
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const propRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const metricsRef = useRef<LayoutMetrics>(
    computeLayoutMetrics(
      typeof window !== 'undefined' ? window.innerWidth : 1440,
      typeof window !== 'undefined' ? window.innerHeight : 900,
    ),
  );
  const currentPosRef = useRef(activeIdx);
  const stepRef = useRef(activeIdx);
  const activeIdxRef = useRef(activeIdx);
  const pausedRef = useRef(paused);
  const lastFlavourIdxRef = useRef(activeIdx);
  const lastBgRef = useRef('');
  const lastInkRef = useRef('');
  const phaseStartRef = useRef(0);
  const lastFrameTimeRef = useRef(0);
  const onChangeRef = useRef(onActiveFlavourChange);

  useEffect(() => {
    onChangeRef.current = onActiveFlavourChange;
  }, [onActiveFlavourChange]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) {
      phaseStartRef.current = performance.now();
      lastFrameTimeRef.current = phaseStartRef.current;
    }
  }, [paused]);

  useEffect(() => {
    // Keep external selection synced when returning from 3D Studio
    if (Math.round(currentPosRef.current) % 5 !== activeIdx) {
      stepRef.current = activeIdx;
      currentPosRef.current = activeIdx;
      phaseStartRef.current = performance.now();
      setDisplayedFlavourIdx(activeIdx);
      lastFlavourIdxRef.current = activeIdx;
    }
  }, [activeIdx]);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    motionQuery.addEventListener?.('change', onMotionChange);

    function renderFrame(p: number) {
      currentPosRef.current = p;
      const m = metricsRef.current;
      const { u, D, cx, cy, big, portrait, copyTop } = m;

      if (ringRef.current) {
        ringRef.current.style.transform = `translate(${(cx - D / 2) * u}px, ${(cy - D / 2) * u}px) rotate(${p * STEP_DEG}deg)`;
      }

      const coupeSize = big / COUPE_FILL;
      const shadowSize = 1.12 * big;
      for (let i = 0; i < 5; i++) {
        const b = computeBowlState(i, p, m);
        const img = bowlRefs.current[i];
        const shadow = shadowRefs.current[i];
        if (img) {
          img.style.zIndex = String(b.zIndex);
          img.style.transform = `translate(${(b.x - coupeSize / 2) * u}px, ${(b.y - coupeSize / 2) * u}px) scale(${b.scale}) rotate(${b.rotation}deg)`;
        }
        if (shadow) {
          shadow.style.zIndex = String(b.zIndex - 1);
          shadow.style.transform = `translate(${(b.x - shadowSize / 2) * u}px, ${(b.y - shadowSize / 2 + 0.05 * big * b.scale) * u}px) scale(${b.scale})`;
        }
      }

      const baseIdx = ((Math.floor(p) % 5) + 5) % 5;
      const nextIdx = (baseIdx + 1) % 5;
      const t = p - Math.floor(p);

      const c0 = FLAVOUR_RGB[baseIdx];
      const c1 = FLAVOUR_RGB[nextIdx];
      const bg = t === 0 ? FLAVOURS[baseIdx].bg : lerpRgb(c0.bg, c1.bg, t);
      const ink = t === 0 ? FLAVOURS[baseIdx].ink : lerpRgb(c0.ink, c1.ink, t);

      if (bg !== lastBgRef.current) {
        document.body.style.background = bg;
        document.documentElement.style.setProperty('--bg', bg);
        lastBgRef.current = bg;
      }
      if (ink !== lastInkRef.current) {
        document.documentElement.style.setProperty('--ink', ink);
        lastInkRef.current = ink;
      }

      let showIdx: number;
      let opacity: number;
      let dy: number;
      if (t < 0.5) {
        showIdx = baseIdx;
        opacity = 1 - 2 * t;
        dy = -2 * t * 8 * u;
      } else {
        showIdx = nextIdx;
        opacity = 1 - 2 * (1 - t);
        dy = 2 * (1 - t) * 8 * u;
      }

      if (showIdx !== lastFlavourIdxRef.current) {
        lastFlavourIdxRef.current = showIdx;
        setDisplayedFlavourIdx(showIdx);
        onChangeRef.current(showIdx);
      }

      if (flavourRef.current) {
        flavourRef.current.style.opacity = String(opacity);
        if (portrait) {
          flavourRef.current.style.transform = `translateY(${(copyTop + 30) * u + dy}px)`;
        } else {
          flavourRef.current.style.transform = `translate(${190 * u}px, ${497 * u + dy}px)`;
        }
      }

      if (heroRef.current) {
        heroRef.current.dataset.step = String(showIdx);
      }
      activeIdxRef.current = showIdx;
    }

    function applyStaticLayout() {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const m = computeLayoutMetrics(W, H);
      metricsRef.current = m;
      const { u, portrait, D, cx, cy, big, copyTop, titleTop, titleTargetW, stageH, props } = m;

      document.body.classList.toggle('portrait', portrait);
      const root = document.documentElement;
      root.style.setProperty('--u', `${u}px`);
      root.style.setProperty('--hs', `${stageH}`);
      root.style.setProperty('--copy-top', `${copyTop}`);
      root.style.setProperty('--title-top', `${titleTop}`);

      const ringPx = D * u;
      const k = D / (2 * RING_OUTER_R);
      const ri = (D / 2) * (RING_INNER_R / RING_OUTER_R) * u;
      const ro = (D / 2) * u;

      if (ringRef.current) {
        ringRef.current.style.width = `${ringPx}px`;
        ringRef.current.style.height = `${ringPx}px`;
        ringRef.current.style.backgroundImage = `url("${RING_URL}")`;
        ringRef.current.style.backgroundSize = `${1024 * k * u}px ${1024 * k * u}px`;
        ringRef.current.style.backgroundPosition = `${(D / 2 - RING_CX * k) * u}px ${(D / 2 - RING_CY * k) * u}px`;
        const maskValue = `radial-gradient(circle closest-side, transparent ${ri - 1}px, #000 ${ri + 0.5}px, #000 ${ro - 1.5}px, transparent ${ro}px)`;
        ringRef.current.style.maskImage = maskValue;
        ringRef.current.style.webkitMaskImage = maskValue;
      }

      if (ringShadowRef.current) {
        ringShadowRef.current.style.width = `${ringPx}px`;
        ringShadowRef.current.style.height = `${ringPx}px`;
        ringShadowRef.current.style.transform = `translate(${(cx - D / 2) * u}px, ${(cy - D / 2 + 10) * u}px)`;
        ringShadowRef.current.style.background = `radial-gradient(circle closest-side, transparent ${ri - 10 * u}px, rgba(25,12,45,.16) ${ri + 6 * u}px, rgba(25,12,45,.16) ${ro - 4 * u}px, transparent ${ro + 14 * u}px)`;
      }

      const coupeSizePx = (big / COUPE_FILL) * u;
      const shadowSizePx = 1.12 * big * u;
      for (let i = 0; i < 5; i++) {
        const bowl = bowlRefs.current[i];
        const shadow = shadowRefs.current[i];
        if (bowl) {
          bowl.style.width = `${coupeSizePx}px`;
          bowl.style.height = `${coupeSizePx}px`;
        }
        if (shadow) {
          shadow.style.width = `${shadowSizePx}px`;
          shadow.style.height = `${shadowSizePx}px`;
        }
      }

      for (const key of Object.keys(PROP_BOXES)) {
        const [boxX, boxY, boxW, boxH] = PROP_BOXES[key];
        const [px, py, pw, rot] = props[key];
        const s = pw / boxW;
        const el = propRefs.current[key];
        if (el) {
          el.style.width = `${pw * u}px`;
          el.style.height = `${boxH * s * u}px`;
          el.style.backgroundImage = `url("${PROPS_URL}")`;
          el.style.backgroundSize = `${PROPS_SHEET_W * s * u}px ${PROPS_SHEET_H * s * u}px`;
          el.style.backgroundPosition = `${-boxX * s * u}px ${-boxY * s * u}px`;
          el.style.transform = `translate(${px * u}px, ${py * u}px) rotate(${rot}deg)`;
        }
      }

      if (titleRef.current) {
        titleRef.current.style.fontSize = '100px';
        const measuredWidth = titleRef.current.getBoundingClientRect().width;
        if (measuredWidth > 0) {
          const fittedPx = (100 * (titleTargetW * u)) / measuredWidth;
          titleRef.current.style.fontSize = `${fittedPx}px`;
        }
      }

      renderFrame(currentPosRef.current);
    }

    function tick(now: number) {
      if (cancelled) return;
      if (pausedRef.current) {
        lastFrameTimeRef.current = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (!phaseStartRef.current) {
        phaseStartRef.current = now;
        lastFrameTimeRef.current = now;
      }

      const gap = now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;
      if (gap > 250) {
        phaseStartRef.current += gap;
      }

      const holdMs = reducedMotion ? 3000 : 1400;
      const turnMs = reducedMotion ? 1 : 500;
      const cycleMs = holdMs + turnMs;

      let e = now - phaseStartRef.current;
      if (e >= cycleMs) {
        const stepsPassed = Math.floor(e / cycleMs);
        stepRef.current = (stepRef.current + stepsPassed) % 5;
        phaseStartRef.current += stepsPassed * cycleMs;
        e = now - phaseStartRef.current;
      }

      const p =
        e < holdMs
          ? stepRef.current
          : stepRef.current + (reducedMotion ? 1 : easeInOut((e - holdMs) / turnMs));

      renderFrame(p);
      rafId = requestAnimationFrame(tick);
    }

    async function init() {
      const preload = Promise.all([
        ...FLAVOURS.map((f) => loadImage(f.bowlUrl)),
        loadImage(RING_URL),
        loadImage(PROPS_URL),
        document.fonts.ready,
      ]);
      // Safety cap in case external font/CDN stalls in offline test environments
      await Promise.race([preload, new Promise((r) => setTimeout(r, 3500))]);
      if (cancelled) return;

      applyStaticLayout();
      window.addEventListener('resize', applyStaticLayout);

      rafId = requestAnimationFrame(() => {
        if (cancelled) return;
        setReady(true);
        rafId = requestAnimationFrame((now) => {
          if (cancelled) return;
          phaseStartRef.current = now;
          lastFrameTimeRef.current = now;
          rafId = requestAnimationFrame(tick);
        });
      });
    }

    init();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', applyStaticLayout);
      motionQuery.removeEventListener?.('change', onMotionChange);
      document.body.classList.remove('portrait');
    };
  }, []);

  const currentFlavour = FLAVOURS[displayedFlavourIdx];
  const [line1, line2] = currentFlavour.label.split(' / ');

  return (
    <main
      className={`hero ${ready ? 'ready' : ''}`}
      id="hero"
      ref={heroRef}
      aria-label="Gelato Lab"
      data-step={displayedFlavourIdx}
    >
      <div className="waves" />
      <div className="stage" id="stage">
        <div className="ring-shadow" id="ringShadow" ref={ringShadowRef} />
        <div className="ring" id="ring" ref={ringRef} />
        <h1 className="title" id="title" ref={titleRef}>
          GELATO LAB
        </h1>

        {FLAVOURS.map((f, i) => (
          <div key={f.id}>
            <div
              className="coupe-shadow"
              ref={(el) => {
                shadowRefs.current[i] = el;
              }}
            />
            <img
              className="coupe"
              src={f.bowlUrl}
              crossOrigin="anonymous"
              alt=""
              decoding="async"
              ref={(el) => {
                bowlRefs.current[i] = el;
              }}
            />
          </div>
        ))}

        {Object.keys(PROP_BOXES).map((key) => (
          <div
            key={key}
            className="prop"
            ref={(el) => {
              propRefs.current[key] = el;
            }}
          />
        ))}

        <div className="eyebrow">ARTISAN</div>
        <button
          className="flavour"
          id="flavour"
          ref={flavourRef}
          type="button"
          aria-haspopup="dialog"
          aria-controls="ingredientsModal"
          aria-expanded={paused}
          title="View ingredients & allergens"
          onClick={() => {
            stepRef.current = activeIdxRef.current;
            onOpenIngredients(activeIdxRef.current);
          }}
        >
          {line1} /
          <br />
          {line2}
        </button>
        <button className="buy" type="button" onClick={onOpenBox}>
          BUY NOW
        </button>
      </div>
      <div className="vignette" />
      <button
        className="nav-btn nav-menu"
        type="button"
        aria-label="Open menu"
        onClick={onOpenMenu}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <button
        className="nav-btn nav-cart"
        type="button"
        aria-label="Tasting Box Cart"
        onClick={onOpenBox}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 4h2.2l2.1 10.2a1.6 1.6 0 0 0 1.6 1.3h7.9a1.6 1.6 0 0 0 1.6-1.2L20 8H6.2" />
          <circle cx="9.5" cy="19.5" r="1.3" />
          <circle cx="17" cy="19.5" r="1.3" />
        </svg>
        {boxCount > 0 && <span className="nav-cart-badge">{boxCount}</span>}
      </button>
    </main>
  );
}
