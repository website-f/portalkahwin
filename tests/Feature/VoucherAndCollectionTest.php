<?php

namespace Tests\Feature;

use App\Models\Invitation;
use App\Models\Payment;
use App\Models\Template;
use App\Models\User;
use App\Models\Voucher;
use Database\Seeders\CatalogueCollectionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Two things from the same batch:
 *  - a voucher typed in the "Sahkan Pembayaran" (pay-to-publish) dialog must be
 *    honoured with the same rules as the cart checkout (any letter case, role
 *    scope, once-per-user);
 *  - the 100-design "Koleksi Baharu" is published by migrate; the admin review
 *    queue (approve / reject) still works for anything put back into review.
 */
class VoucherAndCollectionTest extends TestCase
{
    use RefreshDatabase;

    private function user(array $attrs = []): User
    {
        return User::factory()->create(array_merge(['role' => 'user', 'is_active' => true], $attrs));
    }

    private function trialCard(User $user, string $key): Invitation
    {
        Template::create([
            'key' => $key, 'base_key' => 'custom', 'name' => 'Rosa', 'category' => 'floral', 'kind' => 'wedding',
            'tier' => 'premium', 'price_myr' => 59, 'is_active' => true, 'status' => 'approved', 'sort_order' => 1,
            'palette' => ['primary' => '#112233'], 'config' => ['palette' => ['primary' => '#112233']],
        ]);

        return Invitation::create([
            'user_id' => $user->id, 'template_key' => $key, 'slug' => 'adam-hawa-'.uniqid(), 'status' => 'draft',
            'groom_name' => 'Adam', 'bride_name' => 'Hawa', 'is_trial' => true, 'is_paid' => false,
        ]);
    }

    // ---- Voucher in the publish dialog -----------------------------------------

    public function test_a_full_voucher_in_any_letter_case_publishes_the_card_without_a_charge(): void
    {
        $user = $this->user();
        $card = $this->trialCard($user, 'vt-rosa');
        Voucher::create(['code' => 'KAHWIN100', 'kind' => 'full', 'value' => 0, 'is_active' => true, 'used_count' => 0]);

        Sanctum::actingAs($user);
        $this->postJson('/api/billing/publish-card', ['invitation_id' => $card->id, 'voucher_code' => 'kahwin100'])
            ->assertOk()->assertJson(['paid' => true]);

        $this->assertTrue((bool) $card->fresh()->is_paid);
        $this->assertSame(1, Voucher::where('code', 'KAHWIN100')->value('used_count'));
        $this->assertSame(1, Payment::where('user_id', $user->id)->where('amount_myr', 0)->where('status', 'paid')->count());
    }

    public function test_a_role_scoped_voucher_is_not_honoured_for_another_role(): void
    {
        $user = $this->user();
        $card = $this->trialCard($user, 'vt-scope');
        Voucher::create(['code' => 'VENDORONLY', 'kind' => 'full', 'value' => 0, 'is_active' => true, 'used_count' => 0, 'roles' => ['vendor']]);

        Sanctum::actingAs($user);
        // Not honoured → the request falls through to the gateway (unconfigured in tests) instead of publishing free.
        $this->postJson('/api/billing/publish-card', ['invitation_id' => $card->id, 'voucher_code' => 'VENDORONLY']);

        $this->assertFalse((bool) $card->fresh()->is_paid);
        $this->assertSame(0, Voucher::where('code', 'VENDORONLY')->value('used_count'));
    }

    public function test_redeemable_for_matches_codes_case_insensitively_and_respects_once_per_user(): void
    {
        $user = $this->user();
        $v = Voucher::create(['code' => 'Raya10', 'kind' => 'percent', 'value' => 10, 'is_active' => true, 'used_count' => 0, 'once_per_user' => true]);

        $this->assertSame($v->id, Voucher::redeemableFor('RAYA10', $user)?->id);
        $this->assertNull(Voucher::redeemableFor('', $user));
        $this->assertNull(Voucher::redeemableFor('nope', $user));

        $v->recordRedemption($user->id);
        $this->assertNull(Voucher::redeemableFor('raya10', $user), 'A once-per-user code was accepted twice.');
    }

    // ---- Koleksi Baharu ---------------------------------------------------------

    public function test_the_new_collection_has_100_unique_designs_published_by_migrate(): void
    {
        $rows = (new CatalogueCollectionSeeder())->rows();
        $this->assertCount(100, $rows);
        $this->assertCount(100, array_unique(array_column($rows, 'key')));
        $this->assertCount(100, array_unique(array_column($rows, 'name')));

        // The migrations have already inserted and published them.
        $this->assertSame(100, Template::where('key', 'like', 'kb-%')->where('status', 'approved')->where('is_active', true)->count());
        $keys = collect($this->getJson('/api/templates')->assertOk()->json())->pluck('key');
        $this->assertTrue($keys->contains('kb-senja-jingga'));
    }

