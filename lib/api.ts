import axios from 'axios';

const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const api = axios.create({ baseURL: BASE });

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('om_admin_token') : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    // A wrong password is also a 401: leave it to the login form to show the error
    const isLogin = err.config?.url?.includes('/admin/auth/login');
    if (err.response?.status === 401 && typeof window !== 'undefined' && !isLogin) {
      localStorage.removeItem('om_admin_token');
      localStorage.removeItem('om_admin');
      document.cookie = 'om_admin_token=; path=/; max-age=0';
      if (window.location.pathname !== '/login') window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export default api;
