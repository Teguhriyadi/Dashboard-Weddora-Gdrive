/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { v4 as uuidv4 } from 'uuid';
import { ActivityLog } from '../types';
import { getClientDetails } from './security';

type LogStateGetter = () => {
  currentUser: { id: string; nama: string } | null;
  currentRole: { nama_role: string } | null;
  addActivityLog: (log: ActivityLog) => void;
};

let storeGetter: LogStateGetter | null = null;

export const registerActivityLoggerStore = (getter: LogStateGetter) => {
  storeGetter = getter;
};

export const logActivity = (module: string, action: string, details?: string) => {
  if (!storeGetter) return;
  const { currentUser, currentRole, addActivityLog } = storeGetter();
  if (!currentUser) return;

  const client = getClientDetails();
  const now = new Date().toISOString();

  const logEntry: ActivityLog = {
    id: uuidv4(),
    users_id: currentUser.id,
    user_nama: currentUser.nama,
    role_nama: currentRole ? currentRole.nama_role : 'Unknown',
    module,
    action,
    ip: client.ip,
    browser: client.browser,
    user_agent: client.userAgent,
    details,
    logged_at: now,
    created_at: now,
    updated_at: now,
  };

  addActivityLog(logEntry);
};
