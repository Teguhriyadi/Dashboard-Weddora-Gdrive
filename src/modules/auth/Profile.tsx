/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { User, Mail, Phone, Image, Save, Shield } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { alertSuccess } from '../../services/sweetalert';
import { FormFieldError } from '../../components/common/FormFieldError';
import { getInputValidationClass, validateEmail, validateUrl } from '../../services/validation';

export const ProfileView: React.FC = () => {
  const { currentUser, currentRole, updateProfile } = useAuthStore();

  const [nama, setNama] = useState(currentUser?.nama || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [telepon, setTelepon] = useState(currentUser?.telepon || '');
  const [avatar, setAvatar] = useState(currentUser?.avatar || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!nama.trim()) {
      newErrors.nama = 'Nama lengkap tidak boleh kosong.';
    }

    const emailError = validateEmail(email, 'Alamat Email');
    if (emailError) {
      newErrors.email = emailError;
    }

    if (avatar) {
      const avatarError = validateUrl(avatar, 'Foto Avatar URL');
      if (avatarError) {
        newErrors.avatar = avatarError;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    updateProfile({
      nama,
      email,
      telepon,
      avatar,
    });

    alertSuccess('Profil Diperbarui', 'Data profil Anda telah berhasil disimpan.');
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-stone-900 font-heading">Profil Saya</h1>
        <p className="text-sm text-stone-500 mt-1">
          Kelola informasi personal dan kontak akun Anda pada sistem buku tamu digital.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        {/* Banner */}
        <div className="h-32 bg-gradient-to-r from-[#4c0519] via-[#881337] to-[#701a75]" />

        <div className="px-6 pb-6 relative">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 -mt-16 mb-6">
            <img
              src={avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
              alt={nama}
              className="w-28 h-28 rounded-2xl object-cover border-4 border-white shadow-md bg-stone-100"
            />
            <div className="text-center sm:text-left">
              <h2 className="text-xl font-bold text-stone-900 font-heading">{currentUser?.nama}</h2>
              <div className="flex items-center justify-center sm:justify-start gap-2 mt-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-100 text-rose-900 text-xs font-semibold">
                  <Shield className="w-3.5 h-3.5 text-rose-700" />
                  {currentRole?.nama_role}
                </span>
                <span className="text-xs text-stone-400">@{currentUser?.username}</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSave} noValidate className="space-y-4 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={nama}
                    onChange={(e) => {
                      setNama(e.target.value);
                      if (errors.nama) setErrors((prev) => ({ ...prev, nama: '' }));
                    }}
                    className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                      Boolean(errors.nama)
                    )}`}
                  />
                </div>
                <FormFieldError error={errors.nama} />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Username (ID Sistem)
                </label>
                <input
                  type="text"
                  value={currentUser?.username}
                  disabled
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-500 text-sm cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Alamat Email *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                    }}
                    className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                      Boolean(errors.email)
                    )}`}
                  />
                </div>
                <FormFieldError error={errors.email} />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Nomor Handphone / WhatsApp
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={telepon}
                    onChange={(e) => setTelepon(e.target.value)}
                    placeholder="0812xxxx"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                Foto Avatar URL
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-stone-400">
                  <Image className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={avatar}
                  onChange={(e) => {
                    setAvatar(e.target.value);
                    if (errors.avatar) setErrors((prev) => ({ ...prev, avatar: '' }));
                  }}
                  placeholder="https://..."
                  className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                    Boolean(errors.avatar)
                  )}`}
                />
              </div>
              <FormFieldError error={errors.avatar} />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-900 text-white font-semibold text-sm hover:bg-rose-950 transition-colors shadow-xs"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Perubahan</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
