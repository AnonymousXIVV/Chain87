<?php
declare(strict_types=1);

/**
 * DELETE /api/admin/leads/{id}            — soft delete (move to bin)
 * DELETE /api/admin/leads/{id}?permanent=1 — permanent delete (SA only)
 *
 * Operates on the unified `users` table.
 *
 * Soft-delete:
 *   - SA + OM + TL may soft-delete people they can see (silo-checked).
 *   - Sets deleted_at + deleted_by; does not touch comment / status history.
 *
 * Permanent delete:
 *   - Super Admin only.
 *   - The row must already be soft-deleted.
 *   - CASCADE on user_comments + user_status_history + balances takes the
 *     children too.
 */

use CIQ\AuditLog;
use CIQ\Db;
use CIQ\Lib\LeadSilo;
use CIQ\Middleware\AuthGuard;

$leadId = (string)($_GET['lead_id'] ?? '');
if ($leadId === '') ciq_error('bad_request', 'lead id is required', 400);

$actor = AuthGuard::requireAdmin();
$role  = $actor['role'];
$pdo   = Db::pdo();

$permanent = ($_GET['permanent'] ?? '') === '1';

$st = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
$st->execute([':id' => $leadId]);
$lead = $st->fetch();
if (!$lead) ciq_error('not_found', 'lead not found', 404);

if ($permanent) {
    if ($role !== 'Super Admin') {
        ciq_error('forbidden', 'only Super Admin may permanently delete leads', 403);
    }
    if ($lead['deleted_at'] === null) {
        ciq_error('conflict', 'lead must be soft-deleted before permanent removal', 409);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM users WHERE id = :id')->execute([':id' => $leadId]);
        AuditLog::record([
            'action'         => 'admin.lead_delete_permanent',
            'actor_admin_id' => $actor['id'],
            'actor_role'     => $role,
            'before'         => [
                'lead_id' => $leadId,
                'email'   => $lead['email'],
            ],
        ]);
        $pdo->commit();
    } catch (\Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    ciq_json(['ok' => true, 'lead_id' => $leadId, 'mode' => 'permanent']);
}

// --- Soft delete -----------------------------------------------------------
if ($lead['deleted_at'] !== null) {
    ciq_error('conflict', 'lead is already in the bin', 409);
}
if (!LeadSilo::canAccess($actor, $lead)) {
    ciq_error('forbidden', 'lead is outside your scope', 403);
}

$now = gmdate('Y-m-d\TH:i:s\Z');

$pdo->beginTransaction();
try {
    $pdo->prepare(
        'UPDATE users SET deleted_at = :ts, deleted_by = :by, updated_at = :ts
          WHERE id = :id'
    )->execute([':ts' => $now, ':by' => $actor['id'], ':id' => $leadId]);

    AuditLog::record([
        'action'         => 'admin.lead_delete_soft',
        'actor_admin_id' => $actor['id'],
        'actor_role'     => $role,
        'before'         => ['deleted_at' => null],
        'after'          => ['deleted_at' => $now],
    ]);

    $pdo->commit();
} catch (\Throwable $e) {
    $pdo->rollBack();
    throw $e;
}

ciq_json(['ok' => true, 'lead_id' => $leadId, 'mode' => 'soft']);
