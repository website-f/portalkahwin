/**
 * Rich cover ornaments for the no-code (`custom`) engine.
 *
 * Every piece here is original inline SVG drawn for Portal Kahwin — watercolour
 * ink washes, gold line-art, songket bands, geometric star tiles, hanging
 * botanicals — so a design can carry the look of a painted e-invite without
 * shipping any third-party artwork.
 *
 * Motion is CSS-only (transform / opacity / stroke-dashoffset), so it stays on
 * the compositor and costs nothing on a low-spec phone. It is switched off for
 * `prefers-reduced-motion`, and line-art "draws itself" only once the cover
 * has actually been revealed (`faded` false), so a guest sees it happen.
 */
import { useId } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Arrangement, MasjidScene, KampungScene, FLORA_CSS, tint } from './flora';
import { url as assetUrl } from '../../lib/base';

export const ORNAMENT_STYLES = [
    'inkWash', 'goldRing', 'lineFloral', 'goldArch', 'songket', 'islamicStar',
    'eucalyptus', 'pampas', 'garland', 'baroque', 'wreath',
    'bouquetCorners', 'floralCascade', 'floralCrescent', 'masjidScene', 'kampungScene', 'butterflyFlight',
    'artCorners', 'artFrame', 'artCascade', 'artWreath', 'artBorder',
] as const;
export type OrnamentStyle = (typeof ORNAMENT_STYLES)[number];

export function isOrnament(style: string): style is OrnamentStyle {
    return (ORNAMENT_STYLES as readonly string[]).includes(style);
}

export type SectionFrameKind = 'none' | 'corners' | 'double' | 'floral' | 'art';
export type TextureKind = 'none' | 'paper' | 'linen' | 'grain';

// ---------------------------------------------------------------------------
//  Colour helpers (kept local so this file has no engine dependency)
// ---------------------------------------------------------------------------
function hexRgb(hex: string): [number, number, number] | null {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
/** Blend `color` toward `target` by t (0..1). Non-hex input is returned as-is. */
export function shade(color: string, target: string, t: number): string {
    const a = hexRgb(color);
    const b = hexRgb(target);
    if (!a || !b) return color;
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
function alpha(color: string, a: number): string {
    const c = hexRgb(color);
    return c ? `rgba(${c[0]},${c[1]},${c[2]},${a})` : color;
}

// ---------------------------------------------------------------------------
//  Shared keyframes (injected once per ornament; identical text dedupes fine)
// ---------------------------------------------------------------------------
const CSS = `
@keyframes pko-sway { 0%,100% { transform: rotate(-2.4deg) } 50% { transform: rotate(2.4deg) } }
@keyframes pko-sway-s { 0%,100% { transform: rotate(-1deg) } 50% { transform: rotate(1deg) } }
@keyframes pko-breathe { 0%,100% { transform: scale(1); opacity: .9 } 50% { transform: scale(1.06); opacity: 1 } }
@keyframes pko-drift { 0%,100% { transform: translate(0,0) } 50% { transform: translate(7px,-9px) } }
@keyframes pko-spin { to { transform: rotate(360deg) } }
@keyframes pko-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-5px) } }
@keyframes pko-glint { 0%,100% { opacity: .25 } 50% { opacity: 1 } }
@keyframes pko-flap { 0%,100% { transform: scaleX(1) } 50% { transform: scaleX(.55) } }
@keyframes pko-sheen { 0% { transform: translateX(-130%) skewX(-18deg) } 55%,100% { transform: translateX(260%) skewX(-18deg) } }
@keyframes pko-draw { from { stroke-dashoffset: 1 } to { stroke-dashoffset: 0 } }
@keyframes pko-in { from { opacity: 0; transform: scale(.94) } to { opacity: 1; transform: scale(1) } }
.pko-sway { animation: pko-sway 7s ease-in-out infinite; }
.pko-sway-s { animation: pko-sway-s 9s ease-in-out infinite; }
.pko-breathe { animation: pko-breathe 9s ease-in-out infinite; }
.pko-drift { animation: pko-drift 12s ease-in-out infinite; }
.pko-spin { animation: pko-spin 80s linear infinite; transform-box: fill-box; transform-origin: center; }
.pko-bob { animation: pko-bob 5s ease-in-out infinite; }
.pko-glint { animation: pko-glint 2.8s ease-in-out infinite; }
.pko-flap { animation: pko-flap .9s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.pko-in { animation: pko-in 1.4s cubic-bezier(.22,1,.36,1) both; }
.pko-line { stroke-dasharray: 1; stroke-dashoffset: 1; }
.pko-drawn .pko-line { animation: pko-draw 2.8s cubic-bezier(.65,0,.35,1) forwards; }
.pko-drawn .pko-line.d2 { animation-delay: .5s; }
.pko-drawn .pko-line.d3 { animation-delay: 1s; }
.pko-sway, .pko-sway-s, .pko-breathe, .pko-drift, .pko-bob, .pko-spin-h { will-change: transform; }
.pko-spin-h { animation: pko-spin 80s linear infinite; }
@media (prefers-reduced-motion: reduce) {
  .pko-root *, .pko-root { animation: none !important; }
  .pko-root .pko-line { stroke-dashoffset: 0; }
}
/* Thumbnails & settled previews: one still frame, nothing ticking. */
.pko-still, .pko-still * { animation: none !important; will-change: auto !important; }
.pko-still .pko-line { stroke-dashoffset: 0; }
.pko-still .pkf-bloom, .pko-still .pkf-leaf { opacity: 1; transform: none; }
.pko-still .pkf-flyer { offset-distance: 42%; }
`;

const abs = (s: CSSProperties): CSSProperties => ({ position: 'absolute', pointerEvents: 'none', ...s });

/** A metallic gradient derived from one ink — gold stays gold, silver stays silver. */
function Metal({ id, color }: { id: string; color: string }) {
    return (
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={shade(color, '#ffffff', 0.45)} />
            <stop offset="0.35" stopColor={color} />
            <stop offset="0.6" stopColor={shade(color, '#000000', 0.28)} />
            <stop offset="0.85" stopColor={shade(color, '#ffffff', 0.3)} />
            <stop offset="1" stopColor={color} />
        </linearGradient>
    );
}

// ---------------------------------------------------------------------------
//  Small reusable motifs (line-art rose, leaf, butterfly, blossom)
// ---------------------------------------------------------------------------
function LineRose({ x, y, s, stroke, w = 1.1 }: { x: number; y: number; s: number; stroke: string; w?: number }) {
    return (
        <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={stroke} strokeWidth={w / s} strokeLinecap="round" strokeLinejoin="round">
            <path className="pko-line" pathLength={1} d="M0 0 c3 -2 6 1 4 4 c-3 4 -10 2 -10 -4 c0 -7 9 -10 15 -6 c7 5 5 16 -4 19 c-10 3 -20 -4 -19 -14 c1 -11 13 -18 23 -13" />
            <path className="pko-line d2" pathLength={1} d="M-19 -5 c-6 11 0 25 15 26 c13 1 23 -9 22 -21" />
            <path className="pko-line d2" pathLength={1} d="M-15 -16 c7 -9 21 -10 29 -1" />
            <path className="pko-line d3" pathLength={1} d="M13 18 c10 1 18 9 21 19 c-11 0 -18 -7 -21 -19 z M16 21 l15 13" />
            <path className="pko-line d3" pathLength={1} d="M-17 13 c-10 4 -16 12 -16 23 c10 -2 16 -10 16 -23 z M-18 17 l-11 15" />
        </g>
    );
}

function LineLeaf({ x, y, r, s, stroke, w = 1 }: { x: number; y: number; r: number; s: number; stroke: string; w?: number }) {
    return (
        <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} fill="none" stroke={stroke} strokeWidth={w / s} strokeLinecap="round">
            <path className="pko-line d2" pathLength={1} d="M0 0 C 8 -10 26 -10 34 0 C 26 10 8 10 0 0 Z" />
            <path className="pko-line d3" pathLength={1} d="M2 0 L30 0 M10 0 l5 -4 M18 0 l5 -4 M10 0 l5 4 M18 0 l5 4" />
        </g>
    );
}

function Butterfly({ x, y, s, fill, stroke, delay = 0 }: { x: number; y: number; s: number; fill: string; stroke: string; delay?: number }) {
    const wing = 'M0 -1 C -3 -14 -16 -24 -24 -18 C -30 -12 -24 -2 0 -1 Z M0 1 C -10 2 -20 8 -17 15 C -14 21 -5 14 0 1 Z';
    return (
        <g transform={`translate(${x} ${y}) scale(${s})`}>
            <g className="pko-bob" style={{ animationDelay: `${delay}s` }}>
                <g className="pko-flap" style={{ animationDelay: `${delay}s` }}>
                    <path d={wing} fill={fill} stroke={stroke} strokeWidth={0.8 / s} />
                    <path d={wing} transform="scale(-1 1)" fill={fill} stroke={stroke} strokeWidth={0.8 / s} />
                </g>
                <path d="M0 -6 L0 9 M0 -6 c-2 -5 -5 -7 -7 -8 M0 -6 c2 -5 5 -7 7 -8" fill="none" stroke={stroke} strokeWidth={1 / s} strokeLinecap="round" />
            </g>
        </g>
    );
}

/** Five-petal blossom (filled) — used in garlands, wreaths and wisteria. */
function Blossom({ x, y, r, fill, centre }: { x: number; y: number; r: number; fill: string; centre: string }) {
    return (
        <g transform={`translate(${x} ${y})`}>
            {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} cx={0} cy={-r * 0.62} rx={r * 0.46} ry={r * 0.62} fill={fill} transform={`rotate(${a})`} />
            ))}
            <circle r={r * 0.3} fill={centre} />
        </g>
    );
}

