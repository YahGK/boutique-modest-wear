import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { AxiosError } from 'axios';
import api from '../../lib/api';

const schema = z
  .object({
    first_name: z.string().min(1, 'Prénom requis'),
    last_name: z.string().min(1, 'Nom requis'),
    email: z.string().email('Email invalide'),
    password: z.string().min(8, '8 caractères minimum'),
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
      await api.post('/auth/register/', data);
      setOk(true);
      setTimeout(() => navigate('/login'), 4000);
    } catch (e) {
      const err = e as AxiosError<any>;
      const d = err.response?.data;
      let msg = "Erreur lors de l'inscription";
      if (d && typeof d === 'object') {
        const parts: string[] = [];
        for (const [key, val] of Object.entries(d)) {
          if (Array.isArray(val)) parts.push(`${key} : ${val.join(', ')}`);
          else if (typeof val === 'string') parts.push(`${key} : ${val}`);
        }
        if (parts.length > 0) msg = parts.join(' • ');
      }
      setServerError(msg);
    }
  };

  if (ok) {
    return (
      <div className="shell py-20 max-w-[560px] text-center">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
          — Compte créé
        </div>
        <h1 className="font-display font-normal text-[clamp(34px,4vw,52px)] leading-[1.05] tracking-[-.02em] mb-4">
          Bienvenue chez <em className="italic text-accent">Maison Modest.</em>
        </h1>
        <p className="text-muted text-[13px] leading-[1.9] mb-8 max-w-[420px] mx-auto">
          Un email de vérification vous a été envoyé. Vérifiez votre boîte de réception
          avant de vous connecter.
        </p>
        <Link to="/login" className="btn">
          Se connecter
        </Link>
      </div>
    );
  }

  return (
    <div className="shell py-14 lg:py-20">
      <div className="grid lg:grid-cols-[1.1fr_1fr] bg-surface border border-line min-h-[640px]">
        {/* Panneau visuel gauche */}
        <div className="relative hidden lg:block bg-ink text-paper overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=1200&q=85"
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
                Rejoignez
                <br />
                la <em className="italic text-accent">maison.</em>
              </h2>
              <p className="mt-5 text-white/70 text-[13px] leading-[1.9] max-w-[380px]">
                Créez votre compte pour suivre vos commandes, gérer vos favoris
                et découvrir nos nouveautés en avant-première.
              </p>
            </div>
            <div className="text-white/50 text-[11px] tracking-[.14em] uppercase">
              Édition 2026 · Le style en toute simplicité
            </div>
          </div>
        </div>

        {/* Panneau formulaire droite */}
        <div className="p-8 lg:p-[clamp(36px,5vw,56px)] flex flex-col justify-center">
          <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
            — Inscription
          </div>
          <h1 className="font-display font-normal text-[clamp(34px,3.5vw,44px)] leading-[1.05] tracking-[-.02em] mb-2">
            Créer un compte
          </h1>
          <p className="text-muted text-[13px] mb-8 leading-[1.7]">
            Rejoignez Maison Modest en quelques secondes.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {serverError && (
              <div
                role="alert"
                className="border border-red-300 bg-red-50 px-4 py-3 text-[12px] text-red-700"
              >
                {serverError}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                  Prénom
                </label>
                <input
                  autoComplete="given-name"
                  {...register('first_name')}
                  placeholder="Amina"
                  className="w-full border border-line bg-surface px-4 py-3 text-[14px] text-ink outline-none focus:border-accent transition-colors"
                />
                {errors.first_name && (
                  <p className="text-[11px] text-red-700 mt-1.5">
                    {errors.first_name.message}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                  Nom
                </label>
                <input
                  autoComplete="family-name"
                  {...register('last_name')}
                  placeholder="Diallo"
                  className="w-full border border-line bg-surface px-4 py-3 text-[14px] text-ink outline-none focus:border-accent transition-colors"
                />
                {errors.last_name && (
                  <p className="text-[11px] text-red-700 mt-1.5">
                    {errors.last_name.message}
                  </p>
                )}
              </div>
            </div>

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
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                Mot de passe
              </label>
              <input
                type="password"
                autoComplete="new-password"
                {...register('password')}
                placeholder="8 caractères minimum"
                className="w-full border border-line bg-surface px-4 py-3 text-[14px] text-ink outline-none focus:border-accent transition-colors"
              />
              {errors.password && (
                <p className="text-[11px] text-red-700 mt-1.5">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                Confirmer le mot de passe
              </label>
              <input
                type="password"
                autoComplete="new-password"
                {...register('password_confirm')}
                placeholder="••••••••"
                className="w-full border border-line bg-surface px-4 py-3 text-[14px] text-ink outline-none focus:border-accent transition-colors"
              />
              {errors.password_confirm && (
                <p className="text-[11px] text-red-700 mt-1.5">
                  {errors.password_confirm.message}
                </p>
              )}
            </div>

            <button type="submit" disabled={isSubmitting} className="btn w-full">
              {isSubmitting ? 'Création…' : 'Créer mon compte'}
            </button>

            <div className="pt-2 text-center text-[12px] text-muted">
              Déjà un compte ?{' '}
              <Link to="/login" className="text-accent-dark hover:underline font-medium">
                Se connecter
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}