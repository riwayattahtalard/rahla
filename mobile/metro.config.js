// Web build: modules with no browser implementation resolve to shims in
// src/web/. Android and iOS bundles are unchanged.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const WEB_SHIMS = {
  'expo-secure-store': path.resolve(__dirname, 'src/web/secureStore.js'),
};

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && WEB_SHIMS[moduleName]) {
    return { type: 'sourceFile', filePath: WEB_SHIMS[moduleName] };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
