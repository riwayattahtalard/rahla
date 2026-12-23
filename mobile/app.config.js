// app.json holds the config; this adds what depends on the build's server.
//
// Android App Links: links to the server (an invite to a circle, a surah)
// open in the installed app instead of the browser. Android verifies the
// claim against https://<host>/.well-known/assetlinks.json, which the API
// serves once ANDROID_CERT_SHA256 is set on the server. Until then, or for a
// local http server, the links open the web version.
const { DEFAULT_BACKEND } = require('./src/defaultBackend');

module.exports = ({ config }) => {
  const url = process.env.EXPO_PUBLIC_BACKEND_URL || DEFAULT_BACKEND;
  let host = null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') host = parsed.host;
  } catch {
    // not a URL: no App Links
  }
  if (!host) return config;

  return {
    ...config,
    android: {
      ...config.android,
      intentFilters: [
        ...(config.android?.intentFilters || []),
        {
          action: 'VIEW',
          autoVerify: true,
          data: [
            { scheme: 'https', host, pathPrefix: '/circles' },
            { scheme: 'https', host, pathPrefix: '/quran' },
            { scheme: 'https', host, pathPrefix: '/stories' },
          ],
          category: ['BROWSABLE', 'DEFAULT'],
        },
      ],
    },
  };
};
