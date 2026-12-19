import type { MapDef, Point } from '../../data/schema';
import { bake } from '../../sim/path';
import type { ViewRect } from '../view/viewport';
import { SAFE_CENTER } from '../view/viewport';
import type { Rect } from './place';

/** The Daily Surprise card on the map screen: a wrapped present under the grid. World units; no Phaser. */
export const DAILY_CARD = { w: 560, h: 190 };
/** Gap kept between the card's bottom and the screen's bottom. */
const BOTTOM_GAP = 56;

/** Where the card sits: centered, low on the screen, clear of the map grid above it and the Back button beside it. */
export function dailyCardRect(view: ViewRect): Rect {
  return { x: SAFE_CENTER.x - DAILY_CARD.w / 2, y: view.bottom - BOTTOM_GAP - DAILY_CARD.h, w: DAILY_CARD.w, h: DAILY_CARD.h };
}

export interface CardParts {
  /** Little picture of today's map, and the round slot where the day's sticker goes. Relative to the card's top-left. */
  thumb: Rect;
  slot: { x: number; y: number; size: number };
}

export function dailyCardParts(): CardParts {
  const pad = 16;
  const thumbH = DAILY_CARD.h - pad * 2;
  const thumbW = Math.round(thumbH * 1.3);
  const size = DAILY_CARD.h - pad * 2 - 6;
  return {
    thumb: { x: pad + 6, y: pad, w: thumbW, h: thumbH },
    slot: { x: DAILY_CARD.w - pad - 6 - size / 2 - 14, y: DAILY_CARD.h / 2, size },
  };
}

export interface Thumb {
  /** Each road as points inside the box. */
  roads: Point[][];
  blockers: { kind: 'tree' | 'rock' | 'pond'; x: number; y: number; w: number; h: number }[];
  house: Point;
  /** Road width in the box. */
  roadWidth: number;
}

/** A map drawn small: its play area fitted into the box (relative to the box's top-left). Pure. */
export function mapThumb(map: MapDef, box: Rect, step = 20): Thumb {
  const area = map.playArea;
  const scale = Math.min(box.w / area.width, box.h / area.height);
  const ox = (box.w - area.width * scale) / 2;
  const oy = (box.h - area.height * scale) / 2;
  const at = (x: number, y: number): Point => [ox + (x - area.x) * scale, oy + (y - area.y) * scale];
  const clip = (p: Point): Point => [Math.min(box.w, Math.max(0, p[0])), Math.min(box.h, Math.max(0, p[1]))];
  const roads = map.paths.map((path) => {
    const road = bake(path.points, path.tension);
    const points: Point[] = [];
    for (let d = 0; d < road.length; d += step) {
      const p = road.pointAt(d);
      points.push(clip(at(p[0], p[1])));
    }
    const last = road.pointAt(road.length);
    points.push(clip(at(last[0], last[1])));
    return points;
  });
  const blockers = map.blockers.map((blocker) => {
    const xs = blocker.polygon.map((p) => p[0]);
    const ys = blocker.polygon.map((p) => p[1]);
    const [x, y] = at(Math.min(...xs), Math.min(...ys));
    return { kind: blocker.kind, x, y, w: (Math.max(...xs) - Math.min(...xs)) * scale, h: (Math.max(...ys) - Math.min(...ys)) * scale };
  });
  const end = roads[0]![roads[0]!.length - 1]!;
  return { roads, blockers, house: end, roadWidth: Math.max(4, map.trackWidth * scale) };
}
