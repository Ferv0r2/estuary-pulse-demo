import type { ReactNode } from 'react';
import { demo, useDemo } from '../data/demo-state.ts';
import { href, type Route } from '../router.ts';
import { CloudOff } from './icons.tsx';

export function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--accent)" />
      <path d="M6 9.5c4 0 5 4.5 8 4.5s4-4.5 8-4.5" stroke="#06130F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M6 18.5c4 0 5-4.5 8-4.5s4 4.5 8 4.5" stroke="#06130F" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

export function TopBar({ route, mode }: { route: Route; mode: 'server' | 'static' }) {
  const { apiDown } = useDemo();
  const tab = (to: string, label: string, on: boolean, testId: string) => (
    <a href={to} className={`nav-tab ${on ? 'is-on' : ''}`} data-testid={testId}>
      {label}
    </a>
  );
  return (
    <header className="topbar">
      <div className="topbar-left">
        <a className="brand" href={href.home()}>
          <Logo />
          <span className="brand-name">Estuary</span>
          <span className="brand-tag">Pulse</span>
        </a>
        <nav className="nav">
          {tab(href.home(), 'Markets', route.page !== 'console', 'nav-home')}
          {tab(href.console(), 'Publishing console', route.page === 'console', 'nav-console')}
        </nav>
      </div>
      <div className="topbar-right">
        <button
          type="button"
          className={`status-pill ${apiDown ? 'is-down' : ''}`}
          onClick={() => demo.set({ apiDown: !apiDown })}
          title="Toggle the API outage simulation"
          data-testid="api-pill"
        >
          {apiDown ? <CloudOff size={14} /> : <span className="net-dot" />}
          {apiDown ? 'API down' : mode === 'static' ? 'Static replay' : 'Live API'}
        </button>
        <span className="account-pill">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <rect x="3" y="6" width="18" height="13" rx="3" />
            <path d="M16 12.5h2M3 9h18" />
          </svg>
          <span className="mono">0x34e7…93a0</span>
        </span>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer tiny">
      <span>Demo: fictional news and prices.</span>
      <span>Estuary, publishers, companies and people in headlines are invented. Coin logos via CoinMarketCap. Publisher marks are AI-generated.</span>
    </footer>
  );
}

export const Page = ({ children, wide }: { children: ReactNode; wide?: boolean }) => <main className={`page ${wide ? 'page-wide' : ''}`}>{children}</main>;
