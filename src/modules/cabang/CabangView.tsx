/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Building2, Plus, Edit2, Trash2, MapPin } from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { Cabang } from '../../types';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import { validateRequired, validateMinLength, getInputValidationClass } from '../../services/validation';
import { FormFieldError } from '../../components/common/FormFieldError';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { generateIdempotencyKey } from '../../services/security';

export const CabangView: React.FC = () => {
  const { cabang, addCabang, updateCabang, deleteCabang } = useMasterStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Cabang | null>(null);
  const [nama, setNama] = useState('');
  const [kota, setKota] = useState('');
  const [alamat, setAlamat] = useState('');
  const [status, setStatus] = useState<'AKTIF' | 'NONAKTIF'>('AKTIF');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Filter soft-deleted cabang
  const activeCabang = cabang.filter((c) => c.is_active !== false);

  const paginatedCabang = activeCabang.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openAdd = () => {
    setEditingItem(null);
    setNama('');
    setKota('');
    setAlamat('');
    setStatus('AKTIF');
    setErrors({});
    setIsModalOpen(true);
  };

  const openEdit = (c: Cabang) => {
    setEditingItem(c);
    setNama(c.nama);
    setKota(c.kota);
    setAlamat(c.alamat);
    setStatus(c.status);
    setErrors({});
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    const namaErr =
      validateRequired(nama, 'Nama cabang') ||
      validateMinLength(nama, 3, 'Nama cabang');
    if (namaErr) errs.nama = namaErr;

    const kotaErr = validateRequired(kota, 'Kota');
    if (kotaErr) errs.kota = kotaErr;

    const alamatErr =
      validateRequired(alamat, 'Alamat lengkap') ||
      validateMinLength(alamat, 5, 'Alamat lengkap');
    if (alamatErr) errs.alamat = alamatErr;

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    if (editingItem) {
      updateCabang(editingItem.id, { nama, kota, alamat, status });
      alertSuccess('Diperbarui', `Cabang "${nama}" telah diperbarui.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('cabang_add');
      try {
        addCabang(nama, kota, alamat, status, idempotencyToken);
        alertSuccess('Ditambahkan', `Cabang "${nama}" berhasil dibuat.`);
      } catch (err: unknown) {
        alertError('Gagal Menambahkan Cabang', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
        return;
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (item: Cabang) => {
    const confirmed = await alertConfirmDelete(
      item.nama,
      'Cabang akan dinonaktifkan (soft delete) dari sistem.'
    );
    if (confirmed) {
      deleteCabang(item.id);
      alertSuccess('Dinonaktifkan', `Cabang "${item.nama}" berhasil dinonaktifkan.`);
    }
  };

  const statusOptions = [
    { value: 'AKTIF', label: 'AKTIF' },
    { value: 'NONAKTIF', label: 'NONAKTIF' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Cabang Wedding Organizer ({activeCabang.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Pengaturan unit cabang operasional dan venue di berbagai kota.
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Cabang</span>
        </button>
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200/90 text-stone-600 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-5">Nama Cabang</th>
                <th className="py-3.5 px-5">Kota</th>
                <th className="py-3.5 px-5">Alamat Lengkap</th>
                <th className="py-3.5 px-5 text-center">Status Operasional</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {paginatedCabang.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-stone-400">
                    Belum ada data cabang wedding.
                  </td>
                </tr>
              ) : (
                paginatedCabang.map((c) => (
                  <tr key={c.id} className="hover:bg-rose-50/20 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-900 flex items-center justify-center shrink-0">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-stone-900">{c.nama}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-semibold text-rose-900 text-xs bg-rose-50/60 px-2 py-1 rounded-md border border-rose-100/60">
                        {c.kota}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-stone-600 max-w-sm">
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{c.alamat}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-center whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${
                          c.status === 'AKTIF'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-stone-100 text-stone-500 border-stone-200'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(c)}
                          className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                          title="Edit Cabang"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(c)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
                          title="Hapus Cabang"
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
        <div className="p-4 border-t border-stone-100 bg-stone-50/50">
          <Pagination
            currentPage={currentPage}
            totalItems={activeCabang.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Cabang' : 'Tambah Cabang Baru'}
        subtitle="Kelola data kantor cabang wedding organizer"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Nama Cabang *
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
              placeholder="Contoh: Cabang Jakarta Selatan - Ballroom"
              className={getInputValidationClass(Boolean(errors.nama))}
            />
            <FormFieldError error={errors.nama} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Kota *
            </label>
            <input
              type="text"
              value={kota}
              onChange={(e) => {
                setKota(e.target.value);
                if (errors.kota) {
                  setErrors((prev) => {
                    const c = { ...prev };
                    delete c.kota;
                    return c;
                  });
                }
              }}
              placeholder="Jakarta, Bandung, Surabaya..."
              className={getInputValidationClass(Boolean(errors.kota))}
            />
            <FormFieldError error={errors.kota} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Alamat Lengkap *
            </label>
            <textarea
              value={alamat}
              onChange={(e) => {
                setAlamat(e.target.value);
                if (errors.alamat) {
                  setErrors((prev) => {
                    const c = { ...prev };
                    delete c.alamat;
                    return c;
                  });
                }
              }}
              rows={2}
              placeholder="Jalan, nomor gedung..."
              className={getInputValidationClass(Boolean(errors.alamat), 'w-full px-3.5 py-2 rounded-xl text-sm transition-all')}
            />
            <FormFieldError error={errors.alamat} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Status Cabang
            </label>
            <SearchableSelect
              options={statusOptions}
              value={status}
              onChange={(val) => setStatus(val as 'AKTIF' | 'NONAKTIF')}
              placeholder="Pilih Status"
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
              Simpan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
