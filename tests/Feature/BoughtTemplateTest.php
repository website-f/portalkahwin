<?php

namespace Tests\Feature;

use App\Models\Invitation;
use App\Models\Payment;
use App\Models\Template;
use App\Models\User;
use App\Services\Hitpay\HitpayService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * "When I buy, sometimes the template I bought doesn't exist, and I can't change
 * some content or the design."
 *
 * Ownership, rendering and editing all hang off a design's `key`. These cover the
 * paths where a bought design went missing for its buyer: the catalogue hiding it
 * once it left the public list, the card pointing at a design the editor could no
 * longer resolve, a second charge for a design already bought, and one half-typed
 * row blocking every other edit on the card.
 */
class BoughtTemplateTest extends TestCase
{
    use RefreshDatabase;

    private function user(array $attrs = []): User
    {
        return User::factory()->create(array_merge(['role' => 'user', 'is_active' => true], $attrs));
    }

    private function design(string $key, array $attrs = []): Template
    {
        return Template::create(array_merge([
            'key' => $key, 'base_key' => 'custom', 'name' => ucfirst($key), 'category' => 'floral',
            'kind' => 'wedding', 'tier' => 'premium', 'price_myr' => 59, 'is_active' => true,
            'status' => 'approved', 'sort_order' => 1,
            'palette' => ['primary' => '#112233', 'accent' => '#c9a227', 'bg' => '#ffffff'],
            'config' => ['palette' => ['primary' => '#112233'], 'cover' => ['reveal' => 'curtain']],
        ], $attrs));
    }

    /** A settled template purchase — exactly what checkout()/settle() leave behind. */
    private function bought(User $user, string $key): Payment
    {
        return Payment::create([
            'user_id' => $user->id, 'purpose' => 'template', 'template_key' => $key,
            'reference' => 'TPL-'.uniqid(), 'amount_myr' => 59, 'status' => 'paid', 'paid_at' => now(),
            'meta' => ['template_keys' => [$key], 'template_names' => [ucfirst($key)]],
        ]);
    }

    private function card(User $user, string $key, array $attrs = []): Invitation
    {
        return Invitation::create(array_merge([
            'user_id' => $user->id, 'template_key' => $key, 'slug' => 'adam-hawa-'.uniqid(),
            'status' => 'draft', 'groom_name' => 'Adam', 'bride_name' => 'Hawa',
            'bismillah' => true, 'rsvp_enabled' => true,
        ], $attrs));
    }

    // ---- 1. The bought design must stay findable -------------------------------

    public function test_a_bought_design_stays_in_the_buyers_catalogue_after_it_is_deactivated(): void
    {
        $user = $this->user();
        $this->design('tb-rosa', ['is_active' => false, 'status' => 'draft']);
        $this->design('tb-gone');
        Template::where('key', 'tb-gone')->first()->delete(); // archived after purchase
        $this->design('tb-other', ['is_active' => false]);    // not bought: stays hidden
        $this->bought($user, 'tb-rosa');
        $this->bought($user, 'tb-gone');

        Sanctum::actingAs($user);
        $keys = collect($this->getJson('/api/templates')->assertOk()->json())->pluck('key');

        $this->assertTrue($keys->contains('tb-rosa'), 'A deactivated design the user paid for vanished from their picker.');
        $this->assertTrue($keys->contains('tb-gone'), 'An archived design the user paid for vanished from their picker.');
        $this->assertFalse($keys->contains('tb-other'));
    }

    public function test_a_bought_design_ignores_the_users_template_scope(): void
    {
        $user = $this->user(['template_scope' => 'event']);
        $this->design('tb-rosa');
        $this->bought($user, 'tb-rosa');

        Sanctum::actingAs($user);
        $keys = collect($this->getJson('/api/templates')->assertOk()->json())->pluck('key');

        $this->assertTrue($keys->contains('tb-rosa'));
    }

    public function test_guests_still_only_see_the_public_catalogue(): void
    {
        $this->design('tb-rosa');
        $this->design('tb-hidden', ['is_active' => false]);

        $keys = collect($this->getJson('/api/templates')->assertOk()->json())->pluck('key');

        $this->assertTrue($keys->contains('tb-rosa'));
        $this->assertFalse($keys->contains('tb-hidden'));
        $this->getJson('/api/templates/tb-hidden')->assertNotFound();
    }

    public function test_the_buyer_can_open_a_bought_design_that_left_the_catalogue(): void
    {
        $user = $this->user();
        $this->design('tb-rosa', ['is_active' => false]);
        $this->bought($user, 'tb-rosa');

        Sanctum::actingAs($user);
        $this->getJson('/api/templates/tb-rosa')->assertOk()->assertJsonPath('key', 'tb-rosa');
    }

