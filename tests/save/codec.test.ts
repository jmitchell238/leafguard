import { expect, test } from 'vitest';
import { BLOB_PREFIX, checksum, decodeBlob, encodeBlob } from '../../src/save/codec';

test('an encoded blob is LG1: + base64 + . + checksum and round-trips', () => {
  const value = { a: 1, list: [1, 2, 3], nested: { ok: true } };
  const blob = encodeBlob(value);
  expect(blob.startsWith(BLOB_PREFIX)).toBe(true);
  expect(blob).toMatch(/^LG1:[A-Za-z0-9+/=]+\.[0-9a-f]{8}$/);
  expect(decodeBlob(blob)).toEqual({ ok: true, value, encoded: true });
});

test('unicode and emoji survive (utf-8, not raw btoa)', () => {
  const value = { name: 'Zoë 子供 🐿️ naïve', arr: ['日本語', '🌰'] };
  expect(decodeBlob(encodeBlob(value))).toEqual({ ok: true, value, encoded: true });
});

test('a big blob survives', () => {
  const value = { text: 'x'.repeat(300_000) };
  expect(decodeBlob(encodeBlob(value))).toMatchObject({ ok: true });
});

test('a changed checksum, changed body, bad base64 and bad JSON are all refused', () => {
  const blob = encodeBlob({ a: 1 });
  const dot = blob.lastIndexOf('.');
  const wrongSum = `${blob.slice(0, dot)}.${checksum('other')}`;
  expect(decodeBlob(wrongSum)).toMatchObject({ ok: false, reason: 'checksum mismatch' });
  const body = encodeBlob({ a: 2 }).slice(BLOB_PREFIX.length, encodeBlob({ a: 2 }).lastIndexOf('.'));
  expect(decodeBlob(`${BLOB_PREFIX}${body}${blob.slice(dot)}`)).toMatchObject({ ok: false });
  expect(decodeBlob(`${BLOB_PREFIX}!!!.00000000`)).toMatchObject({ ok: false });
  expect(decodeBlob(`${BLOB_PREFIX}${btoa('{nope')}.${checksum('{nope')}`)).toMatchObject({ ok: false });
  expect(decodeBlob('LG1:nodot')).toMatchObject({ ok: false });
  expect(decodeBlob('plain text')).toMatchObject({ ok: false });
  expect(decodeBlob(5)).toMatchObject({ ok: false });
});

test('missing is fine, and a plain object is accepted as the older form', () => {
  expect(decodeBlob(undefined)).toEqual({ ok: true, value: undefined, encoded: false });
  expect(decodeBlob(null)).toEqual({ ok: true, value: undefined, encoded: false });
  expect(decodeBlob({ a: 1 })).toEqual({ ok: true, value: { a: 1 }, encoded: false });
});
