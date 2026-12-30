/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Tag, Plus, Edit2, Trash2 } from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { Kategori } from '../../types';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import { validateRequired, validateMinLength, getInputValidationClass } from '../../services/validation';
import { FormFieldError } from '../../components/common/FormFieldError';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { generateIdempotencyKey } from '../../services/security';

export const KategoriView: React.FC = () => {
  const { kategori, addKategori, updateKategori, deleteKategori } = useMasterStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Kategori | null>(null);
  const [namaKategori, setNamaKategori] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [fieldError, setFieldError] = useState<string | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Filter out soft-deleted categories
  const activeKategori = kategori.filter((k) => k.is_active !== false);

  const paginatedKategori = activeKategori.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openAdd = () => {
    setEditingItem(null);
    setNamaKategori('');
    setIsActive(true);
    setFieldError(null);
    setIsModalOpen(true);
  };

  const openEdit = (item: Kategori) => {
    setEditingItem(item);
    setNamaKategori(item.nama_kategori);
    setIsActive(item.is_active);
    setFieldError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err =
      validateRequired(namaKategori, 'Nama kategori') ||
      validateMinLength(namaKategori, 2, 'Nama kategori');

    if (err) {
      setFieldError(err);
      return;
    }

    if (editingItem) {
      updateKategori(editingItem.id, namaKategori, isActive);
      alertSuccess('Diperbarui', `Kategori "${namaKategori}" telah diperbarui.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('kat_add');
      try {
        addKategori(namaKategori, idempotencyToken);
        alertSuccess('Ditambahkan', `Kategori "${namaKategori}" berhasil dibuat.`);
      } catch (err: unknown) {
        alertError('Gagal Menambahkan Kategori', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
        return;
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (item: Kategori) => {
    const confirmed = await alertConfirmDelete(
      item.nama_kategori,
      'Kategori akan dinonaktifkan (soft delete) dari sistem.'
    );
    if (confirmed) {
      deleteKategori(item.id);
      alertSuccess('Dihapus', `Kategori "${item.nama_kategori}" berhasil dinonaktifkan.`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Kategori Tamu Undangan ({activeKategori.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Klasifikasi tamu seperti VVIP, VIP Partner, Keluarga Besar, dan Teman Kolega.
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Kategori</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col">
        <div className="table-scroll-container w-full">
          <table className="w-full text-left border-collapse text-sm min-w-[700px]">
          <thead>
            <tr className="bg-stone-50 text-stone-600 text-xs uppercase tracking-wider border-b border-stone-200">
              <th className="py-3.5 px-4 font-bold">Nama Kategori</th>
              <th className="py-3.5 px-4 font-bold">Status</th>
              <th className="py-3.5 px-4 font-bold">Dibuat Pada</th>
              <th className="py-3.5 px-4 font-bold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {paginatedKategori.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-12 text-center text-stone-400">
                  Belum ada data kategori tamu. Klik "Tambah Kategori" untuk menambahkan.
                </td>
              </tr>
            ) : (
              paginatedKategori.map((k) => (
                <tr key={k.id} className="hover:bg-rose-50/30">
                  <td className="py-3.5 px-4 font-bold text-stone-900 flex items-center gap-2">
                    <Tag className="w-4 h-4 text-rose-800" />
                    <span>{k.nama_kategori}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold ${
                        k.is_active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {k.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-stone-500">
                    {k.created_at ? new Date(k.created_at).toLocaleDateString('id-ID') : '-'}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => openEdit(k)}
                        title="Edit Kategori"
                        className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(k)}
                        title="Hapus Kategori"
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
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
          totalItems={activeKategori.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Kategori' : 'Tambah Kategori'}
        subtitle="Pengelompokan status kehormatan tamu undangan"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Nama Kategori *
            </label>
            <input
              type="text"
              value={namaKategori}
              onChange={(e) => {
                setNamaKategori(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="Contoh: VIP Partner, Keluarga Besar"
              className={getInputValidationClass(Boolean(fieldError))}
            />
            <FormFieldError error={fieldError} />
          </div>

          {editingItem && (
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_active_cat"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 text-rose-900 rounded focus:ring-rose-800"
              />
              <label htmlFor="is_active_cat" className="text-xs font-semibold text-stone-700">
                Status Kategori Aktif
              </label>
            </div>
          )}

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
              Simpan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