    public function test_a_held_credit_still_creates_a_paid_card_from_a_deactivated_design(): void
    {
        $user = $this->user();
        $this->design('tb-rosa', ['is_active' => false]);
        $this->bought($user, 'tb-rosa');

        Sanctum::actingAs($user);
        $this->postJson('/api/invitations', ['template_key' => 'tb-rosa', 'groom_name' => 'Adam', 'bride_name' => 'Hawa'])
            ->assertCreated()
            ->assertJsonPath('is_paid', true);

        $this->assertSame([], $user->fresh()->ownedTemplates(), 'Creating the card should spend the credit.');
    }

    // ---- 1b. The card carries its own design so the editor never loses it -----

    public function test_the_editor_payload_carries_the_cards_design_even_after_it_is_archived(): void
    {
        $user = $this->user();
        $tpl = $this->design('tb-rosa');
        $inv = $this->card($user, 'tb-rosa', ['is_paid' => true]);
        $tpl->update(['is_active' => false]);
        $tpl->delete();

        Sanctum::actingAs($user);
        $this->getJson("/api/invitations/{$inv->id}")
            ->assertOk()
            ->assertJsonPath('template.key', 'tb-rosa')
            ->assertJsonPath('template.base_key', 'custom')
            ->assertJsonPath('template.config.cover.reveal', 'curtain');

        $this->getJson('/api/invitations')
            ->assertOk()
            ->assertJsonPath('0.template.key', 'tb-rosa');
    }

    public function test_the_public_card_still_renders_an_archived_design(): void
    {
        $user = $this->user();
        $tpl = $this->design('tb-rosa');
        $inv = $this->card($user, 'tb-rosa', ['is_paid' => true, 'status' => 'published']);
        $tpl->delete();

        // Before: the lookup skipped archived rows, so the card fell back to its raw
        // key (not a registry component → Floral) and lost the custom config.
        $this->getJson("/api/cards/{$inv->slug}")
            ->assertOk()
            ->assertJsonPath('templateKey', 'custom')
            ->assertJsonPath('data.templateConfig.cover.reveal', 'curtain');
    }

    // ---- 1c. Pay-to-publish after buying --------------------------------------

    public function test_publishing_a_trial_card_spends_an_existing_credit_instead_of_charging_again(): void
    {
        $user = $this->user();
        $this->design('tb-rosa');
        $inv = $this->card($user, 'tb-rosa', ['is_trial' => true, 'status' => 'published']);
        $this->bought($user, 'tb-rosa'); // bought from the cart AFTER making the trial card

        $this->mock(HitpayService::class, fn ($m) => $m->shouldNotReceive('createPaymentRequest'));

        Sanctum::actingAs($user);
        $this->postJson('/api/billing/publish-card', ['invitation_id' => $inv->id])
            ->assertOk()
            ->assertJsonPath('paid', true);

        $inv->refresh();
        $this->assertTrue($inv->is_paid);
        $this->assertFalse($inv->is_trial);
        $this->assertSame(1, Payment::count(), 'The host was billed twice for one design.');
        $this->assertSame(0, $user->fresh()->availableTemplateCredits('tb-rosa'));
    }

    public function test_a_premium_plan_publishes_a_trial_card_without_charging(): void
    {
        $user = $this->user(['plan' => 'premium', 'plan_expires_at' => now()->addMonth()]);
        $this->design('tb-rosa');
        $inv = $this->card($user, 'tb-rosa', ['is_trial' => true, 'status' => 'published']);

        $this->mock(HitpayService::class, fn ($m) => $m->shouldNotReceive('createPaymentRequest'));

        Sanctum::actingAs($user);
        $this->postJson('/api/billing/publish-card', ['invitation_id' => $inv->id])->assertOk()->assertJsonPath('paid', true);

        $this->assertFalse($inv->fresh()->is_trial);
        $this->assertSame(0, Payment::count());
    }

    public function test_an_archived_premium_design_is_not_published_for_free(): void
    {
        $user = $this->user();
        $tpl = $this->design('tb-rosa');
        $inv = $this->card($user, 'tb-rosa', ['is_trial' => true, 'status' => 'published']);
        $tpl->delete();

        $this->mock(HitpayService::class, function ($m) {
            $m->shouldReceive('isConfigured')->andReturn(true);
            $m->shouldReceive('createPaymentRequest')->once()->andReturn(['id' => 'req_1', 'url' => 'https://pay.test/req_1']);
        });

        Sanctum::actingAs($user);
        $this->postJson('/api/billing/publish-card', ['invitation_id' => $inv->id])
            ->assertOk()
            ->assertJsonPath('url', 'https://pay.test/req_1');

        $this->assertFalse($inv->fresh()->is_paid);
        $this->assertSame('59.00', (string) Payment::first()->amount_myr);
    }

