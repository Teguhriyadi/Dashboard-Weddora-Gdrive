/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Plus, Edit2, Trash2, Shield, Search, Eye, EyeOff } from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { User } from '../../types';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import { Modal } from '../../components/common/Modal';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';
import { FormFieldError } from '../../components/common/FormFieldError';
import {
  getInputValidationClass,
  validateEmail,
  validateMinLength,
  validateUrl,
} from '../../services/validation';
import { generateIdempotencyKey } from '../../services/security';
import { hashPassword } from '../../services/passwordService';

export const UsersView: React.FC = () => {
  const { users, roles, addUser, updateUser, deleteUser, toggleUserStatus } = useMasterStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Form states
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [roleId, setRoleId] = useState('');
  const [telepon, setTelepon] = useState('');
  const [avatar, setAvatar] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Filter soft-deleted users
  const activeUsers = users.filter((u) => (u as any).is_active !== false);

  const filteredUsers = activeUsers.filter((u) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      u.nama.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.telepon && u.telepon.includes(q));

    const matchesRole = selectedRoleFilter === 'ALL' || u.role_id === selectedRoleFilter;
    return matchesSearch && matchesRole;
  });

  const totalItems = filteredUsers.length;
  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const activeRoles = roles.filter((r) => (r as any).is_active !== false);

  const roleOptions = activeRoles.map((r) => ({
    value: r.id,
    label: r.nama_role,
    sublabel: r.deskripsi || `Hak wewenang ${r.nama_role}`,
  }));

  const openAdd = () => {
    setEditingUser(null);
    setNama('');
    setUsername('');
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setRoleId(activeRoles.length > 0 ? activeRoles[0].id : '');
    setTelepon('');
    setAvatar('https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80');
    setErrors({});
    setIsModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setNama(u.nama);
    setUsername(u.username);
    setEmail(u.email);
    setPassword('');
    setShowPassword(false);
    setRoleId(u.role_id);
    setTelepon(u.telepon || '');
    setAvatar(u.avatar || '');
    setErrors({});
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!nama.trim()) {
      newErrors.nama = 'Nama lengkap wajib diisi.';
    }

    if (!username.trim()) {
      newErrors.username = 'Username login wajib diisi.';
    } else if (username.trim().length < 3) {
      newErrors.username = 'Username minimal 3 karakter.';
    }

    const emailError = validateEmail(email, 'Email');
    if (emailError) {
      newErrors.email = emailError;
    }

    if (!roleId) {
      newErrors.roleId = 'Pilih salah satu role penugasan.';
    }

    if (!editingUser || password) {
      const pwdError = validateMinLength(password, 6, 'Password');
      if (pwdError) {
        newErrors.password = pwdError;
      }
    }

    if (avatar) {
      const avatarError = validateUrl(avatar, 'URL Foto Avatar');
      if (avatarError) {
        newErrors.avatar = avatarError;
      }
    }

    // Check username duplicate
    const exists = users.some(
      (u) =>
        u.id !== editingUser?.id &&
        u.username.toLowerCase() === username.trim().toLowerCase()
    );
    if (exists) {
      newErrors.username = 'Username ini sudah terdaftar oleh pengguna lain.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    if (editingUser) {
      const nextPassword = password
        ? await hashPassword(password)
        : editingUser.password;
      updateUser(editingUser.id, {
        nama,
        username,
        email,
        password: nextPassword,
        role_id: roleId,
        telepon,
        avatar,
      });
      alertSuccess('Pengguna Diperbarui', `Akun "${nama}" berhasil diupdate.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('user_add');
      try {
        const hashedPassword = await hashPassword(password);
        addUser({
          nama,
          username,
          email,
          password: hashedPassword,
          role_id: roleId,
          is_active: true,
          telepon,
          avatar: avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        }, idempotencyToken);
        alertSuccess('Pengguna Didaftarkan', `Akun "${nama}" (@${username}) siap digunakan untuk login.`);
      } catch (err: unknown) {
        alertError('Gagal Mendaftarkan Pengguna', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
        return;
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (u: User) => {
    if (u.username === 'admin') {
      alertError('Super Admin Utama Dilindungi', 'Akun Super Admin bawaan tidak dapat dihapus.');
      return;
    }

    const confirmed = await alertConfirmDelete(
      u.nama,
      'Menonaktifkan pengguna ini akan mencegahnya login kembali ke sistem dashboard.'
    );

    if (confirmed) {
      const ok = deleteUser(u.id);
      if (ok) {
        alertSuccess('Dihapus (Soft Delete)', `Akun "${u.nama}" berhasil dinonaktifkan.`);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Manajemen Akun Pengguna ({activeUsers.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Daftarkan dan kelola kredensial akun login untuk Super Admin, Customer, dan Petugas Receptionist.
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Daftarkan Pengguna Baru</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-stone-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari nama, username, email..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-800"
          />
        </div>

        <div className="w-full sm:w-56">
          <SearchableSelect
            options={[
              { value: 'ALL', label: 'Semua Peran (Role)' },
              ...roleOptions,
            ]}
            value={selectedRoleFilter}
            onChange={(val) => {
              setSelectedRoleFilter(val);
              setCurrentPage(1);
            }}
            placeholder="Filter Role..."
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col">
        <div className="table-scroll-container w-full">
          <table className="w-full text-left border-collapse text-sm min-w-[900px]">
          <thead>
            <tr className="bg-stone-50 text-stone-600 text-xs uppercase tracking-wider border-b border-stone-200">
              <th className="py-3.5 px-4 font-bold">Nama & Username</th>
              <th className="py-3.5 px-4 font-bold">Email & Kontak</th>
              <th className="py-3.5 px-4 font-bold">Role Sistem</th>
              <th className="py-3.5 px-4 font-bold">Status</th>
              <th className="py-3.5 px-4 font-bold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {paginatedUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-stone-500 text-sm">
                  <div className="max-w-md mx-auto space-y-1.5">
                    <p className="font-bold text-stone-800 text-base">Belum Ada Data Pengguna</p>
                    <p className="text-xs text-stone-500">
                      Data tidak lagi menggunakan .json lokal. Hubungkan Google Apps Script Anda pada menu <strong>Integrasi Apps Script</strong> lalu klik tombol <strong>"Tarik dari Sheet"</strong> di atas.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedUsers.map((u) => {
                const role = roles.find((r) => r.id === u.role_id);
                return (
                  <tr key={u.id} className="hover:bg-rose-50/30">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={u.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'}
                          alt={u.nama}
                          className="w-10 h-10 rounded-xl object-cover border border-rose-200"
                        />
                        <div>
                          <div className="font-bold text-stone-900">{u.nama}</div>
                          <div className="text-xs text-stone-400">@{u.username}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-stone-600">
                      <div>{u.email}</div>
                      <div className="text-stone-400 font-mono mt-0.5">{u.telepon || '-'}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-rose-100 text-rose-900">
                        <Shield className="w-3 h-3 text-rose-700" />
                        <span>{role?.nama_role || 'User'}</span>
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => toggleUserStatus(u.id)}
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold transition-all ${
                          u.is_active
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                        }`}
                        title="Klik untuk ubah status aktif/nonaktif"
                      >
                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(u)}
                          className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                          title="Edit User"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(u)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
                          title="Hapus (Nonaktifkan)"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>

        {/* Pagination */}
        <Pagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Modal with scroll-lock */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingUser ? 'Edit Akun Pengguna' : 'Daftarkan Pengguna Baru'}
        subtitle="Kelola kredensial dan hak akses akun sistem"
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nama Lengkap *
              </label>
              <input
                type="text"
                value={nama}
                onChange={(e) => {
                  setNama(e.target.value);
                  if (errors.nama) setErrors((prev) => ({ ...prev, nama: '' }));
                }}
                placeholder="Contoh: Dimas Ardiansyah"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.nama)
                )}`}
              />
              <FormFieldError error={errors.nama} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Username Login *
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errors.username) setErrors((prev) => ({ ...prev, username: '' }));
                }}
                placeholder="dimas_user"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.username)
                )}`}
              />
              <FormFieldError error={errors.username} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Role Penugasan *
              </label>
              <SearchableSelect
                options={roleOptions}
                value={roleId}
                onChange={(val) => {
                  setRoleId(val);
                  if (errors.roleId) setErrors((prev) => ({ ...prev, roleId: '' }));
                }}
                placeholder="Pilih Role Pengguna..."
              />
              <FormFieldError error={errors.roleId} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Email Pengguna *
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                }}
                placeholder="user@weddingbook.id"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.email)
                )}`}
              />
              <FormFieldError error={errors.email} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                {editingUser ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi (Password) *'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                  }}
                  placeholder={editingUser ? 'Kosongkan jika tidak diubah' : 'Minimal 6 karakter'}
                  className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-sm font-mono focus:outline-none ${getInputValidationClass(
                    Boolean(errors.password)
                  )}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer transition-colors"
                  title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 text-rose-900" />
                  ) : (
                    <Eye className="w-4 h-4 text-stone-400" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-stone-400 mt-1">
                Kata sandi otomatis disimpan dalam bentuk hash SHA-256.
              </p>
              <FormFieldError error={errors.password} />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nomor WhatsApp / Kontak
              </label>
              <input
                type="text"
                value={telepon}
                onChange={(e) => setTelepon(e.target.value)}
                placeholder="0812345678"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                URL Foto Avatar
              </label>
              <input
                type="text"
                value={avatar}
                onChange={(e) => {
                  setAvatar(e.target.value);
                  if (errors.avatar) setErrors((prev) => ({ ...prev, avatar: '' }));
                }}
                placeholder="https://images.unsplash..."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                  Boolean(errors.avatar)
                )}`}
              />
              <FormFieldError error={errors.avatar} />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm hover:bg-stone-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm"
            >
              Simpan Akun
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
