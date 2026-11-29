const { test } = require('node:test');
const assert = require('node:assert');
const CsvFile = require('../../src/utils/CsvFile');

test('parse: splits rows and fields', () => {
  assert.deepStrictEqual(CsvFile.parse('a,b,c\n1,2,3'), [
    ['a', 'b', 'c'],
    ['1', '2', '3'],
  ]);
});

test('parse: a quoted field may contain a comma, a quote and a new line', () => {
  const rows = CsvFile.parse('"Hello, world","She said ""hi""","line1\nline2"');
  assert.deepStrictEqual(rows, [['Hello, world', 'She said "hi"', 'line1\nline2']]);
});

test('parse: understands Windows line endings, a BOM and empty lines', () => {
  const rows = CsvFile.parse('﻿a,b\r\n\r\n1,2\r\n');
  assert.deepStrictEqual(rows, [
    ['a', 'b'],
    ['1', '2'],
  ]);
});

test('parseWithHeader: lower-cases the column names and trims the values', () => {
  const { header, records } = CsvFile.parseWithHeader('Question, Correct \n What? , A ');
  assert.deepStrictEqual(header, ['question', 'correct']);
  assert.deepStrictEqual(records, [{ question: 'What?', correct: 'A' }]);
});

test('parseWithHeader: a short row gets empty strings for the missing columns', () => {
  const { records } = CsvFile.parseWithHeader('a,b,c\n1');
  assert.deepStrictEqual(records, [{ a: '1', b: '', c: '' }]);
});

test('parseWithHeader: empty text gives no header and no records', () => {
  assert.deepStrictEqual(CsvFile.parseWithHeader(''), { header: [], records: [] });
});

test('escapeField: quotes fields that need it', () => {
  assert.strictEqual(CsvFile.escapeField('plain'), 'plain');
  assert.strictEqual(CsvFile.escapeField('a,b'), '"a,b"');
  assert.strictEqual(CsvFile.escapeField('say "x"'), '"say ""x"""');
  assert.strictEqual(CsvFile.escapeField(null), '');
});

test('escapeField: blocks CSV (formula) injection but keeps real negative numbers', () => {
  assert.strictEqual(CsvFile.escapeField('=SUM(A1:A9)'), "'=SUM(A1:A9)");
  assert.strictEqual(CsvFile.escapeField('@cmd'), "'@cmd");
  assert.strictEqual(CsvFile.escapeField('-5'), '-5');
});

test('stringify then parse gives the same data back', () => {
  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'note', label: 'Note' },
  ];
  const rows = [{ name: 'Asha', note: 'likes "quotes", commas' }];
  const parsed = CsvFile.parse(CsvFile.stringify(columns, rows));
  assert.deepStrictEqual(parsed, [
    ['Name', 'Note'],
    ['Asha', 'likes "quotes", commas'],
  ]);
});
