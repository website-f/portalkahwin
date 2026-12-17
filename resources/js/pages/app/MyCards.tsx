import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Pencil, ExternalLink, Trash2, Users, Eye, MailPlus, Check, Sparkles, Lock, ShoppingCart, ArrowRight, ArrowLeft } from 'lucide-react';
import { api } from '../../lib/api';
import { url as appUrl } from '../../lib/base';
import { Drawer } from '../../components/Drawer';
import { TemplateThumb } from '../../components/TemplateThumb';
import { useDialog } from '../../context/DialogContext';
import { useLang, dict } from '../../context/LangContext';
import { useAuth, isStaff } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

interface Card {
    id: string;
    slug: string;
    template_key: string;
    status: 'draft' | 'published';
    is_trial?: boolean;
    is_paid?: boolean;
    edit_count?: number;
    trial_views?: number;
    groom_name: string;
    bride_name: string;
    views: number;
    guests_count: number;
    /** The card's own design row (the API resolves it even once it leaves the catalogue). */
    template?: Tpl | null;
}
interface Tpl {
    id: string;
    key: string;
    name: string;
    category: string;
    description?: string;
    tier: 'free' | 'premium';
    price_myr: string | number;
    discount_price_myr?: string | number | null;
    palette?: Record<string, string> | null;
    thumbnail?: string | null;
    base_key?: string | null;
}

/** True when a create request was rejected because it needs a premium upgrade. */
function requiresUpgrade(err: unknown): boolean {
    const e = err as { response?: { status?: number; data?: { requires_upgrade?: boolean } } };
    return e?.response?.status === 403 && !!e.response?.data?.requires_upgrade;
}

