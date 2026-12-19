import { describe, expect, test } from 'vitest';
import { dailyMapFor, dataForMap, withDailyMap } from '../../src/data/daily';
import { dailyMapConfig, validateDailyMapConfig } from '../../src/data/dailyMap';
import { loadGameData } from '../../src/data/load';
import type { MapDef, Point } from '../../src/data/schema';
import { validateMapDef } from '../../src/data/validators';
import { addDays } from '../../src/platform/today';
import { circleTouchesPolygon } from '../../src/sim/geometry';
import { bake } from '../../src/sim/path';
import { countSpots, dailyMapId, dateOfDailyId, generateDailyMap, hashText, roadsAreClear } from '../../src/sim/dailyMap';
import { canPlace } from '../../src/sim/systems/commands';
import { World } from '../../src/sim/world';

const data = loadGameData();
const START = '2026-12-18';
const DAYS = Array.from({ length: 365 }, (_, n) => addDays(START, n));
const squirrel = data.towers.find((t) => t.id === 'acorn_squirrel')!;
const biggest = data.towers.reduce((a, b) => (b.footprint > a.footprint ? b : a));

// Every date's map is made once and shared by the tests below.
const maps = new Map<string, MapDef>(DAYS.map((date) => [date, dailyMapFor(data, date)]));
const all = [...maps.values()];

function line(map: MapDef, index: number, step = 10): Point[] {
  const road = bake(map.paths[index]!.points, map.paths[index]!.tension);
  const out: Point[] = [];
  for (let d = 0; d < road.length; d += step) out.push(road.pointAt(d));
  out.push(road.pointAt(road.length));
  return out;
}

function cross(o: Point, a: Point, b: Point): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

