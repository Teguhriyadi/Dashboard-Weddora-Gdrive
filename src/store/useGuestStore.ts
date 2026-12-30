/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import {
  GuestPublic,
  GuestCheckin,
  TitipKado,
  TitipKehadiran,
  CheckinMetode,
  StatusTitipKado,
} from '../types';
import {
  initialGuests,
  initialCheckins,
  initialTitipKado,
  initialTitipKehadiran,
} from '../data/initialData';
import { executeDbTransaction } from '../services/security';
import { logActivity } from '../services/activityLogger';
import { generateUniqueGuestToken, getGuestToken } from '../services/qrService';

interface GuestState {
  guests: GuestPublic[];
  checkins: GuestCheckin[];
  titipKado: TitipKado[];
  titipKehadiran: TitipKehadiran[];

  // Guest actions
  addGuest: (guest: Omit<GuestPublic, 'id' | 'created_at' | 'updated_at'>, idempotencyToken?: string) => GuestPublic | null;
  updateGuest: (id: string, guest: Partial<GuestPublic>) => void;
  deleteGuest: (id: string) => void;
  restoreGuest: (id: string) => void;
  importBulkGuests: (eventId: string, newGuests: Partial<GuestPublic>[]) => number;
  regenerateGuestToken: (id: string) => string;
  findGuestByToken: (eventId: string, tokenOrQuery: string) => GuestPublic | undefined;

  // Checkin actions
  checkinGuest: (
    eventId: string,
    guestId: string,
    metode: CheckinMetode,
    usersId: string,
    selfiePath?: string | null,
    idempotencyToken?: string
  ) => { success: boolean; message: string; checkin?: GuestCheckin };
  cancelCheckin: (guestId: string, eventId: string) => void;

  // Titip Kehadiran actions
  addTitipKehadiran: (
    item: Omit<TitipKehadiran, 'id' | 'created_at' | 'updated_at'>,
    idempotencyToken?: string
  ) => TitipKehadiran | null;
  updateTitipKehadiran: (id: string, item: Partial<TitipKehadiran>) => void;
  deleteTitipKehadiran: (id: string) => void;

  // Titip Kado actions
  addTitipKado: (
    item: Omit<TitipKado, 'id' | 'created_at' | 'updated_at'>,
    idempotencyToken?: string
  ) => TitipKado | null;
  updateTitipKadoStatus: (id: string, status: StatusTitipKado) => void;
  deleteTitipKado: (id: string) => void;
}

