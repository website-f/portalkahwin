/**
 * Painterly botanical illustration kit for the `custom` engine.
 *
 * Original, hand-built SVG flowers (peony, garden rose, hydrangea, buds, leaves,
 * baby's breath) shaded with layered gradients and an optional watercolour edge
 * filter, composed into bouquets, cascades, crescents and meadow borders — plus
 * two illustrated scenes (a mosque skyline and a kampung house). Nothing here is
 * traced from or copied out of third-party artwork.
 *
 * Motion (CSS only, compositor-friendly):
 *  - every flower "blooms" in, staggered, once the cover is revealed;
 *  - each flower then breathes/turns on its own slow cycle, each bouquet sways;
 *  - scene mist drifts, windows glint, palms move in the breeze.
 * `prefers-reduced-motion` turns all of it off (see the CSS in ornaments.tsx).
 */
import type { CSSProperties, ReactNode } from 'react';

// ---------------------------------------------------------------------------
//  Colour helpers
// ---------------------------------------------------------------------------
function rgb(hex: string): [number, number, number] | null {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
}
export function tint(color: string, target: string, t: number): string {
    const a = rgb(color);
    const b = rgb(target);
    if (!a || !b) return color;
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const W = '#ffffff';
const K = '#000000';

/** Deterministic pseudo-random (so a design always draws the same bouquet). */
function rnd(seed: number): () => number {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// ---------------------------------------------------------------------------
//  Shared <defs>: one gradient set per flower colour + leaf + paint filter
// ---------------------------------------------------------------------------
export function FloraDefs({ uid, flowers, leaf, gold }: { uid: string; flowers: string[]; leaf: string; gold: string }) {
    return (
        <defs>
            {flowers.map((c, i) => (
                <g key={i}>
                    {/* petal: pale heart → full colour → deeper rim */}
                    <radialGradient id={`${uid}-f${i}`} cx="0.5" cy="1" r="1.05">
                        <stop offset="0" stopColor={tint(c, K, 0.18)} />
                        <stop offset="0.45" stopColor={c} />
                        <stop offset="1" stopColor={tint(c, W, 0.55)} />
                    </radialGradient>
                    <radialGradient id={`${uid}-h${i}`} cx="0.5" cy="0.5" r="0.6">
                        <stop offset="0" stopColor={tint(c, K, 0.3)} />
                        <stop offset="0.6" stopColor={tint(c, K, 0.08)} />
                        <stop offset="1" stopColor={c} />
                    </radialGradient>
                </g>
            ))}
            <linearGradient id={`${uid}-leaf`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={tint(leaf, W, 0.32)} />
                <stop offset="0.55" stopColor={leaf} />
                <stop offset="1" stopColor={tint(leaf, K, 0.28)} />
            </linearGradient>
            <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={tint(gold, W, 0.5)} />
                <stop offset="0.4" stopColor={gold} />
                <stop offset="0.7" stopColor={tint(gold, K, 0.25)} />
                <stop offset="1" stopColor={tint(gold, W, 0.3)} />
            </linearGradient>
            {/* watercolour edge: a little displacement + softening, like pigment on paper */}
            <filter id={`${uid}-paint`} x="-10%" y="-10%" width="120%" height="120%">
                <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
                <feGaussianBlur stdDeviation="0.35" />
            </filter>
        </defs>
    );
}

// ---------------------------------------------------------------------------
//  Flowers (each centred at 0,0; `r` = outer radius)
// ---------------------------------------------------------------------------
/** A soft petal with a notched, ruffled tip; base at the origin, pointing up. */
function petal(w: number, h: number): string {
    return `M0 0 C ${-w} ${-h * 0.22} ${-w * 1.08} ${-h * 0.8} ${-w * 0.46} ${-h}`
        + ` C ${-w * 0.22} ${-h * 1.06} ${-w * 0.06} ${-h * 0.93} 0 ${-h * 0.97}`
        + ` C ${w * 0.06} ${-h * 0.93} ${w * 0.22} ${-h * 1.06} ${w * 0.46} ${-h}`
        + ` C ${w * 1.08} ${-h * 0.8} ${w} ${-h * 0.22} 0 0 Z`;
}

/** One petal with optional highlight; `w`/`h` already jittered by the caller. */
function Petal({ w, h, rot, fill, rim, hi, dx = 0, dy = 0 }: { w: number; h: number; rot: number; fill: string; rim: string; hi: string; dx?: number; dy?: number }) {
    return (
        <g transform={`translate(${dx.toFixed(1)} ${dy.toFixed(1)}) rotate(${rot.toFixed(1)})`}>
            <path d={petal(w, h)} fill={fill} stroke={rim} strokeWidth={0.7} />
            <path d={`M${-w * 0.25} ${-h * 0.9} Q 0 ${-h * 0.98} ${w * 0.3} ${-h * 0.88}`} fill="none" stroke={hi} strokeWidth={1.1} strokeLinecap="round" />
        </g>
    );
}

/**
 * A full peony seen at three-quarters: an open back ring, a cup of upright inner
 * petals, a front lip folding toward the viewer, and a ruffled heart. Every petal
 * is jittered from a seed so no two blooms are identical.
 */
export function Peony({ r, ci, uid, color, seed = 1 }: { r: number; ci: number; uid: string; color: string; seed?: number }) {
    const R = rnd(seed * 97 + Math.round(r));
    const j = (v: number, amt: number) => v * (1 + (R() - 0.5) * amt);
    const f = `url(#${uid}-f${ci})`;
    const deep = `url(#${uid}-h${ci})`;
    const rim = tint(color, W, 0.5) + 'aa';
    const hi = tint(color, W, 0.7) + 'aa';
    const back = Array.from({ length: 10 }, (_, i) => <Petal key={`b${i}`} w={j(r * 0.5, 0.25)} h={j(r, 0.14)} rot={i * 36 + (R() - 0.5) * 14} fill={f} rim={rim} hi={hi} />);
    const mid = Array.from({ length: 8 }, (_, i) => <Petal key={`m${i}`} w={j(r * 0.42, 0.25)} h={j(r * 0.76, 0.16)} rot={i * 45 + 20 + (R() - 0.5) * 16} fill={f} rim={rim} hi={hi} />);
    // upright cup: petals rising from just below centre, fanned across the upper half
    const cup = Array.from({ length: 7 }, (_, i) => <Petal key={`c${i}`} w={j(r * 0.34, 0.2)} h={j(r * 0.62, 0.15)} rot={-60 + i * 20 + (R() - 0.5) * 8} dy={r * 0.16} fill={deep} rim={rim} hi={hi} />);
    // front lip: shorter petals folding down toward the viewer
    const lip = Array.from({ length: 5 }, (_, i) => <Petal key={`l${i}`} w={j(r * 0.36, 0.2)} h={j(r * 0.42, 0.15)} rot={140 + i * 20 + (R() - 0.5) * 8} dy={-r * 0.02} fill={f} rim={rim} hi={hi} />);
    const ruffle = Array.from({ length: 6 }, (_, i) => <Petal key={`r${i}`} w={j(r * 0.18, 0.3)} h={j(r * 0.3, 0.2)} rot={-75 + i * 30} dy={r * 0.1} fill={deep} rim={rim} hi={hi} />);
    return (
        <g transform={`rotate(${((R() - 0.5) * 30).toFixed(1)}) scale(1 0.88)`}>
            {back}{mid}{cup}
            <ellipse cx={0} cy={r * 0.02} rx={r * 0.2} ry={r * 0.12} fill={tint(color, K, 0.35)} opacity={0.55} />
            {ruffle}
            {[0, 1, 2, 3, 4, 5, 6].map((k) => (
                <circle key={k} cx={(R() - 0.5) * r * 0.26} cy={(R() - 0.5) * r * 0.12 - r * 0.02} r={r * 0.028} fill="#f2cf6e" />
            ))}
            {lip}
        </g>
    );
}

/** A garden rose at three-quarters: open outer petals, a tight cup and a rolled heart. */
export function Rose({ r, ci, uid, color, seed = 1 }: { r: number; ci: number; uid: string; color: string; seed?: number }) {
    const R = rnd(seed * 53 + Math.round(r) * 7);
    const j = (v: number, amt: number) => v * (1 + (R() - 0.5) * amt);
    const f = `url(#${uid}-f${ci})`;
    const deep = `url(#${uid}-h${ci})`;
    const rim = tint(color, W, 0.45) + 'aa';
    const hi = tint(color, W, 0.65) + 'aa';
    const dark = tint(color, K, 0.3);
    const outer = Array.from({ length: 6 }, (_, i) => <Petal key={`o${i}`} w={j(r * 0.66, 0.2)} h={j(r, 0.12)} rot={i * 60 + (R() - 0.5) * 18} fill={f} rim={rim} hi={hi} />);
    const cup = Array.from({ length: 5 }, (_, i) => <Petal key={`c${i}`} w={j(r * 0.5, 0.15)} h={j(r * 0.66, 0.12)} rot={-56 + i * 28} dy={r * 0.2} fill={deep} rim={rim} hi={hi} />);
    const lip = Array.from({ length: 3 }, (_, i) => <Petal key={`l${i}`} w={j(r * 0.5, 0.15)} h={j(r * 0.4, 0.15)} rot={155 + i * 25} fill={f} rim={rim} hi={hi} />);
    return (
        <g transform={`rotate(${((R() - 0.5) * 36).toFixed(1)}) scale(1 0.9)`}>
            {outer}{cup}
            <path d={`M${-r * 0.24} ${r * 0.02} C ${-r * 0.26} ${-r * 0.24} ${r * 0.24} ${-r * 0.28} ${r * 0.24} 0 C ${r * 0.24} ${r * 0.18} ${-r * 0.08} ${r * 0.2} ${-r * 0.1} ${r * 0.02} C ${-r * 0.1} ${-r * 0.12} ${r * 0.1} ${-r * 0.12} ${r * 0.08} ${r * 0.01}`}
                fill="none" stroke={dark} strokeWidth={r * 0.04} strokeLinecap="round" opacity={0.65} />
            {lip}
        </g>
    );
}

export function Hydrangea({ r, ci, uid, color, seed }: { r: number; ci: number; uid: string; color: string; seed: number }) {
    const R = rnd(seed);
    const florets: ReactNode[] = [];
    for (let i = 0; i < 22; i++) {
        const a = R() * Math.PI * 2;
        const d = Math.sqrt(R()) * r * 0.78;
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d;
        const s = r * (0.17 + R() * 0.06);
        const c = i % 3 === 0 ? tint(color, W, 0.35) : i % 3 === 1 ? color : tint(color, K, 0.1);
        florets.push(
            <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(R() * 90).toFixed(0)})`}>
                {[0, 90, 180, 270].map((p) => (
                    <ellipse key={p} cx={0} cy={-s * 0.55} rx={s * 0.42} ry={s * 0.58} fill={c} stroke={tint(color, K, 0.25) + '55'} strokeWidth={0.4} transform={`rotate(${p})`} />
                ))}
                <circle r={s * 0.16} fill={tint(color, K, 0.35)} />
            </g>,
        );
    }
    return <g><circle r={r * 0.85} fill={`url(#${uid}-h${ci})`} opacity={0.5} />{florets}</g>;
}

export function Bud({ r, ci, uid, color, leaf }: { r: number; ci: number; uid: string; color: string; leaf: string }) {
    return (
        <g>
            <path d={`M0 0 C ${-r * 0.7} ${-r * 0.4} ${-r * 0.5} ${-r * 1.5} 0 ${-r * 1.9} C ${r * 0.5} ${-r * 1.5} ${r * 0.7} ${-r * 0.4} 0 0 Z`} fill={`url(#${uid}-f${ci})`} stroke={tint(color, K, 0.3) + '66'} strokeWidth={0.6} />
            <path d={`M0 0 C ${-r * 0.6} ${-r * 0.2} ${-r * 0.7} ${-r * 0.8} ${-r * 0.35} ${-r * 1.1} C ${-r * 0.2} ${-r * 0.6} ${-r * 0.1} ${-r * 0.3} 0 0 Z M0 0 C ${r * 0.6} ${-r * 0.2} ${r * 0.7} ${-r * 0.8} ${r * 0.35} ${-r * 1.1} C ${r * 0.2} ${-r * 0.6} ${r * 0.1} ${-r * 0.3} 0 0 Z`} fill={`url(#${uid}-leaf)`} />
            <path d={`M0 0 L0 ${r * 1.6}`} stroke={leaf} strokeWidth={1.2} />
        </g>
    );
}

export function Leaf({ len, uid, leaf }: { len: number; uid: string; leaf: string }) {
    const w = len * 0.2;
    return (
        <g>
            <path d={`M0 0 C ${len * 0.25} ${-w * 1.3} ${len * 0.72} ${-w * 1.1} ${len} 0 C ${len * 0.72} ${w * 1.1} ${len * 0.25} ${w * 1.3} 0 0 Z`} fill={`url(#${uid}-leaf)`} stroke={tint(leaf, K, 0.3) + '55'} strokeWidth={0.6} />
            <path d={`M${len * 0.04} 0 Q ${len * 0.5} ${-w * 0.12} ${len * 0.94} 0`} fill="none" stroke={tint(leaf, W, 0.45)} strokeWidth={0.8} opacity={0.8} />
            {[0.25, 0.45, 0.65].map((t) => (
                <path key={t} d={`M${len * t} 0 l ${len * 0.12} ${-w * 0.7} M${len * t} 0 l ${len * 0.12} ${w * 0.7}`} stroke={tint(leaf, W, 0.35)} strokeWidth={0.5} opacity={0.6} />
            ))}
        </g>
    );
}

/** Baby's breath — a fine spray of tiny white blooms. */
export function Filler({ s, seed, color }: { s: number; seed: number; color: string }) {
    const R = rnd(seed);
    const stems: ReactNode[] = [];
    for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (R() - 0.5) * 1.8;
        const l = s * (0.5 + R() * 0.5);
        const x = Math.cos(a) * l;
        const y = Math.sin(a) * l;
        stems.push(
            <g key={i}>
                <path d={`M0 0 Q ${x * 0.4} ${y * 0.6} ${x} ${y}`} stroke="#8a9a7a" strokeWidth={0.6} fill="none" />
                {[0, 1, 2].map((k) => <circle key={k} cx={x + (R() - 0.5) * 6} cy={y + (R() - 0.5) * 6} r={1.6 + R() * 1.2} fill={color} stroke="#d8d0c0" strokeWidth={0.3} />)}
            </g>,
        );
    }
    return <g>{stems}</g>;
}

// ---------------------------------------------------------------------------
//  Arrangements
// ---------------------------------------------------------------------------
type Item =
    | { t: 'peony' | 'rose' | 'hydrangea'; x: number; y: number; r: number; c: number }
    | { t: 'bud'; x: number; y: number; r: number; c: number; rot: number }
    | { t: 'leaf'; x: number; y: number; len: number; rot: number }
    | { t: 'filler'; x: number; y: number; s: number; rot: number };

/** Corner bouquet, anchored at the top-left of a 320×320 box, bleeding off the edge. */
const CORNER: Item[] = [
    { t: 'leaf', x: 40, y: 120, len: 120, rot: 95 }, { t: 'leaf', x: 120, y: 30, len: 125, rot: -8 },
    { t: 'leaf', x: 120, y: 120, len: 105, rot: 42 }, { t: 'leaf', x: 175, y: 60, len: 95, rot: -28 },
    { t: 'leaf', x: 60, y: 190, len: 95, rot: 108 }, { t: 'leaf', x: 200, y: 20, len: 85, rot: 4 },
    { t: 'leaf', x: 20, y: 230, len: 80, rot: 84 }, { t: 'leaf', x: 160, y: 150, len: 80, rot: 30 },
    { t: 'filler', x: 205, y: 130, s: 46, rot: 40 }, { t: 'filler', x: 125, y: 205, s: 44, rot: 130 },
    { t: 'filler', x: 240, y: 50, s: 36, rot: 70 },
    { t: 'bud', x: 245, y: 95, r: 11, c: 1, rot: 60 }, { t: 'bud', x: 105, y: 245, r: 11, c: 0, rot: 160 },
    { t: 'bud', x: 268, y: 40, r: 9, c: 2, rot: 80 },
    { t: 'hydrangea', x: 188, y: 34, r: 34, c: 2 },
    { t: 'rose', x: 34, y: 186, r: 34, c: 1 },
    { t: 'peony', x: 62, y: 62, r: 64, c: 0 },
    { t: 'rose', x: 152, y: 98, r: 42, c: 1 },
    { t: 'peony', x: 92, y: 150, r: 40, c: 2 },
    { t: 'rose', x: 200, y: 160, r: 22, c: 0 },
];

/** Cascade across the top of a 400×200 box, with trailing stems. */
const CASCADE: Item[] = [
    ...[20, 90, 160, 240, 310, 380].map((x, i): Item => ({ t: 'leaf', x, y: 18, len: 70 + (i % 2) * 20, rot: 70 + (i % 3) * 18 })),
    ...[50, 130, 200, 270, 350].map((x, i): Item => ({ t: 'leaf', x, y: 22, len: 62, rot: 110 - (i % 2) * 30 })),
    { t: 'filler', x: 110, y: 40, s: 36, rot: 180 }, { t: 'filler', x: 300, y: 40, s: 36, rot: 180 },
    { t: 'bud', x: 60, y: 110, r: 9, c: 1, rot: 180 }, { t: 'bud', x: 350, y: 112, r: 9, c: 1, rot: 180 },
    { t: 'bud', x: 205, y: 120, r: 10, c: 0, rot: 180 },
    { t: 'hydrangea', x: 150, y: 22, r: 28, c: 2 }, { t: 'hydrangea', x: 262, y: 20, r: 26, c: 2 },
    { t: 'rose', x: 30, y: 24, r: 32, c: 1 }, { t: 'rose', x: 372, y: 26, r: 30, c: 1 },
    { t: 'peony', x: 92, y: 30, r: 40, c: 0 }, { t: 'peony', x: 318, y: 30, r: 38, c: 0 },
    { t: 'rose', x: 205, y: 34, r: 34, c: 0 },
];

/** Crescent of blooms hugging the lower-left of a centre point (300×300 box). */
function crescent(): Item[] {
    const out: Item[] = [];
    const cx = 150;
    const cy = 150;
    const R = 128;
    for (let i = 0; i <= 14; i++) {
        const a = ((100 + i * 10) * Math.PI) / 180;
        const x = cx + Math.cos(a) * R;
        const y = cy + Math.sin(a) * R;
        out.push({ t: 'leaf', x, y, len: 46, rot: (100 + i * 10) + (i % 2 ? 70 : -70) });
    }
    out.push({ t: 'filler', x: cx + Math.cos(2.4) * R, y: cy + Math.sin(2.4) * R, s: 30, rot: 120 });
    const blooms: [number, Item['t'], number, number][] = [[120, 'rose', 17, 1], [144, 'peony', 26, 0], [168, 'hydrangea', 17, 2], [192, 'rose', 20, 1], [212, 'peony', 18, 0]];
    blooms.forEach(([deg, t, r, c]) => {
        const a = (deg * Math.PI) / 180;
        out.push({ t: t as 'rose', x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, r, c });
    });
    // small echo at the upper right
    [[-40, 'rose', 13, 1], [-22, 'peony', 16, 0]].forEach(([deg, t, r, c]) => {
        const a = ((deg as number) * Math.PI) / 180;
        out.push({ t: 'leaf', x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, len: 34, rot: (deg as number) - 60 });
        out.push({ t: t as 'rose', x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, r: r as number, c: c as number });
    });
    return out;
}
const CRESCENT = crescent();

/** A low meadow border along the bottom of a 400×140 box. */
const MEADOW: Item[] = [
    ...[0, 50, 100, 150, 200, 250, 300, 350, 400].map((x, i): Item => ({ t: 'leaf', x, y: 140, len: 60 + (i % 3) * 14, rot: -60 - (i % 4) * 18 })),
    { t: 'filler', x: 80, y: 120, s: 40, rot: 0 }, { t: 'filler', x: 330, y: 118, s: 40, rot: 0 },
    { t: 'bud', x: 130, y: 120, r: 9, c: 1, rot: -10 }, { t: 'bud', x: 280, y: 118, r: 9, c: 0, rot: 15 },
    { t: 'rose', x: 30, y: 116, r: 28, c: 1 }, { t: 'peony', x: 370, y: 112, r: 34, c: 0 },
    { t: 'hydrangea', x: 200, y: 124, r: 24, c: 2 },
];

export type Arrangement = 'corner' | 'cascade' | 'crescent' | 'meadow';
const ARRANGEMENTS: Record<Arrangement, { items: Item[]; vb: string }> = {
    corner: { items: CORNER, vb: '-24 -24 320 320' },
    cascade: { items: CASCADE, vb: '0 -10 400 170' },
    crescent: { items: CRESCENT, vb: '0 0 300 300' },
    meadow: { items: MEADOW, vb: '0 40 400 120' },
};

/**
 * Render one arrangement as an <svg>. `animate` adds the staggered bloom-in and
 * the per-flower breathing; `paint` adds the watercolour edge.
 */
export function Arrangement({ kind, uid, flowers, leaf, gold, animate, paint, style, seed = 7 }: {
    kind: Arrangement; uid: string; flowers: string[]; leaf: string; gold: string; animate: boolean; paint: boolean;
    style?: CSSProperties; seed?: number;
}) {
    const { items, vb } = ARRANGEMENTS[kind];
    const fc = (c: number) => flowers[c % flowers.length];
    let bloomIdx = 0;
    const body = items.map((it, i) => {
        if (it.t === 'leaf') {
            return (
                <g key={i} transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}>
                    <g className={animate ? 'pkf-leaf' : undefined} style={animate ? { animationDelay: `${(i % 7) * 0.08}s` } : undefined}>
                        <Leaf len={it.len} uid={uid} leaf={leaf} />
                    </g>
                </g>
            );
        }
        if (it.t === 'filler') {
            return <g key={i} transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}><Filler s={it.s} seed={seed + i} color="#fffdf8" /></g>;
        }
        const k = bloomIdx++;
        const anim = animate ? { className: 'pkf-bloom', style: { animationDelay: `${0.25 + k * 0.16}s, ${1.6 + k * 0.16}s`, animationDuration: `1.3s, ${7 + (k % 4) * 1.7}s` } } : {};
        const inner =
            it.t === 'peony' ? <Peony r={it.r} ci={it.c % flowers.length} uid={uid} color={fc(it.c)} seed={seed + i} />
                : it.t === 'rose' ? <Rose r={it.r} ci={it.c % flowers.length} uid={uid} color={fc(it.c)} seed={seed + i} />
                    : it.t === 'hydrangea' ? <Hydrangea r={it.r} ci={it.c % flowers.length} uid={uid} color={fc(it.c)} seed={seed * 31 + i} />
                        : <g transform={`rotate(${it.t === 'bud' ? it.rot : 0})`}><Bud r={it.r} ci={it.c % flowers.length} uid={uid} color={fc(it.c)} leaf={leaf} /></g>;
        return (
            <g key={i} transform={`translate(${it.x} ${it.y})`}>
                <g {...anim}>{inner}</g>
            </g>
        );
    });
    return (
        <svg viewBox={vb} style={{ overflow: 'visible', display: 'block', ...style }} aria-hidden="true">
            <FloraDefs uid={uid} flowers={flowers} leaf={leaf} gold={gold} />
            <g filter={paint ? `url(#${uid}-paint)` : undefined}>{body}</g>
        </svg>
    );
}

// ---------------------------------------------------------------------------
//  Scenes
// ---------------------------------------------------------------------------
function Palm({ x, y, h, color, flip }: { x: number; y: number; h: number; color: string; flip?: boolean }) {
    const fronds = [-150, -120, -90, -60, -30, -170, -10].map((a, i) => {
        const r = (a * Math.PI) / 180;
        const l = h * (0.42 + (i % 3) * 0.06);
        const ex = Math.cos(r) * l;
        const ey = Math.sin(r) * l;
        return <path key={i} d={`M0 0 Q ${ex * 0.5} ${ey * 0.5 - l * 0.25} ${ex} ${ey + l * 0.2}`} stroke={color} strokeWidth={h * 0.035} fill="none" strokeLinecap="round" />;
    });
    return (
        <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`}>
            <path d={`M0 0 Q ${h * 0.12} ${-h * 0.5} ${h * 0.05} ${-h}`} stroke={color} strokeWidth={h * 0.05} fill="none" strokeLinecap="round" />
            <g transform={`translate(${h * 0.05} ${-h})`}>
                <g className="pkf-palm">{fronds}</g>
            </g>
        </g>
    );
}

/** A mosque skyline at dusk: hills, domes & minarets, palms and drifting mist (400×220). */
export function MasjidScene({ uid, gold, ink, mist }: { uid: string; gold: string; ink: string; mist: string }) {
    const far = tint(ink, mist, 0.62);
    const mid = tint(ink, mist, 0.35);
    return (
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
            <defs>
                <linearGradient id={`${uid}-dome`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor={tint(gold, W, 0.55)} /><stop offset="0.5" stopColor={gold} /><stop offset="1" stopColor={tint(gold, K, 0.3)} />
                </linearGradient>
                <linearGradient id={`${uid}-wall`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={tint(mid, W, 0.25)} /><stop offset="1" stopColor={mid} />
                </linearGradient>
                <linearGradient id={`${uid}-mist`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={mist} stopOpacity="0" /><stop offset="1" stopColor={mist} stopOpacity="0.95" />
                </linearGradient>
            </defs>
            <path d="M0 150 C 60 118 110 128 160 110 C 220 92 280 122 330 104 C 360 94 384 100 400 96 L400 220 L0 220 Z" fill={far} opacity="0.7" />
            {/* minarets */}
            {[[118, 70], [282, 70]].map(([x, top], i) => (
                <g key={i}>
                    <rect x={x - 6} y={top} width="12" height={190 - top} fill={`url(#${uid}-wall)`} />
                    <rect x={x - 8} y={top + 28} width="16" height="4" fill={`url(#${uid}-dome)`} />
                    <path d={`M${x - 7} ${top} Q ${x} ${top - 22} ${x + 7} ${top} Z`} fill={`url(#${uid}-dome)`} />
                    <path d={`M${x} ${top - 16} L${x} ${top - 28}`} stroke={gold} strokeWidth="1.2" />
                    <rect className="pkf-glint" style={{ animationDelay: `${i * 1.3}s` }} x={x - 2} y={top + 44} width="4" height="8" rx="2" fill={tint(gold, W, 0.5)} />
                </g>
            ))}
            {/* prayer hall */}
            <rect x="140" y="128" width="120" height="62" fill={`url(#${uid}-wall)`} />
            {[160, 186, 214, 240].map((x, i) => (
                <path key={x} className="pkf-glint" style={{ animationDelay: `${0.4 + i * 0.7}s` }} d={`M${x - 6} 186 L${x - 6} 158 Q ${x} 148 ${x + 6} 158 L${x + 6} 186 Z`} fill={tint(gold, W, 0.45)} opacity="0.85" />
            ))}
            {/* domes */}
            <path d="M156 128 C 156 104 176 96 200 74 C 224 96 244 104 244 128 Z" fill={`url(#${uid}-dome)`} />
            <path d="M200 74 L200 58" stroke={gold} strokeWidth="1.6" />
            <path d="M196 56 A 5 5 0 1 0 204 52 A 4 4 0 1 1 196 56 Z" fill={gold} />
            <path d="M140 128 C 140 116 150 110 156 104 C 162 110 170 116 170 128 Z" fill={`url(#${uid}-dome)`} />
            <path d="M230 128 C 230 116 238 110 244 104 C 250 110 260 116 260 128 Z" fill={`url(#${uid}-dome)`} />
            <Palm x={40} y={200} h={110} color={mid} />
            <Palm x={78} y={206} h={80} color={tint(mid, ink, 0.4)} />
            <Palm x={362} y={202} h={106} color={mid} flip />
            <path d="M0 186 C 80 176 140 196 200 188 C 270 180 330 196 400 186 L400 220 L0 220 Z" fill={tint(ink, mist, 0.2)} />
            <g className="pkf-mist"><rect x="-60" y="150" width="520" height="70" fill={`url(#${uid}-mist)`} /></g>
        </svg>
    );
}

