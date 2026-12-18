/**
 * Two-tap buying for a child: the first tap on a row only selects it (and the game speaks it),
 * the second tap on the same selected row buys. A row key names the row AND what it would buy
 * (friend, path, next tier), so a buy or another friend clears the selection by itself.
 */
export interface TwoTapState {
  selected: string | null;
}

export type TwoTapAction = 'select' | 'confirm';

export function twoTapStart(): TwoTapState {
  return { selected: null };
}

export function rowKey(towerUid: number, path: number, nextTier: number): string {
  return `${towerUid}:${path}:${nextTier}`;
}

/** Tap a row. A new row is selected; the already selected row is confirmed (and the selection ends). */
export function tapRow(state: TwoTapState, key: string): { state: TwoTapState; action: TwoTapAction } {
  if (state.selected === key) return { state: { selected: null }, action: 'confirm' };
  return { state: { selected: key }, action: 'select' };
}

/** A tap anywhere else (or the panel closing) drops the selection. */
export function clearTap(): TwoTapState {
  return { selected: null };
}

/** After the world changed (a buy, another friend), keep the selection only if its row still exists. */
export function keepIfValid(state: TwoTapState, validKeys: readonly string[]): TwoTapState {
  return state.selected !== null && validKeys.includes(state.selected) ? state : { selected: null };
}
