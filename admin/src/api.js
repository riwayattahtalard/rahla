import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';
// Uploaded files are served next to the API (/static, /uploads), not under /api.
export const MEDIA_ORIGIN = BASE_URL.replace(/\/api\/?$/, '');
export const mediaUrl = (u) => (!u ? '' : u.startsWith('/') ? `${MEDIA_ORIGIN}${u}` : u);

const api = axios.create({
  baseURL: BASE_URL,
});

// Add a request interceptor to include the JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token');
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Access tokens last an hour: on a 401, renew the session once with the
// refresh token and replay the request. When that is refused the session is
// over (expired, revoked, or no longer an admin): back to the login screen.
let refreshing = null;
const renew = () => {
  if (!refreshing) {
    const refreshToken = localStorage.getItem('admin_refresh_token');
    refreshing = (refreshToken
      ? axios.post(`${BASE_URL}/auth/refresh`, { refresh_token: refreshToken }).then((res) => {
          localStorage.setItem('admin_token', res.data.access_token);
          localStorage.setItem('admin_refresh_token', res.data.refresh_token);
          return res.data.access_token;
        })
      : Promise.reject(new Error('no refresh token'))
    ).finally(() => { refreshing = null; });
  }
  return refreshing;
};

const endSession = () => {
  localStorage.removeItem('admin_token');
  localStorage.removeItem('admin_refresh_token');
  window.location.reload();
};

api.interceptors.response.use(undefined, async (error) => {
  const { config, response } = error;
  const isAuthCall = config?.url?.startsWith('/auth/');
  // Admin rights withdrawn, or this session was signed out everywhere.
  if (response?.status === 403 && response.data?.code === 'FORBIDDEN' && config?.url?.startsWith('/admin')) {
    endSession();
    return Promise.reject(error);
  }
  if (response?.status !== 401 || isAuthCall || config._retried || !localStorage.getItem('admin_token')) {
    return Promise.reject(error);
  }
  try {
    const token = await renew();
    config._retried = true;
    config.headers.Authorization = `Bearer ${token}`;
    return api(config);
  } catch (renewError) {
    if (renewError.response?.status === 401 || renewError.message === 'no refresh token') endSession();
    return Promise.reject(error);
  }
});

export default api;