// ---------------------------------------------------------------------------
//  The ornaments
// ---------------------------------------------------------------------------
interface OrnProps { color: string; color2: string; uid: string; flowers: string[]; leaf: string; ink: string; mist: string; paint: boolean; art: string }

/** Alcohol-ink / watercolour washes with gold veins — top-right & bottom-left. */
function InkWash({ color, color2, uid }: OrnProps) {
    const c1 = color2;
    const c2 = shade(color2, '#ffffff', 0.35);
    const c3 = shade(color2, color, 0.35);
    const panel = (flip: boolean) => (
        <div className="pko-breathe" style={abs({ width: 'min(92%, 500px)', aspectRatio: '1', ...(flip ? { left: '-6%', bottom: '-4%' } : { right: '-6%', top: '-4%' }), transformOrigin: flip ? 'left bottom' : 'right top' })}>
            <svg viewBox="0 0 300 300" width="100%" height="100%" style={flip ? { transform: 'rotate(180deg)' } : undefined}>
                <defs>
                    <filter id={`${uid}-wc`} x="-25%" y="-25%" width="150%" height="150%">
                        <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="3" seed={flip ? 7 : 3} />
                        <feDisplacementMap in="SourceGraphic" scale="52" />
                        <feGaussianBlur stdDeviation="5" />
                    </filter>
                    {[['a', c1], ['b', c2], ['c', c3]].map(([k, c]) => (
                        <radialGradient key={k} id={`${uid}-${k}`}>
                            <stop offset="0" stopColor={c} stopOpacity="1" />
                            <stop offset="0.6" stopColor={c} stopOpacity="0.7" />
                            <stop offset="1" stopColor={c} stopOpacity="0" />
                        </radialGradient>
                    ))}
                    <Metal id={`${uid}-m`} color={color} />
                </defs>
                <g filter={`url(#${uid}-wc)`}>
                    <ellipse cx="230" cy="64" rx="125" ry="92" fill={`url(#${uid}-a)`} />
                    <ellipse cx="282" cy="160" rx="72" ry="118" fill={`url(#${uid}-b)`} />
                    <ellipse cx="160" cy="18" rx="96" ry="52" fill={`url(#${uid}-c)`} />
                    <ellipse cx="262" cy="250" rx="44" ry="46" fill={`url(#${uid}-b)`} />
                </g>
            </svg>
            {/* Veins and glints live in their own unfiltered layer, so their motion
                never forces the displacement filter above to re-run. */}
            <svg viewBox="0 0 300 300" width="100%" height="100%" style={{ position: 'absolute', inset: 0, ...(flip ? { transform: 'rotate(180deg)' } : {}) }}>
                <defs><Metal id={`${uid}-m${flip ? 'b' : 'a'}`} color={color} /></defs>
                <g fill="none" stroke={`url(#${uid}-m${flip ? 'b' : 'a'})`} strokeLinecap="round">
                    <path className="pko-line" pathLength={1} strokeWidth="1.6" d="M300 124 C 256 112, 222 76, 164 66 S 92 42, 56 0" />
                    <path className="pko-line d2" pathLength={1} strokeWidth="1" d="M300 196 C 272 174, 252 152, 238 112 S 214 60, 200 0" />
                    <path className="pko-line d3" pathLength={1} strokeWidth="0.8" d="M300 60 C 270 64, 246 44, 228 20" />
                </g>
                {[[170, 70, 2.4], [232, 100, 1.6], [120, 36, 1.8], [262, 182, 2.2], [212, 30, 1.3]].map(([x, y, r], i) => (
                    <circle key={i} className="pko-glint" style={{ animationDelay: `${i * 0.6}s` }} cx={x} cy={y} r={r} fill={`url(#${uid}-m${flip ? 'b' : 'a'})`} />
                ))}
            </svg>
        </div>
    );
    return <>{panel(false)}{panel(true)}</>;
}

