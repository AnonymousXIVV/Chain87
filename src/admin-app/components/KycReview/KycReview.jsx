/**
 * KycReview.jsx — Admin "Pending KYC" review queue.
 *
 * What this is:
 *   A focused queue panel for Super Admins (and Office Managers, scoped to
 *   their office silo via the backend) showing every real client user with
 *   kyc_status = 'Under Review'. Selecting a row opens a modal that lists
 *   each uploaded document and provides Approve / Reject buttons that hit
 *   the real backend (POST /api/admin/users/{id}/kyc/approve|reject).
 *
 * What this is NOT:
 *   The CRM "Lead Management" KYC review (KycReviewModal in shared.jsx) —
 *   that one operates on demo lead records stored in localStorage and stays
 *   useful for the admin "preview as lead" workflow.
 *
 * Backend endpoints used:
 *   GET  /api/admin/users?kyc_status=...           → queue list
 *   GET  /api/admin/users/{id}/kyc                 → doc index for a user
 *   GET  /api/admin/users/{id}/kyc/{docId}/file    → binary doc (Bearer auth)
 *   POST /api/admin/users/{id}/kyc/approve         → flip user to Approved
 *   POST /api/admin/users/{id}/kyc/reject          → flip user to Failed
 */

import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  listClientUsers,
  getUserKyc,
  approveUserKyc,
  rejectUserKyc,
  fetchKycFileObjectUrl,
} from '../../adminApi';
import { NotificationContext } from '../../shared';

const STATUS_FILTERS = [
  { value: 'Under Review', label: '⏳ Under Review' },
  { value: 'Approved',     label: '✅ Approved' },
  { value: 'Failed',       label: '❌ Rejected' },
  { value: '',             label: 'All statuses' },
];

const STATUS_BADGE = {
  'Under Review': { bg: '#FF9F0A33', fg: '#FF9F0A' },
  'Approved':     { bg: '#0ECB8133', fg: '#0ECB81' },
  'Failed':       { bg: '#f6465d33', fg: '#f6465d' },
  'Not Submitted':{ bg: '#444A55',   fg: '#848E9C' },
};

function formatDate(iso) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
}

function StatusBadge({ status }) {
  const c = STATUS_BADGE[status] || STATUS_BADGE['Not Submitted'];
  return (
    <span style={{
      display: 'inline-block', padding: '3px 10px', borderRadius: 999,
      fontSize: 11, fontWeight: 600, background: c.bg, color: c.fg,
    }}>{status || '—'}</span>
  );
}

