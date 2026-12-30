/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Lock, KeyRound, ShieldAlert } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { alertSuccess, alertError } from '../../services/sweetalert';
import { FormFieldError } from '../../components/common/FormFieldError';
import {
  getInputValidationClass,
  validatePassword,
  validatePasswordConfirmation,
} from '../../services/validation';

export const ChangePasswordView: React.FC = () => {
  const { changePassword } = useAuthStore();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!oldPassword) {
      newErrors.oldPassword = 'Kata sandi saat ini wajib diisi.';
    }

    const newPwdError = validatePassword(newPassword, 6, 'Kata Sandi Baru');
    if (newPwdError) {
      newErrors.newPassword = newPwdError;
    }

    const confirmError = validatePasswordConfirmation(
      newPassword,
      confirmPassword,
      'Konfirmasi Kata Sandi'
    );
    if (confirmError) {
      newErrors.confirmPassword = confirmError;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    const res = await changePassword(oldPassword, newPassword);
    if (res.success) {
      alertSuccess('Berhasil!', res.message);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } else {
      alertError('Gagal Memperbarui', res.message);
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h1 className="text-2xl font-bold text-stone-900 font-heading">Ubah Password</h1>
        <p className="text-sm text-stone-500 mt-1">
          Perbarui kata sandi akun Anda secara berkala untuk menjaga keamanan akses dashboard.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
              Kata Sandi Saat Ini *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type="password"
                value={oldPassword}
                onChange={(e) => {
                  setOldPassword(e.target.value);
                  if (errors.oldPassword) setErrors((prev) => ({ ...prev, oldPassword: '' }));
                }}
                placeholder="Masukkan kata sandi lama"
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.oldPassword)
                )}`}
              />
            </div>
            <FormFieldError error={errors.oldPassword} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
              Kata Sandi Baru *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
                <KeyRound className="w-4 h-4" />
              </div>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (errors.newPassword) setErrors((prev) => ({ ...prev, newPassword: '' }));
                }}
                placeholder="Minimal 6 karakter"
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.newPassword)
                )}`}
              />
            </div>
            <FormFieldError error={errors.newPassword} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
              Konfirmasi Kata Sandi Baru *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
                }}
                placeholder="Ulangi kata sandi baru"
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.confirmPassword)
                )}`}
              />
            </div>
            <FormFieldError error={errors.confirmPassword} />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-rose-900 text-white font-semibold text-sm hover:bg-rose-950 transition-colors shadow-xs"
            >
              Simpan Kata Sandi Baru
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
