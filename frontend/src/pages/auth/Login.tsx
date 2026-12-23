import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AxiosError } from 'axios';
import api from '../../lib/api';
import { useAuthStore, type AuthUser } from '../../stores/authStore';

const schema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
});
type FormData = z.infer<typeof schema>;

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    setServerError(null);
    try {
      const { data: res } = await api.post('/auth/login/', data);
      const user: AuthUser = res.user ?? res;
      setAuth(user, res.access);

      const from = (location.state as any)?.from;
      if (from) return navigate(from, { replace: true });

      if (user.role === 'admin' || user.role === 'manager' || user.role === 'super_admin')
        navigate('/admin', { replace: true });
      else if (user.role === 'vendeur')
        navigate('/vendeur', { replace: true });
      else navigate('/', { replace: true });
    } catch (e) {
      const err = e as AxiosError<{ detail?: string; [k: string]: any }>;
      const data = err.response?.data;
      setServerError(
        (data as any)?.detail ||
          (data as any)?.non_field_errors?.[0] ||
          'Email ou mot de passe incorrect'
      );
    }
  };

  return (
    <div className="shell py-14 lg:py-20">
      <div className="grid lg:grid-cols-[1.1fr_1fr] bg-surface border border-line min-h-[580px]">
        {/* Panneau visuel gauche */}
        <div className="relative hidden lg:block bg-ink text-paper overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1200&q=85"
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-ink/95 via-ink/85 to-ink/70" />
          <div className="relative h-full flex flex-col justify-between p-10 lg:p-14">
            <div>
              <div className="inline-flex items-center gap-3 text-[10px] font-bold tracking-[.22em] uppercase text-accent before:content-[''] before:w-8 before:h-px before:bg-accent">
                Maison Modest
              </div>
              <h2 className="mt-8 font-display font-normal text-[clamp(36px,4.5vw,54px)] leading-[1.05] tracking-[-.02em]">
                Bon retour
                <br />
                parmi <em className="italic text-accent">nous.</em>
              </h2>
              <p className="mt-5 text-white/70 text-[13px] leading-[1.9] max-w-[380px]">
                Retrouvez vos commandes, vos favoris et toutes vos pièces préférées.
                Une maison de mode pudique pensée pour chaque moment de votre quotidien.
              </p>
            </div>
            <div className="text-white/50 text-[11px] tracking-[.14em] uppercase">
              Édition 2026 · Le style en toute simplicité
            </div>
          </div>
        </div>

        {/* Panneau formulaire droite */}
        <div className="p-8 lg:p-[clamp(40px,6vw,72px)] flex flex-col justify-center">
          <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
            — Connexion
          </div>
          <h1 className="font-display font-normal text-[clamp(34px,3.5vw,46px)] leading-[1.05] tracking-[-.02em] mb-2">
            Se connecter
          </h1>
          <p className="text-muted text-[13px] mb-8 leading-[1.7]">
            Accédez à votre espace Maison Modest.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {serverError && (
              <div
                role="alert"
                className="border border-red-300 bg-red-50 px-4 py-3 text-[12px] text-red-700"
              >
                {serverError}
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                Email
              </label>
              <input
                type="email"
                autoComplete="email"
                {...register('email')}
                placeholder="vous@exemple.com"
                className="w-full border border-line bg-surface px-4 py-3 text-[14px] text-ink outline-none focus:border-accent transition-colors"
              />
              {errors.email && (
                <p className="text-[11px] text-red-700 mt-1.5">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex justify-between items-baseline mb-2">
                <label className="text-[10px] font-bold tracking-[.18em] uppercase text-muted">
                  Mot de passe
                </label>
                <Link
                  to="/forgot-password"
                  className="text-[11px] text-accent-dark hover:underline"
                >
                  Mot de passe oublié ?
                </Link>
              </div>
              <input
                type="password"
                autoComplete="current-password"
                {...register('password')}
                placeholder="••••••••"
                className="w-full border border-line bg-surface px-4 py-3 text-[14px] text-ink outline-none focus:border-accent transition-colors"
              />
              {errors.password && (
                <p className="text-[11px] text-red-700 mt-1.5">{errors.password.message}</p>
              )}
            </div>

            <button type="submit" disabled={isSubmitting} className="btn w-full">
              {isSubmitting ? 'Connexion…' : 'Se connecter'}
            </button>

            <div className="pt-2 text-center text-[12px] text-muted">
              Pas encore de compte ?{' '}
              <Link to="/register" className="text-accent-dark hover:underline font-medium">
                Créer un compte
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}