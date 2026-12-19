// ============================================================
// Config contract for the no-code CUSTOM template designer.
// A "custom" design is a JSON config (this shape) stored on the
// template row and rendered by the single `Custom` engine component.
// The Designer UI edits this; the engine + previews read it.
// ============================================================

export interface CustomPalette {
    primary: string;   // headings / names
    secondary: string; // supporting text
    accent: string;    // florals / lines / highlights
    bg: string;        // page background
    text: string;      // body text
}

/** Per-section background + scroll-in animation. */
export interface CustomSectionConfig {
    enabled: boolean;
    bg: {
        type: 'none' | 'color' | 'gradient' | 'image';
        color?: string;   // color / gradient stop 1
        color2?: string;  // gradient stop 2
        angle?: number;   // gradient angle (deg)
        image?: string;   // /storage url for image bg
    };
    animation: 'none' | 'fade' | 'slideUp' | 'slideLeft' | 'zoom';
}

export type CoverReveal = 'plain' | 'curtain' | 'door' | 'envelope' | 'box' | 'zoom' | 'blinds' | 'split';
export type AmbientEffect =
    | 'none' | 'petals' | 'sakura' | 'hearts' | 'stars' | 'sparkles' | 'snow' | 'leaves' | 'bubbles' | 'confetti'
    | 'fireflies' | 'butterflies' | 'bokeh' | 'dust' | 'rain'
    | 'embers' | 'feathers' | 'notes' | 'meteors';
export type DecorationStyle =
    | 'none' | 'cornerFloral' | 'roots' | 'leaves' | 'geometric' | 'goldFrame' | 'arch'
    | 'lantern' | 'artdeco' | 'moroccan' | 'doubleHappiness' | 'ovalFrame' | 'floralCorners'
    | 'tropical' | 'celestial' | 'lace' | 'heartVine'
    // Rich ornaments (Custom/ornaments.tsx)
    | 'inkWash' | 'goldRing' | 'lineFloral' | 'goldArch' | 'songket' | 'islamicStar'
    | 'eucalyptus' | 'pampas' | 'garland' | 'baroque' | 'wreath'
    // Painted flora & scenes (Custom/flora.tsx)
    | 'bouquetCorners' | 'floralCascade' | 'floralCrescent' | 'masjidScene' | 'kampungScene' | 'butterflyFlight'
    // Painted watercolour flora — raster sets in public/pk-assets/flora/sets/<art>/
    | 'artCorners' | 'artFrame' | 'artCascade' | 'artWreath' | 'artBorder';
export type HeadingFont = 'serif' | 'sans' | 'script' | 'elegant' | 'modern' | 'custom';

/**
 * Whole-card background — an uploaded photo, a rich gradient, or a solid tint.
 * A gradient/colour paints the entire card edge-to-edge; an image is laid as a
 * full-bleed backdrop behind the cover (with a legibility scrim) so the names
 * always stay readable, exactly like a printed e-invite hero.
 */
export interface CustomBackground {
    type: 'none' | 'color' | 'gradient' | 'image';
    color?: string;        // solid colour / gradient stop 1
    color2?: string;       // gradient stop 2
    angle?: number;        // gradient angle (deg)
    image?: string;        // uploaded / hosted image URL
    overlay?: number;      // 0..0.85 scrim strength over an image (legibility)
    overlayColor?: string; // scrim colour (defaults to palette.bg)
    blur?: number;         // 0..10 px blur applied to the image
    /**
     * How an image backdrop is laid out. 'card' (default) stretches it over the
     * whole card; 'screen' pins one screen-sized copy behind the content while
     * the guest scrolls (painted papers, washes, skies).
     */
    fit?: 'card' | 'screen';
}

/** How the cover's names block is presented. */
export type CoverLayout = 'classic' | 'card' | 'arch' | 'oval' | 'frame' | 'envelope' | 'top';

