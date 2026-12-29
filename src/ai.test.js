import test from 'node:test';
import assert from 'node:assert/strict';
import { askAi, cleanBaseUrl, describeData, listModels, pickModel } from './ai.js';
import { createTransaction } from './domain.js';
import { emptyData } from './persistence.js';

const config = { baseUrl: 'https://ai.example/v1', key: 'secret-key', model: 'm1', shareNames: false };
const reply = (body, status = 200) => async () => ({ ok: status < 400, status, json: async () => body });
const sample = () => ({ ...emptyData(), settings: { ...emptyData().settings, displayName: 'Shiva' }, transactions: [createTransaction({ amount: 300, type: 'debit', merchant: 'Asha Verma', categoryId: 'cat-01' })] });

test('names are shared only when allowed, and the user\'s own name never is', () => {
  const hidden = JSON.stringify(describeData(sample(), false));
  assert.ok(!hidden.includes('Asha') && !hidden.includes('Shiva'));
  const shared = JSON.stringify(describeData(sample(), true));
  assert.ok(shared.includes('Asha') && !shared.includes('Shiva'));
});

test('a question sends the data to the chosen model and returns its answer', async () => {
  let sent;
  const answer = await askAi(config, sample(), 'Where did I spend?', async (url, options) => { sent = { url, options }; return reply({ choices: [{ message: { content: ' Food: 300 ' } }] })(); });
  assert.equal(answer, 'Food: 300');
  assert.equal(sent.url, 'https://ai.example/v1/chat/completions');
  assert.equal(sent.options.headers.Authorization, 'Bearer secret-key');
  assert.ok(!sent.options.body.includes('secret-key'));
});

test('models are cleaned, filtered and preselected', async () => {
  const models = await listModels(config, reply({ data: [{ id: 'models/gemini-embedding-2' }, { id: 'models/gemini-3.8-flash' }, { id: 'models/gemini-helium' }, { id: 'models/gemini-3.8-flash-tts' }] }));
  assert.deepEqual(models, ['gemini-3.8-flash', 'gemini-helium']);
  assert.equal(pickModel('gemini', models), 'gemini-helium');
  assert.equal(pickModel('custom', models), '');
});

test('failures become clear messages', async () => {
  await assert.rejects(listModels(config, reply({}, 401)), /didn't accept this key/);
  await assert.rejects(askAi(config, sample(), 'Hi', reply({}, 429)), /usage limit/);
  await assert.rejects(askAi(config, sample(), 'Hi', async () => { throw new TypeError('failed'); }), /internet connection/);
  await assert.rejects(askAi(config, sample(), 'Hi', reply({ choices: [] })), /empty answer/);
});

test('custom addresses must be secure', () => {
  assert.equal(cleanBaseUrl(' https://ai.example/v1/ '), 'https://ai.example/v1');
  for (const value of ['http://ai.example/v1', 'ai.example', 'https://user:pass@ai.example', '']) assert.throws(() => cleanBaseUrl(value));
});
