/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  UserCheck,
  Search,
  Plus,
  Trash2,
  Edit2,
  Clock,
  HeartHandshake,
  MessageSquare,
} from 'lucide-react';
import { useGuestStore } from '../../store/useGuestStore';
import { useEventStore } from '../../store/useEventStore';
import { useAuthStore } from '../../store/useAuthStore';
import { AlasanTidakHadir, TitipKehadiran } from '../../types';
import { generateIdempotencyKey } from '../../services/security';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { FormFieldError } from '../../components/common/FormFieldError';
import { getInputValidationClass } from '../../services/validation';
import { ExportButtons } from '../../components/common/ExportButtons';
import { exportToExcel, exportToPdf } from '../../services/exportService';

export const TitipKehadiranView: React.FC = () => {
  const { activeEventId, events } = useEventStore();
  const {
    titipKehadiran,
    guests,
    addTitipKehadiran,
    updateTitipKehadiran,
    deleteTitipKehadiran,
  } = useGuestStore();
  const { currentUser } = useAuthStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TitipKehadiran | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Form states
  const [selectedGuestId, setSelectedGuestId] = useState('');
  const [namaTamuManual, setNamaTamuManual] = useState('');
  const [wakilGuestId, setWakilGuestId] = useState('');
  const [alasan, setAlasan] = useState<AlasanTidakHadir>('Ada Keperluan');
  const [catatan, setCatatan] = useState('');
  const [errors, setErrors] = useState<{ namaTamuManual?: string }>({});

  // Active event guests and titip list (filter is_active !== false)
  const currentEventGuests = guests.filter(
    (g) => g.event_id === activeEventId && g.is_active !== false
  );
  const currentEventTitip = titipKehadiran.filter(
    (t) => (!t.event_id || t.event_id === activeEventId) && t.is_active !== false
  );

  const filteredList = currentEventTitip.filter((item) => {
    const name = item.nama_tamu || '';
    const note = item.catatan || '';
    return (
      name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.alasan_tidak_hadir.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const paginatedList = filteredList.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setSelectedGuestId('');
    setNamaTamuManual('');
    setWakilGuestId('');
    setAlasan('Ada Keperluan');
    setCatatan('');
    setErrors({});
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: TitipKehadiran) => {
    setEditingItem(item);
    setSelectedGuestId(item.guest_id || '');
    setNamaTamuManual(item.nama_tamu || '');
    setWakilGuestId(item.wakil_id || '');
    setAlasan(item.alasan_tidak_hadir);
    setCatatan(item.catatan || '');
    setErrors({});
    setIsModalOpen(true);
  };

  const handleGuestSelect = (val: string) => {
    setSelectedGuestId(val);
    if (val) {
      const g = guests.find((item) => item.id === val);
      if (g) {
        setNamaTamuManual(g.nama);
        if (errors.namaTamuManual) setErrors({});
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaTamuManual.trim()) {
      setErrors({ namaTamuManual: 'Nama tamu yang berhalangan hadir wajib diisi.' });
      return;
    }
    setErrors({});

    if (!currentUser) return;

    if (editingItem) {
      // Edit existing titip kehadiran
      updateTitipKehadiran(editingItem.id, {
        guest_id: selectedGuestId || null,
        nama_tamu: namaTamuManual.trim(),
        wakil_id: wakilGuestId || null,
        wakil_guest_public_id: wakilGuestId || null,
        alasan_tidak_hadir: alasan,
        catatan: catatan.trim(),
      });

      alertSuccess(
        'Perubahan Tersimpan',
        `Data titip kehadiran "${namaTamuManual}" berhasil diperbarui.`
      );
      setIsModalOpen(false);
      setEditingItem(null);
    } else {
      // Add new titip kehadiran
      const idempotencyToken = generateIdempotencyKey('titip_khd');
      const now = new Date().toISOString();

      const created = addTitipKehadiran(
        {
          event_id: activeEventId || '',
          guest_id: selectedGuestId || null,
          nama_tamu: namaTamuManual.trim(),
          wakil_id: wakilGuestId || null,
          wakil_guest_public_id: wakilGuestId || null,
          alasan_tidak_hadir: alasan,
          catatan: catatan.trim(),
          waktu_kehadiran: now,
          petugas_id: currentUser.id,
        },
        idempotencyToken
      );

      if (created) {
        alertSuccess(
          'Berhasil!',
          `Titip kehadiran atas nama "${namaTamuManual}" berhasil dicatat.`
        );
        setIsModalOpen(false);
      } else {
        alertError('Gagal', 'Terjadi duplikasi pengiriman formulir.');
      }
    }
  };

  const handleDelete = async (item: TitipKehadiran) => {
    const targetName = item.nama_tamu || 'Catatan Kehadiran';
    const confirmed = await alertConfirmDelete(
      targetName,
      'Data titip kehadiran akan dinonaktifkan (soft delete).'
    );
    if (confirmed) {
      deleteTitipKehadiran(item.id);
      alertSuccess('Dihapus', `Data titip kehadiran "${targetName}" berhasil dinonaktifkan.`);
    }
  };

  // Filter tamu yang berhalangan:
  // Tamu yang sudah didata titip kehadiran (atau sudah hadir/check-in) TIDAK ditampilkan lagi di list pilihan,
  // KECUALI jika sedang mengedit record ini sendiri (agar data yang sedang diedit tetap terpilih dengan benar).
  const availableGuestsForTitip = currentEventGuests.filter((g) => {
    // Jika sedang edit dan tamu ini adalah tamu yang sedang diedit, tetap tampilkan
    if (editingItem && editingItem.guest_id === g.id) {
      return true;
    }

    // Filter keluar tamu yang sudah tercatat di daftar titip kehadiran aktif
    const isAlreadyTitip = currentEventTitip.some(
      (t) => t.guest_id === g.id && t.is_active !== false
    );
    if (isAlreadyTitip) {
      return false;
    }

    // Filter keluar tamu yang sudah check-in langsung (sudah hadir fisik)
    if (g.waktu_checkin) {
      return false;
    }

    return true;
  });

  // Options for SearchableSelect: Tamu yang berhalangan
  const guestSelectOptions = [
    { value: '', label: '-- Tamu Belum Ada di Daftar / Input Bebas --' },
    ...availableGuestsForTitip.map((g) => ({
      value: g.id,
      label: g.nama,
      sublabel: `Token: ${g.qr_token || g.qr_code || '-'} • Pihak ${g.pihak} • ${g.relasi}`,
    })),
  ];

  // Options for SearchableSelect: Tamu yang mewakili
  // Tamu wakil bisa dari tamu terdaftar, kecuali tamu yang bersangkutan sendiri
  const wakilSelectOptions = [
    { value: '', label: '-- Tidak Ada / Kirim Pesan Mandiri --' },
    ...currentEventGuests
      .filter((g) => !selectedGuestId || g.id !== selectedGuestId)
      .map((g) => ({
        value: g.id,
        label: g.nama,
        sublabel: `${g.waktu_checkin ? '✓ Sudah Hadir di Lokasi • ' : ''}${g.relasi} (${g.pihak})`,
      })),
  ];

  const alasanOptions = [
    { value: 'Jarak Jauh', label: 'Jarak Jauh' },
    { value: 'Ada Keperluan', label: 'Ada Keperluan' },
    { value: 'Jadwal Padat', label: 'Jadwal Padat' },
    { value: 'Sedang Sakit', label: 'Sedang Sakit' },
    { value: 'Lainnya', label: 'Lainnya' },
  ];

  const currentEvent = events.find((e) => e.id === activeEventId);
  const eventName = currentEvent ? currentEvent.nama_event : 'Resepsi Pernikahan';

  const handleExportExcel = () => {
    const rows = filteredList.map((item, index) => {
      const wakil = guests.find((g) => g.id === item.wakil_id);
      return [
        index + 1,
        item.nama_tamu || 'Tamu Tanpa Nama',
        item.alasan_tidak_hadir,
        wakil ? wakil.nama : 'Tidak Ada (Diwakilkan Digital)',
        item.catatan?.trim() || '-',
        item.waktu_kehadiran ? item.waktu_kehadiran.split('T')[1]?.substring(0, 5) + ' WIB' : '10:00 WIB',
      ];
    });

    exportToExcel({
      title: 'Daftar Titip Kehadiran & Doa Restu',
      subtitle: `Total: ${filteredList.length} Catatan Tamu Berhalangan Hadir`,
      eventName,
      filename: `Titip_Kehadiran_${eventName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`,
      headers: [
        'No',
        'Nama Tamu Berhalangan',
        'Alasan Tidak Hadir',
        'Diwakilkan Oleh',
        'Doa & Pesan',
        'Waktu Catat',
      ],
      rows,
    });
  };

  const handleExportPdf = () => {
    const rows = filteredList.map((item, index) => {
      const wakil = guests.find((g) => g.id === item.wakil_id);
      return [
        index + 1,
        item.nama_tamu || 'Tamu Tanpa Nama',
        item.alasan_tidak_hadir,
        wakil ? wakil.nama : '-',
        item.catatan?.trim() || '-',
        item.waktu_kehadiran ? item.waktu_kehadiran.split('T')[1]?.substring(0, 5) : '10:00',
      ];
    });

    exportToPdf({
      title: 'Laporan Titip Kehadiran & Ucapan Doa',
      subtitle: `Total: ${filteredList.length} Tamu Berhalangan Hadir Langsung`,
      eventName,
      filename: `Titip_Kehadiran_${eventName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`,
      headers: [
        'No',
        'Nama Tamu',
        'Alasan',
        'Diwakilkan Oleh',
        'Doa & Ucapan Restu',
        'Waktu',
      ],
      rows,
      orientation: 'portrait',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 font-heading">
            Titip Kehadiran ({currentEventTitip.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Catat ucapan, doa restu, serta konfirmasi tamu yang berhalangan hadir langsung atau diwakilkan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <ExportButtons
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            disabled={filteredList.length === 0}
          />

          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Titip Kehadiran</span>
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
        <div className="relative w-full max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari nama tamu, alasan, atau ucapan doa..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-800"
          />
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200/90 text-stone-600 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-5">Tamu Berhalangan</th>
                <th className="py-3.5 px-5 text-center">Alasan Tidak Hadir</th>
                <th className="py-3.5 px-5">Diwakilkan Oleh</th>
                <th className="py-3.5 px-5">Ucapan Doa & Pesan</th>
                <th className="py-3.5 px-5 text-center">Waktu Catat</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400">
                    <UserCheck className="w-9 h-9 mx-auto text-stone-300 mb-2" />
                    Belum ada catatan titip kehadiran pada acara ini.
                  </td>
                </tr>
              ) : (
                paginatedList.map((item) => {
                  const wakil = guests.find((g) => g.id === item.wakil_id);
                  const hasDoa = Boolean(item.catatan && item.catatan.trim().length > 0);

                  return (
                    <tr key={item.id} className="hover:bg-rose-50/20 transition-colors">
                      <td className="py-3.5 px-5">
                        <span className="font-bold text-stone-900">{item.nama_tamu}</span>
                      </td>
                      <td className="py-3.5 px-5 text-center whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                          {item.alasan_tidak_hadir}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        {wakil ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-rose-900 font-medium bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-100">
                            <HeartHandshake className="w-3.5 h-3.5 text-rose-800 shrink-0" />
                            <span>{wakil.nama}</span>
                          </div>
                        ) : (
                          <span className="text-stone-400 text-xs">-</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-stone-700 max-w-sm">
                        {hasDoa ? (
                          <div className="p-2 rounded-lg bg-stone-50 border border-stone-200/60 text-xs italic text-stone-700 flex items-start gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">"{item.catatan.trim()}"</span>
                          </div>
                        ) : (
                          <span className="text-stone-400">-</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-center text-xs text-stone-500 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-stone-400" />
                          <span>{item.waktu_kehadiran ? item.waktu_kehadiran.split('T')[1]?.substring(0, 5) : '10:00'} WIB</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenEditModal(item)}
                            title="Edit Data Titip Kehadiran"
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs cursor-pointer transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(item)}
                            title="Hapus Catatan"
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs cursor-pointer transition-colors"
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
            totalItems={filteredList.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>

      {/* Modal Add / Edit */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
        }}
        title={editingItem ? 'Edit Titip Kehadiran' : 'Catat Titip Kehadiran'}
        subtitle={
          editingItem
            ? 'Perbarui data tamu berhalangan, perwakilan, atau pesan doa'
            : 'Mencatat ucapan doa bagi tamu yang berhalangan hadir atau diwakilkan'
        }
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Pilih dari Daftar Tamu (Opsional)
            </label>
            <SearchableSelect
              options={guestSelectOptions}
              value={selectedGuestId}
              onChange={handleGuestSelect}
              placeholder="Cari nama tamu terdaftar..."
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Nama Tamu yang Berhalangan *
            </label>
            <input
              type="text"
              value={namaTamuManual}
              onChange={(e) => {
                setNamaTamuManual(e.target.value);
                if (errors.namaTamuManual) setErrors({});
              }}
              placeholder="Nama tamu..."
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none ${getInputValidationClass(
                Boolean(errors.namaTamuManual)
              )}`}
            />
            <FormFieldError error={errors.namaTamuManual} />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Tamu yang Mewakili (Opsional)
            </label>
            <SearchableSelect
              options={wakilSelectOptions}
              value={wakilGuestId}
              onChange={setWakilGuestId}
              placeholder="Cari tamu yang mewakili..."
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Alasan Tidak Hadir *
            </label>
            <SearchableSelect
              options={alasanOptions}
              value={alasan}
              onChange={(val) => setAlasan(val as AlasanTidakHadir)}
              placeholder="Pilih Alasan"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Catatan Doa & Pesan Ucapan (Opsional)
            </label>
            <textarea
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              rows={3}
              placeholder="Tuliskan doa restu untuk mempelai jika ada..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-rose-800 focus:outline-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                setEditingItem(null);
              }}
              className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm hover:bg-stone-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm cursor-pointer"
            >
              {editingItem ? 'Simpan Perubahan' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
