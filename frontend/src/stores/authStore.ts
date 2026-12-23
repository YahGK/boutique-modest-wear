import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type UserRole = 'client' | 'vendeur' | 'manager' | 'admin' | 'super_admin';

export interface AuthUser {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  is_email_verified?: boolean;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isHydrated: boolean;
  setAuth: (user: AuthUser, access: string) => void;
  setUser: (user: AuthUser) => void;
  setAccess: (access: string) => void;
  logout: () => void;
  setHydrated: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isHydrated: false,
      setAuth: (user, access) => set({ user, accessToken: access }),
      setUser: (user) => set({ user }),
      setAccess: (access) => set({ accessToken: access }),
      logout: () => set({ user: null, accessToken: null }),
      setHydrated: () => set({ isHydrated: true }),
    }),
    {
      name: 'modest-wear-auth',
      partialize: (s) => ({ user: s.user }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);