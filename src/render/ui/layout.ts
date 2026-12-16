/** Boxes from GAME_SPEC.md section 4.3, in world units. */
export interface HudBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const SEEDS_BOX: HudBox = { x: 20, y: 15, w: 290, h: 80 };
export const HEARTS_BOX: HudBox = { x: 330, y: 15, w: 290, h: 80 };
export const ROUND_BOX: HudBox = { x: 1366, y: 10, w: 124, h: 90 };
export const PAUSE_BOX: HudBox = { x: 1490, y: 0, w: 110, h: 110 };
export const PLAY_BOX: HudBox = { x: 1380, y: 995, w: 200, h: 190 };
export const CONFIRM_SIZE = 110;
export const BACK_BOX: HudBox = { x: 1365, y: 125, w: 230, h: 110 };
export const PANEL_HEADER: HudBox = { x: 1365, y: 240, w: 230, h: 110 };
export const TARGET_BOX: HudBox = { x: 1365, y: 355, w: 230, h: 110 };
export const SELL_BOX: HudBox = { x: 1365, y: 845, w: 230, h: 110 };

export function upgradeBox(index: number): HudBox {
  return { x: 1365, y: 470 + 125 * index, w: 230, h: 120 };
}

export function shopCardBox(index: number): HudBox {
  return { x: 1378, y: 118 + 172 * index, w: 212, h: 164 };
}

/** Buttons a player can tap. Counters are not buttons. */
export function interactiveBoxes(): HudBox[] {
  return [
    PAUSE_BOX,
    PLAY_BOX,
    shopCardBox(0),
    shopCardBox(1),
    shopCardBox(2),
    shopCardBox(3),
    shopCardBox(4),
    { x: 0, y: 0, w: CONFIRM_SIZE, h: CONFIRM_SIZE },
    BACK_BOX,
    TARGET_BOX,
    SELL_BOX,
    upgradeBox(0),
    upgradeBox(1),
    upgradeBox(2),
  ];
}
