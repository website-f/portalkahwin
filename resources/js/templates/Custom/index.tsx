// ============================================================
// CUSTOM — the config-driven no-code wedding-card ENGINE.
// A single component that renders ANY "custom" design from a
// CustomTemplateConfig (see ../customConfig.ts). Every visual knob
// — palette, heading font, cover reveal, ambient effect, decoration,
// per-section background + scroll animation, motion intensity — is
// read from `normalizeConfig(data.templateConfig)`.
//
// Self-contained: all ornaments are original inline SVG / CSS.
// No external images, fonts, CDNs, network requests or new deps.
// GPU-smooth (transform/opacity only, willChange), mobile-responsive,
// preview-aware and reduced-motion friendly.
// ============================================================

import { useEffect, useId, useMemo, useState } from 'react';import type { CSSProperties, ReactNode } from 'react';
import { PkSec } from '../PkSec';
import { splitFamily } from '../../components/InvitingHosts';
import { GiftQr } from '../../components/GiftQr';
import { motion, useReducedMotion } from 'framer-motion';
import {
    ChevronDown,
    Calendar,
    Clock,
    MapPin,
    Navigation,
    Phone,
    Copy,
    Check,
    Gift,
    Heart,
    Image as ImageIcon,
    Mail,
} from 'lucide-react';

import type { TemplateProps, ProgramItem, Contact } from '../types';
import { normalizeConfig } from '../customConfig';
import type {
    CustomPalette,
    CustomSectionConfig,
    CustomBackground,
    AmbientEffect,
    DecorationStyle,
    HeadingFont,
    CoverLayout,
} from '../customConfig';
import { useCardText } from '../cardText';
import { Ornament, isOrnament, SectionFrame, textureImage, artSrc } from './ornaments';
import type { SectionFrameKind } from './ornaments';
import { findCardFont, loadCardFont } from '../../lib/cardFonts';
import { mediaUrl } from '../../lib/base';
import { KIT_CSS, kitDefaults, KitShell, KitHeading, KitOrnament, KitCountdown, KitDateBlock, KitProgram, KitInterludeBand, LitWords, SampleWishes, SamplePhotos, Rv, WaxSeal as KitSeal } from './kit';
import type { KitLook } from './kit';

// ---------- typography ---------------------------------------------------
const SERIF = "'Cormorant Garamond', 'Playfair Display', Georgia, 'Times New Roman', serif";
const SANS = "'DM Sans', 'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const SCRIPT = "'Segoe Script', 'Brush Script MT', 'Comic Sans MS', cursive";
const ELEGANT = "'Playfair Display', 'Cormorant Garamond', Georgia, serif";
const MODERN = "'Poppins', 'Montserrat', 'DM Sans', system-ui, sans-serif";
const CUSTOM_HEAD = "'pkcustomhead', serif";
const BODY = "'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const ARABIC = "'Traditional Arabic', 'Scheherazade New', 'Amiri', 'Noto Naskh Arabic', serif";

/** Resolve the heading font family. When 'custom', use the uploaded face if a URL is present. */
function headingFont(h: HeadingFont, customUrl?: string): string {
    if (h === 'sans') return SANS;
    if (h === 'script') return SCRIPT;
    if (h === 'elegant') return ELEGANT;
    if (h === 'modern') return MODERN;
    if (h === 'custom') return customUrl ? CUSTOM_HEAD : SERIF;
    return SERIF;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_FLAP: [number, number, number, number] = [0.65, 0, 0.35, 1];
const EASE_CURTAIN: [number, number, number, number] = [0.76, 0, 0.24, 1];

// ---------- colour helpers ----------------------------------------------
function clampInt(n: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, Math.round(n)));
}

function parseHex(hex: string): [number, number, number] | null {
    let h = hex.trim().replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Add alpha to a hex colour; non-hex inputs pass through unchanged. */
function withAlpha(color: string, a: number): string {
    const p = parseHex(color);
    if (!p) return color;
    return `rgba(${p[0]}, ${p[1]}, ${p[2]}, ${a})`;
}

/** Blend two colours; non-hex inputs pass the first colour through. */
function mix(color: string, target: string, t: number): string {
    const a = parseHex(color);
    const b = parseHex(target);
    if (!a || !b) return color;
    const r = Math.round(a[0] + (b[0] - a[0]) * t);
    const g = Math.round(a[1] + (b[1] - a[1]) * t);
    const bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return `rgb(${r}, ${g}, ${bl})`;
}

/** Like mix(), but returns a #rrggbb hex so parseHex-based helpers can read it back. */
function mixHex(color: string, target: string, t: number): string {
    const a = parseHex(color);
    const b = parseHex(target);
    if (!a || !b) return color;
    const h = (n: number) => Math.round(n).toString(16).padStart(2, '0');
    return `#${h(a[0] + (b[0] - a[0]) * t)}${h(a[1] + (b[1] - a[1]) * t)}${h(a[2] + (b[2] - a[2]) * t)}`;
}

/** WCAG relative luminance of a hex colour (0 = black … 1 = white). */
function relLuminance(hex: string): number {
    const p = parseHex(hex);
    if (!p) return 1;
    const f = (c: number): number => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(p[0]) + 0.7152 * f(p[1]) + 0.0722 * f(p[2]);
}

/** WCAG contrast ratio between two hex colours (1 … 21). */
function contrastRatio(a: string, b: string): number {
    const la = relLuminance(a);
    const lb = relLuminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// ---------- theme --------------------------------------------------------
interface Theme {
    primary: string;
    secondary: string;
    accent: string;
    bg: string;
    text: string;
    card: string;
    line: string;
    head: string;
    /** Couple's names: the host's chosen font (--pk-name) → the design's name font → head. */
    names: string;
}

// =========================================================================
//  Ambient particle shapes (original inline SVG — transform/opacity only)
// =========================================================================

type ShapeKind =
    | 'petal'
    | 'sakura'
    | 'heart'
    | 'star'
    | 'sparkle'
    | 'snow'
    | 'leaf'
    | 'bubble'
    | 'confetti'
    | 'firefly'
    | 'butterfly'
    | 'bokeh'
    | 'dust'
    | 'rain'
    | 'ember'
    | 'feather'
    | 'note'
    | 'meteor';

function Shape({ kind, size, color }: { kind: ShapeKind; size: number; color: string }) {
    if (kind === 'petal') {
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <path d="M10 1 C 15 5 15 13 10 19 C 5 13 5 5 10 1 Z" fill={color} opacity={0.78} />
            </svg>
        );
    }
    if (kind === 'sakura') {
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                {[0, 72, 144, 216, 288].map((a) => (
                    <ellipse key={a} cx="10" cy="5" rx="2.6" ry="4.4" fill={color} opacity={0.82} transform={`rotate(${a} 10 10)`} />
                ))}
                <circle cx="10" cy="10" r="1.6" fill="#fff" opacity={0.55} />
            </svg>
        );
    }
    if (kind === 'heart') {
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <path d="M10 17.5 C 3 12.5 3.5 6 7 6 C 8.7 6 10 7.6 10 7.6 C 10 7.6 11.3 6 13 6 C 16.5 6 17 12.5 10 17.5 Z" fill={color} opacity={0.85} />
            </svg>
        );
    }
    if (kind === 'star') {
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <path d="M10 1 L12.4 7 L19 7.5 L14 12 L15.6 18.6 L10 15 L4.4 18.6 L6 12 L1 7.5 L7.6 7 Z" fill={color} opacity={0.9} />
            </svg>
        );
    }
    if (kind === 'sparkle') {
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <path d="M10 0 C 11 6 14 9 20 10 C 14 11 11 14 10 20 C 9 14 6 11 0 10 C 6 9 9 6 10 0 Z" fill={color} />
            </svg>
        );
    }
    if (kind === 'snow') {
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <circle cx="10" cy="10" r="5" fill={color} opacity={0.82} />
            </svg>
        );
    }
    if (kind === 'leaf') {
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <path d="M10 1 C 16 6 16 15 10 19 C 4 15 4 6 10 1 Z" fill={color} opacity={0.85} />
                <path d="M10 3 L10 18" stroke="rgba(0,0,0,0.15)" strokeWidth="0.8" fill="none" />
            </svg>
        );
    }
    if (kind === 'bubble') {
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <circle cx="10" cy="10" r="7" fill={color} opacity={0.12} stroke={color} strokeWidth="1" />
                <circle cx="7" cy="7" r="1.6" fill="#fff" opacity={0.5} />
            </svg>
        );
    }
    if (kind === 'firefly') {
        // small glowing dot — soft halo + bright core
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <circle cx="10" cy="10" r="8" fill={color} opacity={0.16} />
                <circle cx="10" cy="10" r="4" fill={color} opacity={0.4} />
                <circle cx="10" cy="10" r="2" fill="#fff" opacity={0.9} />
            </svg>
        );
    }
    if (kind === 'butterfly') {
        // two-wing silhouette (upper + lower wings, mirrored) with a slim body
        return (
            <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block' }}>
                <g fill={color}>
                    <path d="M12 12 C 6 3 1 5 3 11 C 4 14 9 14 12 12 Z" opacity={0.85} />
                    <path d="M12 12 C 5 14 2 17 5 20 C 8 22 11 17 12 12 Z" opacity={0.68} />
                    <path d="M12 12 C 18 3 23 5 21 11 C 20 14 15 14 12 12 Z" opacity={0.85} />
                    <path d="M12 12 C 19 14 22 17 19 20 C 16 22 13 17 12 12 Z" opacity={0.68} />
                </g>
                <ellipse cx="12" cy="12" rx="0.9" ry="5" fill={color} />
            </svg>
        );
    }
    if (kind === 'bokeh') {
        // soft translucent circle with a slightly brighter rim
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <circle cx="10" cy="10" r="9" fill={color} opacity={0.13} />
                <circle cx="10" cy="10" r="9" fill="none" stroke={color} strokeWidth="1.1" opacity={0.22} />
            </svg>
        );
    }
    if (kind === 'dust') {
        // a glowing gold mote — soft halo, warm ring and a bright core, so it
        // actually reads as shimmering dust rather than a faint dot.
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block', filter: 'drop-shadow(0 0 1.5px currentColor)' }}>
                <circle cx="10" cy="10" r="9" fill={color} opacity={0.22} />
                <circle cx="10" cy="10" r="5" fill={color} opacity={0.6} />
                <circle cx="10" cy="10" r="2" fill="#fff" opacity={0.95} />
            </svg>
        );
    }
    if (kind === 'ember') {
        // a warm rising spark — bright core with a soft radiant glow
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <circle cx="10" cy="10" r="8" fill={color} opacity={0.18} />
                <circle cx="10" cy="10" r="3.4" fill={color} opacity={0.7} />
                <circle cx="10" cy="9" r="1.5" fill="#fff" opacity={0.92} />
            </svg>
        );
    }
    if (kind === 'feather') {
        // a soft plume — central quill with a barbed vane
        return (
            <svg width={size} height={size} viewBox="0 0 20 24" style={{ display: 'block' }}>
                <path d="M10 1 C 3 7 3 16 8 23 C 9 21 9 18 10 16 C 11 18 11 21 12 23 C 17 16 17 7 10 1 Z" fill={color} opacity={0.8} />
                <path d="M10 3 L10 21" stroke="rgba(255,255,255,0.55)" strokeWidth="0.7" fill="none" />
                {[6, 9, 12, 15].map((y) => (
                    <g key={y} stroke={color} strokeWidth="0.5" opacity={0.5}>
                        <line x1="10" y1={y} x2={10 - (y / 3)} y2={y - 2} />
                        <line x1="10" y1={y} x2={10 + (y / 3)} y2={y - 2} />
                    </g>
                ))}
            </svg>
        );
    }
    if (kind === 'note') {
        // a music note (quaver) — filled head + stem + flag
        return (
            <svg width={size} height={size} viewBox="0 0 20 20" style={{ display: 'block' }}>
                <g fill={color} opacity={0.9}>
                    <ellipse cx="7" cy="15" rx="4" ry="3" transform="rotate(-18 7 15)" />
                    <rect x="10.2" y="3" width="1.7" height="11" />
                    <path d="M11.9 3 C 16 4 17 7 15.5 10 C 16 6.5 14 5 11.9 6 Z" />
                </g>
            </svg>
        );
    }
    if (kind === 'meteor') {
        // a shooting streak — long soft tail into a bright head (drawn along a
        // diagonal so it reads as motion even before it animates)
        return (
            <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: 'block' }}>
                <defs>
                    <linearGradient id="pk-meteor-g" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0" />
                        <stop offset="100%" stopColor={color} stopOpacity="0.85" />
                    </linearGradient>
                </defs>
                <line x1="4" y1="4" x2="30" y2="30" stroke="url(#pk-meteor-g)" strokeWidth="2.4" strokeLinecap="round" />
                <circle cx="31" cy="31" r="3.4" fill={color} />
                <circle cx="31" cy="31" r="1.5" fill="#fff" opacity={0.9} />
            </svg>
        );
    }
    if (kind === 'rain') {
        // slim translucent streak with a soft bright tip
        return (
            <svg width={Math.max(2, size * 0.18)} height={size * 1.4} viewBox="0 0 4 28" style={{ display: 'block' }}>
                <rect x="1" y="0" width="2" height="28" rx="1" fill={color} opacity={0.4} />
                <circle cx="2" cy="26" r="1.6" fill={color} opacity={0.7} />
            </svg>
        );
    }
    // confetti — a thin strip
    return (
        <svg width={size * 0.45} height={size} viewBox="0 0 9 20" style={{ display: 'block' }}>
            <rect x="0" y="0" width="9" height="20" rx="2" fill={color} />
        </svg>
    );
}

// =========================================================================
//  Ambient effect — fixed particle layer over the whole card
// =========================================================================