/** Fine gold ring behind the names, line-art roses and two butterflies. */
function GoldRing({ color, color2, uid }: OrnProps) {
    return (
        <div style={abs({ left: '50%', top: '50%', width: 'min(80vw, 320px)', aspectRatio: '1', transform: 'translate(-50%, -50%)' })}>
          <div className="pko-in" style={{ width: '100%', height: '100%', position: 'relative' }}>
            <div className="pko-spin-h" style={abs({ inset: 0 })}>
                <svg viewBox="0 0 200 200" width="100%" height="100%"><circle cx="100" cy="100" r="74" fill="none" stroke={alpha(color, 0.55)} strokeWidth="0.6" strokeDasharray="1 4" /></svg>
            </div>
            <svg viewBox="0 0 200 200" width="100%" height="100%" style={{ overflow: 'visible', position: 'relative' }}>
                <defs><Metal id={`${uid}-m`} color={color} /></defs>
                <circle className="pko-line" pathLength={1} cx="100" cy="100" r="80" fill="none" stroke={`url(#${uid}-m)`} strokeWidth="1.5" />
                <LineRose x={158} y={154} s={0.72} stroke={`url(#${uid}-m)`} />
                <LineLeaf x={128} y={176} r={160} s={0.7} stroke={`url(#${uid}-m)`} />
                <LineLeaf x={176} y={126} r={-70} s={0.7} stroke={`url(#${uid}-m)`} />
                <LineRose x={42} y={44} s={0.5} stroke={`url(#${uid}-m)`} />
                <LineLeaf x={64} y={28} r={-20} s={0.55} stroke={`url(#${uid}-m)`} />
                <Butterfly x={34} y={118} s={0.62} fill={alpha(color2, 0.35)} stroke={color} delay={0.2} />
                <Butterfly x={168} y={62} s={0.48} fill={alpha(color2, 0.35)} stroke={color} delay={1.1} />
            </svg>
          </div>
        </div>
    );
}

/** Large line-art botanical sprays in two corners, drawn in then swaying. */
function LineFloral({ color, uid }: OrnProps) {
    const spray = (pos: CSSProperties, flip: boolean) => (
        <div style={abs({ width: 'min(66%, 380px)', aspectRatio: '1', ...pos, transform: flip ? 'rotate(180deg)' : undefined })}>
            <div className="pko-sway-s" style={{ width: '100%', height: '100%', transformOrigin: '0 0' }}>
                <svg viewBox="0 0 240 240" width="100%" height="100%" style={{ opacity: 0.85 }}>
                    <defs><Metal id={`${uid}-m${flip ? 'b' : 'a'}`} color={color} /></defs>
                    <g fill="none" stroke={`url(#${uid}-m${flip ? 'b' : 'a'})`} strokeWidth="1.1" strokeLinecap="round">
                        <path className="pko-line" pathLength={1} d="M0 10 C 40 20, 70 40, 92 70 S 128 150, 182 196" />
                        <path className="pko-line d2" pathLength={1} d="M40 22 C 60 6, 96 4, 130 18 M92 70 C 120 60, 150 64, 176 84" />
                    </g>
                    <LineRose x={70} y={50} s={1.25} stroke={`url(#${uid}-m${flip ? 'b' : 'a'})`} />
                    <LineRose x={132} y={20} s={0.8} stroke={`url(#${uid}-m${flip ? 'b' : 'a'})`} />
                    <LineRose x={176} y={86} s={0.7} stroke={`url(#${uid}-m${flip ? 'b' : 'a'})`} />
                    {[[100, 100, 60], [116, 128, 40], [140, 160, 70], [20, 14, 10], [150, 40, -10]].map(([x, y, r], i) => (
                        <LineLeaf key={i} x={x} y={y} r={r} s={0.9} stroke={`url(#${uid}-m${flip ? 'b' : 'a'})`} />
                    ))}
                </svg>
            </div>
        </div>
    );
    return <>{spray({ left: 0, top: 0 }, false)}{spray({ right: 0, bottom: 0 }, true)}</>;
}

/** Wisteria-like hanging cluster: tapered column of small blossoms. */
function Hanging({ x, len, colors, leaf }: { x: number; len: number; colors: string[]; leaf: string }) {
    const n = Math.round(len / 7);
    return (
        <g transform={`translate(${x} 0)`}>
            <path d={`M0 0 L0 ${len * 0.25}`} stroke={leaf} strokeWidth="1" />
            {Array.from({ length: n }, (_, i) => {
                const y = 8 + i * 7;
                const spread = (n - i) * 0.9;
                return (
                    <g key={i}>
                        <ellipse cx={Math.sin(i * 1.7) * spread} cy={y} rx={3.2 - i * 0.06} ry={2.6} fill={colors[i % colors.length]} />
                        <ellipse cx={-Math.sin(i * 1.3) * spread * 0.8} cy={y + 3} rx={2.6 - i * 0.05} ry={2.2} fill={colors[(i + 1) % colors.length]} />
                    </g>
                );
            })}
            <path d="M0 2 c-8 -2 -14 2 -16 8 c7 1 13 -2 16 -8 z M0 4 c7 -3 13 0 16 6 c-7 1 -13 -1 -16 -6 z" fill={leaf} />
        </g>
    );
}

/** Ornate gold archway with pillars and hanging blossoms. */
function GoldArch({ color, color2, uid }: OrnProps) {
    const pillar = (side: 'left' | 'right'): CSSProperties => abs({
        [side]: 'clamp(6px, 2.4vw, 14px)', top: 'clamp(70px, 22vw, 130px)', bottom: 0, width: 'clamp(10px, 3.2vw, 18px)',
        background: `linear-gradient(90deg, ${shade(color, '#000000', 0.25)}, ${shade(color, '#ffffff', 0.4)} 40%, ${color} 60%, ${shade(color, '#000000', 0.3)})`,
        boxShadow: `0 0 0 1px ${alpha(color, 0.35)}, 0 6px 18px ${alpha('#000000', 0.12)}`,
        borderRadius: 2,
    });
    const blooms = [color2, shade(color2, '#ffffff', 0.3), shade(color2, '#000000', 0.12), shade(color2, '#ffffff', 0.55)];
    const leaf = shade(color2, '#3d6b45', 0.7);
    return (
        <>
            <div style={pillar('left')} />
            <div style={pillar('right')} />
            <svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMin meet" style={abs({ left: 0, top: 0, width: '100%' })}>
                <defs>
                    <Metal id={`${uid}-m`} color={color} />
                    <clipPath id={`${uid}-sheen`}><path d="M0 150 L0 96 C 0 58, 60 52, 104 34 C 130 24, 144 12, 150 0 C 156 12, 170 24, 196 34 C 240 52, 300 58, 300 96 L300 150 L288 150 L288 98 C 288 68, 236 62, 192 46 C 168 37, 156 27, 150 16 C 144 27, 132 37, 108 46 C 64 62, 12 68, 12 98 L12 150 Z" /></clipPath>
                    <linearGradient id={`${uid}-s`} x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.75" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
                </defs>
                <path d="M0 150 L0 96 C 0 58, 60 52, 104 34 C 130 24, 144 12, 150 0 C 156 12, 170 24, 196 34 C 240 52, 300 58, 300 96 L300 150 L288 150 L288 98 C 288 68, 236 62, 192 46 C 168 37, 156 27, 150 16 C 144 27, 132 37, 108 46 C 64 62, 12 68, 12 98 L12 150 Z" fill={`url(#${uid}-m)`} />
                <path d="M18 150 L18 100 C 18 72, 70 66, 112 50 C 134 42, 146 32, 150 24 C 154 32, 166 42, 188 50 C 230 66, 282 72, 282 100 L282 150" fill="none" stroke={`url(#${uid}-m)`} strokeWidth="1.2" />
                {/* scalloped cusps along the inner edge */}
                {Array.from({ length: 9 }, (_, i) => {
                    const t = (i + 1) / 10;
                    const px = 12 + t * 276;
                    const py = 98 - Math.sin(t * Math.PI) * 70 - (Math.abs(t - 0.5) < 0.12 ? 10 : 0);
                    return <circle key={i} cx={px} cy={py + 6} r="2.2" fill={`url(#${uid}-m)`} />;
                })}
                <g clipPath={`url(#${uid}-sheen)`}>
                    <rect x="-60" y="0" width="60" height="150" fill={`url(#${uid}-s)`} style={{ animation: 'pko-sheen 6s ease-in-out 2' }} />
                </g>
                <path d="M150 -2 L156 8 L150 16 L144 8 Z" fill={`url(#${uid}-m)`} />
            </svg>
            {([[20, [[30, 96], [50, 70], [14, 60]], '0s'], [280, [[270, 96], [250, 70], [286, 60]], '-3s']] as [number, [number, number][], string][]).map(([ox, hs, delay]) => (
                <div key={ox} className="pko-sway" style={abs({ left: 0, top: 0, width: '100%', aspectRatio: '2', transformOrigin: `${(ox / 3).toFixed(2)}% 0`, animationDelay: delay })}>
                    <svg viewBox="0 0 300 150" width="100%" height="100%" style={{ display: 'block', overflow: 'visible' }}>
                        {hs.map(([x, len]) => <Hanging key={x} x={x} len={len} colors={blooms} leaf={leaf} />)}
                    </svg>
                </div>
            ))}
        </>
    );
}

