/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { alertSuccess, alertError } from '../../services/sweetalert';
import { validateRequired, getInputValidationClass } from '../../services/validation';
import { FormFieldError } from '../../components/common/FormFieldError';

interface LoginProps {
  onLoginSuccess: () => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const { login } = useAuthStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    const usernameErr = validateRequired(username, 'Username atau email');
    if (usernameErr) newErrors.username = usernameErr;

    const passwordErr = validateRequired(password, 'Kata sandi');
    if (passwordErr) newErrors.password = passwordErr;

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    setIsLoading(true);
    try {
      const result = await login(username, password);
      if (result.success) {
        alertSuccess('Berhasil Masuk', result.message);
        onLoginSuccess();
      } else {
        alertError('Gagal Masuk', result.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen relative flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-cover bg-center bg-no-repeat"
      style={{
        backgroundImage: `url('https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2000&q=85')`,
      }}
    >
      <div className="absolute inset-0 bg-stone-950/65 backdrop-blur-[2px]" />

      <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="bg-rose-900 px-8 py-9 text-center text-white">
          <h1 className="text-3xl font-bold tracking-tight font-heading text-white">
            Weddora
          </h1>
          <p className="text-xs text-rose-200 mt-1.5 uppercase tracking-widest font-semibold">
            Sistem Buku Tamu Digital
          </p>
        </div>

        <div className="p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-stone-900 font-heading">Masuk ke Dashboard</h2>
            <p className="text-sm text-stone-600 mt-1">
              Gunakan akun yang terdaftar pada Google Spreadsheet atau akun Super Admin awal.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                Username atau Email
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errors.username) {
                    setErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.username;
                      return copy;
                    });
                  }
                }}
                placeholder="Masukkan username atau email"
                autoComplete="username"
                className={getInputValidationClass(
                  Boolean(errors.username),
                  'w-full px-4 py-3 rounded-xl text-stone-900 text-sm font-medium transition-all'
                )}
              />
              <FormFieldError error={errors.username} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) {
                      setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.password;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                  className={getInputValidationClass(
                    Boolean(errors.password),
                    'w-full pl-4 pr-24 py-3 rounded-xl text-stone-900 text-sm font-medium transition-all'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 px-3.5 text-xs font-semibold text-stone-500 hover:text-stone-800 cursor-pointer"
                >
                  {showPassword ? 'Sembunyi' : 'Lihat'}
                </button>
              </div>
              <FormFieldError error={errors.password} />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {isLoading ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
