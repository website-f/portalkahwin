<?php

use App\Models\Template;
use Database\Seeders\CatalogueCollectionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Adds the 100-design "Koleksi Baharu" collection for admin review. Rows land as
 * status `review` + inactive (never shown to customers until approved). The spec
 * lives in CatalogueCollectionSeeder; it is insert-only, so this never overwrites
 * a design an admin has already approved or edited.
 */
return new class extends Migration
{
    public function up(): void
    {
        (new CatalogueCollectionSeeder())->run();
    }

    public function down(): void
    {
        // Only remove designs still awaiting review — an approved one may already
        // be on customers' cards.
        Template::withTrashed()
            ->whereIn('key', (new CatalogueCollectionSeeder())->keys())
            ->where('status', 'review')
            ->forceDelete();
    }
};
