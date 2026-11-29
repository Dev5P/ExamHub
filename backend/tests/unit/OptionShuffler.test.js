const { test } = require('node:test');
const assert = require('node:assert');
const OptionShuffler = require('../../src/utils/OptionShuffler');

test('shuffledOrder always returns each of A, B, C and D exactly once', () => {
  const shuffler = new OptionShuffler();
  for (let i = 0; i < 200; i++) {
    const order = shuffler.shuffledOrder();
    assert.strictEqual(order.length, 4);
    assert.strictEqual(order.split('').sort().join(''), 'ABCD');
  }
});

test('shuffledOrder: with a random function that always returns 0 the result is predictable', () => {
  const shuffler = new OptionShuffler(() => 0);
  assert.strictEqual(shuffler.shuffledOrder(), 'BCDA');
});

test('shuffledOrder: with a random function that always picks the last place the order stays A B C D', () => {
  const shuffler = new OptionShuffler(() => 0.999);
  assert.strictEqual(shuffler.shuffledOrder(), 'ABCD');
});

test('shuffledOrder reaches all 24 possible orders', () => {
  const shuffler = new OptionShuffler();
  const seen = new Set();
  for (let i = 0; i < 5000; i++) seen.add(shuffler.shuffledOrder());
  assert.strictEqual(seen.size, 24);
});

test('toOptions follows the order and keeps each option text with its original letter', () => {
  const row = { option_a: 'apple', option_b: 'banana', option_c: 'cherry', option_d: 'date' };
  assert.deepStrictEqual(OptionShuffler.toOptions(row, 'CADB'), [
    { key: 'C', text: 'cherry' },
    { key: 'A', text: 'apple' },
    { key: 'D', text: 'date' },
    { key: 'B', text: 'banana' },
  ]);
});
