// ============================================================
//  SECTION KIT — how the sections below the cover are dressed.
//
//  A design picks a skin (arch, mihrab, torn paper, ornate frame,
//  scalloped doily, letter, veil, paper), a heading style, a divider
//  ornament, countdown / date / programme / couple layouts, painted
//  flower interludes and a scroll entrance. Everything animates on
//  transform / opacity / clip-path only; scroll-linked drift uses CSS
//  scroll timelines (compositor) and simply sits still where they are
//  not supported.
// ============================================================

import { createContext, useContext, useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { Camera, Clock, DoorOpen, Gem, Heart, Moon, Sparkles, Users, Utensils } from 'lucide-react';
import type { SectionKit, KitFx, KitHead, KitOrn, KitCount, KitDate, KitProgram, KitSkin } from '../customConfig';
import type { ProgramItem } from '../types';
import { artSrc } from './ornaments';
import { useLang } from '../../context/LangContext';

export interface KitTheme {
    primary: string;
    secondary: string;
    accent: string;
    bg: string;
    text: string;
    card: string;
    line: string;
    head: string;
    names: string;
}

/** The paper the sections are printed on. */
export interface KitLook {
    surface: string; // may be translucent
    solid: string;   // opaque version (scallop / torn / mihrab edges)
    ink: string;     // frame lines
    image?: string;  // paper texture url (already resolved)
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SANS = "'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', sans-serif";

function alpha(color: string, a: number): string {
    const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
    if (!m) return color;
    const n = parseInt(m[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Defaults for a design that has a kit but leaves a knob unset. */
export function kitDefaults(k: SectionKit): Required<SectionKit> {
    return {
        skin: k.skin ?? 'paper',
        head: k.head ?? 'classic',
        orn: k.orn ?? 'diamond',
        count: k.count ?? 'boxes',
        date: k.date ?? 'plain',
        prog: k.prog ?? 'timeline',
        couple: k.couple ?? 'stacked',
        interlude: k.interlude ?? 'none',
        scatter: k.scatter ?? false,
        fx: k.fx ?? 'rise',
        words: k.words ?? false,
    };
}

// ---------------------------------------------------------------------------
//  CSS — scroll-linked drift (progressive enhancement)
// ---------------------------------------------------------------------------

export const KIT_CSS = `
@supports (animation-timeline: view()) {
  .pkk-px   { animation: pkk-px linear both; animation-timeline: view(); }
  .pkk-grow { animation: pkk-grow linear both; animation-timeline: view(); animation-range: entry 0% cover 42%; }
  .pkk-word { animation: pkk-word linear both; animation-timeline: view(); animation-range: entry 30% cover 48%; }
  .pkk-exit { animation: pkk-exit linear both; animation-timeline: view(); animation-range: exit 0% exit 100%; }
}
@keyframes pkk-px   { from { transform: translateY(var(--pkk-a, 28px)) rotate(var(--pkk-r, 0deg)); } to { transform: translateY(var(--pkk-b, -28px)) rotate(0deg); } }
@keyframes pkk-grow { from { transform: translateY(26px) scale(.84); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes pkk-word { from { opacity: .16; } to { opacity: 1; } }
@keyframes pkk-exit { to { transform: translateY(-7%) scale(.95); opacity: .18; } }
@media (prefers-reduced-motion: reduce) { .pkk-px, .pkk-grow, .pkk-word, .pkk-exit { animation: none !important; } }
`;

// ---------------------------------------------------------------------------
//  Scroll entrances
// ---------------------------------------------------------------------------

const ItemCtx = createContext<Variants | null>(null);

function cardVariants(fx: KitFx, idx: number, dur: number): Variants {
    const show = { transition: { duration: dur * 1.05, ease: EASE, delayChildren: dur * 0.32, staggerChildren: 0.09 } };
    const clipEnd = { clipPath: 'none' };
    switch (fx) {
        case 'bloom':
            return { hidden: { opacity: 0, scale: 0.9 }, show: { opacity: 1, scale: 1, ...show } };
        case 'curtain':
            return {
                hidden: { clipPath: 'inset(0% 50% 0% 50%)', opacity: 0.3 },
                show: { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, transitionEnd: clipEnd, ...show },
            };
        case 'iris':
            return {
                hidden: { clipPath: 'circle(6% at 50% 42%)', opacity: 0.4 },
                show: { clipPath: 'circle(125% at 50% 42%)', opacity: 1, transitionEnd: clipEnd, ...show },
            };
        case 'drop':
            return {
                hidden: { clipPath: 'inset(0% 0% 100% 0%)' },
                show: { clipPath: 'inset(0% 0% 0% 0%)', transitionEnd: clipEnd, ...show },
            };
        case 'unfold':
            return {
                hidden: { opacity: 0, rotateX: -62, transformPerspective: 1100 },
                show: { opacity: 1, rotateX: 0, transformPerspective: 1100, ...show },
            };
        case 'sweep':
            return {
                hidden: { opacity: 0, x: idx % 2 ? 70 : -70, rotate: idx % 2 ? 2.5 : -2.5 },
                show: { opacity: 1, x: 0, rotate: 0, ...show },
            };
        case 'focus':
            return { hidden: { opacity: 0, scale: 1.06 }, show: { opacity: 1, scale: 1, ...show } };
        case 'tilt':
            return {
                hidden: { opacity: 0, y: 64, rotate: idx % 2 ? 3.2 : -3.2 },
                show: { opacity: 1, y: 0, rotate: 0, ...show },
            };
        case 'rise':
        default:
            return { hidden: { opacity: 0, y: 46 }, show: { opacity: 1, y: 0, ...show } };
    }
}

function itemVariants(fx: KitFx, idx: number, dur: number): Variants {
    const t = { duration: dur * 0.75, ease: EASE };
    switch (fx) {
        case 'focus':
            return { hidden: { opacity: 0, filter: 'blur(6px)' }, show: { opacity: 1, filter: 'blur(0px)', transition: t } };
        case 'sweep':
            return { hidden: { opacity: 0, x: idx % 2 ? 24 : -24 }, show: { opacity: 1, x: 0, transition: t } };
        case 'bloom':
        case 'iris':
            return { hidden: { opacity: 0, scale: 0.94 }, show: { opacity: 1, scale: 1, transition: t } };
        case 'tilt':
            return { hidden: { opacity: 0, y: 14, rotate: -1.2 }, show: { opacity: 1, y: 0, rotate: 0, transition: t } };
        default:
            return { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: t } };
    }
}

const decoVariants = (dur: number): Variants => ({
    hidden: { opacity: 0, scale: 0.6, rotate: -10 },
    show: { opacity: 1, scale: 1, rotate: 0, transition: { duration: dur * 1.3, delay: dur * 0.45, ease: EASE } },
});

/** One revealed block inside a kit section (staggers after the card lands). */
export function Rv({ children, style }: { children: ReactNode; style?: CSSProperties }) {
    const v = useContext(ItemCtx);
    if (!v) return <div style={style}>{children}</div>;
    return (
        <motion.div variants={v} style={style}>
            {children}
        </motion.div>
    );
}

// ---------------------------------------------------------------------------
//  Skins
// ---------------------------------------------------------------------------

function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Deckled top + bottom edge for torn paper. */
function tornClip(seed: number): string {
    const r = rng(seed * 7919 + 13);
    const top: string[] = [];
    const bot: string[] = [];
    for (let i = 0; i <= 25; i++) top.push(`${i * 4}% ${(r() * 6).toFixed(1)}px`);
    for (let i = 25; i >= 0; i--) bot.push(`${i * 4}% calc(100% - ${(r() * 6).toFixed(1)}px)`);
    return `polygon(${[...top, ...bot].join(',')})`;
}

const line = (inset: number | string, color: string, radius: CSSProperties['borderRadius'] = 2, w = 1, extra?: CSSProperties): ReactNode => (
    <div aria-hidden="true" style={{ position: 'absolute', inset, border: `${w}px solid ${color}`, borderRadius: radius, pointerEvents: 'none', ...extra }} />
);

function FlourishCorner({ color, style }: { color: string; style: CSSProperties }) {
    return (
        <svg aria-hidden="true" width="46" height="46" viewBox="0 0 46 46" style={{ position: 'absolute', ...style }}>
            <path d="M3 44 V15 Q3 3 15 3 H44" fill="none" stroke={color} strokeWidth="1.3" />
            <path d="M9 36 C9 18 18 9 36 9" fill="none" stroke={color} strokeWidth="0.8" />
            <path d="M15 15 q9 -1 12 -10 q-10 2 -12 10z" fill={color} opacity=".85" />
            <path d="M15 15 q-1 9 -10 12 q2 -10 10 -12z" fill={color} opacity=".85" />
            <circle cx="15" cy="15" r="2.2" fill={color} />
        </svg>
    );
}

/** The background layers of a skin (absolutely positioned behind the content). */
function SkinBack({ skin, look, idx, seal }: { skin: KitSkin; look: KitLook; idx: number; seal: string }) {
    const tex: CSSProperties = look.image ? { backgroundImage: `url("${look.image}")`, backgroundSize: 'cover', backgroundBlendMode: 'multiply' } : {};
    const ink = look.ink;
    const shadow = '0 16px 44px rgba(0,0,0,0.11), 0 2px 6px rgba(0,0,0,0.05)';
    switch (skin) {
        case 'arch':
            return (
                <>
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: look.surface, borderRadius: '999px 999px 10px 10px', boxShadow: shadow, ...tex }} />
                    {line(9, alpha(ink, 0.75), '999px 999px 5px 5px', 1.2)}
                    {line(15, alpha(ink, 0.35), '999px 999px 3px 3px', 0.6)}
                    <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: 3, width: 11, height: 11, marginLeft: -5.5, background: ink, transform: 'rotate(45deg)' }} />
                </>
            );
        case 'mihrab':
            return (
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>
                    <svg viewBox="0 0 200 70" width="100%" style={{ display: 'block', flex: '0 0 auto', marginBottom: -1 }}>
                        <path d="M0 70 V50 C0 38 18 32 40 26 C70 18 92 10 100 0 C108 10 130 18 160 26 C182 32 200 38 200 50 V70Z" fill={look.solid} />
                        <path d="M9 71 V52 C9 42 25 37 45 32 C72 25 92 18 100 10 C108 18 128 25 155 32 C175 37 191 42 191 52 V71" fill="none" stroke={alpha(ink, 0.8)} strokeWidth="1" vectorEffect="non-scaling-stroke" />
                        <path d="M100 -6 l3 6 -3 6 -3 -6z" fill={ink} transform="translate(0 6)" />
                    </svg>
                    <div style={{ position: 'relative', flex: '1 1 auto', background: look.solid, borderRadius: '0 0 6px 6px', boxShadow: '0 16px 26px -10px rgba(0,0,0,0.16)' }}>
                        <div style={{ position: 'absolute', left: '4.5%', right: '4.5%', top: 0, bottom: 10, borderLeft: `1px solid ${alpha(ink, 0.8)}`, borderRight: `1px solid ${alpha(ink, 0.8)}`, borderBottom: `1px solid ${alpha(ink, 0.8)}`, borderRadius: '0 0 3px 3px' }} />
                    </div>
                </div>
            );
        case 'torn': {
            const clip = tornClip(idx + 3);
            return (
                <>
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, transform: 'translate(2px, 5px)', background: 'rgba(0,0,0,0.13)', clipPath: clip }} />
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: look.solid, clipPath: clip, ...tex }} />
                    {idx % 3 === 0 ? (
                        <span aria-hidden="true" style={{ position: 'absolute', top: -10, left: '50%', width: 92, height: 24, marginLeft: -46, background: alpha(ink, 0.28), transform: 'rotate(-3deg)', boxShadow: '0 1px 2px rgba(0,0,0,0.08)' }} />
                    ) : idx % 3 === 1 ? (
                        <>
                            <span aria-hidden="true" style={{ position: 'absolute', top: -6, left: 18, width: 64, height: 20, background: alpha(ink, 0.26), transform: 'rotate(-28deg)' }} />
                            <span aria-hidden="true" style={{ position: 'absolute', top: -6, right: 18, width: 64, height: 20, background: alpha(ink, 0.26), transform: 'rotate(28deg)' }} />
                        </>
                    ) : (
                        <WaxSeal ink={ink} label={seal} style={{ top: -20, right: 22 }} size={46} />
                    )}
                </>
            );
        }
        case 'framed':
            return (
                <>
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: look.surface, boxShadow: shadow, borderRadius: 2, ...tex }} />
                    {line(6, alpha(ink, 0.9), 1, 1.4)}
                    {line(11, alpha(ink, 0.45), 1, 0.7)}
                    <FlourishCorner color={ink} style={{ left: 2, top: 2 }} />
                    <FlourishCorner color={ink} style={{ right: 2, top: 2, transform: 'scaleX(-1)' }} />
                    <FlourishCorner color={ink} style={{ left: 2, bottom: 2, transform: 'scaleY(-1)' }} />
                    <FlourishCorner color={ink} style={{ right: 2, bottom: 2, transform: 'scale(-1,-1)' }} />
                </>
            );
        case 'scallop': {
            const dot = (pos: string) => `radial-gradient(circle at ${pos}, ${look.solid} 9.4px, transparent 10px)`;
            return (
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
                    <div style={{ position: 'absolute', inset: 10, background: look.solid, ...tex }} />
                    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 20, backgroundImage: dot('10px 10px'), backgroundSize: '20px 20px', backgroundRepeat: 'repeat-x', backgroundPosition: 'center top' }} />
                    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 20, backgroundImage: dot('10px 10px'), backgroundSize: '20px 20px', backgroundRepeat: 'repeat-x', backgroundPosition: 'center bottom' }} />
                    <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 20, backgroundImage: dot('10px 10px'), backgroundSize: '20px 20px', backgroundRepeat: 'repeat-y', backgroundPosition: 'left center' }} />
                    <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: 20, backgroundImage: dot('10px 10px'), backgroundSize: '20px 20px', backgroundRepeat: 'repeat-y', backgroundPosition: 'right center' }} />
                    <div style={{ position: 'absolute', inset: 20, border: `1.5px dotted ${alpha(ink, 0.6)}`, borderRadius: 4 }} />
                </div>
            );
        }
        case 'veil':
            return (
                <>
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: look.surface, borderRadius: 2, ...tex }} />
                    <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: 0, width: 1, height: 34, background: alpha(ink, 0.7) }} />
                    <div aria-hidden="true" style={{ position: 'absolute', left: '50%', bottom: 0, width: 1, height: 34, background: alpha(ink, 0.7) }} />
                </>
            );
        case 'letter':
            return (
                <>
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: look.surface, borderRadius: 3, boxShadow: shadow, ...tex }} />
                    {line(8, alpha(ink, 0.5), 2)}
                    {idx % 2 === 0 ? (
                        <svg aria-hidden="true" viewBox="0 0 100 20" preserveAspectRatio="none" width="100%" height="56" style={{ position: 'absolute', left: 0, top: 0 }}>
                            <path d="M0 0 L50 19 L100 0" fill={alpha(ink, 0.07)} stroke={alpha(ink, 0.55)} strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
                        </svg>
                    ) : (
                        <>
                            <svg aria-hidden="true" viewBox="0 0 100 20" preserveAspectRatio="none" width="100%" height="56" style={{ position: 'absolute', left: 0, bottom: 0 }}>
                                <path d="M0 20 L50 1 L100 20" fill={alpha(ink, 0.07)} stroke={alpha(ink, 0.55)} strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
                            </svg>
                            <WaxSeal ink={ink} label={seal} style={{ bottom: 16, left: '50%', marginLeft: -22 }} size={44} />
                        </>
                    )}
                </>
            );
        case 'paper':
        default:
            return (
                <>
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: look.surface, borderRadius: 6, boxShadow: shadow, ...tex }} />
                    {line(8, alpha(ink, 0.55), 3)}
                    {[{ left: 4, top: 4 }, { right: 4, top: 4 }, { left: 4, bottom: 4 }, { right: 4, bottom: 4 }].map((p, i) => (
                        <span key={i} aria-hidden="true" style={{ position: 'absolute', width: 8, height: 8, background: ink, transform: 'rotate(45deg)', ...p }} />
                    ))}
                </>
            );
    }
}