/** The paper the cover panel / section cards are printed on. */
export interface CustomSurface {
    color?: string;   // defaults to palette.bg
    opacity?: number; // 0..1 (default .9)
    image?: string;   // optional paper texture image
    ink?: string;     // frame line colour (defaults to the decoration colour)
    pocket?: string;  // envelope layout: pocket colour
}

/**
 * The "section kit": how every section below the cover is dressed and how it
 * enters on scroll. Each design picks its own mix, so no two cards read alike.
 */
export type KitSkin = 'paper' | 'arch' | 'mihrab' | 'torn' | 'framed' | 'scallop' | 'veil' | 'letter';
export type KitHead = 'classic' | 'script' | 'flank' | 'medallion' | 'ribbon' | 'khat';
export type KitOrn = 'diamond' | 'flourish' | 'sprig' | 'dots' | 'star' | 'vine' | 'heart';
export type KitCount = 'boxes' | 'circles' | 'inline' | 'tiles' | 'arches';
export type KitDate = 'calendar' | 'stack' | 'plain';
export type KitProgram = 'timeline' | 'table' | 'icons';
export type KitCouple = 'stacked' | 'monogram' | 'split';
export type KitInterlude = 'border' | 'cascade' | 'sprigs' | 'none';
/** Scroll-in entrance of each section (all GPU: transform / opacity / clip-path). */
export type KitFx = 'rise' | 'bloom' | 'curtain' | 'iris' | 'unfold' | 'sweep' | 'focus' | 'drop' | 'tilt' | 'none';

export interface SectionKit {
    skin?: KitSkin;
    head?: KitHead;
    orn?: KitOrn;
    count?: KitCount;
    date?: KitDate;
    prog?: KitProgram;
    couple?: KitCouple;
    /** Painted flower band laid between sections. */
    interlude?: KitInterlude;
    /** Painted sprigs tucked into alternating section corners (drift on scroll). */
    scatter?: boolean;
    fx?: KitFx;
    /** The prayer lights up word by word as it scrolls past. */
    words?: boolean;
}

export interface CustomTemplateConfig {
    palette: CustomPalette;
    heading: HeadingFont;          // heading font family
    headingFontUrl?: string;       // uploaded custom font URL (used when heading === 'custom')
    headingFontName?: string;      // display name of the uploaded custom font
    background?: CustomBackground; // whole-card backdrop (photo / gradient / tint)
    cover: {
        reveal: CoverReveal;       // entrance animation for the cover
        accentColor?: string;      // curtain / door / envelope / box colour (defaults to primary)
        /**
         * Welcome gate: show a "tap to open" cover (names + date + an Open button)
         * that the guest taps to trigger the reveal — like a real e-invite. Default
         * ON for the overlay reveals (curtain/door/box/blinds); envelope/letter
         * always gate. `false` auto-plays the reveal on load instead.
         */
        gate?: boolean;
        /** Label on the open button (defaults to "Buka"). */
        openLabel?: string;
    };
    effect: {
        type: AmbientEffect;       // ambient sprinkle / rain effect
        color?: string;            // defaults to accent
        density: number;           // 4..24 particles
    };
    decoration: {
        style: DecorationStyle;    // side / corner decorations
        color?: string;            // defaults to accent
        color2?: string;           // second ornament ink (washes, blossoms, leaves) — defaults to a tint of color
        layers?: DecorationStyle[]; // extra ornaments drawn together with `style`
        flowers?: string[];        // painted flower colours (bouquets, cascades, floral section frames)
        leaf?: string;             // foliage colour
        paint?: boolean;           // watercolour edge on painted flora (default on)
        art?: string;              // painted flora set for the art* ornaments + 'art' section frame (e.g. 'blush')
    };
    /** Card font id (lib/cardFonts) for the couple's names; the host's own font choice still wins. */
    nameFont?: string;
    /** Card font id for headings; overrides `heading` when set. */
    headFont?: string;
    /** Thin frame drawn inside every section band. */
    sectionFrame?: 'none' | 'corners' | 'double' | 'floral' | 'art';
    /** Subtle full-card texture over the background. */
    texture?: 'none' | 'paper' | 'linen' | 'grain';
    /** Cover presentation: plain, a floating card, an arch window, an oval cameo, a frame, a letter in an envelope, or names at the top. */
    coverLayout?: CoverLayout;
    /** Panel / card paper for `coverLayout` and `sectionStyle: 'card'`. */
    surface?: CustomSurface;
    /** 'band' = full-width section bands (default); 'card' = each section floats on its own framed card. */
    sectionStyle?: 'band' | 'card';
    /** Section kit (skins, headings, ornaments, layouts, scroll entrances). Unset = the classic look. */
    kit?: SectionKit;
    motion: 'calm' | 'lively';     // global animation intensity
    sections: Record<string, CustomSectionConfig>;
    /** Event designs only: which EventPoster theme to render (see eventThemes.tsx). */
    eventTheme?: string;
    /** Event designs only: the event TYPE (concert/openhouse/birthday/… — eventTypes.tsx). */
    eventType?: string;
    /** Event designs only: the cover STAGE / layout archetype (marquee/spotlight/vinyl/deco/launch/arch/garden/pop — eventStages.tsx). */
    eventStage?: string;
}

