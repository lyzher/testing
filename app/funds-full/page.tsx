'use client';

import { useState } from 'react';
import { symCell } from '@/components/AppShell';

const SYMS = ['VOO', 'VGT', 'VXUS', 'BND', 'GLD'];
const TARGETS = [
  { symbol: 'VOO',  target: 45 },
  { symbol: 'VGT',  target: 10 },
  { symbol: 'VXUS', target: 5  },
  { symbol: 'BND',  target: 30 },
  { symbol: 'GLD',  target: 10 },
];

interface Purchase {
  symbol: string; shares: number; price: number; gross_amount: number; net_amount: number;
  fees: { platform_fee: number; stamp_duty: number; total_fees: number };
}
interface NewAlloc { symbol: string; new_percentage: number; target_percentage?: number; }
interface Result { purchases: Purchase[]; new_allocations: NewAlloc[]; total_amount: number; total_fees: number; net_amount: number; }

export default function FundsFullPage() {
  const [amount, setAmount]   = useState('');
  const [mode, setMode]       = useState<'rebalanced' | 'direct'>('rebalanced');
  const [result, setResult]   = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast]     = useState<{ msg: string; type: string } | null>(null);
  const allocMapRef           = { current: {} as Record<string, number> };

  function showToast(msg: string, type = 'info') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  }

  async function calculate() {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { showToast('Enter a valid amount', 'warning'); return; }
    setLoading(true);
    try {
      const [hr, pr, fxr] = await Promise.all([
        fetch('/api/holdings').then(r => r.json()),
        fetch('/api/prices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbols: SYMS }) }).then(r => r.json()),
        fetch('/api/exchange-rate').then(r => r.json()),
      ]);

      const holdings = (hr.holdings ?? []).filter((h: { symbol: string; shares: number }) => h.shares > 0).map((h: { symbol: string; shares: number }) => ({
        symbol: h.symbol, shares: h.shares, price: pr.prices[h.symbol] ?? 0,
      })).filter((h: { price: number }) => h.price > 0);

      if (!holdings.length) { showToast('No holdings loaded. Set shares on Holdings page first.', 'warning'); return; }

      const allocR = await fetch('/api/calculate/allocation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ holdings }) }).then(r => r.json());
      if (!allocR.success) { showToast('Allocation error', 'error'); return; }

      allocR.data.allocations.forEach((a: { symbol: string; percentage: number }) => { allocMapRef.current[a.symbol] = a.percentage; });

      const body: Record<string, unknown> = { current_allocations: allocR.data.allocations, amount: amt, prices: pr.prices, mode, exchange_rate: fxr.rate ?? null };
      if (mode === 'rebalanced') body.target_allocation = TARGETS;

      const r2 = await fetch('/api/calculate/funds', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
      if (r2.success) setResult(r2.data);
      else showToast(r2.error ?? 'Error', 'error');
    } finally {
      setLoading(false);
    }
  }

  const nm = result ? Object.fromEntries((result.new_allocations ?? []).map(a => [a.symbol, a.new_percentage])) : {};

  return (
    <div>
      <div className="page-title">Add Funds — Full Portfolio</div>
      <div className="page-sub">Calculate how to deploy new USD across all 5 ETFs</div>

      <div className="form-row">
        <div className="form-group">
          <label className="label">USD Amount</label>
          <input className="input" type="number" placeholder="e.g. 1000" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} style={{ width: 180 }} />
        </div>
        <div className="form-group">
          <label className="label">Mode</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className={`mode-btn${mode === 'rebalanced' ? ' active' : ''}`} onClick={() => setMode('rebalanced')}>Rebalanced</button>
            <button className={`mode-btn${mode === 'direct' ? ' active' : ''}`} onClick={() => setMode('direct')}>Direct</button>
          </div>
        </div>
        <button className="btn btn-primary" onClick={calculate} disabled={loading} style={{ marginTop: 18 }}>
          {loading ? 'Calculating…' : 'Calculate'}
        </button>
      </div>

      {result && (
        <>
          <div style={{ display: 'flex', gap: 24, marginBottom: 16, fontSize: 13 }}>
            <span><span className="t-muted">Amount </span><strong>${result.total_amount.toFixed(2)}</strong></span>
            <span><span className="t-muted">Fees </span><span className="t-neg">${result.total_fees.toFixed(2)}</span></span>
            <span><span className="t-muted">Net </span><strong className="t-pos">${result.net_amount.toFixed(2)}</strong></span>
          </div>
          <div className="dtable-wrap">
            <table className="dtable">
              <thead><tr>
                <th style={{ textAlign: 'left' }}>ETF</th>
                <th>Shares to Buy</th><th>Price</th><th>Gross</th>
                <th>Fees</th><th>Net</th><th>Before %</th><th>After %</th>
              </tr></thead>
              <tbody>
                {result.purchases.map(p => {
                  const f = p.fees;
                  const fh = f && f.total_fees > 0
                    ? <div className="fee-block"><div className="fee-row">Platform ${f.platform_fee.toFixed(2)}</div><div className="fee-row">Stamp ${f.stamp_duty.toFixed(2)}</div><div className="fee-ttl">${f.total_fees.toFixed(2)}</div></div>
                    : <span className="t-muted">—</span>;
                  const before = allocMapRef.current[p.symbol];
                  const after  = nm[p.symbol];
                  return (
                    <tr key={p.symbol}>
                      <td>{symCell(p.symbol)}</td>
                      <td className="t-em">{p.shares.toFixed(4)}</td>
                      <td>${p.price.toFixed(3)}</td>
                      <td className="t-bold">${p.gross_amount.toFixed(2)}</td>
                      <td>{fh}</td>
                      <td className="t-bold">${p.net_amount.toFixed(2)}</td>
                      <td className="t-muted">{before !== undefined ? before.toFixed(2) : '—'}%</td>
                      <td className="t-em">{after !== undefined ? after.toFixed(2) : '—'}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
