import axios from 'axios';

const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || /^10\.|^192\.168\.|^172\./.test(host)) {
      return `${window.location.protocol}//${host}:5000/api`;
    }
  }
  return 'https://r4-r729.onrender.com/api';
};

export const API_BASE_URL = getApiBaseUrl();
export const SERVER_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Add a request interceptor to include the JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('adminToken');
    if (token && token !== 'undefined' && token !== 'null') {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    // Crucial: Delete explicit Content-Type when sending FormData so the browser automatically sets the correct multipart boundary
    if (config.data instanceof FormData) {
      if (config.headers) {
        delete config.headers['Content-Type'];
        delete config.headers['content-type'];
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add a response interceptor to handle expired or invalid tokens
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const isAuthUrl = error.config?.url?.includes('/login') || error.config?.url?.includes('/auth');
      if (!isAuthUrl) {
        localStorage.removeItem('adminToken');
        localStorage.removeItem('adminUser');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export const GITHUB_UPLOADS_CDN = 'https://raw.githubusercontent.com/lodhi36/r4/main/uploads';

export const getUploadUrl = (path) => {
  if (!path) return '';
  const trimmed = String(path).trim();
  if (!trimmed) return '';
  if (/^https?:\/\/[^/]+(:\d+)?\/(api\/)?uploads\//.test(trimmed)) {
    const cleanPath = trimmed.replace(/^https?:\/\/[^/]+(:\d+)?\/(api\/)?(uploads\/)?/, '');
    return `${SERVER_BASE_URL}/uploads/${cleanPath}`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) return trimmed;
  const cleanPath = trimmed.replace(/^\/?(api\/)?(uploads\/)?/, '');
  return `${SERVER_BASE_URL}/uploads/${cleanPath}`;
};

export default api;
