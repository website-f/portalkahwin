<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Template;
use App\Models\User;

class TemplateController extends Controller
{
    /**
     * Public catalog for the gallery — only approved, active designs.
     *
     * `usage_count` (incremented whenever a card is created from a design) and
     * `created_at` come along so the gallery's Popular / Latest tabs sort on real
     * data instead of guessing from the price tier.
     *
     * A signed-in buyer also gets every design they still hold an unspent credit
     * for, whatever its catalogue state. Otherwise a design that was deactivated,
     * archived or sent back to draft after they paid — or one outside their
     * `template_scope` — vanished from the card picker, and the credit they paid
     * for could never be used.
     */
    public function index()
    {
        $user = auth('sanctum')->user();
        // A signed-in user may be scoped to one kind (e.g. an events-only vendor);
        // guests and 'all' users see everything. `template_scope` is set by a
        // superadmin on the user-detail page.
        $scope = $user?->template_scope;
        $owned = $user instanceof User ? $user->ownedTemplates() : [];

        if (! $owned) {
            return Template::where('is_active', true)
                ->where('status', 'approved')
                ->when(in_array($scope, ['wedding', 'event'], true), fn ($q) => $q->where('kind', $scope))
                ->orderBy('sort_order')
                ->get();
        }

        return Template::withTrashed()
            ->where(fn ($q) => $q
                ->where(fn ($q) => $q
                    ->whereNull('deleted_at')
                    ->where('is_active', true)
                    ->where('status', 'approved')
                    ->when(in_array($scope, ['wedding', 'event'], true), fn ($q) => $q->where('kind', $scope)))
                ->orWhereIn('key', $owned))
            ->orderBy('sort_order')
            ->get();
    }

    /**
     * A single design. Public callers only ever see approved, active ones.
     *
     * Staff are exempt: an admin has to be able to open a *pending* submission
     * to judge it before deciding, and the preview page is the only place that
     * renders a design at full size. The route stays unauthenticated, so the
     * guard reads the optional bearer token rather than assuming a session.
     *
     * A buyer may also open a design they hold a credit for, or one their own
     * card was made from, even after it left the catalogue.
     */
    public function show(string $key)
    {
        $viewer = auth('sanctum')->user();

        if ($viewer instanceof User && ! $viewer->isAdmin()
            && (in_array($key, $viewer->ownedTemplates(), true)
                || $viewer->invitations()->where('template_key', $key)->exists())) {
            return Template::withTrashed()->where('key', $key)->firstOrFail();
        }

        return Template::where('key', $key)
            ->unless($viewer && $viewer->isAdmin(), fn ($q) => $q
                ->where('is_active', true)
                ->where('status', 'approved'))
            ->firstOrFail();
    }
}
