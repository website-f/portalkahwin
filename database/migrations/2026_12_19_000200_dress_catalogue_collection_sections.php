<?php

use App\Models\Template;
use Database\Seeders\CatalogueCollectionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Dress the sections of the live "Rekaan Baharu" designs: each design gets its
 * own section kit (skin, headings, ornaments, countdown / calendar / programme
 * layouts, painted flower bands) and scroll entrance. Only the look (palette +
 * config) is replaced — name, price, status and the active flag stay exactly
 * as the admin has them.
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
