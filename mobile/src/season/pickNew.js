// Which announcements to show (pure, unit-tested). `seen` is the highest id
// already shown, or null on the very first check: a new install shows only
// the latest one, not the whole backlog.
export function pickNew(list, seen) {
  const items = (Array.isArray(list) ? list : []).filter((a) => a && Number.isInteger(a.id) && a.title);
  if (!items.length) return { show: [], lastId: seen === null ? 0 : null };
  const sorted = [...items].sort((a, b) => a.id - b.id);
  const lastId = sorted[sorted.length - 1].id;
  if (seen === null) return { show: sorted.slice(-1), lastId };
  return { show: sorted.filter((a) => a.id > seen), lastId: Math.max(lastId, seen) };
}