function Ambient({
    effect,
    color,
    palette,
    count,
    calm,
    simplify = false,
}: {
    effect: AmbientEffect;
    color: string;
    palette: CustomPalette;
    count: number;
    calm: boolean;
    /** Low-spec devices: drop the innermost per-particle animation wrappers. */
    simplify?: boolean;
}) {
    const items = useMemo(
        () =>
            Array.from({ length: count }, (_, i) => ({
                i,
                left: (i * 9.73 + 4) % 100,
                top: (i * 17.31 + 6) % 92,
                size: 10 + (i % 5) * 4,
                delay: (i % 7) * (calm ? 1.2 : 0.85),
            })),
        [count, calm],
    );

    if (effect === 'none') return null;

    const confettiColors = [color, palette.primary, palette.secondary, palette.accent];

    return (
        <div
            aria-hidden="true"
            style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 45 }}
        >
            {items.map(({ i, left, top, size, delay }) => {
                // In-place twinkle effects
                if (effect === 'stars' || effect === 'sparkles') {
                    const dur = (calm ? 3.8 : 2.8) + (i % 4) * 0.6;
                    const anim = effect === 'stars' ? 'pk-twinkle' : 'pk-sparkle';
                    return (
                        <span
                            key={i}
                            style={{
                                position: 'absolute',
                                top: `${top}%`,
                                left: `${left}%`,
                                animation: `${anim} ${dur}s ease-in-out ${delay}s infinite`,
                                willChange: 'transform, opacity',
                            }}
                        >
                            <Shape kind={effect === 'stars' ? 'star' : 'sparkle'} size={size} color={color} />
                        </span>
                    );
                }

                // Fireflies — drift around a fixed point while glowing on and off
                if (effect === 'fireflies') {
                    const dur = (calm ? 9 : 6) + (i % 5) * 1.2;
                    const glow = (calm ? 2.8 : 1.9) + (i % 3) * 0.5;
                    return (
                        <span
                            key={i}
                            style={{
                                position: 'absolute',
                                top: `${top}%`,
                                left: `${left}%`,
                                animation: `pk-drift ${dur}s ease-in-out ${delay}s infinite alternate`,
                                willChange: 'transform',
                            }}
                        >
                            <span style={{ display: 'block', animation: `pk-firefly ${glow}s ease-in-out ${delay}s infinite`, willChange: 'transform, opacity' }}>
                                <Shape kind="firefly" size={size * 0.7} color={color} />
                            </span>
                        </span>
                    );
                }

                // Rain — slim streaks falling fast and straight (no sway)
                if (effect === 'rain') {
                    const dur = (calm ? 1.5 : 1.05) + (i % 5) * 0.22;
                    return (
                        <span
                            key={i}
                            style={{
                                position: 'absolute',
                                top: 0,
                                left: `${left}%`,
                                animation: `pk-rain ${dur}s linear ${delay * 0.4}s infinite`,
                                willChange: 'transform',
                            }}
                        >
                            <Shape kind="rain" size={size} color={color} />
                        </span>
                    );
                }

                // Rising bubbles
                if (effect === 'bubbles') {
                    const dur = (calm ? 12 : 9) + (i % 5) * 1.5;
                    return (
                        <span
                            key={i}
                            style={{
                                position: 'absolute',
                                top: 0,
                                left: `${left}%`,
                                animation: `pk-rise ${dur}s linear ${delay}s infinite`,
                                willChange: 'transform',
                            }}
                        >
                            <Shape kind="bubble" size={size} color={color} />
                        </span>
                    );
                }

                // Bokeh — large soft orbs that slowly rise and fade
                if (effect === 'bokeh') {
                    const dur = (calm ? 20 : 15) + (i % 5) * 2.5;
                    return (
                        <span
                            key={i}
                            style={{
                                position: 'absolute',
                                top: 0,
                                left: `${left}%`,
                                animation: `pk-rise ${dur}s linear ${delay}s infinite`,
                                willChange: 'transform',
                            }}
                        >
                            <Shape kind="bokeh" size={size * 1.6} color={color} />
                        </span>
                    );
                }

                // Butterflies — drift downward, swaying, with fluttering wings
                if (effect === 'butterflies') {
                    const dur = (calm ? 15 : 11) + (i % 5) * 1.8;
                    const sway = (calm ? 4.2 : 3.2) + (i % 4) * 0.5;
                    const flutter = (calm ? 0.95 : 0.68) + (i % 3) * 0.14;
                    return (
                        <span
                            key={i}
                            style={{
                                position: 'absolute',
                                top: 0,
                                left: `${left}%`,
                                animation: `pk-fall ${dur}s linear ${delay}s infinite`,
                                willChange: 'transform',
                            }}
                        >
                            <span style={{ display: 'block', animation: `pk-sway ${sway}s ease-in-out ${delay}s infinite alternate`, willChange: 'transform' }}>
                                {simplify ? (
                                    <Shape kind="butterfly" size={size} color={color} />
                                ) : (
                                    <span style={{ display: 'block', animation: `pk-flutter ${flutter}s ease-in-out ${delay}s infinite`, willChange: 'transform' }}>
                                        <Shape kind="butterfly" size={size} color={color} />
                                    </span>
                                )}
                            </span>
                        </span>
                    );
                }

                // Golden dust — glowing motes drifting slowly down while shimmering.
                if (effect === 'dust') {
                    const dur = (calm ? 16 : 12) + (i % 6) * 1.5;
                    const sway = (calm ? 5 : 3.6) + (i % 4) * 0.7;
                    const tw = 2 + (i % 4) * 0.55;
                    const speck = <Shape kind="dust" size={8 + (i % 4) * 3} color={color} />;
                    return (
                        <span
                            key={i}
                            style={{
                                position: 'absolute',
                                top: 0,
                                left: `${left}%`,
                                animation: `pk-fall ${dur}s linear ${delay}s infinite`,
                                willChange: 'transform',
                            }}
                        >
                            {simplify ? speck : (
                                <span style={{ display: 'block', animation: `pk-sway ${sway}s ease-in-out ${delay}s infinite alternate`, willChange: 'transform' }}>
                                    <span style={{ display: 'block', animation: `pk-shimmer ${tw}s ease-in-out ${delay}s infinite`, willChange: 'opacity, transform' }}>
                                        {speck}
                                    </span>
                                </span>
                            )}
                        </span>
                    );
                }

                // Embers — warm sparks rising and flickering (like a bonfire glow).
                if (effect === 'embers') {
                    const dur = (calm ? 13 : 9) + (i % 5) * 1.4;
                    const flick = (calm ? 2.4 : 1.7) + (i % 3) * 0.5;
                    const spark = <Shape kind="ember" size={size * 0.7} color={color} />;
                    return (
                        <span
                            key={i}
                            style={{ position: 'absolute', top: 0, left: `${left}%`, animation: `pk-rise ${dur}s linear ${delay}s infinite`, willChange: 'transform' }}
                        >
                            {simplify ? spark : (
                                <span style={{ display: 'block', animation: `pk-shimmer ${flick}s ease-in-out ${delay}s infinite`, willChange: 'opacity, transform' }}>{spark}</span>
                            )}
                        </span>
                    );
                }

                // Feathers — soft plumes drifting down, swaying and turning slowly.
                if (effect === 'feathers') {
                    const dur = (calm ? 16 : 12) + (i % 5) * 1.7;
                    const sway = (calm ? 4.6 : 3.4) + (i % 4) * 0.6;
                    const feather = <Shape kind="feather" size={size * 1.1} color={color} />;
                    return (
                        <span
                            key={i}
                            style={{ position: 'absolute', top: 0, left: `${left}%`, animation: `pk-fall ${dur}s linear ${delay}s infinite`, willChange: 'transform' }}
                        >
                            {simplify ? feather : (
                                <span style={{ display: 'block', animation: `pk-tumble ${sway * 1.5}s ease-in-out ${delay}s infinite`, willChange: 'transform' }}>{feather}</span>
                            )}
                        </span>
                    );
                }

                // Music notes — rising and swaying, for the couple's song.
                if (effect === 'notes') {
                    const dur = (calm ? 13 : 10) + (i % 5) * 1.5;
                    const sway = (calm ? 3.6 : 2.8) + (i % 4) * 0.6;
                    const note = <Shape kind="note" size={size} color={color} />;
                    return (
                        <span
                            key={i}
                            style={{ position: 'absolute', top: 0, left: `${left}%`, animation: `pk-rise ${dur}s linear ${delay}s infinite`, willChange: 'transform' }}
                        >
                            {simplify ? note : (
                                <span style={{ display: 'block', animation: `pk-sway ${sway}s ease-in-out ${delay}s infinite alternate`, willChange: 'transform' }}>{note}</span>
                            )}
                        </span>
                    );
                }

                // Meteors — bright streaks shooting diagonally across the sky.
                if (effect === 'meteors') {
                    const dur = (calm ? 3.4 : 2.4) + (i % 5) * 0.5;
                    return (
                        <span
                            key={i}
                            style={{
                                position: 'absolute',
                                top: `${(top % 40)}%`,
                                left: `${left}%`,
                                animation: `pk-meteor ${dur}s linear ${delay * 0.5}s infinite`,
                                willChange: 'transform, opacity',
                            }}
                        >
                            <Shape kind="meteor" size={size * 2.2} color={color} />
                        </span>
                    );
                }

                // Falling effects: petals / sakura / hearts / snow / leaves / confetti
                const dur = (calm ? 11 : 8) + (i % 5) * 1.6;
                const sway = (calm ? 3.4 : 2.6) + (i % 4) * 0.6;
                const kind: ShapeKind =
                    effect === 'sakura'
                        ? 'sakura'
                        : effect === 'hearts'
                          ? 'heart'
                          : effect === 'snow'
                            ? 'snow'
                            : effect === 'leaves'
                              ? 'leaf'
                              : effect === 'confetti'
                                ? 'confetti'
                                : 'petal';
                const inner =
                    effect === 'leaves'
                        ? `pk-spin ${sway * 1.4}s linear ${delay}s infinite`
                        : effect === 'confetti'
                          ? `pk-tumble ${sway}s linear ${delay}s infinite`
                          : `pk-sway ${sway}s ease-in-out ${delay}s infinite alternate`;
                const col = effect === 'confetti' ? confettiColors[i % confettiColors.length] : color;

                return (
                    <span
                        key={i}
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: `${left}%`,
                            animation: `pk-fall ${dur}s linear ${delay}s infinite`,
                            willChange: 'transform',
                        }}
                    >
                        {simplify ? (
                            <Shape kind={kind} size={size} color={col} />
                        ) : (
                            <span style={{ display: 'block', animation: inner, willChange: 'transform' }}>
                                <Shape kind={kind} size={size} color={col} />
                            </span>
                        )}
                    </span>
                );
            })}
        </div>
    );
}

// =========================================================================
//  Device capability — throttle the ambient layer on low-spec hardware.
//  (Fewer particles + collapsed animation wrappers → smooth on budget phones.)
// =========================================================================

interface Perf { low: boolean; scale: number; cap: number; simplify: boolean }

function usePerf(): Perf {
    const [low, setLow] = useState(false);
    useEffect(() => {
        const nav = navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number };
        const cores = nav.hardwareConcurrency ?? 8;
        const mem = nav.deviceMemory ?? 8;
        // Budget devices commonly report ≤4 cores or ≤4 GB; flagships far exceed both.
        setLow(cores <= 4 || mem <= 4);
    }, []);
    return low
        ? { low: true, scale: 0.5, cap: 9, simplify: true }
        : { low: false, scale: 1, cap: 24, simplify: false };
}

// =========================================================================
//  Decorations (original inline SVG)
// =========================================================================

function DecoSprig({ color }: { color: string }) {
    return (
        <svg width={112} height={112} viewBox="0 0 120 120" aria-hidden="true" style={{ display: 'block' }}>
            <path d="M6 6 C 40 22 66 52 84 98" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
            {[
                { x: 24, y: 22, r: -35 },
                { x: 42, y: 42, r: -20 },
                { x: 60, y: 64, r: -5 },
                { x: 76, y: 88, r: 10 },
                { x: 18, y: 32, r: -80 },
                { x: 36, y: 54, r: -62 },
                { x: 54, y: 78, r: -48 },
            ].map((l, i) => (
                <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.r}) scale(0.55)`}>
                    <path d="M0 0 C 7 -11 7 -27 0 -38 C -7 -27 -7 -11 0 0 Z" fill={color} opacity={i % 2 ? 0.62 : 0.85} />
                </g>
            ))}
            <g transform="translate(90 102) scale(0.9)">
                <circle r={7} fill={color} opacity={0.9} />
                <circle r={3} fill="#fff" opacity={0.35} />
            </g>
        </svg>
    );
}

function DecoLeaf({ color }: { color: string }) {
    return (
        <svg width={100} height={100} viewBox="0 0 100 100" aria-hidden="true" style={{ display: 'block' }}>
            <path d="M4 4 C 30 20 44 44 52 82" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
            {[
                { x: 16, y: 18, r: -40, s: 0.7 },
                { x: 30, y: 36, r: -25, s: 0.8 },
                { x: 42, y: 56, r: -10, s: 0.9 },
                { x: 12, y: 30, r: -75, s: 0.6 },
                { x: 26, y: 50, r: -60, s: 0.7 },
            ].map((l, i) => (
                <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.r}) scale(${l.s})`}>
                    <path d="M0 0 C 9 -6 9 -20 0 -28 C -9 -20 -9 -6 0 0 Z" fill={color} opacity={i % 2 ? 0.6 : 0.82} />
                </g>
            ))}
        </svg>
    );
}

function DecoGeo({ color }: { color: string }) {
    return (
        <svg width={92} height={92} viewBox="0 0 92 92" aria-hidden="true" style={{ display: 'block' }}>
            <path d="M4 4 L70 4 M4 4 L4 70" stroke={color} strokeWidth={2} fill="none" />
            <path d="M4 16 L54 16 M16 4 L16 54" stroke={color} strokeWidth={1} fill="none" opacity={0.7} />
            <path d="M4 28 L40 28 M28 4 L28 40" stroke={color} strokeWidth={1} fill="none" opacity={0.5} />
            <rect x="2" y="2" width="8" height="8" transform="rotate(45 6 6)" fill={color} />
        </svg>
    );
}

function VineSvg({ color }: { color: string }) {
    return (
        <svg
            width="100%"
            height="100%"
            viewBox="0 0 80 600"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
            style={{ display: 'block' }}
        >
            <path
                d="M20 600 C 60 540 10 480 40 420 C 70 360 10 300 40 240 C 70 180 15 120 40 60 C 55 30 45 10 40 0"
                fill="none"
                stroke={color}
                strokeWidth={2.4}
                strokeLinecap="round"
            />
            {Array.from({ length: 10 }).map((_, i) => {
                const y = 30 + i * 58;
                const dir = i % 2 === 0 ? 1 : -1;
                const bx = 40 + (i % 2 === 0 ? -6 : 6);
                return (
                    <g key={i} transform={`translate(${bx} ${y}) rotate(${dir * 40}) scale(0.7)`}>
                        <path d="M0 0 C 12 -7 12 -22 0 -30 C -12 -22 -12 -7 0 0 Z" fill={color} opacity={i % 2 ? 0.6 : 0.8} />
                    </g>
                );
            })}
            {[120, 320, 500].map((y, i) => (
                <g key={`f${i}`} transform={`translate(40 ${y})`}>
                    <circle r={5} fill={color} opacity={0.9} />
                    <circle r={2} fill="#fff" opacity={0.4} />
                </g>
            ))}
        </svg>
    );
}

/** Hanging string of paper lanterns strung across the top edge. Scales uniformly (responsive). */
function DecoLanterns({ color }: { color: string }) {
    // Wire is a quadratic sag from (0,12) via (200,40) to (400,12) → x = 400·t, so t = x/400.
    const xs = [8, 22, 36, 50, 64, 78, 92];
    return (
        <svg viewBox="0 0 400 96" aria-hidden="true" style={{ display: 'block', width: '100%', height: 'auto' }}>
            <path d="M0 12 Q 200 40 400 12" fill="none" stroke={color} strokeWidth={1.4} opacity={0.7} />
            {xs.map((xp, i) => {
                const x = (xp / 100) * 400;
                const t = x / 400;
                const y = 12 * (1 - t) ** 2 + 12 * t ** 2 + 80 * t * (1 - t);
                const cy = y + 22;
                return (
                    <g key={i}>
                        <line x1={x} y1={y} x2={x} y2={y + 8} stroke={color} strokeWidth={1} opacity={0.6} />
                        <rect x={x - 4} y={y + 6} width={8} height={3} rx={1} fill={color} opacity={0.85} />
                        <ellipse cx={x} cy={cy} rx={7.5} ry={10} fill={color} opacity={i % 2 ? 0.5 : 0.78} />
                        <ellipse cx={x} cy={cy} rx={7.5} ry={10} fill="none" stroke={color} strokeWidth={0.7} opacity={0.5} />
                        <line x1={x} y1={cy + 10} x2={x} y2={cy + 15} stroke={color} strokeWidth={1} opacity={0.6} />
                    </g>
                );
            })}
        </svg>
    );
}

/** A radiating Art-Deco corner fan (drawn from the top-left origin; mirrored per corner). */
function ArtDecoFan({ color }: { color: string }) {
    return (
        <svg width={104} height={104} viewBox="0 0 104 104" aria-hidden="true" style={{ display: 'block' }}>
            {[0, 15, 30, 45, 60, 75, 90].map((a, i) => {
                const rad = (a * Math.PI) / 180;
                return (
                    <line
                        key={i}
                        x1={2}
                        y1={2}
                        x2={2 + Math.cos(rad) * 92}
                        y2={2 + Math.sin(rad) * 92}
                        stroke={color}
                        strokeWidth={i % 2 ? 0.8 : 1.5}
                        opacity={i % 2 ? 0.45 : 0.85}
                    />
                );
            })}
            {[26, 44, 62].map((r, i) => (
                <path key={`arc${i}`} d={`M ${2 + r} 2 A ${r} ${r} 0 0 1 2 ${2 + r}`} fill="none" stroke={color} strokeWidth={1} opacity={0.55 - i * 0.12} />
            ))}
            <path d="M2 2 L20 2 L2 20 Z" fill={color} opacity={0.9} />
        </svg>
    );
}

/** Ornamental repeating Moroccan-tile border, built from four one-directional tiled strips (no distortion). */
function MoroccanBorder({ color }: { color: string }) {
    const uid = useId().replace(/:/g, '');
    const band = 26;
    const strip = (id: string, edge: CSSProperties, w: number | string, h: number | string) => (
        <svg width={w} height={h} aria-hidden="true" style={{ position: 'absolute', display: 'block', ...edge }}>
            <defs>
                <pattern id={id} width={26} height={26} patternUnits="userSpaceOnUse">
                    <path d="M13 1 L25 13 L13 25 L1 13 Z" fill="none" stroke={color} strokeWidth={1} opacity={0.5} />
                    <path d="M13 6 L20 13 L13 20 L6 13 Z" fill="none" stroke={color} strokeWidth={0.7} opacity={0.38} />
                    <circle cx={13} cy={13} r={1.4} fill={color} opacity={0.55} />
                </pattern>
            </defs>
            <rect x={0} y={0} width={w} height={h} fill={`url(#${id})`} />
        </svg>
    );
    return (
        <>
            {strip(`${uid}-t`, { top: 0, left: 0 }, '100%', band)}
            {strip(`${uid}-b`, { bottom: 0, left: 0 }, '100%', band)}
            {strip(`${uid}-l`, { top: 0, left: 0 }, band, '100%')}
            {strip(`${uid}-r`, { top: 0, right: 0 }, band, '100%')}
        </>
    );
}

/**
 * A realistic garden-rose bloom: cupped, curved petals filled with a radial
 * gradient (light, sunlit tips → deep shaded base) so each flower reads as a
 * dimensional object rather than a flat cut-out, plus a pollen centre with a
 * ring of stamens. A little deterministic per-petal jitter (no Math.random, so
 * it stays resume-safe) keeps it from looking machine-stamped. Petal gradients
 * come from the parent spray's <defs>, keyed by `uid`; `tone` picks the primary
 * (a) or secondary (b) gradient, and the inner ring uses the other for a
 * two-tone heart.
 */
function Bloom({ cx, cy, r, uid, tone }: { cx: number; cy: number; r: number; uid: string; tone: 'a' | 'b' }) {
    const petal = `url(#${uid}-p${tone})`;
    const petalIn = `url(#${uid}-p${tone === 'a' ? 'b' : 'a'})`;
    const edge = `url(#${uid}-pe)`;
    const jit = (i: number) => ((i * 37) % 9) - 4; // -4..4°, stable per index
    // A cupped petal: base at the flower centre, rounded tip at (0,-L).
    const path = (L: number, w: number) => `M0 0 C ${w} ${-L * 0.3}, ${w * 0.5} ${-L}, 0 ${-L} C ${-w * 0.5} ${-L}, ${-w} ${-L * 0.3}, 0 0 Z`;
    const outer = [0, 51, 103, 154, 206, 257, 309];
    const inner = [26, 90, 154, 218, 282, 346];
    return (
        <g transform={`translate(${cx} ${cy})`}>
            {outer.map((a, i) => (
                <path key={a} d={path(r, r * 0.52)} fill={petal} stroke={edge} strokeWidth={0.5} transform={`rotate(${a + jit(i)})`} opacity={0.97} />
            ))}
            {inner.map((a, i) => (
                <path key={`i${a}`} d={path(r * 0.58, r * 0.32)} fill={petalIn} transform={`rotate(${a + jit(i + 2)})`} opacity={0.96} />
            ))}
            <circle r={r * 0.19} fill={`url(#${uid}-pc)`} />
            {Array.from({ length: 8 }).map((_, i) => {
                const ang = (i / 8) * Math.PI * 2;
                return <circle key={i} cx={Math.cos(ang) * r * 0.11} cy={Math.sin(ang) * r * 0.11} r={r * 0.03} fill="#6d4e18" opacity={0.6} />;
            })}
        </g>
    );
}

/**
 * A lush corner floral spray — a full bouquet (gradient-shaded blooms + veined
 * eucalyptus greenery + berries) anchored to the bottom-LEFT of the viewBox,
 * tapering up and to the right. The dense mass hugs the corner while the
 * top-right quadrant is left sparse, so when the spray is placed in a page
 * corner it frames the card richly without ever reaching the centred text.
 */
