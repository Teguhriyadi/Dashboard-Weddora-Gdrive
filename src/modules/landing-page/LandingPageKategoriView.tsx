/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Globe, Plus, Edit2, Trash2 } from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { LandingPageKategori } from '../../types';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import { validateRequired, validateMinLength, getInputValidationClass } from '../../services/validation';
import { FormFieldError } from '../../components/common/FormFieldError';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { generateIdempotencyKey } from '../../services/security';

export const LandingPageKategoriView: React.FC = () => {
  const { lpKategori, addLpKategori, updateLpKategori, deleteLpKategori } = useMasterStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LandingPageKategori | null>(null);
  const [namaKategori, setNamaKategori] = useState('');
  const [slug, setSlug] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Filter soft-deleted
  const activeLpKategori = lpKategori.filter((k) => k.is_active !== false);

  const paginatedLpKategori = activeLpKategori.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openAdd = () => {
    setEditingItem(null);
    setNamaKategori('');
    setSlug('');
    setIsActive(true);
    setErrors({});
    setIsModalOpen(true);
  };

  const openEdit = (item: LandingPageKategori) => {
    setEditingItem(item);
    setNamaKategori(item.nama_kategori);
    setSlug(item.slug);
    setIsActive(item.is_active);
    setErrors({});
    setIsModalOpen(true);
  };

  const handleNameChange = (val: string) => {
    setNamaKategori(val);
    if (errors.namaKategori) {
      setErrors((prev) => {
        const c = { ...prev };
        delete c.namaKategori;
        return c;
      });
    }
    if (!editingItem) {
      const generatedSlug = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      setSlug(generatedSlug);
      if (errors.slug) {
        setErrors((prev) => {
          const c = { ...prev };
          delete c.slug;
          return c;
        });
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    const namaErr =
      validateRequired(namaKategori, 'Nama kategori landing page') ||
      validateMinLength(namaKategori, 2, 'Nama kategori landing page');
    if (namaErr) errs.namaKategori = namaErr;

    const slugErr = validateRequired(slug, 'Slug URL');
    if (slugErr) errs.slug = slugErr;

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    if (editingItem) {
      updateLpKategori(editingItem.id, namaKategori, slug, isActive);
      alertSuccess('Diperbarui', `Landing page kategori "${namaKategori}" telah diperbarui.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('lp_kat_add');
      try {
        addLpKategori(namaKategori, slug || `lp-${Date.now()}`, idempotencyToken);
        alertSuccess('Ditambahkan', `Landing page kategori "${namaKategori}" berhasil dibuat.`);
      } catch (err: unknown) {
        alertError('Gagal Menambahkan Kategori', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
        return;
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (item: LandingPageKategori) => {
    const confirmed = await alertConfirmDelete(
      item.nama_kategori,
      'Kategori akan dinonaktifkan (soft delete) dari katalog tema.'
    );
    if (confirmed) {
      deleteLpKategori(item.id);
      alertSuccess('Dihapus', `Kategori "${item.nama_kategori}" berhasil dinonaktifkan.`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Landing Page Kategori ({activeLpKategori.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Pengelompokan tema undangan digital pernikahan (Botanical, Traditional, Modern Luxury).
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah LP Kategori</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col">
        <div className="table-scroll-container w-full">
          <table className="w-full text-left border-collapse text-sm min-w-[750px]">
          <thead>
            <tr className="bg-stone-50 text-stone-600 text-xs uppercase tracking-wider border-b border-stone-200">
              <th className="py-3.5 px-4 font-bold">Nama Kategori</th>
              <th className="py-3.5 px-4 font-bold">Slug URL</th>
              <th className="py-3.5 px-4 font-bold">Status</th>
              <th className="py-3.5 px-4 font-bold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {paginatedLpKategori.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-12 text-center text-stone-400">
                  Belum ada data kategori landing page. Klik "Tambah LP Kategori" untuk menambahkan.
                </td>
              </tr>
            ) : (
              paginatedLpKategori.map((k) => (
                <tr key={k.id} className="hover:bg-rose-50/30">
                  <td className="py-3.5 px-4 font-bold text-stone-900 flex items-center gap-2">
                    <Globe className="w-4 h-4 text-rose-800" />
                    <span>{k.nama_kategori}</span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-stone-600">{k.slug}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                        k.is_active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {k.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => openEdit(k)}
                        className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                        title="Edit Kategori Tema"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(k)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
                        title="Hapus Kategori Tema"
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
          totalItems={activeLpKategori.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit LP Kategori' : 'Tambah LP Kategori'}
        subtitle="Kategori desain untuk halaman publik landing page"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Nama Kategori Landing Page *
            </label>
            <input
              type="text"
              value={namaKategori}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Contoh: Modern Botanical"
              className={getInputValidationClass(Boolean(errors.namaKategori))}
            />
            <FormFieldError error={errors.namaKategori} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Slug URL *
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value);
                if (errors.slug) {
                  setErrors((prev) => {
                    const c = { ...prev };
                    delete c.slug;
                    return c;
                  });
                }
              }}
              placeholder="modern-botanical"
              className={getInputValidationClass(Boolean(errors.slug), 'w-full px-3.5 py-2.5 rounded-xl text-sm font-mono transition-all')}
            />
            <FormFieldError error={errors.slug} />
          </div>

          {editingItem && (
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_active_lp_cat"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 text-rose-900 rounded focus:ring-rose-800"
              />
              <label htmlFor="is_active_lp_cat" className="text-xs font-semibold text-stone-700">
                Status Aktif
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
