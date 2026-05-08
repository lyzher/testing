'use client';

import { useEffect, useRef, useState } from 'react';
import { symCell } from '@/components/AppShell';

const SYMS = ['VOO', 'VGT', 'VXUS', 'BND', 'GLD'];
const TARGETS: Record<string, number> = { VOO: 45, VGT: 10, VXUS: 5, BND: 30, GLD: 10 };
const SC: Record<string, string> = { VOO: 'sc-voo', VGT: 'sc-vgt', VXUS: 'sc-vxus', BND: 'sc-bnd', GLD: 'sc-gld' };

interface Allocation { symbol: string; value: number; percentage: number; }
interface InvSummary { symbol: string; total: number; }

let globalPrices: Record<string, number> = {};
let globalAlloc: Allocation[] = [];
let globalFx: number | null = null;

export default function HoldingsPage() {
  const [shares, setShares]     = useState<Record<string, string>>({});
  const [avgMap, setAvgMap]     = useState<Record<string, number>>({});
  const [prices, setPrices]     = useState<Record<string, number>>({});
  const [alloc, setAlloc]       = useState<Allocation[]>([]);
  const [totalVal, setTotalVal] = useState<number | null>(null);
  const [invSum, setInvSum]     = useState<InvSummary[]>([]);
  const [loading, setLoading]   = useState(false);
  const [toast, setToast]       = useState<{ msg: string; type: string } | null>(null);
  const fxRef = useRef<number | null>(null);

  function showToast(msg: string, type = 'info') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  }

  useEffect(() => {
    fetch('/api/exchange-rate').then(r => r.json()).then(d => {
      if (d.rate) { fxRef.current = d.rate; globalFx = d.rate; }
    });
    Promise.all([
      fetch('/api/holdings').then(r => r.json()),
    ]).then(([hr]) => {
      const map: Record<string, string> = {};
      const avgM: Record<string, number> = {};
      if (hr.success && hr.holdings) {
        hr.holdings.forEach((h: { symbol: string; shares: number; average_price: number }) => {
          map[h.symbol] = h.shares ? String(h.shares) : '';
          avgM[h.symbol] = h.average_price ?? 0;
        });
      }
      setShares(map);
      setAvgMap(avgM);
      // auto-refresh on load
      autoRefresh(map, avgM);
    });

    fetch('/api/investments').then(r => r.json()).then(d => {
      if (d.success && d.records) {
        const tot: Record<string, number> = {};
        d.records.forEach((r: { symbol: string; investment_amount: number }) => {
          tot[r.symbol] = (tot[r.symbol] ?? 0) + r.investment_amount;
        });
        setInvSum(Object.keys(tot).sort().map(s => ({ symbol: s, total: tot[s] })));
      }
    });
  }, []);

  async function autoRefresh(sharesMap: Record<string, string>, avgM: Record<string, number>) {
    const syms = SYMS.filter(s => parseFloat(sharesMap[s] ?? '0') > 0);
    if (!syms.length) return;
    const pr = await fetch('/api/prices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbols: SYMS }) }).then(r => r.json());
    if (pr.success) {
      setPrices(pr.prices);
      globalPrices = pr.prices;
      calcAlloc(sharesMap, avgM, pr.prices);
    }
  }

  async function handleRefresh() {
    setLoading(true);
    try {
      const pr = await fetch('/api/prices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbols: SYMS }) }).then(r => r.json());
      if (pr.success) {
        setPrices(pr.prices);
        globalPrices = pr.prices;
        await calcAlloc(shares, avgMap, pr.prices);
        if (fxRef.current) {
          const fxr = await fetch('/api/exchange-rate').then(r => r.json());
          if (fxr.rate) { fxRef.current = fxr.rate; globalFx = fxr.rate; }
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function calcAlloc(sharesMap: Record<string, string>, avgM: Record<string, number>, pr: Record<string, number>) {
    const holdings = SYMS
      .map(s => ({ symbol: s, shares: parseFloat(sharesMap[s] ?? '0') || 0, price: pr[s] ?? 0, average_price: avgM[s] ?? 0 }))
      .filter(h => h.shares > 0 && h.price > 0);
    if (!holdings.length) return;

    const r = await fetch('/api/calculate/allocation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ holdings }) }).then(r => r.json());
    if (r.success) {
      setAlloc(r.data.allocations);
      setTotalVal(r.data.total_value);
      globalAlloc = r.data.allocations;
      // save holdings
      await fetch('/api/holdings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ holdings }) });
    }
  }

  return (
    <div>
      <div className="page-title">Holdings</div>
      <div className="page-sub">Enter your share counts — prices auto-load on refresh</div>

      <div className="holdings-grid">
        {SYMS.map(sym => (
          <div key={sym} className="h-card">
            <span className={`h-sym-badge ${SC[sym]}`}>{sym}</span>
            <div className="h-label">Shares</div>
            <input className="h-input" type="number" step="0.0001" placeholder="0.0000"
              value={shares[sym] ?? ''}
              onChange={e => setShares(p => ({ ...p, [sym]: e.target.value }))} />
            <div className="h-label">Live Price</div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{prices[sym] ? `$${prices[sym].toFixed(3)}` : '—'}</div>
            <div className="h-label">Avg Cost</div>
            <div style={{ fontSize: 13, color: '#60a5fa' }}>{avgMap[sym] > 0 ? `$${avgMap[sym].toFixed(3)}` : '—'}</div>
          </div>
        ))}
      </div>

      <button className="btn btn-primary" onClick={handleRefresh} disabled={loading} style={{ marginBottom: 24 }}>
        {loading ? 'Refreshing…' : 'Refresh & Recalculate'}
      </button>

      {alloc.length > 0 && totalVal !== null && (
        <>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 16 }}>
            <span style={{ color: 'var(--muted)', fontSize: 12 }}>Total Value</span>
            <span style={{ color: 'var(--muted)' }}>·</span>
            <span style={{ fontSize: 22, fontWeight: 700 }}>${totalVal.toFixed(2)}</span>
          </div>
          <div className="dtable-wrap" style={{ marginBottom: 24 }}>
            <table className="dtable">
              <thead><tr>
                <th style={{ textAlign: 'left' }}>ETF</th>
                <th>Value</th><th>Current %</th><th>Target %</th><th>Diff</th>
                <th style={{ textAlign: 'left', minWidth: 140 }}>Weight</th>
              </tr></thead>
              <tbody>
                {alloc.map(a => {
                  const tgt = TARGETS[a.symbol] ?? 0;
                  const diff = a.percentage - tgt;
                  const dc = diff > 1 ? 't-pos' : diff < -1 ? 't-neg' : 't-muted';
                  return (
                    <tr key={a.symbol}>
                      <td>{symCell(a.symbol)}</td>
                      <td className="t-bold">${a.value.toFixed(2)}</td>
                      <td className="t-bold">{a.percentage.toFixed(2)}%</td>
                      <td className="t-muted">{tgt}%</td>
                      <td className={dc}>{(diff >= 0 ? '+' : '')}{diff.toFixed(1)}%</td>
                      <td style={{ textAlign: 'left' }}>
                        <div className="bar-wrap"><div className="bar-fill" style={{ width: `${Math.min(a.percentage, 100)}%` }} /></div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: 'var(--muted)' }}>Investment Summary</div>
      {invSum.length > 0 ? (
        <div className="dtable-wrap">
          <table className="dtable">
            <thead><tr><th style={{ textAlign: 'left' }}>ETF</th><th>Total Invested</th></tr></thead>
            <tbody>
              {invSum.map(r => (
                <tr key={r.symbol}><td>{symCell(r.symbol)}</td><td className="t-bold">${r.total.toFixed(2)}</td></tr>
              ))}
            </tbody>
            <tfoot><tr><td>Total</td><td className="t-bold">${invSum.reduce((s, r) => s + r.total, 0).toFixed(2)}</td></tr></tfoot>
          </table>
        </div>
      ) : (
        <div className="empty" style={{ padding: 28 }}><p>No investment records yet. Add them under <strong>Investment Records</strong>.</p></div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}

export { globalPrices, globalAlloc, globalFx };
