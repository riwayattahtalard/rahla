import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://192.168.100.37:8080/api';

const api = axios.create({
  baseURL: BASE_URL,
});

// Add a request interceptor to include the JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export default api;
