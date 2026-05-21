<?php
declare(strict_types=1);

namespace CIQ\Lib;

use CIQ\Db;
use CIQ\Ulid;

/**
 * Fan-out helper for admin-side notifications.
 *
 * One client event (a withdrawal request, a card application, a KYC submit,
 * a new client message) generates one row per admin who should see it. This
 * keeps the read-state per-admin and avoids a complex join in the unread
 * count query.
 *
 * Audience rules (mirrors UserAcl::canSee):
 *   - Super Admin: always notified.
 *   - Office Manager of the user's office: notified.
 *   - Team Leader of the user's team: notified.
 *   - The user's directly-assigned Agent: notified.
 *
 * If a user has no agent assigned, only SAs are notified (OMs/TLs scope by
 * agent → office/team, so an unassigned user is invisible to them).
 */
final class AdminNotify
{
    public static function emitForUser(string $userId, string $kind, string $title, ?string $body, ?string $linkKind = null, ?string $linkId = null): void
    {
        $pdo = Db::pdo();

        // Resolve the user's silo (agent → team → office).
        $u = $pdo->prepare(
            'SELECT u.agent_id, a.office_id AS agent_office, a.team_id AS agent_team
               FROM users u
               LEFT JOIN admins a ON a.id = u.agent_id
              WHERE u.id = :id LIMIT 1'
        );
        $u->execute([':id' => $userId]);
        $row = $u->fetch();
        $agentId    = $row['agent_id']     ?? null;
        $officeId   = $row['agent_office'] ?? null;
        $teamId     = $row['agent_team']   ?? null;

        // Build the audience set (use a hash to dedupe — an SA could also be
        // the OM, etc. in test data).
        $audience = [];

        // Super Admins
        $sa = $pdo->query("SELECT id FROM admins WHERE role = 'Super Admin' AND status = 'Active'");
        foreach ($sa->fetchAll() as $r) $audience[$r['id']] = true;

        // Office Manager of agent's office
        if ($officeId !== null) {
            $om = $pdo->prepare(
                "SELECT id FROM admins
                  WHERE role = 'Office Manager' AND office_id = :oid AND status = 'Active'"
            );
            $om->execute([':oid' => $officeId]);
            foreach ($om->fetchAll() as $r) $audience[$r['id']] = true;
        }

        // Team Leader of agent's team
        if ($teamId !== null) {
            $tl = $pdo->prepare(
                "SELECT id FROM admins
                  WHERE role = 'Team Leader' AND team_id = :tid AND status = 'Active'"
            );
            $tl->execute([':tid' => $teamId]);
            foreach ($tl->fetchAll() as $r) $audience[$r['id']] = true;
        }

        // Directly assigned agent
        if ($agentId !== null) {
            $audience[$agentId] = true;
        }

        if ($audience === []) return;

        $now = gmdate('Y-m-d\TH:i:s\Z');
        $ins = $pdo->prepare(
            'INSERT INTO admin_notifications
                (id, admin_id, kind, title, body,
                 link_user_id, link_kind, link_id,
                 read_at, created_at)
             VALUES
                (:id, :admin, :kind, :title, :body,
                 :luid, :lkind, :lid,
                 NULL, :now)'
        );
        foreach (array_keys($audience) as $adminId) {
            $ins->execute([
                ':id'    => Ulid::generate(),
                ':admin' => $adminId,
                ':kind'  => $kind,
                ':title' => $title,
                ':body'  => $body,
                ':luid'  => $userId,
                ':lkind' => $linkKind,
                ':lid'   => $linkId,
                ':now'   => $now,
            ]);
        }
    }
}