export function WaxSeal({ ink, label, style, size = 48 }: { ink: string; label: string; style?: CSSProperties; size?: number }) {
    return (
        <span
            aria-hidden="true"
            style={{
                position: 'absolute', width: size, height: size, borderRadius: '50%', zIndex: 2,
                background: `radial-gradient(circle at 34% 30%, ${alpha('#ffffff', 0.35)}, transparent 42%), ${ink}`,
                boxShadow: `0 3px 8px rgba(0,0,0,0.28), inset 0 0 0 3px ${alpha('#ffffff', 0.16)}, inset 0 0 0 6px ${alpha('#000000', 0.08)}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'rgba(255,255,255,0.92)', fontFamily: 'Georgia, serif', fontSize: size * 0.27, letterSpacing: 0.4,
                textShadow: '0 1px 1px rgba(0,0,0,0.35)',
                ...style,
            }}
        >
            {label}
        </span>
    );
}

const SKIN_PAD: Record<KitSkin, string> = {
    paper: 'clamp(40px, 9vw, 58px) clamp(22px, 6vw, 38px)',
    arch: 'clamp(84px, 24vw, 128px) clamp(24px, 6.5vw, 40px) clamp(40px, 9vw, 56px)',
    mihrab: 'clamp(70px, 20vw, 110px) clamp(26px, 7vw, 42px) clamp(42px, 9vw, 58px)',
    torn: 'clamp(44px, 10vw, 62px) clamp(24px, 6.5vw, 40px)',
    framed: 'clamp(48px, 11vw, 66px) clamp(28px, 7vw, 44px)',
    scallop: 'clamp(48px, 11vw, 64px) clamp(32px, 8vw, 46px)',
    veil: 'clamp(54px, 12vw, 72px) clamp(20px, 5.5vw, 36px)',
    letter: 'clamp(58px, 14vw, 76px) clamp(24px, 6.5vw, 40px) clamp(86px, 22vw, 104px)',
};

/**
 * A section dressed in the kit's skin, entering with the kit's scroll effect.
 * `lead` renders above the card (a painted interlude band).
 */
export function KitShell({
    kit, look, idx, art, seal, animate, dur, lead, children,
}: {
    kit: Required<SectionKit>; look: KitLook; idx: number; art?: string; seal: string; animate: boolean; dur: number; lead?: ReactNode; children: ReactNode;
}) {
    const fx = kit.fx;
    const cardV = useMemo(() => cardVariants(fx, idx, dur), [fx, idx, dur]);
    const itemV = useMemo(() => itemVariants(fx, idx, dur), [fx, idx, dur]);
    const decoV = useMemo(() => decoVariants(dur), [dur]);
    const on = animate && fx !== 'none';

    const sprig = kit.scatter && art ? (
        <div
            aria-hidden="true"
            style={{
                position: 'absolute', zIndex: 0, pointerEvents: 'none', width: 'min(32vw, 136px)',
                ...(idx % 2 === 0 ? { left: -28, top: kit.skin === 'arch' || kit.skin === 'mihrab' ? 24 : -44 } : { right: -28, bottom: -46 }),
            }}
        >
            <div className="pkk-px" style={{ ['--pkk-a' as string]: '22px', ['--pkk-b' as string]: '-22px', ['--pkk-r' as string]: idx % 2 ? '6deg' : '-6deg' } as CSSProperties}>
                {on ? (
                    <motion.img variants={decoV} src={artSrc(art, 'sprig')} alt="" loading="lazy" decoding="async" draggable={false} style={{ display: 'block', width: '100%', height: 'auto', transform: idx % 2 ? 'rotate(180deg)' : undefined }} />
                ) : (
                    <img src={artSrc(art, 'sprig')} alt="" loading="lazy" decoding="async" draggable={false} style={{ display: 'block', width: '100%', height: 'auto', transform: idx % 2 ? 'rotate(180deg)' : undefined }} />
                )}
            </div>
        </div>
    ) : null;

    const cardStyle: CSSProperties = {
        position: 'relative', maxWidth: kit.skin === 'arch' ? 480 : 540, margin: '0 auto', padding: SKIN_PAD[kit.skin],
        transformOrigin: fx === 'unfold' ? '50% 0%' : '50% 50%',
    };
    const inner = (
        <>
            <SkinBack skin={kit.skin} look={look} idx={idx} seal={seal} />
            <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
        </>
    );

    return (
        <section style={{ position: 'relative', padding: 'clamp(18px, 4.5vw, 30px) 18px', contentVisibility: 'auto', containIntrinsicSize: '1px 620px' }}>
            {lead}
            {on ? (
                <motion.div initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.14 }} style={{ position: 'relative', maxWidth: 560, margin: '0 auto' }}>
                    <ItemCtx.Provider value={itemV}>
                        <motion.div variants={cardV} style={{ ...cardStyle, zIndex: 1 }}>
                            {inner}
                        </motion.div>
                    </ItemCtx.Provider>
                    {sprig}
                </motion.div>
            ) : (
                <div style={{ position: 'relative', maxWidth: 560, margin: '0 auto' }}>
                    <div style={{ ...cardStyle, zIndex: 1 }}>{inner}</div>
                    {sprig}
                </div>
            )}
        </section>
    );
}

// ---------------------------------------------------------------------------
//  Interludes — painted flower bands between sections
// ---------------------------------------------------------------------------

export function KitInterludeBand({ kind, art, flip, ink }: { kind: Required<SectionKit>['interlude']; art?: string; flip?: boolean; ink: string }) {
    if (kind === 'none' || !art) return null;
    if (kind === 'sprigs') {
        return (
            <div aria-hidden="true" className="pkk-grow" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, margin: '6px auto 18px', maxWidth: 360 }}>
                <img src={artSrc(art, 'sprig')} alt="" loading="lazy" decoding="async" style={{ width: 'min(26vw, 110px)', height: 'auto', transform: 'rotate(-35deg)' }} />
                <svg width="30" height="30" viewBox="-15 -15 30 30"><path d="M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3Z" fill={ink} /></svg>
                <img src={artSrc(art, 'sprig')} alt="" loading="lazy" decoding="async" style={{ width: 'min(26vw, 110px)', height: 'auto', transform: 'scaleX(-1) rotate(-35deg)' }} />
            </div>
        );
    }
    return (
        <div aria-hidden="true" className="pkk-grow" style={{ margin: kind === 'cascade' ? '0 -18px -26px' : '-6px -18px 4px', pointerEvents: 'none', position: 'relative', zIndex: 2 }}>
            <img
                src={artSrc(art, kind === 'cascade' ? 'cascade' : 'border')}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                style={{ display: 'block', width: '100%', maxWidth: 620, margin: '0 auto', height: 'auto', transform: flip ? 'scaleX(-1)' : undefined }}
            />
        </div>
    );
}

// ---------------------------------------------------------------------------
//  Dividers + headings
// ---------------------------------------------------------------------------

function Star8({ size, color }: { size: number; color: string }) {
    return (
        <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
            <rect x="-7" y="-7" width="14" height="14" fill="none" stroke={color} strokeWidth="1.2" />
            <rect x="-7" y="-7" width="14" height="14" fill="none" stroke={color} strokeWidth="1.2" transform="rotate(45)" />
            <circle r="2.2" fill={color} />
        </svg>
    );
}

export function KitOrnament({ kind, color, art, compact }: { kind: KitOrn; color: string; art?: string; compact?: boolean }) {
    const m = compact ? '10px auto 0' : '14px auto 0';
    switch (kind) {
        case 'sprig':
            return art ? (
                <img aria-hidden="true" src={artSrc(art, 'border')} alt="" loading="lazy" decoding="async" style={{ display: 'block', width: compact ? 120 : 150, height: 'auto', margin: compact ? '8px auto 0' : '10px auto 0' }} />
            ) : (
                <KitOrnament kind="vine" color={color} compact={compact} />
            );
        case 'flourish':
            return (
                <svg aria-hidden="true" width={200} height={26} viewBox="0 0 200 26" style={{ display: 'block', margin: m }}>
                    <path d="M100 13 C88 2 70 2 64 11 C60 17 68 21 72 16 C75 12 70 9 67 12" fill="none" stroke={color} strokeWidth="1.1" />
                    <path d="M100 13 C112 2 130 2 136 11 C140 17 132 21 128 16 C125 12 130 9 133 12" fill="none" stroke={color} strokeWidth="1.1" />
                    <path d="M64 13 H18 M136 13 H182" stroke={color} strokeWidth="0.9" />
                    <path d="M100 6 l4 7 -4 7 -4 -7z" fill={color} />
                    <circle cx="14" cy="13" r="1.8" fill={color} />
                    <circle cx="186" cy="13" r="1.8" fill={color} />
                </svg>
            );
        case 'dots':
            return (
                <svg aria-hidden="true" width={120} height={12} viewBox="0 0 120 12" style={{ display: 'block', margin: m }}>
                    <path d="M8 6 H44 M76 6 H112" stroke={color} strokeWidth="0.8" />
                    <circle cx="52" cy="6" r="1.6" fill={color} />
                    <circle cx="60" cy="6" r="2.6" fill={color} />
                    <circle cx="68" cy="6" r="1.6" fill={color} />
                </svg>
            );
        case 'star':
            return (
                <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, margin: m }}>
                    <span style={{ width: 60, height: 1, background: `linear-gradient(90deg, transparent, ${color})` }} />
                    <span style={{ width: 5, height: 5, background: color, transform: 'rotate(45deg)' }} />
                    <Star8 size={22} color={color} />
                    <span style={{ width: 5, height: 5, background: color, transform: 'rotate(45deg)' }} />
                    <span style={{ width: 60, height: 1, background: `linear-gradient(270deg, transparent, ${color})` }} />
                </div>
            );
        case 'vine':
            return (
                <svg aria-hidden="true" width={190} height={24} viewBox="0 0 190 24" style={{ display: 'block', margin: m }}>
                    <path d="M10 12 C30 2 45 22 65 12 C80 4 88 8 95 12 C102 16 110 20 125 12 C145 2 160 22 180 12" fill="none" stroke={color} strokeWidth="1" />
                    {[[38, 8, -30], [72, 9, 30], [118, 15, -30], [152, 16, 30]].map(([x, y, r], i) => (
                        <ellipse key={i} cx={x} cy={y} rx="5" ry="2.2" fill={color} transform={`rotate(${r} ${x} ${y})`} opacity=".85" />
                    ))}
                    <circle cx="95" cy="12" r="2.6" fill={color} />
                </svg>
            );
        case 'heart':
            return (
                <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, margin: m }}>
                    <span style={{ width: 54, height: 1, background: color }} />
                    <Heart size={14} color={color} fill={color} />
                    <span style={{ width: 54, height: 1, background: color }} />
                </div>
            );
        case 'diamond':
        default:
            return (
                <svg aria-hidden="true" width={190} height={22} viewBox="0 0 210 22" style={{ display: 'block', margin: m }}>
                    <line x1="26" y1="11" x2="90" y2="11" stroke={color} strokeWidth={1.1} />
                    <line x1="120" y1="11" x2="184" y2="11" stroke={color} strokeWidth={1.1} />
                    <g transform="translate(105 11)">
                        <rect x="-5" y="-5" width="10" height="10" transform="rotate(45)" fill="none" stroke={color} strokeWidth={1} />
                        <circle r="1.8" fill={color} />
                    </g>
                    <circle cx="20" cy="11" r="1.6" fill={color} />
                    <circle cx="190" cy="11" r="1.6" fill={color} />
                </svg>
            );
    }
}

export function KitHeading({
    style, orn, theme, look, eyebrow, title, icon, art,
}: {
    style: KitHead; orn: KitOrn; theme: KitTheme; look: KitLook; eyebrow?: string; title: string; icon?: ReactNode; art?: string;
}) {
    const eyebrowEl = eyebrow ? (
        <div style={{ fontFamily: SANS, fontSize: 11.5, letterSpacing: '0.3em', textTransform: 'uppercase', color: theme.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
            {icon}
            <span>{eyebrow}</span>
        </div>
    ) : null;
    const titleStyle: CSSProperties = { fontFamily: theme.head, fontSize: 'clamp(27px, 6.6vw, 40px)', fontWeight: 500, color: theme.primary, margin: 0, lineHeight: 1.12 };
    let body: ReactNode;
    switch (style) {
        case 'script':
            body = (
                <>
                    <h2 style={{ ...titleStyle, fontFamily: theme.names, fontSize: 'clamp(32px, 8.4vw, 50px)', fontWeight: 400 }}>{title}</h2>
                    <div style={{ marginTop: 6 }}>{eyebrowEl}</div>
                    <KitOrnament kind={orn} color={theme.accent} art={art} compact />
                </>
            );
            break;
        case 'flank':
            body = (
                <>
                    {eyebrowEl}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 8 }}>
                        <span aria-hidden="true" style={{ flex: '0 1 56px', height: 1, background: theme.accent }} />
                        <h2 style={{ ...titleStyle, fontSize: 'clamp(25px, 6.2vw, 36px)' }}>{title}</h2>
                        <span aria-hidden="true" style={{ flex: '0 1 56px', height: 1, background: theme.accent }} />
                    </div>
                    <KitOrnament kind={orn} color={theme.accent} art={art} compact />
                </>
            );
            break;
        case 'medallion':
            body = (
                <>
                    <div aria-hidden="true" style={{ width: 58, height: 58, margin: '0 auto 12px', borderRadius: '50%', border: `1px solid ${theme.accent}`, boxShadow: `0 0 0 4px ${alpha(look.ink, 0.12)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.accent }}>
                        {icon ?? <Sparkles size={20} />}
                    </div>
                    <h2 style={titleStyle}>{title}</h2>
                    {eyebrow && <div style={{ marginTop: 8, fontFamily: theme.head, fontStyle: 'italic', fontSize: 16, color: theme.secondary }}>{eyebrow}</div>}
                    <KitOrnament kind={orn} color={theme.accent} art={art} compact />
                </>
            );
            break;
        case 'ribbon':
            body = (
                <>
                    {eyebrowEl}
                    <div style={{ position: 'relative', display: 'inline-block', marginTop: 10 }}>
                        <span aria-hidden="true" style={{ position: 'absolute', top: 7, left: -18, width: 30, height: '100%', background: alpha(theme.accent, 0.7), clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 9px 50%)' }} />
                        <span aria-hidden="true" style={{ position: 'absolute', top: 7, right: -18, width: 30, height: '100%', background: alpha(theme.accent, 0.7), clipPath: 'polygon(0 0, 100% 0, calc(100% - 9px) 50%, 100% 100%, 0 100%)' }} />
                        <h2 style={{ ...titleStyle, position: 'relative', fontSize: 'clamp(20px, 5.2vw, 28px)', color: look.solid, background: theme.accent, padding: '7px 26px 9px', letterSpacing: '0.04em', boxShadow: '0 4px 10px rgba(0,0,0,0.12)' }}>{title}</h2>
                    </div>
                    <KitOrnament kind={orn} color={theme.accent} art={art} compact />
                </>
            );
            break;
        case 'khat':
            body = (
                <>
                    {eyebrowEl}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 8 }}>
                        <Star8 size={18} color={theme.accent} />
                        <h2 style={titleStyle}>{title}</h2>
                        <Star8 size={18} color={theme.accent} />
                    </div>
                    <KitOrnament kind={orn} color={theme.accent} art={art} compact />
                </>
            );
            break;
        case 'classic':
        default:
            body = (
                <>
                    {eyebrowEl}
                    <h2 style={{ ...titleStyle, marginTop: eyebrow ? 8 : 0 }}>{title}</h2>
                    <KitOrnament kind={orn} color={theme.accent} art={art} />
                </>
            );
    }
    return (
        <Rv style={{ textAlign: 'center', marginBottom: 28 }}>
            {body}
        </Rv>
    );
}

