/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ShieldCheck, Plus, Edit2, Trash2, KeyRound, CheckSquare, Square } from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { useAuthStore } from '../../store/useAuthStore';
import { Role } from '../../types';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { FormFieldError } from '../../components/common/FormFieldError';
import { getInputValidationClass } from '../../services/validation';
import { generateIdempotencyKey } from '../../services/security';

export const RoleView: React.FC = () => {
  const { roles, permissions, rolePermissions, addRole, updateRole, deleteRole, setRolePermissions } = useMasterStore();
  const { refreshPermissions } = useAuthStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [namaRole, setNamaRole] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Permission Assignment Modal
  const [permModalRole, setPermModalRole] = useState<Role | null>(null);
  const [selectedPermIds, setSelectedPermIds] = useState<string[]>([]);

  // Filter soft-deleted roles
  const activeRoles = roles.filter((r) => r.is_active !== false);

  const paginatedRoles = activeRoles.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openAdd = () => {
    setEditingRole(null);
    setNamaRole('');
    setDeskripsi('');
    setErrors({});
    setIsModalOpen(true);
  };

  const openEdit = (r: Role) => {
    setEditingRole(r);
    setNamaRole(r.nama_role);
    setDeskripsi(r.deskripsi || '');
    setErrors({});
    setIsModalOpen(true);
  };

  const openPermModal = (r: Role) => {
    setPermModalRole(r);
    const assigned = rolePermissions
      .filter((rp) => rp.role_id === r.id)
      .map((rp) => rp.permission_id);
    setSelectedPermIds(assigned);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaRole.trim()) {
      setErrors({ namaRole: 'Nama role wajib diisi.' });
      return;
    }

    setErrors({});
    if (editingRole) {
      updateRole(editingRole.id, namaRole, deskripsi);
      alertSuccess('Role Diperbarui', `Role "${namaRole}" berhasil diupdate.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('role_add');
      try {
        addRole(namaRole, deskripsi, idempotencyToken);
        alertSuccess('Role Ditambahkan', `Role "${namaRole}" berhasil dibuat.`);
      } catch (err: unknown) {
        alertError('Gagal Menambahkan Role', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
        return;
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (r: Role) => {
    if (r.is_system) {
      alertError('Role Sistem Dilindungi', 'Role bawaan sistem tidak dapat dihapus.');
      return;
    }

    const confirmed = await alertConfirmDelete(
      r.nama_role,
      'Role ini akan dinonaktifkan (soft delete) dari sistem.'
    );

    if (confirmed) {
      const ok = deleteRole(r.id);
      if (ok) {
        alertSuccess('Dinonaktifkan', `Role "${r.nama_role}" telah dinonaktifkan.`);
      }
    }
  };

  const handleTogglePerm = (permId: string) => {
    if (selectedPermIds.includes(permId)) {
      setSelectedPermIds(selectedPermIds.filter((id) => id !== permId));
    } else {
      setSelectedPermIds([...selectedPermIds, permId]);
    }
  };

  const handleSavePermissions = () => {
    if (!permModalRole) return;
    setRolePermissions(permModalRole.id, selectedPermIds);
    refreshPermissions();
    alertSuccess('Izin Disimpan', `Hak akses untuk role "${permModalRole.nama_role}" berhasil diperbarui.`);
    setPermModalRole(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Manajemen Role ({activeRoles.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Definisikan peran seperti Super Admin, Customer, dan Petugas serta kelola hak akses permission secara dinamis.
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Role Baru</span>
        </button>
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200/90 text-stone-600 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-5">Nama Role</th>
                <th className="py-3.5 px-5">Deskripsi</th>
                <th className="py-3.5 px-5 text-center">Tipe Role</th>
                <th className="py-3.5 px-5 text-center">Hak Akses</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {paginatedRoles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-stone-500">
                    <div className="max-w-md mx-auto space-y-1.5">
                      <p className="font-bold text-stone-800 text-base">Belum Ada Data Role</p>
                      <p className="text-xs text-stone-500">
                        Data tidak lagi menggunakan .json lokal. Hubungkan Google Apps Script Anda pada menu <strong>Integrasi Apps Script</strong> lalu klik tombol <strong>"Tarik dari Sheet"</strong> di atas.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRoles.map((r) => {
                  const assignedPermsCount = rolePermissions.filter((rp) => rp.role_id === r.id).length;
                  return (
                    <tr key={r.id} className="hover:bg-rose-50/20 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-900 flex items-center justify-center font-bold shrink-0">
                            <ShieldCheck className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="font-bold text-stone-900">{r.nama_role}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-stone-600 max-w-sm">
                        {r.deskripsi || '-'}
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        {r.is_system ? (
                          <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-900 border border-rose-200">
                            System Role
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-stone-100 text-stone-600 border border-stone-200">
                            Kustom
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <span className="inline-block font-semibold text-xs text-rose-950 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-lg">
                          {r.is_system && r.nama_role.toLowerCase().includes('super admin')
                            ? 'Akses Penuh (All)'
                            : `${assignedPermsCount} Permission`}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openPermModal(r)}
                            className="py-1.5 px-3 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-rose-800" />
                            <span>Permissions</span>
                          </button>
                          <button
                            onClick={() => openEdit(r)}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                            title="Edit Role"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {!r.is_system && (
                            <button
                              onClick={() => handleDelete(r)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
                              title="Hapus Role"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="p-4 border-t border-stone-100 bg-stone-50/50">
          <Pagination
            currentPage={currentPage}
            totalItems={activeRoles.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>

      {/* Role Form Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingRole ? 'Edit Role' : 'Tambah Role Baru'}
        subtitle="Definisi peran dan level otorisasi pengguna"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Nama Role *
            </label>
            <input
              type="text"
              value={namaRole}
              onChange={(e) => {
                setNamaRole(e.target.value);
                if (errors.namaRole) setErrors({});
              }}
              placeholder="Contoh: Manager Wedding, Keamanan, Receptionist"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                Boolean(errors.namaRole)
              )}`}
            />
            <FormFieldError error={errors.namaRole} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Deskripsi Tanggung Jawab
            </label>
            <textarea
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              rows={3}
              placeholder="Deskripsi tugas dan wewenang pengguna dalam role ini..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm hover:bg-stone-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm cursor-pointer"
            >
              Simpan Role
            </button>
          </div>
        </form>
      </Modal>

      {/* Permissions Matrix Modal */}
      <Modal
        isOpen={Boolean(permModalRole)}
        onClose={() => setPermModalRole(null)}
        title={permModalRole ? `Hak Akses Permission: ${permModalRole.nama_role}` : ''}
        subtitle="Centang modul yang diizinkan untuk diakses oleh role ini"
        maxWidth="2xl"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-stone-100">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
              Daftar Permissions Sistem ({permissions.length})
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedPermIds(permissions.map((p) => p.id))}
                className="text-xs font-semibold text-rose-900 hover:underline cursor-pointer"
              >
                Pilih Semua
              </button>
              <span className="text-stone-300">|</span>
              <button
                type="button"
                onClick={() => setSelectedPermIds([])}
                className="text-xs font-semibold text-stone-500 hover:underline cursor-pointer"
              >
                Hapus Semua
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
            {permissions.map((p) => {
              const isChecked = selectedPermIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  onClick={() => handleTogglePerm(p.id)}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                    isChecked
                      ? 'bg-rose-50 border-rose-300 text-rose-950 shadow-xs'
                      : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <div className="mt-0.5 shrink-0 text-rose-900">
                    {isChecked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold truncate">{p.nama_permission}</span>
                      <span className="text-[10px] bg-stone-200 text-stone-700 px-1.5 py-0.2 rounded font-semibold">
                        {p.modul}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5 line-clamp-1">
                      {p.deskripsi || 'Izin akses modul'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
            <span className="text-xs text-stone-500">
              Terpilih: <strong>{selectedPermIds.length}</strong> dari {permissions.length} izin
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPermModalRole(null)}
                className="px-4 py-2 rounded-xl border border-stone-300 text-stone-700 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSavePermissions}
                className="px-5 py-2 rounded-xl bg-rose-900 text-white text-xs font-bold hover:bg-rose-950 transition-colors shadow-xs cursor-pointer"
              >
                Simpan Hak Akses
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};
