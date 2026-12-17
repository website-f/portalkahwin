import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Images } from 'lucide-react';
import { api } from '../../lib/api';
import { TemplateCard } from '../../components/TemplateCard';
import { ThumbnailStage, type ThumbJob } from '../../components/ThumbnailStage';
import { builtinToConfig } from '../../templates/builtinToConfig';
import { useLang, dict } from '../../context/LangContext';
import { useDialog } from '../../context/DialogContext';

interface Tpl {
    id?: string; key: string; name: string; category: string; description?: string;
    tier: 'free' | 'premium'; price_myr: number | string; discount_price_myr?: number | string | null;
    is_active: boolean; sort_order: number; status?: string;
    languages?: string[] | null;
    palette?: Record<string, string> | null;
    thumbnail?: string | null;
    base_key?: string | null;
    config?: Record<string, unknown> | null;
    usage_count?: number;
}

export function AdminTemplates() {
    const { lang } = useLang();
    const dialog = useDialog();
    const nav = useNavigate();
    const C = dict({
        bm: {
            title: 'Rekaan', subtitle: 'Urus katalog, harga dan ketersediaan rekaan kad.',
            designNew: 'Reka Rekaan Baharu',
            emptyState: 'Belum ada rekaan. Klik “Reka Rekaan Baharu” untuk bermula.',
            free: 'Percuma', edit: 'Sunting', copy: 'Salin', remove: 'Padam',
            regen: 'Jana Semua Thumbnail',
            regenBusy: (a: number, b: number) => `Menjana ${a} / ${b}…`,
            regenFailed: (n: number) => `${n} gagal dijana.`,
            confirmDelete: (name: string) => `Padam rekaan "${name}"?`,
            copyFailed: 'Gagal menyalin rekaan.',
            tabCatalogue: 'Katalog', tabReview: 'Koleksi Baharu',
            reviewIntro: 'Rekaan baharu menunggu semakan. Tidak kelihatan kepada pelanggan sehingga diluluskan.',
            all: 'Semua', approve: 'Luluskan', reject: 'Tolak', preview: 'Pratonton',
            approveAll: (n: number) => `Luluskan semua (${n})`, thumbs: 'Jana thumbnail',
            confirmApproveAll: (n: number) => `Luluskan ${n} rekaan dan terbitkan ke katalog?`,
            confirmReject: (name: string) => `Tolak "${name}"? Ia akan diarkibkan.`,
            reviewEmpty: 'Tiada rekaan menunggu semakan.',
        },
        en: {
            title: 'Templates', subtitle: 'Manage template catalog, pricing & availability',
            designNew: 'Design new template',
            emptyState: 'No templates yet. Click “Design new template” to get started.',
            free: 'Free', edit: 'Edit', copy: 'Copy', remove: 'Delete',
            regen: 'Regenerate all thumbnails',
            regenBusy: (a: number, b: number) => `Capturing ${a} / ${b}…`,
            regenFailed: (n: number) => `${n} failed.`,
            confirmDelete: (name: string) => `Delete template "${name}"?`,
            copyFailed: 'Could not copy the design.',
            tabCatalogue: 'Catalogue', tabReview: 'New collection',
            reviewIntro: 'New designs awaiting review. Hidden from customers until approved.',
            all: 'All', approve: 'Approve', reject: 'Reject', preview: 'Preview',
            approveAll: (n: number) => `Approve all (${n})`, thumbs: 'Capture thumbnails',
            confirmApproveAll: (n: number) => `Approve ${n} designs and publish them to the catalogue?`,
            confirmReject: (name: string) => `Reject "${name}"? It will be archived.`,
            reviewEmpty: 'No designs awaiting review.',
        },
        zh: {
            title: '请柬设计', subtitle: '管理设计目录、定价与上架状态',
            designNew: '设计新作品',
            emptyState: '暂无设计。点击「设计新作品」开始。',
            free: '免费', edit: '编辑', copy: '复制', remove: '删除',
            regen: '重新生成全部缩略图',
            regenBusy: (a: number, b: number) => `正在生成 ${a} / ${b}…`,
            regenFailed: (n: number) => `${n} 张失败。`,
            confirmDelete: (name: string) => `确定删除设计「${name}」？`,
            copyFailed: '复制设计失败。',
            tabCatalogue: '目录', tabReview: '新系列',
            reviewIntro: '待审核的新设计。批准前客户不可见。',
            all: '全部', approve: '批准', reject: '拒绝', preview: '预览',
            approveAll: (n: number) => `全部批准（${n}）`, thumbs: '生成缩略图',
            confirmApproveAll: (n: number) => `批准 ${n} 个设计并发布到目录？`,
            confirmReject: (name: string) => `拒绝「${name}」？它将被归档。`,
            reviewEmpty: '没有待审核的设计。',
        },
    }, lang);

    const [rows, setRows] = useState<Tpl[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<'catalogue' | 'review'>('catalogue');
    const [family, setFamily] = useState('all');
    const reviewRows = rows.filter((t) => t.status === 'review');
    const catalogueRows = rows.filter((t) => t.status !== 'review');
    const families = Array.from(new Set(reviewRows.map((t) => t.category))).sort();
    const shownReview = family === 'all' ? reviewRows : reviewRows.filter((t) => t.category === family);

    async function decide(list: Tpl[], action: 'approve' | 'reject') {
        const ids = list.map((t) => t.id).filter(Boolean) as string[];
        if (ids.length === 0) return;
        await api.post('/admin/templates/review-decision', { ids, action });
        load();
    }

    function load() {
        setLoading(true);
        api.get<Tpl[]>('/admin/templates').then((r) => setRows(r.data)).finally(() => setLoading(false));
    }
    useEffect(() => { load(); }, []);

    // ---- Thumbnail generation (bulk) ------------------------------------
    // Covers are captured in the browser from the real template, one at a time
    // so a 20-design run never renders 20 animated templates at once.
    const [queue, setQueue] = useState<ThumbJob[]>([]);
    const [queueTotal, setQueueTotal] = useState(0);
    const [failures, setFailures] = useState(0);
    const [note, setNote] = useState<string | null>(null);

    const toJob = (t: Tpl): ThumbJob => ({ id: t.id!, key: t.key, baseKey: t.base_key, config: t.config as ThumbJob['config'] });

    function regenerate(list: Tpl[]) {
        const jobs = list.filter((t) => t.id).map(toJob);
        setFailures(0);
        setNote(null);
        setQueueTotal(jobs.length);
        setQueue(jobs);
    }

    const onCaptured = useCallback(async (job: ThumbJob, image: string) => {
        try {
            await api.post(`/admin/templates/${job.id}/thumbnail`, { image });
        } catch {
            setFailures((f) => f + 1);
        }
        setQueue((q) => {
            const rest = q.slice(1);
            if (rest.length === 0) { setQueueTotal(0); load(); }
            return rest;
        });
    }, []);

    const onFailed = useCallback((_job: ThumbJob) => {
        setFailures((f) => f + 1);
        setQueue((q) => {
            const rest = q.slice(1);
            if (rest.length === 0) { setQueueTotal(0); load(); }
            return rest;
        });
    }, []);

    useEffect(() => {
        if (queueTotal > 0 || queue.length > 0) return;
        if (failures > 0) setNote(C.regenFailed(failures));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [queueTotal, queue.length]);

    const capturing = queue.length > 0;
    const capturedSoFar = queueTotal - queue.length + 1;

    async function remove(t: Tpl) {
        if (!t.id) return;
        if (!(await dialog.confirm({ message: C.confirmDelete(t.name), danger: true }))) return;
        await api.delete(`/admin/templates/${t.id}`);
        load();
    }

    /**
     * Copy a design, then open it in the Designer.
     * - Event (eventposter) + no-code (custom) → cloned IN PLACE, preserving kind
     *   & config, so an event copy stays an event (its theme) and a custom copy
     *   keeps its config.
     * - A wedding built-in (React-coded) → translated into a full no-code config
     *   (same colours + matching cover/effect/decoration) so every tab is editable.
     */
    async function duplicate(t: Tpl) {
        if (!t.id) return;
        try {
            const preserve = t.base_key === 'eventposter' || t.base_key === 'custom';
            if (preserve) {
                const r = await api.post<{ id: string }>(`/admin/templates/${t.id}/duplicate`);
                nav(`/admin/designer/${r.data.id}`);
                return;
            }
            const r = await api.post<{ id: string }>('/me/designs', {
                name: `${t.name} (Copy)`,
                category: t.category ?? 'custom',
                description: t.description ?? undefined,
                config: builtinToConfig(t.base_key || t.key, t.palette, t.category),
                tier: t.tier,
                price_myr: Number(t.price_myr) || 0,
                discount_price_myr: t.discount_price_myr == null || t.discount_price_myr === '' ? null : Number(t.discount_price_myr),
            });
            nav(`/admin/designer/${r.data.id}`);
        } catch {
            await dialog.alert({ message: C.copyFailed });
        }
    }

    return (
        <div>
            <div className="page-head spread">
                <div><h1>{C.title}</h1><p className="muted" style={{ margin: 0 }}>{C.subtitle}</p></div>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <button className="btn btn-ghost" disabled={capturing} onClick={() => regenerate(tab === 'review' ? shownReview : catalogueRows)}>
                        <Images size={16} /> {capturing ? C.regenBusy(capturedSoFar, queueTotal) : (tab === 'review' ? C.thumbs : C.regen)}
                    </button>
                    <button className="btn btn-primary" onClick={() => nav('/admin/designer')}><Sparkles size={16} /> {C.designNew}</button>
                </div>
            </div>

            <div className="row" role="tablist" style={{ gap: 8, margin: '4px 0 16px', flexWrap: 'wrap' }}>
                {(['catalogue', 'review'] as const).map((k) => (
                    <button key={k} role="tab" aria-selected={tab === k} className={`btn ${tab === k ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab(k)}>
                        {k === 'catalogue' ? C.tabCatalogue : C.tabReview}
                        {k === 'review' && reviewRows.length > 0 && <span className="badge" style={{ marginLeft: 6 }}>{reviewRows.length}</span>}
                    </button>
                ))}
            </div>

            {tab === 'review' && !loading && (
                reviewRows.length === 0 ? (
                    <div className="panel center muted" style={{ padding: 40 }}>{C.reviewEmpty}</div>
                ) : (
                    <>
                        <p className="muted" style={{ marginTop: 0 }}>{C.reviewIntro}</p>
                        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                            {['all', ...families].map((f) => (
                                <button key={f} className={`btn btn-sm ${family === f ? 'btn-primary' : 'btn-ghost'}`} style={{ textTransform: 'capitalize' }} onClick={() => setFamily(f)}>
                                    {f === 'all' ? `${C.all} (${reviewRows.length})` : `${f} (${reviewRows.filter((t) => t.category === f).length})`}
                                </button>
                            ))}
                            <span style={{ flex: 1 }} />
                            <button className="btn btn-gold btn-sm" onClick={async () => {
                                if (await dialog.confirm({ message: C.confirmApproveAll(shownReview.length) })) void decide(shownReview, 'approve');
                            }}>{C.approveAll(shownReview.length)}</button>
                        </div>
                        <div className="gal-grid">
                            {shownReview.map((t) => (
                                <div key={t.id}>
                                    <TemplateCard
                                        t={t}
                                        labels={{ free: C.free, popular: 'POPULAR' }}
                                        deviceTo={`/templates/${t.key}`}
                                        actions={[
                                            { label: C.approve, onClick: () => void decide([t], 'approve') },
                                            { label: C.edit, onClick: () => nav(`/admin/designer/${t.id}`) },
                                            { label: C.reject, tone: 'danger' as const, onClick: async () => {
                                                if (await dialog.confirm({ message: C.confirmReject(t.name), danger: true })) void decide([t], 'reject');
                                            } },
                                        ]}
                                    />
                                </div>
                            ))}
                        </div>
                    </>
                )
            )}

            {tab === 'catalogue' && (loading ? <div className="loading-screen"><div className="spinner" /></div> : catalogueRows.length === 0 ? (
                <div className="panel center muted" style={{ padding: 40 }}>{C.emptyState}</div>
            ) : (
                // Same card as every other template listing; only the actions are
                // admin ones. An inactive design is dimmed rather than restyled,
                // so the catalogue still reads at a glance.
                <div className="gal-grid">
                    {catalogueRows.map((t) => (
                        <div key={t.id} style={t.is_active ? undefined : { opacity: 0.5 }}>
                            <TemplateCard
                                t={t}
                                labels={{ free: C.free, popular: 'POPULAR' }}
                                deviceTo={`/templates/${t.key}`}
                                // Every design edits in the Designer — the same create
                                // layout, pre-filled, with pricing in its Details tab. A
                                // no-code design gets all tabs; a built-in gets Theme +
                                // Details (colours + listing). Copy clones it into the
                                // Designer; Delete removes it.
                                actions={[
                                    { label: C.edit, onClick: () => nav(`/admin/designer/${t.id}`) },
                                    { label: C.copy, onClick: () => duplicate(t) },
                                    { label: C.remove, onClick: () => remove(t), tone: 'danger' as const },
                                ]}
                            />
                        </div>
                    ))}
                </div>
            ))}

            {note && <p className="muted" style={{ marginTop: 14 }}>{note}</p>}

            {/* Off-screen render target for the capture queue. */}
            <ThumbnailStage job={queue[0] ?? null} onCaptured={onCaptured} onFailed={onFailed} />
        </div>
    );
}
