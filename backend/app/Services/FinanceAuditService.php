<?php

namespace App\Services;

use App\Models\FinanceAuditLog;
use App\Models\User;

/**
 * Pencatat jejak audit untuk perubahan data keuangan.
 */
class FinanceAuditService
{
    /**
     * @param  array<string, mixed>|null  $before
     * @param  array<string, mixed>|null  $after
     */
    public function log(
        string $action,
        string $description,
        ?User $user = null,
        ?string $entityType = null,
        ?string $entityId = null,
        ?float $amount = null,
        ?array $before = null,
        ?array $after = null,
    ): FinanceAuditLog {
        return FinanceAuditLog::create([
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId,
            'description' => $description,
            'amount' => $amount !== null ? round($amount, 2) : null,
            'before' => $before,
            'after' => $after,
            'user_id' => $user ? (string) $user->_id : null,
            'user_name' => $user?->name,
            'user_role' => $user?->role,
        ]);
    }
}
