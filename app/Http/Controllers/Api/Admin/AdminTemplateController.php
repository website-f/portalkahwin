<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Invitation;
use App\Models\Payment;
use App\Models\Template;
use App\Support\ThumbnailStore;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminTemplateController extends Controller
{
    public function index()
    {
        return Template::orderBy('sort_order')->get();
    }

    /** One design, for the full-page editor (includes drafts / inactive). */
    public function show(Template $template)
    {
        return response()->json($template);
    }

    /**
     * Clone a design in place, PRESERVING its kind — an event copy stays an event
     * (base_key='eventposter' + its theme config), a custom copy keeps its config.
     * Used for event + custom copies; a wedding built-in is instead converted to a
     * no-code custom design on the client (builtinToConfig). New unique key, draft.
     */
    public function duplicate(Template $template)
    {
        $slug = \Illuminate\Support\Str::slug($template->name ?: 'rekaan');
        $key = 'copy-'.$slug.'-'.\Illuminate\Support\Str::lower(\Illuminate\Support\Str::random(4));
        while (Template::withTrashed()->where('key', $key)->exists()) {
            $key = 'copy-'.$slug.'-'.\Illuminate\Support\Str::lower(\Illuminate\Support\Str::random(4));
        }

        $copy = $template->replicate(['usage_count', 'thumbnail', 'deleted_at', 'created_at', 'updated_at']);
        $copy->key = $key;
        $copy->name = \Illuminate\Support\Str::limit($template->name.' (Copy)', 120, '');
        $copy->is_active = false;
        $copy->status = 'draft';
        $copy->usage_count = 0;
        $copy->thumbnail = null;
        $copy->submitted_by = auth()->id();
        $copy->save();

        return response()->json($copy, 201);
    }

    public function store(Request $request)
    {
        $data = $this->validateData($request);
        $template = Template::create($data);

        return response()->json($template, 201);
    }

    public function update(Request $request, Template $template)
    {
        $data = $this->validateData($request, $template->id);

        // The key is what cards (invitations.template_key) and purchases
        // (payments.template_key / meta.template_keys) point at. Renaming a design
        // that is already in use would orphan both: its cards fall back to another
        // design and its buyers lose the credit they paid for.
        if ($data['key'] !== $template->key && $this->keyInUse($template->key)) {
            return response()->json([
                'message' => 'Kunci rekaan ini sudah digunakan oleh kad atau pembelian dan tidak boleh ditukar.',
                'errors' => ['key' => ['Kunci rekaan tidak boleh ditukar selepas digunakan.']],
            ], 422);
        }

        $template->update($data);

        return response()->json($template);
    }

    public function destroy(Template $template)
    {
        $template->delete();

        return response()->json(['ok' => true]);
    }

    /**
     * Decide on designs waiting in the "Koleksi Baharu" review queue.
     * approve → live in the catalogue (approved + active); reject → archived
     * (restorable from the archive). Only rows still in `review` are touched.
     */
    public function reviewDecision(Request $request)
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['string'],
            'action' => ['required', 'in:approve,reject'],
        ]);

        $query = Template::whereIn('id', $data['ids'])->where('status', 'review');
        if ($data['action'] === 'approve') {
            $count = $query->update(['status' => 'approved', 'is_active' => true]);
        } else {
            $count = 0;
            foreach ($query->get() as $t) {
                $t->delete();
                $count++;
            }
        }

        return response()->json(['ok' => true, 'count' => $count]);
    }

    /** Archived designs, newest first. */
    public function archived()
    {
        return Template::onlyTrashed()->orderByDesc('deleted_at')->get();
    }

    public function restore(string $id)
    {
        $template = Template::onlyTrashed()->findOrFail($id);
        $template->restore();

        return response()->json($template);
    }

    /**
     * Erase a design for good.
     *
     * Refused while any card still renders it: those cards would lose their
     * design with no way to get it back, which is not a trade an admin should be
     * able to make by accident.
     */
    public function forceDestroy(string $id)
    {
        $template = Template::onlyTrashed()->findOrFail($id);

        $inUse = Invitation::where('template_key', $template->key)->count();
        abort_if($inUse > 0, 422, "Rekaan ini masih digunakan oleh {$inUse} kad. Padam atau tukar kad tersebut dahulu.");

        ThumbnailStore::forget($template->thumbnail);
        $template->forceDelete();

        return response()->json(['ok' => true]);
    }

    /** Is any card or template purchase tied to this design key? */
    private function keyInUse(string $key): bool
    {
        if (Invitation::where('template_key', $key)->exists()) {
            return true;
        }

        return Payment::where('purpose', 'template')
            ->get(['template_key', 'meta'])
            ->contains(fn (Payment $p) => $p->template_key === $key
                || in_array($key, (array) ($p->meta['template_keys'] ?? []), true));
    }

    private function validateData(Request $request, ?string $ignoreId = null): array
    {
        return $request->validate([
            'key' => ['required', 'string', 'max:60', Rule::unique('templates', 'key')->ignore($ignoreId)],
            'name' => ['required', 'string', 'max:120'],
            'category' => ['required', 'string', 'max:40'],
            'languages' => ['nullable', 'array'],
            'languages.*' => ['in:bm,en,zh'],
            'description' => ['nullable', 'string', 'max:500'],
            'thumbnail' => ['nullable', 'string', 'max:300'],
            'tier' => ['required', 'in:free,premium'],
            'price_myr' => ['required', 'numeric', 'min:0'],
            // Optional sale price. Kept independent of price_myr; the model decides
            // whether it actually applies (must be lower than the original).
            'discount_price_myr' => ['nullable', 'numeric', 'min:0'],
            'palette' => ['nullable', 'array'],
            'is_active' => ['boolean'],
            'sort_order' => ['integer'],
        ]);
    }

    /**
     * Store a browser-captured cover for this design.
     *
     * The capture happens client-side against the real template component, so a
     * card's cover always matches what a guest actually sees — including for a
     * contributed design, whose look exists only in its saved config.
     */
    public function thumbnail(Request $request, Template $template)
    {
        // Route is already behind the admin middleware group.

        $data = $request->validate([
            'image' => ['required', 'string'],
        ]);

        try {
            $path = ThumbnailStore::put($data['image'], $template->key);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        // Drop the previous capture so regenerating does not pile up files.
        ThumbnailStore::forget($template->thumbnail);
        $template->update(['thumbnail' => $path]);

        return response()->json(['thumbnail' => $path]);
    }
}
