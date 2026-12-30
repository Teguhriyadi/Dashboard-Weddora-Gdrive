/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Plus,
  MapPin,
  Clock,
  Trash2,
  Edit2,
  Building,
  UserCheck,
  X,
} from 'lucide-react';
import { useEventStore } from '../../store/useEventStore';
import { useMasterStore } from '../../store/useMasterStore';
import { MasterEvent, EventStatus, JabatanEventUser } from '../../types';
import { alertConfirmDelete, alertSuccess, alertError } from '../../services/sweetalert';
import {
  validateRequired,
  validateMinLength,
  validateDate,
  getInputValidationClass,
} from '../../services/validation';
import { FormFieldError } from '../../components/common/FormFieldError';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';
import { generateIdempotencyKey } from '../../services/security';
import { Modal } from '../../components/common/Modal';

export const MasterEventView: React.FC = () => {
  const {
    events,
    activeEventId,
    setActiveEventId,
    addEvent,
    updateEvent,
    deleteEvent,
    assignUserToEvent,
    settingEventUsers,
    removeUserFromEvent,
  } = useEventStore();
  const { cabang, users } = useMasterStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<MasterEvent | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Assignment Modal
  const [assignModalEvent, setAssignModalEvent] = useState<MasterEvent | null>(null);
  const [assignUserId, setAssignUserId] = useState('');
  const [assignJabatan, setAssignJabatan] = useState<JabatanEventUser>('PETUGAS');
  const [assignError, setAssignError] = useState<string | null>(null);

  // Form states
  const [cabangId, setCabangId] = useState('');
  const [namaCpp, setNamaCpp] = useState('');
  const [namaCpw, setNamaCpw] = useState('');
  const [namaEvent, setNamaEvent] = useState('');
  const [slug, setSlug] = useState('');
  const [tanggal, setTanggal] = useState('');
  const [waktuMulai, setWaktuMulai] = useState('10:00');
  const [waktuSelesai, setWaktuSelesai] = useState('14:00');
  const [lokasi, setLokasi] = useState('');
  const [status, setStatus] = useState<EventStatus>('AKTIF');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Filter soft-deleted events
  const activeEvents = events.filter((e) => e.is_active !== false);

  const paginatedEvents = activeEvents.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const openAddModal = () => {
    setEditingEvent(null);
    setCabangId(cabang.length > 0 ? cabang[0].id : '');
    setNamaCpp('');
    setNamaCpw('');
    setNamaEvent('');
    setSlug('');
    setTanggal(new Date().toISOString().split('T')[0]);
    setWaktuMulai('10:00');
    setWaktuSelesai('14:00');
    setLokasi('');
    setStatus('AKTIF');
    setErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (event: MasterEvent) => {
    setEditingEvent(event);
    setCabangId(event.cabang_id);
    setNamaCpp(event.nama_cpp);
    setNamaCpw(event.nama_cpw);
    setNamaEvent(event.nama_event);
    setSlug(event.slug);
    setTanggal(event.tanggal);
    setWaktuMulai(event.waktu_mulai || '10:00');
    setWaktuSelesai(event.waktu_selesai || '14:00');
    setLokasi(event.lokasi);
    setStatus(event.status);
    setErrors({});
    setIsModalOpen(true);
  };

  const handleNameChange = (cpp: string, cpw: string) => {
    setNamaCpp(cpp);
    setNamaCpw(cpw);
    if (!editingEvent) {
      const generated = `The Wedding of ${cpp.split(',')[0]} & ${cpw.split(',')[0]}`;
      setNamaEvent(generated);
      setSlug(
        generated
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)+/g, '')
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    const cppErr = validateRequired(namaCpp, 'Nama mempelai pria (CPP)');
    if (cppErr) errs.namaCpp = cppErr;

    const cpwErr = validateRequired(namaCpw, 'Nama mempelai wanita (CPW)');
    if (cpwErr) errs.namaCpw = cpwErr;

    const eventErr = validateRequired(namaEvent, 'Judul event pernikahan');
    if (eventErr) errs.namaEvent = eventErr;

    const tglErr = validateDate(tanggal, 'Tanggal resepsi');
    if (tglErr) errs.tanggal = tglErr;

    const lokasiErr =
      validateRequired(lokasi, 'Lokasi gedung / venue') ||
      validateMinLength(lokasi, 3, 'Lokasi gedung / venue');
    if (lokasiErr) errs.lokasi = lokasiErr;

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    if (editingEvent) {
      updateEvent(editingEvent.id, {
        cabang_id: cabangId,
        nama_cpp: namaCpp,
        nama_cpw: namaCpw,
        nama_event: namaEvent,
        slug,
        tanggal,
        waktu_mulai: waktuMulai,
        waktu_selesai: waktuSelesai,
        lokasi,
        status,
      });
      alertSuccess('Acara Diperbarui', `Acara "${namaEvent}" berhasil diperbarui.`);
    } else {
      const idempotencyToken = generateIdempotencyKey('ev_add');
      try {
        addEvent({
          cabang_id: cabangId || cabang[0]?.id || '',
          nama_cpp: namaCpp,
          nama_cpw: namaCpw,
          nama_event: namaEvent,
          slug: slug || `wedding-${Date.now()}`,
          tanggal,
          waktu_mulai: waktuMulai,
          waktu_selesai: waktuSelesai,
          lokasi,
          status,
          is_active: true,
        }, idempotencyToken);
        alertSuccess('Acara Didaftarkan', `Pernikahan "${namaEvent}" siap digunakan di sistem.`);
      } catch (err: unknown) {
        alertError('Gagal Mendaftarkan Acara', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
        return;
      }
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (event: MasterEvent) => {
    const confirmed = await alertConfirmDelete(
      event.nama_event,
      'Acara akan dinonaktifkan (soft delete).'
    );
    if (confirmed) {
      deleteEvent(event.id);
      alertSuccess('Dinonaktifkan', `Acara "${event.nama_event}" telah dinonaktifkan.`);
    }
  };

  const handleAssignUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalEvent) return;

    if (!assignUserId) {
      setAssignError('Silakan pilih akun user yang ingin ditugaskan.');
      return;
    }
    setAssignError(null);

    const idempotencyToken = generateIdempotencyKey('ev_assign');
    try {
      assignUserToEvent(assignModalEvent.id, assignUserId, assignJabatan, idempotencyToken);
      alertSuccess('Petugas Ditugaskan', 'User berhasil diberikan hak akses pada acara pernikahan ini.');
      setAssignUserId('');
    } catch (err: unknown) {
      alertError('Gagal Menugaskan', err instanceof Error ? err.message : 'Terjadi kegagalan transaksi.');
    }
  };

  const cabangOptions = cabang
    .filter((c) => c.status === 'AKTIF')
    .map((c) => ({
      value: c.id,
      label: c.nama,
      sublabel: c.kota,
    }));

  const userOptions = users
    .filter((u) => u.is_active !== false)
    .map((u) => ({
      value: u.id,
      label: `${u.nama} (@${u.username})`,
      sublabel: u.email,
    }));

  const jabatanOptions = [
    { value: 'PETUGAS', label: 'PETUGAS (Receptionist)' },
    { value: 'CUSTOMER', label: 'CUSTOMER (Pengantin)' },
    { value: 'PJ', label: 'PJ (Penanggung Jawab Acara)' },
  ];

  const statusOptions = [
    { value: 'AKTIF', label: 'AKTIF' },
    { value: 'DRAFT', label: 'DRAFT' },
    { value: 'SELESAI', label: 'SELESAI' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Master Event Pernikahan ({activeEvents.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Daftar event resepsi, penjadwalan tanggal & lokasi, serta penugasan petugas/pengantin (Setting Event Users).
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-sm shadow-sm transition-all cursor-pointer w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Acara Baru</span>
        </button>
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200/90 text-stone-600 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-5">Acara & Mempelai</th>
                <th className="py-3.5 px-5">Tanggal & Waktu</th>
                <th className="py-3.5 px-5">Lokasi / Venue</th>
                <th className="py-3.5 px-5 text-center">Status</th>
                <th className="py-3.5 px-5 text-center">Petugas / Tim</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {paginatedEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400">
                    Belum ada data acara pernikahan.
                  </td>
                </tr>
              ) : (
                paginatedEvents.map((ev) => {
                  const isActive = ev.id === activeEventId;
                  const assignedList = settingEventUsers.filter((s) => s.event_id === ev.id);
                  const branch = cabang.find((c) => c.id === ev.cabang_id);

                  return (
                    <tr
                      key={ev.id}
                      className={`transition-colors ${
                        isActive ? 'bg-rose-50/40 hover:bg-rose-50/60' : 'hover:bg-rose-50/20'
                      }`}
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              ev.cover_image ||
                              'https://images.unsplash.com/photo-1519741497674-611481863552?w=600&auto=format&fit=crop&q=80'
                            }
                            alt={ev.nama_event}
                            className="w-14 h-11 rounded-lg object-cover border border-stone-200 shadow-2xs shrink-0"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-stone-900 leading-tight">
                                {ev.nama_event}
                              </span>
                              {isActive && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-900 text-white shadow-2xs">
                                  Aktif di Dashboard
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-rose-900 font-semibold mt-0.5">
                              {ev.nama_cpp} & {ev.nama_cpw}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="text-xs text-stone-800 font-medium flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-stone-400" />
                          <span>{ev.tanggal}</span>
                        </div>
                        <span className="text-[11px] text-stone-500 block mt-0.5 ml-5">
                          {ev.waktu_mulai || '10:00'} - {ev.waktu_selesai || 'Selesai'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-stone-600 max-w-xs">
                        <div className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{ev.lokasi}</span>
                        </div>
                        {branch && (
                          <div className="flex items-center gap-1.5 text-stone-500 mt-1 ml-5">
                            <Building className="w-3 h-3 text-stone-400" />
                            <span className="text-[11px] font-medium">{branch.nama}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-center whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${
                            ev.status === 'AKTIF'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : ev.status === 'SELESAI'
                              ? 'bg-stone-100 text-stone-600 border-stone-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {ev.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-center whitespace-nowrap">
                        <button
                          onClick={() => setAssignModalEvent(ev)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium cursor-pointer transition-colors"
                          title="Atur Petugas & Pengantin"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-rose-800" />
                          <span>{assignedList.length} User</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {!isActive ? (
                            <button
                              onClick={() => setActiveEventId(ev.id)}
                              className="py-1 px-2.5 rounded-lg bg-white border border-stone-300 text-stone-700 text-xs font-semibold hover:bg-stone-100 transition-colors cursor-pointer"
                            >
                              Pilih Acara
                            </button>
                          ) : (
                            <span className="py-1 px-2.5 rounded-lg bg-rose-100 text-rose-900 border border-rose-200 text-xs font-bold">
                              Dipilih
                            </span>
                          )}
                          <button
                            onClick={() => openEditModal(ev)}
                            title="Edit Acara"
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-950 border border-stone-300/80 shadow-2xs transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(ev)}
                            title="Hapus Acara"
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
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
            totalItems={activeEvents.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>

      {/* Form Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingEvent ? 'Ubah Data Acara Pernikahan' : 'Tambah Acara Pernikahan Baru'}
        subtitle="Konfigurasi tanggal, venue, dan data pengantin"
        maxWidth="xl"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nama Mempelai Pria (CPP) *
              </label>
              <input
                type="text"
                value={namaCpp}
                onChange={(e) => {
                  handleNameChange(e.target.value, namaCpw);
                  if (errors.namaCpp) {
                    setErrors((prev) => {
                      const c = { ...prev };
                      delete c.namaCpp;
                      return c;
                    });
                  }
                }}
                placeholder="Contoh: Dion Pratama, S.T."
                className={getInputValidationClass(Boolean(errors.namaCpp))}
              />
              <FormFieldError error={errors.namaCpp} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nama Mempelai Wanita (CPW) *
              </label>
              <input
                type="text"
                value={namaCpw}
                onChange={(e) => {
                  handleNameChange(namaCpp, e.target.value);
                  if (errors.namaCpw) {
                    setErrors((prev) => {
                      const c = { ...prev };
                      delete c.namaCpw;
                      return c;
                    });
                  }
                }}
                placeholder="Contoh: Sarah Maulida, M.B.A."
                className={getInputValidationClass(Boolean(errors.namaCpw))}
              />
              <FormFieldError error={errors.namaCpw} />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Nama Acara / Judul Event *
              </label>
              <input
                type="text"
                value={namaEvent}
                onChange={(e) => {
                  setNamaEvent(e.target.value);
                  if (errors.namaEvent) {
                    setErrors((prev) => {
                      const c = { ...prev };
                      delete c.namaEvent;
                      return c;
                    });
                  }
                }}
                placeholder="The Wedding of Dion & Sarah"
                className={getInputValidationClass(Boolean(errors.namaEvent))}
              />
              <FormFieldError error={errors.namaEvent} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Cabang Wedding Organizer
              </label>
              <SearchableSelect
                options={cabangOptions}
                value={cabangId}
                onChange={setCabangId}
                placeholder="Pilih Cabang"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Status Event
              </label>
              <SearchableSelect
                options={statusOptions}
                value={status}
                onChange={(val) => setStatus(val as EventStatus)}
                placeholder="Pilih Status"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Tanggal Resepsi *
              </label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => {
                  setTanggal(e.target.value);
                  if (errors.tanggal) {
                    setErrors((prev) => {
                      const c = { ...prev };
                      delete c.tanggal;
                      return c;
                    });
                  }
                }}
                className={getInputValidationClass(Boolean(errors.tanggal))}
              />
              <FormFieldError error={errors.tanggal} />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Mulai
                </label>
                <input
                  type="time"
                  value={waktuMulai}
                  onChange={(e) => setWaktuMulai(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Selesai
                </label>
                <input
                  type="time"
                  value={waktuSelesai}
                  onChange={(e) => setWaktuSelesai(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Lokasi Gedung / Hotel / Venue *
              </label>
              <input
                type="text"
                value={lokasi}
                onChange={(e) => {
                  setLokasi(e.target.value);
                  if (errors.lokasi) {
                    setErrors((prev) => {
                      const c = { ...prev };
                      delete c.lokasi;
                      return c;
                    });
                  }
                }}
                placeholder="Contoh: Grand Ballroom Hotel Kempinski Jakarta"
                className={getInputValidationClass(Boolean(errors.lokasi))}
              />
              <FormFieldError error={errors.lokasi} />
            </div>
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t border-stone-100">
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
              Simpan Acara
            </button>
          </div>
        </form>
      </Modal>

      {/* User Assignment Modal (Setting Event Users) */}
      <Modal
        isOpen={Boolean(assignModalEvent)}
        onClose={() => setAssignModalEvent(null)}
        title="Setting Event Users"
        subtitle={assignModalEvent ? `Penugasan user untuk ${assignModalEvent.nama_event}` : ''}
        maxWidth="lg"
      >
        <div className="space-y-5">
          <form onSubmit={handleAssignUser} noValidate className="p-4 bg-rose-50/60 rounded-2xl border border-rose-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                  Pilih Akun User:
                </label>
                <SearchableSelect
                  options={userOptions}
                  value={assignUserId}
                  onChange={(val) => {
                    setAssignUserId(val);
                    if (assignError) setAssignError(null);
                  }}
                  placeholder="Cari user..."
                />
                <FormFieldError error={assignError} />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                  Jabatan di Event:
                </label>
                <SearchableSelect
                  options={jabatanOptions}
                  value={assignJabatan}
                  onChange={(val) => setAssignJabatan(val as JabatanEventUser)}
                  placeholder="Pilih Jabatan"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-rose-900 text-white text-xs font-bold hover:bg-rose-950 transition-colors cursor-pointer shadow-xs"
            >
              Tugaskan User ke Acara Ini
            </button>
          </form>

          {/* Existing Assignments List */}
          <div>
            <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">
              Daftar User yang Memiliki Akses:
            </h4>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {settingEventUsers.filter((s) => s.event_id === assignModalEvent?.id).length === 0 ? (
                <p className="text-xs text-stone-400 py-3 text-center">
                  Belum ada penugasan spesifik untuk acara ini.
                </p>
              ) : (
                settingEventUsers
                  .filter((s) => s.event_id === assignModalEvent?.id)
                  .map((setting) => {
                    const targetUser = users.find((u) => u.id === setting.user_id);
                    return (
                      <div
                        key={setting.id}
                        className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <strong className="text-stone-900 block">
                            {targetUser?.nama || 'User Tidak Dikenal'}
                          </strong>
                          <span className="text-rose-900 font-semibold text-[11px]">
                            Jabatan: {setting.jabatan}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeUserFromEvent(setting.id)}
                          className="text-stone-400 hover:text-rose-700 p-1 cursor-pointer"
                          title="Hapus penugasan"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
              )}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setAssignModalEvent(null)}
              className="px-5 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-semibold hover:bg-stone-300 cursor-pointer"
            >
              Selesai
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
