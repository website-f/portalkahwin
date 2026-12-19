<?php

use App\Models\Template;
use Database\Seeders\CatalogueCollectionSeeder;
use Illuminate\Database\Migrations\Migration;

/**
 * Restyle the live "Rekaan Baharu" designs: every design now has its own cover
 * layout (card / arch / oval / frame / envelope / top), a painted backdrop,
 * a watercolour flower set and floating section cards. Only the look (palette
 * + config) is replaced — name, price, status and the active flag stay exactly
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
