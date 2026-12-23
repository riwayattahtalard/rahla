// The outbox: what the user did while our server couldn't be reached
// (lessons, azkar, reading, bookmarks…), kept on the phone and sent in order
// once it answers again. Each request keeps its id (Idempotency-Key: the
// server never counts it twice) and its time (X-Occurred-At: it counts on
// the day it was done). Pure: the storage and the sender are passed in.

/**
 * What to do with a queued request after an attempt, from the HTTP status
 * (undefined: no answer at all). 'done' | 'retry' | 'drop'.
 */
export function verdictFor(status) {
  if (status >= 200 && status < 300) return 'done';
  // No answer, our server in trouble, too many requests, still running
  // (409 from the idempotency check), or the session couldn't be renewed.
  if (!status || status >= 500 || [401, 408, 409, 429].includes(status)) return 'retry';
  return 'drop'; // refused for good (400, 403, 404…): sending it again changes nothing
}

/** A request worth queueing: the server couldn't be asked. */
export const isUnreachable = (e) => !e?.status || e.status >= 500 || e.status === 408 || e.status === 429;

let seq = 0;
export const newRequestId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${(seq++).toString(36)}`;

/**
 * store: { load() → items, save(items) }; send(item) → 'done' | 'retry' | 'drop'.
 */
export function createOutbox({ store, send, now = () => new Date() }) {
  let items = null;
  let flushing = null;
  const listeners = new Set();

  const load = async () => {
    if (!items) items = (await store.load()) || [];
    return items;
  };
  const changed = async () => {
    await store.save(items);
    listeners.forEach((l) => l(items.length));
  };

  return {
    load,
    size: () => (items ? items.length : 0),
    /** What waits, oldest first (a copy). */
    pending: () => (items ? [...items] : []),
    /**
     * Queues a request; resolves to the queued item. coalesce: a key for
     * writes where only the last value counts (a reading position): a
     * waiting one with the same key is replaced instead of piling up.
     */
    async add({ method, path, body, id, coalesce }) {
      await load();
      const item = { id: id || newRequestId(), method, path, body: body ?? null, at: now().toISOString(), ...(coalesce ? { coalesce } : {}) };
      const same = coalesce ? items.findIndex((i) => i.coalesce === coalesce) : -1;
      if (same >= 0) items[same] = item;
      else items.push(item);
      await changed();
      return item;
    },
    /** Sends the queue in order, stopping at the first one to retry later. Resolves to what is left. */
    flush() {
      if (flushing) return flushing;
      flushing = (async () => {
        await load();
        while (items.length) {
          let verdict;
          try { verdict = await send(items[0]); } catch (_e) { verdict = 'retry'; }
          if (verdict === 'retry') break;
          items.shift();
          await changed();
        }
        return items.length;
      })().finally(() => { flushing = null; });
      return flushing;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async clear() {
      items = [];
      await changed();
    },
  };
}
