/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { LandingPageTema } from '../../types';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import {
  validateRequired,
  validateMinLength,
  validateUrl,
  getInputValidationClass,
} from '../../services/validation';
import { FormFieldError } from '../../components/common/FormFieldError';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { generateIdempotencyKey } from '../../services/security';

export const LandingPageTemaView: React.FC = () => {
  const { lpTema, lpKategori, addLpTema, updateLpTema, deleteLpTema } = useMasterStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LandingPageTema | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Form states
  const [nama, setNama] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [badge, setBadge] = useState('POPULAR');
  const [lpKategoriId, setLpKategoriId] = useState('');
  const [imgBg, setImgBg] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Filter soft-deleted themes
  const activeLpTema = lpTema.filter((t) => t.is_active !== false);

  const paginatedLpTema = activeLpTema.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openAdd = () => {
    setEditingItem(null);
    setNama('');
    setSubtitle('');
    setDeskripsi('');
    setBadge('POPULAR');
    setLpKategoriId(lpKategori.length > 0 ? lpKategori[0].id : '');
    setImgBg('https://images.unsplash.com/photo-1522673607200-164d1b6ce486?w=600&auto=format&fit=crop&q=80');
    setErrors({});
    setIsModalOpen(true);
  };

  const openEdit = (t: LandingPageTema) => {
    setEditingItem(t);
    setNama(t.nama);
    setSubtitle(t.subtitle);
    setDeskripsi(t.deskripsi);
    setBadge(t.badge);
    setLpKategoriId(t.lp_kategori_id);
    setImgBg(t.img_bg);
    setErrors({});
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    const namaErr =
      validateRequired(nama, 'Nama tema') ||
      validateMinLength(nama, 3, 'Nama tema');
    if (namaErr) errs.nama = namaErr;

    const subtitleErr = validateRequired(subtitle, 'Sub-judul tema');
    if (subtitleErr) errs.subtitle = subtitleErr;

    const imgErr = validateUrl(imgBg, 'URL gambar background', true);
    if (imgErr) errs.imgBg = imgErr;

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    if (editingItem) {
      updateLpTema(editingItem.id, {
        nama,
        subtitle,
        deskripsi,
        badge,
        lp_kategori_id: lpKategoriId,
        img_bg: imgBg,
      });
      alertSuccess('Diperbarui', `Tema "${nama}" berhasil diperbarui.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('lp_tema_add');
      try {
        addLpTema({
          nama,
          subtitle,
          deskripsi,
          badge,
          lp_kategori_id: lpKategoriId || lpKategori[0]?.id || '',
          img_bg: imgBg || 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?w=600&auto=format&fit=crop&q=80',
        }, idempotencyToken);
        alertSuccess('Ditambahkan', `Tema "${nama}" berhasil ditambahkan.`);
      } catch (err: unknown) {
        alertError('Gagal Menambahkan Tema', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
        return;
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (t: LandingPageTema) => {
    const confirmed = await alertConfirmDelete(
      t.nama,
      'Tema undangan pernikahan ini akan dinonaktifkan (soft delete).'
    );
    if (confirmed) {
      deleteLpTema(t.id);
      alertSuccess('Dihapus', `Tema "${t.nama}" berhasil dinonaktifkan.`);
    }
  };

  const lpKategoriOptions = lpKategori
    .filter((k) => k.is_active !== false)
    .map((k) => ({
      value: k.id,
      label: k.nama_kategori,
      sublabel: k.slug,
    }));

  const badgeOptions = [
    { value: 'POPULAR', label: 'POPULAR' },
    { value: 'EXCLUSIVE', label: 'EXCLUSIVE' },
    { value: 'NEW', label: 'NEW' },
    { value: 'TRENDING', label: 'TRENDING' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Landing Page Tema Undangan ({activeLpTema.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Katalog tema desain visual landing page undangan yang dapat dipilih oleh customer.
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Tema Baru</span>
        </button>
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200/90 text-stone-600 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-5">Preview</th>
                <th className="py-3.5 px-5">Nama Tema & Badge</th>
                <th className="py-3.5 px-5">Kategori</th>
                <th className="py-3.5 px-5">Deskripsi</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {paginatedLpTema.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-stone-400">
                    Belum ada data tema landing page.
                  </td>
                </tr>
              ) : (
                paginatedLpTema.map((tema) => {
                  const category = lpKategori.find((k) => k.id === tema.lp_kategori_id);
                  return (
                    <tr key={tema.id} className="hover:bg-rose-50/20 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <img
                          src={tema.img_bg}
                          alt={tema.nama}
                          className="w-16 h-11 rounded-lg object-cover border border-stone-200 shadow-2xs"
                        />
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900">{tema.nama}</span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-900 border border-rose-200">
                            {tema.badge}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600 font-medium mt-0.5">{tema.subtitle}</p>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="text-xs font-semibold text-rose-900 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-100">
                          {category?.nama_kategori || 'Kategori Umum'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-stone-600 max-w-sm">
                        <p className="line-clamp-2">{tema.deskripsi}</p>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEdit(tema)}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                            title="Edit Tema"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(tema)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
                            title="Hapus Tema"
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
        <div className="p-4 border-t border-stone-100 bg-stone-50/50">
          <Pagination
            currentPage={currentPage}
            totalItems={activeLpTema.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Tema Undangan' : 'Tambah Tema Undangan'}
        subtitle="Kelola desain template landing page undangan"
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Nama Tema *
            </label>
            <input
              type="text"
              value={nama}
              onChange={(e) => {
                setNama(e.target.value);
                if (errors.nama) {
                  setErrors((prev) => {
                    const c = { ...prev };
                    delete c.nama;
                    return c;
                  });
                }
              }}
              placeholder="Burgundy Crimson Elegance"
              className={getInputValidationClass(Boolean(errors.nama))}
            />
            <FormFieldError error={errors.nama} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Sub-Judul Tema *
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => {
                setSubtitle(e.target.value);
                if (errors.subtitle) {
                  setErrors((prev) => {
                    const c = { ...prev };
                    delete c.subtitle;
                    return c;
                  });
                }
              }}
              placeholder="Kemewahan modern bernuansa maroon anggun"
              className={getInputValidationClass(Boolean(errors.subtitle))}
            />
            <FormFieldError error={errors.subtitle} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Kategori Landing Page
              </label>
              <SearchableSelect
                options={lpKategoriOptions}
                value={lpKategoriId}
                onChange={setLpKategoriId}
                placeholder="Pilih Kategori"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Label Badge
              </label>
              <SearchableSelect
                options={badgeOptions}
                value={badge}
                onChange={setBadge}
                placeholder="Pilih Badge"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              URL Gambar Background / Preview *
            </label>
            <input
              type="text"
              value={imgBg}
              onChange={(e) => {
                setImgBg(e.target.value);
                if (errors.imgBg) {
                  setErrors((prev) => {
                    const c = { ...prev };
                    delete c.imgBg;
                    return c;
                  });
                }
              }}
              placeholder="https://images.unsplash..."
              className={getInputValidationClass(Boolean(errors.imgBg))}
            />
            <FormFieldError error={errors.imgBg} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Deskripsi Tema
            </label>
            <textarea
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              rows={2}
              placeholder="Penjelasan keindahan desain dan kecocokan acara..."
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
              Simpan Tema
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
