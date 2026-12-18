import { expect, test } from 'vitest';
import { clearTap, keepIfValid, rowKey, tapRow, twoTapStart } from '../../src/render/ui/twoTap';

test('first tap selects, second tap on the same row confirms', () => {
  const a = rowKey(7, 0, 1);
  const first = tapRow(twoTapStart(), a);
  expect(first.action).toBe('select');
  expect(first.state.selected).toBe(a);
  const second = tapRow(first.state, a);
  expect(second.action).toBe('confirm');
  expect(second.state.selected).toBeNull();
});

test('tapping another row moves the selection instead of buying', () => {
  const first = tapRow(twoTapStart(), rowKey(7, 0, 1));
  const other = tapRow(first.state, rowKey(7, 1, 1));
  expect(other.action).toBe('select');
  expect(other.state.selected).toBe(rowKey(7, 1, 1));
});

test('a new tier after a buy is a different row, so it needs a fresh select', () => {
  expect(tapRow({ selected: rowKey(7, 0, 1) }, rowKey(7, 0, 2)).action).toBe('select');
});

test('clearing and validity checks drop the selection', () => {
  expect(clearTap().selected).toBeNull();
  expect(keepIfValid({ selected: 'x' }, ['y']).selected).toBeNull();
  expect(keepIfValid({ selected: 'x' }, ['x']).selected).toBe('x');
  expect(keepIfValid(twoTapStart(), ['x']).selected).toBeNull();
});
