import { Sparkles } from 'lucide-react';
import { dict, type Lang } from '../context/LangContext';

/**
 * "Rekaan Baharu" — the newest design collection gets its own top-level tab on
 * the template pages, with chips to filter it by style family.
 *
 * Collection designs are the `kb-*` rows seeded by CatalogueCollectionSeeder;
 * their `category` is the family id below.
 */
export const isNewDesign = (t: { key: string }) => t.key.startsWith('kb-');

export type Shelf = 'all' | 'new';

const FAMILIES: { id: string; bm: string; en: string; zh: string }[] = [
    { id: 'watercolor', bm: 'Cat Air', en: 'Watercolour', zh: '水彩' },
    { id: 'floral', bm: 'Bunga', en: 'Floral', zh: '花卉' },
    { id: 'pastel', bm: 'Pastel', en: 'Pastel', zh: '粉彩' },
    { id: 'khat', bm: 'Islamik', en: 'Islamic', zh: '伊斯兰' },
    { id: 'songket', bm: 'Songket & Warisan', en: 'Songket & Heritage', zh: '宋锦' },
    { id: 'luxe', bm: 'Mewah Gelap', en: 'Dark Luxe', zh: '奢华' },
    { id: 'vintage', bm: 'Vintaj & Sampul', en: 'Vintage & Envelope', zh: '复古' },
    { id: 'boho', bm: 'Boho & Rustik', en: 'Boho & Rustic', zh: '波西米亚' },
    { id: 'minimal', bm: 'Minimalis', en: 'Minimal', zh: '简约' },
    { id: 'celestial', bm: 'Langit Malam', en: 'Celestial', zh: '星空' },
];

/** The shelf switch (all designs ↔ the new collection) plus, on the new shelf, the family chips. */
export function NewCollectionBar({ lang, shelf, onShelf, family, onFamily, count, families }: {
    lang: Lang;
    shelf: Shelf;
    onShelf: (s: Shelf) => void;
    family: string;
    onFamily: (f: string) => void;
    /** How many designs are in the new collection (shown on the tab). */
    count: number;
    /** Family ids actually present, so empty chips never show. */
    families: string[];
}) {
    const L = dict({
        bm: { all: 'Semua Rekaan', fresh: 'Rekaan Baharu', every: 'Semua gaya', lead: 'Koleksi terbaru kami — kad cat air, sampul surat, gerbang emas dan banyak lagi.' },
        en: { all: 'All Designs', fresh: 'New Designs', every: 'Every style', lead: 'Our newest collection — watercolour, envelope, gilded arch cards and more.' },
        zh: { all: '全部设计', fresh: '最新设计', every: '全部风格', lead: '最新系列 — 水彩、信封、金色拱门等多种风格。' },
    }, lang);
    if (count === 0) return null;
    const label = (f: (typeof FAMILIES)[number]) => (lang === 'en' ? f.en : lang === 'zh' ? f.zh : f.bm);
    const shown = FAMILIES.filter((f) => families.includes(f.id));
    return (
        <div style={{ marginBottom: 6 }}>
            <div className="shelf-tabs" role="tablist">
                <button role="tab" aria-selected={shelf === 'all'} className={shelf === 'all' ? 'on' : ''} onClick={() => onShelf('all')}>
                    {L.all}
                </button>
                <button role="tab" aria-selected={shelf === 'new'} className={shelf === 'new' ? 'on' : ''} onClick={() => onShelf('new')}>
                    <Sparkles size={15} /> {L.fresh} <span className="shelf-count">{count}</span>
                </button>
            </div>
            {shelf === 'new' && (
                <>
                    <p className="muted" style={{ margin: '10px 0 0', fontSize: 13.5 }}>{L.lead}</p>
                    <div className="fam-chips" role="tablist">
                        <button className={family === 'all' ? 'on' : ''} onClick={() => onFamily('all')}>{L.every}</button>
                        {shown.map((f) => (
                            <button key={f.id} className={family === f.id ? 'on' : ''} onClick={() => onFamily(f.id)}>{label(f)}</button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
