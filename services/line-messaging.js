import crypto from 'node:crypto';
import { log } from '../lib/log.js';

// Thin client for the LINE Messaging API. Without a channel access token every
// call is skipped, so local development and tests never reach LINE.
const token = () => process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
export const lineMessagingEnabled = () => Boolean(token());

const textMessages = (texts) =>
  (Array.isArray(texts) ? texts : [texts])
    .filter(Boolean)
    .slice(0, 5)
    .map((text) => ({ type: 'text', text: String(text).slice(0, 5000) }));

// LINE requires a UUID retry key; derive it from our own idempotency key so a
// retried push for the same notification is never delivered twice.
export const retryKeyFor = (key) => {
  const hex = crypto.createHash('sha256').update(String(key)).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

async function call(path, body, headers = {}) {
  const response = await fetch(`https://api.line.me/v2/bot/message/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  // 409 on a push means LINE already accepted this retry key: treat as delivered.
  if (response.ok || (path === 'push' && response.status === 409)) return { sent: true };
  const detail = await response.text().catch(() => '');
  const error = new Error(`LINE ${path} failed with ${response.status}`);
  error.status = response.status;
  error.detail = detail.slice(0, 300);
  throw error;
}

export async function replyText(replyToken, texts) {
  if (!token()) {
    // A deployed webhook without a token looks healthy to LINE but never answers.
    if (process.env.NODE_ENV === 'production') log('warn', 'LINE reply skipped: LINE_CHANNEL_ACCESS_TOKEN is not set');
    return { sent: false, skipped: true };
  }
  if (typeof replyToken !== 'string' || !replyToken) return { sent: false, skipped: true };
  try {
    return await call('reply', { replyToken, messages: textMessages(texts) });
  } catch (error) {
    // A reply token expires quickly and cannot be retried; log and move on.
    log('warn', 'LINE reply failed', { status: error.status ?? 'NETWORK' });
    return { sent: false, error };
  }
}

export async function pushText(to, texts, idempotencyKey) {
  if (!token()) return { sent: false, skipped: true };
  const headers = idempotencyKey ? { 'X-Line-Retry-Key': retryKeyFor(idempotencyKey) } : {};
  return call('push', { to, messages: textMessages(texts) }, headers);
}
