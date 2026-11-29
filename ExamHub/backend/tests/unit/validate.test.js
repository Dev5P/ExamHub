const { test } = require('node:test');
const assert = require('node:assert');
const v = require('../../src/utils/validate');

test('validateName: 2 to 50 characters', () => {
  assert.notStrictEqual(v.validateName('A'), null);
  assert.strictEqual(v.validateName('Al'), null);
  assert.strictEqual(v.validateName('x'.repeat(50)), null);
  assert.notStrictEqual(v.validateName('x'.repeat(51)), null);
  assert.notStrictEqual(v.validateName(42), null);
});

test('validateEmail', () => {
  assert.strictEqual(v.validateEmail('a@b.co'), null);
  assert.notStrictEqual(v.validateEmail('not-an-email'), null);
  assert.notStrictEqual(v.validateEmail('a@b'), null);
});

test('validatePassword: 8 to 64 characters with a letter and a digit', () => {
  assert.notStrictEqual(v.validatePassword('Abcde12'), null); // 7 characters
  assert.strictEqual(v.validatePassword('Abcdef12'), null); // 8 characters
  assert.notStrictEqual(v.validatePassword('abcdefgh'), null); // no digit
  assert.notStrictEqual(v.validatePassword('12345678'), null); // no letter
  assert.notStrictEqual(v.validatePassword('A1' + 'x'.repeat(63)), null); // 65 characters
});

test('validateIntInRange: boundaries', () => {
  assert.strictEqual(v.validateIntInRange(1, 1, 180, 'N'), null);
  assert.strictEqual(v.validateIntInRange('180', 1, 180, 'N'), null);
  assert.notStrictEqual(v.validateIntInRange(0, 1, 180, 'N'), null);
  assert.notStrictEqual(v.validateIntInRange(181, 1, 180, 'N'), null);
  assert.notStrictEqual(v.validateIntInRange(1.5, 1, 180, 'N'), null);
  assert.notStrictEqual(v.validateIntInRange('', 1, 180, 'N'), null);
});

test('validateQuestion', () => {
  const good = {
    subject_id: 1,
    question_text: 'What is 2 + 2?',
    option_a: '3',
    option_b: '4',
    option_c: '5',
    option_d: '6',
    correct_option: 'B',
    difficulty: 'EASY',
  };
  assert.strictEqual(v.validateQuestion(good), null);
  assert.notStrictEqual(v.validateQuestion({ ...good, correct_option: 'E' }), null);
  assert.notStrictEqual(v.validateQuestion({ ...good, difficulty: 'IMPOSSIBLE' }), null);
  assert.notStrictEqual(v.validateQuestion({ ...good, option_c: '   ' }), null);
});
