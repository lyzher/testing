'use client';

import { useEffect, useState } from 'react';
import { symCell } from '@/components/AppShell';

const SYMS = ['VOO', 'VGT', 'VXUS', 'BND', 'GLD'];
const PER = 5;

interface Record { id: number; symbol: string; investment_amount: number; price_per_share: number; shares: number; created_at: string; }

export default function RecordsPage() {
  const [records, setRecords]     = useState<Record[]>([]);
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [sym, setSym]             = useState('');
  const [amt, setAmt]             = useState('');
  const [price, setPrice]         = useState('');
  const [saving, setSaving]       = useState(false);
  const [toast, setToast]         = useState<{ msg: string; type: string } | null>(null);

  function showToast(msg: string, type = 'info') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  }

  async function loadRecords() {
    setLoading(true);
    const r = await fetch('/api/investments').then(r => r.json());
    if (r.success) { setRecords(r.records ?? []); setPage(1); }
    setLoading(false);
  }

  useEffect(() => { loadRecords(); }, []);

  async function saveRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!sym) { showToast('Select a symbol', 'warning'); return; }
    const a = parseFloat(amt), p = parseFloat(price);
    if (!a || a <= 0) { showToast('Enter a valid amount', 'warning'); return; }
    if (!p || p <= 0) { showToast('Enter a valid price', 'warning'); return; }
    setSaving(true);
    const r = await fetch('/api/investments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: sym, investment_amount: a, price_per_share: p }) }).then(r => r.json());
    if (r.success) { showToast('Record saved', 'success'); setShowModal(false); setSym(''); setAmt(''); setPrice(''); loadRecords(); }
    else showToast(r.error ?? 'Save failed', 'error');
    setSaving(false);
  }

  const total = records.length;
  const tp    = Math.ceil(total / PER);
  const pg    = Math.min(Math.max(page, 1), tp || 1);
  const slice = records.slice((pg - 1) * PER, pg * PER);
  const tInv  = records.reduce((s, r) => s + r.investment_amount, 0);
  const tSh   = records.reduce((s, r) => s + r.shares, 0);

  const sharesPreview = parseFloat(amt) > 0 && parseFloat(price) > 0 ? (parseFloat(amt) / parseFloat(price)).toFixed(6) : '—';

  const pgNums: number[] = [];
  const half = 2;
  let sp = Math.max(1, pg - half), ep = Math.min(tp, sp + 4);
  if (ep - sp < 4) sp = Math.max(1, ep - 4);
  for (let i = sp; i <= ep; i++) pgNums.push(i);

  return (
    <div>
      <div className="page-title">Investment Records</div>
      <div className="page-sub">Manual log of every purchase</div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <button className="btn btn-secondary" onClick={loadRecords} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Add Record</button>
      </div>

      {records.length > 0 ? (
        <>
          <div className="dtable-wrap">
            <table className="dtable">
              <thead><tr>
                <th style={{ textAlign: 'left' }}>Date</th>
                <th style={{ textAlign: 'left' }}>ETF</th>
                <th>Amount</th><th>Price / Share</th><th>Shares</th>
              </tr></thead>
              <tbody>
                {slice.map(r => {
                  const dt = new Date(r.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                  return (
                    <tr key={r.id}>
                      <td style={{ textAlign: 'left', color: 'var(--muted)', fontSize: 12 }}>{dt}</td>
                      <td>{symCell(r.symbol)}</td>
                      <td className="t-bold">${r.investment_amount.toFixed(2)}</td>
                      <td>${r.price_per_share.toFixed(4)}</td>
                      <td className="t-em">{r.shares.toFixed(6)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr>
                <td>Total</td><td></td>
                <td className="t-bold">${tInv.toFixed(2)}</td>
                <td></td>
                <td className="t-em">{tSh.toFixed(6)}</td>
              </tr></tfoot>
            </table>
          </div>

          {tp > 1 && (
            <div className="pg-bar">
              <span className="pg-info">Showing {(pg - 1) * PER + 1}–{Math.min(pg * PER, total)} of {total}</span>
              <button className="pgbtn" onClick={() => setPage(p => p - 1)} disabled={pg === 1}>‹</button>
              {sp > 1 && <><button className="pgbtn" onClick={() => setPage(1)}>1</button>{sp > 2 && <span className="t-muted" style={{ padding: '0 4px' }}>…</span>}</>}
              {pgNums.map(n => <button key={n} className={`pgbtn${n === pg ? ' cur' : ''}`} onClick={() => setPage(n)}>{n}</button>)}
              {ep < tp && <>{ep < tp - 1 && <span className="t-muted" style={{ padding: '0 4px' }}>…</span>}<button className="pgbtn" onClick={() => setPage(tp)}>{tp}</button></>}
              <button className="pgbtn" onClick={() => setPage(p => p + 1)} disabled={pg === tp}>›</button>
            </div>
          )}
        </>
      ) : (
        <div className="empty"><p>No records yet. Click <strong>Add Record</strong> to log your first purchase.</p></div>
      )}

      {showModal && (
        <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="modal">
            <div className="modal-title">Add Investment Record</div>
            <form onSubmit={saveRecord}>
              <div style={{ marginBottom: 14 }}>
                <label className="label">Symbol</label>
                <div className="sym-picker">
                  {SYMS.map(s => (
                    <button key={s} type="button" className={`spick${sym === s ? ' active' : ''}`} onClick={() => setSym(s)}>{s}</button>
                  ))}
                </div>
              </div>
              <div style={{ marginBottom: 14 }}>
                <label className="label">Investment Amount (USD)</label>
                <input className="input" style={{ width: '100%' }} type="number" step="0.01" min="0" placeholder="e.g. 500.00" value={amt} onChange={e => setAmt(e.target.value)} />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label className="label">Price Per Share (USD)</label>
                <input className="input" style={{ width: '100%' }} type="number" step="0.0001" min="0" placeholder="e.g. 450.00" value={price} onChange={e => setPrice(e.target.value)} />
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>Shares to receive: <strong style={{ color: 'var(--accent)' }}>{sharesPreview}</strong></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save Record'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
