/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  GuestPublic,
  GuestCheckin,
  TitipKado,
  TitipKehadiran,
  MasterEvent,
  Role,
  Permission,
  RolePermission,
  MenuItem,
  User,
} from '../types';
import codeGsTemplate from '../../apps-script/Code.gs?raw';

export const extractSpreadsheetId = (rawValue?: string): string => {
  const raw = String(rawValue || '').trim();
  if (!raw) return '';
  const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match && match[1] ? match[1] : raw;
};

export const isConfiguredAppsScriptUrl = (url?: string): boolean => {
  const clean = String(url || '').trim();
  return (
    clean.startsWith('http') &&
    !clean.includes('SAMPLE_WEDDING_GUESTBOOK_SYNC_ID')
  );
};

const validateRealScriptUrl = (scriptUrl?: string): string | null => {
  const clean = String(scriptUrl || '').trim();
  if (!clean || !clean.startsWith('http')) {
    return 'URL Google Apps Script belum valid. Masukkan URL Web App deployment yang berakhiran /exec.';
  }
  if (clean.includes('SAMPLE_WEDDING_GUESTBOOK_SYNC_ID')) {
    return 'URL Google Apps Script masih berupa URL contoh. Atur URL /exec asli di menu Integrasi Apps Script atau /setup-apps-script.';
  }
  if (clean.endsWith('/dev') || clean.includes('/dev?')) {
    return 'URL masih berakhiran /dev (uji deployment). Gunakan URL deployment resmi yang berakhiran /exec.';
  }
  return null;
};

interface AppsScriptJsonResponse {
  status?: string;
  message?: string;
  spreadsheet?: string;
}

export const buildPingUrl = (scriptUrl: string, spreadsheetId?: string): string => {
  const cleanUrl = String(scriptUrl || '').trim();
  const cleanSheetId = extractSpreadsheetId(spreadsheetId);
  const sep = cleanUrl.includes('?') ? '&' : '?';
  return cleanSheetId
    ? `${cleanUrl}${sep}action=ping&spreadsheetId=${encodeURIComponent(cleanSheetId)}`
    : `${cleanUrl}${sep}action=ping`;
};

const extractHtmlErrorHint = (html: string): string => {
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : '';
  const refMatch = html.match(/(ReferenceError|TypeError|SyntaxError|Exception):[^<\n]{1,160}/i);
  if (refMatch) {
    return `Script mengembalikan error: ${refMatch[0].trim()}.`;
  }
  if (/accounts\.google\.com|Sign in|Masuk/i.test(html)) {
    return 'Google mengarahkan ke halaman login. Pastikan deployment diset ke "Anyone" (Siapa saja), lalu buat New version (Versi baru).';
  }
  if (title) {
    return `Respons berupa halaman HTML (${title}), bukan JSON.`;
  }
  return 'Respons berupa halaman HTML, bukan JSON. Cek langsung URL /exec di tab browser baru.';
};

const parseAppsScriptJson = async <T extends AppsScriptJsonResponse>(
  response: Response
): Promise<{ ok: boolean; json?: T; error?: string }> => {
  if (!response.ok) {
    return {
      ok: false,
      error: `Server Apps Script mengembalikan status HTTP ${response.status}.`,
    };
  }

  const rawText = await response.text();
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Respons dari Google Apps Script kosong.',
    };
  }

  if (trimmed.startsWith('<')) {
    return {
      ok: false,
      error: extractHtmlErrorHint(trimmed),
    };
  }

  let json: T;
  try {
    json = JSON.parse(trimmed) as T;
  } catch {
    return {
      ok: false,
      error: 'Format respons dari Apps Script bukan JSON yang valid.',
    };
  }

  if (json && json.status === 'error') {
    return {
      ok: false,
      json,
      error: json.message || 'Google Apps Script menolak permintaan.',
    };
  }

  return { ok: true, json };
};

const formatAppsScriptFetchError = (err: unknown, timeoutLabel: string): string => {
  if (err instanceof Error && err.name === 'AbortError') {
    return `Koneksi timeout (${timeoutLabel}). Periksa koneksi internet dan deployment Apps Script Anda.`;
  }
  const detail = err instanceof Error && err.message ? ` [${err.message}]` : '';
  return `Respons Apps Script diblokir oleh browser atau jaringan${detail}. Jika "Who has access" sudah diset ke "Anyone", klik "Buka URL di Tab Baru" untuk melihat pesan asli Google (biasanya karena error di Kode.gs, deployment belum diperbarui ke Versi baru, atau redirect akun Google).`;
};

