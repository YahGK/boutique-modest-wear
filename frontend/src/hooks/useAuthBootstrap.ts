import { useEffect } from 'react';
import api from '../lib/api';
import { useAuthStore } from '../stores/authStore';

/**
 * Au démarrage : si un user est en localStorage,
 * tente un /auth/me/ (le refresh interceptor gère le 401).
 */
export function useAuthBootstrap() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);

  useEffect(() => {
    if (!user) return;
    api
      .get('/auth/me/')
      .then(({ data }) => setUser(data.user ?? data))
      .catch(() => logout());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}