export const useGuestStore = create<GuestState>()(
  persist(
    (set, get) => ({
      guests: initialGuests,
      checkins: initialCheckins,
      titipKado: initialTitipKado,
      titipKehadiran: initialTitipKehadiran,

      addGuest: (guestData, idempotencyToken) => {
        const prevState = get().guests;
        const tx = executeDbTransaction(
          'addGuest',
          () => {
            const now = new Date().toISOString();
            const id = uuidv4();
            // Generate distinct unique token for QR registration
            const uniqueToken = guestData.qr_token || guestData.qr_code || generateUniqueGuestToken();

            const newGuest: GuestPublic = {
              ...guestData,
              id,
              qr_token: uniqueToken,
              qr_code: uniqueToken,
              is_active: true,
              created_at: now,
              updated_at: now,
            };

            set((state) => ({ guests: [newGuest, ...state.guests] }));
            logActivity('Data Tamu', 'CREATE_GUEST', `Mendaftarkan tamu undangan: ${guestData.nama} (${uniqueToken})`);
            return newGuest;
          },
          {
            idempotencyKey: idempotencyToken,
            onRollback: () => set({ guests: prevState }),
          }
        );

        if (!tx.success || !tx.data) {
          console.warn(`[useGuestStore.addGuest] Transaction failed: ${tx.error}`);
          return null;
        }
        return tx.data;
      },

      updateGuest: (id, guestData) => {
        const prevState = get().guests;
        executeDbTransaction(
          'updateGuest',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              guests: state.guests.map((g) => {
                if (g.id !== id) return g;
                const updatedToken = guestData.qr_token || guestData.qr_code || g.qr_token || g.qr_code;
                return {
                  ...g,
                  ...guestData,
                  qr_token: updatedToken,
                  qr_code: updatedToken,
                  updated_at: now,
                };
              }),
            }));
            logActivity('Data Tamu', 'UPDATE_GUEST', `Memperbarui data tamu: ${id}`);
          },
          {
            onRollback: () => set({ guests: prevState }),
          }
        );
      },

      regenerateGuestToken: (id) => {
        const prevState = get().guests;
        const tx = executeDbTransaction(
          'regenerateGuestToken',
          () => {
            const newToken = generateUniqueGuestToken();
            const now = new Date().toISOString();
            set((state) => ({
              guests: state.guests.map((g) =>
                g.id === id ? { ...g, qr_token: newToken, qr_code: newToken, updated_at: now } : g
              ),
            }));
            logActivity('Data Tamu', 'REGENERATE_TOKEN', `Memperbarui QR token tamu id ${id} menjadi ${newToken}`);
            return newToken;
          },
          {
            onRollback: () => set({ guests: prevState }),
          }
        );
        return tx.data || '';
      },

      findGuestByToken: (eventId, query) => {
        const cleanQuery = query.trim().toLowerCase();
        if (!cleanQuery) return undefined;

        const eventGuests = get().guests.filter(
          (g) => g.event_id === eventId && g.is_active !== false
        );

        return eventGuests.find((g) => {
          const token = getGuestToken(g).toLowerCase();
          const qrCode = (g.qr_code || '').toLowerCase();
          const id = g.id.toLowerCase();
          const phone = g.nomor_handphone.replace(/\D/g, '');
          const cleanPhone = cleanQuery.replace(/\D/g, '');

          return (
            token === cleanQuery ||
            qrCode === cleanQuery ||
            id === cleanQuery ||
            (cleanPhone && phone.includes(cleanPhone)) ||
            g.nama.toLowerCase().includes(cleanQuery)
          );
        });
      },

      // Soft delete: is_active set to false with transaction & rollback
      deleteGuest: (id) => {
        const prevState = get().guests;
        const target = prevState.find((g) => g.id === id);
        executeDbTransaction(
          'deleteGuest',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              guests: state.guests.map((g) => (g.id === id ? { ...g, is_active: false, updated_at: now } : g)),
            }));
            logActivity('Data Tamu', 'DELETE_GUEST', `Menonaktifkan (soft delete) tamu: ${target?.nama || id}`);
          },
          {
            onRollback: () => set({ guests: prevState }),
          }
        );
      },

      restoreGuest: (id) => {
        const prevState = get().guests;
        executeDbTransaction(
          'restoreGuest',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              guests: state.guests.map((g) => (g.id === id ? { ...g, is_active: true, updated_at: now } : g)),
            }));
          },
          {
            onRollback: () => set({ guests: prevState }),
          }
        );
      },

      importBulkGuests: (eventId, newGuests) => {
        const prevState = get().guests;
        const tx = executeDbTransaction(
          'importBulkGuests',
          () => {
            const now = new Date().toISOString();
            const createdList: GuestPublic[] = newGuests.map((g, idx) => {
              const id = uuidv4();
              const uniqueToken = g.qr_token || g.qr_code || generateUniqueGuestToken();
              return {
                id,
                event_id: eventId,
                nama: g.nama || `Tamu ${idx + 1}`,
                nomor_handphone: g.nomor_handphone || '',
                pekerjaan: g.pekerjaan || '',
                alamat: g.alamat || '',
                nomor_meja: g.nomor_meja || null,
                waktu_checkin: null,
                jumlah_kedatangan: g.jumlah_kedatangan || 1,
                users_id: g.users_id || '',
                relasi: g.relasi || 'TEMAN KERJA',
                pihak: g.pihak || 'CPP',
                kategori_id: g.kategori_id,
                keterangan: g.keterangan || '',
                selfie_path: null,
                qr_token: uniqueToken,
                qr_code: uniqueToken,
                is_active: true,
                created_at: now,
                updated_at: now,
              };
            });

            set((state) => ({ guests: [...createdList, ...state.guests] }));
            logActivity('Data Tamu', 'IMPORT_BULK_GUEST', `Mengimpor ${createdList.length} tamu sekaligus dengan token registrasi unik`);
            return createdList.length;
          },
          {
            onRollback: () => set({ guests: prevState }),
          }
        );

        return tx.data ?? 0;
      },

      checkinGuest: (eventId, guestId, metode, usersId, selfiePath = null, idempotencyToken) => {
        const prevGuests = get().guests;
        const prevCheckins = get().checkins;

        const tx = executeDbTransaction(
          'checkinGuest',
          () => {
            const guest = prevGuests.find((g) => g.id === guestId);
            if (!guest) {
              throw new Error('Data tamu tidak ditemukan di sistem.');
            }

            const existingCheckin = prevCheckins.find(
              (c) => c.guest_id === guestId && c.event_id === eventId
            );
            if (existingCheckin || guest.waktu_checkin) {
              const checkinTime =
                (existingCheckin?.waktu_checkin || guest.waktu_checkin)?.split('T')[1]?.substring(0, 5) || '';
              throw new Error(
                `Tamu "${guest.nama}" sudah pernah check-in pada pukul ${checkinTime}.`
              );
            }

            const now = new Date().toISOString();
            const checkinRecord: GuestCheckin = {
              id: uuidv4(),
              event_id: eventId,
              guest_id: guestId,
              metode,
              waktu_checkin: now,
              users_id: usersId,
              selfie_path: selfiePath || guest.selfie_path || null,
              created_at: now,
              updated_at: now,
            };

            set((state) => ({
              checkins: [checkinRecord, ...state.checkins],
              guests: state.guests.map((g) =>
                g.id === guestId
                  ? {
                      ...g,
                      waktu_checkin: now,
                      selfie_path: selfiePath || g.selfie_path,
                      updated_at: now,
                    }
                  : g
              ),
            }));

            const paxInfo = guest.jumlah_kedatangan ? ` (${guest.jumlah_kedatangan} orang)` : '';

            logActivity(
              'Check-in',
              metode === 'QR' ? 'CHECKIN_QR' : 'CHECKIN_MANUAL',
              `Check-in tamu: ${guest.nama} via ${metode}${paxInfo}`
            );

            return {
              success: true,
              message: `Berhasil check-in untuk "${guest.nama}"${paxInfo}. Selamat datang!`,
              checkin: checkinRecord,
            };
          },
          {
            idempotencyKey: idempotencyToken,
            onRollback: () => {
              set({ guests: prevGuests, checkins: prevCheckins });
            },
          }
        );

        if (tx.success && tx.data) {
          return tx.data;
        }

        return {
          success: false,
          message: tx.error || 'Check-in gagal diproses.',
        };
      },

      cancelCheckin: (guestId, eventId) => {
        const prevGuests = get().guests;
        const prevCheckins = get().checkins;
        const guest = prevGuests.find((g) => g.id === guestId);

        executeDbTransaction(
          'cancelCheckin',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              checkins: state.checkins.filter(
                (c) => !(c.guest_id === guestId && c.event_id === eventId)
              ),
              guests: state.guests.map((g) =>
                g.id === guestId
                  ? {
                      ...g,
                      waktu_checkin: null,
                      updated_at: now,
                    }
                  : g
              ),
            }));
            logActivity('Check-in', 'CANCEL_CHECKIN', `Membatalkan check-in tamu: ${guest?.nama || guestId}`);
          },
          {
            onRollback: () => {
              set({ guests: prevGuests, checkins: prevCheckins });
            },
          }
        );
      },

      addTitipKehadiran: (itemData, idempotencyToken) => {
        const prev = get().titipKehadiran;
        const tx = executeDbTransaction(
          'addTitipKehadiran',
          () => {
            const now = new Date().toISOString();
            const newRecord: TitipKehadiran = {
              ...itemData,
              id: uuidv4(),
              is_active: true,
              created_at: now,
              updated_at: now,
            };

            set((state) => ({ titipKehadiran: [newRecord, ...state.titipKehadiran] }));
            logActivity('Titip Kehadiran', 'CREATE_TITIP_KEHADIRAN', `Mencatat titip kehadiran: ${itemData.nama_tamu}`);
            return newRecord;
          },
          {
            idempotencyKey: idempotencyToken,
            onRollback: () => set({ titipKehadiran: prev }),
          }
        );

        return tx.data || null;
      },

      updateTitipKehadiran: (id, itemData) => {
        const prev = get().titipKehadiran;
        const item = prev.find((t) => t.id === id);
        executeDbTransaction(
          'updateTitipKehadiran',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              titipKehadiran: state.titipKehadiran.map((t) =>
                t.id === id ? { ...t, ...itemData, updated_at: now } : t
              ),
            }));
            logActivity('Titip Kehadiran', 'UPDATE_TITIP_KEHADIRAN', `Memperbarui data titip kehadiran: ${itemData.nama_tamu || item?.nama_tamu || id}`);
          },
          {
            onRollback: () => set({ titipKehadiran: prev }),
          }
        );
      },

      // Soft delete titip kehadiran
      deleteTitipKehadiran: (id) => {
        const prev = get().titipKehadiran;
        const item = prev.find((t) => t.id === id);
        executeDbTransaction(
          'deleteTitipKehadiran',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              titipKehadiran: state.titipKehadiran.map((t) =>
                t.id === id ? { ...t, is_active: false, updated_at: now } : t
              ),
            }));
            logActivity('Titip Kehadiran', 'DELETE_TITIP_KEHADIRAN', `Menonaktifkan (soft delete) titip kehadiran: ${item?.nama_tamu || id}`);
          },
          {
            onRollback: () => set({ titipKehadiran: prev }),
          }
        );
      },

      addTitipKado: (itemData, idempotencyToken) => {
        const prev = get().titipKado;
        const tx = executeDbTransaction(
          'addTitipKado',
          () => {
            const now = new Date().toISOString();
            const newKado: TitipKado = {
              ...itemData,
              id: uuidv4(),
              is_active: true,
              created_at: now,
              updated_at: now,
            };

            set((state) => ({ titipKado: [newKado, ...state.titipKado] }));
            logActivity('Titip Kado', 'CREATE_TITIP_KADO', `Menerima titipan kado "${itemData.nama_kado}" dari ${itemData.nama_tamu}`);
            return newKado;
          },
          {
            idempotencyKey: idempotencyToken,
            onRollback: () => set({ titipKado: prev }),
          }
        );
        return tx.data || null;
      },

      updateTitipKadoStatus: (id, status) => {
        const prev = get().titipKado;
        executeDbTransaction(
          'updateTitipKadoStatus',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              titipKado: state.titipKado.map((k) =>
                k.id === id
                  ? {
                      ...k,
                      status,
                      waktu_diterima_pengatin: status === 'SUDAH_DITERIMA_PENGANTIN' ? now : null,
                      updated_at: now,
                    }
                  : k
              ),
            }));
            logActivity('Titip Kado', 'UPDATE_STATUS_KADO', `Status kado id ${id} diubah menjadi ${status}`);
          },
          {
            onRollback: () => set({ titipKado: prev }),
          }
        );
      },

      // Soft delete titip kado
      deleteTitipKado: (id) => {
        const prev = get().titipKado;
        const item = prev.find((k) => k.id === id);
        executeDbTransaction(
          'deleteTitipKado',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              titipKado: state.titipKado.map((k) =>
                k.id === id ? { ...k, is_active: false, updated_at: now } : k
              ),
            }));
            logActivity('Titip Kado', 'DELETE_TITIP_KADO', `Menonaktifkan (soft delete) data kado: ${item?.nama_kado || id}`);
          },
          {
            onRollback: () => set({ titipKado: prev }),
          }
        );
      },
    }),
    {
      name: 'wedding_guests_storage',
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // Purge old cached dummy JSON guests and records if present from previous sessions
        const hasOldDummyGuests = state.guests && state.guests.some((g) => g.id.startsWith('gst-'));
        if (hasOldDummyGuests) {
          state.guests = [];
          state.checkins = [];
          state.titipKado = [];
          state.titipKehadiran = [];
          return;
        }

        if (!state.guests) return;
        let changed = false;
        const tokenSet = new Set<string>();
        const updated = state.guests.map((g) => {
          let token = g.qr_token || g.qr_code;
          if (!token || token.startsWith('GUEST-') || tokenSet.has(token)) {
            token = generateUniqueGuestToken();
            changed = true;
          }
          tokenSet.add(token);
          if (g.qr_token !== token || g.qr_code !== token) {
            changed = true;
            return { ...g, qr_token: token, qr_code: token };
          }
          return g;
        });
        if (changed) {
          state.guests = updated;
        }
      },
    }
  )
);
