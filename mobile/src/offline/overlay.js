// What the account did that the server doesn't know yet (the outbox), laid
// over the last answers it gave: a bookmark added offline shows in the list,
// a khatm day ticked offline stays ticked. Pure: unit-tested.

/** A khatm plan with one day ticked or unticked (the server's own counts). */
export function tickKhatmDay(status, dayIndex, done) {
  if (!status?.portions) return status;
  const portions = status.portions.map((x) => (x.day_index === dayIndex ? { ...x, done } : x));
  return {
    ...status,
    portions,
    done_count: portions.filter((x) => x.done).length,
    behind: portions.filter((x) => !x.done && x.day_index <= status.today_index).length,
  };
}

const OVERLAYS = {
  '/quran/bookmarks': (list, item) => {
    if (item.method !== 'POST' || item.path !== '/quran/bookmark' || !Array.isArray(list)) return list;
    const { type, id } = item.body || {};
    const has = list.some((b) => b.entity_type === type && b.entity_id === id);
    if (has) return list.filter((b) => !(b.entity_type === type && b.entity_id === id));
    const [surah, ayah] = String(id).split(':').map(Number);
    return [{ entity_type: type, entity_id: id, created_at: item.at, surah_number: surah, ayah_number: ayah || 0 }, ...list];
  },
  '/quran/notes': (list, item) => {
    const m = item.method === 'PUT' && /^\/quran\/notes\/(\d+)\/(\d+)$/.exec(item.path);
    if (!m || !Array.isArray(list)) return list;
    const [surah, ayah] = [Number(m[1]), Number(m[2])];
    const note = String(item.body?.note || '').trim();
    const rest = list.filter((n) => !(n.surah_number === surah && n.ayah_number === ayah));
    if (!note) return rest;
    const old = list.find((n) => n.surah_number === surah && n.ayah_number === ayah) || {};
    return [{ ...old, surah_number: surah, ayah_number: ayah, note, updated_at: item.at }, ...rest];
  },
  '/khatm': (status, item) => {
    const m = /^\/khatm\/days\/(\d+)$/.exec(item.path);
    return m ? tickKhatmDay(status, Number(m[1]), item.method === 'POST') : status;
  },
};

/** data as the server will have it once the waiting items are sent. */
export function withPending(path, data, items) {
  const apply = OVERLAYS[path];
  if (!apply || !items?.length || data == null) return data;
  return items.reduce((d, item) => apply(d, item), data);
}
