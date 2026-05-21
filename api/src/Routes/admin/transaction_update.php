<?php
declare(strict_types=1);

/**
 * PATCH /api/admin/transactions/{id}
 *
 * Update a transaction's status (the only mutation surfaced from the
 * SuperAdminPanel "Transactions" tab — approve / reject / reverse). The {id}
 * URL segment is captured by the front controller into $_GET['transaction_id'].
 *
 * Authorization (matches transaction_create.php):
 *   Super Admin    — any transaction
 *   Office Manager — only transactions of users in their silo
 *   Team Leader / Agent — 403 (read-only ledger view)
 *
 * Request body (JSON):
 *   status  string  required  Pending|Completed|Failed|Reversed
 *
 * 200: { transaction: { ...same shape as transactions_all.php... } }
 * 400: missing / invalid body
 * 403: caller role not allowed, or owning user outside caller's silo
 * 404: transaction not found
 */

use CIQ\AuditLog;
use CIQ\Db;
use CIQ\Lib\UserAcl;
use CIQ\Middleware\AuthGuard;

$actor   = AuthGuard::requireAdmin();
$actorId = $actor['id'];
$role    = $actor['role'];

if (!in_array($role, ['Super Admin', 'Office Manager'], true)) {
    ciq_error('forbidden', 'only Super Admin and Office Manager may update transactions', 403);
}

$txId = trim((string)($_GET['transaction_id'] ?? ''));
if ($txId === '') ciq_error('bad_request', 'transaction id is required', 400);

$body = ciq_json_body();

$status = isset($body['status']) ? trim((string)$body['status']) : '';
$validStatus = ['Pending', 'Completed', 'Failed', 'Reversed'];
if (!in_array($status, $validStatus, true)) {
    ciq_error('bad_request', 'invalid or missing status; must be one of '
        . implode(', ', $validStatus), 400);
}

$pdo = Db::pdo();

$row = $pdo->prepare(
    'SELECT id, user_id, type, asset, amount_minor, description, status,
            created_by, created_at
       FROM transactions
      WHERE id = :id
      LIMIT 1'
);
$row->execute([':id' => $txId]);
$tx = $row->fetch();
if (!$tx) ciq_error('not_found', 'transaction not found', 404);

// Silo: caller must be allowed to see the owning user.
$owner = UserAcl::fetchVisibleUser($actor, (string)$tx['user_id']);
if (!$owner) ciq_error('forbidden', 'transaction belongs to a user outside your silo', 403);

$prevStatus = (string)$tx['status'];

if ($prevStatus === $status) {
    // No-op — return the row unchanged so the caller can use it without
    // special-casing "nothing changed".
    ciq_json([
        'transaction' => [
            'id'           => $tx['id'],
            'user_id'      => $tx['user_id'],
            'user_name'    => $owner['name']  ?? null,
            'user_email'   => $owner['email'] ?? null,
            'type'         => $tx['type'],
            'asset'        => $tx['asset'],
            'amount_minor' => (int)$tx['amount_minor'],
            'description'  => $tx['description'],
            'status'       => $tx['status'],
            'created_by'   => $tx['created_by'],
            'created_at'   => $tx['created_at'],
        ],
    ]);
    return;
}

$pdo->beginTransaction();
try {
    $pdo->prepare('UPDATE transactions SET status = :status WHERE id = :id')
        ->execute([':status' => $status, ':id' => $txId]);

    AuditLog::record([
        'action'         => 'admin.transaction_update',
        'actor_admin_id' => $actorId,
        'actor_role'     => $role,
        'target_user_id' => (string)$tx['user_id'],
        'before'         => ['status' => $prevStatus, 'tx_id' => $txId],
        'after'          => ['status' => $status,     'tx_id' => $txId],
    ]);

    $pdo->commit();
} catch (\Throwable $e) {
    $pdo->rollBack();
    throw $e;
}

ciq_json([
    'transaction' => [
        'id'           => $tx['id'],
        'user_id'      => $tx['user_id'],
        'user_name'    => $owner['name']  ?? null,
        'user_email'   => $owner['email'] ?? null,
        'type'         => $tx['type'],
        'asset'        => $tx['asset'],
        'amount_minor' => (int)$tx['amount_minor'],
        'description'  => $tx['description'],
        'status'       => $status,
        'created_by'   => $tx['created_by'],
        'created_at'   => $tx['created_at'],
    ],
]);
