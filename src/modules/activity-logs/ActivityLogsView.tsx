/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Trash2, Search, Clock, Globe, Monitor } from 'lucide-react';
import { useMasterStore } from '../../store/useMasterStore';
import { alertConfirmDelete, alertSuccess } from '../../services/sweetalert';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { Pagination } from '../../components/common/Pagination';

export const ActivityLogsView: React.FC = () => {
  const { activityLogs, clearActivityLogs } = useMasterStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModule, setSelectedModule] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const modules = Array.from(new Set(activityLogs.map((l) => l.module)));

  const moduleOptions = [
    { value: 'ALL', label: 'Semua Modul Akses' },
    ...modules.map((m) => ({
      value: m,
      label: `Modul: ${m}`,
      sublabel: `Filter aktivitas terkait ${m}`,
    })),
  ];

  const filteredLogs = activityLogs.filter((log) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      log.user_nama.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.ip.includes(q) ||
      (log.details && log.details.toLowerCase().includes(q));

    const matchesModule = selectedModule === 'ALL' || log.module === selectedModule;
    return matchesSearch && matchesModule;
  });

  const totalItems = filteredLogs.length;
  const paginatedLogs = filteredLogs.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handleClearLogs = async () => {
    const confirmed = await alertConfirmDelete(
      'Seluruh Riwayat Log Aktivitas',
      'Data audit trail dan aktivitas sistem akan dihapus bersih.'
    );
    if (confirmed) {
      clearActivityLogs();
      alertSuccess('Dibersihkan', 'Riwayat log aktivitas telah dibersihkan.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 font-heading">
            Audit Trail & Activity Logs ({activityLogs.length})
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Rekam jejak akses modul, alamat IP, browser, aksi pengguna, dan waktu akses untuk pencegahan kejahatan siber.
          </p>
        </div>

        {activityLogs.length > 0 && (
          <button
            onClick={handleClearLogs}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Bersihkan Semua Log</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-stone-200/80 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari user, aksi, IP, atau detail..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-800"
          />
        </div>

        <div className="w-full md:w-60">
          <SearchableSelect
            options={moduleOptions}
            value={selectedModule}
            onChange={(val) => {
              setSelectedModule(val);
              setCurrentPage(1);
            }}
            placeholder="Filter Modul..."
          />
        </div>
      </div>

      {/* Table of Activity Logs */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col">
        <div className="table-scroll-container w-full">
          <table className="w-full text-left border-collapse text-sm min-w-[950px]">
            <thead>
              <tr className="bg-stone-50 text-stone-600 text-xs uppercase tracking-wider border-b border-stone-200">
                <th className="py-3.5 px-4 font-bold">Waktu (Logged At)</th>
                <th className="py-3.5 px-4 font-bold">Pengguna & Peran</th>
                <th className="py-3.5 px-4 font-bold">Modul & Aksi</th>
                <th className="py-3.5 px-4 font-bold">IP & Browser</th>
                <th className="py-3.5 px-4 font-bold">Detail Aktivitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-sans">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-stone-400">
                    Tidak ditemukan log aktivitas.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-rose-50/20 text-xs">
                    <td className="py-3.5 px-4 text-stone-500 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-medium">
                        <Clock className="w-3.5 h-3.5 text-stone-400" />
                        <span>
                          {new Date(log.logged_at).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                          })}{' '}
                          •{' '}
                          {new Date(log.logged_at).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-stone-900">{log.user_nama}</div>
                      <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-stone-100 text-stone-600 text-[10px] font-semibold">
                        {log.role_nama}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-950 font-mono">
                        {log.action}
                      </span>
                      <div className="text-stone-500 text-[11px] mt-0.5">Modul: {log.module}</div>
                    </td>

                    <td className="py-3.5 px-4 text-stone-600 font-mono">
                      <div className="flex items-center gap-1 text-stone-800 font-semibold">
                        <Globe className="w-3 h-3 text-stone-400" />
                        <span>{log.ip}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-stone-500 mt-0.5 font-sans">
                        <Monitor className="w-3 h-3 text-stone-400" />
                        <span>{log.browser}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-stone-700 max-w-xs truncate">
                      {log.details || '-'}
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
    </div>
  );
};
