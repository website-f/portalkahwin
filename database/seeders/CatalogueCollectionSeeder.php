<?php

namespace Database\Seeders;

use App\Models\Template;
use Illuminate\Database\Seeder;

/**
 * "Koleksi Baharu" — 100 ORIGINAL config-driven designs for the `custom` engine,
 * in ten style families (watercolour, floral, khat/Islamic, songket, dark luxe,
 * minimal, boho, vintage, pastel, celestial).
 *
 * Every row is our own composition of palette, cover layout, painted backdrop
 * (procedurally generated, public/pk-assets/bg), ornaments (Custom/ornaments.tsx)
 * and watercolour flowers cut from public-domain Redouté plates (credits in
 * public/pk-assets/flora/CREDITS.md). No competitor's artwork, names or layouts
 * are copied.
 *
 * They are published straight to the catalogue (approved + active). An admin can
 * still deactivate or archive any of them from Admin → Rekaan.
 *
 * Insert-only: a design that already exists (even archived) is never touched, so
 * re-running never undoes an admin's approval, price or edits.
 */
class CatalogueCollectionSeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->rows() as $r) {
            if (Template::withTrashed()->where('key', $r['key'])->exists()) {
                continue;
            }
            Template::create($r);
        }
    }

    /** @return array<int,string> the keys this seeder owns (for migration rollback). */
    public function keys(): array
    {
        return array_map(fn ($r) => $r['key'], $this->rows());
    }

    /** @return array<int,array<string,mixed>> */
    public function rows(): array
    {
        $rows = [];
        $sort = 300;
        foreach ($this->families() as $category => $fam) {
            foreach ($fam['items'] as $item) {
                $rows[] = $this->row(array_merge($fam['defaults'], $item, $this->flora()[$item['k']] ?? [], $this->looks()[$item['k']] ?? [], ['kit' => $this->kits()[$item['k']] ?? null]), $category, $sort++);
            }
        }

        return $rows;
    }

    /** Build one template row from a compact spec. */
    private function row(array $s, string $category, int $sort): array
    {
        [$primary, $secondary, $accent, $bg, $text] = $s['pal'];
        $palette = compact('primary', 'secondary', 'accent', 'bg', 'text');

        $background = is_array($s['bg'])
            ? ['type' => 'gradient', 'color' => $s['bg'][0], 'color2' => $s['bg'][1], 'angle' => $s['bg'][2] ?? 160]
            : ['type' => 'color', 'color' => $s['bg']];
        if (isset($s['img'])) {
            // A painted backdrop pinned behind the content while the guest scrolls.
            $background = ['type' => 'image', 'image' => '/pk-assets/bg/'.$s['img'].'.webp', 'fit' => 'screen', 'overlay' => $s['ov'] ?? 0];
        }

        $config = [
            'palette' => $palette,
            'heading' => $s['heading'] ?? 'elegant',
            'background' => $background,
            'cover' => array_filter(['reveal' => $s['rev'], 'accentColor' => $s['cc'] ?? null]),
            'effect' => ['type' => $s['fx'], 'color' => $s['fxc'] ?? $accent, 'density' => $s['den'] ?? 12],
            'decoration' => array_filter([
                'style' => $s['deco'], 'color' => $s['dc'] ?? $accent, 'color2' => $s['c2'] ?? null,
                'layers' => $s['layers'] ?? null, 'flowers' => $s['flowers'] ?? null, 'leaf' => $s['leaf'] ?? null,
                'paint' => $s['paint'] ?? null, 'art' => $s['art'] ?? null,
            ], fn ($v) => $v !== null),
            'motion' => $s['motion'] ?? 'lively',
            'nameFont' => $s['nf'] ?? null,
            'headFont' => $s['hf'] ?? null,
            'sectionFrame' => $s['frame'] ?? 'none',
            'texture' => $s['tex'] ?? 'none',
            'coverLayout' => $s['lay'] ?? null,
            'sectionStyle' => $s['ss'] ?? null,
            'kit' => $s['kit'] ?? null,
            'surface' => isset($s['surf']) ? array_filter([
                'color' => $s['surf'], 'opacity' => $s['op'] ?? null, 'pocket' => $s['pocket'] ?? null,
            ], fn ($v) => $v !== null) : null,
        ];
        $config = array_filter($config, fn ($v) => $v !== null);

        // Dark designs: a uniform translucent panel behind every section so light
        // text never lands on the engine's default white veil.
        if (isset($s['panel'])) {
            $sections = [];
            foreach (['opening', 'couple', 'prayer', 'date', 'program', 'location', 'wishes', 'wishlist', 'contacts', 'gift', 'gallery'] as $k) {
                $sections[$k] = ['enabled' => true, 'bg' => ['type' => 'color', 'color' => $s['panel']], 'animation' => $s['anim'] ?? 'fade'];
            }
            $config['sections'] = $sections;
        }

        $price = $s['price'] ?? 49;

        return [
            'key' => $s['k'],
            'base_key' => 'custom',
            'name' => $s['n'],
            'category' => $category,
            'kind' => 'wedding',
            'languages' => null,
            'description' => $s['d'] ?? null,
            'tier' => $price > 0 ? 'premium' : 'free',
            'price_myr' => $price,
            'sort_order' => $sort,
            'is_active' => true,
            'status' => 'approved',
            'palette' => $palette,
            'config' => $config,
        ];
    }

    /**
     * The look of each design: cover layout, painted backdrop (public/pk-assets/bg),
     * watercolour flower set (public/pk-assets/flora/sets), ornament layers, section
     * frame + style and the panel paper. Merged last, so it wins over the family
     * defaults and the older flora map.
     *
     * lay cover layout · img backdrop · art flower set · layers ornaments · frame
     * section frame · ss section style · surf panel paper · op its opacity · pocket
     * envelope pocket colour.
     *
     * @return array<string,array<string,mixed>>
     */
    private function looks(): array
    {
        return [
            'kb-senja-jingga' => ['lay' => 'card', 'img' => 'wc-peach', 'art' => 'peach', 'layers' => ['inkWash'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffaf6', 'deco' => 'artCorners'],
            'kb-embun-hijau' => ['lay' => 'arch', 'img' => 'wc-sage', 'art' => 'ivory', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fbfdfb', 'deco' => 'artFrame'],
            'kb-awan-lavender' => ['lay' => 'envelope', 'img' => 'wc-lavender', 'art' => 'lavender', 'layers' => ['butterflyFlight'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fdfbff', 'deco' => 'artCorners', 'pocket' => '#e3d8f2'],
            'kb-pantai-biru' => ['lay' => 'oval', 'img' => 'wc-sky', 'art' => 'dusty-blue', 'layers' => ['inkWash'], 'frame' => 'art', 'ss' => 'band', 'surf' => '#fafcfe', 'deco' => 'artFrame'],
            'kb-mawar-pudar' => ['lay' => 'arch', 'img' => 'paper-white', 'art' => 'blush', 'layers' => ['inkWash'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffafa', 'deco' => 'artCorners'],
            'kb-pasir-emas' => ['lay' => 'frame', 'img' => 'paper-cream', 'art' => 'golden', 'layers' => ['inkWash'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#fffcf5', 'deco' => 'artCorners'],
            'kb-teal-tenang' => ['lay' => 'card', 'img' => 'wc-mint', 'art' => 'ivory', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fbfefd', 'deco' => 'artCascade'],
            'kb-ungu-anggur' => ['lay' => 'envelope', 'img' => 'envelope-blush', 'art' => 'lavender', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffafd', 'deco' => 'artCorners', 'pocket' => '#e8cfe0'],
            'kb-cahaya-pagi' => ['lay' => 'top', 'img' => 'wc-butter', 'art' => 'golden', 'layers' => ['inkWash'], 'frame' => 'art', 'ss' => 'band', 'surf' => '#fffef8', 'deco' => 'artBorder'],
            'kb-kabus-kelabu' => ['lay' => 'arch', 'img' => 'wc-sky', 'art' => 'ivory', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fbfcfd', 'deco' => 'artFrame'],
            'kb-untaian-melur' => ['lay' => 'classic', 'img' => 'paper-white', 'art' => 'ivory', 'layers' => ['butterflyFlight'], 'frame' => 'art', 'ss' => 'band', 'surf' => '#fdfefb', 'deco' => 'artCascade'],
            'kb-kalung-mawar' => ['lay' => 'classic', 'img' => 'wc-blush', 'art' => 'blush', 'layers' => ['butterflyFlight'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffafa', 'deco' => 'artWreath'],
            'kb-taman-kenanga' => ['lay' => 'card', 'img' => 'linen-ivory', 'art' => 'golden', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffef7', 'deco' => 'artFrame'],
            'kb-seri-cempaka' => ['lay' => 'arch', 'img' => 'paper-cream', 'art' => 'peach', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffcf4', 'deco' => 'artCorners'],
            'kb-dahlia-delima' => ['lay' => 'frame', 'img' => 'marble-blush', 'art' => 'crimson', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffaf8', 'deco' => 'artFrame'],
            'kb-orkid-senja' => ['lay' => 'oval', 'img' => 'pastel-lilac', 'art' => 'lavender', 'layers' => ['butterflyFlight'], 'frame' => 'art', 'ss' => 'band', 'surf' => '#fefaff', 'deco' => 'artCorners'],
            'kb-teratai-suci' => ['lay' => 'card', 'img' => 'wc-blush', 'art' => 'pastel-mix', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffbfc', 'deco' => 'artCascade'],
            'kb-raya-jingga' => ['lay' => 'envelope', 'img' => 'envelope-cream', 'art' => 'peach', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffaf6', 'deco' => 'artCorners', 'pocket' => '#efd0b8'],
            'kb-lili-salju' => ['lay' => 'arch', 'img' => 'marble-white', 'art' => 'ivory', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#ffffff', 'deco' => 'artFrame'],
            'kb-peoni-pagi' => ['lay' => 'classic', 'img' => 'pastel-dream', 'art' => 'blush', 'layers' => [], 'frame' => 'art', 'ss' => 'band', 'surf' => '#fffbfd', 'deco' => 'artFrame'],
            'kb-mihrab-emas' => ['lay' => 'top', 'img' => 'paper-cream', 'art' => 'lavender', 'layers' => ['masjidScene'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#fffdf7'],
            'kb-zamrud-andalus' => ['lay' => 'arch', 'img' => 'velvet-emerald', 'art' => 'ivory', 'layers' => ['masjidScene'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#0d3b2e', 'op' => 0.78],
            'kb-nur-subuh' => ['lay' => 'arch', 'img' => 'wc-sky', 'art' => 'dusty-blue', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fbfdff'],
            'kb-qasr-nila' => ['lay' => 'top', 'img' => 'night-sky', 'art' => 'dusty-blue', 'layers' => ['masjidScene'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#101f3d'],
            'kb-jubin-seville' => ['lay' => 'card', 'img' => 'linen-ivory', 'art' => 'peach', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffaf3'],
            'kb-gerbang-kasih' => ['lay' => 'top', 'img' => 'wc-blush', 'art' => 'blush', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffbfa'],
            'kb-lentera-kasih' => ['lay' => 'top', 'img' => 'velvet-burgundy', 'art' => 'golden', 'layers' => ['masjidScene'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#2a1414'],
            'kb-kubah-mutiara' => ['lay' => 'frame', 'img' => 'marble-white', 'art' => 'ivory', 'layers' => ['masjidScene'], 'frame' => 'double', 'ss' => 'card', 'surf' => '#ffffff'],
            'kb-sutera-hijau' => ['lay' => 'card', 'img' => 'linen-sage', 'art' => 'ivory', 'layers' => ['artCascade'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fafdfa'],
            'kb-bintang-timur' => ['lay' => 'top', 'img' => 'night-sky', 'art' => 'golden', 'layers' => ['masjidScene'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#0c1228'],
            'kb-songket-diraja' => ['lay' => 'frame', 'img' => 'paper-cream', 'art' => 'golden', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#fffbea'],
            'kb-tenun-maroon' => ['lay' => 'top', 'img' => 'velvet-burgundy', 'art' => 'golden', 'layers' => ['kampungScene'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#4a0f18'],
            'kb-pucuk-rebung' => ['lay' => 'arch', 'img' => 'velvet-emerald', 'art' => 'ivory', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#0b3a2a', 'op' => 0.8],
            'kb-istana-nilam' => ['lay' => 'top', 'img' => 'velvet-navy', 'art' => 'ivory', 'layers' => ['masjidScene'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#0f2460'],
            'kb-singgahsana-emas' => ['lay' => 'top', 'img' => 'paper-cream', 'art' => 'golden', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffaf0'],
            'kb-tepak-sirih' => ['lay' => 'top', 'img' => 'velvet-emerald', 'art' => 'golden', 'layers' => ['kampungScene'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#1f2a14'],
            'kb-bunga-manggar' => ['lay' => 'card', 'img' => 'paper-white', 'art' => 'crimson', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffaf2'],
            'kb-kain-limar' => ['lay' => 'oval', 'img' => 'velvet-plum', 'art' => 'golden', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#2e1240', 'op' => 0.8],
            'kb-warisan-teratak' => ['lay' => 'envelope', 'img' => 'linen-ivory', 'art' => 'peach', 'layers' => ['kampungScene'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#fbf5ea', 'pocket' => '#dcc6a2'],
            'kb-cindai-merah' => ['lay' => 'frame', 'img' => 'velvet-burgundy', 'art' => 'golden', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#7a0e14', 'op' => 0.8],
            'kb-rama-rama-emas' => ['lay' => 'classic', 'img' => 'velvet-navy', 'art' => 'golden', 'layers' => ['butterflyFlight', 'artCorners'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#1c2540'],
            'kb-baldu-malam' => ['lay' => 'frame', 'img' => 'marble-black', 'art' => 'ivory', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#0e0d0c', 'op' => 0.72],
            'kb-zamrud-mewah' => ['lay' => 'card', 'img' => 'marble-emerald', 'art' => 'ivory', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#0c3326', 'op' => 0.82],
            'kb-burgundi-emas' => ['lay' => 'classic', 'img' => 'velvet-burgundy', 'art' => 'blush', 'layers' => ['artCorners', 'butterflyFlight'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#3e0d1c'],
            'kb-nilam-diraja' => ['lay' => 'oval', 'img' => 'velvet-navy', 'art' => 'ivory', 'layers' => ['artFrame'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#0d1d4a', 'op' => 0.82],
            'kb-arang-perak' => ['lay' => 'arch', 'img' => 'marble-black', 'art' => 'ivory', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#1d2126', 'op' => 0.8],
            'kb-kopi-emas' => ['lay' => 'frame', 'img' => 'marble-black', 'art' => 'peach', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#2a1a12', 'op' => 0.78],
            'kb-ungu-diraja' => ['lay' => 'classic', 'img' => 'velvet-plum', 'art' => 'lavender', 'layers' => ['artCorners', 'butterflyFlight'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#24113e'],
            'kb-lumut-emas' => ['lay' => 'card', 'img' => 'velvet-emerald', 'art' => 'golden', 'layers' => ['artCascade'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#1f2614', 'op' => 0.8],
            'kb-lautan-dalam' => ['lay' => 'classic', 'img' => 'wc-teal-ink', 'art' => 'dusty-blue', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#0b2e33'],
            'kb-putih-bersih' => ['lay' => 'classic', 'img' => 'paper-white', 'art' => 'ivory', 'layers' => [], 'frame' => 'none', 'ss' => 'band', 'surf' => '#ffffff'],
            'kb-kertas-krim' => ['lay' => 'card', 'img' => 'paper-cream', 'art' => 'ivory', 'layers' => ['artBorder'], 'frame' => 'none', 'ss' => 'card', 'surf' => '#fffdf8'],
            'kb-garis-monokrom' => ['lay' => 'frame', 'art' => 'ivory', 'layers' => [], 'frame' => 'double', 'ss' => 'band', 'surf' => '#fafafa'],
            'kb-sage-moden' => ['lay' => 'classic', 'img' => 'linen-sage', 'art' => 'ivory', 'layers' => [], 'frame' => 'none', 'ss' => 'band', 'surf' => '#f4f6f2', 'deco' => 'artWreath'],
            'kb-terakota-moden' => ['lay' => 'classic', 'img' => 'paper-cream', 'art' => 'peach', 'layers' => ['artBorder'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#fbf3ee'],
            'kb-biru-kabus' => ['lay' => 'card', 'img' => 'wc-sky', 'art' => 'dusty-blue', 'layers' => [], 'frame' => 'none', 'ss' => 'card', 'surf' => '#fbfcfe'],
            'kb-beige-elegan' => ['lay' => 'classic', 'img' => 'linen-ivory', 'art' => 'ivory', 'layers' => [], 'frame' => 'art', 'ss' => 'band', 'surf' => '#f7f2ea', 'deco' => 'artWreath'],
            'kb-malam-moden' => ['lay' => 'classic', 'img' => 'marble-black', 'art' => 'ivory', 'layers' => [], 'frame' => 'none', 'ss' => 'band', 'surf' => '#121212'],
            'kb-blush-moden' => ['lay' => 'top', 'img' => 'wc-blush', 'art' => 'blush', 'layers' => ['artBorder'], 'frame' => 'double', 'ss' => 'band', 'surf' => '#fdf5f6', 'deco' => 'none'],
            'kb-zaitun-moden' => ['lay' => 'arch', 'img' => 'linen-sage', 'art' => 'golden', 'layers' => ['artCorners'], 'frame' => 'none', 'ss' => 'card', 'surf' => '#fbfaf4', 'deco' => 'none'],
            'kb-pampas-senja' => ['lay' => 'arch', 'img' => 'paper-cream', 'art' => 'peach', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fdf7f0'],
            'kb-padang-ilalang' => ['lay' => 'card', 'img' => 'linen-ivory', 'art' => 'golden', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fdfaf3'],
            'kb-kayu-putih' => ['lay' => 'classic', 'img' => 'linen-sage', 'art' => 'ivory', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'band', 'surf' => '#f9fbf8'],
            'kb-kraf-desa' => ['lay' => 'envelope', 'img' => 'kraft', 'art' => 'ivory', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fbf6ec', 'pocket' => '#c4a57c'],
            'kb-bata-merah' => ['lay' => 'frame', 'img' => 'paper-cream', 'art' => 'peach', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#fbf3ec'],
            'kb-hutan-hujan' => ['lay' => 'classic', 'img' => 'velvet-emerald', 'art' => 'ivory', 'layers' => [], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#16281e'],
            'kb-kopi-susu' => ['lay' => 'card', 'img' => 'kraft', 'art' => 'ivory', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fbf6ef'],
            'kb-padi-menguning' => ['lay' => 'top', 'img' => 'wc-butter', 'art' => 'golden', 'layers' => ['artBorder'], 'frame' => 'art', 'ss' => 'band', 'surf' => '#fffbec'],
            'kb-daun-pisang' => ['lay' => 'oval', 'img' => 'paper-white', 'art' => 'blush', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#f9fcf9'],
            'kb-mauve-bohemia' => ['lay' => 'arch', 'img' => 'wc-blush', 'art' => 'lavender', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fcf7f9'],
            'kb-warkah-lama' => ['lay' => 'envelope', 'img' => 'envelope-kraft', 'art' => 'peach', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#f8f0df', 'pocket' => '#c8a578'],
            'kb-renda-pusaka' => ['lay' => 'card', 'img' => 'paper-cream', 'art' => 'ivory', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fdfaf4'],
            'kb-merpati-pos' => ['lay' => 'envelope', 'img' => 'envelope-cream', 'art' => 'dusty-blue', 'layers' => ['artCorners', 'butterflyFlight'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fbf7ec', 'pocket' => '#e3d4b8'],
            'kb-kenangan-sepia' => ['lay' => 'frame', 'img' => 'kraft', 'art' => 'peach', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#f6ecdb'],
            'kb-teh-petang' => ['lay' => 'envelope', 'img' => 'envelope-blush', 'art' => 'blush', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fdf8f6', 'pocket' => '#ebc6c0'],
            'kb-klasik-piano' => ['lay' => 'card', 'img' => 'paper-cream', 'art' => 'ivory', 'layers' => ['artBorder'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#fbf8f1'],
            'kb-mawar-kering' => ['lay' => 'oval', 'img' => 'wc-rosegold', 'art' => 'blush', 'layers' => ['artFrame'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fdf8f6', 'deco' => 'none'],
            'kb-hijau-antik' => ['lay' => 'arch', 'img' => 'linen-sage', 'art' => 'ivory', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#f8f7ef'],
            'kb-porselin-biru' => ['lay' => 'envelope', 'img' => 'paper-white', 'art' => 'dusty-blue', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fdfdff', 'pocket' => '#d3dff1'],
            'kb-emas-lusuh' => ['lay' => 'classic', 'img' => 'paper-cream', 'art' => 'golden', 'layers' => ['artWreath'], 'frame' => 'art', 'ss' => 'band', 'surf' => '#f8f2e6'],
            'kb-gula-kapas' => ['lay' => 'card', 'img' => 'pastel-dream', 'art' => 'pastel-mix', 'layers' => ['artCorners'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffbfe'],
            'kb-pudina-segar' => ['lay' => 'arch', 'img' => 'wc-mint', 'art' => 'pastel-mix', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fbfefd', 'deco' => 'artCascade'],
            'kb-taman-lavender' => ['lay' => 'classic', 'img' => 'pastel-lilac', 'art' => 'lavender', 'layers' => ['butterflyFlight'], 'frame' => 'art', 'ss' => 'band', 'surf' => '#faf8ff', 'deco' => 'artFrame'],
            'kb-pic-lembut' => ['lay' => 'envelope', 'img' => 'wc-peach', 'art' => 'peach', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffaf6', 'deco' => 'artCascade', 'pocket' => '#f6d6c3'],
            'kb-langit-bayi' => ['lay' => 'classic', 'img' => 'wc-sky', 'art' => 'dusty-blue', 'layers' => [], 'frame' => 'art', 'ss' => 'band', 'surf' => '#f8fbff', 'deco' => 'artWreath'],
            'kb-limau-kasturi' => ['lay' => 'oval', 'img' => 'wc-butter', 'art' => 'golden', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffef6', 'deco' => 'artCorners'],
            'kb-bunga-kertas' => ['lay' => 'card', 'img' => 'pastel-sorbet', 'art' => 'blush', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffafc', 'deco' => 'artCascade'],
            'kb-awan-merah-jambu' => ['lay' => 'envelope', 'img' => 'pastel-dream', 'art' => 'blush', 'layers' => ['artBorder'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffafc', 'pocket' => '#f4d3df'],
            'kb-taman-rama' => ['lay' => 'arch', 'img' => 'wc-mint', 'art' => 'pastel-mix', 'layers' => ['butterflyFlight'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fbfefc', 'deco' => 'artFrame'],
            'kb-krim-strawberi' => ['lay' => 'frame', 'img' => 'pastel-sorbet', 'art' => 'blush', 'layers' => [], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fffbf9', 'deco' => 'artCorners'],
            'kb-sabit-purnama' => ['lay' => 'top', 'img' => 'velvet-navy', 'art' => 'golden', 'layers' => ['masjidScene'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#0f1530'],
            'kb-bima-sakti' => ['lay' => 'oval', 'img' => 'night-sky', 'art' => 'lavender', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#1a0f33', 'op' => 0.72],
            'kb-kunang-malam' => ['lay' => 'classic', 'img' => 'velvet-emerald', 'art' => 'ivory', 'layers' => ['butterflyFlight'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#0d1f16'],
            'kb-aurora-kasih' => ['lay' => 'classic', 'img' => 'wc-teal-ink', 'art' => 'dusty-blue', 'layers' => ['butterflyFlight'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#0e2233'],
            'kb-bintang-jatuh' => ['lay' => 'top', 'img' => 'night-sky', 'art' => 'golden', 'layers' => ['masjidScene'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#0a0e1c'],
            'kb-gerhana-emas' => ['lay' => 'classic', 'img' => 'marble-black', 'art' => 'golden', 'layers' => ['artCascade'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#0b0a08'],
            'kb-langit-senja' => ['lay' => 'top', 'img' => 'dusk-sky', 'art' => 'peach', 'layers' => ['masjidScene'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#3a1f4a'],
            'kb-nebula-merah-jambu' => ['lay' => 'arch', 'img' => 'wc-plum-ink', 'art' => 'blush', 'layers' => ['artCorners'], 'frame' => 'corners', 'ss' => 'card', 'surf' => '#2a0f2a', 'op' => 0.75],
            'kb-malam-bersalji' => ['lay' => 'classic', 'img' => 'velvet-navy', 'art' => 'ivory', 'layers' => ['butterflyFlight'], 'frame' => 'corners', 'ss' => 'band', 'surf' => '#0f1d33', 'deco' => 'artWreath'],
            'kb-fajar-menyingsing' => ['lay' => 'card', 'img' => 'pastel-dream', 'art' => 'lavender', 'layers' => ['inkWash', 'artFrame'], 'frame' => 'art', 'ss' => 'card', 'surf' => '#fdf9fc'],
        ];
    }

    /**
     * The section kit of each design: how the sections below the cover are
     * dressed (skin, heading, divider ornament, countdown / date / programme /
     * couple layouts, painted interlude bands, corner sprigs) and how they
     * enter on scroll (fx). Picked per style family so no two cards read alike.
     *
     * @return array<string,array<string,mixed>>
     */
    private function kits(): array
    {
        return [
            'kb-senja-jingga' => ['skin' => 'arch', 'head' => 'script', 'orn' => 'sprig', 'count' => 'boxes', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'bloom', 'words' => true],
            'kb-embun-hijau' => ['skin' => 'paper', 'head' => 'classic', 'orn' => 'vine', 'count' => 'circles', 'date' => 'plain', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'rise', 'words' => false],
            'kb-awan-lavender' => ['skin' => 'scallop', 'head' => 'flank', 'orn' => 'flourish', 'count' => 'inline', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'border', 'scatter' => true, 'fx' => 'focus', 'words' => false],
            'kb-pantai-biru' => ['skin' => 'torn', 'head' => 'medallion', 'orn' => 'dots', 'count' => 'tiles', 'date' => 'stack', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'iris', 'words' => true],
            'kb-mawar-pudar' => ['skin' => 'arch', 'head' => 'script', 'orn' => 'vine', 'count' => 'arches', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'border', 'scatter' => true, 'fx' => 'sweep', 'words' => false],
            'kb-pasir-emas' => ['skin' => 'letter', 'head' => 'script', 'orn' => 'flourish', 'count' => 'boxes', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'rise', 'words' => false],
            'kb-teal-tenang' => ['skin' => 'paper', 'head' => 'classic', 'orn' => 'dots', 'count' => 'circles', 'date' => 'plain', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'focus', 'words' => true],
            'kb-ungu-anggur' => ['skin' => 'scallop', 'head' => 'flank', 'orn' => 'sprig', 'count' => 'inline', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'iris', 'words' => false],
            'kb-cahaya-pagi' => ['skin' => 'arch', 'head' => 'medallion', 'orn' => 'flourish', 'count' => 'tiles', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'border', 'scatter' => true, 'fx' => 'sweep', 'words' => false],
            'kb-kabus-kelabu' => ['skin' => 'veil', 'head' => 'script', 'orn' => 'dots', 'count' => 'arches', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'bloom', 'words' => true],
            'kb-untaian-melur' => ['skin' => 'arch', 'head' => 'script', 'orn' => 'sprig', 'count' => 'circles', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'bloom', 'words' => true],
            'kb-kalung-mawar' => ['skin' => 'framed', 'head' => 'medallion', 'orn' => 'flourish', 'count' => 'inline', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'unfold', 'words' => false],
            'kb-taman-kenanga' => ['skin' => 'scallop', 'head' => 'ribbon', 'orn' => 'heart', 'count' => 'tiles', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'stacked', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'sweep', 'words' => false],
            'kb-seri-cempaka' => ['skin' => 'paper', 'head' => 'classic', 'orn' => 'vine', 'count' => 'arches', 'date' => 'plain', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'border', 'scatter' => false, 'fx' => 'iris', 'words' => true],
            'kb-dahlia-delima' => ['skin' => 'arch', 'head' => 'script', 'orn' => 'flourish', 'count' => 'boxes', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'monogram', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'rise', 'words' => false],
            'kb-orkid-senja' => ['skin' => 'letter', 'head' => 'script', 'orn' => 'heart', 'count' => 'circles', 'date' => 'stack', 'prog' => 'table', 'couple' => 'stacked', 'interlude' => 'border', 'scatter' => true, 'fx' => 'unfold', 'words' => false],
            'kb-teratai-suci' => ['skin' => 'framed', 'head' => 'medallion', 'orn' => 'vine', 'count' => 'inline', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'sweep', 'words' => true],
            'kb-raya-jingga' => ['skin' => 'torn', 'head' => 'ribbon', 'orn' => 'sprig', 'count' => 'tiles', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => false, 'fx' => 'iris', 'words' => false],
            'kb-lili-salju' => ['skin' => 'arch', 'head' => 'classic', 'orn' => 'heart', 'count' => 'arches', 'date' => 'plain', 'prog' => 'table', 'couple' => 'stacked', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'rise', 'words' => false],
            'kb-peoni-pagi' => ['skin' => 'scallop', 'head' => 'script', 'orn' => 'vine', 'count' => 'boxes', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'border', 'scatter' => true, 'fx' => 'bloom', 'words' => true],
            'kb-mihrab-emas' => ['skin' => 'mihrab', 'head' => 'khat', 'orn' => 'star', 'count' => 'inline', 'date' => 'plain', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'curtain', 'words' => true],
            'kb-zamrud-andalus' => ['skin' => 'framed', 'head' => 'medallion', 'orn' => 'diamond', 'count' => 'tiles', 'date' => 'stack', 'prog' => 'table', 'couple' => 'split', 'interlude' => 'none', 'scatter' => false, 'fx' => 'iris', 'words' => false],
            'kb-nur-subuh' => ['skin' => 'mihrab', 'head' => 'classic', 'orn' => 'flourish', 'count' => 'arches', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'drop', 'words' => false],
            'kb-qasr-nila' => ['skin' => 'arch', 'head' => 'khat', 'orn' => 'diamond', 'count' => 'boxes', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'unfold', 'words' => true],
            'kb-jubin-seville' => ['skin' => 'mihrab', 'head' => 'flank', 'orn' => 'flourish', 'count' => 'circles', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'split', 'interlude' => 'none', 'scatter' => true, 'fx' => 'iris', 'words' => false],
            'kb-gerbang-kasih' => ['skin' => 'framed', 'head' => 'khat', 'orn' => 'star', 'count' => 'inline', 'date' => 'plain', 'prog' => 'icons', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => false, 'fx' => 'drop', 'words' => false],
            'kb-lentera-kasih' => ['skin' => 'paper', 'head' => 'medallion', 'orn' => 'flourish', 'count' => 'tiles', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'unfold', 'words' => true],
            'kb-kubah-mutiara' => ['skin' => 'mihrab', 'head' => 'classic', 'orn' => 'star', 'count' => 'arches', 'date' => 'stack', 'prog' => 'table', 'couple' => 'split', 'interlude' => 'none', 'scatter' => false, 'fx' => 'curtain', 'words' => false],
            'kb-sutera-hijau' => ['skin' => 'arch', 'head' => 'khat', 'orn' => 'diamond', 'count' => 'boxes', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'drop', 'words' => false],
            'kb-bintang-timur' => ['skin' => 'framed', 'head' => 'flank', 'orn' => 'star', 'count' => 'circles', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'unfold', 'words' => true],
            'kb-songket-diraja' => ['skin' => 'framed', 'head' => 'ribbon', 'orn' => 'diamond', 'count' => 'tiles', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'curtain', 'words' => true],
            'kb-tenun-maroon' => ['skin' => 'mihrab', 'head' => 'khat', 'orn' => 'star', 'count' => 'arches', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'drop', 'words' => false],
            'kb-pucuk-rebung' => ['skin' => 'framed', 'head' => 'flank', 'orn' => 'flourish', 'count' => 'boxes', 'date' => 'plain', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'none', 'scatter' => true, 'fx' => 'unfold', 'words' => false],
            'kb-istana-nilam' => ['skin' => 'torn', 'head' => 'classic', 'orn' => 'star', 'count' => 'circles', 'date' => 'stack', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => false, 'fx' => 'sweep', 'words' => true],
            'kb-singgahsana-emas' => ['skin' => 'paper', 'head' => 'ribbon', 'orn' => 'flourish', 'count' => 'inline', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'drop', 'words' => false],
            'kb-tepak-sirih' => ['skin' => 'framed', 'head' => 'ribbon', 'orn' => 'diamond', 'count' => 'tiles', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'none', 'scatter' => false, 'fx' => 'unfold', 'words' => false],
            'kb-bunga-manggar' => ['skin' => 'mihrab', 'head' => 'khat', 'orn' => 'flourish', 'count' => 'arches', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'sweep', 'words' => true],
            'kb-kain-limar' => ['skin' => 'letter', 'head' => 'flank', 'orn' => 'diamond', 'count' => 'boxes', 'date' => 'plain', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'curtain', 'words' => false],
            'kb-warisan-teratak' => ['skin' => 'framed', 'head' => 'classic', 'orn' => 'star', 'count' => 'circles', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'none', 'scatter' => true, 'fx' => 'unfold', 'words' => false],
            'kb-cindai-merah' => ['skin' => 'arch', 'head' => 'ribbon', 'orn' => 'diamond', 'count' => 'inline', 'date' => 'stack', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => false, 'fx' => 'sweep', 'words' => true],
            'kb-rama-rama-emas' => ['skin' => 'framed', 'head' => 'classic', 'orn' => 'flourish', 'count' => 'arches', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'border', 'scatter' => true, 'fx' => 'focus', 'words' => true],
            'kb-baldu-malam' => ['skin' => 'arch', 'head' => 'flank', 'orn' => 'diamond', 'count' => 'boxes', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'monogram', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'curtain', 'words' => false],
            'kb-zamrud-mewah' => ['skin' => 'framed', 'head' => 'ribbon', 'orn' => 'star', 'count' => 'circles', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'stacked', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'iris', 'words' => false],
            'kb-burgundi-emas' => ['skin' => 'paper', 'head' => 'script', 'orn' => 'diamond', 'count' => 'inline', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'none', 'scatter' => false, 'fx' => 'drop', 'words' => true],
            'kb-nilam-diraja' => ['skin' => 'mihrab', 'head' => 'khat', 'orn' => 'star', 'count' => 'tiles', 'date' => 'plain', 'prog' => 'timeline', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'bloom', 'words' => false],
            'kb-arang-perak' => ['skin' => 'framed', 'head' => 'classic', 'orn' => 'flourish', 'count' => 'arches', 'date' => 'stack', 'prog' => 'table', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'curtain', 'words' => false],
            'kb-kopi-emas' => ['skin' => 'veil', 'head' => 'flank', 'orn' => 'star', 'count' => 'boxes', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'iris', 'words' => true],
            'kb-ungu-diraja' => ['skin' => 'arch', 'head' => 'ribbon', 'orn' => 'flourish', 'count' => 'circles', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'monogram', 'interlude' => 'none', 'scatter' => false, 'fx' => 'drop', 'words' => false],
            'kb-lumut-emas' => ['skin' => 'framed', 'head' => 'script', 'orn' => 'diamond', 'count' => 'inline', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'stacked', 'interlude' => 'border', 'scatter' => true, 'fx' => 'bloom', 'words' => false],
            'kb-lautan-dalam' => ['skin' => 'paper', 'head' => 'khat', 'orn' => 'flourish', 'count' => 'tiles', 'date' => 'plain', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'focus', 'words' => true],
            'kb-putih-bersih' => ['skin' => 'veil', 'head' => 'flank', 'orn' => 'dots', 'count' => 'boxes', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'none', 'scatter' => true, 'fx' => 'rise', 'words' => true],
            'kb-kertas-krim' => ['skin' => 'paper', 'head' => 'classic', 'orn' => 'diamond', 'count' => 'circles', 'date' => 'plain', 'prog' => 'table', 'couple' => 'split', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'focus', 'words' => false],
            'kb-garis-monokrom' => ['skin' => 'veil', 'head' => 'flank', 'orn' => 'heart', 'count' => 'inline', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'monogram', 'interlude' => 'none', 'scatter' => true, 'fx' => 'drop', 'words' => false],
            'kb-sage-moden' => ['skin' => 'arch', 'head' => 'script', 'orn' => 'diamond', 'count' => 'tiles', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'none', 'scatter' => false, 'fx' => 'sweep', 'words' => true],
            'kb-terakota-moden' => ['skin' => 'veil', 'head' => 'flank', 'orn' => 'heart', 'count' => 'arches', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'split', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'focus', 'words' => false],
            'kb-biru-kabus' => ['skin' => 'scallop', 'head' => 'classic', 'orn' => 'dots', 'count' => 'boxes', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'monogram', 'interlude' => 'none', 'scatter' => false, 'fx' => 'drop', 'words' => false],
            'kb-beige-elegan' => ['skin' => 'paper', 'head' => 'flank', 'orn' => 'heart', 'count' => 'circles', 'date' => 'plain', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'none', 'scatter' => true, 'fx' => 'sweep', 'words' => true],
            'kb-malam-moden' => ['skin' => 'veil', 'head' => 'script', 'orn' => 'dots', 'count' => 'inline', 'date' => 'stack', 'prog' => 'table', 'couple' => 'split', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'rise', 'words' => false],
            'kb-blush-moden' => ['skin' => 'torn', 'head' => 'flank', 'orn' => 'diamond', 'count' => 'tiles', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'monogram', 'interlude' => 'none', 'scatter' => true, 'fx' => 'drop', 'words' => false],
            'kb-zaitun-moden' => ['skin' => 'framed', 'head' => 'classic', 'orn' => 'dots', 'count' => 'arches', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'none', 'scatter' => false, 'fx' => 'sweep', 'words' => true],
            'kb-pampas-senja' => ['skin' => 'torn', 'head' => 'script', 'orn' => 'vine', 'count' => 'circles', 'date' => 'stack', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'tilt', 'words' => true],
            'kb-padang-ilalang' => ['skin' => 'arch', 'head' => 'flank', 'orn' => 'sprig', 'count' => 'inline', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'sweep', 'words' => false],
            'kb-kayu-putih' => ['skin' => 'torn', 'head' => 'medallion', 'orn' => 'dots', 'count' => 'tiles', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'rise', 'words' => false],
            'kb-kraf-desa' => ['skin' => 'scallop', 'head' => 'ribbon', 'orn' => 'heart', 'count' => 'arches', 'date' => 'plain', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => false, 'fx' => 'bloom', 'words' => true],
            'kb-bata-merah' => ['skin' => 'letter', 'head' => 'script', 'orn' => 'sprig', 'count' => 'boxes', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'sweep', 'words' => false],
            'kb-hutan-hujan' => ['skin' => 'torn', 'head' => 'flank', 'orn' => 'dots', 'count' => 'circles', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'rise', 'words' => false],
            'kb-kopi-susu' => ['skin' => 'arch', 'head' => 'medallion', 'orn' => 'heart', 'count' => 'inline', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'bloom', 'words' => true],
            'kb-padi-menguning' => ['skin' => 'paper', 'head' => 'ribbon', 'orn' => 'vine', 'count' => 'tiles', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'tilt', 'words' => false],
            'kb-daun-pisang' => ['skin' => 'torn', 'head' => 'script', 'orn' => 'dots', 'count' => 'arches', 'date' => 'plain', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'rise', 'words' => false],
            'kb-mauve-bohemia' => ['skin' => 'scallop', 'head' => 'flank', 'orn' => 'heart', 'count' => 'boxes', 'date' => 'stack', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'bloom', 'words' => true],
            'kb-warkah-lama' => ['skin' => 'letter', 'head' => 'ribbon', 'orn' => 'flourish', 'count' => 'inline', 'date' => 'plain', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'tilt', 'words' => true],
            'kb-renda-pusaka' => ['skin' => 'torn', 'head' => 'script', 'orn' => 'sprig', 'count' => 'tiles', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'unfold', 'words' => false],
            'kb-merpati-pos' => ['skin' => 'framed', 'head' => 'classic', 'orn' => 'diamond', 'count' => 'arches', 'date' => 'stack', 'prog' => 'table', 'couple' => 'stacked', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'drop', 'words' => false],
            'kb-kenangan-sepia' => ['skin' => 'letter', 'head' => 'medallion', 'orn' => 'heart', 'count' => 'boxes', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'focus', 'words' => true],
            'kb-teh-petang' => ['skin' => 'scallop', 'head' => 'ribbon', 'orn' => 'sprig', 'count' => 'circles', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'unfold', 'words' => false],
            'kb-klasik-piano' => ['skin' => 'torn', 'head' => 'script', 'orn' => 'diamond', 'count' => 'inline', 'date' => 'plain', 'prog' => 'table', 'couple' => 'stacked', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'drop', 'words' => false],
            'kb-mawar-kering' => ['skin' => 'letter', 'head' => 'classic', 'orn' => 'heart', 'count' => 'tiles', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'focus', 'words' => true],
            'kb-hijau-antik' => ['skin' => 'framed', 'head' => 'medallion', 'orn' => 'flourish', 'count' => 'arches', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => false, 'fx' => 'tilt', 'words' => false],
            'kb-porselin-biru' => ['skin' => 'paper', 'head' => 'ribbon', 'orn' => 'diamond', 'count' => 'boxes', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'stacked', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'drop', 'words' => false],
            'kb-emas-lusuh' => ['skin' => 'letter', 'head' => 'script', 'orn' => 'heart', 'count' => 'circles', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'split', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'focus', 'words' => true],
            'kb-gula-kapas' => ['skin' => 'scallop', 'head' => 'script', 'orn' => 'heart', 'count' => 'tiles', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'bloom', 'words' => true],
            'kb-pudina-segar' => ['skin' => 'arch', 'head' => 'medallion', 'orn' => 'dots', 'count' => 'arches', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'split', 'interlude' => 'border', 'scatter' => true, 'fx' => 'sweep', 'words' => false],
            'kb-taman-lavender' => ['skin' => 'scallop', 'head' => 'ribbon', 'orn' => 'sprig', 'count' => 'boxes', 'date' => 'plain', 'prog' => 'icons', 'couple' => 'monogram', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'iris', 'words' => false],
            'kb-pic-lembut' => ['skin' => 'paper', 'head' => 'classic', 'orn' => 'vine', 'count' => 'circles', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'border', 'scatter' => false, 'fx' => 'tilt', 'words' => true],
            'kb-langit-bayi' => ['skin' => 'arch', 'head' => 'script', 'orn' => 'dots', 'count' => 'inline', 'date' => 'stack', 'prog' => 'table', 'couple' => 'split', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'sweep', 'words' => false],
            'kb-limau-kasturi' => ['skin' => 'letter', 'head' => 'medallion', 'orn' => 'sprig', 'count' => 'tiles', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'monogram', 'interlude' => 'border', 'scatter' => true, 'fx' => 'iris', 'words' => false],
            'kb-bunga-kertas' => ['skin' => 'scallop', 'head' => 'ribbon', 'orn' => 'vine', 'count' => 'arches', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'tilt', 'words' => true],
            'kb-awan-merah-jambu' => ['skin' => 'torn', 'head' => 'classic', 'orn' => 'heart', 'count' => 'boxes', 'date' => 'plain', 'prog' => 'table', 'couple' => 'split', 'interlude' => 'border', 'scatter' => false, 'fx' => 'bloom', 'words' => false],
            'kb-taman-rama' => ['skin' => 'arch', 'head' => 'script', 'orn' => 'sprig', 'count' => 'circles', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'monogram', 'interlude' => 'cascade', 'scatter' => true, 'fx' => 'iris', 'words' => false],
            'kb-krim-strawberi' => ['skin' => 'veil', 'head' => 'medallion', 'orn' => 'vine', 'count' => 'inline', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'stacked', 'interlude' => 'border', 'scatter' => true, 'fx' => 'tilt', 'words' => true],
            'kb-sabit-purnama' => ['skin' => 'arch', 'head' => 'classic', 'orn' => 'star', 'count' => 'arches', 'date' => 'stack', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'none', 'scatter' => true, 'fx' => 'focus', 'words' => true],
            'kb-bima-sakti' => ['skin' => 'framed', 'head' => 'khat', 'orn' => 'dots', 'count' => 'boxes', 'date' => 'stack', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'iris', 'words' => false],
            'kb-kunang-malam' => ['skin' => 'veil', 'head' => 'flank', 'orn' => 'diamond', 'count' => 'circles', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'border', 'scatter' => true, 'fx' => 'curtain', 'words' => false],
            'kb-aurora-kasih' => ['skin' => 'mihrab', 'head' => 'script', 'orn' => 'dots', 'count' => 'inline', 'date' => 'calendar', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'none', 'scatter' => false, 'fx' => 'rise', 'words' => true],
            'kb-bintang-jatuh' => ['skin' => 'framed', 'head' => 'medallion', 'orn' => 'diamond', 'count' => 'tiles', 'date' => 'plain', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => true, 'fx' => 'iris', 'words' => false],
            'kb-gerhana-emas' => ['skin' => 'arch', 'head' => 'classic', 'orn' => 'star', 'count' => 'arches', 'date' => 'stack', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'border', 'scatter' => false, 'fx' => 'curtain', 'words' => false],
            'kb-langit-senja' => ['skin' => 'veil', 'head' => 'khat', 'orn' => 'diamond', 'count' => 'boxes', 'date' => 'stack', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'none', 'scatter' => true, 'fx' => 'rise', 'words' => true],
            'kb-nebula-merah-jambu' => ['skin' => 'framed', 'head' => 'flank', 'orn' => 'star', 'count' => 'circles', 'date' => 'calendar', 'prog' => 'icons', 'couple' => 'stacked', 'interlude' => 'sprigs', 'scatter' => false, 'fx' => 'focus', 'words' => false],
            'kb-malam-bersalji' => ['skin' => 'arch', 'head' => 'script', 'orn' => 'dots', 'count' => 'inline', 'date' => 'calendar', 'prog' => 'timeline', 'couple' => 'split', 'interlude' => 'border', 'scatter' => true, 'fx' => 'curtain', 'words' => false],
            'kb-fajar-menyingsing' => ['skin' => 'mihrab', 'head' => 'medallion', 'orn' => 'star', 'count' => 'tiles', 'date' => 'plain', 'prog' => 'table', 'couple' => 'monogram', 'interlude' => 'none', 'scatter' => false, 'fx' => 'rise', 'words' => true],
        ];
    }

    /**
     * Painted-flora layer per design (bouquets, cascades, crescents, scenes and
     * their flower / leaf colours), merged over the family + item spec.
     *
     * @return array<string,array<string,mixed>>
     */
    private function flora(): array
    {
        return [
            'kb-untaian-melur' => ['deco' => 'floralCascade', 'flowers' => ['#f6efe0', '#fffaf0', '#e9d6a8'], 'layers' => ['butterflyFlight']],
            'kb-kalung-mawar' => ['deco' => 'floralCascade', 'flowers' => ['#e48da2', '#f6cdd6', '#fff6f2']],
            'kb-taman-kenanga' => ['deco' => 'floralCascade', 'flowers' => ['#efd56a', '#fff3c4', '#f6f1e6']],
            'kb-seri-cempaka' => ['deco' => 'bouquetCorners', 'flowers' => ['#f1dcb0', '#fff7ea', '#e6b98a']],
            'kb-dahlia-delima' => ['deco' => 'bouquetCorners', 'flowers' => ['#b8243a', '#e8a0aa', '#fff4f2']],
            'kb-orkid-senja' => ['deco' => 'floralCrescent', 'flowers' => ['#b77ccc', '#e8d2f0', '#fff8ff'], 'layers' => ['butterflyFlight']],
            'kb-teratai-suci' => ['deco' => 'floralCrescent', 'flowers' => ['#f0a6bd', '#fde2ea', '#ffffff']],
            'kb-raya-jingga' => ['deco' => 'floralCascade', 'flowers' => ['#f2785a', '#fbc8b2', '#fff3ea']],
            'kb-lili-salju' => ['deco' => 'bouquetCorners', 'flowers' => ['#f4f6fa', '#dfe6ef', '#c9d3df'], 'leaf' => '#94a69a'],
            'kb-peoni-pagi' => ['deco' => 'bouquetCorners', 'flowers' => ['#f1a7c3', '#fde0ea', '#e98aa8']],
            'kb-mihrab-emas' => ['layers' => ['masjidScene'], 'flowers' => ['#c9b0e0', '#f1e6f7', '#e8b8c8']],
            'kb-zamrud-andalus' => ['layers' => ['masjidScene']],
            'kb-nur-subuh' => ['layers' => ['bouquetCorners'], 'flowers' => ['#c9d8ec', '#f3f7fc', '#e7d6ef'], 'frame' => 'floral'],
            'kb-qasr-nila' => ['layers' => ['masjidScene']],
            'kb-jubin-seville' => ['layers' => ['bouquetCorners'], 'flowers' => ['#e08a5a', '#f6d2b8', '#fff3e6'], 'leaf' => '#7f8f62'],
            'kb-gerbang-kasih' => ['layers' => ['bouquetCorners'], 'flowers' => ['#f0a9c0', '#fde4ec', '#ffffff'], 'frame' => 'floral'],
            'kb-lentera-kasih' => ['layers' => ['masjidScene']],
            'kb-kubah-mutiara' => ['layers' => ['masjidScene']],
            'kb-sutera-hijau' => ['layers' => ['floralCascade'], 'flowers' => ['#f6efe0', '#fffaf2', '#d8c08a'], 'frame' => 'floral'],
            'kb-bintang-timur' => ['layers' => ['masjidScene']],
            'kb-songket-diraja' => ['layers' => ['bouquetCorners'], 'flowers' => ['#b8243a', '#f4d27a', '#fff3dc']],
            'kb-tenun-maroon' => ['layers' => ['kampungScene']],
            'kb-pucuk-rebung' => ['layers' => ['bouquetCorners'], 'flowers' => ['#f6efe0', '#f2d27a', '#ffffff'], 'leaf' => '#5f8a64', 'paint' => false],
            'kb-istana-nilam' => ['layers' => ['masjidScene']],
            'kb-singgahsana-emas' => ['layers' => ['bouquetCorners'], 'flowers' => ['#e89a3a', '#f6d38a', '#fff3dc']],
            'kb-tepak-sirih' => ['layers' => ['kampungScene']],
            'kb-bunga-manggar' => ['layers' => ['bouquetCorners'], 'flowers' => ['#c8243a', '#f4c25a', '#fff1e0']],
            'kb-kain-limar' => ['layers' => ['bouquetCorners'], 'flowers' => ['#d9b8ee', '#f6ead2', '#e2c16a'], 'paint' => false],
            'kb-warisan-teratak' => ['layers' => ['kampungScene']],
            'kb-cindai-merah' => ['layers' => ['bouquetCorners'], 'flowers' => ['#f6e0a8', '#fff4dc', '#e8a0a0'], 'paint' => false],
            'kb-rama-rama-emas' => ['layers' => ['butterflyFlight', 'floralCascade'], 'flowers' => ['#f2dfb0', '#fbf1dc', '#d6b25e']],
            'kb-baldu-malam' => ['layers' => ['bouquetCorners'], 'flowers' => ['#f2e4c6', '#fbf5e8', '#d0a85a']],
            'kb-zamrud-mewah' => ['layers' => ['bouquetCorners'], 'flowers' => ['#f4ead2', '#fffaf0', '#d8b862'], 'leaf' => '#6f9a7c'],
            'kb-burgundi-emas' => ['layers' => ['floralCrescent', 'butterflyFlight'], 'flowers' => ['#f0c3cf', '#fbe9ee', '#d6b25e']],
            'kb-nilam-diraja' => ['layers' => ['bouquetCorners'], 'flowers' => ['#e6edfa', '#ffffff', '#d2b065']],
            'kb-arang-perak' => ['layers' => ['bouquetCorners'], 'flowers' => ['#eef1f5', '#ffffff', '#c3cad4'], 'leaf' => '#9aa5a0'],
            'kb-kopi-emas' => ['layers' => ['bouquetCorners'], 'flowers' => ['#e9c8a8', '#f8ebdc', '#d1a85a']],
            'kb-ungu-diraja' => ['layers' => ['floralCrescent', 'butterflyFlight'], 'flowers' => ['#cdb4ee', '#f1e8fb', '#d6b366']],
            'kb-lumut-emas' => ['layers' => ['bouquetCorners'], 'flowers' => ['#f2ead0', '#fffaf0', '#cfae5c'], 'leaf' => '#8a9a5e'],
            'kb-lautan-dalam' => ['layers' => ['floralCrescent', 'butterflyFlight'], 'flowers' => ['#bfe6e6', '#f2fbfb', '#d4b264'], 'leaf' => '#7fa8a0'],
            'kb-sage-moden' => ['deco' => 'floralCrescent', 'flowers' => ['#eef2ec', '#ffffff', '#b5c7b9'], 'paint' => false],
            'kb-beige-elegan' => ['deco' => 'floralCrescent', 'flowers' => ['#efe4d2', '#fffaf2', '#d8c7ad'], 'paint' => false],
            'kb-zaitun-moden' => ['deco' => 'floralCrescent', 'flowers' => ['#f4f2e4', '#ffffff', '#c9c98e'], 'paint' => false],
            'kb-terakota-moden' => ['layers' => ['butterflyFlight']],
            'kb-blush-moden' => ['layers' => ['butterflyFlight']],
            'kb-pampas-senja' => ['flowers' => ['#d9825a', '#f3d6bf', '#fff4ea']],
            'kb-padang-ilalang' => ['flowers' => ['#e8d3a8', '#fff7e8', '#c9a06a']],
            'kb-kayu-putih' => ['flowers' => ['#f4f1ea', '#ffffff', '#c9d6cc']],
            'kb-kraf-desa' => ['flowers' => ['#f3e7d2', '#ffffff', '#d8a088']],
            'kb-bata-merah' => ['flowers' => ['#b8562e', '#f0c8a8', '#fff2e6']],
            'kb-hutan-hujan' => ['flowers' => ['#f2f0e2', '#ffffff', '#c9b8e0'], 'leaf' => '#6f9a7e', 'paint' => false, 'frame' => 'corners'],
            'kb-kopi-susu' => ['flowers' => ['#e6cdb2', '#fbf2e8', '#c99a7a']],
            'kb-padi-menguning' => ['flowers' => ['#f0c85a', '#fff1c8', '#e0a050']],
            'kb-daun-pisang' => ['flowers' => ['#f4f1e4', '#ffffff', '#f2a8a0'], 'leaf' => '#4f8a5e'],
            'kb-mauve-bohemia' => ['flowers' => ['#c999ab', '#f2e0e6', '#fff6f0']],
            'kb-warkah-lama' => ['flowers' => ['#d7a98a', '#f2e0cc', '#c08a6a']],
            'kb-renda-pusaka' => ['flowers' => ['#f2e6d6', '#fffaf2', '#d8b8a0']],
            'kb-merpati-pos' => ['flowers' => ['#c8d4e8', '#f6f1e3', '#e2c8a8']],
            'kb-kenangan-sepia' => ['flowers' => ['#cfa07a', '#efdcc4', '#b07a5a']],
            'kb-teh-petang' => ['flowers' => ['#e2a8a6', '#f8e2df', '#c98a8a']],
            'kb-klasik-piano' => ['flowers' => ['#f4efe4', '#ffffff', '#c9b8a0'], 'leaf' => '#7f8a76'],
            'kb-mawar-kering' => ['flowers' => ['#c99aa6', '#efdde0', '#a87a86']],
            'kb-hijau-antik' => ['flowers' => ['#efe6d2', '#fffaf2', '#c9b88a']],
            'kb-porselin-biru' => ['flowers' => ['#ffffff', '#d6e2f4', '#3d64a8'], 'leaf' => '#6f86a8'],
            'kb-emas-lusuh' => ['flowers' => ['#efd9c0', '#fff7ec', '#d0a88a']],
            'kb-gula-kapas' => ['layers' => ['bouquetCorners'], 'flowers' => ['#f3b6cf', '#cfe0f6', '#fff6fb']],
            'kb-pudina-segar' => ['deco' => 'floralCascade', 'flowers' => ['#f7c8d4', '#ffffff', '#f6e7a6']],
            'kb-taman-lavender' => ['deco' => 'floralCrescent', 'flowers' => ['#b9a6e8', '#ece6fb', '#ffffff'], 'layers' => ['butterflyFlight']],
            'kb-pic-lembut' => ['deco' => 'floralCascade', 'flowers' => ['#f6b49a', '#fde3d6', '#fff8f2']],
            'kb-langit-bayi' => ['deco' => 'floralCrescent', 'flowers' => ['#bcd6f2', '#eef5fd', '#ffffff']],
            'kb-limau-kasturi' => ['deco' => 'floralCascade', 'flowers' => ['#f4e27a', '#fff8d2', '#ffffff']],
            'kb-bunga-kertas' => ['deco' => 'floralCascade', 'flowers' => ['#e85a9e', '#f8c2dc', '#fff4fa']],
            'kb-awan-merah-jambu' => ['layers' => ['bouquetCorners'], 'flowers' => ['#f5b2c8', '#fde6ee', '#ffffff']],
            'kb-taman-rama' => ['layers' => ['bouquetCorners', 'butterflyFlight'], 'flowers' => ['#f0b6c8', '#fdf0f4', '#ffffff']],
            'kb-krim-strawberi' => ['deco' => 'bouquetCorners', 'flowers' => ['#ee8fa3', '#fde0e6', '#ffffff']],
            'kb-sabit-purnama' => ['layers' => ['masjidScene']],
            'kb-bima-sakti' => ['layers' => ['floralCrescent'], 'flowers' => ['#e8dcff', '#ffffff', '#c6a8f0'], 'leaf' => '#9a8ac0'],
            'kb-kunang-malam' => ['layers' => ['butterflyFlight']],
            'kb-aurora-kasih' => ['layers' => ['butterflyFlight']],
            'kb-bintang-jatuh' => ['layers' => ['masjidScene']],
            'kb-gerhana-emas' => ['layers' => ['floralCascade'], 'flowers' => ['#f0d9a0', '#fbf0d8', '#d8b058']],
            'kb-langit-senja' => ['layers' => ['masjidScene']],
            'kb-nebula-merah-jambu' => ['layers' => ['floralCrescent'], 'flowers' => ['#ffc2e0', '#fff0f8', '#f6a8cc'], 'leaf' => '#b08aa8'],
            'kb-malam-bersalji' => ['layers' => ['butterflyFlight']],
            'kb-fajar-menyingsing' => ['layers' => ['bouquetCorners'], 'flowers' => ['#c9b6e6', '#f2c9d6', '#fff6fa'], 'leaf' => '#8aa585', 'paint' => true, 'frame' => 'floral'],
        ];
    }

    /**
     * Spec keys: k key · n name · d description · pal [primary, secondary, accent, bg, text]
     * bg [from, to, angle] or a flat colour · deco ornament · dc ornament ink · c2 second ink
     * fx ambient effect · fxc its colour · den density · rev cover reveal · cc cover colour
     * nf name font · hf heading font · frame section frame · tex texture · panel dark section veil.
     */
    private function families(): array
    {
        return [
            // =============================== CAT AIR (watercolour ink) ===============================
            'watercolor' => [
                'defaults' => ['deco' => 'inkWash', 'layers' => ['bouquetCorners'], 'leaf' => '#86a382', 'dc' => '#c39a4b', 'hf' => 'cormorant', 'frame' => 'floral', 'motion' => 'calm', 'price' => 59, 'den' => 10],
                'items' => [
                    ['k' => 'kb-senja-jingga', 'n' => 'Senja Jingga', 'd' => 'Peach watercolour wash with gold veins and drifting petals.',
                        'pal' => ['#8a4a32', '#9b7a6a', '#c39a4b', '#fff8f3', '#4a3028'], 'bg' => ['#fffaf6', '#fbe9de', 160], 'c2' => '#f2b9a0',
                        'fx' => 'petals', 'fxc' => '#f0b49c', 'rev' => 'zoom', 'nf' => 'pinyon-script'],
                    ['k' => 'kb-embun-hijau', 'n' => 'Embun Hijau', 'd' => 'Fresh sage ink bloom, gold leaf veins and falling leaves.',
                        'pal' => ['#3f5f4c', '#7a8f80', '#b89a52', '#f6faf6', '#2f3d34'], 'bg' => ['#f8fcf8', '#e3efe6', 165], 'c2' => '#a9cdb5',
                        'fx' => 'leaves', 'fxc' => '#9cc3a8', 'rev' => 'plain', 'nf' => 'great-vibes'],
                    ['k' => 'kb-awan-lavender', 'n' => 'Awan Lavender', 'd' => 'Lavender clouds of ink with fluttering butterflies.',
                        'pal' => ['#5b4a7a', '#8a7f9c', '#c0a062', '#faf8fd', '#3a3150'], 'bg' => ['#fcfaff', '#ebe3f6', 160], 'c2' => '#c5b3e6',
                        'fx' => 'butterflies', 'fxc' => '#b9a4de', 'den' => 7, 'rev' => 'envelope', 'cc' => '#5b4a7a', 'nf' => 'parisienne'],
                    ['k' => 'kb-pantai-biru', 'n' => 'Pantai Biru', 'd' => 'Dusty sea-blue wash with soft bokeh light.',
                        'pal' => ['#36557a', '#7c8ea3', '#c2a15a', '#f6f9fc', '#2a3a50'], 'bg' => ['#f9fbfe', '#dfe9f4', 170], 'c2' => '#a8c3e0',
                        'fx' => 'bokeh', 'fxc' => '#bcd3ea', 'rev' => 'zoom', 'nf' => 'allura'],
                    ['k' => 'kb-mawar-pudar', 'n' => 'Mawar Pudar', 'd' => 'Faded rose ink on textured paper, petals in the air.',
                        'pal' => ['#8c4a5a', '#a07f86', '#c49a55', '#fdf7f7', '#4b2e35'], 'bg' => ['#fffafa', '#f6e1e4', 160], 'c2' => '#e7b3bd',
                        'fx' => 'petals', 'fxc' => '#e5a9b6', 'rev' => 'envelope', 'cc' => '#8c4a5a', 'nf' => 'great-vibes', 'tex' => 'paper'],
                    ['k' => 'kb-pasir-emas', 'n' => 'Pasir Emas', 'd' => 'Warm sand wash, gold dust and a paper finish.',
                        'pal' => ['#7a5a32', '#9a8a72', '#b8913e', '#fcf8f0', '#4a3a26'], 'bg' => ['#fefbf4', '#f2e6cf', 165], 'c2' => '#e7cfa0',
                        'fx' => 'dust', 'fxc' => '#d6b46a', 'rev' => 'plain', 'nf' => 'pinyon-script', 'tex' => 'paper'],
                    ['k' => 'kb-teal-tenang', 'n' => 'Teal Tenang', 'd' => 'Calm teal ink pools with glowing bokeh.',
                        'pal' => ['#22585a', '#6f8c8c', '#c2a15a', '#f5fbfa', '#21393a'], 'bg' => ['#f8fdfc', '#d9eeec', 160], 'c2' => '#8fcac6',
                        'fx' => 'bokeh', 'fxc' => '#9fd3cf', 'rev' => 'zoom', 'nf' => 'sacramento'],
                    ['k' => 'kb-ungu-anggur', 'n' => 'Ungu Anggur', 'd' => 'Plum and orchid washes with a gold-veined envelope.',
                        'pal' => ['#5e2f52', '#8d7088', '#c09a52', '#fcf7fa', '#3d2236'], 'bg' => ['#fffafd', '#efdcea', 160], 'c2' => '#cf9cc2',
                        'fx' => 'petals', 'fxc' => '#d2a1c6', 'rev' => 'envelope', 'cc' => '#5e2f52', 'nf' => 'allura'],
                    ['k' => 'kb-cahaya-pagi', 'n' => 'Cahaya Pagi', 'd' => 'Butter-yellow morning light with tiny gold sparkles.',
                        'pal' => ['#7a6222', '#958a6e', '#c6a046', '#fffdf3', '#4a3f1e'], 'bg' => ['#fffef8', '#fbf0c8', 165], 'c2' => '#f4d98a',
                        'fx' => 'sparkles', 'fxc' => '#e9c86a', 'rev' => 'plain', 'nf' => 'dancing-script'],
                    ['k' => 'kb-kabus-kelabu', 'n' => 'Kabus Kelabu', 'd' => 'Misty grey-blue ink, quiet and modern.',
                        'pal' => ['#3e4a5a', '#7f8792', '#b7a06a', '#f7f8fa', '#2c333d'], 'bg' => ['#fafbfc', '#e3e6eb', 170], 'c2' => '#b9c2cf',
                        'fx' => 'dust', 'fxc' => '#c9ced8', 'rev' => 'zoom', 'nf' => 'parisienne'],
                ],
            ],

            // =============================== BUNGA (floral) ===============================
            'floral' => [
                'defaults' => ['dc' => '#c39a52', 'hf' => 'cormorant', 'nf' => 'great-vibes', 'frame' => 'floral', 'leaf' => '#7d9a7c', 'price' => 49, 'fx' => 'petals'],
                'items' => [
                    ['k' => 'kb-untaian-melur', 'n' => 'Untaian Melur', 'd' => 'Ivory jasmine garlands swaying across a soft green card.',
                        'deco' => 'garland', 'pal' => ['#3d5a40', '#7b8a78', '#b89a52', '#fbfcf7', '#2e3a2c'], 'bg' => ['#fdfefb', '#eef3e4', 160], 'c2' => '#f3e3c3',
                        'fxc' => '#efe3c6', 'rev' => 'envelope', 'cc' => '#3d5a40'],
                    ['k' => 'kb-kalung-mawar', 'n' => 'Kalung Mawar', 'd' => 'A blush rose wreath circling the couple\'s names.',
                        'deco' => 'wreath', 'pal' => ['#7d3448', '#a1808a', '#c29a50', '#fff8f8', '#47222d'], 'bg' => ['#fffafa', '#f8e3e6', 160], 'c2' => '#e59aac',
                        'fxc' => '#e8a0b2', 'rev' => 'zoom', 'nf' => 'pinyon-script'],
                    ['k' => 'kb-taman-kenanga', 'n' => 'Taman Kenanga', 'd' => 'Golden kenanga blossoms draped over a meadow-green card.',
                        'deco' => 'garland', 'pal' => ['#4c5a22', '#8a8a68', '#c29d3c', '#fdfdf3', '#353b1c'], 'bg' => ['#fefef7', '#f1f0d2', 165], 'c2' => '#e6d36a',
                        'fx' => 'leaves', 'fxc' => '#c9cf7a', 'rev' => 'curtain', 'cc' => '#6b7a2e', 'nf' => 'dancing-script'],
                    ['k' => 'kb-seri-cempaka', 'n' => 'Seri Cempaka', 'd' => 'Cream and gold full-floral corners, classic and warm.',
                        'deco' => 'floralCorners', 'pal' => ['#6e5326', '#98876a', '#c19b45', '#fffaf0', '#46381d'], 'bg' => ['#fffcf4', '#f6e9cc', 160],
                        'fxc' => '#efd8a0', 'rev' => 'envelope', 'cc' => '#6e5326', 'nf' => 'parisienne'],
                    ['k' => 'kb-dahlia-delima', 'n' => 'Dahlia Delima', 'd' => 'Deep pomegranate-red dahlia wreath behind a red curtain.',
                        'deco' => 'wreath', 'pal' => ['#8b1e2e', '#9c6a6e', '#c79a4a', '#fff6f4', '#4a1a20'], 'bg' => ['#fffaf8', '#f6dcd6', 160], 'c2' => '#c8384e',
                        'fxc' => '#d4566a', 'rev' => 'curtain', 'cc' => '#8b1e2e'],
                    ['k' => 'kb-orkid-senja', 'n' => 'Orkid Senja', 'd' => 'Violet orchid swags with butterflies at dusk.',
                        'deco' => 'garland', 'pal' => ['#5a2a6a', '#8d7499', '#c39a52', '#fcf7fd', '#3a1f45'], 'bg' => ['#fefaff', '#eedcf3', 160], 'c2' => '#b77ccc',
                        'fx' => 'butterflies', 'fxc' => '#c9a0db', 'den' => 7, 'rev' => 'envelope', 'cc' => '#5a2a6a', 'nf' => 'allura'],
                    ['k' => 'kb-teratai-suci', 'n' => 'Teratai Suci', 'd' => 'Lotus-pink wreath with rising bubbles, light and serene.',
                        'deco' => 'wreath', 'pal' => ['#7a3a52', '#9a8088', '#c3a058', '#fff9fa', '#43242f'], 'bg' => ['#fffbfc', '#f7e5ea', 160], 'c2' => '#f0a6bd',
                        'fx' => 'bubbles', 'fxc' => '#f3c2d0', 'rev' => 'zoom', 'nf' => 'sacramento'],
                    ['k' => 'kb-raya-jingga', 'n' => 'Raya Jingga', 'd' => 'Coral hibiscus garlands and a warm curtain reveal.',
                        'deco' => 'garland', 'pal' => ['#8f3b22', '#a07a68', '#c79a46', '#fff8f3', '#4a2618'], 'bg' => ['#fffaf6', '#fde0d0', 160], 'c2' => '#f2785a',
                        'fxc' => '#f39a80', 'rev' => 'curtain', 'cc' => '#8f3b22'],
                    ['k' => 'kb-lili-salju', 'n' => 'Lili Salju', 'd' => 'Silver-white lily wreath with a frosty shimmer.',
                        'deco' => 'wreath', 'dc' => '#9aa3ad', 'pal' => ['#3c4654', '#7e8794', '#9aa3ad', '#fbfcfd', '#2a313b'], 'bg' => ['#ffffff', '#eceff3', 170], 'c2' => '#cfd8e3',
                        'fx' => 'sparkles', 'fxc' => '#b8c2cf', 'rev' => 'zoom', 'nf' => 'pinyon-script'],
                    ['k' => 'kb-peoni-pagi', 'n' => 'Peoni Pagi', 'd' => 'Morning peony sprigs in each corner and a sakura fall.',
                        'deco' => 'cornerFloral', 'pal' => ['#8a3a5c', '#a3818f', '#c39a58', '#fff8fb', '#4b2333'], 'bg' => ['#fffbfd', '#f9e0ea', 160],
                        'fx' => 'sakura', 'fxc' => '#f1a7c3', 'rev' => 'envelope', 'cc' => '#8a3a5c', 'nf' => 'parisienne'],
                ],
            ],

            // =============================== KHAT / ISLAMIK ===============================
            'khat' => [
                'defaults' => ['hf' => 'marcellus', 'nf' => 'pinyon-script', 'frame' => 'corners', 'leaf' => '#86a07e', 'motion' => 'calm', 'price' => 59, 'fx' => 'dust'],
                'items' => [
                    ['k' => 'kb-mihrab-emas', 'n' => 'Mihrab Emas', 'd' => 'A carved golden archway with hanging lilac blossoms.',
                        'deco' => 'goldArch', 'dc' => '#c39a45', 'pal' => ['#5a4320', '#8d806c', '#c39a45', '#fdfaf3', '#3f3420'], 'bg' => ['#fffdf7', '#f2ead8', 170], 'c2' => '#c3a8d8',
                        'fx' => 'petals', 'fxc' => '#d9c6ea', 'rev' => 'zoom'],
                    ['k' => 'kb-zamrud-andalus', 'n' => 'Zamrud Andalus', 'd' => 'Deep emerald with gold star-tile lattice and a slow rosette.',
                        'deco' => 'islamicStar', 'dc' => '#d9b45a', 'pal' => ['#f3e2b0', '#cfe0d3', '#d9b45a', '#0d3b2e', '#eef5ef'], 'bg' => ['#0f4535', '#06261c', 160],
                        'panel' => 'rgba(5,30,22,0.5)', 'fxc' => '#e6c56c', 'rev' => 'door', 'cc' => '#0d3b2e', 'hf' => 'marcellus', 'nf' => 'great-vibes'],
                    ['k' => 'kb-nur-subuh', 'n' => 'Nur Subuh', 'd' => 'Dawn-blue geometric stars in silver, light and peaceful.',
                        'deco' => 'islamicStar', 'dc' => '#8fa6c2', 'pal' => ['#2f4a6a', '#74859a', '#9fb2c8', '#f6f9fc', '#26364a'], 'bg' => ['#fbfdff', '#e2ebf5', 170],
                        'fx' => 'sparkles', 'fxc' => '#b4c6dc', 'rev' => 'zoom', 'nf' => 'parisienne'],
                    ['k' => 'kb-qasr-nila', 'n' => 'Qasr Nila', 'd' => 'Midnight-blue palace arch with blue wisteria and fireflies.',
                        'deco' => 'goldArch', 'dc' => '#d6b25a', 'pal' => ['#f2dfae', '#c9d2e3', '#d6b25a', '#101f3d', '#eef1f8'], 'bg' => ['#162a52', '#0a1530', 165], 'c2' => '#9fb4e6',
                        'panel' => 'rgba(8,16,38,0.52)', 'fx' => 'fireflies', 'fxc' => '#f0cf7a', 'rev' => 'curtain', 'cc' => '#101f3d', 'hf' => 'marcellus'],
                    ['k' => 'kb-jubin-seville', 'n' => 'Jubin Seville', 'd' => 'Terracotta zellige border on a warm linen card.',
                        'deco' => 'moroccan', 'dc' => '#b5652e', 'pal' => ['#8a3c22', '#9c7c66', '#c08a3e', '#fdf6ee', '#4a2a1c'], 'bg' => ['#fffaf3', '#f5e1cc', 160],
                        'fxc' => '#d9a56a', 'rev' => 'door', 'cc' => '#8a3c22', 'nf' => 'great-vibes', 'tex' => 'linen'],
                    ['k' => 'kb-gerbang-kasih', 'n' => 'Gerbang Kasih', 'd' => 'Blush golden archway draped with pink blossoms.',
                        'deco' => 'goldArch', 'dc' => '#c49a50', 'pal' => ['#7a3a4a', '#9c8088', '#c49a50', '#fff9f8', '#45232c'], 'bg' => ['#fffbfa', '#f6e2e2', 170], 'c2' => '#f0a9c0',
                        'fx' => 'petals', 'fxc' => '#f1b3c6', 'rev' => 'zoom', 'hf' => 'cormorant'],
                    ['k' => 'kb-lentera-kasih', 'n' => 'Lentera Kasih', 'd' => 'Golden lanterns glowing over a deep maroon night.',
                        'deco' => 'lantern', 'dc' => '#e2b85c', 'pal' => ['#f4dfa8', '#dcc7b8', '#e2b85c', '#2a1414', '#f6eadb'], 'bg' => ['#3a1a18', '#160808', 160],
                        'panel' => 'rgba(26,10,8,0.5)', 'fx' => 'fireflies', 'fxc' => '#ffd27a', 'rev' => 'curtain', 'cc' => '#2a1414', 'hf' => 'marcellus', 'nf' => 'great-vibes'],
                    ['k' => 'kb-kubah-mutiara', 'n' => 'Kubah Mutiara', 'd' => 'Pearl-white arch with a double gold rule, refined and calm.',
                        'deco' => 'arch', 'dc' => '#b9a274', 'pal' => ['#4e4a42', '#8c877c', '#b9a274', '#fcfbf8', '#37342e'], 'bg' => ['#ffffff', '#efece4', 170],
                        'fxc' => '#d6c8a6', 'rev' => 'zoom', 'nf' => 'parisienne', 'frame' => 'double'],
                    ['k' => 'kb-sutera-hijau', 'n' => 'Sutera Hijau', 'd' => 'Soft sage silk with gold star tiles and a door reveal.',
                        'deco' => 'islamicStar', 'dc' => '#a88d4c', 'pal' => ['#3b5a48', '#7f9286', '#b79c58', '#f7faf7', '#2b3d32'], 'bg' => ['#fafdfa', '#e1ece4', 165],
                        'fx' => 'leaves', 'fxc' => '#a8c4b0', 'rev' => 'door', 'cc' => '#3b5a48', 'hf' => 'marcellus', 'nf' => 'allura'],
                    ['k' => 'kb-bintang-timur', 'n' => 'Bintang Timur', 'd' => 'Midnight star tiles in gold under a field of stars.',
                        'deco' => 'islamicStar', 'dc' => '#d4b066', 'pal' => ['#efe0b8', '#c7cde0', '#d4b066', '#0c1228', '#eceff8'], 'bg' => ['#141c3c', '#070b1c', 165],
                        'panel' => 'rgba(8,12,30,0.5)', 'fx' => 'stars', 'fxc' => '#f3dc9a', 'rev' => 'zoom', 'hf' => 'marcellus'],
                ],
            ],

            // =============================== TRADISIONAL (songket) ===============================
            'songket' => [
                'defaults' => ['deco' => 'songket', 'leaf' => '#6f8a5a', 'hf' => 'marcellus', 'nf' => 'great-vibes', 'frame' => 'corners', 'price' => 59, 'fx' => 'sparkles'],
                'items' => [
                    ['k' => 'kb-songket-diraja', 'n' => 'Songket Diraja', 'd' => 'Royal yellow with maroon-and-gold woven songket bands.',
                        'dc' => '#d9a93a', 'c2' => '#7a1f2a', 'pal' => ['#6a4a0e', '#8a7a52', '#c79a2e', '#fffbea', '#43320c'], 'bg' => ['#fffbe8', '#f8e7a8', 165],
                        'fxc' => '#e3b84a', 'rev' => 'curtain', 'cc' => '#7a1f2a'],
                    ['k' => 'kb-tenun-maroon', 'n' => 'Tenun Maroon', 'd' => 'Deep maroon weave with gilded diamond bands.',
                        'dc' => '#dcb153', 'c2' => '#2e070d', 'pal' => ['#f5dfa6', '#e0bfb0', '#dcb153', '#4a0f18', '#f8ebdc'], 'bg' => ['#5c121d', '#2e070d', 160],
                        'panel' => 'rgba(36,6,10,0.5)', 'fx' => 'dust', 'fxc' => '#e8c46a', 'rev' => 'door', 'cc' => '#4a0f18'],
                    ['k' => 'kb-pucuk-rebung', 'n' => 'Pucuk Rebung', 'd' => 'Emerald songket with bamboo-shoot teeth in gold.',
                        'dc' => '#d8b35a', 'c2' => '#062a1d', 'pal' => ['#f2e2ae', '#c8dccd', '#d8b35a', '#0b3a2a', '#eef6f0'], 'bg' => ['#0e4a35', '#052419', 160],
                        'panel' => 'rgba(4,28,19,0.5)', 'fxc' => '#e6c46a', 'rev' => 'curtain', 'cc' => '#0b3a2a'],
                    ['k' => 'kb-istana-nilam', 'n' => 'Istana Nilam', 'd' => 'Royal-blue palace archway hung with white jasmine.',
                        'deco' => 'goldArch', 'dc' => '#d8b45c', 'c2' => '#f4efe2', 'pal' => ['#f3e1ad', '#c6d0ea', '#d8b45c', '#0f2460', '#eef1fa'], 'bg' => ['#173380', '#0a1844', 160],
                        'panel' => 'rgba(8,18,52,0.5)', 'fx' => 'fireflies', 'fxc' => '#ffd97a', 'rev' => 'door', 'cc' => '#0f2460'],
                    ['k' => 'kb-singgahsana-emas', 'n' => 'Singgahsana Emas', 'd' => 'Cream dais with a golden arch and marigold drops.',
                        'deco' => 'goldArch', 'dc' => '#c3953a', 'c2' => '#d8a05a', 'pal' => ['#6e4a1e', '#9a8768', '#c3953a', '#fffaf0', '#44311a'], 'bg' => ['#fffcf3', '#f3e2bf', 170],
                        'fx' => 'petals', 'fxc' => '#e8b968', 'rev' => 'curtain', 'cc' => '#7a1f2a'],
                    ['k' => 'kb-tepak-sirih', 'n' => 'Tepak Sirih', 'd' => 'Forest-dark songket with ember glow, heritage and warm.',
                        'dc' => '#cfa64e', 'c2' => '#4a1a12', 'pal' => ['#f0dca6', '#d4c8a8', '#cfa64e', '#1f2a14', '#f2eedc'], 'bg' => ['#2b3a1c', '#11180a', 160],
                        'panel' => 'rgba(14,20,8,0.5)', 'fx' => 'embers', 'fxc' => '#f0a24a', 'den' => 10, 'rev' => 'door', 'cc' => '#1f2a14'],
                    ['k' => 'kb-bunga-manggar', 'n' => 'Bunga Manggar', 'd' => 'Festive red-gold songket with golden confetti.',
                        'dc' => '#d4a845', 'c2' => '#9e1f2a', 'pal' => ['#7a1f24', '#97786a', '#c9a040', '#fffaf2', '#47201f'], 'bg' => ['#fffcf5', '#f9e6cf', 160],
                        'fx' => 'confetti', 'fxc' => '#e0b44c', 'den' => 10, 'rev' => 'blinds', 'cc' => '#9e1f2a'],
                    ['k' => 'kb-kain-limar', 'n' => 'Kain Limar', 'd' => 'Royal purple weave threaded with gold.',
                        'dc' => '#d4ae58', 'c2' => '#1f0a2c', 'pal' => ['#f1deae', '#d6c4dc', '#d4ae58', '#2e1240', '#f3ecf6'], 'bg' => ['#3e1a56', '#1a0828', 160],
                        'panel' => 'rgba(24,8,34,0.5)', 'fxc' => '#ecc96e', 'rev' => 'curtain', 'cc' => '#2e1240'],
                    ['k' => 'kb-warisan-teratak', 'n' => 'Warisan Teratak', 'd' => 'Kampung-wood browns, linen texture and a songket trim.',
                        'dc' => '#c4954a', 'c2' => '#5a3a1e', 'pal' => ['#5a3a1e', '#8a7860', '#b88a3e', '#fbf5ea', '#3a2818'], 'bg' => ['#fdf8ee', '#ecdcc0', 160],
                        'fx' => 'leaves', 'fxc' => '#b8a070', 'rev' => 'door', 'cc' => '#5a3a1e', 'tex' => 'linen', 'hf' => 'marcellus'],
                    ['k' => 'kb-cindai-merah', 'n' => 'Cindai Merah', 'd' => 'Ceremonial crimson with gilded songket bands.',
                        'dc' => '#e2b558', 'c2' => '#4a060b', 'pal' => ['#f6e0a8', '#f0c4b6', '#e2b558', '#7a0e14', '#fbeedf'], 'bg' => ['#8e121a', '#4a060b', 160],
                        'panel' => 'rgba(48,6,10,0.5)', 'fx' => 'dust', 'fxc' => '#f0c96a', 'rev' => 'curtain', 'cc' => '#7a0e14'],
                ],
            ],

            // =============================== MEWAH (dark luxe) ===============================
            'luxe' => [
                'defaults' => ['hf' => 'marcellus', 'nf' => 'great-vibes', 'frame' => 'corners', 'leaf' => '#b49a5e', 'paint' => false, 'price' => 69, 'motion' => 'lively'],
                'items' => [
                    ['k' => 'kb-rama-rama-emas', 'n' => 'Rama-rama Emas', 'd' => 'Navy velvet, a fine gold ring and line-art butterflies.',
                        'deco' => 'goldRing', 'dc' => '#d6b25e', 'c2' => '#e9cf8a', 'pal' => ['#f2dfad', '#c8cfe0', '#d6b25e', '#1c2540', '#eef0f7'], 'bg' => ['#26314f', '#121a30', 160],
                        'panel' => 'rgba(14,20,38,0.5)', 'fx' => 'butterflies', 'fxc' => '#e6c77a', 'den' => 7, 'rev' => 'zoom'],
                    ['k' => 'kb-baldu-malam', 'n' => 'Baldu Malam', 'd' => 'Black velvet with hand-drawn gold roses.',
                        'deco' => 'lineFloral', 'dc' => '#cfa957', 'pal' => ['#ecd9a8', '#cfc7b8', '#cfa957', '#0e0d0c', '#f1ece2'], 'bg' => ['#1a1816', '#060505', 160],
                        'panel' => 'rgba(10,9,8,0.55)', 'fx' => 'sparkles', 'fxc' => '#e8c878', 'rev' => 'blinds', 'cc' => '#0e0d0c', 'hf' => 'italiana', 'nf' => 'pinyon-script'],
                    ['k' => 'kb-zamrud-mewah', 'n' => 'Zamrud Mewah', 'd' => 'Emerald with baroque gold scrolls in every corner.',
                        'deco' => 'baroque', 'dc' => '#d4b15c', 'pal' => ['#f0dfae', '#c9dccf', '#d4b15c', '#0c3326', '#edf5ef'], 'bg' => ['#114634', '#062019', 160],
                        'panel' => 'rgba(5,26,19,0.52)', 'fx' => 'dust', 'fxc' => '#e3c372', 'rev' => 'split', 'cc' => '#0c3326', 'nf' => 'parisienne'],
                    ['k' => 'kb-burgundi-emas', 'n' => 'Burgundi Emas', 'd' => 'Burgundy and gold with a rose-ringed monogram feel.',
                        'deco' => 'goldRing', 'dc' => '#dcb35e', 'c2' => '#f0c3cf', 'pal' => ['#f4dfb0', '#e6c2c4', '#dcb35e', '#3e0d1c', '#f8ecee'], 'bg' => ['#561228', '#26050f', 160],
                        'panel' => 'rgba(34,6,14,0.52)', 'fx' => 'petals', 'fxc' => '#d77a92', 'rev' => 'zoom'],
                    ['k' => 'kb-nilam-diraja', 'n' => 'Nilam Diraja', 'd' => 'Sapphire with gold line florals and soft bokeh.',
                        'deco' => 'lineFloral', 'dc' => '#d2b065', 'pal' => ['#efe0b6', '#c2cde6', '#d2b065', '#0d1d4a', '#edf1fa'], 'bg' => ['#142a68', '#081335', 160],
                        'panel' => 'rgba(8,16,44,0.52)', 'fx' => 'bokeh', 'fxc' => '#e8cf8a', 'rev' => 'blinds', 'cc' => '#0d1d4a', 'nf' => 'pinyon-script'],
                    ['k' => 'kb-arang-perak', 'n' => 'Arang Perak', 'd' => 'Charcoal and silver line florals with a light snowfall.',
                        'deco' => 'lineFloral', 'dc' => '#c3cad4', 'pal' => ['#e8ebef', '#b9bfc8', '#c3cad4', '#1d2126', '#eef0f3'], 'bg' => ['#2a2f36', '#111418', 160],
                        'panel' => 'rgba(14,16,20,0.55)', 'fx' => 'snow', 'fxc' => '#e6ebf2', 'den' => 10, 'rev' => 'split', 'cc' => '#1d2126', 'hf' => 'italiana', 'nf' => 'allura'],
                    ['k' => 'kb-kopi-emas', 'n' => 'Kopi Emas', 'd' => 'Espresso brown, baroque gold and a fine grain finish.',
                        'deco' => 'baroque', 'dc' => '#d1a85a', 'pal' => ['#f1dcae', '#d8c6b2', '#d1a85a', '#2a1a12', '#f4ebe2'], 'bg' => ['#3a2418', '#160c07', 160],
                        'panel' => 'rgba(22,12,7,0.52)', 'fx' => 'dust', 'fxc' => '#e2bf78', 'rev' => 'door', 'cc' => '#2a1a12', 'tex' => 'grain'],
                    ['k' => 'kb-ungu-diraja', 'n' => 'Ungu Diraja', 'd' => 'Imperial purple, a gold ring and lilac butterflies.',
                        'deco' => 'goldRing', 'dc' => '#d6b366', 'c2' => '#cdb4ee', 'pal' => ['#f1e0b4', '#d6c8e6', '#d6b366', '#24113e', '#f2edf8'], 'bg' => ['#341a5a', '#140828', 160],
                        'panel' => 'rgba(20,8,36,0.52)', 'fx' => 'butterflies', 'fxc' => '#d9c08a', 'den' => 7, 'rev' => 'zoom', 'nf' => 'pinyon-script'],
                    ['k' => 'kb-lumut-emas', 'n' => 'Lumut Emas', 'd' => 'Dark moss with gold botanicals and drifting fireflies.',
                        'deco' => 'lineFloral', 'dc' => '#cfae5c', 'pal' => ['#eee0b0', '#d2d6bc', '#cfae5c', '#1f2614', '#f0f1e6'], 'bg' => ['#2e3a1e', '#12170a', 160],
                        'panel' => 'rgba(16,20,8,0.52)', 'fx' => 'fireflies', 'fxc' => '#e9d27a', 'rev' => 'blinds', 'cc' => '#1f2614', 'hf' => 'marcellus', 'nf' => 'parisienne'],
                    ['k' => 'kb-lautan-dalam', 'n' => 'Lautan Dalam', 'd' => 'Deep-sea teal with a gold ring and rising bubbles.',
                        'deco' => 'goldRing', 'dc' => '#d4b264', 'c2' => '#9fd3d3', 'pal' => ['#eedfb2', '#bfdcdc', '#d4b264', '#0b2e33', '#ecf6f6'], 'bg' => ['#0f444b', '#05191c', 165],
                        'panel' => 'rgba(5,24,28,0.52)', 'fx' => 'bubbles', 'fxc' => '#bfe6e6', 'rev' => 'zoom', 'nf' => 'allura'],
                ],
            ],

            // =============================== MINIMALIS ===============================
            'minimal' => [
                'defaults' => ['hf' => 'italiana', 'frame' => 'none', 'motion' => 'calm', 'price' => 39, 'fx' => 'none', 'rev' => 'zoom'],
                'items' => [
                    ['k' => 'kb-putih-bersih', 'n' => 'Putih Bersih', 'd' => 'Pure white with a fine gold frame. Free.',
                        'deco' => 'goldFrame', 'dc' => '#b9975b', 'pal' => ['#2b2b2b', '#7a7a7a', '#b9975b', '#ffffff', '#2b2b2b'], 'bg' => '#ffffff',
                        'rev' => 'plain', 'nf' => 'italiana', 'price' => 0],
                    ['k' => 'kb-kertas-krim', 'n' => 'Kertas Krim', 'd' => 'Cream stationery paper with a double rule. Free.',
                        'deco' => 'none', 'dc' => '#a88d5e', 'pal' => ['#3e3428', '#857a6c', '#a88d5e', '#faf6ee', '#3e3428'], 'bg' => '#faf6ee',
                        'tex' => 'paper', 'frame' => 'double', 'hf' => 'cormorant', 'nf' => 'cormorant', 'price' => 0],
                    ['k' => 'kb-garis-monokrom', 'n' => 'Garis Monokrom', 'd' => 'Black-on-white, modern sans and a split reveal. Free.',
                        'deco' => 'none', 'dc' => '#111111', 'pal' => ['#111111', '#666666', '#111111', '#fafafa', '#1a1a1a'], 'bg' => '#fafafa',
                        'heading' => 'modern', 'hf' => 'jost', 'nf' => 'jost', 'frame' => 'double', 'rev' => 'split', 'cc' => '#111111', 'price' => 0],
                    ['k' => 'kb-sage-moden', 'n' => 'Sage Moden', 'd' => 'Muted sage with a slim leaf wreath.',
                        'deco' => 'wreath', 'dc' => '#8fa595', 'c2' => '#b5c7b9', 'pal' => ['#3d4f42', '#7d8a80', '#8fa595', '#f4f6f2', '#2d3830'], 'bg' => '#f4f6f2',
                        'fx' => 'leaves', 'fxc' => '#b5c7b9', 'den' => 6, 'hf' => 'jost', 'nf' => 'italiana'],
                    ['k' => 'kb-terakota-moden', 'n' => 'Terakota Moden', 'd' => 'Terracotta frame, clean sans and a script name.',
                        'deco' => 'goldFrame', 'dc' => '#c26a45', 'pal' => ['#9a4a2e', '#8a7268', '#c26a45', '#fbf3ee', '#4a2a20'], 'bg' => '#fbf3ee',
                        'hf' => 'raleway', 'nf' => 'great-vibes', 'frame' => 'corners'],
                    ['k' => 'kb-biru-kabus', 'n' => 'Biru Kabus', 'd' => 'Misty blue with a silver frame. Free.',
                        'deco' => 'goldFrame', 'dc' => '#8ea0b8', 'pal' => ['#2e3f55', '#7a8696', '#8ea0b8', '#f3f6f9', '#26313f'], 'bg' => ['#f7f9fb', '#e8edf3', 180],
                        'fx' => 'dust', 'fxc' => '#c5d0dc', 'den' => 6, 'rev' => 'plain', 'nf' => 'allura', 'price' => 0],
                    ['k' => 'kb-beige-elegan', 'n' => 'Beige Elegan', 'd' => 'Beige linen with a faint wreath and calligraphic names.',
                        'deco' => 'wreath', 'dc' => '#b59a74', 'c2' => '#d8c7ad', 'pal' => ['#5c4b3a', '#8f8273', '#b59a74', '#f7f2ea', '#3e342a'], 'bg' => '#f7f2ea',
                        'hf' => 'cormorant', 'nf' => 'pinyon-script', 'tex' => 'linen'],
                    ['k' => 'kb-malam-moden', 'n' => 'Malam Moden', 'd' => 'Matte black with a gold frame — modern evening.',
                        'deco' => 'goldFrame', 'dc' => '#c9a55a', 'pal' => ['#e9d4a0', '#bdb6a8', '#c9a55a', '#121212', '#efeae0'], 'bg' => '#121212',
                        'panel' => 'rgba(255,255,255,0.04)', 'rev' => 'blinds', 'cc' => '#121212', 'nf' => 'italiana', 'price' => 49],
                    ['k' => 'kb-blush-moden', 'n' => 'Blush Moden', 'd' => 'Soft blush, double rule and a light script. Free.',
                        'deco' => 'none', 'dc' => '#d4a2ad', 'pal' => ['#7a4652', '#9a8489', '#d4a2ad', '#fdf5f6', '#43282e'], 'bg' => '#fdf5f6',
                        'frame' => 'double', 'hf' => 'jost', 'nf' => 'sacramento', 'price' => 0],
                    ['k' => 'kb-zaitun-moden', 'n' => 'Zaitun Moden', 'd' => 'Olive tones with a fine wreath and falling leaves.',
                        'deco' => 'wreath', 'dc' => '#8a8a4a', 'c2' => '#b9b98a', 'pal' => ['#4a4a26', '#85856a', '#9a9a5a', '#f7f6ee', '#33331c'], 'bg' => '#f7f6ee',
                        'fx' => 'leaves', 'fxc' => '#b9b98a', 'den' => 6, 'hf' => 'raleway', 'nf' => 'parisienne'],
                ],
            ],

            // =============================== BOHO / RUSTIK ===============================
            'boho' => [
                'defaults' => ['hf' => 'marcellus', 'nf' => 'great-vibes', 'layers' => ['bouquetCorners'], 'leaf' => '#8c9a78', 'frame' => 'floral', 'price' => 49, 'fx' => 'feathers', 'tex' => 'paper'],
                'items' => [
                    ['k' => 'kb-pampas-senja', 'n' => 'Pampas Senja', 'd' => 'Terracotta dusk with swaying pampas plumes.',
                        'deco' => 'pampas', 'dc' => '#b87650', 'c2' => '#e6cfae', 'pal' => ['#8a4128', '#9a7d6c', '#c27a52', '#fbf1e8', '#4a2a1c'], 'bg' => ['#fdf6ef', '#f0d6c2', 165],
                        'fxc' => '#e3c9a8', 'rev' => 'envelope', 'cc' => '#8a4128'],
                    ['k' => 'kb-padang-ilalang', 'n' => 'Padang Ilalang', 'd' => 'Wheat-field neutrals with feathery grass.',
                        'deco' => 'pampas', 'dc' => '#b59661', 'c2' => '#ead9b4', 'pal' => ['#6b5230', '#8f8470', '#c0a06a', '#fbf7ef', '#43361f'], 'bg' => ['#fdfaf3', '#eee2c8', 165],
                        'fxc' => '#e6d4ae', 'rev' => 'zoom', 'nf' => 'sacramento', 'hf' => 'lora'],
                    ['k' => 'kb-kayu-putih', 'n' => 'Kayu Putih', 'd' => 'Eucalyptus branches hanging over a linen card.',
                        'deco' => 'eucalyptus', 'dc' => '#7f998a', 'c2' => '#9fb8a8', 'pal' => ['#3e5248', '#7c8a82', '#a8b8ac', '#f6f8f5', '#2b3830'], 'bg' => ['#f9fbf8', '#e4ece5', 165],
                        'fx' => 'leaves', 'fxc' => '#a9c0b1', 'rev' => 'zoom', 'tex' => 'linen'],
                    ['k' => 'kb-kraf-desa', 'n' => 'Kraf Desa', 'd' => 'Kraft-paper rustic with sage eucalyptus.',
                        'deco' => 'eucalyptus', 'dc' => '#6f7f66', 'c2' => '#8fa58f', 'pal' => ['#4a3a28', '#7d6e5a', '#8a7556', '#e9dcc5', '#3a2e20'], 'bg' => '#e6d7bc',
                        'fx' => 'leaves', 'fxc' => '#9fb09a', 'rev' => 'envelope', 'cc' => '#6f5a3e', 'nf' => 'dancing-script', 'hf' => 'lora'],
                    ['k' => 'kb-bata-merah', 'n' => 'Bata Merah', 'd' => 'Rust and clay with pampas and falling leaves.',
                        'deco' => 'pampas', 'dc' => '#a8502c', 'c2' => '#e9c7a6', 'pal' => ['#7f3220', '#94705e', '#b8562e', '#f9eee6', '#432016'], 'bg' => ['#fbf3ec', '#eccdb8', 165],
                        'fx' => 'leaves', 'fxc' => '#d99a74', 'rev' => 'zoom', 'tex' => 'linen'],
                    ['k' => 'kb-hutan-hujan', 'n' => 'Hutan Hujan', 'd' => 'Rainforest green with hanging leaves and soft rain.',
                        'deco' => 'eucalyptus', 'dc' => '#9fbf8a', 'c2' => '#6f9a7e', 'pal' => ['#e8eedc', '#c3d0bd', '#b9cc9a', '#16281e', '#eef3ea'], 'bg' => ['#1f3a2b', '#0b1a12', 165],
                        'panel' => 'rgba(10,22,15,0.5)', 'fx' => 'rain', 'fxc' => '#c4dccb', 'den' => 12, 'rev' => 'curtain', 'cc' => '#16281e', 'nf' => 'parisienne', 'tex' => 'none'],
                    ['k' => 'kb-kopi-susu', 'n' => 'Kopi Susu', 'd' => 'Latte neutrals, pampas and a letter-style envelope.',
                        'deco' => 'pampas', 'dc' => '#a5805e', 'c2' => '#dcc5aa', 'pal' => ['#5e4434', '#8f7c6e', '#b08a6a', '#f6efe8', '#3f2e24'], 'bg' => ['#f8f2eb', '#e6d5c4', 165],
                        'fxc' => '#d9c2a6', 'rev' => 'envelope', 'cc' => '#5e4434', 'nf' => 'sacramento', 'hf' => 'lora'],
                    ['k' => 'kb-padi-menguning', 'n' => 'Padi Menguning', 'd' => 'Golden paddy tones with swaying grass.',
                        'deco' => 'pampas', 'dc' => '#c0952e', 'c2' => '#ecd08a', 'pal' => ['#6e5212', '#8f8160', '#c99a2a', '#fdf8e8', '#45340c'], 'bg' => ['#fffbec', '#f3dfa0', 165],
                        'fx' => 'leaves', 'fxc' => '#e1c070', 'rev' => 'zoom', 'tex' => 'none'],
                    ['k' => 'kb-daun-pisang', 'n' => 'Daun Pisang', 'd' => 'Banana-leaf greens, tropical and breezy.',
                        'deco' => 'tropical', 'dc' => '#4f8a5e', 'pal' => ['#24503a', '#6f8a7a', '#5d9a6a', '#f4f9f4', '#1e3528'], 'bg' => ['#f7fbf7', '#d9eddd', 165],
                        'fx' => 'leaves', 'fxc' => '#8fc49c', 'rev' => 'zoom', 'nf' => 'dancing-script', 'hf' => 'lora', 'tex' => 'none'],
                    ['k' => 'kb-mauve-bohemia', 'n' => 'Mauve Bohemia', 'd' => 'Dusty mauve with cream pampas and feathers.',
                        'deco' => 'pampas', 'dc' => '#a8848f', 'c2' => '#e3cdbe', 'pal' => ['#6a4256', '#93808a', '#b88a9e', '#faf3f6', '#422a36'], 'bg' => ['#fcf7f9', '#ecdbe3', 165],
                        'fxc' => '#e0c8d0', 'rev' => 'envelope', 'cc' => '#6a4256', 'nf' => 'allura', 'tex' => 'linen'],
                ],
            ],

            // =============================== VINTAJ ===============================
            'vintage' => [
                'defaults' => ['hf' => 'playfair', 'nf' => 'pinyon-script', 'layers' => ['bouquetCorners'], 'leaf' => '#8a9478', 'frame' => 'floral', 'tex' => 'paper', 'price' => 49, 'fx' => 'dust', 'rev' => 'envelope', 'motion' => 'calm'],
                'items' => [
                    ['k' => 'kb-warkah-lama', 'n' => 'Warkah Lama', 'd' => 'An old letter: sepia paper, baroque scrolls, a wax-sealed envelope.',
                        'deco' => 'baroque', 'dc' => '#9a7240', 'pal' => ['#5a3e24', '#87735c', '#a07a46', '#f4ead8', '#3e2c1a'], 'bg' => ['#f7eedd', '#e6d2b0', 160],
                        'fxc' => '#c9a878', 'cc' => '#8a5a34', 'hf' => 'eb-garamond'],
                    ['k' => 'kb-renda-pusaka', 'n' => 'Renda Pusaka', 'd' => 'Heirloom ivory lace corners with soft petals.',
                        'deco' => 'lace', 'dc' => '#bba58a', 'pal' => ['#5c4a3c', '#8a7c6e', '#b8a284', '#fbf7f0', '#3e3228'], 'bg' => ['#fdfaf4', '#eee3d2', 160],
                        'fx' => 'petals', 'fxc' => '#e8dccb', 'nf' => 'great-vibes', 'hf' => 'libre-baskerville'],
                    ['k' => 'kb-merpati-pos', 'n' => 'Merpati Pos', 'd' => 'Postal blue and cream with an oval cartouche and feathers.',
                        'deco' => 'ovalFrame', 'dc' => '#a8893e', 'pal' => ['#2e4466', '#7a8494', '#a8893e', '#f7f1e3', '#25324a'], 'bg' => ['#f9f4e8', '#e9dfc8', 160],
                        'fx' => 'feathers', 'fxc' => '#e8e0d0', 'cc' => '#2e4466', 'nf' => 'parisienne'],
                    ['k' => 'kb-kenangan-sepia', 'n' => 'Kenangan Sepia', 'd' => 'Sepia photograph tones with baroque gold.',
                        'deco' => 'baroque', 'dc' => '#8f6a40', 'pal' => ['#4e3420', '#7f6a55', '#9a7448', '#efe3cf', '#35231a'], 'bg' => ['#f1e5d0', '#d9c3a0', 160],
                        'fxc' => '#bfa07a', 'rev' => 'zoom', 'nf' => 'allura', 'hf' => 'eb-garamond'],
                    ['k' => 'kb-teh-petang', 'n' => 'Teh Petang', 'd' => 'Afternoon-tea rose with lace and petals.',
                        'deco' => 'lace', 'dc' => '#bf9a8e', 'pal' => ['#6e3e48', '#937d80', '#c09a8a', '#fbf3f1', '#432a2e'], 'bg' => ['#fcf6f4', '#efdbd8', 160],
                        'fx' => 'petals', 'fxc' => '#e8c2bf', 'cc' => '#6e3e48'],
                    ['k' => 'kb-klasik-piano', 'n' => 'Klasik Piano', 'd' => 'Ivory and ink with baroque scrolls and drifting notes.',
                        'deco' => 'baroque', 'dc' => '#3a3a3a', 'pal' => ['#1e1e1e', '#5e5a54', '#8a7a5a', '#f6f1e7', '#1e1e1e'], 'bg' => '#f6f1e7',
                        'fx' => 'notes', 'fxc' => '#6a6a6a', 'den' => 8, 'rev' => 'blinds', 'cc' => '#1e1e1e', 'nf' => 'great-vibes'],
                    ['k' => 'kb-mawar-kering', 'n' => 'Mawar Kering', 'd' => 'Dried-rose mauve inside an oval frame.',
                        'deco' => 'ovalFrame', 'dc' => '#a87a86', 'pal' => ['#6a3a48', '#8f7a80', '#a87a86', '#f7f0ee', '#42262e'], 'bg' => ['#f9f3f1', '#e8d6d4', 160],
                        'fx' => 'petals', 'fxc' => '#c99aa6', 'cc' => '#6a3a48', 'nf' => 'allura', 'hf' => 'libre-baskerville'],
                    ['k' => 'kb-hijau-antik', 'n' => 'Hijau Antik', 'd' => 'Antique sage with brass baroque corners.',
                        'deco' => 'baroque', 'dc' => '#8a8a5e', 'pal' => ['#3c4a3a', '#7c857a', '#9a9670', '#f3f2e8', '#2c352a'], 'bg' => ['#f5f4ea', '#dfe0cc', 160],
                        'fx' => 'leaves', 'fxc' => '#b4b896', 'rev' => 'zoom', 'nf' => 'parisienne', 'hf' => 'eb-garamond'],
                    ['k' => 'kb-porselin-biru', 'n' => 'Porselin Biru', 'd' => 'Blue-and-white porcelain lace on crisp white.',
                        'deco' => 'lace', 'dc' => '#3d64a8', 'pal' => ['#1f3f7a', '#6a7c9c', '#3d64a8', '#fbfcff', '#1a2c50'], 'bg' => ['#ffffff', '#e6edf8', 170],
                        'fx' => 'none', 'cc' => '#1f3f7a', 'tex' => 'none'],
                    ['k' => 'kb-emas-lusuh', 'n' => 'Emas Lusuh', 'd' => 'Champagne gold, worn paper and baroque flourishes.',
                        'deco' => 'baroque', 'dc' => '#b09466', 'pal' => ['#5c4630', '#8c7c68', '#b09466', '#f6efe2', '#3c2e20'], 'bg' => ['#f8f2e6', '#e6d6bb', 160],
                        'fx' => 'sparkles', 'fxc' => '#d8c29a', 'nf' => 'great-vibes'],
                ],
            ],

            // =============================== PASTEL ===============================
            'pastel' => [
                'defaults' => ['hf' => 'lora', 'nf' => 'dancing-script', 'frame' => 'floral', 'leaf' => '#86a88e', 'price' => 39, 'motion' => 'lively'],
                'items' => [
                    ['k' => 'kb-gula-kapas', 'n' => 'Gula Kapas', 'd' => 'Cotton-candy pink and blue with heart vines. Free.',
                        'deco' => 'heartVine', 'dc' => '#e7a0c0', 'pal' => ['#7a4a6a', '#9a8898', '#e7a0c0', '#fdf6fb', '#45283c'], 'bg' => ['#fef7fc', '#e2ecfb', 160],
                        'fx' => 'hearts', 'fxc' => '#f3b6cf', 'rev' => 'box', 'cc' => '#e7a0c0', 'price' => 0],
                    ['k' => 'kb-pudina-segar', 'n' => 'Pudina Segar', 'd' => 'Mint with pink blossom garlands and bubbles.',
                        'deco' => 'garland', 'dc' => '#d4a65a', 'c2' => '#f7c8d4', 'pal' => ['#2f5a50', '#7a928c', '#8cc7b4', '#f3fbf8', '#23403a'], 'bg' => ['#f6fcfa', '#d8f0e8', 165],
                        'fx' => 'bubbles', 'fxc' => '#b8e6d8', 'rev' => 'zoom', 'nf' => 'sacramento'],
                    ['k' => 'kb-taman-lavender', 'n' => 'Taman Lavender', 'd' => 'Lavender wreath with butterflies.',
                        'deco' => 'wreath', 'dc' => '#a99bd0', 'c2' => '#b9a6e8', 'pal' => ['#4e3f78', '#8a83a0', '#b3a3dd', '#f8f6fd', '#342a52'], 'bg' => ['#faf8ff', '#e6e0f6', 165],
                        'fx' => 'butterflies', 'fxc' => '#c7b8ee', 'den' => 7, 'rev' => 'zoom', 'nf' => 'great-vibes', 'hf' => 'cormorant'],
                    ['k' => 'kb-pic-lembut', 'n' => 'Pic Lembut', 'd' => 'Soft peach blossom garland and an envelope. Free.',
                        'deco' => 'garland', 'dc' => '#d6a050', 'c2' => '#f6b49a', 'pal' => ['#8a4a36', '#a08478', '#f0a688', '#fff7f2', '#4a2a20'], 'bg' => ['#fff9f5', '#fde3d6', 165],
                        'fx' => 'petals', 'fxc' => '#f6c2ac', 'rev' => 'envelope', 'cc' => '#8a4a36', 'price' => 0],
                    ['k' => 'kb-langit-bayi', 'n' => 'Langit Bayi', 'd' => 'Baby-blue sky, a pale wreath and floating bubbles.',
                        'deco' => 'wreath', 'dc' => '#c9a65a', 'c2' => '#bcd6f2', 'pal' => ['#2e4f78', '#7d90a8', '#9ec2e6', '#f5f9fe', '#243a56'], 'bg' => ['#f8fbff', '#dceafa', 165],
                        'fx' => 'bubbles', 'fxc' => '#cfe2f6', 'rev' => 'zoom', 'nf' => 'sacramento'],
                    ['k' => 'kb-limau-kasturi', 'n' => 'Limau Kasturi', 'd' => 'Zesty lemon blossoms and sparkles. Free.',
                        'deco' => 'garland', 'dc' => '#b9a43a', 'c2' => '#f4e27a', 'pal' => ['#5e5a14', '#8c8a66', '#d6c64a', '#fffdf0', '#3e3c10'], 'bg' => ['#fffef6', '#f6f1bf', 165],
                        'fx' => 'sparkles', 'fxc' => '#ece07a', 'rev' => 'zoom', 'price' => 0],
                    ['k' => 'kb-bunga-kertas', 'n' => 'Bunga Kertas', 'd' => 'Bright bougainvillea garlands and a gift-box reveal.',
                        'deco' => 'garland', 'dc' => '#c99a4a', 'c2' => '#e85a9e', 'pal' => ['#8a1f5a', '#a07890', '#e04c94', '#fff6fa', '#4a1532'], 'bg' => ['#fff8fb', '#fbd8e8', 165],
                        'fx' => 'petals', 'fxc' => '#f08cbc', 'rev' => 'box', 'cc' => '#8a1f5a', 'nf' => 'great-vibes', 'hf' => 'cormorant'],
                    ['k' => 'kb-awan-merah-jambu', 'n' => 'Awan Merah Jambu', 'd' => 'Pink clouds, heart vines and floating hearts.',
                        'deco' => 'heartVine', 'dc' => '#ec92b2', 'pal' => ['#8a3a58', '#a38494', '#f2a3bf', '#fff6f9', '#4a2232'], 'bg' => ['#fff7fa', '#fbdbe7', 165],
                        'fx' => 'hearts', 'fxc' => '#f5b2c8', 'rev' => 'envelope', 'cc' => '#8a3a58', 'nf' => 'sacramento'],
                    ['k' => 'kb-taman-rama', 'n' => 'Taman Rama', 'd' => 'A garden of eucalyptus with pink butterflies.',
                        'deco' => 'eucalyptus', 'dc' => '#86a896', 'c2' => '#a6c8b4', 'pal' => ['#3a5a4a', '#7d9086', '#a6c8b4', '#f6fbf8', '#2a4035'], 'bg' => ['#f9fdfa', '#e2f2e8', 165],
                        'fx' => 'butterflies', 'fxc' => '#f0b6c8', 'den' => 7, 'rev' => 'zoom', 'hf' => 'cormorant'],
                    ['k' => 'kb-krim-strawberi', 'n' => 'Krim Strawberi', 'd' => 'Strawberry-cream wreath and a pink gift box.',
                        'deco' => 'wreath', 'dc' => '#d4a24e', 'c2' => '#ee8fa3', 'pal' => ['#8a2f40', '#a07c84', '#e88a9c', '#fff9f6', '#4a1c26'], 'bg' => ['#fffbf8', '#fce4e4', 165],
                        'fx' => 'hearts', 'fxc' => '#f4a9b8', 'rev' => 'box', 'cc' => '#e88a9c', 'nf' => 'great-vibes'],
                ],
            ],

            // =============================== CAKERAWALA (night sky) ===============================
            'celestial' => [
                'defaults' => ['hf' => 'marcellus', 'nf' => 'pinyon-script', 'frame' => 'corners', 'leaf' => '#b8a46a', 'paint' => false, 'price' => 59, 'motion' => 'lively', 'deco' => 'celestial'],
                'items' => [
                    ['k' => 'kb-sabit-purnama', 'n' => 'Sabit Purnama', 'd' => 'Navy night, crescent moon and twinkling stars.',
                        'dc' => '#d9b866', 'pal' => ['#f0e2b8', '#c4cbe0', '#d9b866', '#0f1530', '#ecf0f8'], 'bg' => ['#1a2350', '#070a1c', 165],
                        'panel' => 'rgba(8,10,28,0.5)', 'fx' => 'stars', 'fxc' => '#f4e2a6', 'rev' => 'zoom'],
                    ['k' => 'kb-bima-sakti', 'n' => 'Bima Sakti', 'd' => 'Violet galaxy with shooting meteors.',
                        'dc' => '#c6a8f0', 'pal' => ['#ece0f8', '#cdbfe2', '#c6a8f0', '#1a0f33', '#f1ecf9'], 'bg' => ['#2e1a5a', '#0c0620', 150],
                        'panel' => 'rgba(14,8,32,0.5)', 'fx' => 'meteors', 'fxc' => '#e8dcff', 'rev' => 'split', 'cc' => '#1a0f33', 'nf' => 'great-vibes', 'hf' => 'italiana'],
                    ['k' => 'kb-kunang-malam', 'n' => 'Kunang Malam', 'd' => 'Fireflies over dark leaves drawn in gold.',
                        'deco' => 'lineFloral', 'dc' => '#d8d27a', 'pal' => ['#eef0cc', '#c9d6c0', '#d8d27a', '#0d1f16', '#eef4ec'], 'bg' => ['#163324', '#06120b', 165],
                        'panel' => 'rgba(6,16,10,0.5)', 'fx' => 'fireflies', 'fxc' => '#f2ec8a', 'den' => 18, 'rev' => 'zoom', 'nf' => 'parisienne', 'hf' => 'marcellus'],
                    ['k' => 'kb-aurora-kasih', 'n' => 'Aurora Kasih', 'd' => 'Aurora teal-to-violet sky with a glowing ring.',
                        'deco' => 'goldRing', 'dc' => '#9fe0d6', 'c2' => '#c7b4f0', 'pal' => ['#f2f0ff', '#cfe6ea', '#9fe0d6', '#0e2233', '#eef6f8'], 'bg' => ['#0e3a48', '#2a1650', 150],
                        'panel' => 'rgba(10,16,32,0.45)', 'fx' => 'bokeh', 'fxc' => '#a8e8dc', 'rev' => 'zoom', 'nf' => 'allura', 'hf' => 'italiana'],
                    ['k' => 'kb-bintang-jatuh', 'n' => 'Bintang Jatuh', 'd' => 'Midnight sky with golden falling stars.',
                        'dc' => '#e0c47a', 'pal' => ['#f2e8c8', '#c2c8d8', '#e0c47a', '#0a0e1c', '#edf0f6'], 'bg' => ['#151b33', '#05070f', 170],
                        'panel' => 'rgba(6,8,18,0.52)', 'fx' => 'meteors', 'fxc' => '#ffe9a8', 'rev' => 'blinds', 'cc' => '#0a0e1c', 'nf' => 'great-vibes'],
                    ['k' => 'kb-gerhana-emas', 'n' => 'Gerhana Emas', 'd' => 'A golden eclipse ring on pure black.',
                        'deco' => 'goldRing', 'dc' => '#d8b058', 'c2' => '#f0d9a0', 'pal' => ['#f0d9a0', '#c8bfae', '#d8b058', '#0b0a08', '#efe9dd'], 'bg' => ['#1c1914', '#050504', 160],
                        'panel' => 'rgba(8,7,5,0.55)', 'fx' => 'sparkles', 'fxc' => '#eccd7e', 'rev' => 'zoom'],
                    ['k' => 'kb-langit-senja', 'n' => 'Langit Senja', 'd' => 'Sunset-to-dusk gradient with the first stars.',
                        'dc' => '#ffd39a', 'pal' => ['#fff1e0', '#f6d2c6', '#ffd39a', '#3a1f4a', '#fff4ec'], 'bg' => ['#e07a5a', '#3a1f5a', 175],
                        'panel' => 'rgba(40,18,50,0.42)', 'fx' => 'stars', 'fxc' => '#ffe4b8', 'rev' => 'zoom', 'nf' => 'great-vibes', 'hf' => 'marcellus'],
                    ['k' => 'kb-nebula-merah-jambu', 'n' => 'Nebula Merah Jambu', 'd' => 'Pink nebula glow with sparkles.',
                        'dc' => '#f6a8cc', 'pal' => ['#ffe6f2', '#e8c6da', '#f6a8cc', '#2a0f2a', '#fbeef6'], 'bg' => ['#4a1648', '#14051a', 155],
                        'panel' => 'rgba(30,8,30,0.48)', 'fx' => 'sparkles', 'fxc' => '#ffc2e0', 'rev' => 'split', 'cc' => '#2a0f2a', 'nf' => 'allura', 'hf' => 'italiana'],
                    ['k' => 'kb-malam-bersalji', 'n' => 'Malam Bersalji', 'd' => 'Snowy night with a silver leaf wreath.',
                        'deco' => 'wreath', 'dc' => '#dfe7f2', 'c2' => '#b8cbe2', 'pal' => ['#eef3fa', '#c4d0e0', '#cfd9e6', '#0f1d33', '#eef2f8'], 'bg' => ['#1a2c4a', '#081120', 165],
                        'panel' => 'rgba(8,16,30,0.5)', 'fx' => 'snow', 'fxc' => '#ffffff', 'rev' => 'zoom', 'nf' => 'parisienne'],
                    ['k' => 'kb-fajar-menyingsing', 'n' => 'Fajar Menyingsing', 'd' => 'First light: lilac-to-rose watercolour with gold veins.',
                        'deco' => 'inkWash', 'dc' => '#d2a85a', 'c2' => '#c9b6e6', 'pal' => ['#3a2a4a', '#7a6e86', '#d2a85a', '#f6eef4', '#2e2238'], 'bg' => ['#e9e4f6', '#fbe2e0', 175],
                        'fx' => 'bokeh', 'fxc' => '#f2c9d6', 'rev' => 'zoom', 'nf' => 'great-vibes', 'hf' => 'cormorant'],
                ],
            ],
        ];
    }
}
