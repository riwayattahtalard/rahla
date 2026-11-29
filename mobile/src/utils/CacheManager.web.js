// Web twin of CacheManager.js: no audio downloads in the browser (its own
// HTTP cache keeps recently played recitations). Every URL streams.
export const CacheManager = {
  init: async () => {},
  getLocalPath: (url) => url,
  isCached: async () => false,
  download: async () => { throw new Error('Offline audio is not available on the web'); },
  clearCache: async () => {},
};