/** Woven songket bands (diamond lattice + pucuk rebung teeth) top & bottom, with a gold sheen. */
function Songket({ color, color2, uid }: OrnProps) {
    const band = (bottom: boolean) => (
        <div style={abs({ left: 0, right: 0, [bottom ? 'bottom' : 'top']: 0, height: 'clamp(34px, 9vw, 52px)', overflow: 'hidden', transform: bottom ? 'scaleY(-1)' : undefined })}>
            <svg width="100%" height="100%" preserveAspectRatio="none">
                <defs>
                    <Metal id={`${uid}-m${bottom ? 'b' : 't'}`} color={color} />
                    <pattern id={`${uid}-p${bottom ? 'b' : 't'}`} width="26" height="26" patternUnits="userSpaceOnUse">
                        <rect width="26" height="26" fill={color2} />
                        <path d="M13 3 L23 13 L13 23 L3 13 Z" fill="none" stroke={`url(#${uid}-m${bottom ? 'b' : 't'})`} strokeWidth="1.3" />
                        <path d="M13 8 L18 13 L13 18 L8 13 Z" fill={`url(#${uid}-m${bottom ? 'b' : 't'})`} />
                        <circle cx="0" cy="0" r="1.6" fill={color} /><circle cx="26" cy="0" r="1.6" fill={color} />
                        <circle cx="0" cy="26" r="1.6" fill={color} /><circle cx="26" cy="26" r="1.6" fill={color} />
                    </pattern>
                    <pattern id={`${uid}-r${bottom ? 'b' : 't'}`} width="18" height="12" patternUnits="userSpaceOnUse">
                        <path d="M0 0 L9 12 L18 0 Z" fill={`url(#${uid}-m${bottom ? 'b' : 't'})`} />
                        <path d="M5 0 L9 6 L13 0" fill={color2} />
                    </pattern>
                </defs>
                <rect width="100%" height="72%" fill={`url(#${uid}-p${bottom ? 'b' : 't'})`} />
                <rect y="72%" width="100%" height="28%" fill={`url(#${uid}-r${bottom ? 'b' : 't'})`} />
                <rect y="71%" width="100%" height="1.5" fill={color} />
            </svg>
            <div style={abs({ inset: 0, width: '30%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)', animation: `pko-sheen ${bottom ? 7.5 : 6}s ease-in-out infinite`, animationDelay: bottom ? '-2s' : '0s', mixBlendMode: 'overlay' })} />
        </div>
    );
    return <>{band(false)}{band(true)}</>;
}

/** 8-point star polygon points around (cx, cy). */
function starPts(cx: number, cy: number, R: number, r: number, n = 8, rot = 0): string {
    const pts: string[] = [];
    for (let i = 0; i < n * 2; i++) {
        const a = rot + (Math.PI * i) / n;
        const rad = i % 2 === 0 ? R : r;
        pts.push(`${(cx + Math.sin(a) * rad).toFixed(2)},${(cy - Math.cos(a) * rad).toFixed(2)}`);
    }
    return pts.join(' ');
}

/** Geometric star-tile lattice fading from two corners + a slow rosette behind the names. */
function IslamicStar({ color, uid }: OrnProps) {
    const tile = (pos: CSSProperties, rot: number, key: string) => (
        <svg viewBox="0 0 240 240" style={abs({ width: 'min(70%, 400px)', aspectRatio: '1', ...pos, transform: `rotate(${rot}deg)` })}>
            <defs>
                <pattern id={`${uid}-${key}`} width="40" height="40" patternUnits="userSpaceOnUse">
                    <polygon points={starPts(20, 20, 15, 8.5)} fill="none" stroke={color} strokeWidth="0.9" />
                    <polygon points={starPts(20, 20, 6, 3.4)} fill={alpha(color, 0.55)} />
                    <path d="M20 5 L20 0 M20 35 L20 40 M5 20 L0 20 M35 20 L40 20" stroke={color} strokeWidth="0.9" />
                </pattern>
                <radialGradient id={`${uid}-${key}f`} cx="0" cy="0" r="1">
                    <stop offset="0" stopColor="#fff" stopOpacity="1" />
                    <stop offset="0.75" stopColor="#fff" stopOpacity="0.25" />
                    <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </radialGradient>
                <mask id={`${uid}-${key}k`}><rect width="240" height="240" fill={`url(#${uid}-${key}f)`} /></mask>
            </defs>
            <rect width="240" height="240" fill={`url(#${uid}-${key})`} mask={`url(#${uid}-${key}k)`} opacity="0.75" />
        </svg>
    );
    return (
        <>
            {tile({ left: 0, top: 0 }, 0, 'a')}
            {tile({ right: 0, bottom: 0 }, 180, 'b')}
            <div style={abs({ left: '50%', top: '50%', width: 'min(110vw, 560px)', aspectRatio: '1', transform: 'translate(-50%, -50%)', opacity: 0.13 })}>
                <svg className="pko-spin-h" viewBox="0 0 200 200" width="100%" height="100%" style={{ animationDuration: '140s', display: 'block' }}>
                    <g>
                        <polygon points={starPts(100, 100, 96, 70, 16)} fill="none" stroke={color} strokeWidth="1" />
                        <polygon points={starPts(100, 100, 70, 50, 8)} fill="none" stroke={color} strokeWidth="1" />
                        <polygon points={starPts(100, 100, 70, 50, 8, Math.PI / 8)} fill="none" stroke={color} strokeWidth="1" />
                        <circle cx="100" cy="100" r="40" fill="none" stroke={color} strokeWidth="0.8" />
                    </g>
                </svg>
            </div>
        </>
    );
}

