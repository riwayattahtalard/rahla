// Admin session. The access token (1 h) lives in memory only; the refresh
// token in sessionStorage, which the browser clears when the tab closes.
// Nothing outlives the tab, unlike localStorage, where a token stayed readable
// by any script on this origin until it expired.
const REFRESH_KEY = 'admin_refresh_token';
const LEGACY_KEYS = ['admin_token', 'admin_refresh_token'];

export function createSession(storage, legacy) {
  let accessToken = null;
  // Tokens left by older versions of the panel: drop them.
  try { for (const k of LEGACY_KEYS) legacy?.removeItem(k); } catch { /* storage blocked */ }

  const read = () => { try { return storage?.getItem(REFRESH_KEY) || null; } catch { return null; } };

  return {
    accessToken: () => accessToken,
    refreshToken: read,
    /** Signed in: either a live access token or one that can be renewed. */
    active: () => Boolean(accessToken || read()),
    save({ access_token, refresh_token }) {
      accessToken = access_token || null;
      try {
        if (refresh_token) storage?.setItem(REFRESH_KEY, refresh_token);
      } catch { /* storage blocked: the session lasts until the page reloads */ }
    },
    clear() {
      accessToken = null;
      try { storage?.removeItem(REFRESH_KEY); } catch { /* nothing to clear */ }
    },
  };
}

const browser = typeof window !== 'undefined';
export const session = createSession(
  browser ? window.sessionStorage : null,
  browser ? window.localStorage : null,
);