// ---------------------------------------------------------------------------
// Document preview pane — fetches the binary on demand and renders inline.
// ---------------------------------------------------------------------------
function DocPreview({ userId, doc }) {
  const [state, setState] = useState({ loading: true, url: null, mime: null, isImage: false, error: null });

  useEffect(() => {
    let cancelled = false;
    let revoke = null;
    setState({ loading: true, url: null, mime: null, isImage: false, error: null });
    fetchKycFileObjectUrl(userId, doc.id)
      .then(({ url, mime, isImage, revoke: r }) => {
        if (cancelled) { r(); return; }
        revoke = r;
        setState({ loading: false, url, mime, isImage, error: null });
      })
      .catch(err => {
        if (cancelled) return;
        setState({ loading: false, url: null, mime: null, isImage: false, error: err.message || 'Failed to load document.' });
      });
    return () => {
      cancelled = true;
      if (revoke) revoke();
    };
  }, [userId, doc.id]);

  const box = {
    width: '100%', minHeight: 220, background: '#2A2E36',
    border: '1px solid #444A55', borderRadius: 8, display: 'flex',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    color: '#848E9C', fontSize: 13, padding: 8,
  };

  if (state.loading) return <div style={box}>Loading preview…</div>;
  if (state.error)   return <div style={{ ...box, color: '#f6465d' }}>⚠ {state.error}</div>;

  if (state.isImage) {
    return (
      <div style={{ ...box, flexDirection: 'column', gap: 8 }}>
        <img src={state.url} alt={doc.label} style={{ maxWidth: '100%', maxHeight: 320, objectFit: 'contain' }} />
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <a
            href={state.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ flex: 1, textAlign: 'center', padding: '6px 12px', background: '#2A2E36', border: '1px solid #444A55', color: '#EAECEF', borderRadius: 6, fontSize: 12, fontWeight: 600, textDecoration: 'none' }}
          >🔍 Open in new tab</a>
          <a
            href={state.url}
            download={`${doc.kind}_${doc.id}`}
            style={{ flex: 1, textAlign: 'center', padding: '6px 12px', background: '#F0B90B', color: '#2A2E36', borderRadius: 6, fontSize: 12, fontWeight: 600, textDecoration: 'none' }}
          >⬇ Download</a>
        </div>
      </div>
    );
  }
  return (
    <div style={{ ...box, flexDirection: 'column', gap: 8 }}>
      <span style={{ fontSize: 28 }}>📄</span>
      <span>{doc.label} · {state.mime}</span>
      <div style={{ display: 'flex', gap: 8 }}>
        <a
          href={state.url}
          target="_blank"
          rel="noopener noreferrer"
          style={{ flex: 1, textAlign: 'center', padding: '6px 12px', background: '#2A2E36', border: '1px solid #444A55', color: '#EAECEF', borderRadius: 6, fontSize: 12, fontWeight: 600, textDecoration: 'none' }}
        >🔍 Open in new tab</a>
        <a
          href={state.url}
          download={`${doc.kind}_${doc.id}`}
          style={{ flex: 1, textAlign: 'center', padding: '6px 12px', background: '#F0B90B', color: '#2A2E36', borderRadius: 6, fontSize: 12, fontWeight: 600, textDecoration: 'none' }}
        >⬇ Download</a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Review modal — shown when admin clicks a queue row.
// ---------------------------------------------------------------------------
function ReviewModal({ user, onClose, onDecided }) {
  const showNotification = useContext(NotificationContext);
  const [data, setData]       = useState(null);   // { user, documents } or null
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [note, setNote]       = useState('');
  const [reason, setReason]   = useState('');
  const [busy, setBusy]       = useState(null);   // 'approve' | 'reject' | null

  const reload = useCallback(() => {
    setLoading(true); setError(null);
    getUserKyc(user.id)
      .then(d => { setData(d); setLoading(false); })
      .catch(e => { setError(e.message || 'Could not load documents.'); setLoading(false); });
  }, [user.id]);

  useEffect(() => { reload(); }, [reload]);

  const handleApprove = async () => {
    setBusy('approve');
    try {
      const updatedUser = await approveUserKyc(user.id, { note: note.trim() || undefined });
      showNotification?.(`Approved KYC for ${user.name || user.email}.`);
      onDecided(updatedUser);
      onClose();
    } catch (e) {
      if (e.code === 'already_approved') {
        showNotification?.('User is already Approved.');
        onDecided({ ...user, kycStatus: 'Approved' });
        onClose();
      } else {
        setError(e.message || 'Approve failed.');
      }
    } finally {
      setBusy(null);
    }
  };

  const handleReject = async () => {
    if (!reason.trim()) {
      setError('Please enter a rejection reason so the audit log captures it.');
      return;
    }
    setBusy('reject');
    try {
      const updatedUser = await rejectUserKyc(user.id, { reason: reason.trim() });
      showNotification?.(`Rejected KYC for ${user.name || user.email}.`);
      onDecided(updatedUser);
      onClose();
    } catch (e) {
      if (e.code === 'already_failed') {
        showNotification?.('User is already Rejected.');
        onDecided({ ...user, kycStatus: 'Failed' });
        onClose();
      } else {
        setError(e.message || 'Reject failed.');
      }
    } finally {
      setBusy(null);
    }
  };

  const overlay = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 16 };
  const card    = { background: '#363B44', border: '1px solid #444A55', borderRadius: 12, padding: 24, width: '100%', maxWidth: 820, maxHeight: '92vh', overflowY: 'auto', color: '#EAECEF' };

  return (
    <div style={overlay} onClick={onClose}>
      <div style={card} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>🪪 KYC Review</h2>
            <div style={{ marginTop: 4, fontSize: 13, color: '#848E9C' }}>
              {user.name || '—'} · {user.email} · <StatusBadge status={data?.user?.kyc_status || user.kycStatus} />
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#848E9C', fontSize: 22, cursor: 'pointer' }}>×</button>
        </div>

        {loading && <div style={{ padding: 24, color: '#848E9C' }}>Loading documents…</div>}
        {error && !loading && (
          <div style={{ padding: 12, marginTop: 12, background: '#f6465d22', border: '1px solid #f6465d', borderRadius: 8, color: '#f6465d', fontSize: 13 }}>
            {error}
          </div>
        )}

        {!loading && data && (
          <>
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 13, color: '#848E9C', marginBottom: 6 }}>
                Submitted documents ({data.documents.length})
              </div>
              {data.documents.length === 0 ? (
                <div style={{ padding: 18, background: '#2A2E36', border: '1px dashed #444A55', borderRadius: 8, color: '#848E9C', textAlign: 'center', fontSize: 13 }}>
                  This user has no documents on file.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
                  {data.documents.map(doc => (
                    <div key={doc.id} style={{ background: '#2A2E36', border: '1px solid #444A55', borderRadius: 8, padding: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{doc.label}</div>
                        {doc.decision && (
                          <span style={{
                            fontSize: 10, padding: '2px 8px', borderRadius: 999,
                            background: doc.decision === 'Approved' ? '#0ECB8133' : '#f6465d33',
                            color:      doc.decision === 'Approved' ? '#0ECB81'   : '#f6465d',
                          }}>{doc.decision}</span>
                        )}
                      </div>
                      <DocPreview userId={user.id} doc={doc} />
                      <div style={{ marginTop: 6, fontSize: 11, color: '#848E9C' }}>
                        Uploaded {formatDate(doc.uploadedAt)}
                        {doc.reviewedAt && <> · Reviewed {formatDate(doc.reviewedAt)}</>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Decision form — hide once user is no longer pending. */}
            {data.user?.kyc_status === 'Under Review' || data.user?.kyc_status === 'Not Submitted' || data.user?.kyc_status === 'Failed' ? (
              <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, color: '#848E9C', marginBottom: 6 }}>
                    Approval note (optional, audited)
                  </label>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="Why this user is approved (visible only in audit log)…"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #444A55', background: '#2A2E36', color: '#EAECEF', resize: 'vertical' }}
                  />
                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={busy !== null || data.documents.length === 0}
                    style={{
                      marginTop: 8, width: '100%', padding: '10px 14px', borderRadius: 8, border: 'none',
                      background: '#0ECB81', color: '#0a1a13', fontWeight: 700,
                      cursor: (busy !== null || data.documents.length === 0) ? 'not-allowed' : 'pointer',
                      opacity: (busy !== null || data.documents.length === 0) ? 0.5 : 1,
                    }}
                  >{busy === 'approve' ? 'Approving…' : '✅ Approve KYC'}</button>
                  {data.documents.length === 0 && (
                    <div style={{ marginTop: 6, fontSize: 11, color: '#848E9C' }}>
                      Approval is disabled because the user hasn't uploaded any documents.
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, color: '#848E9C', marginBottom: 6 }}>
                    Rejection reason (required)
                  </label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    placeholder="What's wrong with the documents…"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #444A55', background: '#2A2E36', color: '#EAECEF', resize: 'vertical' }}
                  />
                  <button
                    type="button"
                    onClick={handleReject}
                    disabled={busy !== null || !reason.trim()}
                    style={{
                      marginTop: 8, width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #f6465d',
                      background: 'transparent', color: '#f6465d', fontWeight: 700,
                      cursor: (busy !== null || !reason.trim()) ? 'not-allowed' : 'pointer',
                      opacity: (busy !== null || !reason.trim()) ? 0.5 : 1,
                    }}
                  >{busy === 'reject' ? 'Rejecting…' : '❌ Reject KYC'}</button>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 18, padding: 12, background: '#2A2E36', border: '1px solid #444A55', borderRadius: 8, fontSize: 13, color: '#848E9C', textAlign: 'center' }}>
                This user's KYC is <strong style={{ color: '#EAECEF' }}>{data.user.kyc_status}</strong> — no further action needed.
              </div>
            )}
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" onClick={onClose} style={{ padding: '10px 18px', borderRadius: 8, border: '1px solid #444A55', background: 'transparent', color: '#EAECEF', cursor: 'pointer' }}>Close</button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Top-level queue panel.
// ---------------------------------------------------------------------------
export default function KycReview() {
  const showNotification = useContext(NotificationContext);
  const [statusFilter, setStatusFilter] = useState('Under Review');
  const [search, setSearch]             = useState('');
  const [users, setUsers]               = useState([]);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState(null);
  const [reviewUser, setReviewUser]     = useState(null);

  const reload = useCallback(() => {
    setLoading(true); setError(null);
    listClientUsers({
      kycStatus: statusFilter || undefined,
      search:    search.trim() || undefined,
      limit:     200,
    })
      .then(({ users }) => { setUsers(users); setLoading(false); })
      .catch(e => {
        setError(e.message || 'Failed to load the KYC queue.');
        setLoading(false);
      });
  }, [statusFilter, search]);

  useEffect(() => { reload(); }, [reload]);

  // After a decision, refresh the queue so the row drops out (or its status
  // updates) and surface a confirmation toast.
  const handleDecided = (updatedUser) => {
    if (updatedUser?.kyc_status) {
      // Optimistically update the row in place — the next reload will
      // re-fetch and align with the server anyway.
      setUsers(prev => prev.map(u =>
        u.id === updatedUser.id ? { ...u, kycStatus: updatedUser.kyc_status, updatedAt: updatedUser.updated_at || u.updatedAt } : u
      ));
    }
    reload();
  };

  const pendingCount = users.filter(u => u.kycStatus === 'Under Review').length;

  return (
    <div className="aax-super-admin-card" style={{ padding: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <h2 style={{ margin: 0 }}>🪪 KYC Review Queue</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: '#848E9C' }}>
            {loading ? 'Loading…' : `${users.length} user${users.length === 1 ? '' : 's'}`}
            {statusFilter === 'Under Review' && !loading && pendingCount > 0 && (
              <> · <span style={{ color: '#FF9F0A', fontWeight: 600 }}>{pendingCount} pending</span></>
            )}
          </span>
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #444A55', background: 'transparent', color: '#EAECEF', cursor: loading ? 'wait' : 'pointer', fontSize: 12 }}
          >↻ Refresh</button>
        </div>
      </div>
      <p style={{ color: '#848E9C', fontSize: 13, marginTop: 0, marginBottom: 16 }}>
        Real client accounts (not CRM leads) that have submitted identity documents. Approve or reject to flip the user's KYC status; every decision is recorded in the audit log.
      </p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid #444A55', background: '#2A2E36', color: '#EAECEF', fontSize: 13 }}
        >
          {STATUS_FILTERS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Search by name or email…"
          style={{ flex: 1, minWidth: 220, padding: '8px 12px', borderRadius: 6, border: '1px solid #444A55', background: '#2A2E36', color: '#EAECEF', fontSize: 13 }}
        />
      </div>

      {error && (
        <div style={{ padding: 12, marginBottom: 14, background: '#f6465d22', border: '1px solid #f6465d', borderRadius: 8, color: '#f6465d', fontSize: 13 }}>
          {error}
        </div>
      )}

      <div className="aax-admin-table-container" style={{ overflowX: 'auto' }}>
        <table className="aax-admin-table" style={{ width: '100%' }}>
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Country</th>
              <th>Assigned Agent</th>
              <th>KYC Status</th>
              <th>Last Updated</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {!loading && users.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#848E9C' }}>
                  {statusFilter === 'Under Review'
                    ? '🎉 No KYC submissions waiting for review.'
                    : 'No users match this filter.'}
                </td>
              </tr>
            )}
            {users.map(u => (
              <tr key={u.id}>
                <td>{u.name || '—'}</td>
                <td>{u.email}</td>
                <td>{u.country || '—'}</td>
                <td>{u.agentName || <span style={{ color: '#848E9C' }}>Unassigned</span>}</td>
                <td><StatusBadge status={u.kycStatus} /></td>
                <td style={{ fontSize: 12, color: '#848E9C' }}>{formatDate(u.updatedAt)}</td>
                <td style={{ textAlign: 'right' }}>
                  <button
                    type="button"
                    onClick={() => setReviewUser(u)}
                    style={{ padding: '6px 14px', borderRadius: 6, background: '#FF9F0A', color: '#2A2E36', border: 'none', fontWeight: 600, cursor: 'pointer', fontSize: 12 }}
                  >Review</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {reviewUser && (
        <ReviewModal
          user={reviewUser}
          onClose={() => setReviewUser(null)}
          onDecided={handleDecided}
        />
      )}
    </div>
  );
}
