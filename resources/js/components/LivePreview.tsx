import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Radio } from 'lucide-react';
import { getTemplate } from '../templates/registry';
import { CardStage, hiddenSections } from '../templates/PkSec';
import { CardAtmosphere } from './CardAtmosphere';
import { artFor } from '../templates/templateArt';
import { mediaUrl, mediaUrls } from '../lib/base';
import { readablePalette } from '../lib/contrast';
import { formatHijri, formatProgramTime } from '../lib/datetime';
import { useLang, dict } from '../context/LangContext';
import { WishlistView } from '../components/WishlistView';
import type { InvitationData } from '../templates/types';
import type { Inv, ParentSide } from '../pages/app/CardEditor';

/** Compose a side's parents line from the structured data (omit the absent
 *  parent), falling back to the legacy free-text field. Mirrors the server. */
function composeParents(p?: ParentSide, legacy?: string): string | undefined {
    if (!p) return legacy || undefined;
    const show = p.show ?? 'both';
    const names = show === 'father' ? [p.father] : show === 'mother' ? [p.mother] : [p.father, p.mother];
    const out = names.map((n) => (n ?? '').trim()).filter(Boolean).join(' & ');
    return out || legacy || undefined;
}

// Natural width the card is rendered at before it is scaled to fit the
// device frame. The stage is drawn at this width, then transform-scaled so
// its visual width matches the frame — a shrunk-down "real device" view.
const STAGE_W = 460;

/**
 * Live, continuously re-rendering preview of the wedding card.
 * Maps the snake_case editor state (`Inv`) onto the camelCase
 * `InvitationData` the templates consume, then renders the chosen
 * template in `preview` mode inside a scaled, scrollable phone frame.
 *
 * Section toggles are mirrored here exactly as the backend suppresses them on
 * the live card: when a section flag is false its data is omitted so the
 * template simply does not render that block. `sections` is also passed
 * through for any template that honours it directly.
 */
