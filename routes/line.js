import crypto from 'node:crypto';
import { Router } from 'express';
import { log } from '../lib/log.js';

const consumeCode = async (code, userId) => {
  const { consumeLinkCode } = await import('../services/linking.js');
  return consumeLinkCode(code, userId);
};

// Answers the sender in chat. Failures here never fail the webhook: the link
// itself is already saved, and LINE must not redeliver because of a reply.
async function respondInChat({ event, kind, linked }) {
  const [{ replyText }, bot, { loadResidentData }] = await Promise.all([
    import('../services/line-messaging.js'),
    import('../services/line-bot.js'),
    import('../services/resident.js'),
  ]);
  const load = () => loadResidentData(event.source.userId).catch((error) => {
    if (error.code === 'NOT_LINKED') return null;
    throw error;
  });
  if (kind === 'link') {
    // A redelivered or repeated code finds the code used but the account linked.
    const data = await load();
    return replyText(event.replyToken, data ? bot.linkedMessage(data.resident.room) : bot.linkFailedMessage);
  }
  const topic = bot.topicOf(event.message.text);
  if (!topic) return undefined;
  const data = await load();
  return replyText(event.replyToken, data ? bot.answer(topic, data) : bot.unlinkedMessage);
}

export function createLineWebhookHandler({
  getSecret = () => process.env.LINE_CHANNEL_SECRET,
  consumeLinkCode = consumeCode,
  respond = respondInChat,
} = {}) {
  return async (req, res) => {
    const secret = getSecret();
    if (typeof secret !== 'string' || !secret.trim()) return res.sendStatus(503);
    if (!Buffer.isBuffer(req.body)) return res.sendStatus(400);
    const signature = req.get('x-line-signature') ?? '';
    if (!/^[A-Za-z0-9+/]{43}=$/.test(signature)) return res.sendStatus(401);
    const actual = Buffer.from(signature, 'base64');
    const expected = crypto.createHmac('sha256', secret).update(req.body).digest();
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected))
      return res.sendStatus(401);

    let payload;
    try {
      payload = JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.sendStatus(400);
    }
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.events))
      return res.sendStatus(400);

    const replies = [];
    try {
      for (const event of payload.events) {
        if (
          event?.type !== 'message' ||
          event.source?.type !== 'user' ||
          typeof event.source.userId !== 'string' ||
          !/^U[0-9a-f]{32}$/i.test(event.source.userId) ||
          event.message?.type !== 'text' ||
          typeof event.message.text !== 'string'
        )
          continue;
        const code = event.message.text.trim().toUpperCase();
        if (/^[A-F0-9]{6}$/.test(code)) {
          const linked = await consumeLinkCode(code, event.source.userId);
          replies.push({ event, kind: 'link', linked });
        } else replies.push({ event, kind: 'text' });
      }
    } catch {
      // Acknowledge only completed processing so LINE can redeliver transient failures.
      return res.sendStatus(503);
    }
    for (const reply of replies) {
      try {
        await respond(reply);
      } catch (error) {
        log('warn', 'LINE chat answer failed', { code: typeof error?.code === 'string' ? error.code : 'UNKNOWN' });
      }
    }
    return res.sendStatus(200);
  };
}

export function createLineRouter(options) {
  const router = Router();
  router.post('/webhook', createLineWebhookHandler(options));
  return router;
}

export default createLineRouter();
