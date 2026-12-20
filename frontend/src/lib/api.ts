import axios, {
  type AxiosInstance,
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios';
import { useAuthStore } from '../stores/authStore';

const api: AxiosInstance = axios.create({
  baseURL: '/api',
  withCredentials: true, // envoie le cookie refresh
  headers: { 'Content-Type': 'application/json' },
});

// Requête : ajouter Authorization si access en mémoire
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Réponse : si 401 → tenter refresh une seule fois
let isRefreshing = false;
let pendingQueue: Array<(token: string | null) => void> = [];

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original: any = error.config;
    const status = error.response?.status;

    // Pas de retry pour refresh lui-même, ni pour login/register
    const url = original?.url || '';
    if (
      status !== 401 ||
      original._retry ||
      url.includes('/auth/refresh/') ||
      url.includes('/auth/login/') ||
      url.includes('/auth/register/')
    ) {
      return Promise.reject(error);
    }

    original._retry = true;

    if (isRefreshing) {
      // File d'attente
      return new Promise((resolve, reject) => {
        pendingQueue.push((newToken) => {
          if (!newToken) return reject(error);
          original.headers.Authorization = `Bearer ${newToken}`;
          resolve(api(original));
        });
      });
    }

    isRefreshing = true;
    try {
      const { data } = await axios.post(
        '/api/auth/refresh/',
        {},
        { withCredentials: true }
      );
      const newAccess: string = data.access;
      useAuthStore.getState().setAccess(newAccess);
      pendingQueue.forEach((cb) => cb(newAccess));
      pendingQueue = [];
      original.headers.Authorization = `Bearer ${newAccess}`;
      return api(original);
    } catch (refreshErr) {
      pendingQueue.forEach((cb) => cb(null));
      pendingQueue = [];
      useAuthStore.getState().logout();
      // Redirection login
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      return Promise.reject(refreshErr);
    } finally {
      isRefreshing = false;
    }
  }
);

export default api;