function FloralSpray({ color }: { color: string }) {
    const uid = useId().replace(/:/g, '');
    const c1 = color;
    const c2 = mix(color, '#ffffff', 0.42);
    const cc = mix(color, '#000000', 0.26);
    const petalHiA = mix(color, '#ffffff', 0.74);
    const petalHiB = mix(color, '#ffffff', 0.6);
    const leaf = '#6f8050';
    const leafDeep = '#4f5f37';
    const leafLight = '#93a56b';
    // A leaf with a faint midrib vein + a sheen edge, so foliage reads botanical.
    const leafAt = (x: number, y: number, rot: number, s: number, tone: string = leaf, op = 0.92) => (
        <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} opacity={op}>
            <path d="M0 0 C 9 -6 9 -22 0 -30 C -9 -22 -9 -6 0 0 Z" fill={tone} />
            <path d="M0 -2 C 2 -10 2 -18 0 -27" fill="none" stroke="#ffffff" strokeWidth="0.7" opacity="0.3" />
            <path d="M0 0 C 9 -6 9 -22 0 -30" fill="none" stroke="#000000" strokeWidth="0.5" opacity="0.12" />
        </g>
    );
    const berry = (x: number, y: number, rr: number) => (
        <g>
            <circle cx={x} cy={y} r={rr} fill={cc} opacity={0.9} />
            <circle cx={x - rr * 0.3} cy={y - rr * 0.32} r={rr * 0.34} fill="#fff" opacity={0.35} />
        </g>
    );
    return (
        <svg width="100%" height="100%" viewBox="0 0 190 190" preserveAspectRatio="xMinYMax meet" aria-hidden="true" style={{ display: 'block' }}>
            <defs>
                {/* Petal shading: sunlit tip → true colour → shaded base. */}
                <radialGradient id={`${uid}-pa`} cx="50%" cy="24%" r="72%">
                    <stop offset="0%" stopColor={petalHiA} />
                    <stop offset="52%" stopColor={c1} />
                    <stop offset="100%" stopColor={cc} />
                </radialGradient>
                <radialGradient id={`${uid}-pb`} cx="50%" cy="24%" r="72%">
                    <stop offset="0%" stopColor={petalHiB} />
                    <stop offset="55%" stopColor={c2} />
                    <stop offset="100%" stopColor={mix(color, '#000000', 0.12)} />
                </radialGradient>
                <linearGradient id={`${uid}-pe`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={cc} stopOpacity="0.5" />
                    <stop offset="100%" stopColor={cc} stopOpacity="0.15" />
                </linearGradient>
                {/* Pollen centre. */}
                <radialGradient id={`${uid}-pc`} cx="50%" cy="42%" r="62%">
                    <stop offset="0%" stopColor="#f7e39a" />
                    <stop offset="70%" stopColor="#d9a744" />
                    <stop offset="100%" stopColor="#a9791f" />
                </radialGradient>
            </defs>
            {/* Trailing stems that carry the eye up and along the edges. */}
            <path d="M8 186 C 44 152 66 118 76 66" fill="none" stroke={leafDeep} strokeWidth="1.6" opacity="0.5" strokeLinecap="round" />
            <path d="M8 186 C 64 172 122 164 184 152" fill="none" stroke={leafDeep} strokeWidth="1.5" opacity="0.42" strokeLinecap="round" />
            {/* Eucalyptus greenery (behind the blooms) — up the left edge and along
                the bottom, so the corner reads as a full frame, not a dot. */}
            {leafAt(26, 168, -6, 1.8, leafDeep)}
            {leafAt(58, 152, 22, 1.55)}
            {leafAt(94, 128, 40, 1.35, leafDeep)}
            {leafAt(122, 102, 54, 1.15)}
            {leafAt(146, 74, 64, 0.95, leafLight)}
            {leafAt(14, 142, -46, 1.4)}
            {leafAt(40, 122, -70, 1.15, leafDeep)}
            {leafAt(84, 178, -2, 1.3, leafLight)}
            {leafAt(124, 166, 10, 1.15)}
            {leafAt(158, 132, 26, 0.95, leafLight)}
            {/* Blooms — largest at the very corner, tapering up-right. */}
            <Bloom cx={46} cy={150} r={34} uid={uid} tone="a" />
            <Bloom cx={96} cy={116} r={24} uid={uid} tone="b" />
            <Bloom cx={136} cy={86} r={16} uid={uid} tone="a" />
            <Bloom cx={20} cy={116} r={15} uid={uid} tone="b" />
            <Bloom cx={112} cy={152} r={13} uid={uid} tone="a" />
            {/* Berry / bud accents tucked between the blooms. */}
            {berry(162, 66, 4)}
            {berry(150, 150, 3.6)}
            {berry(72, 96, 3)}
            {berry(26, 150, 3)}
        </svg>
    );
}

/** An ornate vertical cartouche (double-stroked oval + finials) framing the names. */
function OvalCartouche({ color }: { color: string }) {
    const soft = withAlpha(color, 0.6);
    const finial = (cy: number, dir: 1 | -1) => (
        <g transform={`translate(100 ${cy}) scale(1 ${dir})`}>
            <path d="M-16 0 C -6 -9 6 -9 16 0" fill="none" stroke={color} strokeWidth={1.5} />
            <circle cx="0" cy="-9" r="3.2" fill={color} />
            <path d="M-9 -3 C -3 -12 3 -12 9 -3" fill="none" stroke={soft} strokeWidth={1} />
        </g>
    );
    return (
        <svg
            viewBox="0 0 200 320"
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
            style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: 'min(80vw, 350px)', height: 'min(86vh, 560px)' }}
        >
            {/* soft-cornered vertical oval (vesica-ish), double lined */}
            <path d="M100 12 C 168 12 186 92 186 160 C 186 228 168 308 100 308 C 32 308 14 228 14 160 C 14 92 32 12 100 12 Z" fill="none" stroke={color} strokeWidth={2.2} />
            <path d="M100 24 C 156 24 172 96 172 160 C 172 224 156 296 100 296 C 44 296 28 224 28 160 C 28 96 44 24 100 24 Z" fill="none" stroke={soft} strokeWidth={1} />
            {finial(30, 1)}
            {finial(290, -1)}
            {/* tiny florets at the four cardinal points */}
            {[[100, 22], [100, 298], [16, 160], [184, 160]].map(([x, y], i) => (
                <g key={i}>
                    <circle cx={x} cy={y} r={2.6} fill={color} />
                    <circle cx={x} cy={y} r={5} fill="none" stroke={soft} strokeWidth={0.8} />
                </g>
            ))}
        </svg>
    );
}

/** Chinese double-happiness (囍) medallion + a gold double frame — the classic 囍 motif. */
function DoubleHappiness({ color }: { color: string }) {
    const soft = withAlpha(color, 0.55);
    return (
        <>
            {/* double frame */}
            <div style={{ position: 'absolute', inset: 'clamp(12px, 4vw, 26px)', border: `2px solid ${color}`, borderRadius: 4 }} />
            <div style={{ position: 'absolute', inset: 'clamp(18px, 5vw, 34px)', border: `1px solid ${soft}`, borderRadius: 3 }} />
            {/* 囍 medallion near the top */}
            <div style={{ position: 'absolute', top: 'clamp(40px, 12vh, 96px)', left: '50%', transform: 'translateX(-50%)' }}>
                <svg width="clamp(56px, 18vw, 92px)" height="clamp(56px, 18vw, 92px)" viewBox="0 0 100 100" aria-hidden="true" style={{ display: 'block' }}>
                    <circle cx="50" cy="50" r="47" fill="none" stroke={color} strokeWidth={2} />
                    <circle cx="50" cy="50" r="41" fill="none" stroke={soft} strokeWidth={1} />
                    <text
                        x="50"
                        y="50"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="58"
                        fontFamily="'Noto Sans SC','Microsoft YaHei','PingFang SC','Songti SC',sans-serif"
                        fontWeight={700}
                        fill={color}
                    >
                        囍
                    </text>
                </svg>
            </div>
        </>
    );
}

/** Lush tropical corner — a monstera leaf plus palm fronds sweeping from the corner. */
function TropicalCorner({ color }: { color: string }) {
    const deep = mix(color, '#000000', 0.3);
    const light = mix(color, '#ffffff', 0.3);
    return (
        <svg width={134} height={134} viewBox="0 0 134 134" aria-hidden="true" style={{ display: 'block' }}>
            {/* palm ribs sweeping out from the corner */}
            <g stroke={deep} strokeWidth={1.4} fill="none" opacity={0.6}>
                <path d="M4 4 C 44 28 66 66 76 118" />
                <path d="M4 4 C 34 22 74 32 122 36" />
            </g>
            {/* monstera leaf */}
            <g transform="translate(28 28) rotate(38)">
                <path d="M0 0 C 36 -8 60 20 54 62 C 32 74 -8 56 -10 22 C -10 10 -5 3 0 0 Z" fill={color} opacity={0.88} />
                <g stroke={light} strokeWidth={2.6} opacity={0.85} fill="none">
                    <path d="M8 8 C 22 12 32 24 36 44" />
                    <path d="M2 26 C 16 28 28 36 32 54" />
                    <path d="M-3 42 C 9 46 19 52 23 62" />
                </g>
            </g>
            {/* frond leaflets along the ribs */}
            {[[76, 118, 62], [118, 42, -22], [96, 88, 26], [58, 104, 74]].map(([x, y, r], i) => (
                <path key={i} d="M0 0 C 9 -6 9 -22 0 -30 C -9 -22 -9 -6 0 0 Z" fill={i % 2 ? deep : color} opacity={0.62} transform={`translate(${x} ${y}) rotate(${r}) scale(0.9)`} />
            ))}
        </svg>
    );
}

/** A gentle celestial field — a crescent moon and a scatter of stars, denser near
 *  the top and bottom edges and sparse through the centre (so it never fights the
 *  names). Fills the whole card behind the content. */
function CelestialField({ color }: { color: string }) {
    const pts = [
        { l: 12, t: 6, s: 12 }, { l: 27, t: 12, s: 8 }, { l: 45, t: 5, s: 10 }, { l: 64, t: 11, s: 13 },
        { l: 20, t: 21, s: 7 }, { l: 8, t: 40, s: 6 }, { l: 92, t: 44, s: 7 },
        { l: 8, t: 88, s: 12 }, { l: 28, t: 93, s: 9 }, { l: 50, t: 90, s: 14 }, { l: 72, t: 94, s: 8 },
        { l: 90, t: 87, s: 11 }, { l: 16, t: 79, s: 7 }, { l: 80, t: 82, s: 9 }, { l: 40, t: 97, s: 8 },
    ];
    return (
        <>
            <span style={{ position: 'absolute', top: '6%', right: '11%' }}>
                <svg width={34} height={34} viewBox="0 0 34 34" aria-hidden="true" style={{ display: 'block' }}>
                    <path d="M17 3 A 14 14 0 1 0 17 31 A 11 11 0 1 1 17 3 Z" fill={color} opacity={0.82} />
                </svg>
            </span>
            {pts.map((p, i) => (
                <span key={i} style={{ position: 'absolute', left: `${p.l}%`, top: `${p.t}%`, opacity: i % 3 ? 0.7 : 0.95 }}>
                    <Shape kind="star" size={p.s} color={color} />
                </span>
            ))}
        </>
    );
}

/** An ornate lace / filigree corner — scrollwork curls, for a classic wedding frame. */
function LaceCorner({ color }: { color: string }) {
    const soft = withAlpha(color, 0.6);
    return (
        <svg width={106} height={106} viewBox="0 0 106 106" aria-hidden="true" style={{ display: 'block' }}>
            <g fill="none" stroke={color} strokeLinecap="round">
                <path d="M2 30 C 2 13 13 2 30 2" strokeWidth={2} />
                <path d="M2 47 C 21 47 31 37 31 18 C 31 31 41 35 53 35" strokeWidth={1.4} opacity={0.85} />
                <path d="M2 64 C 31 64 45 49 47 20" strokeWidth={1} opacity={0.55} />
                <path d="M31 18 C 23 18 21 28 29 28 C 34 28 34 22 30 22" strokeWidth={1.2} />
                <path d="M53 35 C 53 27 61 25 63 33 C 64 38 58 39 57 34" strokeWidth={1.2} />
            </g>
            {[[30, 2], [2, 30], [47, 20], [20, 47]].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r={1.8} fill={color} opacity={0.8} />
            ))}
            <circle cx="11" cy="11" r="2.6" fill={soft} />
        </svg>
    );
}

/** A heart-and-vine band that tiles across an edge (used top + bottom). */
function HeartVineStrip({ color }: { color: string }) {
    const uid = useId().replace(/:/g, '');
    const soft = withAlpha(color, 0.7);
    return (
        <svg width="100%" height="34" aria-hidden="true" style={{ display: 'block' }} preserveAspectRatio="xMinYMid meet">
            <defs>
                <pattern id={uid} width="80" height="34" patternUnits="userSpaceOnUse">
                    <path d="M0 17 C 20 6 30 28 40 17 S 60 6 80 17" fill="none" stroke={color} strokeWidth="1.4" opacity="0.75" />
                    <path d="M40 21 C 34 14 27 18 32 23 C 35 26 40 28 40 29 C 40 28 45 26 48 23 C 53 18 46 14 40 21 Z" fill={color} opacity="0.9" />
                    <circle cx="12" cy="12" r="1.6" fill={soft} />
                    <circle cx="68" cy="24" r="1.6" fill={soft} />
                </pattern>
            </defs>
            <rect width="100%" height="34" fill={`url(#${uid})`} />
        </svg>
    );
}

interface FloraInk { art?: string; flowers?: string[]; leaf?: string; ink?: string; mist?: string; paint?: boolean }
function Decoration({ style, color, color2, faded, flora, still }: { style: DecorationStyle; color: string; color2?: string; faded: boolean; flora?: FloraInk; still?: boolean }) {
    if (style === 'none') return null;

    const wrap = (children: ReactNode) => (
        <div
            aria-hidden="true"
            className={still ? 'pk-still' : undefined}
            style={{
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                pointerEvents: 'none',
                opacity: faded ? 0 : 1,
                transition: 'opacity 0.9s ease',
            }}
        >
            {children}
        </div>
    );

    if (isOrnament(style)) {
        return wrap(<Ornament style={style} color={color} color2={color2} faded={faded} still={still} {...flora} />);
    }

    if (style === 'goldFrame') {
        return wrap(
            <>
                <div style={{ position: 'absolute', inset: 'clamp(12px, 4vw, 26px)', border: `1px solid ${color}`, borderRadius: 6 }} />
                <div style={{ position: 'absolute', inset: 'clamp(18px, 5vw, 34px)', border: `1px solid ${withAlpha(color, 0.55)}`, borderRadius: 4 }} />
            </>,
        );
    }

    if (style === 'arch') {
        return wrap(
            <svg
                viewBox="0 0 200 320"
                preserveAspectRatio="xMidYMid meet"
                style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: 'min(78vw, 360px)',
                    height: 'min(82vh, 560px)',
                }}
            >
                <path d="M26 312 L26 150 C26 74 100 66 100 24 C100 66 174 74 174 150 L174 312" fill="none" stroke={color} strokeWidth={2} />
                <path d="M36 312 L36 152 C36 84 100 78 100 40 C100 78 164 84 164 152 L164 312" fill="none" stroke={withAlpha(color, 0.5)} strokeWidth={1} />
                <circle cx="100" cy="24" r="3" fill={color} />
            </svg>,
        );
    }

    if (style === 'roots') {
        const vine = (side: 'left' | 'right') => {
            const edge: CSSProperties = side === 'left' ? { left: 0 } : { right: 0, transform: 'scaleX(-1)' };
            return (
                <div style={{ position: 'absolute', top: 0, bottom: 0, width: 'clamp(40px, 14vw, 90px)', ...edge }}>
                    <VineSvg color={color} />
                </div>
            );
        };
        return wrap(
            <>
                {vine('left')}
                {vine('right')}
            </>,
        );
    }

    if (style === 'lantern') {
        return wrap(
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
                <DecoLanterns color={color} />
            </div>,
        );
    }

    if (style === 'moroccan') {
        return wrap(
            <div style={{ position: 'absolute', inset: 'clamp(8px, 3vw, 18px)' }}>
                <MoroccanBorder color={color} />
            </div>,
        );
    }

    if (style === 'artdeco') {
        return wrap(
            <>
                <span style={{ position: 'absolute', top: 0, left: 0 }}>
                    <ArtDecoFan color={color} />
                </span>
                <span style={{ position: 'absolute', top: 0, right: 0, transform: 'scaleX(-1)' }}>
                    <ArtDecoFan color={color} />
                </span>
                <span style={{ position: 'absolute', bottom: 0, left: 0, transform: 'scaleY(-1)' }}>
                    <ArtDecoFan color={color} />
                </span>
                <span style={{ position: 'absolute', bottom: 0, right: 0, transform: 'scale(-1,-1)' }}>
                    <ArtDecoFan color={color} />
                </span>
            </>,
        );
    }

    if (style === 'doubleHappiness') {
        return wrap(<DoubleHappiness color={color} />);
    }

    if (style === 'ovalFrame') {
        return wrap(<OvalCartouche color={color} />);
    }

    if (style === 'floralCorners') {
        // "Full florals" — a lush bouquet in each of the four corners, every spray
        // gently swaying/breathing so the border feels alive.
        //
        // Sizing is a PERCENTAGE of the card (not vw): a thumbnail renders the card
        // on a fixed 400px stage that is then CSS-scaled, so vw would resolve to the
        // real window and blow the florals out of scale in the gallery. `%` +
        // aspect-ratio keeps the bouquet identical on a phone and in a thumbnail.
        //
        // The mirror uses transform-origin:center so each spray's dense corner mass
        // lands IN its page corner (a bottom/left origin pushed the top sprays
        // inward, off their corners). Outer span carries the mirror, inner span the
        // sway, so the two transforms never fight.
        const spray = (
            box: CSSProperties,
            flip: string,
            anim: 'pk-floral-sway' | 'pk-floral-breathe',
            dur: number,
            delay: number,
        ) => (
            <span style={{ position: 'absolute', ...box, transform: flip, transformOrigin: 'center' }}>
                <span style={{ display: 'block', width: '100%', height: '100%', transformOrigin: 'center', animation: `${anim} ${dur}s ease-in-out ${delay}s infinite`, willChange: 'transform' }}>
                    <FloralSpray color={color} />
                </span>
            </span>
        );
        // The bismillah sits upper-centre and the date lower-centre, so the top
        // sprays stay smaller and both pairs hug their corners — leaving a clear
        // centre channel so the frame never crosses the text.
        const bottom = { width: '37%', aspectRatio: 1 } as const;
        const top = { width: '26%', aspectRatio: 1 } as const;
        return wrap(
            <>
                {spray({ bottom: 0, left: 0, ...bottom }, 'none', 'pk-floral-sway', 7, 0)}
                {spray({ bottom: 0, right: 0, ...bottom }, 'scaleX(-1)', 'pk-floral-sway', 7.6, 0.6)}
                {spray({ top: 0, left: 0, ...top }, 'scaleY(-1)', 'pk-floral-breathe', 8, 0.3)}
                {spray({ top: 0, right: 0, ...top }, 'scale(-1,-1)', 'pk-floral-breathe', 8.4, 0.9)}
            </>,
        );
    }

    if (style === 'celestial') {
        return wrap(
            <>
                <div style={{ position: 'absolute', inset: 'clamp(10px, 3.5vw, 22px)', border: `1px solid ${withAlpha(color, 0.4)}`, borderRadius: 6 }} />
                <CelestialField color={color} />
            </>,
        );
    }

    if (style === 'heartVine') {
        return wrap(
            <>
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
                    <HeartVineStrip color={color} />
                </div>
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, transform: 'scaleY(-1)' }}>
                    <HeartVineStrip color={color} />
                </div>
            </>,
        );
    }

    // corner-based: cornerFloral / leaves / geometric / tropical / lace
    const Corner =
        style === 'geometric' ? DecoGeo
            : style === 'leaves' ? DecoLeaf
                : style === 'tropical' ? TropicalCorner
                    : style === 'lace' ? LaceCorner
                        : DecoSprig;
    return wrap(
        <>
            <span style={{ position: 'absolute', top: 0, left: 0 }}>
                <Corner color={color} />
            </span>
            <span style={{ position: 'absolute', top: 0, right: 0, transform: 'scaleX(-1)' }}>
                <Corner color={color} />
            </span>
            <span style={{ position: 'absolute', bottom: 0, left: 0, transform: 'scaleY(-1)' }}>
                <Corner color={color} />
            </span>
            <span style={{ position: 'absolute', bottom: 0, right: 0, transform: 'scale(-1,-1)' }}>
                <Corner color={color} />
            </span>
        </>,
    );
}