// ---------------------------------------------------------------------------
//  Countdown
// ---------------------------------------------------------------------------

export interface KitTime { days: number; hours: number; minutes: number; seconds: number }

export function KitCountdown({ style, t, theme, look, labels }: { style: KitCount; t: KitTime; theme: KitTheme; look: KitLook; labels: [string, string, string, string] }) {
    const units: [number, string, number][] = [
        [t.days, labels[0], 1 - Math.min(t.days, 365) / 365],
        [t.hours, labels[1], t.hours / 24],
        [t.minutes, labels[2], t.minutes / 60],
        [t.seconds, labels[3], t.seconds / 60],
    ];
    const num: CSSProperties = { fontFamily: theme.head, color: theme.primary, lineHeight: 1, fontVariantNumeric: 'tabular-nums' };
    const lab: CSSProperties = { fontFamily: SANS, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: theme.secondary, marginTop: 7 };
    const grid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 'clamp(6px, 2vw, 12px)', maxWidth: 380, margin: '26px auto 0' };
    const pad = (n: number) => String(n).padStart(2, '0');
    switch (style) {
        case 'circles':
            return (
                <Rv style={grid}>
                    {units.map(([v, l, f], i) => {
                        const C = 2 * Math.PI * 27;
                        return (
                            <div key={i} style={{ position: 'relative', aspectRatio: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                <svg viewBox="0 0 64 64" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                                    <circle cx="32" cy="32" r="27" fill={alpha(look.solid, 0.5)} stroke={alpha(theme.accent, 0.22)} strokeWidth="2" />
                                    <circle cx="32" cy="32" r="27" fill="none" stroke={theme.accent} strokeWidth="2.4" strokeLinecap="round" strokeDasharray={`${(C * Math.max(0.02, f)).toFixed(1)} ${C.toFixed(1)}`} />
                                </svg>
                                <div style={{ ...num, position: 'relative', fontSize: 'clamp(19px, 5.4vw, 26px)' }}>{i ? pad(v) : v}</div>
                                <div style={{ ...lab, position: 'relative', marginTop: 3, fontSize: 8.5, letterSpacing: '0.14em' }}>{l}</div>
                            </div>
                        );
                    })}
                </Rv>
            );
        case 'inline':
            return (
                <Rv style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 'clamp(2px, 1vw, 8px)', marginTop: 26 }}>
                    {units.map(([v, l], i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 'clamp(2px, 1vw, 8px)' }}>
                            <div style={{ textAlign: 'center', minWidth: 0 }}>
                                <div style={{ ...num, fontSize: 'clamp(28px, 8.4vw, 48px)', fontWeight: 400 }}>{i ? pad(v) : v}</div>
                                <div style={{ ...lab, fontSize: 9, letterSpacing: '0.14em' }}>{l}</div>
                            </div>
                            {i < 3 && <div style={{ ...num, color: theme.accent, fontSize: 'clamp(22px, 6.6vw, 38px)', lineHeight: 1.1 }}>:</div>}
                        </div>
                    ))}
                </Rv>
            );
        case 'tiles':
            return (
                <Rv style={grid}>
                    {units.map(([v, l], i) => (
                        <div key={i} style={{ textAlign: 'center' }}>
                            <div style={{ position: 'relative', padding: '14px 0 12px', borderRadius: 8, background: theme.primary, boxShadow: '0 8px 18px rgba(0,0,0,0.16)' }}>
                                <div style={{ ...num, color: look.solid, fontSize: 'clamp(24px, 7vw, 34px)', fontWeight: 600 }}>{i ? pad(v) : v}</div>
                                <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 1, background: alpha('#000000', 0.25) }} />
                            </div>
                            <div style={lab}>{l}</div>
                        </div>
                    ))}
                </Rv>
            );
        case 'arches':
            return (
                <Rv style={grid}>
                    {units.map(([v, l], i) => (
                        <div key={i} style={{ textAlign: 'center', padding: '22px 0 12px', borderRadius: '999px 999px 6px 6px', border: `1px solid ${alpha(theme.accent, 0.7)}`, background: alpha(look.solid, 0.55) }}>
                            <div style={{ ...num, fontSize: 'clamp(22px, 6.4vw, 32px)' }}>{i ? pad(v) : v}</div>
                            <div style={{ ...lab, fontSize: 9 }}>{l}</div>
                        </div>
                    ))}
                </Rv>
            );
        case 'boxes':
        default:
            return (
                <Rv style={grid}>
                    {units.map(([v, l], i) => (
                        <div key={i} style={{ textAlign: 'center', padding: '14px 0 12px', borderRadius: 6, border: `1px solid ${alpha(theme.accent, 0.55)}`, background: alpha(look.solid, 0.6), boxShadow: '0 6px 16px rgba(0,0,0,0.06)' }}>
                            <div style={{ ...num, fontSize: 'clamp(24px, 7vw, 34px)' }}>{i ? pad(v) : v}</div>
                            <div style={{ ...lab, fontSize: 9 }}>{l}</div>
                        </div>
                    ))}
                </Rv>
            );
    }
}