export function MyCards() {
    const [cards, setCards] = useState<Card[]>([]);
    // Filter the card list by state so a host who has bought/published several can
    // find them quickly (drafts vs trials vs published).
    const [cardFilter, setCardFilter] = useState<'all' | 'draft' | 'trial' | 'published'>('all');
    const [templates, setTemplates] = useState<Tpl[]>([]);
    const [loading, setLoading] = useState(true);
    const [showNew, setShowNew] = useState(false);
    const [params, setParams] = useSearchParams();
    const nav = useNavigate();
    const dialog = useDialog();
    const { user, refresh } = useAuth();
    const { add } = useCart();
    // Per-template ownership: free, admin/premium, or a design the user has purchased.
    // (Keyed on plan/premium — NOT on role — so a self-serve vendor who hasn't
    // subscribed doesn't get premium designs for free, matching the server.)
    const ownsTpl = (t?: Tpl) => !!t && (t.tier === 'free' || isStaff(user) || user?.plan === 'premium' || !!user?.owned_templates?.includes(t.key));
    // Premium accounts get every design free — no credit counts. A vendor only
    // counts once they're actually premium (subscribed / manual-approved).
    const unlimited = isStaff(user) || user?.plan === 'premium';
    // Read-only until a self-serve vendor subscribes: block creating cards.
    const restricted = !!user?.restricted;

    const [tplKey, setTplKey] = useState<string>('');
    const [pickFilter, setPickFilter] = useState<'all' | 'owned'>('all');
    const [step, setStep] = useState<1 | 2>(1); // 1 = pick design, 2 = enter names
    const [groom, setGroom] = useState('');
    const [bride, setBride] = useState('');
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // In trial-first, a premium design without a credit becomes a (watermarked) trial
    // card rather than forcing a purchase up front — so creation isn't blocked.
    const [flow, setFlow] = useState<'trial' | 'buy'>('trial');
    // Preview-view cap for trial cards (0 = unlimited), shown next to the count.
    const [trialLimit, setTrialLimit] = useState(0);

    const { lang } = useLang();
    const C = dict({
        bm: {
            title: 'Kad Saya',
            subtitle: 'Urus semua jemputan digital anda dari satu ruang yang kemas.',
            createNew: 'Cipta Kad Baharu',
            filterAll: 'Semua',
            noCards: 'Belum ada kad lagi',
            noneInFilter: 'Tiada kad dalam kategori ini.',
            emptyBlurb: 'Mulakan kad kahwin digital pertama anda dalam beberapa minit — pilih rekaan, masukkan nama pengantin dan teruskan menyunting.',
            createCard: 'Cipta Kad',
            weddingCard: 'Kad kahwin',
            published: 'Terbit',
            draft: 'Draf',
            views: 'tontonan',
            previewViews: 'paparan pratonton',
            edit: 'Sunting',
            view: 'Lihat',
            trial: 'Percubaan',
            payPublish: 'Bayar & Terbit',
            preparing: 'Menyediakan…',
            payFailed: 'Pembayaran belum berjaya dimulakan. Sila cuba lagi.',
            deleteCard: 'Padam kad',
            confirmDelete: 'Padam kad ini? Tindakan ini tidak boleh diundur.',
            createFailed: 'Kad belum berjaya dicipta. Sila cuba sekali lagi.',
            creating: 'Mencipta…',
            create: 'Cipta',
            cancel: 'Batal',
            next: 'Seterusnya', back: 'Kembali',
            step1: 'Langkah 1 dari 2 · Pilih rekaan', step2: 'Langkah 2 dari 2 · Nama pasangan',
            chooseTemplate: 'Pilih Rekaan',
            free: 'Percuma',
            premium: 'Premium',
            owned: 'Dimiliki',
            allTab: 'Semua', ownedTab: 'Dimiliki', creditsLabel: (n: number) => `${n} kredit`, included: 'Termasuk pelan', noOwned: 'Anda belum memiliki kredit rekaan. Beli rekaan dahulu.',
            premiumNotice: 'Rekaan ini berbayar. Tambah ke troli untuk membelinya.',
            upgradeCta: 'Naik Taraf',
            addToCart: 'Tambah ke Troli',
            groomName: 'Nama pengantin lelaki',
            brideName: 'Nama pengantin perempuan',
            groomPlaceholder: 'cth. Adam',
            bridePlaceholder: 'cth. Hawa',
        },
        en: {
            title: 'My Cards',
            subtitle: 'Manage your digital wedding cards',
            createNew: 'Create new card',
            filterAll: 'All',
            noCards: 'No cards yet',
            noneInFilter: 'No cards in this category.',
            emptyBlurb: "Create your first digital wedding card in minutes — pick a template, enter the couple's names, and start editing.",
            createCard: 'Create card',
            weddingCard: 'Wedding Card',
            published: 'Published',
            draft: 'Draft',
            views: 'views',
            previewViews: 'preview views',
            edit: 'Edit',
            view: 'View',
            trial: 'Trial',
            payPublish: 'Pay to publish',
            preparing: 'Preparing…',
            payFailed: 'Could not start payment. Please try again.',
            deleteCard: 'Delete card',
            confirmDelete: 'Delete this card? This action cannot be undone.',
            createFailed: 'Failed to create card. Please try again.',
            creating: 'Creating…',
            create: 'Create',
            cancel: 'Cancel',
            next: 'Next', back: 'Back',
            step1: 'Step 1 of 2 · Choose a design', step2: 'Step 2 of 2 · Couple\'s names',
            chooseTemplate: 'Choose template',
            free: 'Free',
            premium: 'Premium',
            owned: 'Owned',
            allTab: 'All', ownedTab: 'Owned', creditsLabel: (n: number) => `${n} credit${n === 1 ? '' : 's'}`, included: 'Included in plan', noOwned: "You don't have any design credits yet. Buy a design first.",
            premiumNotice: 'This design is paid. Add it to cart to purchase it.',
            upgradeCta: 'Upgrade',
            addToCart: 'Add to cart',
            groomName: "Groom's name",
            brideName: "Bride's name",
            groomPlaceholder: 'e.g. Adam',
            bridePlaceholder: 'e.g. Hawa',
        },
        zh: {
            title: '我的请柬',
            subtitle: '在同一处管理您的全部数码请柬。',
            createNew: '新建请柬',
            filterAll: '全部',
            noCards: '尚无请柬',
            noneInFilter: '此分类暂无请柬。',
            emptyBlurb: '几分钟内即可完成第一张数码婚礼请柬 — 选择设计、填写新人姓名，然后开始编辑。',
            createCard: '创建请柬',
            weddingCard: '婚礼请柬',
            published: '已发布',
            draft: '草稿',
            views: '次浏览',
            previewViews: '次预览',
            edit: '编辑',
            view: '查看',
            trial: '试用',
            payPublish: '付费发布',
            preparing: '准备中…',
            payFailed: '无法启动付款，请重试。',
            deleteCard: '删除请柬',
            confirmDelete: '确定删除此请柬？此操作无法撤销。',
            createFailed: '请柬创建失败，请重试。',
            creating: '创建中…',
            create: '创建',
            cancel: '取消',
            next: '下一步', back: '返回',
            step1: '第 1 步 / 共 2 步 · 选择设计', step2: '第 2 步 / 共 2 步 · 新人姓名',
            chooseTemplate: '选择设计',
            free: '免费',
            premium: '付费',
            owned: '已拥有',
            allTab: '全部', ownedTab: '已拥有', creditsLabel: (n: number) => `${n} 个额度`, included: '已含于套餐', noOwned: '您还没有任何设计额度，请先购买设计。',
            premiumNotice: '此设计为付费设计，请加入购物车后购买。',
            upgradeCta: '升级',
            addToCart: '加入购物车',
            groomName: '男方姓名',
            brideName: '女方姓名',
            groomPlaceholder: '例如 Adam',
            bridePlaceholder: '例如 Hawa',
        },
    }, lang);

    useEffect(() => {
        Promise.all([api.get<Card[]>('/invitations'), api.get<Tpl[]>('/templates')])
            .then(([c, t]) => {
                setCards(c.data);
                setTemplates(t.data);
                const preset = params.get('tpl');
                const first = t.data[0]?.key ?? '';
                if (preset && t.data.some((x) => x.key === preset)) {
                    // Arrived with a design chosen (e.g. a "Use" link) → jump to the names step.
                    setTplKey(preset);
                    setStep(2);
                    setShowNew(true);
                } else {
                    setTplKey(first);
                }
            })
            .finally(() => setLoading(false));
        api.get<{ signup_flow?: string; trial_view_limit?: number | string }>('/settings')
            .then((r) => {
                setFlow(r.data?.signup_flow === 'buy' ? 'buy' : 'trial');
                setTrialLimit(Number(r.data?.trial_view_limit ?? 0) || 0);
            })
            .catch(() => { /* keep the trial default */ });
        // Load once on mount; the ?tpl preselect is a first-load concern only.
    }, []);

    const tplByKey = useMemo(() => {
        const m = new Map<string, Tpl>();
        templates.forEach((t) => m.set(t.key, t));
        return m;
    }, [templates]);

    function openDrawer() {
        // A read-only (unsubscribed self-serve) vendor can't create — send them to
        // the plans page instead of opening a drawer they can't submit.
        if (restricted) { nav('/panel/subscription'); return; }
        setError(null);
        setStep(1); // always start at "choose a design"
        if (!tplKey && templates[0]) setTplKey(templates[0].key);
        setShowNew(true);
    }

    function closeDrawer() {
        setShowNew(false);
        setError(null);
        setStep(1);
        if (params.get('tpl')) {
            params.delete('tpl');
            setParams(params, { replace: true });
        }
    }

    async function create(e: React.FormEvent) {
        e.preventDefault();
        setError(null);
        setCreating(true);
        try {
            const r = await api.post('/invitations', {
                template_key: tplKey,
                groom_name: groom,
                bride_name: bride,
            });
            nav(`/panel/cards/${r.data.id}/edit`);
        } catch (err: unknown) {
            if (requiresUpgrade(err)) {
                setShowNew(false);
                nav('/panel/templates');
            } else {
                setError(C.createFailed);
            }
        } finally {
            setCreating(false);
        }
    }

    async function remove(id: string) {
        if (!(await dialog.confirm({ message: C.confirmDelete, danger: true }))) return;
        await api.delete(`/invitations/${id}`);
        setCards((c) => c.filter((x) => x.id !== id));
    }

    // Pay to publish a trial card: charge the design price, then it goes live
    // (watermark removed). A full-voucher / free design settles instantly.
    const [publishingId, setPublishingId] = useState<string | null>(null);
    // The card awaiting a pay-to-publish order-summary confirmation (before HitPay).
    const [confirmPublish, setConfirmPublish] = useState<Card | null>(null);
    // Voucher in the publish dialog — checked first so the total shown is what is charged.
    const [pubCode, setPubCode] = useState('');
    const [pubVoucher, setPubVoucher] = useState<{ code: string; discounted: number; discount: number } | null>(null);
    const [pubVoucherErr, setPubVoucherErr] = useState<string | null>(null);
    const [pubChecking, setPubChecking] = useState(false);
    function openPublish(card: Card) {
        setPubCode(''); setPubVoucher(null); setPubVoucherErr(null);
        setConfirmPublish(card);
    }
    async function applyPubVoucher(amount: number) {
        const code = pubCode.trim();
        if (!code) return;
        setPubChecking(true); setPubVoucherErr(null);
        try {
            const r = await api.post<{ ok: boolean; code?: string; discounted: number; discount?: number; message?: string }>('/vouchers/validate', { code, amount });
            if (r.data.ok) setPubVoucher({ code: r.data.code ?? code, discounted: Number(r.data.discounted), discount: Number(r.data.discount ?? 0) });
            else { setPubVoucher(null); setPubVoucherErr(r.data.message ?? null); }
        } catch (err: unknown) {
            const e = err as { response?: { data?: { message?: string } } };
            setPubVoucher(null); setPubVoucherErr(e?.response?.data?.message ?? 'Kod baucar tidak sah.');
        } finally {
            setPubChecking(false);
        }
    }
    async function publish(card: Card, voucherCode?: string) {
        setPublishingId(card.id);
        try {
            const r = await api.post<{ url?: string; paid?: boolean; credit_used?: boolean }>('/billing/publish-card', { invitation_id: card.id, voucher_code: voucherCode || undefined });
            if (r.data.url) { window.location.href = r.data.url; return; }
            if (r.data.paid) {
                setCards((cs) => cs.map((x) => (x.id === card.id ? { ...x, is_trial: false, is_paid: true, status: 'published' } : x)));
                // A spent design credit changes the owned / credit counts shown elsewhere.
                if (r.data.credit_used) void refresh().catch(() => undefined);
            }
        } catch (err: unknown) {
            const e = err as { response?: { data?: { message?: string } } };
            await dialog.alert({ message: e?.response?.data?.message ?? C.payFailed });
        } finally {
            setPublishingId(null);
        }
    }

    if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

    const selTpl = tplByKey.get(tplKey);
    // Picker list honours the All / Owned filter (owned = free, premium, or a held credit).
    const pickList = pickFilter === 'owned' ? templates.filter((t) => ownsTpl(t)) : templates;
    // Only the buy-first flow blocks creation behind a purchase; trial-first lets
    // them build a watermarked trial card and pay to publish later.
    const needsUpgrade = flow === 'buy' && selTpl?.tier === 'premium' && !ownsTpl(selTpl);
    const canCreate = tplKey !== '' && groom.trim() !== '' && bride.trim() !== '' && !creating && !needsUpgrade;

    return (
        <div>
            <div className="page-head spread">
                <div>
                    <h1>{C.title}</h1>
                    <p className="muted" style={{ margin: 0 }}>{C.subtitle}</p>
                </div>
                <button className="btn btn-primary" onClick={openDrawer}><Plus size={16} /> {C.createNew}</button>
            </div>

            {cards.length === 0 ? (
                <div className="panel center" style={{ padding: 48 }}>
                    <div style={emptyIcon}><MailPlus size={30} color="var(--plum)" /></div>
                    <h3 style={{ marginTop: 14, marginBottom: 4 }}>{C.noCards}</h3>
                    <p className="muted" style={{ maxWidth: 380, margin: '0 auto 18px' }}>
                        {C.emptyBlurb}
                    </p>
                    <button className="btn btn-primary" onClick={openDrawer}><Plus size={16} /> {C.createCard}</button>
                </div>
            ) : (() => {
                // A card's state: a paid+published card is "bought"; an unpaid trial is
                // "trial"; anything else is a draft.
                const stateOf = (c: Card): 'draft' | 'trial' | 'published' =>
                    (c.is_trial && !c.is_paid) ? 'trial' : c.status === 'published' ? 'published' : 'draft';
                const tabs: { id: typeof cardFilter; label: string }[] = [
                    { id: 'all', label: C.filterAll },
                    { id: 'draft', label: C.draft },
                    { id: 'trial', label: C.trial },
                    { id: 'published', label: C.published },
                ];
                const shown = cards.filter((c) => cardFilter === 'all' || stateOf(c) === cardFilter);
                return (
                <>
                    <div className="gal-tabs" role="tablist" aria-label={C.title} style={{ marginBottom: 18 }}>
                        {tabs.map((tb) => {
                            const n = tb.id === 'all' ? cards.length : cards.filter((c) => stateOf(c) === tb.id).length;
                            return (
                                <button key={tb.id} role="tab" aria-selected={cardFilter === tb.id} className={cardFilter === tb.id ? 'on' : ''} onClick={() => setCardFilter(tb.id)}>
                                    {tb.label} <span style={{ opacity: 0.65 }}>({n})</span>
                                </button>
                            );
                        })}
                    </div>
                    {shown.length === 0 ? (
                        <div className="panel center" style={{ padding: 36 }}><p className="muted" style={{ margin: 0 }}>{C.noneInFilter}</p></div>
                    ) : (
                <div className="tpl-grid">
                    {shown.map((c) => {
                        const t = c.template ?? tplByKey.get(c.template_key);
                        return (
                            <div className="tpl-card" key={c.id}>
                                <div style={cardThumb}>
                                    <TemplateThumb
                                        name={t?.name ?? c.template_key}
                                        category={t?.category ?? C.weddingCard}
                                        palette={t?.palette}
                                        thumbnail={t?.thumbnail}
                                        templateKey={t?.key ?? c.template_key}
                                        baseKey={t?.base_key}
                                    />
                                    <span className="badge" style={thumbBadge}>
                                        {c.is_trial && !c.is_paid
                                            ? <span className="badge badge-gold">{C.trial}</span>
                                            : c.status === 'published'
                                                ? <span className="badge badge-ok"><Check size={12} /> {C.published}</span>
                                                : <span className="badge">{C.draft}</span>}
                                    </span>
                                </div>
                                <div className="tpl-body">
                                    <h3 style={{ margin: '0 0 4px' }}>{c.bride_name} &amp; {c.groom_name}</h3>
                                    <div className="row" style={{ gap: 16, margin: '2px 0 16px', color: 'var(--muted)', fontSize: 13 }}>
                                        {c.is_trial && !c.is_paid ? (
                                            <span className="row" style={{ gap: 6 }}>
                                                <Eye size={15} /> {c.trial_views ?? 0}{trialLimit > 0 ? ` / ${trialLimit}` : ''} {C.previewViews}
                                            </span>
                                        ) : (
                                            <span className="row" style={{ gap: 6 }}><Eye size={15} /> {c.views} {C.views}</span>
                                        )}
                                        <span className="row" style={{ gap: 6 }}><Users size={15} /> {c.guests_count} RSVP</span>
                                    </div>
                                    <div className="row wrap">
                                        {c.is_trial && !c.is_paid && (
                                            <button className="btn btn-gold btn-sm grow" disabled={publishingId === c.id} onClick={() => openPublish(c)}>
                                                <ShoppingCart size={14} /> {publishingId === c.id ? C.preparing : C.payPublish}
                                            </button>
                                        )}
                                        <Link to={`/panel/cards/${c.id}/edit`} className="btn btn-primary btn-sm grow"><Pencil size={14} /> {C.edit}</Link>
                                        {c.status === 'published' && (
                                            <a href={appUrl(`/e/${c.slug}`)} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={14} /> {C.view}</a>
                                        )}
                                        <button className="btn btn-ghost btn-sm" onClick={() => remove(c.id)} style={{ color: 'var(--bad)' }} aria-label={C.deleteCard}><Trash2 size={14} /></button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
                    )}
                </>
                );
            })()}

            <Drawer
                open={showNew}
                onClose={closeDrawer}
                title={C.createNew}
                width={520}
                footer={
                    step === 1 ? (
                        <>
                            <button type="button" className="btn btn-ghost grow" onClick={closeDrawer}>{C.cancel}</button>
                            {needsUpgrade ? (
                                <button
                                    type="button"
                                    className="btn btn-gold grow"
                                    onClick={() => {
                                        if (selTpl) add({ key: selTpl.key, name: selTpl.name, price: Number(selTpl.price_myr), thumbnail: selTpl.thumbnail ?? null });
                                        closeDrawer();
                                        nav('/panel/cart');
                                    }}
                                >
                                    <ShoppingCart size={16} /> {C.addToCart}
                                </button>
                            ) : (
                                <button type="button" className="btn btn-primary grow" disabled={!tplKey} onClick={() => setStep(2)}>
                                    {C.next} <ArrowRight size={16} />
                                </button>
                            )}
                        </>
                    ) : (
                        <>
                            <button type="button" className="btn btn-ghost grow" onClick={() => setStep(1)}><ArrowLeft size={16} /> {C.back}</button>
                            <button type="submit" form="new-card-form" className="btn btn-primary grow" disabled={!canCreate}>
                                <Sparkles size={16} /> {creating ? C.creating : C.create}
                            </button>
                        </>
                    )
                }
            >
                <form id="new-card-form" onSubmit={create}>
                    <p className="muted" style={{ margin: '0 0 14px', fontSize: 12.5, fontWeight: 600, letterSpacing: 0.3 }}>{step === 1 ? C.step1 : C.step2}</p>

                    {step === 1 && (
                    <>
                    <div className="spread" style={{ alignItems: 'center', marginBottom: 10, gap: 10 }}>
                        <label style={{ ...pickerLabel, marginBottom: 0 }}>{C.chooseTemplate}</label>
                        <div className="row" style={{ gap: 6 }}>
                            <button type="button" className={`btn btn-sm ${pickFilter === 'all' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setPickFilter('all')}>{C.allTab}</button>
                            <button type="button" className={`btn btn-sm ${pickFilter === 'owned' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setPickFilter('owned')}>{C.ownedTab}</button>
                        </div>
                    </div>
                    {pickList.length === 0 ? (
                        <p className="muted" style={{ fontSize: 13, padding: '6px 0 12px' }}>{C.noOwned}</p>
                    ) : (
                    <div style={pickerGrid}>
                        {pickList.map((t) => {
                            const selected = t.key === tplKey;
                            const cr = user?.template_credits?.[t.key] ?? 0;
                            return (
                                <button
                                    type="button"
                                    key={t.id}
                                    onClick={() => setTplKey(t.key)}
                                    style={{ ...pickerCard, ...(selected ? pickerCardOn : {}) }}
                                    aria-pressed={selected}
                                >
                                    {/* Same device framing as every template listing —
                                        this stays a selection control, so it has no
                                        action row of its own. */}
                                    <span className="gal-device" style={{ margin: 8 }}>
                                        <span className="gal-notch" aria-hidden="true" />
                                        <span className="gal-screen">
                                            <TemplateThumb name={t.name} category={t.category} palette={t.palette} thumbnail={t.thumbnail} templateKey={t.key} baseKey={t.base_key} />
                                        </span>
                                        {selected && <span style={pickerCheck}><Check size={14} /></span>}
                                    </span>
                                    <div style={{ padding: '9px 10px 10px' }}>
                                        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 5 }}>{t.name}</div>
                                        {t.tier === 'free'
                                            ? <span className="badge badge-free">{C.free}</span>
                                            : ownsTpl(t)
                                                ? <span className="badge badge-ok"><Check size={11} style={{ marginRight: 3 }} />{unlimited ? C.included : (cr > 0 ? C.creditsLabel(cr) : C.owned)}</span>
                                                : <span className="badge badge-gold"><Lock size={11} style={{ marginRight: 3 }} />RM{Number(t.price_myr)}</span>}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                    )}

                    {needsUpgrade && (
                        <div className="row" style={{ gap: 8, background: '#fbf1d8', color: '#8a6a1e', padding: '10px 12px', borderRadius: 10, fontSize: 13, marginTop: 12 }}>
                            <Lock size={15} /> {C.premiumNotice}
                        </div>
                    )}
                    </>
                    )}

                    {step === 2 && (
                    <>
                        {selTpl && (
                            <div className="row" style={{ gap: 14, marginBottom: 18, alignItems: 'center' }}>
                                <span className="gal-device" style={{ width: 78, flexShrink: 0 }}>
                                    <span className="gal-notch" aria-hidden="true" />
                                    <span className="gal-screen">
                                        <TemplateThumb name={selTpl.name} category={selTpl.category} palette={selTpl.palette} thumbnail={selTpl.thumbnail} templateKey={selTpl.key} baseKey={selTpl.base_key} />
                                    </span>
                                </span>
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 600, fontSize: 15 }}>{selTpl.name}</div>
                                    <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 6, padding: '3px 9px' }} onClick={() => setStep(1)}><ArrowLeft size={13} /> {C.back}</button>
                                </div>
                            </div>
                        )}
                        <div className="field">
                            <label>{C.groomName}</label>
                            <input value={groom} onChange={(e) => setGroom(e.target.value)} placeholder={C.groomPlaceholder} required autoFocus />
                        </div>
                        <div className="field">
                            <label>{C.brideName}</label>
                            <input value={bride} onChange={(e) => setBride(e.target.value)} placeholder={C.bridePlaceholder} required />
                        </div>
                        {error && <p className="form-err">{error}</p>}
                    </>
                    )}
                </form>
            </Drawer>

            {/* Pay-to-publish confirmation — order summary BEFORE any HitPay redirect. */}
            {confirmPublish && (() => {
                const card = confirmPublish;
                const t = card.template ?? tplByKey.get(card.template_key);
                // What the server charges: the discount price when it is set and lower.
                const base = t ? Number(t.price_myr) : 0;
                const disc = t && t.discount_price_myr != null ? Number(t.discount_price_myr) : null;
                // A design already bought (an unspent credit) or covered by the plan is
                // published without a second charge — the server spends the credit.
                const covered = !!t && t.tier === 'premium' && (unlimited || (user?.template_credits?.[t.key] ?? 0) > 0);
                const listPrice = covered ? 0 : (disc !== null && disc >= 0 && disc < base ? disc : base);
                const price = pubVoucher ? pubVoucher.discounted : listPrice;
                const isFree = listPrice <= 0;
                const coveredByVoucher = !isFree && pubVoucher !== null && price <= 0;
                const PB = dict({
                    bm: { voucher: 'Kod baucar', apply: 'Guna', remove: 'Buang', discount: 'Diskaun', title: 'Sahkan Pembayaran', summary: 'Ringkasan pesanan', design: 'Rekaan', card: 'Kad', total: 'Jumlah', pay: 'Bayar & Terbit', grant: 'Terbitkan', cancel: 'Batal', hint: 'Anda akan diarahkan ke halaman pembayaran selamat (HitPay). Kad akan diterbitkan (tanpa tanda air) selepas pembayaran berjaya.', freeHint: 'Tiada bayaran diperlukan — kad akan diterbitkan serta-merta.', free: 'Percuma' },
                    en: { voucher: 'Voucher code', apply: 'Apply', remove: 'Remove', discount: 'Discount', title: 'Confirm payment', summary: 'Order summary', design: 'Design', card: 'Card', total: 'Total', pay: 'Pay & Publish', grant: 'Publish', cancel: 'Cancel', hint: "You'll be taken to a secure payment page (HitPay). Your card is published (watermark removed) once payment succeeds.", freeHint: 'No payment needed — your card will be published instantly.', free: 'Free' },
                    zh: { voucher: '优惠码', apply: '使用', remove: '移除', discount: '折扣', title: '确认付款', summary: '订单摘要', design: '设计', card: '请柬', total: '合计', pay: '支付并发布', grant: '发布', cancel: '取消', hint: '您将被引导至安全支付页面（HitPay）。支付成功后，请柬将发布（去除水印）。', freeHint: '无需付款 — 请柬将立即发布。', free: '免费' },
                }, lang);
                return (
                    <div style={publishOverlay} role="dialog" aria-modal="true" onClick={() => { if (!publishingId) setConfirmPublish(null); }}>
                        <div className="panel" style={{ maxWidth: 420, width: '100%' }} onClick={(e) => e.stopPropagation()}>
                            <h3 style={{ margin: '0 0 14px' }}>{PB.title}</h3>
                            <div style={{ background: 'var(--cream)', borderRadius: 12, padding: '14px 16px', marginBottom: 14 }}>
                                <div className="muted" style={{ fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', fontWeight: 700, marginBottom: 10 }}>{PB.summary}</div>
                                <div className="spread" style={{ marginBottom: 6 }}><span className="muted">{PB.card}</span><strong>{card.groom_name} &amp; {card.bride_name}</strong></div>
                                <div className="spread" style={{ marginBottom: 6 }}><span className="muted">{PB.design}</span><span>{t?.name ?? card.template_key}</span></div>
                                {pubVoucher && !isFree && (
                                    <div className="spread" style={{ marginBottom: 6 }}><span className="muted">{PB.discount} ({pubVoucher.code})</span><span style={{ color: 'var(--green, #15803d)' }}>−RM{pubVoucher.discount.toFixed(2)}</span></div>
                                )}
                                <div className="spread" style={{ borderTop: '1px solid var(--line)', paddingTop: 8, marginTop: 8 }}>
                                    <strong>{PB.total}</strong>
                                    <strong style={{ fontSize: 18, color: 'var(--plum)' }}>{isFree || coveredByVoucher ? PB.free : `RM${price.toFixed(2)}`}</strong>
                                </div>
                            </div>
                            {!isFree && (
                                <div style={{ marginBottom: 14 }}>
                                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>{PB.voucher}</label>
                                    {pubVoucher ? (
                                        <div className="spread" style={{ marginTop: 6, padding: '8px 12px', borderRadius: 10, border: '1px dashed var(--line)' }}>
                                            <span><strong>{pubVoucher.code}</strong></span>
                                            <button type="button" className="btn btn-ghost" style={{ padding: '4px 10px' }} onClick={() => { setPubVoucher(null); setPubCode(''); }}>{PB.remove}</button>
                                        </div>
                                    ) : (
                                        <div className="row" style={{ gap: 8, marginTop: 6 }}>
                                            <input value={pubCode} onChange={(e) => setPubCode(e.target.value)} placeholder="RAYA10" style={{ flex: 1 }}
                                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void applyPubVoucher(listPrice); } }} />
                                            <button type="button" className="btn btn-ghost" disabled={pubChecking || !pubCode.trim()} onClick={() => void applyPubVoucher(listPrice)}>{PB.apply}</button>
                                        </div>
                                    )}
                                    {pubVoucherErr && <p className="form-err" style={{ marginTop: 6 }}>{pubVoucherErr}</p>}
                                </div>
                            )}
                            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55, margin: '0 0 16px' }}>{isFree || coveredByVoucher ? PB.freeHint : PB.hint}</p>
                            <div className="row" style={{ gap: 10, justifyContent: 'flex-end' }}>
                                <button type="button" className="btn btn-ghost" onClick={() => setConfirmPublish(null)} disabled={publishingId === card.id}>{PB.cancel}</button>
                                <button type="button" className="btn btn-primary" disabled={publishingId === card.id} onClick={() => { setConfirmPublish(null); void publish(card, pubVoucher?.code); }}>
                                    <ShoppingCart size={15} /> {publishingId === card.id ? C.preparing : (isFree || coveredByVoucher ? PB.grant : PB.pay)}
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}

const publishOverlay: React.CSSProperties = {
    position: 'fixed', inset: 0, zIndex: 250, display: 'grid', placeItems: 'center', padding: 16,
    background: 'rgba(24, 18, 33, 0.62)', backdropFilter: 'blur(4px)',
};

const emptyIcon: React.CSSProperties = {
    width: 64, height: 64, borderRadius: 18, background: 'var(--cream)',
    display: 'grid', placeItems: 'center', margin: '0 auto',
};
const cardThumb: React.CSSProperties = {
    position: 'relative', height: 190, overflow: 'hidden', background: 'var(--cream)',
    borderBottom: '1px solid var(--line)',
};
const thumbBadge: React.CSSProperties = {
    position: 'absolute', top: 10, right: 10, background: 'transparent', padding: 0,
};
const pickerLabel: React.CSSProperties = {
    display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink)', marginBottom: 10,
};
const pickerGrid: React.CSSProperties = {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 12,
};
const pickerCard: React.CSSProperties = {
    padding: 0, textAlign: 'left', background: '#fff', border: '2px solid var(--line)',
    borderRadius: 14, overflow: 'hidden', cursor: 'pointer', transition: '0.16s ease',
};
const pickerCardOn: React.CSSProperties = {
    borderColor: 'var(--plum)', boxShadow: '0 8px 22px -12px rgba(91,42,69,0.5)',
};
const pickerCheck: React.CSSProperties = {
    position: 'absolute', zIndex: 5, top: 8, right: 8, width: 24, height: 24, borderRadius: '50%',
    background: 'var(--plum)', color: '#fff', display: 'grid', placeItems: 'center',
};