// =========================================================================
//  Cover reveal overlays
// =========================================================================

function CurtainPanel({ side, open, color, dur }: { side: 'left' | 'right'; open: boolean; color: string; dur: number }) {
    const off = side === 'left' ? '-101%' : '101%';
    const edge: CSSProperties = side === 'left' ? { left: 0 } : { right: 0 };
    const trim: CSSProperties = side === 'left' ? { right: 0 } : { left: 0 };
    return (
        <motion.div
            aria-hidden="true"
            initial={{ x: 0 }}
            animate={{ x: open ? off : 0 }}
            transition={{ duration: dur, ease: EASE_CURTAIN, delay: 0.1 }}
            style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: '51%',
                zIndex: 30,
                background: `linear-gradient(${side === 'left' ? 90 : 270}deg, ${withAlpha(color, 0.92)}, ${color})`,
                boxShadow: 'inset 0 0 120px rgba(0,0,0,0.35)',
                pointerEvents: 'none',
                willChange: 'transform',
                ...edge,
            }}
        >
            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    width: 10,
                    background: `linear-gradient(${side === 'left' ? 270 : 90}deg, rgba(0,0,0,0.25), transparent)`,
                    ...trim,
                }}
            />
        </motion.div>
    );
}


/** Perceptual ink for text sitting on a coloured overlay panel. */
function panelInk(hex: string): string {
    const m = hex.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return '#ffffff';
    const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    return (r * 0.299 + g * 0.587 + b * 0.114) / 255 > 0.62 ? '#2a2333' : '#fff9f0';
}

/** Two solid door panels that meet at the centre and swing/slide apart to open. */
function DoorPanels({ open, color, dur }: { open: boolean; color: string; dur: number }) {
    return (
        <>
            {(['left', 'right'] as const).map((side) => {
                const off = side === 'left' ? '-101%' : '101%';
                const edge: CSSProperties = side === 'left' ? { left: 0 } : { right: 0 };
                return (
                    <motion.div
                        key={side}
                        aria-hidden="true"
                        initial={{ x: 0 }}
                        animate={{ x: open ? off : 0 }}
                        transition={{ duration: dur, ease: EASE_CURTAIN, delay: 0.05 }}
                        style={{
                            position: 'absolute', top: 0, bottom: 0, width: '50.5%', zIndex: 30,
                            background: `linear-gradient(${side === 'left' ? 100 : 260}deg, ${color}, ${withAlpha(color, 0.85)})`,
                            boxShadow: 'inset 0 0 90px rgba(0,0,0,0.35)',
                            pointerEvents: 'none', willChange: 'transform',
                            display: 'flex', alignItems: 'center',
                            justifyContent: side === 'left' ? 'flex-end' : 'flex-start',
                            ...edge,
                        }}
                    >
                        {/* recessed panel mouldings */}
                        <div style={{ position: 'absolute', inset: '16px', border: `1px solid ${withAlpha('#ffffff', 0.16)}`, borderRadius: 6 }} />
                        <div style={{ position: 'absolute', inset: '30px', border: `1px solid ${withAlpha('#ffffff', 0.1)}`, borderRadius: 4 }} />
                        {/* handle by the centre seam */}
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: withAlpha('#000000', 0.4), boxShadow: `0 0 0 3px ${withAlpha('#ffffff', 0.12)}`, margin: side === 'left' ? '0 12px 0 0' : '0 0 0 12px' }} />
                    </motion.div>
                );
            })}
        </>
    );
}

/** A gift-box lid (ribbon cross) that lifts away to reveal the card. */
function BoxCover({ open, color, dur }: { open: boolean; color: string; dur: number }) {
    return (
        <motion.div
            aria-hidden="true"
            initial={{ y: 0 }}
            animate={{ y: open ? '-105%' : 0 }}
            transition={{ duration: dur, ease: EASE_OUT, delay: 0.05 }}
            style={{
                position: 'absolute', inset: 0, zIndex: 30,
                background: `linear-gradient(180deg, ${color}, ${withAlpha(color, 0.9)})`,
                boxShadow: 'inset 0 -50px 90px rgba(0,0,0,0.3)',
                pointerEvents: 'none', willChange: 'transform',
            }}
        >
            {/* ribbon cross */}
            <div style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: 30, transform: 'translateX(-50%)', background: withAlpha('#ffffff', 0.16) }} />
            <div style={{ position: 'absolute', left: 0, right: 0, top: '38%', height: 30, transform: 'translateY(-50%)', background: withAlpha('#ffffff', 0.16) }} />
            {/* bow knot */}
            <div style={{ position: 'absolute', top: '38%', left: '50%', width: 46, height: 46, transform: 'translate(-50%,-50%) rotate(45deg)', borderRadius: 10, background: withAlpha('#ffffff', 0.22) }} />
        </motion.div>
    );
}

/** Horizontal venetian slats that roll up (top-anchored) and fade to reveal the card. */
function BlindsCover({ open, color, dur }: { open: boolean; color: string; dur: number }) {
    const N = 7;
    return (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 30, pointerEvents: 'none', overflow: 'hidden' }}>
            {Array.from({ length: N }, (_, i) => (
                <motion.div
                    key={i}
                    initial={{ scaleY: 1, opacity: 1 }}
                    animate={{ scaleY: open ? 0 : 1, opacity: open ? 0 : 1 }}
                    transition={{ duration: dur, ease: EASE_OUT, delay: 0.05 + i * 0.06 }}
                    style={{
                        position: 'absolute', left: 0, right: 0,
                        height: `${100 / N + 0.3}%`, top: `${(100 / N) * i}%`, transformOrigin: 'top',
                        background: `linear-gradient(180deg, ${withAlpha(color, 0.97)}, ${withAlpha(color, 0.82)})`,
                        boxShadow: 'inset 0 -3px 8px rgba(0,0,0,0.26)', willChange: 'transform, opacity',
                    }}
                />
            ))}
        </div>
    );
}

/** Two solid halves that split apart vertically — top lifts up, bottom drops down. */
function SplitCover({ open, color, dur }: { open: boolean; color: string; dur: number }) {
    return (
        <>
            {(['top', 'bottom'] as const).map((half) => {
                const off = half === 'top' ? '-101%' : '101%';
                const edge: CSSProperties = half === 'top' ? { top: 0 } : { bottom: 0 };
                return (
                    <motion.div
                        key={half}
                        aria-hidden="true"
                        initial={{ y: 0 }}
                        animate={{ y: open ? off : 0 }}
                        transition={{ duration: dur, ease: EASE_CURTAIN, delay: 0.05 }}
                        style={{
                            position: 'absolute', left: 0, right: 0, height: '50.5%', zIndex: 30,
                            background: `linear-gradient(${half === 'top' ? 180 : 0}deg, ${color}, ${withAlpha(color, 0.85)})`,
                            boxShadow: 'inset 0 0 90px rgba(0,0,0,0.3)', pointerEvents: 'none', willChange: 'transform',
                            display: 'flex', alignItems: half === 'top' ? 'flex-end' : 'flex-start', justifyContent: 'center',
                            ...edge,
                        }}
                    >
                        <div style={{ width: '42%', height: 2, background: withAlpha('#ffffff', 0.3), margin: half === 'top' ? '0 0 16px' : '16px 0 0' }} />
                    </motion.div>
                );
            })}
        </>
    );
}

/**
 * The welcome gate shown over a closed reveal (curtain/door/box/blinds/split):
 * the couple/event name, date and an Open button. Tapping Open plays the reveal.
 * Fades out as the card opens. Text ink is picked to read on the panel colour.
 */
function GateContent({
    theme, panelColor, kicker, groomShort, brideShort, dateLabel, openLabel, open, onOpen,
}: {
    theme: Theme; panelColor: string; kicker: string;
    groomShort: string; brideShort: string; dateLabel?: string;
    openLabel: string; open: boolean; onOpen: () => void;
}) {
    const ink = panelInk(panelColor);
    const soft = withAlpha(ink, 0.72);
    return (
        <motion.div
            initial={false}
            animate={{ opacity: open ? 0 : 1 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            style={{
                position: 'absolute', inset: 0, zIndex: 41,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                textAlign: 'center', padding: '48px 26px', gap: 4,
                pointerEvents: open ? 'none' : 'auto',
            }}
        >
            <div style={{ fontFamily: theme.head, fontSize: 13, letterSpacing: '0.32em', textTransform: 'uppercase', color: soft, marginBottom: 10 }}>{kicker}</div>
            <div style={{ fontFamily: theme.names, fontSize: 'clamp(30px, 8vw, 46px)', fontWeight: 600, color: ink, lineHeight: 1.12 }}>{groomShort}</div>
            <div style={{ fontFamily: theme.head, fontStyle: 'italic', fontSize: 'clamp(18px, 5vw, 26px)', color: soft, margin: '2px 0' }}>&amp;</div>
            <div style={{ fontFamily: theme.names, fontSize: 'clamp(30px, 8vw, 46px)', fontWeight: 600, color: ink, lineHeight: 1.12 }}>{brideShort}</div>
            {dateLabel && <div style={{ fontFamily: theme.head, fontSize: 14, letterSpacing: '0.04em', color: soft, marginTop: 14 }}>{dateLabel}</div>}
            <motion.button
                type="button"
                onClick={onOpen}
                whileTap={{ scale: 0.94 }}
                style={{
                    marginTop: 26, cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                    padding: '12px 30px', borderRadius: 999,
                    fontFamily: theme.head, fontSize: 15, fontWeight: 600, letterSpacing: '0.06em',
                    color: ink, background: withAlpha(ink, 0.12),
                    border: `1px solid ${withAlpha(ink, 0.55)}`,
                    backdropFilter: 'blur(2px)',
                }}
            >
                {openLabel}
            </motion.button>
        </motion.div>
    );
}

/** Deterministic irregular "pressed wax" outline. */
function waxBlob(cx: number, cy: number, r: number, points: number): string {
    let d = '';
    for (let i = 0; i < points; i += 1) {
        const a = (i / points) * Math.PI * 2;
        const wobble = 1 + 0.05 * Math.sin(i * 2.3) + (i % 2 ? 0.035 : -0.02);
        const rr = r * wobble;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        d += `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)} `;
    }
    return `${d}Z`;
}

function WaxSeal({
    uid,
    accent,
    soft,
    deep,
    initials,
    size,
    head,
}: {
    uid: string;
    accent: string;
    soft: string;
    deep: string;
    initials: string;
    size: number | string;
    head: string;
}) {
    const edge = useMemo(() => waxBlob(50, 50, 42, 22), []);
    return (
        <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Cap lilin">
            <defs>
                <radialGradient id={`${uid}-seal`} cx="40%" cy="34%" r="78%">
                    <stop offset="0%" stopColor={soft} />
                    <stop offset="52%" stopColor={accent} />
                    <stop offset="100%" stopColor={deep} />
                </radialGradient>
            </defs>
            <path d={edge} fill={`url(#${uid}-seal)`} stroke={deep} strokeWidth={0.8} strokeLinejoin="round" />
            <circle cx="50" cy="50" r="34" fill="none" stroke={soft} strokeWidth={1.4} opacity={0.75} />
            <circle cx="50" cy="50" r="30" fill="none" stroke={deep} strokeWidth={0.8} opacity={0.5} />
            <text x="50" y="58" textAnchor="middle" fontFamily={head} fontSize="24" fontWeight={600} fill={deep}>
                {initials}
            </text>
            <ellipse cx="40" cy="34" rx="16" ry="9" fill="#fff" opacity={0.18} />
        </svg>
    );
}

function EnvelopeCover({
    theme,
    accent,
    initials,
    opened,
    onOpen,
    onGone,
    groomShort,
    brideShort,
    reduce,
}: {
    theme: Theme;
    accent: string;
    initials: string;
    opened: boolean;
    onOpen: () => void;
    onGone: () => void;
    groomShort: string;
    brideShort: string;
    reduce: boolean;
}) {
    const tr = useCardText();
    const uid = useId().replace(/:/g, '');
    const cream = '#fbf5ea';
    const creamDeep = '#efe2cb';
    const line = withAlpha(accent, 0.4);
    const soft = mix(accent, '#ffffff', 0.5);
    const deep = mix(accent, '#000000', 0.35);

    return (
        <motion.div
            role="button"
            tabIndex={0}
            aria-label={tr("Ketik untuk membuka jemputan")}
            onClick={onOpen}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpen();
                }
            }}
            initial={false}
            animate={opened ? { opacity: 0 } : { opacity: 1 }}
            transition={{ duration: reduce ? 0.001 : 0.55, delay: opened && !reduce ? 1.35 : 0 }}
            onAnimationComplete={() => {
                if (opened) onGone();
            }}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 60,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 26,
                padding: 24,
                background: `radial-gradient(120% 90% at 50% 30%, ${cream}, ${creamDeep})`,
                cursor: opened ? 'default' : 'pointer',
                pointerEvents: opened ? 'none' : 'auto',
            }}
        >
            <div
                aria-hidden="true"
                style={{
                    position: 'absolute',
                    width: 'min(120vw, 640px)',
                    height: 'min(120vw, 640px)',
                    borderRadius: '50%',
                    background: `radial-gradient(circle, ${withAlpha(accent, 0.13)}, transparent 62%)`,
                    animation: reduce ? undefined : 'pk-glow 5s ease-in-out infinite',
                }}
            />

            {/* Envelope stack */}
            <motion.div
                initial={false}
                animate={opened ? { scale: reduce ? 1 : 2.35, y: reduce ? 0 : '-6%' } : { scale: 1, y: 0 }}
                transition={{ duration: reduce ? 0.001 : 1, delay: opened && !reduce ? 1.05 : 0, ease: EASE_OUT }}
                style={{ position: 'relative', width: 'min(82vw, 360px)', aspectRatio: '3 / 2', perspective: 1400, zIndex: 1 }}
            >
                {/* Back panel */}
                <svg viewBox="0 0 300 200" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 0 }} aria-hidden="true">
                    <rect x="4" y="4" width="292" height="192" rx="10" fill={creamDeep} />
                    <rect x="14" y="14" width="272" height="150" rx="6" fill="rgba(74,54,38,0.10)" />
                </svg>

                {/* Invitation card sliding up */}
                <motion.div
                    initial={false}
                    animate={opened ? { y: reduce ? 0 : '-44%' } : { y: 0 }}
                    transition={{ duration: reduce ? 0.001 : 0.75, delay: opened && !reduce ? 0.72 : 0, ease: EASE_OUT }}
                    style={{
                        position: 'absolute',
                        left: '11%',
                        width: '78%',
                        top: '9%',
                        height: '90%',
                        zIndex: 1,
                        borderRadius: 6,
                        background: theme.card,
                        border: `1px solid ${line}`,
                        boxShadow: `inset 0 0 0 3px ${cream}, 0 10px 24px -12px rgba(74,54,38,0.5)`,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        padding: '6% 8%',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ fontFamily: BODY, fontSize: 'clamp(7px, 2vw, 10px)', letterSpacing: '0.3em', textTransform: 'uppercase', color: accent }}>
                        {tr("Walimatulurus")}
                    </div>
                    <div style={{ fontFamily: theme.names, fontSize: 'clamp(15px, 5vw, 26px)', fontWeight: 600, color: theme.primary, lineHeight: 1.15, marginTop: '3%' }}>
                        {groomShort}
                        <span style={{ color: accent, fontStyle: 'italic', margin: '0 6px' }}>&amp;</span>
                        {brideShort}
                    </div>
                </motion.div>

                {/* Front folds */}
                <svg viewBox="0 0 300 200" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 2 }} aria-hidden="true">
                    <defs>
                        <linearGradient id={`${uid}-fold`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={cream} />
                            <stop offset="100%" stopColor={creamDeep} />
                        </linearGradient>
                    </defs>
                    <path d="M4 8 L150 112 L4 192 Z" fill={creamDeep} stroke={line} strokeWidth="1" />
                    <path d="M296 8 L150 112 L296 192 Z" fill={creamDeep} stroke={line} strokeWidth="1" />
                    <path d="M4 192 L150 112 L296 192 Z" fill={`url(#${uid}-fold)`} stroke={accent} strokeWidth="1" />
                    <path d="M150 112 L4 192 M150 112 L296 192" stroke={accent} strokeWidth="0.8" opacity="0.5" />
                </svg>

                {/* Top flap */}
                <motion.div
                    initial={false}
                    animate={opened ? { rotateX: reduce ? 0 : -172 } : { rotateX: 0 }}
                    transition={{ duration: reduce ? 0.001 : 0.72, delay: opened && !reduce ? 0.32 : 0, ease: EASE_FLAP }}
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '56%', transformOrigin: '50% 0%', transformStyle: 'preserve-3d', zIndex: 3 }}
                >
                    <svg viewBox="0 0 300 112" preserveAspectRatio="none" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
                        <defs>
                            <linearGradient id={`${uid}-flap`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#fffdf8" />
                                <stop offset="100%" stopColor={cream} />
                            </linearGradient>
                        </defs>
                        <path d="M2 2 L298 2 L150 112 Z" fill={`url(#${uid}-flap)`} stroke={accent} strokeWidth="1.2" />
                        <path d="M150 112 L2 2 M150 112 L298 2" stroke={soft} strokeWidth="0.7" opacity="0.45" />
                    </svg>
                </motion.div>

                {/* Wax seal */}
                <div
                    style={{
                        position: 'absolute',
                        left: '50%',
                        top: '56%',
                        width: 'clamp(78px, 27%, 132px)',
                        aspectRatio: '1 / 1',
                        transform: 'translate(-50%, -50%)',
                        zIndex: 4,
                        filter: 'drop-shadow(0 4px 8px rgba(74,54,38,0.35))',
                    }}
                >
                    <motion.div
                        initial={false}
                        animate={opened ? { scale: reduce ? 0 : 1.7, opacity: 0, rotate: reduce ? 0 : 32 } : { scale: 1, opacity: 1, rotate: 0 }}
                        transition={{ duration: reduce ? 0.001 : 0.42, ease: EASE_OUT }}
                        style={{ width: '100%', height: '100%' }}
                    >
                        <WaxSeal uid={uid} accent={accent} soft={soft} deep={deep} initials={initials} size="100%" head={theme.head} />
                    </motion.div>
                </div>
            </motion.div>

            {/* Hint */}
            <motion.div
                initial={false}
                animate={opened ? { opacity: 0 } : { opacity: 1 }}
                transition={{ duration: reduce ? 0.001 : 0.3 }}
                style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: theme.secondary, textAlign: 'center' }}
            >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: BODY, fontSize: 13, letterSpacing: '0.24em', textTransform: 'uppercase' }}>
                    <Mail size={16} color={accent} />
                    Ketik untuk buka
                </span>
                <span aria-hidden="true" style={{ display: 'block', animation: reduce ? undefined : 'pk-pulse 1.8s ease-in-out infinite', color: accent }}>
                    <ChevronDown size={18} />
                </span>
            </motion.div>
        </motion.div>
    );
}

