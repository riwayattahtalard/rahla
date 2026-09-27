// EAS build hook (package.json "eas-build-pre-install"): a store build must
// talk to the real HTTPS API. Without this check a missing variable silently
// falls back to the dev tunnel in src/config.js.
const profile = process.env.EAS_BUILD_PROFILE;
if (profile !== 'production') process.exit(0);

const url = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const problems = [];
if (!url) problems.push('EXPO_PUBLIC_BACKEND_URL is not set for the production environment');
else {
  if (!url.startsWith('https://')) problems.push(`EXPO_PUBLIC_BACKEND_URL must use https:// (got ${url})`);
  if (/ngrok|localhost|127\.0\.0\.1|192\.168\./.test(url)) problems.push(`EXPO_PUBLIC_BACKEND_URL points to a dev address (${url})`);
}
if (problems.length) {
  console.error(`\n✖ Release check failed:\n  - ${problems.join('\n  - ')}\n  Fix: eas env:create --environment production --name EXPO_PUBLIC_BACKEND_URL --value https://api.<domain>\n`);
  process.exit(1);
}
console.log(`✓ Release check: backend ${url}`);
