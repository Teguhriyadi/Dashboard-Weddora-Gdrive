/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  History,
  Search,
  QrCode,
  Edit3,
  Clock,
  Users,
  Download,
  Printer,
  Eye,
  Undo2,
  Phone,
  MapPin,
  Briefcase,
  UserCheck,
  Building,
  Copy,
  Check,
} from 'lucide-react';
import { useGuestStore } from '../../store/useGuestStore';
import { useEventStore } from '../../store/useEventStore';
import { useMasterStore } from '../../store/useMasterStore';
import { alertConfirmDelete, alertSuccess } from '../../services/sweetalert';
import { getQrServerUrl, getGuestToken, downloadQrCodeImage } from '../../services/qrService';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/common/Modal';
import { ExportButtons } from '../../components/common/ExportButtons';
import { exportToExcel, exportToPdf } from '../../services/exportService';

interface AttendanceRecord {
  checkinId: string;
  guestId: string;
  nama: string;
  nomorHandphone: string;
  pekerjaan: string;
  alamat: string;
  nomorMeja?: string | null;
  pihak: 'CPP' | 'CPW';
  relasi: string;
  kategoriId?: string;
  kategoriNama: string;
  jumlahPax: number | null;
  metode: 'QR' | 'MANUAL';
  waktuCheckin: string;
  petugasNama: string;
  selfiePath: string | null;
  qrCode: string;
  keterangan?: string;
}

