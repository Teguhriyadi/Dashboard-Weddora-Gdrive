/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { KeyRound, Plus, Edit2, Trash2, Search } from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { Permission } from '../../types';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { FormFieldError } from '../../components/common/FormFieldError';
import { getInputValidationClass } from '../../services/validation';
import { generateIdempotencyKey } from '../../services/security';

export const PermissionView: React.FC = () => {
  const { permissions, addPermission, updatePermission, deletePermission } = useMasterStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Permission | null>(null);
  const [namaPermission, setNamaPermission] = useState('');
  const [modul, setModul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Filter soft-deleted permissions
  const activePermissions = permissions.filter((p) => (p as any).is_active !== false);

  const filteredPermissions = activePermissions.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.nama_permission.toLowerCase().includes(q) ||
      p.modul.toLowerCase().includes(q) ||
      (p.deskripsi && p.deskripsi.toLowerCase().includes(q))
    );
  });

  const totalItems = filteredPermissions.length;
  const paginatedPermissions = filteredPermissions.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openAdd = () => {
    setEditingItem(null);
    setNamaPermission('');
    setModul('Dashboard');
    setDeskripsi('');
    setErrors({});
    setIsModalOpen(true);
  };

  const openEdit = (p: Permission) => {
    setEditingItem(p);
    setNamaPermission(p.nama_permission);
    setModul(p.modul);
    setDeskripsi(p.deskripsi || '');
    setErrors({});
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!namaPermission.trim()) {
      newErrors.namaPermission = 'Kode nama permission wajib diisi.';
    }

    if (!modul.trim()) {
      newErrors.modul = 'Kategori modul wajib diisi.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    if (editingItem) {
      updatePermission(editingItem.id, namaPermission, modul, deskripsi);
      alertSuccess('Diperbarui', `Permission "${namaPermission}" telah diubah.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('perm_add');
      try {
        addPermission(namaPermission, modul, deskripsi, idempotencyToken);
        alertSuccess('Ditambahkan', `Permission "${namaPermission}" berhasil didaftarkan.`);
      } catch (err: unknown) {
        alertError('Gagal Menambahkan Permission', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
        return;
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (p: Permission) => {
    const confirmed = await alertConfirmDelete(
      p.nama_permission,
      'Menonaktifkan permission ini akan mencabut izin terkait dari seluruh role.'
    );
    if (confirmed) {
      deletePermission(p.id);
      alertSuccess('Dihapus (Soft Delete)', `Permission "${p.nama_permission}" berhasil dinonaktifkan.`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Hak Akses Permissions ({activePermissions.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Daftar kode hak akses granular (tamu.manage, checkin.qr, titip_kado.manage, dll).
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Permission</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari kode permission atau modul..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-800"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col">
        <div className="table-scroll-container w-full">
          <table className="w-full text-left border-collapse text-sm min-w-[750px]">
          <thead>
            <tr className="bg-stone-50 text-stone-600 text-xs uppercase tracking-wider border-b border-stone-200">
              <th className="py-3.5 px-4 font-bold">Kode Permission</th>
              <th className="py-3.5 px-4 font-bold">Modul Terkait</th>
              <th className="py-3.5 px-4 font-bold">Deskripsi</th>
              <th className="py-3.5 px-4 font-bold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {paginatedPermissions.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-12 text-center text-stone-500 text-sm">
                  <div className="max-w-md mx-auto space-y-1.5">
                    <p className="font-bold text-stone-800 text-base">Belum Ada Data Hak Akses Permission</p>
                    <p className="text-xs text-stone-500">
                      Data tidak lagi menggunakan .json lokal. Hubungkan Google Apps Script Anda pada menu <strong>Integrasi Apps Script</strong> lalu klik tombol <strong>"Tarik dari Sheet"</strong> di atas.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedPermissions.map((p) => (
                <tr key={p.id} className="hover:bg-rose-50/30">
                  <td className="py-3.5 px-4 font-mono text-xs font-bold text-rose-950 flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-rose-800" />
                    <span>{p.nama_permission}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-stone-100 text-stone-700">
                      {p.modul}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-stone-600">{p.deskripsi || '-'}</td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                        title="Edit Permission"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(p)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
                        title="Hapus (Nonaktifkan)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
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
        title={editingItem ? 'Edit Permission' : 'Tambah Permission Baru'}
        subtitle="Konfigurasi izin akses granular untuk pengguna"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Kode Nama Permission *
            </label>
            <input
              type="text"
              value={namaPermission}
              onChange={(e) => {
                setNamaPermission(e.target.value);
                if (errors.namaPermission) setErrors((prev) => ({ ...prev, namaPermission: '' }));
              }}
              placeholder="modul.action (contoh: tamu.export)"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono focus:outline-none ${getInputValidationClass(
                Boolean(errors.namaPermission)
              )}`}
            />
            <FormFieldError error={errors.namaPermission} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Kategori Modul *
            </label>
            <input
              type="text"
              value={modul}
              onChange={(e) => {
                setModul(e.target.value);
                if (errors.modul) setErrors((prev) => ({ ...prev, modul: '' }));
              }}
              placeholder="Dashboard, Check-in, Data Tamu, etc."
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                Boolean(errors.modul)
              )}`}
            />
            <FormFieldError error={errors.modul} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Deskripsi Izin
            </label>
            <textarea
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              rows={2}
              placeholder="Penjelasan wewenang pengguna dengan permission ini..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
            />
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
              Simpan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
