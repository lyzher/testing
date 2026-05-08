'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const NAV = [
  { href: '/holdings',    label: 'Holdings',                  icon: <IconGrid /> },
  { href: '/rebalancing', label: 'Rebalancing',               icon: <IconBalance /> },
  { href: '/funds-full',  label: 'Add Funds — Full',          icon: <IconFunds /> },
  { href: '/funds-vv',    label: 'Add Funds — VOO/VGT',       icon: <IconFunds2 /> },
  { href: '/records',     label: 'Investment Records',        icon: <IconList /> },
];

const SC: Record<string, string> = { VOO: 'sc-voo', VGT: 'sc-vgt', VXUS: 'sc-vxus', BND: 'sc-bnd', GLD: 'sc-gld' };

export function symBadge(sym: string) {
  return <span className={`h-sym-badge ${SC[sym] ?? 'sc-vgt'}`}>{sym}</span>;
}

export function symCell(sym: string) {
  return (
    <div className="sym-cell">
      {symBadge(sym)}
      <span style={{ color: 'var(--muted)', fontSize: 12 }}>{sym}</span>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [myt, setMyt]     = useState('--:--:--');
  const [mktOpen, setMktOpen] = useState<boolean | null>(null);
  const [cd, setCd]       = useState('--:--:--');
  const [cdLbl, setCdLbl] = useState('Countdown');
  const [fx, setFx]       = useState('—');
  const [fxBadge, setFxBadge] = useState('');
  const cdRef = useRef<{ label: string; seconds: number; ts: number } | null>(null);
  const lastMktFetch = useRef(0);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
      }).formatToParts(now);
      const g = (k: string) => parts.find(p => p.type === k)?.value ?? '00';
      setMyt(`${g('hour')}:${g('minute')}:${g('second')}`);

      if (cdRef.current) {
        const elapsed = Math.floor((Date.now() - cdRef.current.ts) / 1000);
        const rem = Math.max(0, cdRef.current.seconds - elapsed);
        if (rem > 0) {
          const d = Math.floor(rem / 86400), h = Math.floor((rem % 86400) / 3600);
          const m = Math.floor((rem % 3600) / 60), s = rem % 60;
          const fmt = d > 0
            ? `${d}d ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
            : `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'00')}`;
          setCdLbl(cdRef.current.label);
          setCd(fmt);
        }
      }

      if (Date.now() - lastMktFetch.current > 60000) {
        lastMktFetch.current = Date.now();
        fetch('/api/market-status').then(r => r.json()).then(d => {
          if (d.success) {
            setMktOpen(d.status === 'open');
            if (d.countdown) cdRef.current = { ...d.countdown, ts: Date.now() };
          }
        }).catch(() => {});
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const load = () => {
      fetch('/api/exchange-rate').then(r => r.json()).then(d => {
        setFx(d.rate ? d.rate.toFixed(4) : '—');
        setFxBadge(d.success ? 'badge-live' : d.is_fallback ? 'badge-fb' : 'badge-err');
      }).catch(() => { setFxBadge('badge-err'); });
    };
    load();
    const id = setInterval(load, 300000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">Port<span>folio</span></div>
        <nav className="nav-section">
          <div className="nav-label">Navigation</div>
          {NAV.map(n => (
            <Link key={n.href} href={n.href} className={`nav-item${path.startsWith(n.href) ? ' active' : ''}`}>
              {n.icon} {n.label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <span>MYT {myt}</span>
          <span style={{ color: 'var(--border)' }}>·</span>
          <span className={`mkt-dot${mktOpen === true ? ' open' : ''}`} />
          <span style={{ color: mktOpen === true ? 'var(--green)' : 'var(--muted)' }}>
            {mktOpen === true ? '盘中' : mktOpen === false ? 'Closed' : '—'}
          </span>
          <span style={{ color: 'var(--border)' }}>·</span>
          <span>{cdLbl}: {cd}</span>
          <span style={{ marginLeft: 'auto' }}>USD/MYR {fx}</span>
          {fxBadge && <span className={`badge ${fxBadge}`}>{fxBadge === 'badge-live' ? 'Live' : fxBadge === 'badge-fb' ? 'Fallback' : 'Error'}</span>}
        </header>
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}

function IconGrid() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>;
}
function IconBalance() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20M2 7l10-5 10 5M2 17l10 5 10-5"/></svg>;
}
function IconFunds() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg>;
}
function IconFunds2() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M8 12h8M12 8v4"/></svg>;
}
function IconList() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>;
}