    public function test_a_card_whose_design_row_is_gone_is_refused_not_published_free(): void
    {
        $user = $this->user();
        $inv = $this->card($user, 'no-such-design', ['is_trial' => true, 'status' => 'published']);

        Sanctum::actingAs($user);
        $this->postJson('/api/billing/publish-card', ['invitation_id' => $inv->id])->assertStatus(422);

        $this->assertFalse($inv->fresh()->is_paid);
    }

    public function test_settling_twice_runs_the_paid_side_effects_once(): void
    {
        $user = $this->user();
        $this->design('tb-rosa');
        $voucher = \App\Models\Voucher::create(['code' => 'RAYA10', 'kind' => 'percent', 'value' => 10, 'max_uses' => 10, 'is_active' => true]);
        $payment = Payment::create([
            'user_id' => $user->id, 'purpose' => 'template', 'template_key' => 'tb-rosa',
            'reference' => 'TPL-RACE', 'bill_code' => 'req_race', 'amount_myr' => 53.1, 'status' => 'pending',
            'meta' => ['template_keys' => ['tb-rosa'], 'voucher_code' => 'RAYA10'],
        ]);

        $this->mock(HitpayService::class, fn ($m) => $m->shouldReceive('paymentRequestStatus')->andReturn('paid'));

        // The webhook and the return page each hold a stale copy read while it was
        // still pending — the race that used to redeem the voucher twice.
        $controller = app(\App\Http\Controllers\Api\PaymentController::class);
        $settle = (new \ReflectionClass($controller))->getMethod('settle');
        $stale1 = Payment::find($payment->id);
        $stale2 = Payment::find($payment->id);

        $this->assertSame('paid', $settle->invoke($controller, $stale1));
        $this->assertSame('paid', $settle->invoke($controller, $stale2));

        $this->assertSame(1, (int) $voucher->fresh()->used_count);
        $this->assertSame(['tb-rosa'], $user->fresh()->ownedTemplates());
    }

    // ---- 2. Content edits must not be blocked by a half-filled row -------------

    public function test_an_empty_wishlist_row_no_longer_blocks_the_rest_of_the_save(): void
    {
        $user = $this->user();
        $this->design('tb-rosa');
        $inv = $this->card($user, 'tb-rosa', ['is_paid' => true]);

        Sanctum::actingAs($user);
        // What the editor autosaves right after "Add gift" / "Add custom field".
        $payload = array_merge($inv->fresh()->toArray(), [
            'background' => true,
            'venue_name' => 'Dewan Seri Melati',
            'wishlist' => [['title' => 'Periuk nasi'], ['title' => '']],
            'custom_fields' => [['label' => '', 'value' => '']],
        ]);

        $this->putJson("/api/invitations/{$inv->id}", $payload)->assertOk();

        $inv->refresh();
        $this->assertSame('Dewan Seri Melati', $inv->venue_name);
        $this->assertSame([['title' => 'Periuk nasi']], $inv->wishlist);
        $this->assertSame([], $inv->custom_fields);
    }

    // ---- 3. The design key is what everything points at ------------------------

    public function test_an_admin_cannot_rename_the_key_of_a_design_in_use(): void
    {
        $admin = $this->user(['role' => 'admin']);
        $buyer = $this->user();
        $tpl = $this->design('tb-rosa');
        $this->bought($buyer, 'tb-rosa');

        Sanctum::actingAs($admin);
        $this->putJson("/api/admin/templates/{$tpl->id}", [
            'key' => 'tb-rosa-2', 'name' => 'Rosa', 'category' => 'floral', 'tier' => 'premium', 'price_myr' => 59,
        ])->assertStatus(422)->assertJsonValidationErrors('key');

        $this->assertSame('tb-rosa', $tpl->fresh()->key);
        $this->assertSame(['tb-rosa'], $buyer->fresh()->ownedTemplates());
    }

    public function test_an_unused_design_can_still_be_renamed(): void
    {
        $admin = $this->user(['role' => 'admin']);
        $tpl = $this->design('tb-new');

        Sanctum::actingAs($admin);
        $this->putJson("/api/admin/templates/{$tpl->id}", [
            'key' => 'tb-new-2', 'name' => 'New', 'category' => 'floral', 'tier' => 'premium', 'price_myr' => 59,
        ])->assertOk();

        $this->assertSame('tb-new-2', $tpl->fresh()->key);
    }
}