// ---------------------------------------------------------------------------
//  Date — calendar page / stacked / plain
// ---------------------------------------------------------------------------

const WEEK: Record<string, string[]> = {
    bm: ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'],
    en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    zh: ['日', '一', '二', '三', '四', '五', '六'],
};
const LOCALE: Record<string, string> = { bm: 'ms-MY', en: 'en-GB', zh: 'zh-CN' };

function ymd(iso?: string): [number, number, number] | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
    return m ? [+m[1], +m[2] - 1, +m[3]] : null;
}

export function KitDateBlock({ style, iso, theme, look, dateLabel, timeLabel, hijriLabel }: {
    style: KitDate; iso?: string; theme: KitTheme; look: KitLook; dateLabel?: string; timeLabel?: string; hijriLabel?: string;
}) {
    const { lang } = useLang();
    const d = ymd(iso);
    const extra = (
        <>
            {timeLabel && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, color: theme.secondary, fontSize: 16 }}>
                    <Clock size={15} color={theme.accent} />
                    {timeLabel}
                </div>
            )}
            {hijriLabel && <div style={{ marginTop: 4, color: theme.secondary, fontStyle: 'italic', fontSize: 15 }}>{hijriLabel}</div>}
        </>
    );
    if (style === 'calendar' && d) {
        const [y, mo, day] = d;
        const first = new Date(y, mo, 1).getDay();
        const days = new Date(y, mo + 1, 0).getDate();
        const cells: (number | null)[] = [...Array.from({ length: first }, () => null), ...Array.from({ length: days }, (_, i) => i + 1)];
        const month = new Intl.DateTimeFormat(LOCALE[lang] ?? 'ms-MY', { month: 'long' }).format(new Date(y, mo, 1));
        return (
            <Rv style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: theme.names, fontSize: 'clamp(30px, 8vw, 44px)', color: theme.primary, lineHeight: 1.1 }}>{month}</div>
                <div style={{ fontFamily: SANS, fontSize: 12, letterSpacing: '0.42em', color: theme.accent, marginTop: 2 }}>{y}</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px 0', maxWidth: 320, margin: '16px auto 0', fontFamily: theme.head }}>
                    {(WEEK[lang] ?? WEEK.bm).map((w, i) => (
                        <div key={`w${i}`} style={{ fontFamily: SANS, fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: theme.secondary, paddingBottom: 6, borderBottom: `1px solid ${alpha(theme.accent, 0.35)}` }}>{w}</div>
                    ))}
                    {cells.map((c, i) => (
                        <div key={i} style={{ position: 'relative', height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: c === day ? theme.primary : alpha(theme.text, 0.62), fontWeight: c === day ? 700 : 400 }}>
                            {c === day && (
                                <svg aria-hidden="true" viewBox="0 0 40 36" style={{ position: 'absolute', inset: '-4px -2px', width: 'calc(100% + 4px)', height: 'calc(100% + 8px)' }}>
                                    <path d="M21 4 C33 3 38 12 36 20 C34 30 22 34 13 31 C4 28 2 18 6 11 C9 6 15 3 24 5" fill="none" stroke={theme.accent} strokeWidth="1.6" strokeLinecap="round" />
                                </svg>
                            )}
                            <span style={{ position: 'relative' }}>{c ?? ''}</span>
                            {c === day && <Heart size={9} color={theme.accent} fill={theme.accent} style={{ position: 'absolute', top: 1, right: 4 }} />}
                        </div>
                    ))}
                </div>
                {dateLabel && <div style={{ marginTop: 16, fontFamily: theme.head, fontSize: 'clamp(18px, 4.4vw, 23px)', color: theme.primary }}>{dateLabel}</div>}
                {extra}
            </Rv>
        );
    }
    if (style === 'stack' && d) {
        const [y, mo, day] = d;
        const dt = new Date(y, mo, day);
        const loc = LOCALE[lang] ?? 'ms-MY';
        const wd = new Intl.DateTimeFormat(loc, { weekday: 'long' }).format(dt);
        const mn = new Intl.DateTimeFormat(loc, { month: 'long' }).format(dt);
        const side: CSSProperties = { flex: '1 1 0', fontFamily: SANS, fontSize: 12, letterSpacing: '0.24em', textTransform: 'uppercase', color: theme.secondary, padding: '10px 0', borderTop: `1px solid ${theme.accent}`, borderBottom: `1px solid ${theme.accent}` };
        return (
            <Rv style={{ textAlign: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, maxWidth: 360, margin: '0 auto' }}>
                    <div style={side}>{wd}</div>
                    <div style={{ fontFamily: theme.head, fontSize: 'clamp(58px, 17vw, 84px)', color: theme.primary, lineHeight: 1, padding: '0 4px' }}>{day}</div>
                    <div style={side}>{mn} {y}</div>
                </div>
                {extra}
            </Rv>
        );
    }
    return (
        <Rv style={{ textAlign: 'center' }}>
            {dateLabel && <div style={{ fontFamily: theme.head, fontSize: 'clamp(22px, 5.4vw, 30px)', color: theme.primary }}>{dateLabel}</div>}
            {extra}
        </Rv>
    );
}

