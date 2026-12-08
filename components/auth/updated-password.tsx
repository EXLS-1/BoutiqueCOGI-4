'use client';

import React, { useState } from 'react';
import { useUser, useReverification } from '@clerk/nextjs';
import { recordPasswordChange } from '@/server/actions/update-password-metadata-actions';

export default function UpdatedPassword() {
  const { user } = useUser();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Hook de ré‑vérification pour les actions sensibles
  const updatePassword = useReverification(
    async ({
      currentPassword,
      newPassword,
    }: {
      currentPassword: string;
      newPassword: string;
    }) => {
      if (!user) throw new Error('Utilisateur non connecté');
      return user.updatePassword({
        currentPassword,
        newPassword,
        signOutOfOtherSessions: true,
      });
    }
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (newPassword !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    try {
      await updatePassword({ currentPassword, newPassword });
      await recordPasswordChange();
      setMessage('Mot de passe mis à jour avec succès.');
      // Réinitialiser le formulaire
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      console.error('Erreur lors de la mise à jour du mot de passe:', err);
      const clerkError = err as {
        errors?: Array<{ longMessage?: string }>;
        message?: string;
      };
      setError(
        clerkError.errors?.[0]?.longMessage ||
          clerkError.message ||
          'Une erreur est survenue. Veuillez réessayer.'
      );
    }
  };

  if (!user) {
    return <p>Vous devez être connecté pour modifier votre mot de passe.</p>;
  }

  return (
    <div className="mx-auto max-w-md space-y-6 p-6">
      <h1 className="text-2xl font-bold">Modifier le mot de passe</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="currentPassword" className="block text-sm font-medium">
            Mot de passe actuel
          </label>
          <input
            id="currentPassword"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            className="mt-1 w-full rounded border p-2"
          />
        </div>

        <div>
          <label htmlFor="newPassword" className="block text-sm font-medium">
            Nouveau mot de passe
          </label>
          <input
            id="newPassword"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
            className="mt-1 w-full rounded border p-2"
          />
        </div>

        <div>
          <label htmlFor="confirmPassword" className="block text-sm font-medium">
            Confirmer le nouveau mot de passe
          </label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            minLength={8}
            className="mt-1 w-full rounded border p-2"
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {message && <p className="text-sm text-green-600">{message}</p>}

        <button
          type="submit"
          className="w-full rounded bg-blue-600 py-2 text-white hover:bg-blue-700"
        >
          Mettre à jour le mot de passe
        </button>
      </form>
    </div>
  );
}
