// Whether our server answers, as seen by the last API calls: drives the
// "offline" banner. Pure (no React Native): unit-tested.
let offline = false;
const listeners = new Set();

export const isOffline = () => offline;

/** reachable: the server answered (any status below 500). */
export function noteServer(reachable) {
  if (offline === !reachable) return;
  offline = !reachable;
  listeners.forEach((l) => l(offline));
}

export function onOfflineChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
