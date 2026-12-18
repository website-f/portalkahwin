<?php

use App\Models\Template;
use Database\Seeders\CatalogueCollectionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Upgrade the live "Koleksi Baharu" designs to the painted-flora art (bouquets,
 * cascades, crescents, mosque / kampung scenes, floral section frames, flying
 * butterflies). Only the look (palette + config) is replaced — name, price,
 * status and active flag are left exactly as the admin has them.
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach ((new CatalogueCollectionSeeder())->rows() as $row) {
            Template::withTrashed()->where('key', $row['key'])->update([
                'palette' => json_encode($row['palette']),
                'config' => json_encode($row['config']),
            ]);
        }
    }

    public function down(): void
    {
        // Visual upgrade only; nothing to roll back safely.
    }
};