// ---------------------------------------------------------------------------
//  Programme
// ---------------------------------------------------------------------------

function progIcon(title: string) {
    const t = title.toLowerCase();
    if (/nikah|akad|ijab|solemn|ceremony|仪式/.test(t)) return <Gem size={16} />;
    if (/makan|santap|jamuan|lunch|dinner|meal|feast|宴|餐/.test(t)) return <Utensils size={16} />;
    if (/gambar|foto|photo|拍照/.test(t)) return <Camera size={16} />;
    if (/selesai|bersurai|tamat|end|close|结束/.test(t)) return <Moon size={16} />;
    if (/pengantin|bride|groom|couple|新人/.test(t)) return <Heart size={16} />;
    if (/tetamu|kehadiran|ketibaan|tiba|guest|arrival|嘉宾|抵达/.test(t)) return <Users size={16} />;
    if (/masuk|sambut|welcome|入场/.test(t)) return <DoorOpen size={16} />;
    return <Clock size={16} />;
}

export function KitProgram({ style, items, theme }: { style: KitProgram; items: ProgramItem[]; theme: KitTheme }) {
    if (style === 'table') {
        return (
            <div style={{ maxWidth: 440, margin: '0 auto' }}>
                {items.map((it, i) => (
                    <Rv key={i} style={{ display: 'grid', gridTemplateColumns: '38% 1fr', gap: 14, alignItems: 'baseline', padding: '13px 4px', borderBottom: i < items.length - 1 ? `1px solid ${alpha(theme.accent, 0.3)}` : undefined, textAlign: 'left' }}>
                        <div style={{ fontFamily: theme.head, fontSize: 'clamp(16px, 4.2vw, 20px)', color: theme.accent, fontWeight: 600 }}>{it.time}</div>
                        <div style={{ fontFamily: theme.head, fontSize: 'clamp(16px, 4.2vw, 20px)', color: theme.primary, lineHeight: 1.35 }}>{it.title}</div>
                    </Rv>
                ))}
            </div>
        );
    }
    if (style === 'icons') {
        return (
            <div style={{ position: 'relative', maxWidth: 460, margin: '0 auto' }}>
                <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: 18, bottom: 18, width: 1, background: alpha(theme.accent, 0.5) }} />
                {items.map((it, i) => {
                    const right = i % 2 === 1;
                    return (
                        <Rv key={i} style={{ position: 'relative', display: 'grid', gridTemplateColumns: '1fr 46px 1fr', alignItems: 'center', gap: 10, marginBottom: 18 }}>
                            <div style={{ textAlign: 'right', visibility: right ? 'hidden' : undefined }}>
                                <div style={{ fontFamily: SANS, fontSize: 11.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: theme.accent, fontWeight: 700 }}>{it.time}</div>
                                <div style={{ fontFamily: theme.head, fontSize: 'clamp(16px, 4.2vw, 20px)', color: theme.primary, lineHeight: 1.3 }}>{it.title}</div>
                            </div>
                            <div style={{ position: 'relative', width: 46, height: 46, borderRadius: '50%', background: theme.accent, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 0 4px ${alpha(theme.accent, 0.18)}` }}>
                                {progIcon(it.title)}
                            </div>
                            <div style={{ textAlign: 'left', visibility: right ? undefined : 'hidden' }}>
                                <div style={{ fontFamily: SANS, fontSize: 11.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: theme.accent, fontWeight: 700 }}>{it.time}</div>
                                <div style={{ fontFamily: theme.head, fontSize: 'clamp(16px, 4.2vw, 20px)', color: theme.primary, lineHeight: 1.3 }}>{it.title}</div>
                            </div>
                        </Rv>
                    );
                })}
            </div>
        );
    }
    return (
        <div style={{ position: 'relative', maxWidth: 440, margin: '0 auto', textAlign: 'left' }}>
            <div aria-hidden="true" style={{ position: 'absolute', left: 17, top: 10, bottom: 10, width: 1, background: alpha(theme.accent, 0.5) }} />
            {items.map((it, i) => (
                <Rv key={i} style={{ position: 'relative', paddingLeft: 50, marginBottom: 20 }}>
                    <span aria-hidden="true" style={{ position: 'absolute', left: 4, top: 2, width: 27, height: 27, borderRadius: '50%', border: `1px solid ${theme.accent}`, background: theme.bg, color: theme.accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {progIcon(it.title)}
                    </span>
                    <div style={{ fontFamily: SANS, fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase', color: theme.accent, fontWeight: 700 }}>{it.time}</div>
                    <div style={{ fontFamily: theme.head, fontSize: 'clamp(18px, 4.6vw, 23px)', color: theme.primary, marginTop: 1, lineHeight: 1.3 }}>{it.title}</div>
                </Rv>
            ))}
        </div>
    );
}

// ---------------------------------------------------------------------------
//  Words that light up as they scroll past (prayer)
// ---------------------------------------------------------------------------

export function LitWords({ text }: { text: string }) {
    const parts = text.split(/(\s+)/);
    return (
        <>
            {parts.map((p, i) => (/^\s+$/.test(p) ? p : <span key={i} className="pkk-word">{p}</span>))}
        </>
    );
}

// ---------------------------------------------------------------------------
//  Preview stand-ins (demo cards have no wishes / photos yet)
// ---------------------------------------------------------------------------

const SAMPLE_WISHES: [string, string][] = [
    ['Selamat pengantin baru! Semoga berkekalan hingga ke jannah.', 'Kak Long & keluarga'],
    ['Barakallahu lakuma wa baraka alaikuma wa jama’a bainakuma fi khair.', 'Pak Su Hashim'],
    ['Tahniah kawan! Tak sabar nak datang meraikan hari bahagia kau.', 'Syafiq'],
];

export function SampleWishes({ theme, look }: { theme: KitTheme; look: KitLook }) {
    return (
        <div style={{ display: 'grid', gap: 12, maxWidth: 460, margin: '0 auto' }}>
            {SAMPLE_WISHES.map(([w, by], i) => (
                <Rv key={i} style={{ position: 'relative', textAlign: 'left', padding: '16px 18px 14px', background: alpha(look.solid, 0.62), border: `1px solid ${alpha(theme.accent, 0.35)}`, borderRadius: i % 2 ? '16px 16px 4px 16px' : '16px 16px 16px 4px' }}>
                    <div aria-hidden="true" style={{ position: 'absolute', top: 4, right: 12, fontFamily: 'Georgia, serif', fontSize: 40, lineHeight: 1, color: alpha(theme.accent, 0.35) }}>”</div>
                    <div style={{ fontFamily: theme.head, fontStyle: 'italic', fontSize: 16.5, lineHeight: 1.55, color: theme.primary }}>{w}</div>
                    <div style={{ marginTop: 6, fontFamily: SANS, fontSize: 12, letterSpacing: '0.08em', color: theme.accent }}>— {by}</div>
                </Rv>
            ))}
        </div>
    );
}

export function SamplePhotos({ theme, art, look }: { theme: KitTheme; art?: string; look: KitLook }) {
    const tilt = [-5, 3, -2];
    return (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 0, padding: '6px 0 10px' }}>
            {tilt.map((r, i) => (
                <Rv key={i} style={{ width: '34%', maxWidth: 170, margin: i === 1 ? '18px -10px 0' : 0, zIndex: i === 1 ? 2 : 1 }}>
                    <div style={{ background: '#fffdf9', padding: '8px 8px 26px', boxShadow: '0 10px 24px rgba(0,0,0,0.16)', transform: `rotate(${r}deg)` }}>
                        <div style={{ aspectRatio: '4 / 5', background: `linear-gradient(160deg, ${alpha(theme.accent, 0.22)}, ${alpha(look.ink, 0.08)})`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                            {art ? <img src={artSrc(art, 'sprig')} alt="" loading="lazy" decoding="async" style={{ width: '86%', height: 'auto', opacity: 0.9, transform: i % 2 ? 'scaleX(-1)' : undefined }} /> : <Camera size={22} color={theme.accent} />}
                        </div>
                    </div>
                </Rv>
            ))}
        </div>
    );
}
