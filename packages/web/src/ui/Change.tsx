import { pct } from './format.ts';

export function Change({ value, size = 'md' }: { value: number | null; size?: 'sm' | 'md' }) {
  if (value === null) return <span className={`change change-${size} change-none`}>—</span>;
  const dir = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
  return (
    <span className={`change change-${size} change-${dir}`}>
      {dir !== 'flat' && (
        <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
          {dir === 'down' ? <path d="M0 2h8L4 7z" fill="currentColor" /> : <path d="M0 6h8L4 1z" fill="currentColor" />}
        </svg>
      )}
      {pct(value).replace(/^[+−]/, '')}
    </span>
  );
}