const postJsonWithResponse = async (
  scriptUrl: string,
  payload: unknown,
  timeoutMs = 15000
): Promise<{ ok: boolean; json?: AppsScriptJsonResponse; error?: string }> => {
  const urlErr = validateRealScriptUrl(scriptUrl);
  if (urlErr) {
    return { ok: false, error: urlErr };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return await parseAppsScriptJson<AppsScriptJsonResponse>(response);
  } catch (err: unknown) {
    return {
      ok: false,
      error: formatAppsScriptFetchError(err, 'lebih dari 15 detik'),
    };
  } finally {
    clearTimeout(timeoutId);
  }
};

export interface SyncPayload {
  action: 'sync_all' | 'sync_guests' | 'sync_checkin' | 'sync_kado' | 'sync_titip' | 'ping';
  event: MasterEvent;
  guests: GuestPublic[];
  checkins: GuestCheckin[];
  titipKado: TitipKado[];
  titipKehadiran: TitipKehadiran[];
  synced_by: string;
  spreadsheet_id?: string;
  timestamp: string;
}

export interface MasterDataSyncPayload {
  action: 'save_master_data';
  roles: Role[];
  permissions: Permission[];
  rolePermissions: RolePermission[];
  menuItems: MenuItem[];
  users: User[];
  synced_by: string;
  spreadsheet_id?: string;
  timestamp: string;
}

export interface SyncResult {
  success: boolean;
  message: string;
  synced_counts?: {
    guests?: number;
    checkins?: number;
    titipKado?: number;
    titipKehadiran?: number;
    roles?: number;
    permissions?: number;
    menuItems?: number;
    users?: number;
  };
  details?: string;
}

export interface MasterDataFetchResult {
  success: boolean;
  message: string;
  data?: {
    roles: Role[];
    permissions: Permission[];
    rolePermissions: RolePermission[];
    menuItems: MenuItem[];
    users: User[];
  };
}

export interface RemoteLoginResult {
  reachable: boolean;
  success: boolean;
  message: string;
  user?: User;
  role?: Role;
  permissions?: string[];
}

/**
 * Test connectivity with Google Apps Script Web App
 */
