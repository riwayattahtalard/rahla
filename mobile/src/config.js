/**
 * App configuration.
 *
 * For local development: set BACKEND_IP to your machine's LAN IP so physical
 * devices running Expo Go can reach the backend.
 *
 * For production: set BACKEND_URL to your HTTPS server URL and remove the
 * IP-based fallback.
 *
 * Example using expo-constants / app.config.js extra:
 *   import Constants from 'expo-constants';
 *   export const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl ?? 'http://localhost:8080/api';
 */

// Set EXPO_PUBLIC_BACKEND_URL per environment (mobile/.env for local runs, or the
// `env` block of a profile in eas.json for builds). Expo inlines it at build time,
// so changing the tunnel/domain no longer requires editing code.
// The fallback is the current Raspberry Pi ngrok tunnel.
const DEFAULT_BACKEND = 'https://unlivable-nearest-moisture.ngrok-free.dev';
export const BACKEND_BASE = (process.env.EXPO_PUBLIC_BACKEND_URL || DEFAULT_BACKEND).replace(/\/+$/, '');
export const BASE_URL = `${BACKEND_BASE}/api`;
