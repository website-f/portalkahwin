<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\PurchaseReceipt;
use App\Models\Invitation;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\Template;
use App\Models\User;
use App\Models\Voucher;
use App\Services\Hitpay\HitpayService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class PaymentController extends Controller
{
    public function __construct(private HitpayService $hitpay) {}

    /** Standard "gateway not set up" response — HITPAY_API_KEY missing from .env. */
    private function notConfiguredResponse()
    {
        return response()->json([
            'message' => 'Gerbang pembayaran HitPay belum dikonfigurasi. Sila tetapkan HITPAY_API_KEY dalam .env.',
            'configured' => false,
        ], 422);
    }

    /** 403 for a self-serve vendor that hasn't subscribed to a plan yet. */
    private function restrictedVendorResponse()
    {
        return response()->json([
            'message' => 'Sila langgan pelan terlebih dahulu untuk membeli rekaan atau menerbitkan kad.',
            'requires_subscription' => true,
        ], 403);
    }

    /**
     * Create a HitPay payment request for a pending payment row and store the
     * returned request id (on `bill_code`) so status checks + the webhook can
     * resolve it later. Returns the checkout url to redirect the payer to.
     */
    private function startCheckout(Payment $payment, string $name, string $description, User $user): array
    {
        $ref = (string) $payment->reference;
        $req = $this->hitpay->createPaymentRequest([
            'name' => $name,
            'description' => $description,
            'amountMyr' => (float) $payment->amount_myr,
            'ref' => $ref,
            'returnUrl' => config('app.url').'/panel/checkout/return?ref='.urlencode($ref),
            'webhookUrl' => config('app.url').'/api/billing/webhook',
            'payerName' => $user->name,
            'payerEmail' => $user->email,
            'payerPhone' => $user->phone ?? '',
        ]);
        $payment->update(['bill_code' => $req['id']]);

        return ['url' => $req['url'], 'billCode' => $req['id']];
    }

    /**
     * Is paid checkout switched on for this user's role?
     *
     * Superadmin can close payments per role from Settings -> Features (e.g. while
     * a gateway is misbehaving, or when a role is meant to settle by bank transfer
     * and voucher only). Enforced here rather than in the UI so hiding a button is
     * never the only thing standing between a user and a charge.
     */
    private function paymentsOpenFor(?User $user): bool
    {
        $role = $user?->role ?? 'user';
        $key = match ($role) {
            'vendor' => 'payment_enabled_vendor',
            'affiliate' => 'payment_enabled_affiliate',
            default => 'payment_enabled_user',
        };

        // Absent setting means "on" — payments should not silently stop working
        // just because an admin has never opened the toggles page.
        return Setting::get($key, 'true') !== 'false';
    }

    private function paymentsClosedResponse()
    {
        return response()->json([
            'message' => 'Pembayaran dalam talian ditutup buat sementara waktu untuk akaun anda. Sila hubungi kami untuk pembayaran melalui pindahan bank atau kod baucar.',
            'payments_disabled' => true,
        ], 403);
    }

    /** Start a premium subscription purchase — returns the HitPay checkout URL. */
    public function subscribe(Request $request)
    {
        $user = $request->user();

        if (! $this->paymentsOpenFor($user)) {
            return $this->paymentsClosedResponse();
        }

        if (! $this->hitpay->isConfigured()) {
            return $this->notConfiguredResponse();
        }

        $amount = (float) Setting::get('premium_price_myr', config('services.hitpay.premium_price_myr', 59));
        $ref = 'SUB-'.Str::upper(Str::random(10));

        $payment = Payment::create([
            'user_id' => $user->id,
            'purpose' => 'subscription',
            'reference' => $ref,
            'amount_myr' => $amount,
            'status' => 'pending',
        ]);

        try {
            $out = $this->startCheckout($payment, 'PortalKahwin Premium', 'Langganan Premium PortalKahwin', $user);
        } catch (\Throwable $e) {
            $payment->update(['status' => 'failed', 'meta' => ['error' => $e->getMessage()]]);

            return response()->json(['message' => 'Bil pembayaran belum berjaya dicipta.'], 502);
        }

        return response()->json($out);
    }

    /**
     * Buy a PACKAGE (subscription plan or add-on) — pay once for a dated
     * entitlement. Free packages grant instantly; paid ones go through HitPay and
     * are granted in settle() on payment. Any role may buy a package aimed at it.
     */
    public function packageCheckout(Request $request, \App\Models\Package $package)
    {
        $user = $request->user();

        if (! $package->is_active || ! $package->allowsRole($user->role)) {
            return response()->json(['message' => 'Pakej ini tidak tersedia untuk akaun anda.'], 422);
        }

        $amount = round((float) $package->price_myr, 2);

        // Free package → grant immediately, no gateway hop. Still recorded as a paid
        // (RM0) payment so it shows in the buyer's history and triggers a confirmation.
        if ($amount <= 0) {
            $paid = Payment::create([
                'user_id' => $user->id,
                'purpose' => 'package',
                'reference' => 'PKG-'.Str::upper(Str::random(10)),
                'amount_myr' => 0,
                'status' => 'paid',
                'paid_at' => now(),
                'meta' => ['package_id' => $package->id, 'package_name' => $package->name, 'kind' => $package->kind],
            ]);
            $ent = \App\Models\Entitlement::grantFromPackage($user, $package, $paid->id);
            if ($ent->kind === 'plan') {
                $user->update([
                    'plan' => 'premium',
                    'plan_expires_at' => $ent->expires_at ?? now()->addMonths(Setting::premiumDurationMonths()),
                ]);
            }
            $this->notifyPurchase($paid->fresh());

            return response()->json(['granted' => true, 'entitlement' => $ent]);
        }

        if (! $this->paymentsOpenFor($user)) {
            return $this->paymentsClosedResponse();
        }
        if (! $this->hitpay->isConfigured()) {
            return $this->notConfiguredResponse();
        }

        $payment = Payment::create([
            'user_id' => $user->id,
            'purpose' => 'package',
            'reference' => 'PKG-'.Str::upper(Str::random(10)),
            'amount_myr' => $amount,
            'status' => 'pending',
            'meta' => ['package_id' => $package->id, 'package_name' => $package->name, 'kind' => $package->kind],
        ]);

        try {
            $out = $this->startCheckout($payment, $package->name, 'Pakej: '.$package->name, $user);
        } catch (\Throwable $e) {
            $payment->update(['status' => 'failed', 'meta' => array_merge((array) $payment->meta, ['error' => $e->getMessage()])]);

            return response()->json(['message' => 'Bil pembayaran belum berjaya dicipta.'], 502);
        }

        return response()->json($out);
    }

    /**
     * Checkout for one or more templates chosen in the cart. Bills the SUM of the
     * premium designs' prices in a single HitPay payment request; on payment the user owns
     * every design in the order (ownership is derived from the paid payment's
     * `meta.template_keys`) plus premium features. Frozen from a confirmed cart.
     */
    public function checkout(Request $request)
    {
        $user = $request->user();

        $data = $request->validate([
            'template_keys' => ['required', 'array', 'min:1'],
            'template_keys.*' => ['string', 'exists:templates,key'],
            'voucher_code' => ['nullable', 'string'],
        ]);

        // A self-serve vendor must subscribe to a plan before buying designs.
        if ($user->isRestrictedVendor()) {
            return $this->restrictedVendorResponse();
        }
        if (! $this->paymentsOpenFor($user)) {
            return $this->paymentsClosedResponse();
        }

        // Only premium designs need paying for; free ones are already usable.
        $templates = Template::whereIn('key', $data['template_keys'])->where('tier', 'premium')->get();

        if ($templates->isEmpty()) {
            return response()->json(['message' => 'Tiada rekaan berbayar dalam troli.'], 422);
        }

        $keys = $templates->pluck('key')->values()->all();
        $names = $templates->pluck('name')->values()->all();
        // Charge the effective (discounted) price per design, never the original.
        $basePrice = (float) $templates->sum(fn ($t) => $t->effectivePrice());
        $amount = $basePrice;

        // Resolve an optional admin-issued voucher (applied to the whole order). The
        // frontend already validated the code, so a non-redeemable one here is simply
        // ignored — we bill the full price rather than erroring.
        $voucher = Voucher::redeemableFor($data['voucher_code'] ?? null, $user);
        if ($voucher) {
            $amount = $voucher->apply($basePrice);
        }

        $meta = ['template_keys' => $keys, 'template_names' => $names];
        if ($voucher) {
            $meta['voucher_code'] = $voucher->code;
        }

        // A voucher that fully covers the order settles it instantly — no gateway hop.
        // Ownership of every design is derived from this paid payment's meta.
        if ($voucher && $amount <= 0) {
            $ref = 'TPL-'.Str::upper(Str::random(10));

            $paid = Payment::create([
                'user_id' => $user->id,
                'purpose' => 'template',
                'template_key' => $keys[0] ?? null,
                'reference' => $ref,
                'amount_myr' => 0,
                'status' => 'paid',
                'paid_at' => now(),
                'meta' => array_merge($meta, ['voucher_settled' => true]),
            ]);

            $voucher->increment('used_count');
            $voucher->recordRedemption($user->id);
            $this->notifyPurchase($paid->fresh());

            return response()->json(['paid' => true]);
        }

        if (! $this->hitpay->isConfigured()) {
            return $this->notConfiguredResponse();
        }

        $ref = 'TPL-'.Str::upper(Str::random(10));

        $payment = Payment::create([
            'user_id' => $user->id,
            'purpose' => 'template',
            'template_key' => $keys[0] ?? null,  // representative; the full list lives in meta
            'reference' => $ref,
            'amount_myr' => $amount,
            'status' => 'pending',
            'meta' => $meta,
        ]);

        try {
            $out = $this->startCheckout(
                $payment,
                count($keys) === 1 ? Str::limit('Rekaan '.$names[0], 30, '') : 'Rekaan PortalKahwin ('.count($keys).')',
                'Rekaan Premium: '.implode(', ', $names),
                $user,
            );
        } catch (\Throwable $e) {
            $payment->update(['status' => 'failed', 'meta' => array_merge($meta, ['error' => $e->getMessage()])]);

            return response()->json(['message' => 'Bil pembayaran belum berjaya dicipta.'], 502);
        }

        return response()->json($out);
    }

    /**
     * Pay to publish a specific TRIAL card (Logic 2). Bills the card's design price
     * and, on payment, flips the card to paid + published (watermark removed). The
     * paid payment also becomes the credit that backs this card, so the consumable
     * maths stays balanced (one credit bought, one spent).
     */
    public function publishCard(Request $request)
    {
        $user = $request->user();
        if ($user->isRestrictedVendor()) {
            return $this->restrictedVendorResponse();
        }
        $data = $request->validate([
            'invitation_id' => ['required', 'string', 'exists:invitations,id'],
            'voucher_code' => ['nullable', 'string'],
        ]);

        $invitation = Invitation::where('id', $data['invitation_id'])->where('user_id', $user->id)->first();
        abort_unless($invitation, 404);

        if ($invitation->is_paid) {
            return response()->json(['paid' => true]);
        }

        // withTrashed: a design archived after the card was made is still the design
        // being published, at its own price — not a "missing" (and so free) one.
        $template = Template::withTrashed()->where('key', $invitation->template_key)->first();

        // No design row at all: there is nothing to price, and publishing it for free
        // would hand out a card whose design cannot even render. Refuse plainly.
        if (! $template) {
            return response()->json(['message' => 'Rekaan kad ini tidak lagi tersedia. Sila hubungi kami.'], 422);
        }

        // A free design carries no charge — just take it out of trial and publish it.
        if ($template->tier !== 'premium') {
            $this->markCardPublished($invitation);

            return response()->json(['paid' => true]);
        }

        // A premium plan already covers every design (see User::ownsTemplate) — publish
        // the card the way store() would have made it, without consuming a credit.
        if ($user->isPremium()) {
            $invitation->update([
                'is_trial' => false,
                'status' => 'published',
                'published_at' => $invitation->published_at ?? now(),
            ]);

            return response()->json(['paid' => true]);
        }

        // The host already bought this design (e.g. from the cart) and holds an unspent
        // credit: spend it on this card instead of charging a second time. Marking the
        // card paid is what consumes the credit (User::consumedTemplateTally).
        if ($user->availableTemplateCredits($template->key) > 0) {
            $this->markCardPublished($invitation);

            return response()->json(['paid' => true, 'credit_used' => true]);
        }

        $basePrice = $template->effectivePrice();
        $amount = $basePrice;

        // Same rules as the cart checkout (case, role, once per user).
        $voucher = Voucher::redeemableFor($data['voucher_code'] ?? null, $user);
        if ($voucher) {
            $amount = $voucher->apply($basePrice);
        }

        $meta = [
            'template_keys' => [$template->key],
            'template_names' => [$template->name],
            'invitation_id' => $invitation->id,
        ];
        if ($voucher) {
            $meta['voucher_code'] = $voucher->code;
        }

        // Full-value voucher settles instantly — publish now, no gateway hop.
        if ($voucher && $amount <= 0) {
            $paid = Payment::create([
                'user_id' => $user->id,
                'purpose' => 'template',
                'template_key' => $template->key,
                'reference' => 'PUB-'.Str::upper(Str::random(10)),
                'amount_myr' => 0,
                'status' => 'paid',
                'paid_at' => now(),
                'meta' => array_merge($meta, ['voucher_settled' => true]),
            ]);
            $voucher->increment('used_count');
            $voucher->recordRedemption($user->id);
            $this->markCardPublished($invitation);
            $this->notifyPurchase($paid->fresh());

            return response()->json(['paid' => true]);
        }

        if (! $this->hitpay->isConfigured()) {
            return $this->notConfiguredResponse();
        }

        $ref = 'PUB-'.Str::upper(Str::random(10));
        $payment = Payment::create([
            'user_id' => $user->id,
            'purpose' => 'template',
            'template_key' => $template->key,
            'reference' => $ref,
            'amount_myr' => $amount,
            'status' => 'pending',
            'meta' => $meta,
        ]);

        try {
            $out = $this->startCheckout(
                $payment,
                Str::limit('Terbit '.$template->name, 30, ''),
                'Terbitkan kad · '.$template->name,
                $user,
            );
        } catch (\Throwable $e) {
            $payment->update(['status' => 'failed', 'meta' => array_merge($meta, ['error' => $e->getMessage()])]);

            return response()->json(['message' => 'Bil pembayaran belum berjaya dicipta.'], 502);
        }

        return response()->json($out);
    }

    /** Flip a trial card to a fully paid, published card (watermark removed). */
    private function markCardPublished(Invitation $invitation): void
    {
        $invitation->update([
            'is_trial' => false,
            'is_paid' => true,
            'status' => 'published',
            'published_at' => $invitation->published_at ?? now(),
        ]);
    }

    /**
     * Server-to-server webhook from HitPay (source of truth).
     *
     * HitPay signs the classic payment-request callback with the API-key salt in an
     * `hmac` field; we verify it before trusting anything, then settle by the
     * reference_number we set at checkout.
     */
    public function webhook(Request $request)
    {
        $params = $request->all();
        if (! $this->hitpay->verifyWebhook($params)) {
            return response('invalid signature', 400);
        }

        $ref = $request->input('reference_number');
        $payment = $ref ? Payment::where('reference', $ref)->first() : null;
        if ($payment) {
            $this->settle($payment);
        }

        return response('OK');
    }

    /** Browser-return verification triggered by the SPA checkout/return page. */
    public function verify(Request $request)
    {
        $ref = $request->input('reference');
        $payment = $ref
            ? Payment::where('reference', $ref)->where('user_id', $request->user()->id)->first()
            : null;

        if (! $payment) {
            return response()->json(['status' => 'unknown'], 404);
        }

        $status = $this->settle($payment);

        return response()->json([
            'status' => $status,
            'plan' => $request->user()?->fresh()->plan,
            // Purpose-aware fields so the return screen shows the right wording
            // (a plan subscription must not say "your design + table management").
            'purpose' => $payment->purpose,                                   // subscription | package | template
            'kind' => $payment->meta['kind'] ?? null,                         // package: plan | addon
            'item' => $payment->meta['package_name']
                ?? ($payment->meta['template_names'][0] ?? null),             // display name
        ]);
    }

    /** Idempotently confirm a payment request with HitPay and grant entitlement if paid. */
    private function settle(Payment $payment): string
    {
        if ($payment->status === 'paid') {
            return 'paid';
        }

        $status = $this->hitpay->paymentRequestStatus((string) $payment->bill_code);

        if ($status === 'paid') {
            // The webhook and the browser's return-page verify routinely arrive at the
            // same moment. Claim the pending→paid transition atomically so exactly one
            // of them runs the side effects below (voucher redemption, card publish,
            // receipt email); the loser just reports the payment as paid.
            $claimed = Payment::whereKey($payment->getKey())
                ->where('status', '!=', 'paid')
                ->update(['status' => 'paid', 'paid_at' => now()]);
            $payment->refresh();
            if ($claimed === 0) {
                return 'paid';
            }
            // A template purchase grants ownership of THAT design only (derived from the
            // paid payment row) + premium features. A subscription upgrades the whole plan.
            if ($payment->purpose === 'subscription' && $payment->user) {
                $payment->user->update([
                    'plan' => 'premium',
                    'plan_expires_at' => now()->addMonths(Setting::premiumDurationMonths()),
                ]);
            }
            // A package purchase grants a dated entitlement (plan or add-on). A PLAN
            // package also lifts the account to premium for the entitlement's window.
            if ($payment->purpose === 'package' && $payment->user) {
                $pkg = ($payment->meta['package_id'] ?? null)
                    ? \App\Models\Package::find($payment->meta['package_id']) : null;
                if ($pkg) {
                    $ent = \App\Models\Entitlement::grantFromPackage($payment->user, $pkg, $payment->id);
                    if ($ent->kind === 'plan') {
                        $payment->user->update([
                            'plan' => 'premium',
                            'plan_expires_at' => $ent->expires_at ?? now()->addMonths(Setting::premiumDurationMonths()),
                        ]);
                    }
                }
            }
            // Redeem a partially-discounting voucher exactly once. This block only runs on
            // the pending→paid transition (the method returns early if already paid), so the
            // used_count is never double-incremented.
            $voucherCode = $payment->meta['voucher_code'] ?? null;
            if ($payment->purpose === 'template' && $voucherCode) {
                $v = Voucher::where('code', $voucherCode)->first();
                if ($v) {
                    $v->increment('used_count');
                    if ($payment->user_id) {
                        $v->recordRedemption($payment->user_id);
                    }
                }
            }

            // Pay-to-publish: a template payment tied to a specific trial card flips
            // that card to paid + published once the money settles.
            $invId = $payment->meta['invitation_id'] ?? null;
            if ($payment->purpose === 'template' && $invId) {
                $inv = Invitation::where('id', $invId)->first();
                if ($inv) {
                    $this->markCardPublished($inv);
                }
            }

            // Purchase confirmation + receipt (fresh so meta/paid_at are current).
            $this->notifyPurchase($payment->fresh());
        } elseif ($status === 'failed') {
            $payment->update(['status' => 'failed']);
        }

        return $status;
    }

    /** Email the buyer a purchase confirmation + receipt. Never let mail break checkout. */
    private function notifyPurchase(Payment $payment): void
    {
        $email = $payment->user?->email;
        if (! $email) {
            return;
        }
        try {
            Mail::to($email)->send(new PurchaseReceipt($payment));
        } catch (\Throwable $e) {
            Log::warning('PurchaseReceipt email failed', ['payment' => $payment->id, 'error' => $e->getMessage()]);
        }
    }

    /**
     * Owner clears a stuck PENDING purchase so they can buy again. We re-check with
     * HitPay first — if the money actually went through we settle it as paid rather
     * than cancel. Only a genuinely-unpaid pending row is marked failed, which stops
     * it lingering as "pending" and lets the host re-purchase cleanly.
     */
    public function cancelPending(Request $request, Payment $payment)
    {
        abort_unless($payment->user_id === $request->user()->id, 403, 'Bukan pesanan anda.');

        if ($payment->status === 'pending') {
            // Never cancel a payment that actually succeeded — verify with HitPay first.
            try {
                $this->settle($payment);
            } catch (\Throwable $e) {
                // Unreachable/unknown at HitPay — treat as unresolved and cancel below.
            }
            $payment->refresh();
        }

        if ($payment->status === 'paid') {
            return response()->json(['status' => 'paid']);
        }

        if ($payment->status !== 'failed') {
            $payment->update(['status' => 'failed']);
        }

        return response()->json(['status' => 'failed']);
    }
}
