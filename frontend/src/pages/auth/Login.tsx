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
      // Le backend renvoie { access, user } â€” adapter si besoin
      const user: AuthUser = res.user ?? res;
      setAuth(user, res.access);

      // Redirection selon rÃ´le, ou retour Ã  la page demandÃ©e
      const from = (location.state as any)?.from;
      if (from) return navigate(from, { replace: true });

      if (user.role === 'admin' || user.role === 'manager')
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
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="font-display text-4xl mb-2">Connexion</h1>
      <p className="text-sm text-neutral-600 mb-8">
        Accedez A votre espace Modest Wear.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {serverError && (
          <div
            role="alert"
            className="border-2 border-red-700 bg-red-50 p-3 text-sm text-red-800"
          >
            {serverError}
          </div>
        )}

        <div>
          <label className="block text-xs uppercase tracking-wider mb-1">
            Email
          </label>
          <input
            type="email"
            autoComplete="email"
            {...register('email')}
            className="w-full border-2 border-neutral-900 px-3 py-2 focus:outline-none focus:ring-0 focus:border-black"
          />
          {errors.email && (
            <p className="text-xs text-red-700 mt-1">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs uppercase tracking-wider mb-1">
            Mot de passe
          </label>
          <input
            type="password"
            autoComplete="current-password"
            {...register('password')}
            className="w-full border-2 border-neutral-900 px-3 py-2 focus:outline-none focus:border-black"
          />
          {errors.password && (
            <p className="text-xs text-red-700 mt-1">
              {errors.password.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full border-2 border-neutral-900 bg-neutral-900 text-white py-3 uppercase tracking-wider text-sm hover:bg-white hover:text-neutral-900 transition-colors disabled:opacity-50"
        >
          {isSubmitting ? 'Connexion¦' : 'Se connecter'}
        </button>

        <div className="flex justify-between text-xs pt-2">
          <Link to="/forgot-password" className="underline">
            Mot de passe oublie ?
          </Link>
          <Link to="/register" className="underline">
            Créer  un compte
          </Link>
        </div>
      </form>
    </div>
  );
}
