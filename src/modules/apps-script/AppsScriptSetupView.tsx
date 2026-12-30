/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAppsScriptStore } from '../../store/useAppsScriptStore';
import {
  buildPingUrl,
  extractSpreadsheetId,
  testAppsScriptConnection,
} from '../../services/appsScriptService';
import { validateUrl, getInputValidationClass } from '../../services/validation';
import { FormFieldError } from '../../components/common/FormFieldError';

interface AppsScriptSetupViewProps {
  onGoToLogin: () => void;
}

const isSampleUrl = (url: string) => url.includes('SAMPLE_WEDDING_GUESTBOOK_SYNC_ID');
const isSampleSpreadsheetId = (id: string) => id.includes('1aB2cD3eF4gH5iJ6kL7mN8oP9qR0sT1uV2wX3yZ4_wedding');

export const AppsScriptSetupView: React.FC<AppsScriptSetupViewProps> = ({ onGoToLogin }) => {
  const { config, updateConfig } = useAppsScriptStore();

  const [scriptUrl, setScriptUrl] = useState(
    isSampleUrl(config.script_url) ? '' : config.script_url
  );
  const [spreadsheetInput, setSpreadsheetInput] = useState(
    isSampleSpreadsheetId(config.spreadsheet_id) ? '' : config.spreadsheet_id
  );
  const [isTesting, setIsTesting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const validateAndNormalize = () => {
    const newErrors: Record<string, string> = {};
    const trimmedUrl = scriptUrl.trim();

    const urlErr = validateUrl(trimmedUrl, 'URL Exec Apps Script', true);
    if (urlErr) {
      newErrors.scriptUrl = urlErr;
    } else if (trimmedUrl.endsWith('/dev') || trimmedUrl.includes('/dev?')) {
      newErrors.scriptUrl =
        'URL masih berakhiran /dev (uji deployment). Gunakan URL deployment resmi yang berakhiran /exec.';
    } else if (!trimmedUrl.includes('/exec')) {
      newErrors.scriptUrl =
        'URL harus berupa Web App deployment Google Apps Script yang berakhiran /exec.';
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      return null;
    }

    return {
      cleanUrl: trimmedUrl,
      cleanSpreadsheetId: extractSpreadsheetId(spreadsheetInput),
    };
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const parsed = validateAndNormalize();
    if (!parsed) return;

    updateConfig({
      script_url: parsed.cleanUrl,
      spreadsheet_id: parsed.cleanSpreadsheetId,
      sync_status: 'IDLE',
      sync_message: 'URL Exec Apps Script telah disimpan melalui halaman setup langsung.',
    });
    setSpreadsheetInput(parsed.cleanSpreadsheetId);
    setStatusMessage({
      type: 'success',
      text: 'Konfigurasi berhasil disimpan. Sekarang Anda dapat masuk melalui halaman login.',
    });
  };

  const handleSaveAndTest = async () => {
    setStatusMessage(null);
    const parsed = validateAndNormalize();
    if (!parsed) return;

    updateConfig({
      script_url: parsed.cleanUrl,
      spreadsheet_id: parsed.cleanSpreadsheetId,
    });
    setSpreadsheetInput(parsed.cleanSpreadsheetId);

    setIsTesting(true);
    try {
      const result = await testAppsScriptConnection(
        parsed.cleanUrl,
        parsed.cleanSpreadsheetId
      );
      updateConfig({
        sync_status: result.success ? 'SUCCESS' : 'ERROR',
        sync_message: result.message,
      });
      setStatusMessage({
        type: result.success ? 'success' : 'error',
        text: result.message,
      });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="bg-rose-900 px-6 py-6 sm:px-8 text-white">
          <h1 className="text-xl sm:text-2xl font-bold font-heading text-white">
            Pengaturan URL Apps Script
          </h1>
          <p className="text-xs sm:text-sm text-rose-100 mt-1">
            Halaman konfigurasi langsung tanpa login untuk menghubungkan URL deployment /exec.
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          {statusMessage && (
            <div
              className={`p-3.5 rounded-xl border text-xs sm:text-sm font-medium space-y-2.5 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <p>{statusMessage.text}</p>
              {statusMessage.type === 'error' && scriptUrl.trim().includes('/exec') && (
                <a
                  href={buildPingUrl(scriptUrl, spreadsheetInput)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-900 text-xs font-bold hover:bg-rose-100 transition-colors"
                >
                  Buka URL di Tab Baru
                </a>
              )}
            </div>
          )}

          <form onSubmit={handleSave} noValidate className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                URL Web App Apps Script (/exec)
              </label>
              <input
                type="url"
                value={scriptUrl}
                onChange={(e) => {
                  setScriptUrl(e.target.value);
                  if (errors.scriptUrl) {
                    setErrors((prev) => ({ ...prev, scriptUrl: '' }));
                  }
                }}
                placeholder="https://script.google.com/macros/s/.../exec"
                className={getInputValidationClass(
                  Boolean(errors.scriptUrl),
                  'w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono transition-all'
                )}
              />
              <FormFieldError error={errors.scriptUrl} />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                Spreadsheet ID atau URL Google Sheets (Opsional)
              </label>
              <input
                type="text"
                value={spreadsheetInput}
                onChange={(e) => setSpreadsheetInput(e.target.value)}
                placeholder="Kosongkan jika Apps Script terpasang langsung di Spreadsheet"
                className={getInputValidationClass(
                  false,
                  'w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono transition-all'
                )}
              />
              <p className="text-xs text-stone-500 mt-1.5">
                Anda dapat menempel ID Spreadsheet atau URL lengkap dokumen Google Sheets.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="submit"
                disabled={isTesting}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-900 hover:bg-rose-950 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                Simpan Konfigurasi
              </button>
              <button
                type="button"
                onClick={handleSaveAndTest}
                disabled={isTesting}
                className="flex-1 py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isTesting ? 'Menguji...' : 'Simpan dan Tes'}
              </button>
            </div>
          </form>

          <button
            type="button"
            onClick={onGoToLogin}
            className="w-full py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 text-sm font-semibold transition-colors cursor-pointer"
          >
            Lanjut ke Halaman Login
          </button>
        </div>
      </div>
    </div>
  );
};
