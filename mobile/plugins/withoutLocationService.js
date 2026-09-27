// Removes expo-location's background LocationTaskService from the Android
// manifest. Rahla only reads the location while the app is open (prayer times,
// Qibla); a declared location foreground service makes Play Console require a
// foreground-service declaration and video for a feature we don't have.
const { withAndroidManifest } = require('expo/config-plugins');

const SERVICE = 'expo.modules.location.services.LocationTaskService';

module.exports = function withoutLocationService(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';
    const app = manifest.application[0];
    app.service = (app.service || []).filter((s) => s.$['android:name'] !== SERVICE);
    app.service.push({ $: { 'android:name': SERVICE, 'tools:node': 'remove' } });
    return cfg;
  });
};
