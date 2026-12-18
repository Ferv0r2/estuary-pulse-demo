// A stand-in for the CDN in front of the read API. It keeps the last good copy of each screen for as
// long as the response's stale-if-error allows, and serves it when the origin cannot be reached.
// A 410 from the origin deletes the copy, so a retracted story cannot come back from the cache.

const PREFIX = 'pulse.edge:';
type Entry = { body: unknown; storedAt: number; staleIfError: number };

const memory = new Map<string, Entry>();

function read(path: string): Entry | null {
  const hit = memory.get(path);
  if (hit) return hit;
  try {
    const raw = localStorage.getItem(PREFIX + path);
    return raw ? (JSON.parse(raw) as Entry) : null;
  } catch {
    return null;
  }
}

export const edge = {
  store(path: string, body: unknown, cacheControl: string | null) {
    const staleIfError = Number(cacheControl?.match(/stale-if-error=(\d+)/)?.[1] ?? 0);
    if (!staleIfError) return;
    const entry: Entry = { body, storedAt: Date.now(), staleIfError };
    memory.set(path, entry);
    try {
      localStorage.setItem(PREFIX + path, JSON.stringify(entry));
    } catch {
      // Memory copy only.
    }
  },
  /** The cached copy, if it is still inside its stale-if-error window. */
  fallback(path: string): { body: unknown; storedAt: number } | null {
    const e = read(path);
    if (!e || Date.now() - e.storedAt > e.staleIfError * 1000) return null;
    return e;
  },
  drop(path: string) {
    memory.delete(path);
    try {
      localStorage.removeItem(PREFIX + path);
    } catch {
      // Nothing stored.
    }
  },
};
