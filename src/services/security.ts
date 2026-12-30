/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface IdempotencyRecord {
  timestamp: number;
  status: 'PENDING' | 'COMMITTED' | 'ROLLED_BACK';
  result?: unknown;
}

const processedIdempotencyTokens = new Map<string, IdempotencyRecord>();

export const generateIdempotencyKey = (prefix = 'tx'): string => {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};

const acquireIdempotencyLock = (
  token: string,
  expiryMs = 300000
): { success: boolean; reason?: string } => {
  if (!token) return { success: true };
  const now = Date.now();

  for (const [key, value] of processedIdempotencyTokens.entries()) {
    if (now - value.timestamp > expiryMs) {
      processedIdempotencyTokens.delete(key);
    }
  }

  const existing = processedIdempotencyTokens.get(token);
  if (existing) {
    if (existing.status === 'PENDING') {
      return {
        success: false,
        reason: 'Permintaan transaksi sedang diproses, mohon tunggu sebentar.',
      };
    }
    if (existing.status === 'COMMITTED') {
      return {
        success: false,
        reason: 'Permintaan ini telah berhasil diproses sebelumnya (Idempotent lock active).',
      };
    }
  }

  processedIdempotencyTokens.set(token, {
    timestamp: now,
    status: 'PENDING',
  });
  return { success: true };
};

const commitIdempotencyLock = (token: string, result?: unknown): void => {
  if (!token) return;
  const existing = processedIdempotencyTokens.get(token);
  if (existing) {
    existing.status = 'COMMITTED';
    existing.result = result;
  } else {
    processedIdempotencyTokens.set(token, {
      timestamp: Date.now(),
      status: 'COMMITTED',
      result,
    });
  }
};

const releaseIdempotencyLock = (token: string): void => {
  if (!token) return;
  const existing = processedIdempotencyTokens.get(token);
  if (existing) {
    existing.status = 'ROLLED_BACK';
  } else {
    processedIdempotencyTokens.delete(token);
  }
};

export interface DbTransactionResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  idempotentBlocked?: boolean;
}

export interface DbTransactionOptions {
  idempotencyKey?: string;
  onRollback?: () => void;
}

const prepareTransaction = <T>(
  actionName: string,
  options?: DbTransactionOptions
): { blocked?: DbTransactionResult<T>; token?: string } => {
  const token = options?.idempotencyKey;
  if (!token) return {};

  const lock = acquireIdempotencyLock(token);
  if (!lock.success) {
    console.warn(`[DB Transaction] Idempotency blocked for "${actionName}": ${lock.reason}`);
    return {
      blocked: {
        success: false,
        error: lock.reason || 'Operasi duplikat diblokir oleh sistem idempotency.',
        idempotentBlocked: true,
      },
    };
  }
  return { token };
};

const handleTransactionFailure = <T>(
  actionName: string,
  err: unknown,
  token?: string,
  onRollback?: () => void
): DbTransactionResult<T> => {
  if (token) {
    releaseIdempotencyLock(token);
  }

  if (onRollback) {
    try {
      onRollback();
    } catch (rollbackErr) {
      console.error(`[DB Transaction] Rollback handler failed for "${actionName}":`, rollbackErr);
    }
  }

  const errorMessage =
    err instanceof Error
      ? err.message
      : `Terjadi kegagalan transaksi pada proses "${actionName}".`;

  console.error(`[DB Transaction Error] ${actionName}:`, err);

  return {
    success: false,
    error: errorMessage,
  };
};

export const executeDbTransaction = <T>(
  actionName: string,
  operation: () => T,
  options?: DbTransactionOptions
): DbTransactionResult<T> => {
  const { blocked, token } = prepareTransaction<T>(actionName, options);
  if (blocked) return blocked;

  try {
    const result = operation();
    if (token) commitIdempotencyLock(token, result);
    return { success: true, data: result };
  } catch (err: unknown) {
    return handleTransactionFailure<T>(actionName, err, token, options?.onRollback);
  }
};

export const executeAsyncDbTransaction = async <T>(
  actionName: string,
  operation: () => Promise<T>,
  options?: DbTransactionOptions
): Promise<DbTransactionResult<T>> => {
  const { blocked, token } = prepareTransaction<T>(actionName, options);
  if (blocked) return blocked;

  try {
    const result = await operation();
    if (token) commitIdempotencyLock(token, result);
    return { success: true, data: result };
  } catch (err: unknown) {
    return handleTransactionFailure<T>(actionName, err, token, options?.onRollback);
  }
};

export const getClientDetails = () => {
  const ua = navigator.userAgent;
  let browser = 'Unknown Browser';

  if (ua.includes('Firefox')) {
    browser = 'Mozilla Firefox';
  } else if (ua.includes('SamsungBrowser')) {
    browser = 'Samsung Internet';
  } else if (ua.includes('Opera') || ua.includes('OPR')) {
    browser = 'Opera';
  } else if (ua.includes('Trident')) {
    browser = 'Internet Explorer';
  } else if (ua.includes('Edge') || ua.includes('Edg')) {
    browser = 'Microsoft Edge';
  } else if (ua.includes('Chrome')) {
    browser = 'Google Chrome';
  } else if (ua.includes('Safari')) {
    browser = 'Apple Safari';
  }

  const ip = '192.168.1.' + Math.floor(10 + Math.random() * 89);

  return {
    browser,
    userAgent: ua,
    ip,
  };
};
