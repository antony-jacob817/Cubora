import axios from 'axios';

// Automatically switches between configured env URL and relative /api proxy
export const API_BASE_URL: string = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export interface ApiError extends Error {
  status?: number;
  code?: string;
  email?: string;
  retryAfterSec?: number;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// REQUEST INTERCEPTOR: Automatically attach the JWT token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('cubora_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// RESPONSE INTERCEPTOR: Catch global backend errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/signup') ||
      requestUrl.includes('/auth/register') ||
      requestUrl.includes('/auth/verify-email') ||
      requestUrl.includes('/auth/resend-otp') ||
      requestUrl.includes('/auth/forgot-password') ||
      requestUrl.includes('/auth/reset-password') ||
      requestUrl.includes('/auth/oauth/exchange') ||
      requestUrl.includes('/auth/oauth/pending-link') ||
      requestUrl.includes('/auth/oauth/confirm-link');

    if (error.response && error.response.status === 401 && !isAuthEndpoint) {
      console.warn('Session expired or invalid token. Redirecting to login...');
      localStorage.removeItem('cubora_token');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
        window.location.href = '/login';
      }
    }

    const data = error.response?.data || {};
    const message =
      data.error ||
      data.message ||
      error.message ||
      'An unexpected server error occurred.';

    const enriched: ApiError = new Error(message);
    enriched.status = error.response?.status;
    if (data.code) enriched.code = data.code;
    if (data.email) enriched.email = data.email;
    if (typeof data.retryAfterSec === 'number') enriched.retryAfterSec = data.retryAfterSec;
    return Promise.reject(enriched);
  }
);