/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AppsScriptConfig, MasterEvent, GuestPublic, GuestCheckin, TitipKado, TitipKehadiran } from '../types';
import { initialAppsScriptConfig } from '../data/initialData';
import { pushDataToAppsScript, testAppsScriptConnection } from '../services/appsScriptService';
import { alertLoading, closeAlert, alertSuccess, alertError } from '../services/sweetalert';
import { logActivity } from '../services/activityLogger';

interface SyncHistoryItem {
  id: string;
  timestamp: string;
  status: 'SUCCESS' | 'ERROR';
  message: string;
  syncedCounts?: {
    guests?: number;
    checkins?: number;
    titipKado?: number;
    titipKehadiran?: number;
    roles?: number;
    permissions?: number;
    menuItems?: number;
    users?: number;
  };
}

interface AppsScriptState {
  config: AppsScriptConfig;
  isSyncing: boolean;
  syncHistory: SyncHistoryItem[];

  updateConfig: (config: Partial<AppsScriptConfig>) => void;
  testConnection: () => Promise<boolean>;
  syncCurrentEvent: (
    event: MasterEvent,
    guests: GuestPublic[],
    checkins: GuestCheckin[],
    titipKado: TitipKado[],
    titipKehadiran: TitipKehadiran[],
    syncedBy: string
  ) => Promise<boolean>;
}

export const useAppsScriptStore = create<AppsScriptState>()(
  persist(
    (set, get) => ({
      config: initialAppsScriptConfig,
      isSyncing: false,
      syncHistory: [
        {
          id: 'hist-1',
          timestamp: '2026-10-31T22:00:00Z',
          status: 'SUCCESS',
          message: 'Sinkronisasi inisial database ke Google Sheet berhasil.',
          syncedCounts: { guests: 7, checkins: 4, titipKado: 3, titipKehadiran: 2 },
        },
      ],

      updateConfig: (newFields) => {
        set((state) => ({
          config: { ...state.config, ...newFields },
        }));
        logActivity('Integrasi Apps Script', 'UPDATE_CONFIG', 'Memperbarui konfigurasi Web App & Spreadsheet');
      },

      testConnection: async () => {
        const { config } = get();
        set({ isSyncing: true });
        alertLoading('Menghubungkan ke Google Apps Script...', 'Memeriksa endpoint Web App dan izin deployment...');

        try {
          const res = await testAppsScriptConnection(config.script_url, config.spreadsheet_id);
          closeAlert();
          set({ isSyncing: false });

          if (res.success) {
            alertSuccess('Koneksi Berhasil!', res.message);
            set((state) => ({
              config: {
                ...state.config,
                sync_status: 'SUCCESS',
                sync_message: res.message,
              },
            }));
            logActivity('Integrasi Apps Script', 'TEST_CONNECTION_SUCCESS', res.message);
            return true;
          } else {
            alertError('Koneksi Gagal', res.message);
            set((state) => ({
              config: {
                ...state.config,
                sync_status: 'ERROR',
                sync_message: res.message,
              },
            }));
            logActivity('Integrasi Apps Script', 'TEST_CONNECTION_FAILED', res.message);
            return false;
          }
        } catch (error: unknown) {
          closeAlert();
          set({ isSyncing: false });
          const msg = error instanceof Error ? error.message : 'Koneksi gagal diperiksa';
          alertError('Gagal Menghubungi Server', msg);
          return false;
        }
      },

      syncCurrentEvent: async (event, guests, checkins, titipKado, titipKehadiran, syncedBy) => {
        const { config } = get();
        set({ isSyncing: true });
        
        // Show loading dialog so user knows data is syncing to Google Sheets
        alertLoading(
          'Sinkronisasi Google Spreadsheet Sedang Berlangsung',
          `Sedang mengirim ${guests.length} data tamu & ${checkins.length} riwayat check-in ke Google Sheets via Apps Script...`
        );

        try {
          const result = await pushDataToAppsScript(config.script_url, {
            action: 'sync_all',
            event,
            guests,
            checkins,
            titipKado,
            titipKehadiran,
            synced_by: syncedBy,
            spreadsheet_id: config.spreadsheet_id,
            timestamp: new Date().toISOString(),
          });

          // Artificially keep loading visible briefly if network was instantaneous so the user clearly sees the visual feedback
          await new Promise((res) => setTimeout(res, 800));

          closeAlert();
          set({ isSyncing: false });

          const now = new Date().toISOString();
          const historyItem: SyncHistoryItem = {
            id: 'sync_' + Date.now(),
            timestamp: now,
            status: result.success ? 'SUCCESS' : 'ERROR',
            message: result.message,
            syncedCounts: result.synced_counts,
          };

          set((state) => ({
            config: {
              ...state.config,
              last_synced_at: now,
              sync_status: result.success ? 'SUCCESS' : 'ERROR',
              sync_message: result.message,
            },
            syncHistory: [historyItem, ...state.syncHistory].slice(0, 30),
          }));

          if (result.success) {
            alertSuccess('Sinkronisasi Sukses!', result.message);
            logActivity(
              'Integrasi Apps Script',
              'SYNC_SUCCESS',
              `Sukses sync ${guests.length} tamu ke Spreadsheet "${config.spreadsheet_id}"`
            );
            return true;
          } else {
            alertError('Sinkronisasi Gagal', result.message);
            return false;
          }
        } catch (error: unknown) {
          closeAlert();
          set({ isSyncing: false });
          const msg = error instanceof Error ? error.message : 'Terjadi kegagalan sinkronisasi.';
          alertError('Gagal Sinkronisasi', msg);
          return false;
        }
      },
    }),
    {
      name: 'wedding_apps_script_storage',
    }
  )
);