export async function testAppsScriptConnection(
  scriptUrl: string,
  spreadsheetId?: string
): Promise<{ success: boolean; message: string }> {
  const urlErr = validateRealScriptUrl(scriptUrl);
  if (urlErr) {
    return { success: false, message: urlErr };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const queryUrl = buildPingUrl(scriptUrl, spreadsheetId);

    const response = await fetch(queryUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const parsed = await parseAppsScriptJson<AppsScriptJsonResponse>(response);
    if (!parsed.ok) {
      return {
        success: false,
        message: parsed.error || 'Google Apps Script melaporkan kesalahan saat membuka Spreadsheet.',
      };
    }

    const sheetLabel = parsed.json?.spreadsheet ? ` (Spreadsheet: "${parsed.json.spreadsheet}")` : '';
    return {
      success: true,
      message: `Koneksi ke Google Apps Script berhasil terverifikasi${sheetLabel}!`,
    };
  } catch (error: unknown) {
    return {
      success: false,
      message: formatAppsScriptFetchError(error, 'lebih dari 12 detik'),
    };
  }
}

/**
 * Verify user login directly against Google Apps Script + Google Spreadsheet (SHA-256 salted hash check).
 * Returns reachable: false if endpoint is unreachable or blocked by browser CORS so caller can fall back
 * to locally cached spreadsheet master users.
 */
export async function verifyLoginWithAppsScript(
  scriptUrl: string,
  username: string,
  password: string,
  spreadsheetId?: string
): Promise<RemoteLoginResult> {
  const urlErr = validateRealScriptUrl(scriptUrl);
  if (urlErr) {
    return { reachable: false, success: false, message: urlErr };
  }

  const res = await postJsonWithResponse(
    scriptUrl,
    {
      action: 'verify_login',
      username,
      password,
      spreadsheet_id: extractSpreadsheetId(spreadsheetId),
    },
    10000
  );

  const json = res.json as
    | (AppsScriptJsonResponse & {
        data?: { user?: User; role?: Role; permissions?: string[] };
      })
    | undefined;

  if (res.ok && json?.data?.user) {
    return {
      reachable: true,
      success: true,
      message: json.message || 'Login berhasil.',
      user: json.data.user,
      role: json.data.role,
      permissions: json.data.permissions || [],
    };
  }

  if (json && json.status === 'error') {
    return {
      reachable: true,
      success: false,
      message: res.error || 'Username atau kata sandi salah.',
    };
  }

  return {
    reachable: false,
    success: false,
    message: res.error || 'Tidak dapat menjangkau endpoint Apps Script.',
  };
}

/**
 * Fetch dynamic master data (Menu Dinamis, Role, Permission, Users) directly from Google Apps Script + Google Spreadsheet
 */
export async function fetchMasterDataFromAppsScript(
  scriptUrl: string,
  spreadsheetId?: string
): Promise<MasterDataFetchResult> {
  const urlErr = validateRealScriptUrl(scriptUrl);
  if (urlErr) {
    return { success: false, message: urlErr };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const cleanSheetId = extractSpreadsheetId(spreadsheetId);
    const sep = scriptUrl.includes('?') ? '&' : '?';
    const queryUrl = cleanSheetId
      ? `${scriptUrl}${sep}action=fetch_master_data&spreadsheetId=${encodeURIComponent(cleanSheetId)}`
      : `${scriptUrl}${sep}action=fetch_master_data`;

    const response = await fetch(queryUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const parsed = await parseAppsScriptJson<
      AppsScriptJsonResponse & { data?: MasterDataFetchResult['data'] }
    >(response);

    if (!parsed.ok) {
      return {
        success: false,
        message: parsed.error || 'Google Apps Script gagal membaca data master dari Spreadsheet.',
      };
    }

    if (parsed.json?.data) {
      return {
        success: true,
        message: 'Berhasil memuat data master dari Google Sheets via Apps Script!',
        data: parsed.json.data,
      };
    }

    return {
      success: false,
      message: 'Google Apps Script tidak mengembalikan format data master yang valid.',
    };
  } catch (err: unknown) {
    return {
      success: false,
      message: formatAppsScriptFetchError(err, 'lebih dari 12 detik'),
    };
  }
}

/**
 * Push Master Data to Google Spreadsheet via Apps Script Web App
 */
export async function pushMasterDataToAppsScript(
  scriptUrl: string,
  payload: MasterDataSyncPayload
): Promise<SyncResult> {
  const res = await postJsonWithResponse(scriptUrl, {
    ...payload,
    spreadsheet_id: extractSpreadsheetId(payload.spreadsheet_id),
  });

  if (!res.ok) {
    return {
      success: false,
      message: res.error || 'Gagal menyimpan data master ke Google Spreadsheet.',
    };
  }

  return {
    success: true,
    message:
      res.json?.message ||
      `Master data berhasil tersimpan di Google Spreadsheet! (${payload.menuItems.length} menu, ${payload.roles.length} role, ${payload.permissions.length} permission, ${payload.users.length} user).`,
    synced_counts: {
      roles: payload.roles.length,
      permissions: payload.permissions.length,
      menuItems: payload.menuItems.length,
      users: payload.users.length,
    },
  };
}

export async function pushDataToAppsScript(
  scriptUrl: string,
  payload: SyncPayload
): Promise<SyncResult> {
  const res = await postJsonWithResponse(scriptUrl, {
    ...payload,
    spreadsheet_id: extractSpreadsheetId(payload.spreadsheet_id),
  });

  if (!res.ok) {
    return {
      success: false,
      message: res.error || 'Gagal mengirim data acara ke Google Spreadsheet.',
    };
  }

  return {
    success: true,
    message:
      res.json?.message ||
      `Sinkronisasi berhasil! Data acara "${payload.event.nama_event}" telah tersimpan di Google Spreadsheet.`,
    synced_counts: {
      guests: payload.guests.length,
      checkins: payload.checkins.length,
      titipKado: payload.titipKado.length,
      titipKehadiran: payload.titipKehadiran.length,
    },
  };
}

/**
 * Returns the standalone apps-script/Code.gs content with SPREADSHEET_ID injected when provided.
 */
export function getAppsScriptTemplateCode(spreadsheetId?: string): string {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  if (!cleanId) return codeGsTemplate;
  return codeGsTemplate.replace('MASUKKAN_SPREADSHEET_ID_DISINI', cleanId);
}
