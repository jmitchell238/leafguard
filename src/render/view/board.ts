import type Phaser from 'phaser';
import type { MapDef } from '../../data/schema';
import type { World } from '../../sim/world';
import { sceneryFrame } from '../art';

/** The meadow, drawn once. Gloops and friends are sprites on top. */
export function drawBoard(scene: Phaser.Scene, world: World, map: MapDef): void {
  const grass = scene.add.tileSprite(800, 600, 1600, 1200, sceneryFrame('grass'));
  grass.setDepth(0);
  drawRoad(scene, world, map.trackWidth);
  drawBlockers(scene, map);
  drawTreehouse(scene, map.treehouse.x, map.treehouse.y);
}

function drawRoad(scene: Phaser.Scene, world: World, width: number): void {
  const border = scene.add.graphics();
  border.lineStyle(width + 16, 0x6b4428, 1);
  border.lineJoin('round');
  tracePath(border, world);
  border.setDepth(1);

  const length = world.path.length;
  const step = 14;
  for (let distance = 0; distance <= length; distance += step) {
    const here = world.path.pointAt(distance);
    const next = world.path.pointAt(Math.min(length, distance + step));
    const span = Math.hypot(next[0] - here[0], next[1] - here[1]) + 6;
    const piece = scene.add.tileSprite(
      (here[0] + next[0]) / 2,
      (here[1] + next[1]) / 2,
      Math.max(span, 8),
      width,
      sceneryFrame('road'),
    );
    piece.setRotation(Math.atan2(next[1] - here[1], next[0] - here[0]));
    piece.setTileScale(0.4, 0.4);
    piece.tilePositionX = distance;
    piece.setDepth(1);
  }
}

function tracePath(graphics: Phaser.GameObjects.Graphics, world: World): void {
  const start = world.path.pointAt(0);
  graphics.beginPath();
  graphics.moveTo(start[0], start[1]);
  const length = world.path.length;
  for (let distance = 10; distance <= length; distance += 10) {
    const point = world.path.pointAt(distance);
    graphics.lineTo(point[0], point[1]);
  }
  const end = world.path.pointAt(length);
  graphics.lineTo(end[0], end[1]);
  graphics.strokePath();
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
      // Square sprite with its trunk on the blocker's bottom edge, so it never stands on the path.
      // The crown may tuck a little under the counter bar, which is drawn on top.
      const bottom = Math.max(...blocker.polygon.map((point) => point[1]));
      const size = Math.min(Math.max(box.w, box.h) * 1.5, bottom - 40);
      const tree = scene.add.image(cx, bottom, sceneryFrame('tree'));
      tree.setOrigin(0.5, 1);
      tree.setDisplaySize(size, size);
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
