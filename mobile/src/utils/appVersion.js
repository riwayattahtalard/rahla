import * as Application from 'expo-application';
import Constants from 'expo-constants';

// "1.0.0 (12)": the installed build, as the store shows it. EAS sets the
// build number remotely, so app.json doesn't know it; the web has no build.
export function appVersion() {
  const version = Application.nativeApplicationVersion || Constants.expoConfig?.version || '?';
  const build = Application.nativeBuildVersion;
  return build ? `${version} (${build})` : version;
}
