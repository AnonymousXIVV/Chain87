import React, { useState, useContext, useMemo } from 'react';
import { DataContext, NotificationContext } from '../../App';
import {
  createTransactionApi, mapBackendBalances,
  deleteTransactionApi, clearUserTransactionsApi,
  updateTransactionStatusApi,
} from '../../adminApi';
import { useConfirmDialog } from '../ConfirmModal/ConfirmModal';

// ── Types ────────────────────────────────────────────────────────────────────
const TXN_TYPES = [
  { value: 'Deposit',    label: '📥 Deposit' },
  { value: 'Withdrawal', label: '📤 Withdrawal' },
  { value: 'Transfer',   label: '→ Transfer' },
  { value: 'Refund',     label: '↩ Refund' },
  { value: 'Trade',      label: '🔄 Trade' },
  { value: 'Card Top-Up', label: '💳 Card Top-Up' },
  { value: 'Adjustment', label: '⚙️ Adjustment' },
  { value: '__custom__', label: '✏️ Custom…' },
];

const TXN_STATUS_OPTIONS = ['Completed', 'Pending', 'Failed', 'Reversed'];

// Assets that have a matching balance column in the DB.
const INJECTABLE_ASSETS = new Set(['USD', 'BTC', 'ETH', 'USDT', 'CARD']);
const CURRENCIES = ['USD', 'BTC', 'ETH', 'USDT', 'CARD', 'BNB', 'USDC', 'SOL', 'XRP'];

// ── Badge colours ─────────────────────────────────────────────────────────────
const TYPE_BADGE_STYLE = (type) => {
  const k = (type || '').toLowerCase();
  if (k === 'deposit')     return { background: 'rgba(14,203,129,.15)',   color: '#0ECB81' };
  if (k === 'withdrawal')  return { background: 'rgba(246,70,93,.15)',    color: '#F6465D' };
  if (k === 'trade')       return { background: 'rgba(153,102,255,.15)',  color: '#9966ff' };
  if (k === 'transfer')    return { background: 'rgba(24,144,255,.15)',   color: '#1890ff' };
  if (k === 'refund')      return { background: 'rgba(0,210,210,.15)',    color: '#00d2d2' };
  if (k === 'card top-up') return { background: 'rgba(202,138,4,.18)',    color: '#f0b90b' };
  if (k === 'adjustment')  return { background: 'rgba(132,142,156,.15)',  color: '#848E9C' };
  return { background: 'rgba(132,142,156,.12)', color: '#9fa8b4' };
};

const STATUS_BADGE_STYLE = (status) => {
  const k = (status || '').toLowerCase();
  if (k === 'completed') return { background: 'rgba(14,203,129,.15)',  color: '#0ECB81' };
  if (k === 'pending')   return { background: 'rgba(240,185,11,.15)',  color: '#F0B90B' };
  if (k === 'failed')    return { background: 'rgba(246,70,93,.15)',   color: '#F6465D' };
  if (k === 'reversed')  return { background: 'rgba(246,70,93,.12)',   color: '#e05d72' };
  return { background: 'rgba(132,142,156,.12)', color: '#848E9C' };
};

const badge = (text, style) => (
  <span style={{
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: 9999,
    fontSize: '0.72rem',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    ...style,
  }}>{text}</span>
);

// ── Helpers ───────────────────────────────────────────────────────────────────
const formatLeadName = (lead) => {
  if (!lead) return '';
  if (lead.firstName || lead.lastName) return `${lead.firstName || ''} ${lead.lastName || ''}`.trim();
  return lead.name || lead.email || lead.id;
};

const labelStyle = { display: 'block', fontSize: 11, color: '#a3adc0', marginBottom: 4, fontWeight: 600 };
const inputStyle = { width: '100%' };

