<?php

use App\Models\Template;
use Database\Seeders\CatalogueCollectionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Publish the "Koleksi Baharu" designs that the previous migration seeded into
 * the review queue. Only rows still awaiting review are touched, so a design an
 * admin already rejected (archived) or edited stays as it is.
 */
return new class extends Migration
{
    public function up(): void
    {
        Template::whereIn('key', (new CatalogueCollectionSeeder())->keys())
            ->where('status', 'review')
            ->update(['status' => 'approved', 'is_active' => true]);
    }

    public function down(): void
    {
        // Nothing to undo safely: approved designs may already be on customers' cards.
    }
};
