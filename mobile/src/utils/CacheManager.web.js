// Web twin of CacheManager.js: no media downloads in the browser (its own
// HTTP cache keeps recently played recitations). Every URL streams.
export const CacheManager = {
  init: async () => {},
  getLocalPath: (url) => url,
  resolve: (url) => url,
  isCached: async () => false,
  download: async () => null,
  remove: async () => {},
  sizeOf: async () => 0,
  clearCache: async () => {},
};