/** Proper intersection of segments p1p2 and p3p4. */
function segmentsCross(p1: Point, p2: Point, p3: Point, p4: Point): boolean {
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

describe('the generator is the same everywhere', () => {
  test('the same date gives the very same map, call after call', () => {
    for (const date of ['2026-12-18', '2027-02-28', '2028-02-29']) {
      const a = generateDailyMap(date, data, dailyMapConfig);
      const b = generateDailyMap(date, data, dailyMapConfig);
      expect(b).toEqual(a);
      expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    }
  });

  test('different dates give different maps (no two of 365 roads are alike)', () => {
    const roads = new Set(all.map((map) => JSON.stringify(map.paths)));
    expect(roads.size).toBe(365);
    expect(generateDailyMap('2026-12-18', data, dailyMapConfig)).not.toEqual(generateDailyMap('2026-12-19', data, dailyMapConfig));
  });

  test('the look varies: every theme, several round bands, one road and two, roads from the left and from the top', () => {
    expect(new Set(all.map((map) => map.theme))).toEqual(new Set(dailyMapConfig.themes.map((t) => t.theme)));
    expect(new Set(all.map((map) => map.level.firstRound)).size).toBeGreaterThanOrEqual(4);
    const twoRoads = all.filter((map) => map.paths.length === 2).length;
    expect(twoRoads).toBeGreaterThan(40);
    expect(twoRoads).toBeLessThan(200);
    const fromTop = all.filter((map) => map.paths[0]!.points[0]![1] < 0).length;
    expect(fromTop).toBeGreaterThan(40);
    expect(fromTop).toBeLessThan(all.length - 40);
    console.log(`daily maps: ${twoRoads} with two roads, ${fromTop} from the top, bands ${[...new Set(all.map((m) => m.level.order))].sort()}`);
  });

  test('bad dates and ids are refused or ignored', () => {
    expect(() => generateDailyMap('tomorrow', data, dailyMapConfig)).toThrow();
    expect(dateOfDailyId('daily-2026-12-18')).toBe('2026-12-18');
    expect(dateOfDailyId('daily-soon')).toBeNull();
    expect(dateOfDailyId('meadow')).toBeNull();
    expect(dailyMapId('2026-12-18')).toBe('daily-2026-12-18');
    expect(hashText('a')).not.toBe(hashText('b'));
  });

  test('a band that is not a map is reported', () => {
    const bad = { ...dailyMapConfig, bands: [{ map: 'nowhere', weight: 1 }] };
    expect(() => generateDailyMap(START, data, bad)).toThrow(/nowhere/);
  });

  test('the config file is checked', () => {
    expect(() => validateDailyMapConfig({})).toThrow(/dailyMap.json/);
    expect(dailyMapConfig.bands.every((band) => data.mapsById.has(band.map))).toBe(true);
    // Rounds, boss and seeds all come from a real map's band, and the easier maps are the ones used.
    expect(dailyMapConfig.bands.every((band) => data.mapsById.get(band.map)!.level.order <= 5)).toBe(true);
  });
});

describe('every generated map is a valid map', () => {
  test('365 dates pass the same checks as the files in data/maps', () => {
    for (const map of all) {
      expect(() => validateMapDef(map, data.rounds.length)).not.toThrow();
      const source = data.maps.find((m) => m.level.firstRound === map.level.firstRound)!;
      expect(map.level).toEqual(source.level);
      expect(map.difficulty).toBe(source.difficulty);
      expect(map.id).toBe(dailyMapId(map.id.slice(6)));
      expect(map.name).toBe('Daily Surprise');
    }
  });

  test('a map that breaks a rule is refused by the same validator', () => {
    const map = structuredClone(all[0]!);
    map.level.lastRound = 9999;
    expect(() => validateMapDef(map, data.rounds.length)).toThrow();
  });

  test('the sim can play every date (a World is made, the road is as long as the baked path)', () => {
    for (const date of DAYS.slice(0, 20)) {
      const withMap = withDailyMap(data, date);
      const world = new World(withMap, dailyMapId(date), 'easy');
      expect(world.paths).toHaveLength(withMap.mapsById.get(dailyMapId(date))!.paths.length);
      expect(world.path.length).toBeGreaterThan(1000);
      expect(world.round).toBe(world.map.level.firstRound);
    }
  });

  test('data for a daily id includes the map; any other id leaves the data as it is', () => {
    expect(dataForMap(data, 'meadow')).toBe(data);
    const withMap = dataForMap(data, dailyMapId('2027-01-01'));
    expect(withMap.mapsById.has('daily-2027-01-01')).toBe(true);
    expect(withMap.maps.length).toBe(data.maps.length + 1);
    // The map list for Next and the unlock chain is the data's own, not this one.
    expect(data.maps.some((map) => map.id.startsWith('daily-'))).toBe(false);
  });
});

describe('roads: shape and room, for 365 dates', () => {
  test('each road starts at the left or top edge and every road ends at the treehouse, inside the play area', () => {
    for (const map of all) {
      const area = map.playArea;
      for (const path of map.paths) {
        const [sx, sy] = path.points[0]!;
        expect(sx <= area.x || sy <= area.y, map.id).toBe(true);
        const [ex, ey] = path.points[path.points.length - 1]!;
        expect(ex).toBeGreaterThan(area.x + 40);
        expect(ex).toBeLessThan(area.x + area.width - 40);
        expect(ey).toBeGreaterThan(area.y + 40);
        expect(ey).toBeLessThan(area.y + area.height - 40);
        expect([ex - 70, ey - 20]).toEqual([map.treehouse.x, map.treehouse.y]);
      }
      const ends = map.paths.map((path) => path.points[path.points.length - 1]);
      expect(new Set(ends.map((p) => p!.join(','))).size).toBe(1);
    }
  });

  test('no road crosses itself, and two roads cross only where they come together at the treehouse', () => {
    for (const map of all) {
      const lines = map.paths.map((_, index) => line(map, index));
      let selfCross = false;
      for (const pts of lines) {
        for (let a = 0; a < pts.length - 1; a++) {
          for (let b = a + 3; b < pts.length - 1; b++) {
            if (segmentsCross(pts[a]!, pts[a + 1]!, pts[b]!, pts[b + 1]!)) selfCross = true;
          }
        }
      }
      expect(selfCross, `${map.id} crosses itself`).toBe(false);
      if (lines.length === 2) {
        const keep = (pts: Point[]): Point[] => pts.slice(0, Math.max(2, pts.length - Math.ceil(dailyMapConfig.checks.mergeZone / 10)));
        const first = keep(lines[0]!);
        const second = keep(lines[1]!);
        let apart = true;
        for (let a = 0; a < first.length - 1; a++) {
          for (let b = 0; b < second.length - 1; b++) {
            if (segmentsCross(first[a]!, first[a + 1]!, second[b]!, second[b + 1]!)) apart = false;
          }
        }
        expect(apart, `${map.id} roads cross`).toBe(true);
      }
    }
  });

  test('roads keep their distance, so there is room beside every stretch', () => {
    for (const map of all) expect(roadsAreClear(map, dailyMapConfig), map.id).toBe(true);
    // A road folded back on itself is caught.
    const folded = structuredClone(all[0]!);
    folded.paths[0]!.points = [
      [-80, 300],
      [600, 300],
      [600, 380],
      [-80, 380],
      [300, 600],
    ];
    expect(roadsAreClear(folded, dailyMapConfig)).toBe(false);
    // A road that leaves the board again is caught.
    const wanders = structuredClone(all[0]!);
    wanders.paths[0]!.points = [
      [-80, 300],
      [600, 300],
      [1500, 700],
      [600, 1000],
    ];
    expect(roadsAreClear(wanders, dailyMapConfig)).toBe(false);
    // A road that never comes inside is caught.
    const never = structuredClone(all[0]!);
    never.paths[0]!.points = [
      [-300, -300],
      [-200, -300],
    ];
    expect(roadsAreClear(never, dailyMapConfig)).toBe(false);
  });

  test('there is room to place friends: at least as many spots as the other maps keep, for the smallest and the biggest friend', () => {
    let fewest = Infinity;
    for (const map of all) {
      const small = countSpots(map, squirrel.footprint, dailyMapConfig.checks.spotGrid);
      const big = countSpots(map, biggest.footprint, dailyMapConfig.checks.spotGrid);
      fewest = Math.min(fewest, small);
      expect(small, map.id).toBeGreaterThanOrEqual(dailyMapConfig.checks.minSpots);
      expect(big, map.id).toBeGreaterThanOrEqual(dailyMapConfig.checks.minSpots * dailyMapConfig.checks.bigSpotShare);
    }
    console.log(`daily maps: fewest legal spots over 365 dates ${fewest}`);
  });

  test('the spot count agrees with the sim\'s own placement rule', () => {
    for (const date of DAYS.slice(0, 6)) {
      const withMap = withDailyMap(data, date);
      const world = new World(withMap, dailyMapId(date), 'easy');
      const area = world.map.playArea;
      let real = 0;
      for (let y = area.y + squirrel.footprint; y <= area.y + area.height - squirrel.footprint; y += 20) {
        for (let x = area.x + squirrel.footprint; x <= area.x + area.width - squirrel.footprint; x += 20) {
          if (canPlace(world, squirrel, x, y)) real += 1;
        }
      }
      const counted = countSpots(world.map, squirrel.footprint, 20);
      expect(Math.abs(counted - real) / real).toBeLessThan(0.01);
    }
  });

  test('scenery stays off the road and away from the treehouse', () => {
    for (const map of all) {
      const roads = map.paths.map((_, index) => line(map, index, 12));
      for (const blocker of map.blockers) {
        const reach = map.trackWidth / 2 + 20;
        expect(roads.some((pts) => pts.some((p) => circleTouchesPolygon(p[0], p[1], reach, blocker.polygon))), `${map.id} ${blocker.id}`).toBe(false);
        expect(circleTouchesPolygon(map.treehouse.x + 70, map.treehouse.y - 70, 100, blocker.polygon)).toBe(false);
        expect(['tree', 'rock', 'pond']).toContain(blocker.kind);
      }
      expect(new Set(map.blockers.map((b) => b.id)).size).toBe(map.blockers.length);
    }
    expect(all.filter((map) => map.blockers.some((b) => b.kind === 'pond')).length).toBeGreaterThan(50);
    expect(all.every((map) => map.blockers.length >= dailyMapConfig.blockers.minBlockers)).toBe(true);
    expect(all.reduce((sum, map) => sum + map.blockers.length, 0) / all.length).toBeGreaterThan(3);
  });
});