/** Sections the designer can style / toggle (in render order after the cover). */
export const CUSTOM_SECTIONS = [
    'opening', 'couple', 'prayer', 'date', 'program', 'location', 'wishes', 'wishlist', 'contacts', 'gift', 'gallery',
] as const;
export type CustomSectionKey = (typeof CUSTOM_SECTIONS)[number];

function sectionDefaults(): Record<string, CustomSectionConfig> {
    const out: Record<string, CustomSectionConfig> = {};
    CUSTOM_SECTIONS.forEach((k, i) => {
        out[k] = {
            enabled: true,
            bg: { type: i % 2 === 0 ? 'none' : 'color', color: 'rgba(255,255,255,0.45)' },
            animation: 'fade',
        };
    });
    return out;
}

/** A pleasant starting point for a brand-new custom design. */
export const DEFAULT_CUSTOM_CONFIG: CustomTemplateConfig = {
    palette: { primary: '#4a3bc4', secondary: '#6c6a80', accent: '#e8a33d', bg: '#faf9ff', text: '#2a2740' },
    heading: 'serif',
    background: { type: 'none' },
    cover: { reveal: 'plain' },
    effect: { type: 'petals', density: 12 },
    decoration: { style: 'cornerFloral' },
    motion: 'calm',
    sections: sectionDefaults(),
};

/** Merge a stored (possibly partial) config over the defaults so the engine is never under-specified. */
export function normalizeConfig(c?: Partial<CustomTemplateConfig> | null): CustomTemplateConfig {
    const d = DEFAULT_CUSTOM_CONFIG;
    if (!c) return { ...d, sections: sectionDefaults() };
    return {
        palette: { ...d.palette, ...(c.palette ?? {}) },
        heading: c.heading ?? d.heading,
        headingFontUrl: c.headingFontUrl,
        headingFontName: c.headingFontName,
        background: { type: 'none', ...(c.background ?? {}) },
        // Legacy: 'letter' folded into 'envelope' (both open cleanly and vanish).
        cover: (() => {
            const cov = { ...d.cover, ...(c.cover ?? {}) };
            if ((cov.reveal as string) === 'letter') cov.reveal = 'envelope';
            return cov;
        })(),
        effect: { ...d.effect, ...(c.effect ?? {}) },
        decoration: { ...d.decoration, ...(c.decoration ?? {}) },
        motion: c.motion ?? d.motion,
        sections: { ...sectionDefaults(), ...(c.sections ?? {}) },
        eventTheme: c.eventTheme,
        eventType: c.eventType,
        eventStage: c.eventStage,
        nameFont: c.nameFont,
        headFont: c.headFont,
        sectionFrame: c.sectionFrame,
        texture: c.texture,
        coverLayout: c.coverLayout,
        surface: c.surface,
        sectionStyle: c.sectionStyle,
        kit: c.kit,
    };
}
