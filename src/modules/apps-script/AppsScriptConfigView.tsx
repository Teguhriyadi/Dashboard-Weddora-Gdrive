/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Sheet,
  RefreshCw,
  CheckCircle2,
  Copy,
  Lock,
  Clock,
  Database,
} from 'lucide-react';
import { useAppsScriptStore } from '../../store/useAppsScriptStore';
import { useEventStore } from '../../store/useEventStore';
import { useGuestStore } from '../../store/useGuestStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useMasterStore } from '../../store/useMasterStore';
import { getAppsScriptTemplateCode } from '../../services/appsScriptService';
import { ROLE_SUPER_ADMIN_ID } from '../../data/initialData';
import { alertSuccess, alertWarning } from '../../services/sweetalert';
import { FormFieldError } from '../../components/common/FormFieldError';
import { getInputValidationClass, validateUrl } from '../../services/validation';

export const AppsScriptConfigView: React.FC = () => {
  const { config, isSyncing, updateConfig, testConnection, syncCurrentEvent, syncHistory } = useAppsScriptStore();
  const { getActiveEvent, activeEventId } = useEventStore();
  const { guests, checkins, titipKado, titipKehadiran } = useGuestStore();
  const { currentUser, currentRole } = useAuthStore();
  const {
    roles,
    permissions,
    menuItems,
    users,
    isSyncingSpreadsheet,
    lastMasterSync,
    fetchFromSpreadsheet,
    syncToSpreadsheet,
  } = useMasterStore();

  const isSuperAdmin =
    currentUser?.role_id === ROLE_SUPER_ADMIN_ID ||
    currentRole?.id === ROLE_SUPER_ADMIN_ID ||
    currentRole?.nama_role.toLowerCase().includes('super admin');

  // Local form states
  const [scriptUrl, setScriptUrl] = useState(config.script_url);
  const [spreadsheetId, setSpreadsheetId] = useState(config.spreadsheet_id);
  const [copied, setCopied] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const activeEvent = getActiveEvent();
  const eventGuests = guests.filter((g) => g.event_id === activeEventId);
  const eventCheckins = checkins.filter((c) => c.event_id === activeEventId);
  const eventKado = titipKado.filter((k) => k.event_id === activeEventId);
  const eventTitip = titipKehadiran.filter((t) => t.event_id === activeEventId);

  // If user is not Super Admin, show restricted screen as per requirements
  if (!isSuperAdmin) {
    return (
      <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center max-w-xl mx-auto my-12 shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-900 mx-auto flex items-center justify-center mb-4">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-stone-900 font-heading">
          Akses Terbatas: Khusus Super Admin
        </h2>
        <p className="text-sm text-stone-600 mt-2">
          Hanya peran <strong>Super Admin</strong> yang memiliki hak wewenang untuk menghubungkan
          dan mengonfigurasi integrasi Google Spreadsheet & Google Apps Script.
        </p>
      </div>
    );
  }

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    const urlError = validateUrl(scriptUrl, 'Google Apps Script Web App URL', true);
    if (urlError) {
      newErrors.scriptUrl = urlError;
    }

    if (!spreadsheetId.trim()) {
      newErrors.spreadsheetId = 'Spreadsheet ID dokumen Google Sheets wajib diisi.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    updateConfig({
      script_url: scriptUrl.trim(),
      spreadsheet_id: spreadsheetId.trim(),
    });
    alertSuccess('Konfigurasi Disimpan', 'URL Google Apps Script dan ID Spreadsheet telah diperbarui.');
  };

  const handleTestPing = async () => {
    await testConnection();
  };

  const handleSyncAll = async () => {
    if (!activeEvent) {
      alertWarning('Pilih Acara', 'Pilih acara pernikahan yang ingin disinkronkan terlebih dahulu.');
      return;
    }
    await syncCurrentEvent(
      activeEvent,
      eventGuests,
      eventCheckins,
      eventKado,
      eventTitip,
      currentUser?.nama || 'Super Admin'
    );
  };

  const handleCopyCode = () => {
    const code = getAppsScriptTemplateCode(spreadsheetId);
    navigator.clipboard.writeText(code);
    setCopied(true);
    alertSuccess('Kode Disalin!', 'Tempelkan kode ini di Google Sheets > Ekstensi > Apps Script.');
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-900">
            Khusus Super Admin
          </span>
          <span className="text-xs text-stone-400">• Izin Penuh Diberikan</span>
        </div>
        <h1 className="text-2xl font-bold text-stone-900 font-heading">
          Integrasi Google Spreadsheet & Apps Script
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Hubungkan data buku tamu digital secara dua arah ke Google Sheets tanpa perantara database eksternal.
        </p>
      </div>

      {/* Sync Status Banner */}
      <div className="bg-white rounded-3xl border border-stone-200/90 shadow-xs p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
              config.sync_status === 'SUCCESS'
                ? 'bg-emerald-100 text-emerald-800'
                : config.sync_status === 'ERROR'
                ? 'bg-rose-100 text-rose-800'
                : 'bg-stone-100 text-stone-600'
            }`}
          >
            <Sheet className="w-7 h-7" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-stone-900 font-heading">
                Status Integrasi Google Sheets
              </h2>
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                  config.sync_status === 'SUCCESS'
                    ? 'bg-emerald-100 text-emerald-800'
                    : config.sync_status === 'ERROR'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                {config.sync_status === 'SUCCESS' ? 'Terhubung Aktif' : 'Perlu Sinkronisasi'}
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              {config.sync_message || 'Siap melakukan sinkronisasi data tamu dan riwayat check-in.'}
            </p>
            {config.last_synced_at && (
              <p className="text-[11px] text-stone-400 mt-1 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Terakhir disinkronkan:{' '}
                {new Date(config.last_synced_at).toLocaleString('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            )}
          </div>
        </div>

        {/* Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleTestPing}
            disabled={isSyncing}
            className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-semibold hover:bg-stone-50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Tes Ping Koneksi</span>
          </button>

          <button
            onClick={handleSyncAll}
            disabled={isSyncing}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-900 to-[#800020] hover:from-rose-950 hover:to-[#650019] text-white text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Sedang Sinkronisasi...' : 'Sinkronkan Data Acara Ini'}</span>
          </button>
        </div>
      </div>

      {/* Master Data Management Banner */}
      <div className="bg-stone-900 text-stone-100 rounded-3xl p-6 border border-stone-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-950 border border-rose-500/40 text-rose-300 flex items-center justify-center shrink-0">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-base font-bold text-white font-heading">
                Sinkronisasi Master Data (Menu, Role, Permission, Users)
              </h3>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                lastMasterSync
                  ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-900/60 text-amber-300 border border-amber-500/30'
              }`}>
                {lastMasterSync ? 'Google Sheets Live Sync' : 'Belum Disinkronkan'}
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-1 max-w-2xl">
              Seluruh data master (Menu Dinamis, Role, Permission, Users) kini diperoleh langsung dari Google Apps Script dan Google Spreadsheet tanpa konsumsi file JSON lokal. Data dummy seed telah tertanam otomatis di <code>Code.gs</code>.
            </p>
            <div className="text-[11px] text-stone-400 mt-2 flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-300 border border-stone-700 font-mono">
                {menuItems.length} Menu
              </span>
              <span className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-300 border border-stone-700 font-mono">
                {roles.length} Role
              </span>
              <span className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-300 border border-stone-700 font-mono">
                {permissions.length} Permission
              </span>
              <span className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-300 border border-stone-700 font-mono">
                {users.length} Users
              </span>
              {lastMasterSync && (
                <span className="text-stone-400 ml-1">
                  • Terakhir disinkronkan:{' '}
                  {new Date(lastMasterSync).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={() => fetchFromSpreadsheet()}
            disabled={isSyncingSpreadsheet}
            className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSpreadsheet ? 'animate-spin' : ''}`} />
            <span>Tarik Master Data</span>
          </button>

          <button
            type="button"
            onClick={() => syncToSpreadsheet()}
            disabled={isSyncingSpreadsheet}
            className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-rose-800 hover:bg-rose-700 text-white shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-rose-200" />
            <span>Kirim Master ke Sheet</span>
          </button>
        </div>
      </div>

      {/* Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Config (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-3xl border border-stone-200/90 shadow-xs p-6">
            <h3 className="text-base font-bold text-stone-900 font-heading mb-1">
              Pengaturan URL Deployment Google Apps Script
            </h3>
            <p className="text-xs text-stone-500 mb-5">
              Masukkan URL hasil publikasi Web App dari Google Sheets dan ID Dokumen Spreadsheet Anda.
            </p>

            <form onSubmit={handleSaveConfig} noValidate className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Google Apps Script Web App URL *
                </label>
                <input
                  type="text"
                  value={scriptUrl}
                  onChange={(e) => {
                    setScriptUrl(e.target.value);
                    if (errors.scriptUrl) setErrors((prev) => ({ ...prev, scriptUrl: '' }));
                  }}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono focus:outline-none ${getInputValidationClass(
                    Boolean(errors.scriptUrl)
                  )}`}
                />
                <FormFieldError error={errors.scriptUrl} />
                <p className="text-[11px] text-stone-400 mt-1">
                  Didapatkan setelah klik <em>Deploy &gt; New deployment &gt; Web app</em> di Google Apps Script.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Spreadsheet ID *
                </label>
                <input
                  type="text"
                  value={spreadsheetId}
                  onChange={(e) => {
                    setSpreadsheetId(e.target.value);
                    if (errors.spreadsheetId) setErrors((prev) => ({ ...prev, spreadsheetId: '' }));
                  }}
                  placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono focus:outline-none ${getInputValidationClass(
                    Boolean(errors.spreadsheetId)
                  )}`}
                />
                <FormFieldError error={errors.spreadsheetId} />
                <p className="text-[11px] text-stone-400 mt-1">
                  Bagian kode acak pada URL Google Sheets Anda:{' '}
                  <code className="text-stone-600">https://docs.google.com/spreadsheets/d/<strong>[SPREADSHEET_ID]</strong>/edit</code>
                </p>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-rose-900 hover:bg-rose-950 text-white font-bold text-xs shadow-xs"
                >
                  Simpan Konfigurasi
                </button>
              </div>
            </form>
          </div>

          {/* Sync History */}
          <div className="bg-white rounded-3xl border border-stone-200/90 shadow-xs p-6">
            <h3 className="text-base font-bold text-stone-900 font-heading mb-1">
              Riwayat Sinkronisasi (Log)
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              Rekam jejak keberhasilan pengiriman data ke Google Sheets
            </p>

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {syncHistory.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-stone-900">{h.message}</p>
                      {h.syncedCounts && (
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          {h.syncedCounts.guests} Tamu • {h.syncedCounts.checkins} Check-in •{' '}
                          {h.syncedCounts.titipKado} Kado • {h.syncedCounts.titipKehadiran} Titip Hadir
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-stone-400 shrink-0">
                    {new Date(h.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Code Snippet & Instructions (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-3xl border border-stone-200/90 shadow-xs p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-stone-900 font-heading">
                Kode Google Apps Script (Code.gs)
              </h3>
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-900 hover:bg-rose-100 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copied ? 'Tersalin!' : 'Salin Kode'}</span>
              </button>
            </div>
            <p className="text-xs text-stone-500 mb-3">
              Tempelkan kode ini di Google Sheets &gt; <em>Extensions &gt; Apps Script</em>.
            </p>

            <div className="relative rounded-2xl bg-stone-900 text-stone-200 p-4 font-mono text-[11px] max-h-80 overflow-y-auto leading-relaxed border border-stone-800">
              <pre>{getAppsScriptTemplateCode(spreadsheetId)}</pre>
            </div>

            {/* Quick Setup Checklist */}
            <div className="mt-4 p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-stone-700 space-y-1.5">
              <strong className="block text-amber-900 font-bold mb-1">
                Langkah Cepat Deployment:
              </strong>
              <div className="flex items-start gap-1.5">
                <span className="font-bold text-rose-900">1.</span>
                <span>Buka Google Sheets Anda, pilih menu <strong>Ekstensi &gt; Apps Script</strong>.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="font-bold text-rose-900">2.</span>
                <span>Hapus kode bawaan dan tempel kode di atas.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="font-bold text-rose-900">3.</span>
                <span>Klik <strong>Deploy &gt; New deployment</strong>, pilih type <strong>Web app</strong>.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="font-bold text-rose-900">4.</span>
                <span>Set 'Who has access' ke <strong>Anyone (Siapa Saja)</strong>.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <span className="font-bold text-rose-900">5.</span>
                <span>Salin Web app URL ke form di sebelah kiri dan klik Simpan.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
