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

// TODO: Replace with your machine's IP for local dev, or HTTPS URL for production
const BACKEND_IP = '192.168.100.40';
const BACKEND_PORT = '8080';

export const BACKEND_BASE = `http://${BACKEND_IP}:${BACKEND_PORT}`;
export const BASE_URL = `${BACKEND_BASE}/api`;
