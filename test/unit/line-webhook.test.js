import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createLineWebhookHandler } from '../../routes/line.js';

const secret = 'webhook-unit-test-secret';
const userId = `U${'a'.repeat(32)}`;
const message = (overrides = {}) => ({
  type: 'message',
  source: { type: 'user', userId },
  message: { type: 'text', text: ' abc123 ' },
  ...overrides,
});
const sign = (body, key = secret) => crypto.createHmac('sha256', key).update(body).digest('base64');

function request(body, signature = sign(body)) {
  return { body, get: (name) => (name === 'x-line-signature' ? signature : undefined) };
}
function response() {
  return {
    statuses: [],
    sendStatus(status) {
      this.statuses.push(status);
      return this;
    },
  };
}
async function invoke({
  payload = { events: [] },
  raw,
  signature,
  configuredSecret = secret,
} = {}) {
  const calls = [];
  const body = raw ?? Buffer.from(JSON.stringify(payload));
  const handler = createLineWebhookHandler({
    getSecret: () => configuredSecret,
    consumeLinkCode: async (...args) => calls.push(args),
    respond: async () => {},
  });
  const res = response();
  await handler(request(body, signature ?? sign(body)), res);
  return { calls, statuses: res.statuses };
}

test('webhook fails closed without a configured secret, even with a matching empty-key signature', async () => {
  const raw = Buffer.from(JSON.stringify({ events: [message()] }));
  for (const configuredSecret of ['', '   ', undefined]) {
    const handler = createLineWebhookHandler({
      getSecret: () => configuredSecret,
      consumeLinkCode: async () => assert.fail('No binding without a secret'),
    });
    const res = response();
    await handler(request(raw, sign(raw, '')), res);
    assert.deepEqual(res.statuses, [503]);
  }
});

test('webhook rejects absent, altered, malformed and multibyte signatures before binding', async () => {
  for (const signature of ['', 'bad', 'é'.repeat(44), `${'A'.repeat(43)}=`, 'A'.repeat(44)]) {
    const result = await invoke({ payload: { events: [message()] }, signature });
    assert.deepEqual(result.statuses, [401]);
    assert.deepEqual(result.calls, []);
  }
  const raw = Buffer.from(JSON.stringify({ events: [message()] }));
  const result = await invoke({ raw, signature: sign(Buffer.from('{}')) });
  assert.deepEqual(result.statuses, [401]);
  assert.deepEqual(result.calls, []);
});

test('webhook requires the signed raw body and a JSON events array', async () => {
  const handler = createLineWebhookHandler({ getSecret: () => secret });
  const res = response();
  await handler({ body: { events: [] }, get: () => '' }, res);
  assert.deepEqual(res.statuses, [400]);
  for (const raw of [
    Buffer.from('{'),
    Buffer.from('null'),
    Buffer.from('{}'),
    Buffer.from('{"events":{}}'),
  ]) {
    const result = await invoke({ raw });
    assert.deepEqual(result.statuses, [400]);
    assert.deepEqual(result.calls, []);
  }
});

test('webhook accepts console verification and only binds six-character codes from direct text messages', async () => {
  assert.deepEqual(await invoke(), { calls: [], statuses: [200] });
  const events = [
    null,
    message({ type: 'follow' }),
    message({ source: { type: 'group', userId, groupId: 'group-example' } }),
    message({ source: { type: 'room', userId, roomId: 'room-example' } }),
    message({ source: { type: 'user', userId: 'invalid' } }),
    message({ source: { type: 'user' } }),
    message({ message: { type: 'image', text: 'ABC123' } }),
    message({ message: { type: 'text', text: 123456 } }),
    message({ message: { type: 'text', text: 'ดูบิลเดือนนี้' } }),
    message({ message: { type: 'text', text: 'ABC123 extra' } }),
    message(),
  ];
  assert.deepEqual(await invoke({ payload: { events } }), {
    calls: [['ABC123', userId]],
    statuses: [200],
  });
});

test('webhook acknowledges only after binding completes and handles redelivery of consumed codes', async () => {
  let complete;
  const pending = new Promise((resolve) => {
    complete = resolve;
  });
  const handler = createLineWebhookHandler({
    getSecret: () => secret,
    consumeLinkCode: async () => pending,
    respond: async () => {},
  });
  const res = response();
  const body = Buffer.from(JSON.stringify({ events: [message()] }));
  const handling = handler(request(body), res);
  await Promise.resolve();
  assert.deepEqual(res.statuses, []);
  complete(true);
  await handling;
  assert.deepEqual(res.statuses, [200]);

  const retryHandler = createLineWebhookHandler({
    getSecret: () => secret,
    consumeLinkCode: async () => false,
    respond: async () => {},
  });
  const retried = response();
  await retryHandler(request(body), retried);
  assert.deepEqual(retried.statuses, [200]);
});

test('webhook returns a retryable error, never a success, when persistence fails', async () => {
  const handler = createLineWebhookHandler({
    getSecret: () => secret,
    consumeLinkCode: async () => {
      throw new Error('Database unavailable with private details');
    },
  });
  const res = response();
  const body = Buffer.from(JSON.stringify({ events: [message()] }));
  await handler(request(body), res);
  assert.deepEqual(res.statuses, [503]);
});

test('webhook answers link codes and chat keywords after saving, and a failed answer still acknowledges', async () => {
  const answered = [];
  const handler = createLineWebhookHandler({
    getSecret: () => secret,
    consumeLinkCode: async () => true,
    respond: async ({ kind, linked, event }) => {
      answered.push([kind, linked, event.message.text]);
      if (event.message.text === 'บิล') throw new Error('LINE unavailable');
    },
  });
  const res = response();
  const events = [message(), message({ message: { type: 'text', text: 'บิล' } })];
  await handler(request(Buffer.from(JSON.stringify({ events }))), res);
  assert.deepEqual(res.statuses, [200]);
  assert.deepEqual(answered, [
    ['link', true, ' abc123 '],
    ['text', undefined, 'บิล'],
  ]);
});