export const RiwayatKehadiranView: React.FC = () => {
  const { activeEventId, events } = useEventStore();
  const { guests, checkins, cancelCheckin } = useGuestStore();
  const { kategori, users } = useMasterStore();

  const activeEvent = events.find((e) => e.id === activeEventId);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMetode, setSelectedMetode] = useState('ALL');
  const [selectedPihak, setSelectedPihak] = useState('ALL');
  const [selectedKategori, setSelectedKategori] = useState('ALL');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Modal states
  const [selectedDetail, setSelectedDetail] = useState<AttendanceRecord | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; nama: string } | null>(null);
  const [copiedDetailToken, setCopiedDetailToken] = useState<string | null>(null);

  const handleCopyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedDetailToken(token);
    setTimeout(() => setCopiedDetailToken(null), 2000);
  };

  // Build combined attendance list for active wedding event
  const attendanceList: AttendanceRecord[] = useMemo(() => {
    if (!activeEventId) return [];

    // Filter guests in active event who are not deleted (soft delete)
    const activeGuests = guests.filter(
      (g) => g.event_id === activeEventId && g.is_active !== false
    );

    const eventCheckins = checkins.filter((c) => c.event_id === activeEventId);

    // Map each guest who has checked in
    const records: AttendanceRecord[] = [];

    activeGuests.forEach((g) => {
      // Find matching checkin record
      const chk = eventCheckins.find((c) => c.guest_id === g.id);

      if (g.waktu_checkin || chk) {
        const waktu = chk?.waktu_checkin || g.waktu_checkin || g.updated_at;
        const metode = chk?.metode || (g.selfie_path ? 'QR' : 'MANUAL');
        const petugas = users.find((u) => u.id === (chk?.users_id || g.users_id));
        const kat = kategori.find((k) => k.id === g.kategori_id);
        const token = getGuestToken(g);

        records.push({
          checkinId: chk?.id || `virtual-${g.id}`,
          guestId: g.id,
          nama: g.nama,
          nomorHandphone: g.nomor_handphone || '-',
          pekerjaan: g.pekerjaan || '-',
          alamat: g.alamat || '-',
          nomorMeja: g.nomor_meja || null,
          pihak: g.pihak,
          relasi: g.relasi,
          kategoriId: g.kategori_id,
          kategoriNama: kat?.nama_kategori || 'Reguler',
          jumlahPax:
            g.jumlah_kedatangan !== null && g.jumlah_kedatangan !== undefined
              ? g.jumlah_kedatangan
              : null,
          metode: metode as 'QR' | 'MANUAL',
          waktuCheckin: waktu,
          petugasNama: petugas?.nama || 'Petugas Meja',
          selfiePath: chk?.selfie_path || g.selfie_path || null,
          qrCode: token,
          keterangan: g.keterangan || '',
        });
      }
    });

    // Sort by latest checkin time descending
    return records.sort(
      (a, b) => new Date(b.waktuCheckin).getTime() - new Date(a.waktuCheckin).getTime()
    );
  }, [guests, checkins, activeEventId, users, kategori]);

  // Filter attendance records
  const filteredRecords = useMemo(() => {
    return attendanceList.filter((item) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        item.nama.toLowerCase().includes(q) ||
        item.qrCode.toLowerCase().includes(q) ||
        item.nomorHandphone.toLowerCase().includes(q) ||
        item.pekerjaan.toLowerCase().includes(q) ||
        item.alamat.toLowerCase().includes(q) ||
        item.petugasNama.toLowerCase().includes(q) ||
        item.relasi.toLowerCase().includes(q);

      const matchMetode = selectedMetode === 'ALL' || item.metode === selectedMetode;
      const matchPihak = selectedPihak === 'ALL' || item.pihak === selectedPihak;
      const matchKategori = selectedKategori === 'ALL' || item.kategoriId === selectedKategori;

      return matchSearch && matchMetode && matchPihak && matchKategori;
    });
  }, [attendanceList, searchQuery, selectedMetode, selectedPihak, selectedKategori]);

  // Pagination slice
  const totalItems = filteredRecords.length;
  const paginatedRecords = filteredRecords.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  // Statistics calculation
  const totalTamuHadir = attendanceList.length;
  const totalPaxHadir = attendanceList.reduce((sum, item) => sum + (item.jumlahPax || 0), 0);
  const hadirViaQR = attendanceList.filter((item) => item.metode === 'QR').length;
  const hadirViaManual = attendanceList.filter((item) => item.metode === 'MANUAL').length;
  const pihakCPPCount = attendanceList.filter((item) => item.pihak === 'CPP').length;
  const pihakCPWCount = attendanceList.filter((item) => item.pihak === 'CPW').length;

  // Options for SearchableSelect
  const kategoriOptions = [
    { value: 'ALL', label: 'Semua Kategori Tamu' },
    ...kategori
      .filter((k) => k.is_active !== false)
      .map((k) => ({
        value: k.id,
        label: k.nama_kategori,
        sublabel: `Kategori: ${k.nama_kategori}`,
      })),
  ];

  const handleCancelCheckin = async (record: AttendanceRecord) => {
    const confirmed = await alertConfirmDelete(
      `Check-in Tamu "${record.nama}"`,
      'Status kehadiran tamu ini akan dikembalikan menjadi belum hadir.'
    );
    if (confirmed && activeEventId) {
      cancelCheckin(record.guestId, activeEventId);
      alertSuccess('Check-in Dibatalkan', `Status tamu "${record.nama}" berhasil direset.`);
    }
  };

  const handleExportExcel = () => {
    const rows = filteredRecords.map((r, index) => [
      index + 1,
      r.nama,
      r.pihak,
      r.relasi,
      r.kategoriNama,
      r.jumlahPax,
      r.metode === 'QR' ? 'QR Code Scanner' : 'Manual Resepsi',
      r.waktuCheckin ? r.waktuCheckin.replace('T', ' ').substring(0, 16) : '-',
      r.petugasNama,
      r.nomorHandphone || '-',
      r.alamat || '-',
      r.selfiePath ? 'Ada Foto Selfie' : 'Tanpa Foto',
    ]);

    exportToExcel({
      title: 'Riwayat Kehadiran Tamu Undangan',
      subtitle: `Total Tamu Hadir: ${totalTamuHadir} Undangan (${totalPaxHadir} Pax)`,
      eventName: activeEvent ? activeEvent.nama_event : 'Pernikahan',
      filename: `Riwayat_Kehadiran_${(activeEvent?.nama_event || 'Event').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`,
      headers: [
        'No',
        'Nama Tamu',
        'Pihak',
        'Relasi',
        'Kategori',
        'Pax',
        'Metode Check-in',
        'Waktu Check-in',
        'Petugas Resepsi',
        'No. HP',
        'Alamat',
        'Foto Selfie',
      ],
      rows,
    });
  };

  const handleExportPdf = () => {
    const rows = filteredRecords.map((r, index) => [
      index + 1,
      r.nama,
      r.kategoriNama,
      `Pihak ${r.pihak} (${r.relasi})`,
      r.nomorHandphone || '-',
      r.alamat || '-',
      r.jumlahPax,
      r.metode,
      r.waktuCheckin ? r.waktuCheckin.split('T')[1]?.substring(0, 5) : '-',
    ]);

    exportToPdf({
      title: 'Laporan Riwayat Kehadiran Tamu',
      subtitle: `Tamu Hadir: ${totalTamuHadir} Undangan  •  Total Pax: ${totalPaxHadir} Pax`,
      eventName: activeEvent ? activeEvent.nama_event : 'Pernikahan',
      filename: `Riwayat_Kehadiran_${(activeEvent?.nama_event || 'Event').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`,
      headers: [
        'No',
        'Nama Tamu',
        'Kategori',
        'Pihak (Relasi)',
        'Kontak',
        'Asal',
        'Pax',
        'Metode',
        'Waktu',
      ],
      rows,
      orientation: 'landscape',
    });
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-rose-100 text-rose-900">
              <History className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-stone-900 font-heading">
              Riwayat Kehadiran Tamu
            </h1>
          </div>
          <p className="text-sm text-stone-500 mt-1">
            Log audit dan daftar seluruh tamu undangan yang telah hadir di resepsi{' '}
            <strong className="text-rose-950 font-semibold">
              {activeEvent ? activeEvent.nama_event : 'Pernikahan'}
            </strong>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Excel and PDF Export Buttons */}
          <ExportButtons
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            disabled={filteredRecords.length === 0}
          />

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
            title="Cetak Laporan Hadir"
          >
            <Printer className="w-4 h-4 text-stone-500" />
            <span>Cetak Rekap</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white p-4.5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Total Tamu Hadir
            </p>
            <p className="text-2xl font-bold text-rose-950 mt-1 font-heading">
              {totalTamuHadir}
            </p>
            <p className="text-[11px] text-stone-400 mt-0.5">Undangan terverifikasi</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-900 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Akumulasi Pax (Orang)
            </p>
            <p className="text-2xl font-bold text-stone-900 mt-1 font-heading">
              {totalPaxHadir}
            </p>
            <p className="text-[11px] text-stone-400 mt-0.5">Orang hadir di ballroom</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Metode Check-in
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm font-bold text-emerald-700">QR: {hadirViaQR}</span>
              <span className="text-stone-300">|</span>
              <span className="text-sm font-bold text-stone-700">Manual: {hadirViaManual}</span>
            </div>
            <p className="text-[11px] text-stone-400 mt-0.5">
              {Math.round((hadirViaQR / (totalTamuHadir || 1)) * 100)}% via pemindai QR
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Proporsi Pihak
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm font-bold text-rose-900">CPP: {pihakCPPCount}</span>
              <span className="text-stone-300">|</span>
              <span className="text-sm font-bold text-pink-700">CPW: {pihakCPWCount}</span>
            </div>
            <p className="text-[11px] text-stone-400 mt-0.5">Pria & Wanita seimbang</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-800 flex items-center justify-center shrink-0">
            <Building className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Live Search */}
          <div className="sm:col-span-2 lg:col-span-2 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nama tamu, nomor HP, pekerjaan, alamat, atau petugas..."
              className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-800"
            />
          </div>

          {/* Kategori Filter */}
          <div>
            <SearchableSelect
              options={kategoriOptions}
              value={selectedKategori}
              onChange={(val) => {
                setSelectedKategori(val);
                setCurrentPage(1);
              }}
              placeholder="Filter Kategori..."
            />
          </div>

          {/* Pihak Filter */}
          <div className="flex items-center gap-1.5 p-1 bg-stone-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setSelectedPihak('ALL');
                setCurrentPage(1);
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                selectedPihak === 'ALL'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              Semua Pihak
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedPihak('CPP');
                setCurrentPage(1);
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                selectedPihak === 'CPP'
                  ? 'bg-rose-900 text-white shadow-xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              CPP
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedPihak('CPW');
                setCurrentPage(1);
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                selectedPihak === 'CPW'
                  ? 'bg-pink-800 text-white shadow-xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              CPW
            </button>
          </div>
        </div>

        {/* Quick Filter Badges */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-stone-100 text-xs text-stone-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-stone-600">Metode:</span>
            <button
              type="button"
              onClick={() => {
                setSelectedMetode('ALL');
                setCurrentPage(1);
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                selectedMetode === 'ALL'
                  ? 'bg-rose-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              Semua ({totalTamuHadir})
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedMetode('QR');
                setCurrentPage(1);
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                selectedMetode === 'QR'
                  ? 'bg-emerald-800 text-white'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              QR Scanner ({hadirViaQR})
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedMetode('MANUAL');
                setCurrentPage(1);
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                selectedMetode === 'MANUAL'
                  ? 'bg-stone-800 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Manual Meja ({hadirViaManual})
            </button>
          </div>

          <div>
            Menemukan <strong className="text-stone-800">{filteredRecords.length}</strong> tamu hadir
          </div>
        </div>
      </div>

      {/* Attendance History Table */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col">
        <div className="table-scroll-container w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm min-w-[1200px]">
            <thead>
              <tr className="bg-stone-50 text-stone-600 text-xs uppercase tracking-wider border-b border-stone-200">
                <th className="py-3.5 px-4 font-bold">Waktu Hadir</th>
                <th className="py-3.5 px-4 font-bold">Nama Tamu</th>
                <th className="py-3.5 px-4 font-bold">Kategori</th>
                <th className="py-3.5 px-4 font-bold">Pihak</th>
                <th className="py-3.5 px-4 font-bold">Relasi</th>
                <th className="py-3.5 px-4 font-bold">Kontak</th>
                <th className="py-3.5 px-4 font-bold">Asal / Alamat</th>
                <th className="py-3.5 px-4 font-bold text-center">Pax / Meja</th>
                <th className="py-3.5 px-4 font-bold">Metode Registrasi</th>
                <th className="py-3.5 px-4 font-bold">Petugas Resepsionis</th>
                <th className="py-3.5 px-4 font-bold text-center">Foto / Selfie</th>
                <th className="py-3.5 px-4 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-14 text-center">
                    <div className="max-w-sm mx-auto text-stone-400 space-y-2">
                      <UserCheck className="w-10 h-10 mx-auto text-stone-300" />
                      <p className="text-base font-bold text-stone-600 font-heading">
                        Belum ada riwayat kehadiran
                      </p>
                      <p className="text-xs">
                        Tamu yang melakukan check-in via QR Code atau input manual meja penerima tamu
                        akan tercatat secara riil di sini.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((item) => {
                  const checkinDate = new Date(item.waktuCheckin);
                  const jam = checkinDate.toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });
                  const tgl = checkinDate.toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  });

                  return (
                    <tr key={item.checkinId} className="hover:bg-rose-50/20 transition-colors">
                      {/* Waktu Hadir */}
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-bold text-stone-900 font-mono">
                          <Clock className="w-3.5 h-3.5 text-rose-800" />
                          <span>{jam} WIB</span>
                        </div>
                        <div className="text-[11px] text-stone-400 mt-0.5">{tgl}</div>
                      </td>

                      {/* Nama Tamu (Inisial Dihilangkan) */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-900 text-sm">{item.nama}</div>
                      </td>

                      {/* Kategori */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-900 border border-rose-200/70">
                          {item.kategoriNama}
                        </span>
                      </td>

                      {/* Pihak */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${
                            item.pihak === 'CPP'
                              ? 'bg-rose-100 text-rose-900 border border-rose-200'
                              : 'bg-pink-100 text-pink-900 border border-pink-200'
                          }`}
                        >
                          Pihak {item.pihak}
                        </span>
                      </td>

                      {/* Relasi */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-medium bg-stone-100 text-stone-700 border border-stone-200/80">
                          {item.relasi}
                        </span>
                      </td>

                      {/* Kontak */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        {item.nomorHandphone && item.nomorHandphone !== '-' ? (
                          <div className="flex items-center gap-1.5 text-stone-800 font-mono">
                            <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <span>{item.nomorHandphone}</span>
                          </div>
                        ) : (
                          <span className="text-stone-300 italic">-</span>
                        )}
                      </td>

                      {/* Asal */}
                      <td className="py-3.5 px-4 text-xs text-stone-600">
                        {item.alamat && item.alamat !== '-' ? (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <span className="truncate max-w-[150px]" title={item.alamat}>
                              {item.alamat}
                            </span>
                          </div>
                        ) : (
                          <span className="text-stone-300 italic">-</span>
                        )}
                      </td>

                      {/* Pax / Meja */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {item.jumlahPax !== null && item.jumlahPax !== undefined ? (
                          <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold bg-stone-100 text-stone-800">
                            {item.jumlahPax} Pax
                          </span>
                        ) : (
                          <span className="text-stone-300 font-mono text-xs">-</span>
                        )}
                        {item.nomorMeja && (
                          <div className="text-[11px] text-stone-600 font-semibold mt-0.5">
                            Meja {item.nomorMeja}
                          </div>
                        )}
                      </td>

                      {/* Metode */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.metode === 'QR' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                            <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                            <span>QR Scanner</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-100 text-rose-950 border border-rose-200">
                            <Edit3 className="w-3.5 h-3.5 text-rose-800" />
                            <span>Manual Meja</span>
                          </span>
                        )}
                      </td>

                      {/* Petugas Penerima */}
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <span className="font-semibold text-stone-800 block">{item.petugasNama}</span>
                        <div className="text-[10px] text-stone-400">Receptionist</div>
                      </td>

                      {/* Foto Selfie / Bukti */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {item.selfiePath ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPhoto({ url: item.selfiePath!, nama: item.nama })
                            }
                            className="group relative inline-block rounded-xl overflow-hidden border border-rose-200 hover:ring-2 hover:ring-rose-800 transition-all cursor-pointer"
                            title="Klik untuk perbesar foto"
                          >
                            <img
                              src={item.selfiePath}
                              alt={`Selfie ${item.nama}`}
                              className="w-10 h-10 object-cover group-hover:scale-105 transition-transform"
                            />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                              <Eye className="w-3.5 h-3.5" />
                            </div>
                          </button>
                        ) : (
                          <span className="text-stone-300 text-xs italic">-</span>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedDetail(item)}
                            className="p-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 hover:text-sky-900 border border-sky-200 shadow-2xs transition-colors cursor-pointer"
                            title="Lihat Detail Kartu Tamu"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelCheckin(item)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border border-rose-200 shadow-2xs transition-colors cursor-pointer"
                            title="Batalkan Check-in (Reset Status)"
                          >
                            <Undo2 className="w-4 h-4" />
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

      {/* Modal Detail Kartu Tamu */}
      <Modal
        isOpen={!!selectedDetail}
        onClose={() => setSelectedDetail(null)}
        title="Detail Kehadiran Tamu"
        subtitle="Rincian lengkap registrasi dan informasi tamu resepsi"
        maxWidth="md"
      >
        {selectedDetail && (
          <div className="space-y-5">
            <div className="bg-gradient-to-br from-rose-950 via-rose-900 to-[#701a75] p-5 rounded-2xl text-white relative overflow-hidden shadow-md">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <span className="inline-block px-2 py-0.5 rounded bg-white/20 text-rose-100 text-[10px] font-bold uppercase tracking-wider mb-2">
                    {selectedDetail.kategoriNama} • Pihak {selectedDetail.pihak}
                  </span>
                  <h3 className="text-xl font-bold font-heading truncate">{selectedDetail.nama}</h3>
                  <p className="text-xs text-rose-200 mt-0.5">{selectedDetail.relasi}</p>

                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-[11px] text-rose-200 font-mono bg-white/10 px-2 py-1 rounded-lg border border-white/10">
                      Token: <strong className="text-white">{selectedDetail.qrCode}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyToken(selectedDetail.qrCode)}
                      className="p-1 rounded bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                      title="Salin Token"
                    >
                      {copiedDetailToken === selectedDetail.qrCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* QR Code image via api.qrserver.com */}
                <div className="bg-white p-2 rounded-xl shadow-lg shrink-0 text-center">
                  <img
                    src={getQrServerUrl(selectedDetail.qrCode, {
                      size: 160,
                      colorHex: '4c0519',
                      bgHex: 'ffffff',
                      margin: 1,
                    })}
                    alt={`QR Code ${selectedDetail.nama}`}
                    className="w-20 h-20 object-contain mx-auto"
                    loading="eager"
                  />
                  <span className="block text-[8px] text-stone-400 font-mono mt-0.5">
                    api.qrserver.com
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-rose-200">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadQrCodeImage(selectedDetail.qrCode, selectedDetail.nama)}
                    className="text-[11px] text-rose-100 hover:text-white underline flex items-center gap-1 cursor-pointer font-medium"
                  >
                    <Download className="w-3 h-3" />
                    <span>Unduh PNG</span>
                  </button>
                </div>
                <span>
                  {selectedDetail.jumlahPax !== null && selectedDetail.jumlahPax !== undefined
                    ? `${selectedDetail.jumlahPax} Orang (Pax)`
                    : 'Pax: -'}
                  {selectedDetail.nomorMeja ? ` • Meja: ${selectedDetail.nomorMeja}` : ''}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
                <span className="text-stone-400 block text-[10px] uppercase font-bold">
                  Waktu Check-in
                </span>
                <span className="font-bold text-stone-900 text-sm mt-0.5 block">
                  {new Date(selectedDetail.waktuCheckin).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  WIB
                </span>
                <span className="text-stone-500 text-[11px]">
                  {new Date(selectedDetail.waktuCheckin).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
              </div>

              <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
                <span className="text-stone-400 block text-[10px] uppercase font-bold">
                  Metode Registrasi
                </span>
                <span className="font-bold text-rose-900 text-sm mt-0.5 block">
                  {selectedDetail.metode === 'QR' ? 'QR Code Scanner' : 'Input Manual Meja'}
                </span>
                <span className="text-stone-500 text-[11px]">
                  Oleh: {selectedDetail.petugasNama}
                </span>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2 text-stone-700">
                <Phone className="w-4 h-4 text-stone-400 shrink-0" />
                <span>
                  Nomor WhatsApp:{' '}
                  <strong className="text-stone-900">{selectedDetail.nomorHandphone}</strong>
                </span>
              </div>

              <div className="flex items-center gap-2 text-stone-700">
                <Briefcase className="w-4 h-4 text-stone-400 shrink-0" />
                <span>
                  Profesi / Pekerjaan:{' '}
                  <strong className="text-stone-900">{selectedDetail.pekerjaan}</strong>
                </span>
              </div>

              <div className="flex items-center gap-2 text-stone-700">
                <MapPin className="w-4 h-4 text-stone-400 shrink-0" />
                <span>
                  Alamat / Kota:{' '}
                  <strong className="text-stone-900">{selectedDetail.alamat}</strong>
                </span>
              </div>

              {selectedDetail.keterangan && (
                <div className="mt-3 p-3 bg-rose-50 rounded-xl border border-rose-100 text-rose-900">
                  <span className="font-bold block text-[11px] mb-0.5">Catatan Tambahan:</span>
                  <p className="text-xs">{selectedDetail.keterangan}</p>
                </div>
              )}
            </div>

            {selectedDetail.selfiePath && (
              <div className="pt-2 border-t border-stone-200">
                <span className="text-xs font-bold text-stone-700 block mb-2">
                  Foto Selfie / Bukti Kedatangan:
                </span>
                <img
                  src={selectedDetail.selfiePath}
                  alt={selectedDetail.nama}
                  className="w-full max-h-48 object-cover rounded-xl border border-stone-200 shadow-xs"
                />
              </div>
            )}

            <div className="pt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="px-5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Preview Foto Selfie Resolusi Penuh */}
      <Modal
        isOpen={!!previewPhoto}
        onClose={() => setPreviewPhoto(null)}
        title={`Foto Kehadiran - ${previewPhoto?.nama || 'Tamu'}`}
        subtitle="Dokumentasi kedatangan tamu di meja resepsi"
        maxWidth="md"
      >
        {previewPhoto && (
          <div className="space-y-4">
            <div className="rounded-2xl overflow-hidden border border-stone-200 bg-stone-900">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.nama}
                className="w-full max-h-[65vh] object-contain mx-auto"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="px-5 py-2 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-xs"
              >
                Tutup Preview
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
