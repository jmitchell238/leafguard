import type Phaser from 'phaser';
import type { MapDef } from '../../data/schema';
import type { World } from '../../sim/world';
import { sceneryFrame } from '../art';

/** The meadow, drawn once. Gloops and friends are sprites on top. */
export function drawBoard(scene: Phaser.Scene, world: World, map: MapDef): void {
  const grass = scene.add.tileSprite(800, 600, 1600, 1200, sceneryFrame('grass'));
  grass.setDepth(0);
  stampPath(scene, world, map.trackWidth);
  drawBlockers(scene, map);
  drawTreehouse(scene, map.treehouse.x, map.treehouse.y);
}

function stampPath(scene: Phaser.Scene, world: World, width: number): void {
  const key = sceneryFrame('dirt');
  const size = width * 1.7;
  const length = world.path.length;
  for (let distance = 0; distance <= length; distance += 12) {
    const point = world.path.pointAt(distance);
    const wobble = Math.sin(distance * 0.05) * 4;
    const blob = scene.add.image(point[0], point[1] + wobble, key);
    blob.setDisplaySize(size, size);
    blob.setDepth(1);
  }
}

function drawBlockers(scene: Phaser.Scene, map: MapDef): void {
  for (const blocker of map.blockers) {
    const [cx, cy] = center(blocker.polygon);
    const box = span(blocker.polygon);
    if (blocker.kind === 'pond') {
      const pond = scene.add.image(cx, cy, sceneryFrame('pond'));
      pond.setDisplaySize(box.w + 80, box.h + 90);
      pond.setDepth(1);
    } else if (blocker.kind === 'rock') {
      const rock = scene.add.image(cx, cy - 20, sceneryFrame('rock'));
      rock.setDisplaySize(Math.max(box.w, 180), Math.max(box.h * 3, 120));
      rock.setDepth(1);
    } else {
      const tree = scene.add.image(cx, cy - 30, sceneryFrame('tree'));
      const wide = Math.max(box.w, box.h) * 1.7;
      tree.setDisplaySize(wide, wide);
      tree.setDepth(1);
    }
  }
}

function drawTreehouse(scene: Phaser.Scene, x: number, y: number): void {
  const house = scene.add.image(x + 70, y - 70, sceneryFrame('treehouse'));
  house.setDisplaySize(230, 230);
  house.setDepth(2);
}

function center(polygon: [number, number][]): [number, number] {
  let x = 0;
  let y = 0;
  for (const point of polygon) {
    x += point[0];
    y += point[1];
  }
  const n = polygon.length || 1;
  return [x / n, y / n];
}

function span(polygon: [number, number][]): { w: number; h: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of polygon) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { w: maxX - minX, h: maxY - minY };
}