export function LivePreview({ inv, baseKey, templateConfig, focusSection }: { inv: Inv; baseKey?: string; templateConfig?: import('../templates/customConfig').CustomTemplateConfig; focusSection?: string | null }) {
    const { lang } = useLang();
    const C = dict({
        bm: { livePreview: 'Pratonton Langsung' },
        en: { livePreview: 'Live Preview' },
        zh: { livePreview: '实时预览' },
    }, lang);
    const frameRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    const [stageH, setStageH] = useState(0);
    // One "screenful" in STAGE_W coordinates. Templates size their cover section
    // with min-height: var(--pk-vh, 100vh) — and raw 100vh here would mean the
    // whole browser window, not this little phone frame, so a full-height hero
    // came out far taller than the screen it is supposed to fill.
    const [frameVh, setFrameVh] = useState<number | null>(null);

    // Keep the scaled stage sized to the frame, and reserve the correct
    // (scaled) height so vertical scrolling covers exactly the card.
    useLayoutEffect(() => {
        const frame = frameRef.current;
        const stage = stageRef.current;
        if (!frame || !stage) return;

        const measure = () => {
            const contentW = frame.clientWidth;
            const s = Math.min(1, contentW / STAGE_W);
            setScale(s);
            setStageH(stage.offsetHeight * s);
            // Undo the scale so the hero fills exactly the visible frame.
            //
            // Guard hard: min-height: var(--pk-vh, 100vh) only uses its fallback
            // when the variable is UNDEFINED. A defined-but-nonsense value (0px
            // from an unlaid-out frame, NaNpx from a zero scale) is invalid at
            // computed-value time, which silently drops min-height to `auto` and
            // collapses the cover onto its own content.
            const vh = frame.clientHeight / s;
            setFrameVh(Number.isFinite(vh) && vh > 200 ? vh : null);
        };

        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(frame);
        ro.observe(stage);
        return () => ro.disconnect();
    }, []);

    // Auto-scroll the preview to the section the host is editing — the way a real
    // editor keeps the pane in sync. Sections like Lokasi / Atur Cara / Salam Kaut
    // sit far below the cover, so an edit there updates the card off-screen and
    // reads as "not reflecting". When the active tab changes we bring its matching
    // `[data-pk-sec]` block into view (top of the card when there's no section,
    // e.g. the Butiran tab which edits the cover). Positions are read visually
    // (getBoundingClientRect) because the stage is CSS-scaled, so offsetTop lies.
    useEffect(() => {
        const frame = frameRef.current;
        if (!frame) return;
        // Let the tab's fields render and the stage re-measure before scrolling.
        const id = window.setTimeout(() => {
            const target = focusSection
                ? (frame.querySelector(`[data-pk-sec="${focusSection}"]`) as HTMLElement | null)
                : null;
            if (!target) {
                frame.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }
            const fRect = frame.getBoundingClientRect();
            const tRect = target.getBoundingClientRect();
            const next = frame.scrollTop + (tRect.top - fRect.top) - 14;
            frame.scrollTo({ top: Math.max(0, next), behavior: 'smooth' });
        }, 140);
        return () => window.clearTimeout(id);
    }, [focusSection]);

    // Per-section visibility — default on. Mirrors the live card's suppression.
    const on = (key: string): boolean => inv.sections?.[key] ?? true;

    const liveData = useMemo<InvitationData>(() => {
        const vis = (key: string): boolean => inv.sections?.[key] ?? true;
        return {
            kind: (inv.kind === 'event' ? 'event' : 'wedding'),
            eventType: inv.event_type,
            eventName: inv.event_name,
            eventSubtitle: inv.event_subtitle,
            eventDescription: inv.event_description,
            customFields: inv.custom_fields,
            eventOutro: inv.event_outro,
            organizer: inv.organizer,
            groomName: inv.groom_name,
            brideName: inv.bride_name,
            groomShort: inv.groom_short,
            brideShort: inv.bride_short,
            groomParents: composeParents(inv.parents?.groom, inv.groom_parents),
            brideParents: composeParents(inv.parents?.bride, inv.bride_parents),
            hostsIntro: inv.hosts_intro,
            inviteSide: inv.invite_side,
            openingLine: vis('opening') ? inv.opening_line : undefined,
            prayer: vis('prayer') ? inv.prayer : undefined,
            bismillah: inv.bismillah,
            bismillahText: inv.bismillah_text || undefined,
            walimahLabel: inv.walimah_label,
            coverImage: mediaUrl(inv.cover_image),
            akadAt: inv.akad_at,
            receptionAt: inv.reception_at,
            dateLabel: inv.date_label,
            timeLabel: inv.time_label,
            hijriLabel: formatHijri(inv.akad_at ?? inv.reception_at, lang, inv.hijri_label),
            venueName: vis('location') ? inv.venue_name : undefined,
            venueAddress: vis('location') ? inv.venue_address : undefined,
            mapsUrl: vis('location') ? inv.maps_url : undefined,
            wazeUrl: vis('location') ? inv.waze_url : undefined,
            program: vis('program')
                ? (inv.program ?? []).map((p) => ({ ...p, time: formatProgramTime(p.time, lang) }))
                : undefined,
            contacts: vis('contacts') ? inv.contacts : undefined,
            gift: vis('gift') ? inv.gift : undefined,
            galleryImages: vis('gallery') ? mediaUrls(inv.gallery_images) : undefined,
            musicUrl: mediaUrl(inv.music_url),
            musicStart: inv.music_start,
            musicEnd: inv.music_end,
            motionFile: inv.motion_file,
            motionTint: inv.motion_tint,
            // Design art direction first, host overrides on top.
            palette: readablePalette({ ...(artFor(baseKey || inv.template_key)?.palette ?? {}), ...(inv.palette ?? {}) }) as typeof inv.palette,
            fontId: inv.font_id,
            sections: inv.sections,
            sectionOrder: inv.section_order,
            templateConfig,
        };
        // `lang` matters: the hijri date and the run-of-show times are both
        // rendered in the viewer's language, so a language switch must recompute.
    }, [inv, templateConfig, lang]);

    const showWishlist = on('wishlist') && !!inv.wishlist && inv.wishlist.length > 0;
    // A contributed design renders with its base component (baseKey) + custom palette.
    const Tpl = getTemplate(baseKey || inv.template_key);

    return (
        <div style={{ width: '100%' }}>
            <div className="lp-labelrow">
                <span className="lp-pill">
                    <Radio size={13} color="var(--gold)" /> {C.livePreview}
                </span>
                <span className="lp-slug">· /e/{inv.slug}</span>
            </div>

            <div className="lp-device">
                <span className="lp-speaker" aria-hidden="true" />
                <div
                    ref={frameRef}
                    className="pk-scroll lp-screen"
                    style={{ height: 'min(70vh, 760px)' }}
                >
                    <div style={{ height: stageH, overflow: 'hidden' }}>
                        <div
                            ref={stageRef}
                            style={{
                                width: STAGE_W,
                                transform: `scale(${scale})`,
                                transformOrigin: 'top left',
                                // preview is display-only; scrolling happens on the frame
                                pointerEvents: 'none',
                                ...(frameVh ? ({ '--pk-vh': `${frameVh}px` } as React.CSSProperties) : null),
                            }}
                        >
                            {/* RSVP is bottom-bar only on the live card — no inline `rsvp` slot.
                                `wishes` is a live guestbook (fetched on the real card); the preview
                                leaves it unset so the template shows its neutral placeholder, which
                                matches the live card when the Ucapan section is switched off.
                                `wishlist` is injected only when present AND its section is on. */}
                            <CardAtmosphere
                                templateKey={baseKey || inv.template_key}
                                palette={liveData.palette}
                                motionFile={inv.motion_file}
                                motionTint={inv.motion_tint}
                            >
                            <CardStage order={inv.section_order} hidden={hiddenSections(inv.sections)} fontId={inv.font_id}>
                                <Tpl
                                    data={liveData}
                                    preview
                                    full
                                    slots={{
                                        wishlist: showWishlist ? <WishlistView items={inv.wishlist} /> : undefined,
                                    }}
                                />
                            </CardStage>
                            </CardAtmosphere>
                        </div>
                    </div>
                </div>
            </div>

            <style>{LP_CSS}</style>
        </div>
    );
}

const LP_CSS = `
.lp-labelrow { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 0 0 16px; flex-wrap: wrap; }
.lp-pill {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
    color: var(--plum); background: var(--cream); padding: 5px 11px; border-radius: 999px;
}
.lp-slug { font-size: 12px; color: var(--muted); letter-spacing: 0.02em; }
.lp-device {
    width: 100%; max-width: 452px; margin: 0 auto; padding: 12px 12px 16px;
    background: linear-gradient(160deg, #f5f4fb 0%, #e8e6f4 100%);
    border-radius: 46px;
    box-shadow: 0 34px 80px -34px rgba(74, 59, 196, 0.5), 0 0 0 1px rgba(74, 59, 196, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.8);
}
.lp-speaker { display: block; width: 46px; height: 5px; border-radius: 999px; background: rgba(30, 26, 51, 0.18); margin: 2px auto 10px; }
.lp-screen {
    width: 100%; overflow-y: auto; overflow-x: hidden;
    border-radius: 34px; border: 1px solid var(--line); background: #fff;
}
`;
