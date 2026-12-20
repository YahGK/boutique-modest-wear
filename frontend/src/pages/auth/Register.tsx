import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { AxiosError } from 'axios';
import api from '../../lib/api';

const schema = z
  .object({
    first_name: z.string().min(1, 'PrÃ©nom requis'),
    last_name: z.string().min(1, 'Nom requis'),
    email: z.string().email('Email invalide'),
    password: z.string().min(8, '8 caractÃ¨res minimum'),
    password_confirm: z.string(),
  })
  .refine((d) => d.password === d.password_confirm, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['password_confirm'],
  });
type FormData = z.infer<typeof schema>;

export function Register() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    setServerError(null);
    try {
      const payload = data;
      await api.post('/auth/register/', payload);
      setOk(true);
      // Le backend envoie un email de vÃ©rification â€” afficher message
      setTimeout(() => navigate('/login'), 4000);
    }catch (e) {
  const err = e as AxiosError<any>;
  const d = err.response?.data;
  let msg = "Erreur lors de l'inscription";
  if (d && typeof d === "object") {
    const parts: string[] = [];
    for (const [key, val] of Object.entries(d)) {
      if (Array.isArray(val)) {
        parts.push(`${key} : ${val.join(", ")}`);
      } else if (typeof val === "string") {
        parts.push(`${key} : ${val}`);
      }
    }
    if (parts.length > 0) msg = parts.join(" • ");
  }
  setServerError(msg);
}
  };

  if (ok) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <h1 className="font-display text-3xl mb-4">Compte crÃ©Ã© âœ…</h1>
        <p className="text-sm">
          Un email de vÃ©rification vous a Ã©tÃ© envoyÃ©. VÃ©rifiez votre boÃ®te
          avant de vous connecter.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="font-display text-4xl mb-2">CrÃ©er un compte</h1>
      <p className="text-sm text-neutral-600 mb-8">
        Rejoignez Modest Wear.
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

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs uppercase tracking-wider mb-1">
              PrÃ©nom
            </label>
            <input
              {...register('first_name')}
              autoComplete="given-name"
              className="w-full border-2 border-neutral-900 px-3 py-2"
            />
            {errors.first_name && (
              <p className="text-xs text-red-700 mt-1">
                {errors.first_name.message}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider mb-1">
              Nom
            </label>
            <input
              {...register('last_name')}
              autoComplete="family-name"
              className="w-full border-2 border-neutral-900 px-3 py-2"
            />
            {errors.last_name && (
              <p className="text-xs text-red-700 mt-1">
                {errors.last_name.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs uppercase tracking-wider mb-1">
            Email
          </label>
          <input
            type="email"
            {...register('email')}
            autoComplete="email"
            className="w-full border-2 border-neutral-900 px-3 py-2"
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
            {...register('password')}
            autoComplete="new-password"
            className="w-full border-2 border-neutral-900 px-3 py-2"
          />
          {errors.password && (
            <p className="text-xs text-red-700 mt-1">
              {errors.password.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs uppercase tracking-wider mb-1">
            Confirmer le mot de passe
          </label>
          <input
            type="password"
            {...register('password_confirm')}
            autoComplete="new-password"
            className="w-full border-2 border-neutral-900 px-3 py-2"
          />
          {errors.password_confirm && (
            <p className="text-xs text-red-700 mt-1">
              {errors.password_confirm.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full border-2 border-neutral-900 bg-neutral-900 text-white py-3 uppercase tracking-wider text-sm hover:bg-white hover:text-neutral-900 transition-colors disabled:opacity-50"
        >
          {isSubmitting ? 'CrÃ©ationâ€¦' : 'CrÃ©er mon compte'}
        </button>

        <p className="text-xs text-center pt-2">
          DÃ©jÃ  un compte ?{' '}
          <Link to="/login" className="underline">
            Se connecter
          </Link>
        </p>
      </form>
    </div>
  );
}