// ── Component ─────────────────────────────────────────────────────────────────
const Transactions = () => {
  const { transactionData, setTransactionData, leads, setLeads, userFees, clientSpecificFees, logAdminAction } = useContext(DataContext);
  const showNotification = useContext(NotificationContext);
  const [confirmDialog, confirm] = useConfirmDialog();

  // ── Global table filters ──────────────────────────────────────────────────
  const [searchQuery, setSearchQuery]   = useState('');
  const [typeFilter,  setTypeFilter]    = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage]   = useState(1);
  const rowsPerPage = 10;

  // ── Create-transaction form ───────────────────────────────────────────────
  const [showCreate,       setShowCreate]       = useState(false);
  const [leadSearch,       setLeadSearch]        = useState('');
  const [createLeadId,     setCreateLeadId]      = useState('');
  const [createType,       setCreateType]        = useState('Deposit');
  const [createCustomType, setCreateCustomType]  = useState('');
  const [createDirection,  setCreateDirection]   = useState('credit');   // 'credit' | 'debit'
  const [createAmount,     setCreateAmount]       = useState('');
  const [createFee,        setCreateFee]          = useState('');
  const [createCurrency,   setCreateCurrency]     = useState('USD');
  const [createDate,       setCreateDate]         = useState(() => new Date().toISOString().slice(0, 16));
  const [createNote,       setCreateNote]         = useState('');
  const [createStatus,     setCreateStatus]       = useState('Completed');
  const [createAffectBal,  setCreateAffectBal]    = useState(false);
  const [submitting,       setSubmitting]          = useState(false);

  // ── Computed lead data ────────────────────────────────────────────────────
  const matchingLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    const list = leads || [];
    if (!q) return list.slice(0, 12);
    return list.filter(l =>
      (l.firstName || '').toLowerCase().includes(q) ||
      (l.lastName  || '').toLowerCase().includes(q) ||
      (l.name      || '').toLowerCase().includes(q) ||
      (l.email     || '').toLowerCase().includes(q) ||
      (l.phone     || '').toLowerCase().includes(q)
    ).slice(0, 12);
  }, [leads, leadSearch]);

  const selectedLead = useMemo(
    () => (leads || []).find(l => l.id === createLeadId) || null,
    [leads, createLeadId]
  );

  const selectedLeadTxns = useMemo(() => {
    if (!createLeadId) return [];
    return (transactionData || [])
      .filter(t => t.userId === createLeadId)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [transactionData, createLeadId]);

  const currentBalance = useMemo(() => {
    if (!selectedLead) return null;
    const balances = selectedLead.balances || {};
    const key = createCurrency.toLowerCase();
    return Number(balances[key] ?? balances[createCurrency] ?? 0) || 0;
  }, [selectedLead, createCurrency]);

  const effectiveType = createType === '__custom__' ? createCustomType.trim() : createType;

  // ── Fee helper ────────────────────────────────────────────────────────────
  const getEffectiveFee = (transaction) => {
    const leadFees = clientSpecificFees?.[transaction.userId];
    const feeKey = transaction.type === 'deposit' ? 'depositFee' : 'withdrawalFee';
    if (leadFees && leadFees[feeKey] !== undefined) return leadFees[feeKey];
    return userFees?.[feeKey] ?? 0;
  };

  // ── Status update ─────────────────────────────────────────────────────────
  const applyStatusChange = async (transactionId, nextStatus, action, label) => {
    const txn = transactionData.find(t => t.id === transactionId);
    if (!txn) return;
    const prevStatus = txn.status;
    setTransactionData(prev => prev.map(t => t.id === transactionId ? { ...t, status: nextStatus } : t));
    try {
      const updated = await updateTransactionStatusApi(transactionId, nextStatus);
      if (updated && updated.id) {
        setTransactionData(prev => prev.map(t => t.id === transactionId ? { ...t, ...updated } : t));
      }
      logAdminAction('Admin', action, `${label} transaction ${transactionId}`);
      showNotification(`Transaction ${label.toLowerCase()}.`, 'success');
    } catch (error) {
      setTransactionData(prev => prev.map(t => t.id === transactionId ? { ...t, status: prevStatus } : t));
      showNotification(`Could not ${label.toLowerCase()} transaction: ${error?.message || 'server error'}`, 'error');
    }
  };

  const handleApprove = (id) => applyStatusChange(id, 'completed', 'Approve Transaction', 'Approved');
  const handleReject  = async (id) => {
    const ok = await confirm({ title: 'Reject transaction?', message: 'This cannot be undone.', confirmLabel: 'Reject', tone: 'danger' });
    if (!ok) return;
    applyStatusChange(id, 'failed', 'Reject Transaction', 'Rejected');
  };

  // ── Delete single transaction ─────────────────────────────────────────────
  const handleDelete = async (tx) => {
    const canReverse = INJECTABLE_ASSETS.has(tx.currency) && tx.status === 'completed';

    const ok = await confirm({
      title: 'Delete transaction',
      message: `Permanently remove this ${tx.type} of ${Math.abs(tx.amount || 0).toFixed(2)} ${tx.currency || ''}?`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;

    let reverseBalance = false;
    if (canReverse) {
      reverseBalance = await confirm({
        title: 'Reverse balance impact?',
        message: `The client's ${tx.currency} balance was changed by this transaction. Would you like to reverse that change?`,
        confirmLabel: 'Yes, reverse balance',
        cancelLabel:  'No, keep balance as-is',
        tone: 'primary',
      });
    }

    try {
      await deleteTransactionApi(tx.id, reverseBalance);
      setTransactionData(prev => prev.filter(t => t.id !== tx.id));
      logAdminAction('Admin', 'Delete Transaction', `Deleted ${tx.type} ${tx.id}${reverseBalance ? ' (balance reversed)' : ''}`);
      showNotification('Transaction deleted.', 'success');
    } catch (error) {
      showNotification(`Could not delete: ${error?.message || 'server error'}`, 'error');
    }
  };

  // ── Clear all transactions for selected lead ──────────────────────────────
  const handleClearAll = async () => {
    if (!createLeadId) return;
    const leadName = selectedLead ? formatLeadName(selectedLead) : createLeadId;
    const ok = await confirm({
      title: 'Clear transaction history',
      message: `This will permanently delete ALL ${selectedLeadTxns.length} transaction(s) for ${leadName}. Balances are NOT reversed. This cannot be undone.`,
      confirmLabel: 'Clear All',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await clearUserTransactionsApi(createLeadId);
      setTransactionData(prev => prev.filter(t => t.userId !== createLeadId));
      logAdminAction('Admin', 'Clear Transactions', `Cleared all transactions for ${leadName}`);
      showNotification(`Transaction history cleared for ${leadName}.`, 'success');
    } catch (error) {
      showNotification(`Could not clear: ${error?.message || 'server error'}`, 'error');
    }
  };

  // ── Add transaction ───────────────────────────────────────────────────────
  const handleCreateTransaction = async () => {
    if (!createLeadId) { showNotification('Please choose a client first.', 'error'); return; }
    const amt = parseFloat(createAmount);
    if (!amt || amt <= 0) { showNotification('Enter a valid amount greater than 0.', 'error'); return; }
    if (createType === '__custom__' && !createCustomType.trim()) {
      showNotification('Enter a custom transaction type.', 'error');
      return;
    }

    const signedAmount = createDirection === 'debit' ? -Math.abs(amt) : Math.abs(amt);
    const feeAmt = parseFloat(createFee) || 0;

    setSubmitting(true);
    try {
      const result = await createTransactionApi({
        userId:        createLeadId,
        type:          effectiveType,
        amount:        signedAmount,
        currency:      createCurrency,
        feeAmount:     feeAmt > 0 ? feeAmt : undefined,
        status:        createStatus,
        date:          new Date(createDate).toISOString(),
        note:          createNote || undefined,
        affectBalance: createAffectBal,
      });

      const savedTxn = result?.transaction;
      if (!savedTxn) { showNotification('Server returned no transaction.', 'error'); return; }

      // Prepend to local state.
      setTransactionData(prev => [savedTxn, ...prev]);

      // If balance was affected, refresh the lead's balance display.
      if (createAffectBal && result?.balances && typeof setLeads === 'function') {
        const freshDisplay = mapBackendBalances(result.balances);
        setLeads(prev => prev.map(l =>
          l.id === createLeadId
            ? { ...l, balance: result.balances, balances: freshDisplay }
            : l
        ));
      }

      logAdminAction('Admin', 'Create Transaction',
        `${effectiveType} ${Math.abs(signedAmount)} ${createCurrency} for ${formatLeadName(selectedLead)} (${createAffectBal ? 'balance affected' : 'record only'})`);

      showNotification(
        `Transaction added${createAffectBal ? ' (balance updated)' : ' (record only)'}.`,
        'success'
      );
      setCreateAmount('');
      setCreateFee('');
      setCreateNote('');
    } catch (error) {
      console.error('[Transactions] create failed', error);
      showNotification(`Could not save: ${error?.message || 'server error'}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Table filtering + pagination ──────────────────────────────────────────
  const filteredTransactions = (transactionData || []).filter(tx => {
    const lead     = leads.find(l => l.id === tx.userId);
    const leadName = lead ? formatLeadName(lead) : '';
    const q        = searchQuery.toLowerCase();
    const searchOk = !q
      || (tx.id || '').toLowerCase().includes(q)
      || leadName.toLowerCase().includes(q)
      || (tx.type || '').toLowerCase().includes(q)
      || (tx.status || '').toLowerCase().includes(q)
      || (tx.currency || '').toLowerCase().includes(q);

    const typeOk   = typeFilter   === 'all' || (tx.type || '').toLowerCase() === typeFilter.toLowerCase();
    const statusOk = statusFilter === 'all' || (tx.status || '').toLowerCase() === statusFilter.toLowerCase();
    return searchOk && typeOk && statusOk;
  });

  const totalPages  = Math.max(1, Math.ceil(filteredTransactions.length / rowsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex  = (safeCurrentPage - 1) * rowsPerPage;
  const paginated   = filteredTransactions.slice(startIndex, startIndex + rowsPerPage);

  // ── UI ────────────────────────────────────────────────────────────────────
  return (
    <div id="transactions-section" className="aax-admin-section">
      {confirmDialog}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>📋 Transactions</h2>
        <button
          className="aax-btn-small"
          onClick={() => setShowCreate(v => !v)}
          style={{
            background: showCreate ? '#444A55' : '#f3ba2f',
            color: showCreate ? '#848E9C' : '#363B44',
            fontWeight: 700, padding: '8px 14px',
            border: 'none', borderRadius: 6, cursor: 'pointer',
          }}
        >
          {showCreate ? '✕ Close Form' : '➕ Add Transaction'}
        </button>
      </div>

      {/* ── Create / Manage form ─────────────────────────────────────────── */}
      {showCreate && (
        <div style={{ background: '#2A2E36', border: '1px solid #444A55', borderRadius: 10, padding: 20, marginBottom: 20 }}>
          <h3 style={{ marginTop: 0, marginBottom: 16, color: '#f3ba2f', fontSize: '1rem' }}>
            Add Transaction to Client Account
          </h3>

          {/* Step 1 – Lead picker */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>1. Choose a client</label>
            <input
              type="search"
              className="aax-search-input"
              placeholder="Search by name, email, phone…"
              value={leadSearch}
              onChange={e => setLeadSearch(e.target.value)}
              style={{ width: '100%', maxWidth: 460, marginBottom: 8 }}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 130, overflowY: 'auto', background: '#363B44', border: '1px solid #444A55', borderRadius: 6, padding: 8 }}>
              {matchingLeads.length === 0 ? (
                <span style={{ color: '#A8AEB8', fontSize: 12 }}>No matching clients.</span>
              ) : matchingLeads.map(l => (
                <button
                  key={l.id} type="button"
                  onClick={() => { setCreateLeadId(l.id); setLeadSearch(formatLeadName(l)); }}
                  style={{
                    padding: '4px 10px', borderRadius: 4, fontSize: 12, cursor: 'pointer',
                    background: createLeadId === l.id ? '#f3ba2f' : '#444A55',
                    color:      createLeadId === l.id ? '#363B44' : '#848E9C',
                    border: 'none', fontWeight: createLeadId === l.id ? 700 : 400,
                  }}
                >
                  {formatLeadName(l)}{l.email ? ` · ${l.email}` : ''}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2 – Transaction details (only after lead is selected) */}
          {selectedLead && (
            <>
              {/* Balance summary */}
              <div style={{ background: '#363B44', border: '1px solid #444A55', borderRadius: 8, padding: 12, marginBottom: 16, display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 11, color: '#a3adc0', fontWeight: 600, textTransform: 'uppercase', marginBottom: 4 }}>Client</div>
                  <div style={{ fontWeight: 700, color: '#f3ba2f' }}>{formatLeadName(selectedLead)}</div>
                  <div style={{ fontSize: 11, color: '#848E9C' }}>{selectedLead.email}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#a3adc0', fontWeight: 600, textTransform: 'uppercase', marginBottom: 4 }}>Balances</div>
                  <div style={{ fontSize: 12, color: '#e8eefc' }}>
                    {Object.entries(selectedLead.balances || {}).length === 0
                      ? <span style={{ color: '#848E9C' }}>none</span>
                      : Object.entries(selectedLead.balances).map(([k, v]) =>
                          <span key={k} style={{ marginRight: 10 }}><strong>{k.toUpperCase()}</strong> {Number(v).toLocaleString(undefined, { maximumFractionDigits: 6 })}</span>
                        )
                    }
                  </div>
                </div>
                {selectedLeadTxns.length > 0 && (
                  <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: '#848E9C' }}>{selectedLeadTxns.length} transaction(s)</span>
                    <button
                      type="button"
                      onClick={handleClearAll}
                      style={{ padding: '4px 10px', borderRadius: 4, fontSize: 12, cursor: 'pointer', background: 'rgba(246,70,93,.15)', color: '#F6465D', border: '1px solid rgba(246,70,93,.3)', fontWeight: 600 }}
                    >
                      🗑 Clear All History
                    </button>
                  </div>
                )}
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>2. Transaction details</label>
              </div>

              {/* Direction + Affect Balance */}
              <div style={{ display: 'flex', gap: 12, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                {/* Direction */}
                <div style={{ display: 'flex', gap: 8 }}>
                  {[{ val: 'credit', label: '+ Credit', color: '#0ECB81' }, { val: 'debit', label: '− Debit', color: '#F6465D' }].map(opt => (
                    <button
                      key={opt.val} type="button"
                      onClick={() => setCreateDirection(opt.val)}
                      style={{
                        padding: '6px 16px', borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                        border: createDirection === opt.val ? `2px solid ${opt.color}` : '2px solid #444A55',
                        background: createDirection === opt.val ? `rgba(${opt.color === '#0ECB81' ? '14,203,129' : '246,70,93'},.15)` : '#363B44',
                        color: createDirection === opt.val ? opt.color : '#848E9C',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Affect balance toggle */}
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginLeft: 'auto' }}>
                  <div
                    onClick={() => setCreateAffectBal(v => !v)}
                    style={{
                      width: 42, height: 24, borderRadius: 12, cursor: 'pointer', transition: 'background .2s',
                      background: createAffectBal ? '#f3ba2f' : '#444A55', position: 'relative',
                    }}
                  >
                    <span style={{
                      position: 'absolute', top: 3, left: createAffectBal ? 21 : 3,
                      width: 18, height: 18, borderRadius: '50%', background: '#fff',
                      transition: 'left .2s', display: 'block',
                    }} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 600, color: createAffectBal ? '#f3ba2f' : '#848E9C' }}>
                    {createAffectBal ? '⚡ Affects balance' : '📝 Record only'}
                  </span>
                </label>
              </div>

              {createAffectBal && !INJECTABLE_ASSETS.has(createCurrency) && (
                <div style={{ background: 'rgba(246,70,93,.1)', border: '1px solid rgba(246,70,93,.3)', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#F6465D' }}>
                  ⚠️ <strong>{createCurrency}</strong> has no balance column — switch to USD / BTC / ETH / USDT / CARD to affect the balance.
                </div>
              )}

              {/* Main fields grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 12 }}>
                {/* Type */}
                <div>
                  <label style={labelStyle}>Type</label>
                  <select className="search-dropdown" value={createType} onChange={e => setCreateType(e.target.value)} style={inputStyle}>
                    {TXN_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>

                {/* Custom type text */}
                {createType === '__custom__' && (
                  <div>
                    <label style={labelStyle}>Custom type label</label>
                    <input
                      type="text" className="aax-search-input" placeholder="e.g. Bonus, Chargeback…"
                      value={createCustomType} onChange={e => setCreateCustomType(e.target.value)}
                      style={inputStyle} maxLength={64}
                    />
                  </div>
                )}

                {/* Amount */}
                <div>
                  <label style={labelStyle}>Amount</label>
                  <input
                    type="number" min="0" step="0.0001" className="aax-search-input"
                    placeholder="0.00" value={createAmount}
                    onChange={e => setCreateAmount(e.target.value)} style={inputStyle}
                  />
                </div>

                {/* Fee */}
                <div>
                  <label style={labelStyle}>Fee (optional)</label>
                  <input
                    type="number" min="0" step="0.0001" className="aax-search-input"
                    placeholder="0.00" value={createFee}
                    onChange={e => setCreateFee(e.target.value)} style={inputStyle}
                  />
                </div>

                {/* Asset */}
                <div>
                  <label style={labelStyle}>Asset</label>
                  <select className="search-dropdown" value={createCurrency} onChange={e => setCreateCurrency(e.target.value)} style={inputStyle}>
                    {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                {/* Status */}
                <div>
                  <label style={labelStyle}>Status</label>
                  <select className="search-dropdown" value={createStatus} onChange={e => setCreateStatus(e.target.value)} style={inputStyle}>
                    {TXN_STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>

                {/* Date + time */}
                <div>
                  <label style={labelStyle}>Date &amp; Time</label>
                  <input
                    type="datetime-local" className="aax-search-input"
                    value={createDate} onChange={e => setCreateDate(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* Note */}
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Note / Description (optional)</label>
                <input
                  type="text" className="aax-search-input" placeholder="Reference, memo, or any note…"
                  value={createNote} onChange={e => setCreateNote(e.target.value)}
                  style={{ width: '100%' }} maxLength={500}
                />
              </div>

              {/* Preview */}
              {createAmount && parseFloat(createAmount) > 0 && (
                <div style={{ background: '#363B44', border: '1px solid #444A55', borderRadius: 6, padding: '10px 14px', marginBottom: 14, fontSize: 12, color: '#a3adc0' }}>
                  Preview: {badge(effectiveType || '—', TYPE_BADGE_STYLE(effectiveType))}
                  {' '}<strong style={{ color: createDirection === 'credit' ? '#0ECB81' : '#F6465D' }}>
                    {createDirection === 'credit' ? '+' : '−'}{parseFloat(createAmount).toFixed(4)} {createCurrency}
                  </strong>
                  {parseFloat(createFee) > 0 && <> (fee: {parseFloat(createFee).toFixed(4)} {createCurrency})</>}
                  {' '}→ {badge(createStatus, STATUS_BADGE_STYLE(createStatus))}
                  {' '}{createAffectBal
                    ? <span style={{ color: '#f3ba2f' }}>⚡ Balance will be updated</span>
                    : <span style={{ color: '#848E9C' }}>📝 Record only (no balance change)</span>
                  }
                </div>
              )}

              {/* Actions */}
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button
                  type="button" className="aax-btn-small"
                  onClick={() => { setCreateLeadId(''); setLeadSearch(''); setCreateAmount(''); setCreateFee(''); setCreateNote(''); setCreateCustomType(''); }}
                  style={{ background: '#444A55', color: '#848E9C', border: 'none', padding: '8px 14px', borderRadius: 4, cursor: 'pointer' }}
                >
                  Reset
                </button>
                <button
                  type="button" className="aax-btn-small btn-success"
                  onClick={handleCreateTransaction}
                  disabled={submitting || !createLeadId}
                  style={{ fontWeight: 700, padding: '8px 20px', opacity: submitting ? 0.7 : 1 }}
                >
                  {submitting ? '⏳ Saving…' : '✅ Add Transaction'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Global transaction list ──────────────────────────────────────── */}
      <div className="search-container">
        <input
          type="search" id="transaction-search" className="aax-search-input"
          placeholder="🔍 Search by ID, client, type, currency…"
          value={searchQuery} onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
        />
        <select className="search-dropdown" value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setCurrentPage(1); }}>
          <option value="all">All Types</option>
          {['Deposit','Withdrawal','Transfer','Refund','Trade','Card Top-Up','Adjustment'].map(t =>
            <option key={t} value={t.toLowerCase()}>{t}</option>
          )}
        </select>
        <select className="search-dropdown" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setCurrentPage(1); }}>
          <option value="all">All Statuses</option>
          {TXN_STATUS_OPTIONS.map(s => <option key={s} value={s.toLowerCase()}>{s}</option>)}
        </select>
      </div>

      <div className="aax-admin-table-container">
        <table className="aax-admin-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Client</th>
              <th>Type</th>
              <th>Amount</th>
              <th>Fee</th>
              <th>Asset</th>
              <th>Status</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="transactions-tbody">
            {paginated.length === 0 ? (
              <tr><td colSpan="9" style={{ textAlign: 'center', padding: '32px', color: '#a3adc0' }}>No transactions found.</td></tr>
            ) : paginated.map(tx => {
              const lead     = leads.find(l => l.id === tx.userId);
              const feeRate  = getEffectiveFee(tx);
              const dispFee  = tx.feeAmount != null && tx.feeAmount > 0
                ? tx.feeAmount
                : feeRate > 0 ? (Math.abs(parseFloat(tx.amount) || 0) * feeRate / 100) : 0;

              return (
                <tr key={tx.id}>
                  <td><code style={{ fontSize: '0.78rem' }}>{(tx.id || '').substring(0, 8)}…</code></td>
                  <td><strong>{lead ? formatLeadName(lead) : (tx.userName || 'N/A')}</strong></td>
                  <td>{badge(tx.type || '—', TYPE_BADGE_STYLE(tx.type))}</td>
                  <td>
                    <span style={{ color: (tx.amount || 0) >= 0 ? '#0ECB81' : '#F6465D', fontWeight: 600 }}>
                      {(tx.amount || 0) >= 0 ? '+' : ''}{(parseFloat(tx.amount) || 0).toFixed(2)}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.85rem', color: '#a3adc0' }}>
                    {dispFee > 0 ? `-${dispFee.toFixed(2)}` : '—'}
                  </td>
                  <td style={{ fontSize: '0.85rem' }}>{tx.currency}</td>
                  <td>{badge(tx.status || '—', STATUS_BADGE_STYLE(tx.status))}</td>
                  <td style={{ fontSize: '0.82rem' }}>{tx.date ? new Date(tx.date).toLocaleString() : '—'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {tx.status === 'pending' && (
                        <>
                          <button className="aax-btn-small btn-success" onClick={() => handleApprove(tx.id)} title="Approve">✅</button>
                          <button className="aax-btn-small btn-danger"  onClick={() => handleReject(tx.id)}  title="Reject">❌</button>
                        </>
                      )}
                      <button
                        className="aax-btn-small btn-danger"
                        onClick={() => handleDelete(tx)}
                        title="Delete transaction"
                        style={{ background: 'rgba(246,70,93,.1)', color: '#F6465D', border: '1px solid rgba(246,70,93,.25)', padding: '3px 8px' }}
                      >
                        🗑
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="aax-pagination">
        <div style={{ color: '#a3adc0', fontSize: '0.85rem' }}>
          {filteredTransactions.length > 0
            ? `Showing ${startIndex + 1}–${Math.min(startIndex + rowsPerPage, filteredTransactions.length)} of ${filteredTransactions.length}`
            : 'No results'}
        </div>
        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          <button className="aax-btn-small aax-pagination-btn-gold" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={safeCurrentPage === 1}>← Prev</button>
          {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => i + 1).map(i => (
            <button
              key={i} className="aax-btn-small" onClick={() => setCurrentPage(i)}
              style={{
                background: i === safeCurrentPage ? '#f3ba2f' : '#2A2E36',
                color:      i === safeCurrentPage ? '#1A1D23' : '#848E9C',
                fontWeight: i === safeCurrentPage ? 700 : 500,
                border:     i === safeCurrentPage ? '1px solid #f3ba2f' : '1px solid #3A3F4A',
              }}
            >{i}</button>
          ))}
          <button className="aax-btn-small aax-pagination-btn-gold" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={safeCurrentPage >= totalPages}>Next →</button>
        </div>
      </div>
    </div>
  );
};

export default Transactions;