/** Eucalyptus branches hanging from the two top corners. */
function Eucalyptus({ color2 }: OrnProps) {
    const leafFill = color2;
    const edge = shade(color2, '#000000', 0.3);
    // A drooping stem as a quadratic; leaves sit in pairs along it, shrinking to the tip.
    const stem = (x0: number, cx: number, x1: number, y1: number, n: number, size: number) => {
        const at = (t: number) => ({ x: (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y: 2 * (1 - t) * t * (y1 * 0.45) + t * t * y1 });
        const leaves: ReactNode[] = [];
        for (let i = 1; i <= n; i++) {
            const t = i / (n + 0.6);
            const p = at(t);
            const r = size * (1 - t * 0.45);
            [-1, 1].forEach((side) => {
                const lx = p.x + side * r * 0.95;
                const ly = p.y + r * 0.25;
                leaves.push(
                    <g key={`${i}${side}`}>
                        <ellipse cx={lx} cy={ly} rx={r} ry={r * 0.82} fill={alpha(leafFill, 0.78)} stroke={alpha(edge, 0.55)} strokeWidth="0.5" transform={`rotate(${side * 18} ${lx} ${ly})`} />
                        <path d={`M${p.x} ${p.y} L${lx} ${ly}`} stroke={alpha(edge, 0.45)} strokeWidth="0.45" />
                    </g>,
                );
            });
        }
        return (
            <g>
                <path d={`M${x0} 0 Q ${cx} ${y1 * 0.45} ${x1} ${y1}`} fill="none" stroke={edge} strokeWidth="0.9" />
                {leaves}
            </g>
        );
    };
    const branch = (right: boolean, delay: string) => (
        <div className="pko-sway" style={abs({ top: -4, [right ? 'right' : 'left']: '2%', width: 'min(36%, 200px)', aspectRatio: '0.62', transformOrigin: right ? '75% 0' : '25% 0', animationDelay: delay })}>
            <svg viewBox="0 0 110 180" width="100%" height="100%" style={right ? { transform: 'scaleX(-1)' } : undefined}>
                {stem(24, 30, 52, 172, 9, 6.4)}
                {stem(40, 62, 96, 118, 6, 5.2)}
                {stem(14, 8, 20, 96, 5, 4.6)}
            </svg>
        </div>
    );
    return <>{branch(false, '0s')}{branch(true, '-3.5s')}</>;
}

/** Feathery pampas plumes rising from the bottom corners. */
function Pampas({ color, color2 }: OrnProps) {
    const plume = (x0: number, bend: number, h: number, key: number) => {
        // quadratic stem from (x0,200) curving up; feathery strokes on the upper part
        const cx = x0 + bend;
        const tip = { x: x0 + bend * 1.6, y: 200 - h };
        const at = (t: number) => ({
            x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * tip.x,
            y: (1 - t) * (1 - t) * 200 + 2 * (1 - t) * t * (200 - h * 0.55) + t * t * tip.y,
        });
        const strands = [];
        for (let i = 0; i < 34; i++) {
            const t = 0.4 + (i / 34) * 0.6;
            const p = at(t);
            const len = 14 * Math.sin(Math.PI * (t - 0.35) / 0.68) + 4;
            const side = i % 2 ? 1 : -1;
            strands.push(<path key={i} d={`M${p.x.toFixed(1)} ${p.y.toFixed(1)} q ${(side * len * 0.6).toFixed(1)} ${(-len * 0.2).toFixed(1)} ${(side * len).toFixed(1)} ${(-len * 0.75).toFixed(1)}`} stroke={alpha(shade(color2, color, 0.22), 0.92)} strokeWidth="1.6" fill="none" strokeLinecap="round" />);
        }
        return (
            <g key={key}>
                <path d={`M${x0} 200 Q ${cx} ${200 - h * 0.55} ${tip.x} ${tip.y}`} stroke={shade(color2, color, 0.5)} strokeWidth="1.2" fill="none" />
                {strands}
            </g>
        );
    };
    const clump = (right: boolean, delay: string) => (
        <div className="pko-sway" style={abs({ bottom: 'clamp(40px, 12vw, 90px)', [right ? 'right' : 'left']: '-4%', width: 'min(52%, 290px)', aspectRatio: '0.8', transformOrigin: right ? '85% 100%' : '15% 100%', animationDelay: delay, animationDuration: '8s' })}>
            <svg viewBox="0 0 180 200" width="100%" height="100%" style={right ? { transform: 'scaleX(-1)' } : undefined}>
                {plume(20, 22, 170, 1)}{plume(30, 46, 140, 2)}{plume(14, 6, 120, 3)}{plume(40, 70, 104, 4)}
                {[[26, 196, -30], [36, 194, -60]].map(([x, y, r], i) => (
                    <path key={i} d={`M${x} ${y} q 30 -40 ${70 + i * 10} -60`} transform={`rotate(${r / 10} ${x} ${y})`} stroke={shade(color2, color, 0.6)} strokeWidth="1.2" fill="none" />
                ))}
            </svg>
        </div>
    );
    return <>{clump(false, '0s')}{clump(true, '-4s')}</>;
}

/** Floral swags draped across the top with hanging drops. */
function Garland({ color, color2 }: OrnProps) {
    const flower = color2;
    const flower2 = shade(color2, '#ffffff', 0.4);
    const leaf = shade(color2, '#3f6b4a', 0.72);
    const q = (p0: [number, number], c: [number, number], p1: [number, number], t: number): [number, number] => [
        (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
        (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1],
    ];
    const swags: [[number, number], [number, number], [number, number]][] = [[[0, 4], [75, 70], [150, 8]], [[150, 8], [225, 70], [300, 4]]];
    const items: ReactNode[] = [];
    swags.forEach((s, si) => {
        for (let i = 0; i <= 12; i++) {
            const [x, y] = q(s[0], s[1], s[2], i / 12);
            items.push(<ellipse key={`l${si}${i}`} cx={x} cy={y + 3} rx="6" ry="2.6" fill={leaf} transform={`rotate(${i % 2 ? 28 : -28} ${x} ${y + 3})`} />);
            if (i % 2 === 0) items.push(<Blossom key={`b${si}${i}`} x={x} y={y} r={i % 4 === 0 ? 6 : 4.4} fill={i % 4 === 0 ? flower : flower2} centre={color} />);
        }
    });
    return (
        <div className="pko-bob" style={abs({ left: 0, right: 0, top: 0, animationDuration: '7s' })}>
            <svg viewBox="0 0 300 96" width="100%" style={{ display: 'block', overflow: 'visible' }}>
                {swags.map((s, i) => <path key={i} d={`M${s[0][0]} ${s[0][1]} Q ${s[1][0]} ${s[1][1]} ${s[2][0]} ${s[2][1]}`} fill="none" stroke={leaf} strokeWidth="1.5" />)}
                {items}
                <Blossom x={150} y={10} r={8} fill={flower} centre={color} />
            </svg>
            {[[75, 39], [225, 39]].map(([x, y], i) => (
                <div key={i} className="pko-sway" style={abs({ left: 0, top: 0, width: '100%', aspectRatio: '300 / 96', transformOrigin: `${(x / 3).toFixed(2)}% ${((y / 96) * 100).toFixed(2)}%`, animationDelay: `${-i * 2}s` })}>
                    <svg viewBox="0 0 300 96" width="100%" height="100%" style={{ display: 'block', overflow: 'visible' }}>
                        <path d={`M${x} ${y} L${x} ${y + 30}`} stroke={color} strokeWidth="0.8" />
                        <Blossom x={x} y={y + 34} r={5} fill={flower} centre={color} />
                    </svg>
                </div>
            ))}
        </div>
    );
}

/** Baroque scroll flourishes in all four corners, drawn in gold. */
function Baroque({ color, uid }: OrnProps) {
    const corner = (t: string, key: string) => (
        <svg key={key} viewBox="0 0 130 130" style={abs({ width: 'min(36%, 190px)', aspectRatio: '1', ...(key.includes('t') ? { top: 0 } : { bottom: 0 }), ...(key.includes('l') ? { left: 0 } : { right: 0 }), transform: t })}>
            <defs><Metal id={`${uid}-${key}`} color={color} /></defs>
            <g fill="none" stroke={`url(#${uid}-${key})`} strokeLinecap="round">
                <path className="pko-line" pathLength={1} strokeWidth="1.8" d="M8 122 C 8 70, 22 38, 52 20 C 74 8, 100 8, 122 8" />
                <path className="pko-line d2" pathLength={1} strokeWidth="1.2" d="M52 20 c-10 8 -6 22 6 20 c9 -2 7 -13 -2 -11" />
                <path className="pko-line d2" pathLength={1} strokeWidth="1.2" d="M20 56 c10 -2 16 8 10 15 c-6 6 -14 0 -10 -6" />
                <path className="pko-line d3" pathLength={1} strokeWidth="1" d="M16 16 C 34 30, 30 50, 18 60 M16 16 C 30 34, 50 30, 60 18" />
                <path className="pko-line d3" pathLength={1} strokeWidth="0.9" d="M24 24 c8 -14 26 -16 34 -6 M24 24 c-14 8 -16 26 -6 34" />
            </g>
            <polygon points={starPts(16, 16, 6, 2.6, 4)} fill={`url(#${uid}-${key})`} />
            {[[80, 13], [96, 11], [112, 10], [13, 80], [11, 96], [10, 112]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill={`url(#${uid}-${key})`} />)}
        </svg>
    );
    return (
        <>
            {corner('none', 'tl')}
            {corner('scaleX(-1)', 'tr')}
            {corner('scaleY(-1)', 'bl')}
            {corner('scale(-1,-1)', 'br')}
        </>
    );
}

/** A leafy wreath framing the names, with two blooms, gently turning. */
function Wreath({ color, color2 }: OrnProps) {
    const leaf = shade(color2, '#4a7a52', 0.82);
    const leaf2 = shade(color2, '#9cc29a', 0.72);
    const leaves: ReactNode[] = [];
    for (let i = 0; i < 30; i++) {
        const deg = i * 12 + (i % 2 ? 5 : 0);
        if (deg > 66 && deg < 114) continue; // leave a gap at the bottom for the blooms
        const a = (deg * Math.PI) / 180;
        const r = 82 + (i % 2 ? 5 : -4);
        const x = 100 + Math.cos(a) * r;
        const y = 100 + Math.sin(a) * r;
        leaves.push(<ellipse key={i} cx={x} cy={y} rx="9" ry="3.6" fill={i % 3 ? leaf : leaf2} transform={`rotate(${deg + (i % 2 ? 50 : -40)} ${x} ${y})`} />);
    }
    return (
        <div style={abs({ left: '50%', top: '50%', width: 'min(84vw, 360px)', aspectRatio: '1', transform: 'translate(-50%, -50%)' })}>
          <div className="pko-in" style={{ width: '100%', height: '100%' }}>
            <svg viewBox="0 0 200 200" width="100%" height="100%" className="pko-sway-s" style={{ transformOrigin: '50% 50%', animationDuration: '14s' }}>
                <circle cx="100" cy="100" r="82" fill="none" stroke={alpha(leaf, 0.6)} strokeWidth="0.8" />
                {leaves}
                <Blossom x={84} y={180} r={9} fill={color2} centre={color} />
                <Blossom x={116} y={180} r={7} fill={shade(color2, '#ffffff', 0.35)} centre={color} />
                <Blossom x={100} y={186} r={5} fill={shade(color2, '#ffffff', 0.55)} centre={color} />
            </svg>
          </div>
        </div>
    );
}

/** Two butterflies drifting across the cover on curved flight paths. */
function ButterflyFlight({ color, color2 }: OrnProps) {
    const fly = (path: string, dur: number, delay: number, size: number, key: number) => (
        <div key={key} className="pkf-flyer" style={{ offsetPath: `path('${path}')`, animationDuration: `${dur}s`, animationDelay: `${delay}s`, width: size, height: size } as CSSProperties}>
            <svg viewBox="-20 -20 40 40" width={size} height={size} style={{ overflow: 'visible' }}>
                <g className="w"><path d="M0 0 C -4 -12 -18 -18 -18 -6 C -18 2 -8 4 0 0 Z M0 0 C -6 4 -14 10 -11 15 C -7 18 -2 8 0 0 Z" fill={alpha(color2, 0.85)} stroke={color} strokeWidth="0.8" /></g>
                <g className="w2"><path d="M0 0 C 4 -12 18 -18 18 -6 C 18 2 8 4 0 0 Z M0 0 C 6 4 14 10 11 15 C 7 18 2 8 0 0 Z" fill={alpha(color2, 0.85)} stroke={color} strokeWidth="0.8" /></g>
                <path d="M0 -7 L0 9" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
            </svg>
        </div>
    );
    return (
        <>
            {fly('M -40 520 C 90 380, 40 260, 180 220 S 360 120, 460 -40', 17, 0.5, 30, 1)}
            {fly('M 460 600 C 320 520, 380 360, 240 330 S 40 200, -50 80', 21, 5, 24, 2)}
        </>
    );
}

/** Painted bouquets bleeding in from the top-left and bottom-right corners. */
function BouquetCorners(p: OrnProps) {
    const common = { uid: p.uid, flowers: p.flowers, leaf: p.leaf, gold: p.color, animate: true, paint: p.paint };
    return (
        <>
            <div className="pko-sway-s" style={abs({ left: 0, top: 0, width: 'min(66%, 360px)', transformOrigin: '0 0' })}>
                <Arrangement kind="corner" {...common} seed={7} />
            </div>
            <div style={abs({ right: 0, bottom: 'clamp(40px, 10vw, 80px)', width: 'min(58%, 320px)', transform: 'rotate(180deg)' })}>
                <div className="pko-sway-s" style={{ transformOrigin: '0 0', animationDelay: '-4s' }}>
                    <Arrangement kind="corner" {...common} uid={p.uid + 'b'} seed={19} />
                </div>
            </div>
        </>
    );
}

/** A floral cascade along the top and a low meadow along the bottom. */
function FloralCascade(p: OrnProps) {
    const common = { flowers: p.flowers, leaf: p.leaf, gold: p.color, animate: true, paint: p.paint };
    return (
        <>
            <div className="pko-bob" style={abs({ left: '-4%', right: '-4%', top: -6, animationDuration: '8s' })}>
                <Arrangement kind="cascade" uid={p.uid} {...common} style={{ width: '100%' }} />
            </div>
            <div style={abs({ left: '-4%', right: '-4%', bottom: 'clamp(46px, 12vw, 90px)' })}>
                <Arrangement kind="meadow" uid={p.uid + 'm'} {...common} style={{ width: '100%' }} />
            </div>
        </>
    );
}

/** A crescent of blooms hugging the couple's names. */
function FloralCrescent(p: OrnProps) {
    return (
        <div style={abs({ left: '50%', top: '50%', width: 'min(100vw, 470px)', aspectRatio: '1', transform: 'translate(-50%, -50%)' })}>
            <Arrangement kind="crescent" uid={p.uid} flowers={p.flowers} leaf={p.leaf} gold={p.color} animate paint={p.paint} style={{ width: '100%', height: '100%' }} />
        </div>
    );
}

// ---------------------------------------------------------------------------
//  Painted watercolour flora (raster sets — see public/pk-assets/flora)
//  Pre-painted WebP cut-outs: the browser decodes each once and the sway runs
//  on the compositor, so even a phone keeps 60fps with a full floral frame.
// ---------------------------------------------------------------------------
export type ArtPiece = 'corner' | 'cascade' | 'wreath' | 'sprig' | 'border';
export const artSrc = (set: string, piece: ArtPiece): string => assetUrl(`/pk-assets/flora/sets/${set || 'blush'}/${piece}.webp`);

function ArtImg({ set, piece, style, flip }: { set: string; piece: ArtPiece; style?: CSSProperties; flip?: 'x' | 'y' | 'xy' }) {
    const t = flip === 'x' ? 'scaleX(-1)' : flip === 'y' ? 'scaleY(-1)' : flip === 'xy' ? 'scale(-1, -1)' : undefined;
    return <img src={artSrc(set, piece)} alt="" draggable={false} decoding="async" style={{ display: 'block', width: '100%', height: 'auto', transform: t, ...style }} />;
}

/** A painted bouquet bleeding in from top-left and bottom-right. */
function ArtCorners({ art }: OrnProps) {
    return (
        <>
            <div className="pko-sway-s" style={abs({ left: '-3%', top: '-2%', width: 'min(64%, 380px)', transformOrigin: '0 0' })}>
                <ArtImg set={art} piece="corner" />
            </div>
            <div className="pko-sway-s" style={abs({ right: '-3%', bottom: 'clamp(30px, 8vw, 70px)', width: 'min(58%, 340px)', transformOrigin: '100% 100%', animationDelay: '-4s' })}>
                <ArtImg set={art} piece="corner" flip="xy" />
            </div>
        </>
    );
}

/** All four corners dressed — the lush "framed in flowers" look. */
function ArtFrame({ art }: OrnProps) {
    const w = 'min(50%, 290px)';
    return (
        <>
            <div className="pko-sway-s" style={abs({ left: '-4%', top: '-2%', width: w, transformOrigin: '0 0' })}><ArtImg set={art} piece="corner" /></div>
            <div className="pko-sway-s" style={abs({ right: '-4%', top: '-2%', width: w, transformOrigin: '100% 0', animationDelay: '-3s' })}><ArtImg set={art} piece="corner" flip="x" /></div>
            <div className="pko-sway-s" style={abs({ left: '-4%', bottom: 'clamp(24px, 7vw, 60px)', width: w, transformOrigin: '0 100%', animationDelay: '-5s' })}><ArtImg set={art} piece="corner" flip="y" /></div>
            <div className="pko-sway-s" style={abs({ right: '-4%', bottom: 'clamp(24px, 7vw, 60px)', width: w, transformOrigin: '100% 100%', animationDelay: '-7s' })}><ArtImg set={art} piece="corner" flip="xy" /></div>
        </>
    );
}

/** A floral cascade along the top edge and a low painted border at the foot. */
function ArtCascade({ art }: OrnProps) {
    return (
        <>
            <div className="pko-bob" style={abs({ left: '-3%', right: '-3%', top: '-1%', animationDuration: '9s' })}>
                <ArtImg set={art} piece="cascade" />
            </div>
            <div style={abs({ left: '-3%', right: '-3%', bottom: 'clamp(30px, 8vw, 70px)' })}>
                <ArtImg set={art} piece="border" />
            </div>
        </>
    );
}

/** Painted sprigs in the two top corners and a painted border along the foot. */
function ArtBorder({ art }: OrnProps) {
    const w = 'min(42%, 230px)';
    return (
        <>
            <div className="pko-sway-s" style={abs({ left: -6, top: -6, width: w, transformOrigin: '0 0' })}>
                <ArtImg set={art} piece="sprig" />
            </div>
            <div className="pko-sway-s" style={abs({ right: -6, top: -6, width: w, transformOrigin: '100% 0', animationDelay: '-4s' })}>
                <ArtImg set={art} piece="sprig" flip="x" />
            </div>
            <div style={abs({ left: '-4%', right: '-4%', bottom: 'clamp(24px, 7vw, 60px)' })}>
                <ArtImg set={art} piece="border" />
            </div>
        </>
    );
}

function Scene(p: OrnProps & { kind: 'masjid' | 'kampung' }) {
    const S = p.kind === 'masjid' ? MasjidScene : KampungScene;
    return (
        <div className="pko-in" style={abs({ left: 0, right: 0, bottom: 'clamp(48px, 12vw, 84px)', height: 'min(25%, 220px)', opacity: 0.95 })}>
            <S uid={p.uid} gold={p.color} ink={p.ink} mist={p.mist} />
            <div className="pkf-mist-h" style={abs({ left: '-8%', right: '-8%', bottom: 0, height: '34%', background: `linear-gradient(180deg, transparent, ${alpha(p.mist, 0.55)} 55%, ${alpha(p.mist, 0.25)})` })} />
        </div>
    );
}

/** Render one of the new ornament styles (contents only — the caller positions the layer). */
export function Ornament({ style, color, color2, faded, flowers, leaf, ink, mist, paint, still, art }: {
    style: OrnamentStyle; color: string; color2?: string; faded: boolean;
    flowers?: string[]; leaf?: string; ink?: string; mist?: string; paint?: boolean; art?: string;
    /** Render one settled frame with nothing animating (gallery thumbnails). */
    still?: boolean;
}) {
    const uid = 'pko' + useId().replace(/[^a-zA-Z0-9]/g, '');
    const c2 = color2 || shade(color, '#ffffff', 0.55);
    const props: OrnProps = {
        color, color2: c2, uid,
        flowers: flowers && flowers.length ? flowers : [c2, tint(c2, '#ffffff', 0.45), tint(c2, '#000000', 0.15)],
        leaf: leaf || '#7f9a7a', ink: ink || '#3a3a3a', mist: mist || '#ffffff', paint: paint !== false,
        art: art || 'blush',
    };
    const body = (() => {
        switch (style) {
            case 'inkWash': return <InkWash {...props} />;
            case 'goldRing': return <GoldRing {...props} />;
            case 'lineFloral': return <LineFloral {...props} />;
            case 'goldArch': return <GoldArch {...props} />;
            case 'songket': return <Songket {...props} />;
            case 'islamicStar': return <IslamicStar {...props} />;
            case 'eucalyptus': return <Eucalyptus {...props} />;
            case 'pampas': return <Pampas {...props} />;
            case 'garland': return <Garland {...props} />;
            case 'baroque': return <Baroque {...props} />;
            case 'wreath': return <Wreath {...props} />;
            case 'bouquetCorners': return <><BouquetCorners {...props} /><ButterflyFlight {...props} /></>;
            case 'floralCascade': return <FloralCascade {...props} />;
            case 'floralCrescent': return <FloralCrescent {...props} />;
            case 'masjidScene': return <Scene {...props} kind="masjid" />;
            case 'kampungScene': return <Scene {...props} kind="kampung" />;
            case 'butterflyFlight': return <ButterflyFlight {...props} />;
            case 'artCorners': return <ArtCorners {...props} />;
            case 'artFrame': return <ArtFrame {...props} />;
            case 'artCascade': return <ArtCascade {...props} />;
            // The painted wreath is a monogram inside the cover content (see the engine).
            case 'artWreath': return null;
            case 'artBorder': return <ArtBorder {...props} />;
        }
    })();
    return (
        <div className={`pko-root${faded ? '' : ' pko-drawn'}${still ? ' pko-still' : ''}`} style={{ position: 'absolute', inset: 0 }}>
            <style>{CSS + FLORA_CSS}</style>
            {body}
        </div>
    );
}

/** Thin decorative frame inside a section band (corner brackets or a double rule). */
export function SectionFrame({ kind, color, flowers, leaf, art }: { kind?: SectionFrameKind; color: string; flowers?: string[]; leaf?: string; art?: string }) {
    const uid = 'pks' + useId().replace(/[^a-zA-Z0-9]/g, '');
    if (!kind || kind === 'none') return null;
    const inset = 'clamp(10px, 3vw, 22px)';
    if (kind === 'art') {
        // Two painted sprigs on opposite corners — plain <img>s, lazily decoded.
        const w = 'clamp(92px, 26vw, 170px)';
        const img = (pos: CSSProperties, t?: string) => (
            <img src={artSrc(art || 'blush', 'sprig')} alt="" loading="lazy" decoding="async" draggable={false} style={abs({ width: w, height: 'auto', ...pos, transform: t })} />
        );
        return (
            <div aria-hidden="true" style={abs({ inset: 0, zIndex: 0, overflow: 'hidden' })}>
                {img({ left: -10, top: -8 })}
                {img({ right: -10, bottom: -8 }, 'scale(-1, -1)')}
            </div>
        );
    }
    if (kind === 'floral') {
        const fl = flowers && flowers.length ? flowers : [tint(color, '#ffffff', 0.3), tint(color, '#ffffff', 0.6), color];
        const lf = leaf || '#7f9a7a';
        const w = 'clamp(84px, 24vw, 150px)';
        return (
            <div aria-hidden="true" className="pkf-static" style={abs({ inset: 0, zIndex: 0, overflow: 'hidden' })}>
                <style>{FLORA_CSS}</style>
                <div style={abs({ left: -6, top: -6, width: w, opacity: 0.92 })}>
                    <Arrangement kind="corner" uid={uid + 'a'} flowers={fl} leaf={lf} gold={color} animate={false} paint={false} seed={3} />
                </div>
                <div style={abs({ right: -6, bottom: -6, width: w, opacity: 0.92, transform: 'rotate(180deg)' })}>
                    <Arrangement kind="corner" uid={uid + 'b'} flowers={fl} leaf={lf} gold={color} animate={false} paint={false} seed={11} />
                </div>
            </div>
        );
    }
    if (kind === 'double') {
        return (
            <div aria-hidden="true" style={abs({ inset, zIndex: 0 })}>
                <div style={abs({ inset: 0, border: `1px solid ${alpha(color, 0.7)}`, borderRadius: 4 })} />
                <div style={abs({ inset: 5, border: `1px solid ${alpha(color, 0.35)}`, borderRadius: 3 })} />
            </div>
        );
    }
    const arm = 'clamp(22px, 7vw, 46px)';
    const c = (pos: CSSProperties, rot: number, i: number) => (
        <svg key={i} viewBox="0 0 40 40" style={abs({ width: arm, height: arm, ...pos, transform: `rotate(${rot}deg)` })}>
            <path d="M1 39 L1 1 L39 1" fill="none" stroke={color} strokeWidth="1.3" />
            <path d="M6 39 L6 6 L39 6" fill="none" stroke={alpha(color, 0.5)} strokeWidth="0.8" />
            <path d="M6 6 L11 1 L16 6 L11 11 Z" fill={color} />
        </svg>
    );
    return (
        <div aria-hidden="true" style={abs({ inset, zIndex: 0 })}>
            {c({ left: 0, top: 0 }, 0, 0)}
            {c({ right: 0, top: 0 }, 90, 1)}
            {c({ right: 0, bottom: 0 }, 180, 2)}
            {c({ left: 0, bottom: 0 }, 270, 3)}
        </div>
    );
}

/**
 * A tileable texture as a CSS background-image (paper fibre, linen weave, film grain).
 * Paper and grain are small pre-rendered tiles — a runtime feTurbulence texture
 * had to be re-rasterised over the whole card on every repaint.
 */
export function textureImage(kind?: TextureKind): string | undefined {
    if (!kind || kind === 'none') return undefined;
    if (kind === 'paper' || kind === 'grain') return `url("${assetUrl(`/pk-assets/tex/${kind}.webp`)}")`;
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8'><path d='M0 0.5H8M0 4.5H8' stroke='%23705a40' stroke-opacity='0.16' stroke-width='0.6'/><path d='M0.5 0V8M4.5 0V8' stroke='%23705a40' stroke-opacity='0.1' stroke-width='0.6'/></svg>";
    return `url("data:image/svg+xml;utf8,${svg.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/"/g, "'")}")`;
}
