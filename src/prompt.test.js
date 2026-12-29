import test from 'node:test';
import assert from 'node:assert/strict';
import { createTransaction } from './domain.js';
import { emptyData } from './persistence.js';
import { buildPrompt } from './prompt.js';

const sample = () => ({ ...emptyData(), settings: { ...emptyData().settings, displayName: 'Shiva' }, transactions: [createTransaction({ amount: 300, type: 'debit', merchant: 'Asha Verma', categoryId: 'cat-01' })] });

test('the shared text has the question and spending data', () => {
  const text = buildPrompt(sample(), 'Where can I save?', false);
  assert.ok(text.startsWith('Where can I save?'));
  assert.ok(text.includes('Food & Drinks') && text.includes('300'));
});

test('names are shared only when allowed, and the user\'s own name never is', () => {
  const hidden = buildPrompt(sample(), 'Hi', false);
  assert.ok(!hidden.includes('Asha') && !hidden.includes('Shiva'));
  const shared = buildPrompt(sample(), 'Hi', true);
  assert.ok(shared.includes('Asha') && !shared.includes('Shiva'));
});
