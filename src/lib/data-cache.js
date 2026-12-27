// In-memory Stale-While-Revalidate (SWR) store scoped to the active authenticated user.
const cacheStore = new Map();
let activeScopeKey = "anon";

/**
 * Scope cache entries to the currently signed-in user ID so switching accounts
 * never exposes data from a previous session.
 */
export function setCacheScope(scopeKey) {
  const next = scopeKey ? String(scopeKey) : "anon";
  if (next !== activeScopeKey) {
    cacheStore.clear();
    activeScopeKey = next;
  }
}

export function clearAllCache() {
  cacheStore.clear();
}

export function getCachedData(key) {
  const entry = cacheStore.get(`${activeScopeKey}::${key}`);
  return entry ? entry.data : undefined;
}

export function hasCachedData(key) {
  return cacheStore.has(`${activeScopeKey}::${key}`);
}

export function setCachedData(key, data) {
  cacheStore.set(`${activeScopeKey}::${key}`, {
    data,
    updatedAt: Date.now(),
  });
  return data;
}

export function invalidateCache(key) {
  cacheStore.delete(`${activeScopeKey}::${key}`);
}

export function invalidateCachePrefix(prefix) {
  const scopedPrefix = `${activeScopeKey}::${prefix}`;
  for (const k of cacheStore.keys()) {
    if (k.startsWith(scopedPrefix)) {
      cacheStore.delete(k);
    }
  }
}