// =========================================================================
//  Shared primitives
// =========================================================================

function Divider({ theme }: { theme: Theme }) {
    return (
        <svg width={210} height={22} viewBox="0 0 210 22" aria-hidden="true" style={{ display: 'block', margin: '16px auto 0' }}>
            <line x1="26" y1="11" x2="90" y2="11" stroke={theme.accent} strokeWidth={1.1} />
            <line x1="120" y1="11" x2="184" y2="11" stroke={theme.accent} strokeWidth={1.1} />
            <g transform="translate(105 11)">
                <rect x="-5" y="-5" width="10" height="10" transform="rotate(45)" fill="none" stroke={theme.accent} strokeWidth={1} />
                <circle r="1.8" fill={theme.accent} />
            </g>
            <circle cx="20" cy="11" r="1.6" fill={theme.accent} />
            <circle cx="190" cy="11" r="1.6" fill={theme.accent} />
        </svg>
    );
}

function SectionHeading({ theme, eyebrow, title, icon }: { theme: Theme; eyebrow?: string; title: string; icon?: ReactNode }) {
    return (
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
            {eyebrow && (
                <div
                    style={{
                        fontFamily: BODY,
                        fontSize: 13,
                        letterSpacing: '0.32em',
                        textTransform: 'uppercase',
                        color: theme.accent,
                        marginBottom: 10,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                    }}
                >
                    {icon}
                    <span>{eyebrow}</span>
                </div>
            )}
            <h2 style={{ fontFamily: theme.head, fontSize: 'clamp(30px, 6vw, 46px)', fontWeight: 600, color: theme.primary, margin: 0, lineHeight: 1.1 }}>
                {title}
            </h2>
            <Divider theme={theme} />
        </div>
    );
}

/** Section shell: relative <section> with per-section background + centred column. */
/**
 * The cover's names block, presented on paper: a floating card, an arch window,
 * an oval cameo, a gilt frame, or a letter tucked into an envelope pocket.
 * 'classic' / 'top' render the content bare (the ornaments carry the look).
 */
function CoverPanel({ layout, surface, ink, image, pocket, seal, children }: {
    layout: CoverLayout; surface: string; ink: string; image?: string; pocket?: string; seal: string; children: ReactNode;
}) {
    if (layout === 'classic' || layout === 'top') return <>{children}</>;
    const paper: CSSProperties = {
        position: 'relative', margin: '0 auto',
        backgroundColor: surface,
        backgroundImage: image ? `url("${mediaUrl(image)}")` : undefined,
        backgroundSize: 'cover', backgroundPosition: 'center', backgroundBlendMode: image ? 'multiply' : undefined,
        boxShadow: '0 22px 60px rgba(0,0,0,0.14), 0 3px 10px rgba(0,0,0,0.06)',
    };
    const rule = (inset: number, a: number, radius: CSSProperties['borderRadius'], w = 1): ReactNode => (
        <div aria-hidden="true" style={{ position: 'absolute', inset, border: `${w}px solid ${withAlpha(ink, a)}`, borderRadius: radius, pointerEvents: 'none' }} />
    );
    const gem = (pos: CSSProperties, k: number): ReactNode => (
        <span key={k} aria-hidden="true" style={{ position: 'absolute', width: 9, height: 9, background: ink, transform: 'rotate(45deg)', ...pos }} />
    );
    switch (layout) {
        case 'card':
            return (
                <div style={{ ...paper, width: 'min(88%, 400px)', padding: 'clamp(40px, 11vw, 60px) clamp(18px, 5vw, 30px)', borderRadius: 4 }}>
                    {rule(9, 0.7, 2)}
                    {rule(14, 0.35, 1, 0.6)}
                    {[{ left: 5, top: 5 }, { right: 5, top: 5 }, { left: 5, bottom: 5 }, { right: 5, bottom: 5 }].map((p, i) => gem(p, i))}
                    <div style={{ position: 'relative' }}>{children}</div>
                </div>
            );
        case 'arch':
            return (
                <div style={{ ...paper, width: 'min(84%, 370px)', padding: 'clamp(84px, 22vw, 120px) clamp(18px, 5vw, 30px) clamp(40px, 10vw, 56px)', borderRadius: '999px 999px 8px 8px' }}>
                    {rule(9, 0.75, '999px 999px 4px 4px', 1.2)}
                    {rule(15, 0.35, '999px 999px 2px 2px', 0.6)}
                    <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: 2, width: 12, height: 12, background: ink, transform: 'translateX(-50%) rotate(45deg)' }} />
                    <div style={{ position: 'relative' }}>{children}</div>
                </div>
            );
        case 'oval':
            return (
                <div style={{ ...paper, width: 'min(90%, 390px)', aspectRatio: '0.72', borderRadius: '50%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '14% 13%' }}>
                    {rule(9, 0.75, '50%', 1.2)}
                    {rule(15, 0.35, '50%', 0.6)}
                    <div style={{ position: 'relative' }}>{children}</div>
                </div>
            );
        case 'frame':
            return (
                <div style={{ ...paper, boxShadow: 'none', backgroundColor: withAlpha(surface, 0.0), width: 'min(90%, 420px)', padding: 'clamp(52px, 13vw, 72px) clamp(20px, 6vw, 34px)' }}>
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, backgroundColor: surface, opacity: 0.55, borderRadius: 2 }} />
                    {rule(0, 0.9, 2, 1.4)}
                    {rule(6, 0.45, 1, 0.7)}
                    {[{ left: -4, top: -4 }, { right: -4, top: -4 }, { left: -4, bottom: -4 }, { right: -4, bottom: -4 }].map((p, i) => gem(p, i))}
                    {[{ left: '50%', top: -5, marginLeft: -4 }, { left: '50%', bottom: -5, marginLeft: -4 }].map((p, i) => gem(p, 10 + i))}
                    <div style={{ position: 'relative' }}>{children}</div>
                </div>
            );
        case 'envelope': {
            const pk = pocket || '#e9dcc6';
            return (
                <div style={{ position: 'relative', width: 'min(92%, 410px)', margin: '0 auto', paddingBottom: 'clamp(70px, 18vw, 96px)' }}>
                    {/* the letter */}
                    <div style={{ ...paper, padding: 'clamp(38px, 10vw, 54px) clamp(18px, 5vw, 28px) clamp(64px, 17vw, 92px)', borderRadius: 3 }}>
                        {rule(8, 0.55, 2)}
                        <div style={{ position: 'relative' }}>{children}</div>
                    </div>
                    {/* the pocket it sits in */}
                    <div
                        aria-hidden="true"
                        style={{
                            position: 'absolute', left: '-5%', right: '-5%', bottom: 0, height: 'clamp(130px, 34vw, 180px)',
                            background: `linear-gradient(180deg, ${pk}, ${mixHex(pk, '#000000', 0.08)})`,
                            clipPath: 'polygon(0 0, 50% 42%, 100% 0, 100% 100%, 0 100%)',
                            filter: 'drop-shadow(0 -2px 3px rgba(0,0,0,0.12))',
                        }}
                    />
                    <div aria-hidden="true" style={{ position: 'absolute', left: '-5%', right: '-5%', bottom: 0, height: 'clamp(130px, 34vw, 180px)', pointerEvents: 'none' }}>
                        <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={{ display: 'block' }}>
                            <path d="M0 0 L50 42 L100 0" fill="none" stroke={withAlpha(ink, 0.5)} strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
                        </svg>
                    </div>
                    {/* wax seal */}
                    <div
                        aria-hidden="true"
                        style={{
                            position: 'absolute', left: '50%', bottom: 'calc(clamp(130px, 34vw, 180px) * 0.58 - 26px)', transform: 'translateX(-50%)',
                            width: 52, height: 52, borderRadius: '50%',
                            background: `radial-gradient(circle at 35% 30%, ${mixHex(ink, '#ffffff', 0.35)}, ${ink} 60%, ${mixHex(ink, '#000000', 0.25)})`,
                            boxShadow: '0 4px 10px rgba(0,0,0,0.25), inset 0 0 0 3px rgba(255,255,255,0.18)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: '#fff', fontFamily: 'Georgia, serif', fontSize: 14, letterSpacing: 0.5, textShadow: '0 1px 1px rgba(0,0,0,0.3)',
                        }}
                    >
                        {seal}
                    </div>
                </div>
            );
        }
    }
    return <>{children}</>;
}

/** Section-card paper (sectionStyle: 'card'). */
interface CardLook { surface: string; ink: string; image?: string }

function SectionShell({ bg, frame, frameColor, flora, card, children }: { bg: CustomSectionConfig['bg']; frame?: SectionFrameKind; frameColor?: string; flora?: FloraInk; card?: CardLook | null; children: ReactNode }) {
    if (card) {
        // Each section floats on its own framed card over the page backdrop —
        // the band colours are ignored so the painted background shows between cards.
        return (
            <section style={{ position: 'relative', padding: 'clamp(14px, 3.5vw, 26px) 16px', contentVisibility: 'auto', containIntrinsicSize: '1px 560px' }}>
                <div
                    style={{
                        position: 'relative', maxWidth: 560, margin: '0 auto', overflow: 'hidden',
                        padding: 'clamp(40px, 9vw, 60px) clamp(20px, 5.5vw, 38px)',
                        backgroundColor: card.surface,
                        backgroundImage: card.image ? `url("${mediaUrl(card.image)}")` : undefined,
                        backgroundSize: 'cover', backgroundBlendMode: card.image ? 'multiply' : undefined,
                        borderRadius: 6,
                        boxShadow: '0 14px 40px rgba(0,0,0,0.10), 0 2px 6px rgba(0,0,0,0.05)',
                    }}
                >
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 8, border: `1px solid ${withAlpha(card.ink, 0.55)}`, borderRadius: 3, pointerEvents: 'none' }} />
                    {frame && frame !== 'none' && frame !== 'double' && <SectionFrame kind={frame} color={card.ink} flowers={flora?.flowers} leaf={flora?.leaf} art={flora?.art} />}
                    <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
                </div>
            </section>
        );
    }
    const bgStyle: CSSProperties = (() => {
        switch (bg.type) {
            case 'color':
                return { background: bg.color };
            case 'gradient':
                return {
                    backgroundImage: `linear-gradient(${bg.angle ?? 135}deg, ${bg.color ?? 'transparent'}, ${bg.color2 ?? bg.color ?? 'transparent'})`,
                };
            case 'image':
                return bg.image
                    ? { backgroundImage: `url("${mediaUrl(bg.image)}")`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }
                    : {};
            default:
                return {};
        }
    })();
    return (
        <section
            style={{
                position: 'relative',
                padding: 'clamp(60px, 11vw, 120px) 20px',
                // Skip rendering/animation work for sections that are offscreen —
                // a big win on long cards and low-spec devices.
                contentVisibility: 'auto',
                containIntrinsicSize: '1px 620px',
                ...bgStyle,
            }}
        >
            {frame && frame !== 'none' && frameColor && <SectionFrame kind={frame} color={frameColor} flowers={flora?.flowers} leaf={flora?.leaf} art={flora?.art} />}
            <div style={{ maxWidth: 720, margin: '0 auto', position: 'relative', zIndex: 1 }}>{children}</div>
        </section>
    );
}

/** Scroll-in reveal driven by the section's configured animation. */
function SectionReveal({
    anim,
    preview,
    reduce,
    dur,
    delay = 0,
    style,
    children,
}: {
    anim: CustomSectionConfig['animation'];
    preview?: boolean;
    reduce: boolean;
    dur: number;
    delay?: number;
    style?: CSSProperties;
    children: ReactNode;
}) {
    if (preview || reduce || anim === 'none') {
        return <div style={style}>{children}</div>;
    }
    const initial: { opacity: number; y?: number; x?: number; scale?: number } =
        anim === 'slideUp'
            ? { opacity: 0, y: 40 }
            : anim === 'slideLeft'
              ? { opacity: 0, x: 40 }
              : anim === 'zoom'
                ? { opacity: 0, scale: 0.92 }
                : { opacity: 0 };
    return (
        <motion.div
            style={style}
            initial={initial}
            whileInView={{ opacity: 1, y: 0, x: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: dur, delay, ease: 'easeOut' }}
        >
            {children}
        </motion.div>
    );
}

// =========================================================================
//  Countdown
// =========================================================================

interface TimeLeft {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
}

function useCountdown(target?: string): TimeLeft | null {
    const [now, setNow] = useState<number>(() => Date.now());

    useEffect(() => {
        if (!target) return;
        const t = new Date(target).getTime();
        if (Number.isNaN(t)) return;
        const id = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(id);
    }, [target]);

    if (!target) return null;
    const t = new Date(target).getTime();
    if (Number.isNaN(t)) return null;

    const diff = Math.max(0, t - now);
    return {
        days: Math.floor(diff / 86_400_000),
        hours: Math.floor((diff % 86_400_000) / 3_600_000),
        minutes: Math.floor((diff % 3_600_000) / 60_000),
        seconds: Math.floor((diff % 60_000) / 1_000),
    };
}

/** Owns the one-second tick so only the countdown digits re-render. */
function LiveCountdown({ target, children }: { target?: string; children: (t: TimeLeft) => ReactNode }) {
    const t = useCountdown(target);
    return t ? <>{children(t)}</> : null;
}

function CountdownBox({ theme, value, label }: { theme: Theme; value: number; label: string }) {
    return (
        <div
            style={{
                minWidth: 70,
                padding: '16px 10px',
                borderRadius: 14,
                background: theme.card,
                border: `1px solid ${theme.line}`,
                boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                textAlign: 'center',
            }}
        >
            <div style={{ fontFamily: theme.head, fontSize: 'clamp(28px, 7vw, 40px)', fontWeight: 600, color: theme.primary, lineHeight: 1 }}>
                {String(value).padStart(2, '0')}
            </div>
            <div style={{ fontFamily: BODY, fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: theme.secondary, marginTop: 8 }}>
                {label}
            </div>
        </div>
    );
}

