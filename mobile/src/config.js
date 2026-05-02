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

// Using Ngrok Public URL for the Raspberry Pi Backend
export const BACKEND_BASE = 'https://unlivable-nearest-moisture.ngrok-free.dev';
export const BASE_URL = `${BACKEND_BASE}/api`;
