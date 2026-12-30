/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import { MasterEvent, SettingEventUser, EventStatus, JabatanEventUser } from '../types';
import { initialEvents, initialSettingEventUsers } from '../data/initialData';
import { logActivity } from '../services/activityLogger';
import { executeDbTransaction } from '../services/security';

interface EventState {
  events: MasterEvent[];
  activeEventId: string;
  settingEventUsers: SettingEventUser[];

  setActiveEventId: (id: string) => void;
  addEvent: (event: Omit<MasterEvent, 'id' | 'created_at' | 'updated_at'>, idempotencyToken?: string) => MasterEvent;
  updateEvent: (id: string, event: Partial<MasterEvent>) => void;
  deleteEvent: (id: string) => void;
  toggleEventStatus: (id: string, status: EventStatus) => void;

  assignUserToEvent: (eventId: string, userId: string, jabatan: JabatanEventUser, idempotencyToken?: string) => void;
  removeUserFromEvent: (id: string) => void;
  getActiveEvent: () => MasterEvent | undefined;
}

export const useEventStore = create<EventState>()(
  persist(
    (set, get) => ({
      events: initialEvents,
      activeEventId: '',
      settingEventUsers: initialSettingEventUsers,

      setActiveEventId: (id: string) => {
        const found = get().events.find((e) => e.id === id);
        set({ activeEventId: id });
        if (found) {
          logActivity('Master Event', 'SWITCH_ACTIVE_EVENT', `Beralih ke acara: ${found.nama_event}`);
        }
      },

      addEvent: (eventData, idempotencyToken) => {
        const prevEvents = get().events;
        const tx = executeDbTransaction(
          'addEvent',
          () => {
            const now = new Date().toISOString();
            const newEvent: MasterEvent = {
              ...eventData,
              id: uuidv4(),
              is_active: true,
              created_at: now,
              updated_at: now,
            };
            set((state) => ({
              events: [newEvent, ...state.events],
              activeEventId: newEvent.id,
            }));
            logActivity('Master Event', 'CREATE_EVENT', `Mendaftarkan event pernikahan: ${eventData.nama_event}`);
            return newEvent;
          },
          {
            idempotencyKey: idempotencyToken,
            onRollback: () => set({ events: prevEvents }),
          }
        );

        if (!tx.success || !tx.data) {
          throw new Error(tx.error || 'Gagal menambahkan event');
        }
        return tx.data;
      },

      updateEvent: (id, eventData) => {
        const prevEvents = get().events;
        executeDbTransaction(
          'updateEvent',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              events: state.events.map((e) => (e.id === id ? { ...e, ...eventData, updated_at: now } : e)),
            }));
            logActivity('Master Event', 'UPDATE_EVENT', `Memperbarui event id: ${id}`);
          },
          {
            onRollback: () => set({ events: prevEvents }),
          }
        );
      },

      // Soft delete: is_active set to false
      deleteEvent: (id) => {
        const prevEvents = get().events;
        const ev = prevEvents.find((e) => e.id === id);
        executeDbTransaction(
          'deleteEvent',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              events: state.events.map((e) =>
                e.id === id ? { ...e, is_active: false, status: 'SELESAI', updated_at: now } : e
              ),
            }));
            logActivity('Master Event', 'DELETE_EVENT', `Menonaktifkan (soft delete) event: ${ev?.nama_event || id}`);
          },
          {
            onRollback: () => set({ events: prevEvents }),
          }
        );
      },

      toggleEventStatus: (id, status) => {
        const prevEvents = get().events;
        executeDbTransaction(
          'toggleEventStatus',
          () => {
            const now = new Date().toISOString();
            set((state) => ({
              events: state.events.map((e) => (e.id === id ? { ...e, status, updated_at: now } : e)),
            }));
            logActivity('Master Event', 'UPDATE_STATUS_EVENT', `Mengubah status event id ${id} menjadi ${status}`);
          },
          {
            onRollback: () => set({ events: prevEvents }),
          }
        );
      },

      assignUserToEvent: (eventId, userId, jabatan, idempotencyToken) => {
        const prevSettings = get().settingEventUsers;
        executeDbTransaction(
          'assignUserToEvent',
          () => {
            const now = new Date().toISOString();
            const newAssignment: SettingEventUser = {
              id: uuidv4(),
              event_id: eventId,
              user_id: userId,
              jabatan,
              created_at: now,
              updated_at: now,
            };
            set((state) => ({
              settingEventUsers: [
                ...state.settingEventUsers.filter(
                  (item) => !(item.event_id === eventId && item.user_id === userId)
                ),
                newAssignment,
              ],
            }));
            logActivity('Setting Event Users', 'ASSIGN_USER', `Menugaskan user ke acara dengan jabatan ${jabatan}`);
          },
          {
            idempotencyKey: idempotencyToken,
            onRollback: () => set({ settingEventUsers: prevSettings }),
          }
        );
      },

      removeUserFromEvent: (id) => {
        const prevSettings = get().settingEventUsers;
        executeDbTransaction(
          'removeUserFromEvent',
          () => {
            set((state) => ({
              settingEventUsers: state.settingEventUsers.filter((item) => item.id !== id),
            }));
            logActivity('Setting Event Users', 'REMOVE_USER', `Membatalkan penugasan user id: ${id}`);
          },
          {
            onRollback: () => set({ settingEventUsers: prevSettings }),
          }
        );
      },

      getActiveEvent: () => {
        const { events, activeEventId } = get();
        if (!events || events.length === 0) return undefined;
        const activeEvents = events.filter((e) => e.is_active !== false);
        if (activeEvents.length === 0) return undefined;
        return activeEvents.find((e) => e.id === activeEventId) || activeEvents[0];
      },
    }),
    {
      name: 'wedding_events_storage',
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // Purge old cached dummy JSON events if present from previous sessions
        const hasOldDummyEvents = state.events && state.events.some((e) => e.id.startsWith('ee00000'));
        if (hasOldDummyEvents) {
          state.events = [];
          state.activeEventId = '';
          state.settingEventUsers = [];
        }
      },
    }
  )
);