/** Full-bleed image backdrop for the cover, with a legibility scrim + optional blur. */
function CoverBackdrop({ image, overlay, overlayColor, blur }: { image: string; overlay: number; overlayColor: string; blur: number }) {
    const pad = blur > 0 ? -Math.ceil(blur * 2.5) : 0;
    return (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, overflow: 'hidden' }}>
            <div
                style={{
                    position: 'absolute',
                    inset: pad,
                    backgroundImage: `url("${image}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                    filter: blur > 0 ? `blur(${blur}px)` : undefined,
                }}
            />
            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    background: `linear-gradient(180deg, ${withAlpha(overlayColor, Math.max(0, overlay - 0.14))} 0%, ${withAlpha(overlayColor, overlay)} 58%, ${withAlpha(overlayColor, Math.min(0.96, overlay + 0.16))} 100%)`,
                }}
            />
        </div>
    );
}

// =========================================================================
//  Main engine component
// =========================================================================

export default function CustomTemplate({ data, preview, slots }: TemplateProps) {
    const tr = useCardText();
    const cfg = normalizeConfig(data.templateConfig);
    const reduce = useReducedMotion() ?? false;
    const perf = usePerf();
    // The Designer sets this so the ambient effect stays visible in the editor's
    // settled preview (real cards / thumbnails leave it unset).
    const previewFx = !!data.previewFx;

    // ----- palette / theme (cfg.palette overrides data.palette) -----
    const palette = cfg.palette;
    // Card surfaces (countdown, contacts, gift, wishes…) must contrast with the
    // text placed on them. A light template's primary is dark → a near-white card
    // reads well; a dark template's primary is pale → it would vanish on white, so
    // we drop to a dark glass instead. Pick whichever gives the better contrast.
    const darkCardTone = mixHex(palette.bg, '#000000', 0.42);
    const useDarkCard = contrastRatio(palette.primary, darkCardTone) > contrastRatio(palette.primary, '#ffffff');
    const cardSurface = useDarkCard ? withAlpha(darkCardTone, 0.82) : 'rgba(255,255,255,0.74)';
    const theme: Theme = {
        primary: palette.primary,
        secondary: palette.secondary,
        accent: palette.accent,
        bg: palette.bg,
        text: palette.text,
        card: cardSurface,
        line: withAlpha(palette.accent, useDarkCard ? 0.5 : 0.35),
        head: findCardFont(cfg.headFont)?.stack ?? headingFont(cfg.heading, cfg.headingFontUrl),
        names: '',
    };
    theme.names = `var(--pk-name, ${findCardFont(cfg.nameFont)?.stack ?? theme.head})`;
    // The design's own web fonts load on demand, like the host's font does.
    useEffect(() => { loadCardFont(cfg.headFont); loadCardFont(cfg.nameFont); }, [cfg.headFont, cfg.nameFont]);

    // Inject the uploaded custom heading face (only when a custom font URL is present).
    const customFontFace =
        cfg.heading === 'custom' && cfg.headingFontUrl
            ? `@font-face { font-family: 'pkcustomhead'; src: url("${cfg.headingFontUrl}"); font-display: swap; }`
            : '';

    const calm = cfg.motion === 'calm';
    // Duration scaler: calm = a touch slower / gentler, lively = a touch snappier.
    const D = (base: number) => base * (calm ? 1.15 : 0.82);

    const reveal = cfg.cover.reveal;
    const coverAccent = cfg.cover.accentColor || palette.primary;
    const effectColor = cfg.effect.color || palette.accent;
    // Density is throttled on low-spec devices so the ambient layer stays smooth.
    const effectCount = clampInt(cfg.effect.density * perf.scale, 3, perf.cap);
    const decoColor = cfg.decoration.color || palette.accent;
    const flora: FloraInk = { flowers: cfg.decoration.flowers, leaf: cfg.decoration.leaf, ink: palette.primary, mist: palette.bg, paint: cfg.decoration.paint, art: cfg.decoration.art };

    // ----- whole-card background (gradient/tint paints edge-to-edge; an image
    //       becomes a full-bleed cover backdrop with a legibility scrim) -----
    const bg: CustomBackground = cfg.background ?? { type: 'none' };
    const bgImage = bg.type === 'image' && bg.image ? (mediaUrl(bg.image) ?? null) : null;
    const bgScreen = bg.fit === 'screen';
    const SHEEN = 'radial-gradient(120% 60% at 50% 0%, rgba(255,255,255,0.5), rgba(255,255,255,0) 55%)';
    // NOTE: keep these as the `backgroundColor` / `backgroundImage` LONGHANDS, never
    // a `background` shorthand + a sibling `undefined` — React coerces an undefined
    // style value to '', which would then wipe the shorthand's gradient.
    const rootBgColor: string =
        bg.type === 'gradient'
            ? (bg.color ?? palette.bg) // solid fallback painted under the gradient
            : bg.type === 'color'
              ? (bg.color ?? palette.bg)
              : palette.bg;
    const rootBgImage: string | undefined =
        bg.type === 'gradient'
            ? `linear-gradient(${bg.angle ?? 135}deg, ${bg.color ?? palette.bg}, ${bg.color2 ?? bg.color ?? palette.bg})`
            : bg.type === 'color'
              ? undefined // solid tint only — no sheen over a chosen flat colour
              : SHEEN; // none / image: keep the gentle top sheen over the flat palette bg
    const bgOverlay = Math.max(0, Math.min(0.92, bg.overlay ?? 0.34));
    const bgOverlayColor = bg.overlayColor || palette.bg;
    const bgBlur = clampInt(bg.blur ?? 0, 0, 10);
    // Text over a photo needs a soft shadow to stay crisp on any image.
    // (Not over a painted 'screen' backdrop — those are designed to be read on.)
    const coverTextShadow = bgImage && !bgScreen ? '0 1px 14px rgba(0,0,0,0.30), 0 0 2px rgba(0,0,0,0.18)' : undefined;

    const groomShort = data.groomShort ?? data.groomName;
    const brideShort = data.brideShort ?? data.brideName;
    const gInit = (groomShort || 'G').trim().charAt(0).toUpperCase();
    const bInit = (brideShort || 'B').trim().charAt(0).toUpperCase();
    const initials = `${gInit}&${bInit}`;
    // The bride's family hosting? Then her name reads first (doc rule).
    const brideFirst = (data.inviteSide === 'bride' || data.inviteSide === 'both_bride');
    const [nameFirst, nameSecond] = brideFirst ? [brideShort, groomShort] : [groomShort, brideShort];
    const [fullFirst, fullSecond] = brideFirst ? [data.brideName, data.groomName] : [data.groomName, data.brideName];
    const [parentsFirst, parentsSecond] = brideFirst ? [data.brideParents, data.groomParents] : [data.groomParents, data.brideParents];
    // Walimah heading: undefined → template default; '' → hidden; else custom.
    const walimahHeading = data.walimahLabel === undefined ? tr('Walimatulurus') : data.walimahLabel;

    // In preview / reduced-motion we render the SETTLED cover (skip the intro).
    const staticCover = !!preview || reduce;
    // Gallery thumbnails: the cover alone, frozen (see TemplateCover).
    const coverOnly = !!data.coverOnly;

    // ----- cover layout + section cards -----
    const layout = cfg.coverLayout ?? 'classic';
    const surf = cfg.surface ?? {};
    const surfaceInk = surf.ink || decoColor;
    const surfaceColor = withAlpha(surf.color || palette.bg, surf.opacity ?? 0.9);
    const monogram = [cfg.decoration.style, ...(cfg.decoration.layers ?? [])].includes('artWreath');
    const cardLook: CardLook | null = cfg.sectionStyle === 'card' ? { surface: surfaceColor, ink: surfaceInk, image: surf.image } : null;
    // Section kit: skins, headings, ornaments, layouts and scroll entrances.
    const kit = cfg.kit ? kitDefaults(cfg.kit) : null;
    const kitLook: KitLook = { surface: surfaceColor, solid: surf.color || palette.bg, ink: surfaceInk, image: surf.image ? mediaUrl(surf.image) ?? undefined : undefined };
    const art = cfg.decoration.art;

    // Envelope is its own reveal; curtain/door/box are the
    // "overlay" reveals that can carry a tap-to-open welcome gate.
    const isEnvelope = reveal === 'envelope';
    const gateEligible = reveal === 'curtain' || reveal === 'door' || reveal === 'box' || reveal === 'blinds' || reveal === 'split';
    const gateOn = cfg.cover.gate !== false && gateEligible && !staticCover;
    const openLabel = cfg.cover.openLabel?.trim() || tr('Buka');

    const [revealed, setRevealed] = useState<boolean>(staticCover);
    const [envGone, setEnvGone] = useState<boolean>(!isEnvelope || staticCover);

    // Auto-play the cover reveal shortly after mount — UNLESS a welcome gate is on
    // (then the guest taps Open) or the cover is settled (preview / reduced motion).
    useEffect(() => {
        if (staticCover || gateOn) return;
        const wait = isEnvelope ? 1500 : 80;
        const id = window.setTimeout(() => setRevealed(true), wait);
        return () => window.clearTimeout(id);
    }, [staticCover, gateOn, isEnvelope]);

    // The ticking countdown lives in its own small components (LiveCountdown) so
    // only those digits re-render every second — never the whole card.
    const hasCountdown = useMemo(() => !!data.receptionAt && !Number.isNaN(new Date(data.receptionAt).getTime()), [data.receptionAt]);

    const [copied, setCopied] = useState(false);
    const handleCopy = () => {
        const acc = data.gift?.accountNo;
        if (!acc || !navigator.clipboard) return;
        navigator.clipboard
            .writeText(acc)
            .then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2200);
            })
            .catch(() => undefined);
    };

    // Lock scrolling behind a closed gate / envelope so a guest can't skip it.
    const locked = (isEnvelope && !envGone) || (gateOn && !revealed);

    const rootStyle: CSSProperties = {
        fontFamily: BODY,
        fontSize: 18,
        lineHeight: 1.7,
        color: theme.text,
        // Longhands only (see note above): a configured gradient/tint owns the
        // surface; none/image keep the gentle top sheen over the flat palette bg.
        backgroundColor: rootBgColor,
        backgroundImage: rootBgImage,
        WebkitFontSmoothing: 'antialiased',
        position: 'relative',
        // Unlocked: horizontal overflow is clipped by the .pk-croot class (clip, not
        // hidden — `hidden` would make this a scroll container and stop the pinned
        // 'screen' backdrop from staying put while the guest scrolls).
        ...(locked ? { height: '100vh', overflow: 'hidden' } : {}),
    };

    const buttonBase: CSSProperties = {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: '13px 22px',
        borderRadius: 999,
        fontFamily: BODY,
        fontSize: 15,
        fontWeight: 600,
        letterSpacing: '0.02em',
        textDecoration: 'none',
        cursor: 'pointer',
        border: `1px solid ${theme.accent}`,
        transition: 'transform 0.15s ease',
    };

    // Cover content entrance (varies by reveal type; settled instantly when static).
    const coverInitial: false | { opacity: number; scale?: number } = staticCover
        ? false
        : reveal === 'zoom'
          ? { opacity: 0, scale: 0.6 }
          : reveal === 'plain'
            ? { opacity: 0, scale: 0.96 }
            : { opacity: 0 };
    const coverAnimate: undefined | { opacity: number; scale?: number } = staticCover
        ? undefined
        : revealed
          ? { opacity: 1, scale: 1 }
          : reveal === 'zoom'
            ? { opacity: 0, scale: 0.6 }
            : reveal === 'plain'
              ? { opacity: 0, scale: 0.96 }
              : { opacity: 0 };
    const coverDelay = reveal === 'curtain' || reveal === 'door' || reveal === 'box' || reveal === 'blinds' || reveal === 'split' ? 0.9 : isEnvelope ? 1.3 : 0.1;

    const bismillah = data.bismillah ? (
        data.bismillahText ? (
            <div style={{ fontFamily: theme.head, fontSize: 'clamp(18px, 4.5vw, 26px)', color: theme.primary, lineHeight: 1.7, marginBottom: 22, whiteSpace: 'pre-line' }}>
                {data.bismillahText}
            </div>
        ) : (
        <div style={{ direction: 'rtl', fontFamily: ARABIC, fontSize: 'clamp(22px, 5.5vw, 34px)', color: theme.primary, lineHeight: 1.9, marginBottom: 22 }}>
            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
        </div>
        )
    ) : null;

    const sec = (key: string): CustomSectionConfig => cfg.sections[key];

    // Section wrapper / heading / divider: the kit's when the design has one,
    // otherwise the classic band (or card) with its configured reveal.
    // (Plain functions, not components — the card re-renders every second for
    // the countdown and must not remount its sections.)
    const SEC_IDX: Record<string, number> = { opening: 0, couple: 1, prayer: 2, date: 3, program: 4, location: 5, wishes: 6, wishlist: 7, contacts: 8, gift: 9, gallery: 10 };
    const LEADS = ['couple', 'date', 'location', 'gift'];
    const wrap = (key: string, children: ReactNode): ReactNode => {
        if (!kit) {
            return (
                <SectionShell bg={sec(key).bg} frame={cfg.sectionFrame} frameColor={decoColor} flora={flora} card={cardLook}>
                    <SectionReveal anim={sec(key).animation} preview={preview} reduce={reduce} dur={D(0.8)}>
                        {children}
                    </SectionReveal>
                </SectionShell>
            );
        }
        const idx = SEC_IDX[key] ?? 0;
        return (
            <KitShell
                kit={kit}
                look={kitLook}
                idx={idx}
                art={art}
                seal={initials}
                animate={!preview && !reduce}
                dur={D(0.8)}
                lead={LEADS.includes(key) ? <KitInterludeBand kind={kit.interlude} art={art} flip={idx % 2 === 1} ink={theme.accent} /> : undefined}
            >
                {children}
            </KitShell>
        );
    };
    const heading = (eyebrow: string, title: string, icon?: ReactNode): ReactNode =>
        kit ? (
            <KitHeading style={kit.head} orn={kit.orn} theme={theme} look={kitLook} eyebrow={eyebrow} title={title} icon={icon} art={art} />
        ) : (
            <SectionHeading theme={theme} eyebrow={eyebrow} title={title} icon={icon} />
        );
    const divider = (): ReactNode => (kit ? <KitOrnament kind={kit.orn} color={theme.accent} art={art} /> : <Divider theme={theme} />);

    return (
        <div className="pk-croot" style={rootStyle}>
            {textureImage(cfg.texture) && (
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none', backgroundImage: textureImage(cfg.texture), opacity: 0.5, mixBlendMode: 'multiply' }} />
            )}
            <style>{`
                ${customFontFace}
                @keyframes pk-fall {
                    0%   { transform: translateY(-12vh); opacity: 0; }
                    10%  { opacity: 0.85; }
                    90%  { opacity: 0.85; }
                    100% { transform: translateY(112vh); opacity: 0; }
                }
                @keyframes pk-rise {
                    0%   { transform: translateY(110vh) scale(0.7); opacity: 0; }
                    12%  { opacity: 0.7; }
                    88%  { opacity: 0.7; }
                    100% { transform: translateY(-12vh) scale(1); opacity: 0; }
                }
                @keyframes pk-rain {
                    0%   { transform: translateY(-14vh); opacity: 0; }
                    10%  { opacity: 0.9; }
                    100% { transform: translateY(116vh); opacity: 0.4; }
                }
                @keyframes pk-sway {
                    0%   { transform: translateX(-11px) rotate(-22deg); }
                    100% { transform: translateX(11px) rotate(22deg); }
                }
                @keyframes pk-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
                @keyframes pk-tumble {
                    0%   { transform: rotateZ(0deg) scaleX(1); }
                    50%  { transform: rotateZ(180deg) scaleX(0.4); }
                    100% { transform: rotateZ(360deg) scaleX(1); }
                }
                @keyframes pk-twinkle {
                    0%,100% { transform: scale(0.55); opacity: 0.15; }
                    50%     { transform: scale(1); opacity: 0.9; }
                }
                @keyframes pk-sparkle {
                    0%,100% { transform: translateY(3px) scale(0.5) rotate(0deg); opacity: 0; }
                    50%     { transform: translateY(-3px) scale(1) rotate(90deg); opacity: 0.9; }
                }
                @keyframes pk-pulse {
                    0%,100% { transform: translateY(0); opacity: 0.85; }
                    50%     { transform: translateY(4px); opacity: 1; }
                }
                @keyframes pk-glow {
                    0%,100% { opacity: 0.35; }
                    50%     { opacity: 0.6; }
                }
                @keyframes pk-drift {
                    0%   { transform: translate(-10px, 6px); }
                    50%  { transform: translate(9px, -9px); }
                    100% { transform: translate(-6px, 11px); }
                }
                @keyframes pk-firefly {
                    0%,100% { transform: scale(0.65); opacity: 0.12; }
                    50%     { transform: scale(1.1); opacity: 1; }
                }
                @keyframes pk-flutter {
                    0%,100% { transform: scaleX(1); }
                    50%     { transform: scaleX(0.42); }
                }
                @keyframes pk-shimmer {
                    0%,100% { transform: scale(0.7); opacity: 0.4; }
                    50%     { transform: scale(1.12); opacity: 1; }
                }
                @keyframes pk-meteor {
                    0%   { transform: translate(-30px, -30px); opacity: 0; }
                    12%  { opacity: 1; }
                    70%  { opacity: 1; }
                    100% { transform: translate(70vw, 70vh); opacity: 0; }
                }
                @keyframes pk-floral-sway {
                    0%,100% { transform: rotate(-2deg); }
                    50%     { transform: rotate(2deg); }
                }
                @keyframes pk-floral-breathe {
                    0%,100% { transform: rotate(1.6deg) scale(1.02); }
                    50%     { transform: rotate(-1.6deg) scale(1); }
                }
                @media (prefers-reduced-motion: reduce) {
                    * { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; }
                }
                .pk-still, .pk-still * { animation: none !important; }
                .pk-croot { overflow-x: hidden; overflow-x: clip; }
                ${kit ? KIT_CSS : ''}
            `}</style>

            {/* Full-card background photo (behind EVERYTHING, not just the cover) so
                the card reads as one image with a legibility scrim — the sections
                below no longer sit on a muddy palette veil. Scrim is heavier at the
                top (cover text) and lighter below so the photo stays visible. */}
            {bgImage && bgScreen && (
                // One screen-sized backdrop pinned behind the content (sticky, so it is
                // composited — no background-attachment: fixed jank on phones).
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
                    <div
                        style={{
                            position: 'sticky', top: 0, height: 'var(--pk-vh, 100vh)', width: '100%',
                            backgroundImage: `url("${bgImage}")`, backgroundSize: 'cover', backgroundPosition: 'center',
                        }}
                    >
                        {bgOverlay > 0.02 && <div style={{ position: 'absolute', inset: 0, background: withAlpha(bgOverlayColor, bgOverlay) }} />}
                    </div>
                </div>
            )}
            {bgImage && !bgScreen && (
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, overflow: 'hidden' }}>
                    <div
                        style={{
                            position: 'absolute', inset: bgBlur > 0 ? -Math.ceil(bgBlur * 2.5) : 0,
                            backgroundImage: `url("${bgImage}")`, backgroundSize: 'cover', backgroundPosition: 'center top',
                            filter: bgBlur > 0 ? `blur(${bgBlur}px)` : undefined,
                        }}
                    />
                    <div
                        style={{
                            position: 'absolute', inset: 0,
                            background: `linear-gradient(180deg, ${withAlpha(bgOverlayColor, Math.min(0.96, bgOverlay + 0.14))} 0%, ${withAlpha(bgOverlayColor, bgOverlay)} 30%, ${withAlpha(bgOverlayColor, Math.max(0.12, bgOverlay - 0.14))} 100%)`,
                        }}
                    />
                </div>
            )}

            {/* Ambient particle layer (over the whole card). Off for reduced-motion;
                normally skipped in `preview`, but the Designer forces it via previewFx
                so the editor shows the effect live. */}
            {cfg.effect.type !== 'none' && !reduce && (!staticCover || previewFx) && (
                <Ambient effect={cfg.effect.type} color={effectColor} palette={palette} count={effectCount} calm={calm} simplify={perf.simplify} />
            )}

            {/* Envelope / letter reveal overlay */}
            {isEnvelope && !envGone && (
                <EnvelopeCover
                    theme={theme}
                    accent={coverAccent}
                    initials={initials}
                    opened={revealed}
                    onOpen={() => setRevealed(true)}
                    onGone={() => setEnvGone(true)}
                    groomShort={nameFirst}
                    brideShort={nameSecond}
                    reduce={reduce}
                />
            )}

            {/* ---------------------------------------------------------- */}
            {/* 1. COVER                                                    */}
            {/* ---------------------------------------------------------- */}
            <section
                style={{
                    position: 'relative',
                    minHeight: 'var(--pk-vh, 100vh)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: layout === 'top' ? 'flex-start' : 'center',
                    textAlign: 'center',
                    padding: layout === 'top' ? 'max(56px, calc(var(--pk-vh, 100vh) * 0.09)) 20px 48px' : '72px 20px 48px',
                    // Clear the absolutely-positioned scroll cue below (~66px tall from the
                    // bottom edge) so centred content can never sit underneath it.
                    paddingBottom: 'var(--pk-cue-clear, 96px)',
                    overflow: 'hidden',
                }}
            >
                {/* The photo is now a full-card backdrop above; the cover just sits on it. */}
                {[cfg.decoration.style, ...(cfg.decoration.layers ?? [])].map((st, i) => (
                    <Decoration key={`${st}-${i}`} style={st} color={decoColor} color2={cfg.decoration.color2} faded={!staticCover && !revealed} flora={flora} still={coverOnly} />
                ))}

                <div className={kit && !coverOnly ? 'pkk-exit' : undefined} style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: 560 }}>
                <motion.div
                    initial={coverInitial}
                    animate={coverAnimate}
                    transition={{ duration: D(1), delay: staticCover ? 0 : coverDelay, ease: EASE_OUT }}
                    style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: 560, textShadow: coverTextShadow }}
                >
                  <CoverPanel layout={layout} surface={surfaceColor} ink={surfaceInk} image={surf.image} pocket={surf.pocket || mixHex(surf.color || palette.bg, surfaceInk, 0.16)} seal={initials}>
                    {bismillah}

                    {monogram && (
                        // Painted wreath monogram: the couple's initials ringed in flowers.
                        <div aria-hidden="true" style={{ position: 'relative', width: 'min(42vw, 180px)', margin: '-6px auto 8px' }}>
                            <img src={artSrc(cfg.decoration.art || 'blush', 'wreath')} alt="" decoding="async" draggable={false} style={{ display: 'block', width: '100%', height: 'auto' }} />
                            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: theme.names, fontSize: 'clamp(24px, 6.5vw, 36px)', color: theme.primary, lineHeight: 1 }}>
                                {gInit}<span style={{ fontSize: '0.6em', color: theme.accent, margin: '0 4px' }}>&amp;</span>{bInit}
                            </div>
                        </div>
                    )}
                    {!!walimahHeading?.trim() && (
                        <div style={{ fontFamily: BODY, fontSize: 12, letterSpacing: '0.3em', textTransform: 'uppercase', color: theme.secondary, marginBottom: 12 }}>
                            {walimahHeading}
                        </div>
                    )}
                    <div style={{ fontFamily: theme.names, fontSize: 'clamp(34px, 9vw, 56px)', fontWeight: 600, color: theme.primary, lineHeight: 1.1 }}>
                        {nameFirst}
                    </div>
                    <div style={{ fontFamily: theme.head, fontStyle: 'italic', fontSize: 'clamp(22px, 6vw, 34px)', color: theme.accent, margin: '2px 0' }}>
                        &amp;
                    </div>
                    <div style={{ fontFamily: theme.names, fontSize: 'clamp(34px, 9vw, 56px)', fontWeight: 600, color: theme.primary, lineHeight: 1.1 }}>
                        {nameSecond}
                    </div>

                    <Divider theme={theme} />

                    {data.dateLabel && (
                        <div style={{ fontFamily: theme.head, fontSize: 'clamp(18px, 4.5vw, 24px)', color: theme.primary, marginTop: 18 }}>
                            {data.dateLabel}
                        </div>
                    )}
                  </CoverPanel>
                </motion.div>
                </div>

                {/* scroll cue */}
                <motion.div
                    initial={staticCover ? false : { opacity: 0 }}
                    animate={staticCover ? undefined : { opacity: revealed ? 1 : 0 }}
                    transition={{ duration: 0.8, delay: staticCover ? 0 : coverDelay + 0.6 }}
                    style={{
                        position: 'absolute',
                        bottom: 24,
                        left: 0,
                        right: 0,
                        zIndex: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        color: theme.secondary,
                    }}
                >
                    <span style={{ fontFamily: BODY, fontSize: 11, letterSpacing: '0.24em', textTransform: 'uppercase' }}>{tr("Skrol")}</span>
                    <motion.div
                        animate={staticCover ? undefined : { y: [0, 9, 0] }}
                        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                        style={{ willChange: 'transform' }}
                    >
                        <ChevronDown size={22} />
                    </motion.div>
                </motion.div>

                {/* Curtain / door / box / blinds reveal overlays */}
                {!staticCover && reveal === 'curtain' && (
                    <>
                        <CurtainPanel side="left" open={revealed} color={coverAccent} dur={D(1.5)} />
                        <CurtainPanel side="right" open={revealed} color={coverAccent} dur={D(1.5)} />
                    </>
                )}
                {!staticCover && reveal === 'door' && <DoorPanels open={revealed} color={coverAccent} dur={D(1.4)} />}
                {!staticCover && reveal === 'box' && <BoxCover open={revealed} color={coverAccent} dur={D(1.1)} />}
                {!staticCover && reveal === 'blinds' && <BlindsCover open={revealed} color={coverAccent} dur={D(1.2)} />}
                {!staticCover && reveal === 'split' && <SplitCover open={revealed} color={coverAccent} dur={D(1.3)} />}

                {/* Welcome gate: the closed overlay carries the name + Open button. */}
                {gateOn && (
                    <GateContent
                        theme={theme}
                        panelColor={coverAccent}
                        kicker={walimahHeading?.trim() || tr('Raikan Cinta')}
                        groomShort={nameFirst}
                        brideShort={nameSecond}
                        dateLabel={data.dateLabel}
                        openLabel={openLabel}
                        open={revealed}
                        onOpen={() => setRevealed(true)}
                    />
                )}
            </section>

            {!coverOnly && (<>
            {/* ---------------------------------------------------------- */}
            {/* 2. OPENING — inviting parents (hosts) + invitation words    */}
            {/* ---------------------------------------------------------- */}
            {sec('opening').enabled && (data.openingLine || parentsFirst || parentsSecond || data.hostsIntro) && (
                wrap('opening',
                        <div style={{ textAlign: 'center' }}>
                            <Rv style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
                                {kit && art && kit.orn === 'sprig' ? (
                                    <img aria-hidden="true" src={artSrc(art, 'wreath')} alt="" loading="lazy" decoding="async" style={{ width: 92, height: 'auto' }} />
                                ) : (
                                    <Heart size={22} color={theme.accent} />
                                )}
                            </Rv>
                            {/* Greeting/lead-in above the inviting parents. */}
                            {!!data.hostsIntro?.trim() && (
                                <Rv>
                                <p style={{ fontFamily: theme.head, fontSize: 'clamp(15px, 3.4vw, 19px)', lineHeight: 1.65, color: theme.secondary, margin: '0 auto 20px', maxWidth: 560, whiteSpace: 'pre-line' }}>
                                    {data.hostsIntro}
                                </p>
                                </Rv>
                            )}
                            {/* Parents as the inviting families (doc order: parents → invitation
                                words), each family's father & mother on their own line. */}
                            {(parentsFirst || parentsSecond) && (
                                <Rv style={{ marginBottom: 22 }}>
                                    {[parentsFirst, parentsSecond].filter(Boolean).map((fam, fi) => (
                                        <div key={fi} style={{ marginTop: fi ? 20 : 0 }}>
                                            {splitFamily(fam).map((n, i, arr) => (
                                                <div key={i}>
                                                    <div style={{ fontFamily: theme.head, fontSize: 'clamp(19px, 4.4vw, 27px)', fontWeight: 500, color: theme.primary, lineHeight: 1.4 }}>{n}</div>
                                                    {i < arr.length - 1 && <div style={{ fontFamily: theme.head, fontStyle: 'italic', color: theme.accent, fontSize: 'clamp(15px, 3.4vw, 19px)', margin: '3px 0' }}>&amp;</div>}
                                                </div>
                                            ))}
                                        </div>
                                    ))}
                                </Rv>
                            )}
                            {data.openingLine && (
                                <Rv>
                                <p style={{ fontFamily: theme.head, fontSize: kit ? 'clamp(19px, 4.4vw, 26px)' : 'clamp(21px, 4.4vw, 30px)', fontWeight: 500, lineHeight: 1.6, color: theme.primary, margin: '0 auto', maxWidth: 620 }}>
                                    {data.openingLine}
                                </p>
                                </Rv>
                            )}
                            <Rv>{divider()}</Rv>
                        </div>
                )
            )}

            {/* ---------------------------------------------------------- */}
            {/* 3. COUPLE (names)                                           */}
            {/* ---------------------------------------------------------- */}
            {sec('couple').enabled && (
                wrap('couple', (() => {
                    const nameH: CSSProperties = { fontFamily: theme.names, fontSize: kit ? 'clamp(28px, 7vw, 42px)' : 'clamp(30px, 7vw, 48px)', fontWeight: 600, color: theme.primary, margin: 0, lineHeight: 1.15 };
                    if (kit?.couple === 'monogram') {
                        const ring: CSSProperties = { width: 'clamp(84px, 24vw, 112px)', aspectRatio: '1', borderRadius: '50%', border: `1px solid ${theme.accent}`, boxShadow: `0 0 0 5px ${withAlpha(theme.accent, 0.12)}, inset 0 0 0 4px ${withAlpha(kitLook.solid, 0.6)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: theme.names, fontSize: 'clamp(38px, 11vw, 54px)', color: theme.primary, background: withAlpha(kitLook.solid, 0.5) };
                        return (
                            <>
                                {heading(tr('Pasangan Bahagia'), tr('Pengantin'))}
                                <Rv style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                                    <div style={ring}>{nameFirst?.trim().charAt(0)}</div>
                                    <span style={{ fontFamily: theme.head, fontStyle: 'italic', fontSize: 30, color: theme.accent }}>&amp;</span>
                                    <div style={ring}>{nameSecond?.trim().charAt(0)}</div>
                                </Rv>
                                <Rv style={{ textAlign: 'center', marginTop: 24 }}>
                                    <h3 style={{ ...nameH, fontFamily: theme.head, fontWeight: 500, fontSize: 'clamp(22px, 5.6vw, 30px)' }}>{fullFirst}</h3>
                                    <div style={{ fontFamily: theme.head, fontStyle: 'italic', color: theme.accent, margin: '6px 0' }}>{tr('bersama')}</div>
                                    <h3 style={{ ...nameH, fontFamily: theme.head, fontWeight: 500, fontSize: 'clamp(22px, 5.6vw, 30px)' }}>{fullSecond}</h3>
                                </Rv>
                            </>
                        );
                    }
                    if (kit?.couple === 'split') {
                        return (
                            <>
                                {heading(tr('Pasangan Bahagia'), tr('Pengantin'))}
                                <div style={{ position: 'relative', textAlign: 'center', padding: '8px 0' }}>
                                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: theme.head, fontStyle: 'italic', fontSize: 'clamp(170px, 50vw, 240px)', lineHeight: 1, color: withAlpha(theme.accent, 0.1), pointerEvents: 'none' }}>&amp;</div>
                                    <Rv style={{ position: 'relative' }}><h3 style={nameH}>{fullFirst}</h3></Rv>
                                    <Rv style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, margin: '18px 0' }}>
                                        <span style={{ width: 70, height: 1, background: theme.accent }} />
                                        <span style={{ width: 38, height: 38, borderRadius: '50%', border: `1px solid ${theme.accent}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: theme.head, fontStyle: 'italic', fontSize: 20, color: theme.accent }}>&amp;</span>
                                        <span style={{ width: 70, height: 1, background: theme.accent }} />
                                    </Rv>
                                    <Rv style={{ position: 'relative' }}><h3 style={nameH}>{fullSecond}</h3></Rv>
                                </div>
                            </>
                        );
                    }
                    return (
                        <>
                            {heading(tr('Pasangan Bahagia'), tr('Pengantin'))}
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
                                <Rv style={{ textAlign: 'center', width: '100%' }}>
                                    <h3 style={nameH}>{fullFirst}</h3>
                                </Rv>
                                <Rv style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
                                    <svg width={56} height={16} viewBox="0 0 56 16" aria-hidden="true">
                                        <line x1="0" y1="8" x2="48" y2="8" stroke={theme.accent} strokeWidth={1} />
                                        <circle cx="52" cy="8" r="2" fill={theme.accent} />
                                    </svg>
                                    <span style={{ fontFamily: theme.head, fontStyle: 'italic', fontSize: 'clamp(40px, 9vw, 60px)', color: theme.accent, lineHeight: 1 }}>
                                        &amp;
                                    </span>
                                    <svg width={56} height={16} viewBox="0 0 56 16" aria-hidden="true">
                                        <circle cx="4" cy="8" r="2" fill={theme.accent} />
                                        <line x1="8" y1="8" x2="56" y2="8" stroke={theme.accent} strokeWidth={1} />
                                    </svg>
                                </Rv>
                                <Rv style={{ textAlign: 'center', width: '100%' }}>
                                    <h3 style={nameH}>{fullSecond}</h3>
                                </Rv>
                            </div>
                        </>
                    );
                })())
            )}

            {/* ---------------------------------------------------------- */}
            {/* 3b. PRAYER (doa) — sits before the countdown                */}
            {/* ---------------------------------------------------------- */}
            {sec('prayer').enabled && data.prayer && (() => {
                const lines = data.prayer.split('\n');
                const body = lines.filter((l) => !l.trim().startsWith('#')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
                const hashes = lines.filter((l) => l.trim().startsWith('#'));
                return (
                    wrap('prayer',
                            <div style={{ position: 'relative', textAlign: 'center', maxWidth: 600, margin: '0 auto' }}>
                                {kit ? (
                                    <Rv><div aria-hidden="true" style={{ fontFamily: 'Georgia, serif', fontSize: 64, lineHeight: 0.6, height: 30, color: withAlpha(theme.accent, 0.55) }}>“</div></Rv>
                                ) : (
                                    <Divider theme={theme} />
                                )}
                                <Rv>
                                <p style={{ fontFamily: theme.head, fontStyle: 'italic', fontSize: kit ? 'clamp(16px, 3.9vw, 21px)' : 'clamp(17px, 3.9vw, 23px)', lineHeight: 1.75, color: theme.primary, margin: '18px 0 0', whiteSpace: 'pre-line' }}>
                                    {kit?.words ? <LitWords text={body} /> : body}
                                </p>
                                </Rv>
                                {hashes.map((h, i) => (
                                    <Rv key={i} style={{ marginTop: 16, fontFamily: theme.head, fontSize: 'clamp(15px, 3.4vw, 19px)', fontWeight: 600, letterSpacing: '0.04em', color: theme.accent }}>{h.trim()}</Rv>
                                ))}
                                {kit && <Rv>{divider()}</Rv>}
                            </div>
                    )
                );
            })()}

            {/* ---------------------------------------------------------- */}
            {/* 4. DATE + COUNTDOWN                                         */}
            {/* ---------------------------------------------------------- */}
            {sec('date').enabled && (
                wrap('date', kit ? (
                    <>
                        {heading(tr('Menuju Hari Bahagia'), tr('Kira Detik Bahagia'), <Calendar size={14} />)}
                        <KitDateBlock style={kit.date} iso={data.eventDate ?? data.receptionAt} theme={theme} look={kitLook} dateLabel={data.dateLabel} timeLabel={data.timeLabel} hijriLabel={data.hijriLabel} />
                        {hasCountdown && <LiveCountdown target={data.receptionAt}>{(t) => <KitCountdown style={kit.count} t={t} theme={theme} look={kitLook} labels={[tr('Hari'), tr('Jam'), tr('Minit'), tr('Saat')]} />}</LiveCountdown>}
                    </>
                ) : (
                    <>
                        <SectionHeading theme={theme} eyebrow={tr("Menuju Hari Bahagia")} title={tr("Kira Detik Bahagia")} icon={<Calendar size={15} />} />
                        <div style={{ textAlign: 'center' }}>
                            {data.dateLabel && (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontFamily: theme.head, fontSize: 'clamp(22px, 5vw, 30px)', color: theme.primary }}>
                                    <Calendar size={20} color={theme.accent} />
                                    {data.dateLabel}
                                </div>
                            )}
                            {data.timeLabel && (
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10, color: theme.secondary, fontSize: 17 }}>
                                    <Clock size={17} color={theme.accent} />
                                    {data.timeLabel}
                                </div>
                            )}
                            {data.hijriLabel && <div style={{ marginTop: 6, color: theme.secondary, fontStyle: 'italic' }}>{data.hijriLabel}</div>}
                        </div>
                        {hasCountdown && (
                            <LiveCountdown target={data.receptionAt}>{(countdown) => (
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 34 }}>
                                <CountdownBox theme={theme} value={countdown.days} label={tr("Hari")} />
                                <CountdownBox theme={theme} value={countdown.hours} label={tr("Jam")} />
                                <CountdownBox theme={theme} value={countdown.minutes} label={tr("Minit")} />
                                <CountdownBox theme={theme} value={countdown.seconds} label={tr("Saat")} />
                            </div>
                            )}</LiveCountdown>
                        )}
                    </>
                ))
            )}

            {/* ---------------------------------------------------------- */}
            {/* 5. PROGRAM (atur cara)                                      */}
            {/* ---------------------------------------------------------- */}
            <PkSec name="program">{sec('program').enabled && data.program && data.program.length > 0 && (
                wrap('program', kit ? (
                    <>
                        {heading(tr('Rentak Majlis'), tr('Atur Cara'), <Clock size={14} />)}
                        <KitProgram style={kit.prog} items={data.program} theme={theme} />
                    </>
                ) : (
                    <>
                        <SectionHeading theme={theme} eyebrow={tr("Rentak Majlis")} title={tr("Atur Cara")} />
                        <div style={{ position: 'relative', maxWidth: 480, margin: '0 auto' }}>
                            <div aria-hidden="true" style={{ position: 'absolute', left: 11, top: 6, bottom: 6, width: 2, background: theme.line }} />
                            {data.program.map((item: ProgramItem, i: number) => (
                                <div key={`${item.time}-${i}`} style={{ position: 'relative', paddingLeft: 40, marginBottom: 26 }}>
                                    <span aria-hidden="true" style={{ position: 'absolute', left: 4, top: 6, width: 16, height: 16, borderRadius: '50%', background: theme.accent, border: `3px solid ${theme.bg}`, boxShadow: `0 0 0 1px ${theme.accent}` }} />
                                    <div style={{ fontFamily: BODY, fontSize: 13, letterSpacing: '0.12em', textTransform: 'uppercase', color: theme.accent, fontWeight: 700 }}>{item.time}</div>
                                    <div style={{ fontFamily: theme.head, fontSize: 'clamp(20px, 4.5vw, 26px)', color: theme.primary, marginTop: 2 }}>{item.title}</div>
                                </div>
                            ))}
                        </div>
                    </>
                ))
            )}</PkSec>

            {/* ---------------------------------------------------------- */}
            {/* 6. LOCATION (lokasi)                                        */}
            {/* ---------------------------------------------------------- */}
            <PkSec name="location">{sec('location').enabled && (data.venueName || data.venueAddress || data.mapsUrl || data.wazeUrl) && (
                wrap('location',
                    <>
                        {heading(tr('Tempat Berlangsung'), tr('Lokasi Majlis'), <MapPin size={14} />)}
                        <div style={{ textAlign: 'center' }}>
                            {kit && (
                                <Rv style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                                    <span aria-hidden="true" style={{ width: 50, height: 50, borderRadius: '50% 50% 50% 4px', transform: 'rotate(-45deg)', background: theme.accent, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 14px rgba(0,0,0,0.15)' }}>
                                        <span style={{ width: 16, height: 16, borderRadius: '50%', background: kitLook.solid }} />
                                    </span>
                                </Rv>
                            )}
                            {data.venueName && (
                                <Rv><h3 style={{ fontFamily: theme.head, fontSize: kit ? 'clamp(22px, 5.4vw, 30px)' : 'clamp(24px, 5.5vw, 34px)', color: theme.primary, margin: 0 }}>{data.venueName}</h3></Rv>
                            )}
                            {data.venueAddress && <Rv><p style={{ color: theme.secondary, fontSize: 16, maxWidth: 440, margin: '10px auto 0' }}>{data.venueAddress}</p></Rv>}
                            {(data.mapsUrl || data.wazeUrl) && (
                                <Rv style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 24 }}>
                                    {data.mapsUrl && (
                                        <a href={data.mapsUrl} target="_blank" rel="noopener noreferrer" style={{ ...buttonBase, background: theme.accent, color: kit ? kitLook.solid : '#fff', borderColor: theme.accent, borderRadius: kit && (kit.skin === 'framed' || kit.skin === 'mihrab') ? 2 : 999 }}>
                                            <MapPin size={17} />
                                            Google Maps
                                        </a>
                                    )}
                                    {data.wazeUrl && (
                                        <a href={data.wazeUrl} target="_blank" rel="noopener noreferrer" style={{ ...buttonBase, background: 'transparent', color: theme.primary, borderRadius: kit && (kit.skin === 'framed' || kit.skin === 'mihrab') ? 2 : 999 }}>
                                            <Navigation size={17} />
                                            Waze
                                        </a>
                                    )}
                                </Rv>
                            )}
                        </div>
                    </>
                )
            )}</PkSec>

            {/* ---------------------------------------------------------- */}
            {/* 7. WISHES (ucapan — slots.wishes)                           */}
            {/* ---------------------------------------------------------- */}
            <PkSec name="wishes">{sec('wishes').enabled && (
                wrap('wishes',
                    <>
                        {heading(tr('Doa & Restu'), tr('Ucapan Kasih'), <Heart size={14} />)}
                        {slots?.wishes ?? (kit ? (
                            <SampleWishes theme={theme} look={kitLook} />
                        ) : (
                            <div style={{ background: theme.card, border: `1px solid ${theme.line}`, borderRadius: 18, padding: '34px 24px', textAlign: 'center', boxShadow: '0 12px 30px rgba(0,0,0,0.07)' }}>
                                <p style={{ margin: 0, color: theme.secondary, fontSize: 17 }}>Ruangan ucapan akan dipaparkan di sini.</p>
                                <p style={{ margin: '6px 0 0', color: theme.secondary, fontSize: 14, fontStyle: 'italic' }}>Tinggalkan kata-kata aluan buat pengantin.</p>
                            </div>
                        ))}
                    </>
                )
            )}</PkSec>

            {/* ---------------------------------------------------------- */}
            {/* 8. WISHLIST (senarai hadiah — slots.wishlist)               */}
            {/* ---------------------------------------------------------- */}
            <PkSec name="wishlist">{sec('wishlist').enabled && slots?.wishlist && (
                wrap('wishlist',
                    <>
                        {heading(tr('Tanda Ingatan'), tr('Senarai Hadiah'), <Gift size={14} />)}
                        <Rv>{slots.wishlist}</Rv>
                    </>
                )
            )}</PkSec>

            {/* ---------------------------------------------------------- */}
            {/* 9. CONTACTS (hubungi)                                       */}
            {/* ---------------------------------------------------------- */}
            <PkSec name="contacts">{sec('contacts').enabled && data.contacts && data.contacts.length > 0 && (
                wrap('contacts',
                    <>
                        {heading(tr('Sebarang Pertanyaan'), tr('Hubungi'), <Phone size={14} />)}
                        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                            {data.contacts.map((c: Contact, i: number) => (
                                <Rv key={`${c.phone}-${i}`}>
                                <a
                                    href={`tel:${c.phone.replace(/\s+/g, '')}`}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 14,
                                        padding: '14px 16px',
                                        borderRadius: kit ? (kit.skin === 'framed' || kit.skin === 'mihrab' ? 3 : 999) : 14,
                                        background: kit ? withAlpha(kitLook.solid, 0.6) : theme.card,
                                        border: `1px solid ${kit ? withAlpha(theme.accent, 0.4) : theme.line}`,
                                        textDecoration: 'none',
                                        color: theme.text,
                                        boxShadow: kit ? 'none' : '0 8px 20px rgba(0,0,0,0.06)',
                                    }}
                                >
                                    <span style={{ flex: '0 0 auto', width: 42, height: 42, borderRadius: '50%', background: theme.accent, color: kit ? kitLook.solid : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Phone size={18} />
                                    </span>
                                    <span style={{ minWidth: 0, textAlign: 'left' }}>
                                        <span style={{ display: 'block', fontFamily: theme.head, fontSize: 19, color: theme.primary, lineHeight: 1.2 }}>{c.name}</span>
                                        {c.role && <span style={{ display: 'block', fontSize: 13, color: theme.secondary }}>{c.role}</span>}
                                    </span>
                                </a>
                                </Rv>
                            ))}
                        </div>
                    </>
                )
            )}</PkSec>

            {/* ---------------------------------------------------------- */}
            {/* 10. GIFT (salam kasih)                                      */}
            {/* ---------------------------------------------------------- */}
            <PkSec name="gift">{sec('gift').enabled && data.gift && (data.gift.bankName || data.gift.accountNo || data.gift.accountName || data.gift.qrUrl) && (
                wrap('gift',
                    <>
                        {heading(tr('Tanda Kasih'), tr('Salam Kasih'), <Gift size={14} />)}
                        {kit ? (
                            <>
                                {(data.gift.bankName || data.gift.accountNo) && (
                                    <Rv style={{ maxWidth: 360, margin: '0 auto' }}>
                                        <div
                                            style={{
                                                position: 'relative', overflow: 'hidden', textAlign: 'left', padding: '22px 22px 20px', borderRadius: 16, aspectRatio: '1.62',
                                                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                                                background: `linear-gradient(135deg, ${theme.accent}, ${mixHex(theme.accent.startsWith('#') ? theme.accent : '#b08a4a', '#000000', 0.32)})`,
                                                color: '#fff', boxShadow: '0 16px 34px rgba(0,0,0,0.22)',
                                            }}
                                        >
                                            <span aria-hidden="true" style={{ position: 'absolute', right: -40, top: -50, width: 170, height: 170, borderRadius: '50%', background: 'rgba(255,255,255,0.12)' }} />
                                            <span aria-hidden="true" style={{ position: 'absolute', right: 30, bottom: -70, width: 150, height: 150, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
                                            <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontFamily: theme.head, fontSize: 21, fontWeight: 600, textShadow: '0 1px 2px rgba(0,0,0,0.2)' }}>{data.gift.bankName}</span>
                                                <Gift size={20} />
                                            </div>
                                            <span aria-hidden="true" style={{ position: 'relative', width: 38, height: 28, borderRadius: 5, background: 'linear-gradient(135deg, #f6e3a8, #c9a24c)', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.15)' }} />
                                            <div style={{ position: 'relative' }}>
                                                <div style={{ fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 'clamp(17px, 5vw, 22px)', letterSpacing: '0.12em', textShadow: '0 1px 2px rgba(0,0,0,0.25)' }}>{data.gift.accountNo}</div>
                                                {data.gift.accountName && <div style={{ fontFamily: BODY, fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.9, marginTop: 4 }}>{data.gift.accountName}</div>}
                                            </div>
                                        </div>
                                    </Rv>
                                )}
                                {data.gift.accountNo && (
                                    <Rv style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
                                        <button
                                            type="button"
                                            onClick={handleCopy}
                                            style={{ ...buttonBase, padding: '9px 18px', fontSize: 14, background: copied ? mix(theme.accent, '#000000', 0.25) : 'transparent', color: copied ? '#fff' : theme.primary, borderColor: theme.accent }}
                                        >
                                            {copied ? <Check size={16} /> : <Copy size={16} />}
                                            {copied ? 'Telah disalin' : 'Salin nombor akaun'}
                                        </button>
                                    </Rv>
                                )}
                                {data.gift.qrUrl && <Rv><GiftQr url={data.gift.qrUrl} color={theme.secondary} /></Rv>}
                                {data.gift.note && <Rv><p style={{ marginTop: 16, textAlign: 'center', color: theme.secondary, fontStyle: 'italic', fontSize: 15 }}>{data.gift.note}</p></Rv>}
                            </>
                        ) : (
                        <div style={{ maxWidth: 420, margin: '0 auto', background: theme.card, border: `1px solid ${theme.line}`, borderRadius: 20, padding: '30px 26px', textAlign: 'center', boxShadow: '0 14px 34px rgba(0,0,0,0.09)' }}>
                            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                                <span style={{ width: 54, height: 54, borderRadius: '50%', background: withAlpha(theme.accent, 0.14), display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.accent }}>
                                    <Gift size={26} />
                                </span>
                            </div>
                            {data.gift.bankName && <div style={{ fontFamily: theme.head, fontSize: 26, color: theme.primary }}>{data.gift.bankName}</div>}
                            {data.gift.accountName && <div style={{ color: theme.secondary, marginTop: 2 }}>{data.gift.accountName}</div>}
                            {data.gift.accountNo && (
                                <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                                    <span style={{ fontFamily: theme.head, fontSize: 24, letterSpacing: '0.06em', color: theme.primary, fontWeight: 600 }}>{data.gift.accountNo}</span>
                                    <button
                                        type="button"
                                        onClick={handleCopy}
                                        style={{ ...buttonBase, padding: '9px 16px', fontSize: 14, background: copied ? mix(theme.accent, '#000000', 0.25) : theme.accent, color: '#fff', borderColor: copied ? mix(theme.accent, '#000000', 0.25) : theme.accent }}
                                    >
                                        {copied ? <Check size={16} /> : <Copy size={16} />}
                                        {copied ? 'Telah disalin' : 'Salin nombor'}
                                    </button>
                                </div>
                            )}
                            {data.gift.qrUrl && <GiftQr url={data.gift.qrUrl} color={theme.secondary} />}
                            {data.gift.note && <p style={{ marginTop: 18, color: theme.secondary, fontStyle: 'italic', fontSize: 15 }}>{data.gift.note}</p>}
                        </div>
                        )}
                    </>
                )
            )}</PkSec>

            {/* ---------------------------------------------------------- */}
            {/* 11. GALLERY (galeri)                                        */}
            {/* ---------------------------------------------------------- */}
            <PkSec name="gallery">{sec('gallery').enabled && (
                wrap('gallery',
                    <>
                        {heading(tr('Kenangan'), tr('Galeri Memori'), <ImageIcon size={14} />)}
                        {data.galleryImages && data.galleryImages.length > 0 ? (
                            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
                                {data.galleryImages.map((src, i) => (
                                    <Rv key={`${src}-${i}`} style={{ borderRadius: kit ? (kit.skin === 'arch' ? '999px 999px 8px 8px' : 4) : 14, overflow: 'hidden', border: kit ? `4px solid ${withAlpha(kitLook.solid, 0.9)}` : `1px solid ${theme.line}`, boxShadow: '0 10px 24px rgba(0,0,0,0.12)', aspectRatio: '3 / 4', background: theme.card }}>
                                        <img src={src} alt={`Galeri ${i + 1}`} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                    </Rv>
                                ))}
                            </div>
                        ) : kit ? (
                            <SamplePhotos theme={theme} art={art} look={kitLook} />
                        ) : (
                            <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
                                {Array.from({ length: 3 }).map((_, i) => (
                                    <div
                                        key={`ph-${i}`}
                                        style={{
                                            borderRadius: 14,
                                            border: `1px solid ${theme.line}`,
                                            aspectRatio: '3 / 4',
                                            background: withAlpha(theme.accent, 0.06),
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: 10,
                                            color: theme.accent,
                                        }}
                                    >
                                        <ImageIcon size={26} />
                                        <span style={{ fontFamily: BODY, fontSize: 12, letterSpacing: '0.2em', textTransform: 'uppercase', color: theme.secondary }}>Gambar</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )
            )}</PkSec>

            {/* ---------------------------------------------------------- */}
            {/* 12. FOOTER                                                  */}
            {/* ---------------------------------------------------------- */}
            <footer style={{ position: 'relative', textAlign: 'center', padding: kit ? 'clamp(30px, 7vw, 60px) 20px 56px' : 'clamp(60px, 11vw, 110px) 20px 48px', overflow: 'hidden' }}>
                {kit && art && kit.interlude !== 'none' && (
                    <div aria-hidden="true" className="pkk-grow" style={{ margin: '0 -20px 10px' }}>
                        <img src={artSrc(art, 'wreath')} alt="" loading="lazy" decoding="async" style={{ display: 'block', width: 'min(62vw, 250px)', height: 'auto', margin: '0 auto' }} />
                    </div>
                )}
                <div style={{ position: 'relative' }}>
                    {kit && (
                        <div style={{ fontFamily: theme.names, fontSize: 'clamp(26px, 7vw, 38px)', color: theme.accent, lineHeight: 1.2, marginBottom: 6 }}>{tr('Jumpa di sana')}</div>
                    )}
                    <div style={{ fontFamily: theme.names, fontSize: 'clamp(28px, 7vw, 42px)', fontWeight: 600, color: theme.primary, lineHeight: 1.2 }}>
                        {groomShort}
                        <span style={{ color: theme.accent, fontStyle: 'italic', margin: '0 12px' }}>&amp;</span>
                        {brideShort}
                    </div>
                    <div style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: theme.head, fontSize: 'clamp(20px, 5vw, 28px)', color: theme.secondary }}>
                        {tr("Terima Kasih")}
                        <Heart size={20} color={theme.accent} fill={withAlpha(theme.accent, 0.4)} />
                    </div>
                    {divider()}
                    {kit && (kit.skin === 'letter' || kit.skin === 'torn') && (
                        <div style={{ position: 'relative', height: 60, marginTop: 14 }}>
                            <KitSeal ink={kitLook.ink} label={initials} size={54} style={{ left: '50%', marginLeft: -27, top: 0 }} />
                        </div>
                    )}
                </div>
            </footer>
            </>)}
        </div>
    );
}