    public function test_every_collection_design_has_its_own_look_and_its_assets_exist(): void
    {
        $signatures = [];
        foreach ((new CatalogueCollectionSeeder())->rows() as $row) {
            $c = $row['config'];
            $deco = $c['decoration'];
            $signatures[] = json_encode([
                $c['coverLayout'] ?? 'classic', $c['background']['image'] ?? $c['background']['color'] ?? '',
                $deco['art'] ?? '', $deco['style'], $deco['layers'] ?? [],
            ]);

            // Painted backdrops ship in public/pk-assets/bg.
            if (($c['background']['type'] ?? '') === 'image') {
                $this->assertFileExists(public_path(ltrim($c['background']['image'], '/')), $row['key']);
            }
            // Any watercolour-flower ornament or frame points at a shipped flower set.
            $styles = array_merge([$deco['style']], $deco['layers'] ?? []);
            $usesArt = ($c['sectionFrame'] ?? '') === 'art' || count(array_filter($styles, fn ($s) => str_starts_with($s, 'art'))) > 0;
            if ($usesArt) {
                $this->assertNotEmpty($deco['art'] ?? null, $row['key']);
                foreach (['corner', 'cascade', 'wreath', 'sprig', 'border'] as $piece) {
                    $this->assertFileExists(public_path("pk-assets/flora/sets/{$deco['art']}/{$piece}.webp"), $row['key']);
                }
            }
        }
        $this->assertCount(100, array_unique($signatures), 'two designs share the same layout + backdrop + flowers + ornaments');

        // The restyle migration has applied the looks to the live rows.
        $live = Template::where('key', 'kb-awan-lavender')->first();
        $this->assertSame('envelope', $live->config['coverLayout'] ?? null);
        // ...and the section-dressing migration their section kits.
        $this->assertSame('scallop', $live->config['kit']['skin'] ?? null);
    }

    public function test_every_collection_design_dresses_its_sections_its_own_way(): void
    {
        // Mirrors the unions in resources/js/templates/customConfig.ts (SectionKit).
        $allowed = [
            'skin' => ['paper', 'arch', 'mihrab', 'torn', 'framed', 'scallop', 'veil', 'letter'],
            'head' => ['classic', 'script', 'flank', 'medallion', 'ribbon', 'khat'],
            'orn' => ['diamond', 'flourish', 'sprig', 'dots', 'star', 'vine', 'heart'],
            'count' => ['boxes', 'circles', 'inline', 'tiles', 'arches'],
            'date' => ['calendar', 'stack', 'plain'],
            'prog' => ['timeline', 'table', 'icons'],
            'couple' => ['stacked', 'monogram', 'split'],
            'interlude' => ['border', 'cascade', 'sprigs', 'none'],
            'fx' => ['rise', 'bloom', 'curtain', 'iris', 'unfold', 'sweep', 'focus', 'drop', 'tilt', 'none'],
        ];
        $kits = [];
        foreach ((new CatalogueCollectionSeeder())->rows() as $row) {
            $kit = $row['config']['kit'] ?? null;
            $this->assertIsArray($kit, $row['key'].' has no section kit');
            foreach ($allowed as $field => $values) {
                $this->assertContains($kit[$field] ?? null, $values, "{$row['key']}: kit.{$field}");
            }
            $this->assertIsBool($kit['scatter']);
            $this->assertIsBool($kit['words']);
            // Flower bands, sprig ornaments and corner sprigs need a flower set.
            if ($kit['interlude'] !== 'none' || $kit['orn'] === 'sprig' || $kit['scatter']) {
                $this->assertNotEmpty($row['config']['decoration']['art'] ?? null, $row['key']);
            }
            $kits[] = json_encode($kit);
        }
        $this->assertCount(100, array_unique($kits), 'two designs dress their sections identically');
        // Real variety, not a handful of looks repeated.
        foreach (['skin', 'head', 'fx'] as $field) {
            $used = array_unique(array_map(fn ($k) => json_decode($k, true)[$field], $kits));
            $this->assertCount(count($allowed[$field]) - ($field === 'fx' ? 1 : 0), $used, "every {$field} is used");
        }
    }

    /** Put a design back into the review queue (as it was before auto-approve). */
    private function toReview(string $key): string
    {
        Template::where('key', $key)->update(['status' => 'review', 'is_active' => false]);

        return Template::where('key', $key)->value('id');
    }

    public function test_review_designs_are_hidden_from_customers_until_approved(): void
    {
        $this->toReview('kb-senja-jingga');
        $keys = collect($this->getJson('/api/templates')->assertOk()->json())->pluck('key');
        $this->assertFalse($keys->contains('kb-senja-jingga'));
        $this->getJson('/api/templates/kb-senja-jingga')->assertNotFound();

        $admin = $this->user(['role' => 'admin']);
        $id = Template::where('key', 'kb-senja-jingga')->value('id');
        Sanctum::actingAs($admin);
        $this->postJson('/api/admin/templates/review-decision', ['ids' => [$id], 'action' => 'approve'])->assertOk()->assertJson(['count' => 1]);

        $t = Template::where('key', 'kb-senja-jingga')->first();
        $this->assertSame('approved', $t->status);
        $this->assertTrue((bool) $t->is_active);
    }

    public function test_rejecting_a_review_design_archives_it_and_reseeding_does_not_bring_it_back(): void
    {
        $admin = $this->user(['role' => 'admin']);
        $id = $this->toReview('kb-pampas-senja');
        Sanctum::actingAs($admin);
        $this->postJson('/api/admin/templates/review-decision', ['ids' => [$id], 'action' => 'reject'])->assertOk();

        $this->assertNull(Template::where('key', 'kb-pampas-senja')->first());
        $this->assertNotNull(Template::onlyTrashed()->where('key', 'kb-pampas-senja')->first());

        // Insert-only seeder: an admin's decision survives a re-run.
        (new CatalogueCollectionSeeder())->run();
        $this->assertNull(Template::where('key', 'kb-pampas-senja')->first());
    }

    public function test_only_admins_can_decide_on_the_review_queue(): void
    {
        $id = $this->toReview('kb-mihrab-emas');
        Sanctum::actingAs($this->user());
        $this->postJson('/api/admin/templates/review-decision', ['ids' => [$id], 'action' => 'approve'])->assertForbidden();
        $this->assertSame('review', Template::where('key', 'kb-mihrab-emas')->value('status'));
    }
}
