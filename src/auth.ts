const MAX_AUTH_AGE_SECONDS = 86400;

export interface VerifiedInitData {
  userId: number;
  firstName?: string;
  username?: string;
  startParam?: string;
}

/**
 * Extracts raw Telegram Mini App initData from X-Telegram-Init-Data
 * or `Authorization: tma <initData>`.
 */
export function extractInitData(headers: Headers): string | null {
  const direct = headers.get('X-Telegram-Init-Data')?.trim();
  if (direct) {
    return direct;
  }

  const auth = headers.get('Authorization')?.trim();
  if (!auth) {
    return null;
  }

  const match = /^tma\s+(.+)$/i.exec(auth);
  return match ? match[1].trim() : null;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Verifies Telegram Mini App `initData` using Web Crypto API (HMAC-SHA256).
 * Returns the verified Telegram `user.id`, or null if missing/invalid/expired.
 */
export async function verifyTelegramInitData(
  rawInitData: string | null,
  botToken: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<VerifiedInitData | null> {
  if (!rawInitData || !botToken) {
    return null;
  }

  const params = new URLSearchParams(rawInitData);
  const hashHex = params.get('hash');
  if (!hashHex) {
    return null;
  }

  const expectedHash = hexToBytes(hashHex);
  if (!expectedHash) {
    return null;
  }

  const authDateRaw = params.get('auth_date');
  const authDate = Number(authDateRaw);
  if (!Number.isInteger(authDate) || authDate <= 0) {
    return null;
  }
  if (nowSeconds - authDate > MAX_AUTH_AGE_SECONDS) {
    return null;
  }

  const pairs: Array<[string, string]> = [];
  for (const [key, value] of params.entries()) {
    if (key !== 'hash') {
      pairs.push([key, value]);
    }
  }
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = pairs.map(([k, v]) => `${k}=${v}`).join('\n');

  const encoder = new TextEncoder();
  const webAppKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const secretKeyBytes = await crypto.subtle.sign('HMAC', webAppKey, encoder.encode(botToken));
  const secretKey = await crypto.subtle.importKey(
    'raw',
    secretKeyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const computedBuffer = await crypto.subtle.sign(
    'HMAC',
    secretKey,
    encoder.encode(dataCheckString)
  );
  const computedBytes = new Uint8Array(computedBuffer);

  if (!constantTimeEqual(computedBytes, expectedHash)) {
    return null;
  }

  const userRaw = params.get('user');
  if (!userRaw) {
    return null;
  }

  try {
    const parsed = JSON.parse(userRaw) as {
      id?: unknown;
      first_name?: unknown;
      username?: unknown;
    };
    if (typeof parsed.id !== 'number' || !Number.isSafeInteger(parsed.id) || parsed.id <= 0) {
      return null;
    }
    const result: VerifiedInitData = { userId: parsed.id };
    if (typeof parsed.first_name === 'string' && parsed.first_name.trim()) {
      result.firstName = parsed.first_name.trim();
    }
    if (typeof parsed.username === 'string' && parsed.username.trim()) {
      result.username = parsed.username.trim();
    }
    const startParam = params.get('start_param')?.trim();
    if (startParam) {
      result.startParam = startParam;
    }
    return result;
  } catch {
    return null;
  }
}
