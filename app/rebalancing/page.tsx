'use client';

import { useEffect, useState } from 'react';
import { symCell } from '@/components/AppShell';

const TARGETS = [
  { symbol: 'VOO',  target: 45 },
  { symbol: 'VGT',  target: 10 },
  { symbol: 'VXUS', target: 5  },
  { symbol: 'BND',  target: 30 },
  { symbol: 'GLD',  target: 10 },
];
const SYMS = TARGETS.map(t => t.symbol);

interface Adjustment {
  symbol: string;
  current_value: number;
  target_value: number;
  difference: number;
  shares_to_adjust: number;
  action: 'BUY' | 'SELL' | 'HOLD';
  fees: { platform_fee: number; stamp_duty: number; total_fees: number } | null;
}

export default function RebalancingPage() {
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [totalVal, setTotalVal]       = useState<number | null>(null);
  const [loading, setLoading]         = useState(false);
  const [toast, setToast]             = useState<{ msg: string; type: string } | null>(null);

  function showToast(msg: string, type = 'info') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  }

  async function load() {
    setLoading(true);
    try {
      const [hr, pr, fxr] = await Promise.all([
        fetch('/api/holdings').then(r => r.json()),
        fetch('/api/prices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbols: SYMS }) }).then(r => r.json()),
        fetch('/api/exchange-rate').then(r => r.json()),
      ]);

      if (!hr.success || !pr.success) { showToast('Failed to load data', 'error'); return; }

      const holdings = (hr.holdings ?? []).filter((h: { symbol: string; shares: number }) => h.shares > 0).map((h: { symbol: string; shares: number }) => ({
        symbol: h.symbol, shares: h.shares, price: pr.prices[h.symbol] ?? 0,
      })).filter((h: { price: number }) => h.price > 0);

      if (!holdings.length) { showToast('No holdings loaded. Set shares on the Holdings page first.', 'warning'); return; }

      const allocR = await fetch('/api/calculate/allocation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ holdings }) }).then(r => r.json());
      if (!allocR.success) return;

      const rebalR = await fetch('/api/calculate/rebalancing', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_allocations: allocR.data.allocations, target_allocation: TARGETS, prices: pr.prices, exchange_rate: fxr.rate ?? null }),
      }).then(r => r.json());

      if (rebalR.success) {
        setAdjustments(rebalR.adjustments);
        setTotalVal(rebalR.total_value);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="page-title">Rebalancing</div>
      <div className="page-sub">Target: VOO 45% · VGT 10% · VXUS 5% · BND 30% · GLD 10%</div>

      <button className="btn btn-primary" onClick={load} disabled={loading} style={{ marginBottom: 20 }}>
        {loading ? 'Refreshing…' : 'Refresh Prices'}
      </button>

      {adjustments.length > 0 && (
        <div className="dtable-wrap">
          <table className="dtable">
            <thead><tr>
              <th style={{ textAlign: 'left' }}>ETF</th>
              <th>Current Value</th><th>Target Value</th><th>Target %</th>
              <th>Difference</th><th>Fees (BUY only)</th><th>Shares</th>
              <th style={{ textAlign: 'center' }}>Action</th>
            </tr></thead>
            <tbody>
              {adjustments.map(a => {
                const pct = totalVal && totalVal > 0 ? (a.target_value / totalVal * 100) : 0;
                const f = a.fees;
                const fh = f && f.total_fees > 0
                  ? <div className="fee-block"><div className="fee-row">Platform ${f.platform_fee.toFixed(2)}</div><div className="fee-row">Stamp ${f.stamp_duty.toFixed(2)}</div><div className="fee-ttl">Total ${f.total_fees.toFixed(2)}</div></div>
                  : <span className="t-muted">—</span>;
                return (
                  <tr key={a.symbol}>
                    <td>{symCell(a.symbol)}</td>
                    <td className="t-bold">${a.current_value.toFixed(2)}</td>
                    <td>${a.target_value.toFixed(2)}</td>
                    <td>{pct.toFixed(1)}%</td>
                    <td className={a.difference >= 0 ? 't-pos' : 't-neg'}>{a.difference >= 0 ? '+' : ''}${a.difference.toFixed(2)}</td>
                    <td>{fh}</td>
                    <td className="t-em">{a.shares_to_adjust.toFixed(4)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`chip chip-${a.action.toLowerCase()}`}>{a.action}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !adjustments.length && (
        <div className="empty"><p>No data. Make sure you have shares set on the Holdings page.</p></div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