/** A kampung house on stilts between coconut palms and hills (400×220). */
export function KampungScene({ uid, gold, ink, mist }: { uid: string; gold: string; ink: string; mist: string }) {
    const far = tint(ink, mist, 0.6);
    const wood = tint(ink, '#8a5a30', 0.35);
    return (
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
            <defs>
                <linearGradient id={`${uid}-roof`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={tint(wood, K, 0.35)} /><stop offset="1" stopColor={wood} />
                </linearGradient>
                <linearGradient id={`${uid}-kmist`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={mist} stopOpacity="0" /><stop offset="1" stopColor={mist} stopOpacity="0.95" />
                </linearGradient>
            </defs>
            <path d="M0 140 C 70 100 130 120 190 98 C 250 80 320 116 400 92 L400 220 L0 220 Z" fill={far} opacity="0.7" />
            {/* stilts */}
            {[150, 176, 204, 232, 258].map((x) => <rect key={x} x={x} y="160" width="5" height="34" fill={tint(wood, K, 0.3)} />)}
            {/* body + verandah */}
            <rect x="142" y="120" width="126" height="42" fill={wood} />
            {[156, 182, 208, 234].map((x, i) => (
                <rect key={x} className="pkf-glint" style={{ animationDelay: `${i * 0.8}s` }} x={x} y="130" width="14" height="20" rx="2" fill={tint(gold, W, 0.4)} opacity="0.9" />
            ))}
            <rect x="136" y="158" width="138" height="5" fill={tint(wood, K, 0.2)} />
            {/* tall Malay roof with crossed gable tips (silang gunting) */}
            <path d="M128 124 L205 66 L282 124 Z" fill={`url(#${uid}-roof)`} />
            <path d="M176 88 L205 66 L234 88" fill="none" stroke={gold} strokeWidth="2" />
            <path d="M198 62 L212 74 M212 62 L198 74" stroke={gold} strokeWidth="2" strokeLinecap="round" />
            <path d="M196 124 L196 102 L214 102 L214 124" fill={tint(gold, W, 0.2)} opacity="0.7" />
            {/* steps */}
            <path d="M268 160 L292 194" stroke={tint(wood, K, 0.3)} strokeWidth="4" />
            <Palm x={60} y={204} h={120} color={tint(ink, mist, 0.3)} />
            <Palm x={100} y={208} h={86} color={tint(ink, mist, 0.15)} />
            <Palm x={346} y={204} h={116} color={tint(ink, mist, 0.3)} flip />
            <path d="M0 192 C 90 182 160 200 220 194 C 290 186 340 200 400 190 L400 220 L0 220 Z" fill={tint(ink, mist, 0.1)} />
            <g className="pkf-mist"><rect x="-60" y="160" width="520" height="60" fill={`url(#${uid}-kmist)`} /></g>
        </svg>
    );
}

/** Keyframes for the flora/scene motion (merged into the ornament stylesheet). */
export const FLORA_CSS = `
@keyframes pkf-bloom { 0% { transform: scale(0) rotate(-40deg); opacity: 0 } 70% { transform: scale(1.06) rotate(4deg); opacity: 1 } 100% { transform: scale(1) rotate(0); opacity: 1 } }
@keyframes pkf-breathe { 0%,100% { transform: scale(1) rotate(0) } 50% { transform: scale(1.035) rotate(3deg) } }
@keyframes pkf-leaf { 0% { transform: scaleX(0); opacity: 0 } 100% { transform: scaleX(1); opacity: 1 } }
@keyframes pkf-palm { 0%,100% { transform: rotate(-3deg) } 50% { transform: rotate(3deg) } }
@keyframes pkf-mist { 0%,100% { transform: translateX(-24px) } 50% { transform: translateX(24px) } }
@keyframes pkf-glint { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
@keyframes pkf-fly { from { offset-distance: 0% } to { offset-distance: 100% } }
@keyframes pkf-wing { 0%,100% { transform: scaleX(1) } 50% { transform: scaleX(.35) } }
.pkf-bloom { transform-box: fill-box; transform-origin: center; opacity: 0; }
.pko-drawn .pkf-bloom { animation-name: pkf-bloom, pkf-breathe; animation-timing-function: cubic-bezier(.22,1,.36,1), ease-in-out; animation-iteration-count: 1, infinite; animation-fill-mode: both, none; }
.pkf-static .pkf-bloom { opacity: 1; }
.pkf-leaf { transform-box: fill-box; transform-origin: left center; }
.pko-drawn .pkf-leaf { animation: pkf-leaf 1.1s cubic-bezier(.22,1,.36,1) both; }
.pkf-palm { transform-box: fill-box; transform-origin: center bottom; animation: pkf-palm 6s ease-in-out infinite; }
.pkf-mist { animation: pkf-mist 14s ease-in-out infinite; }
.pkf-glint { animation: pkf-glint 3.2s ease-in-out infinite; }
.pkf-flyer { position: absolute; left: 0; top: 0; offset-rotate: auto 90deg; animation: pkf-fly 16s linear infinite; }
.pkf-flyer svg g.w { transform-box: fill-box; transform-origin: right center; animation: pkf-wing .45s ease-in-out infinite; }
.pkf-flyer svg g.w2 { transform-box: fill-box; transform-origin: left center; animation: pkf-wing .45s ease-in-out infinite; }
`;
