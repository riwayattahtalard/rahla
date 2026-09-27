// Serializes read-modify-write updates of a shared JSON document. Without it,
// saving the progress, the prayer data and the verse at the same moment made
// the last writer erase the others (seen on a device: the streak widget lost
// its progress). Pure: the storage functions are injected, so it is tested.
export function createMergeQueue(read, write) {
  let tail = Promise.resolve();
  return (patch) => {
    const run = tail.then(async () => {
      const current = await read();
      const next = { ...current, ...patch, updatedAt: new Date().toISOString() };
      await write(next);
      return next;
    });
    tail = run.catch(() => {}); // one failed write must not block the next ones
    return run;
  };
}
