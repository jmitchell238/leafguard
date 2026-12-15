import type Phaser from 'phaser';
import type { MapDef } from '../../data/schema';
import type { World } from '../../sim/world';

const GRASS = 0xcde8b0;
const PATH = 0xd9b382;
const POND = 0x7fb9e8;
const TREE = 0x2e7d32;
const LEAF = 0x66bb6a;
const ROCK = 0x9e9e9e;

/** The meadow, drawn once. Gloops and friends are sprites on top. */
export function drawBoard(scene: Phaser.Scene, world: World, map: MapDef): void {
  scene.add.rectangle(800, 600, 1600, 1200, GRASS);
  drawBlockers(scene, map);
  drawPath(scene, world, map.trackWidth);
  drawTreehouse(scene, map.treehouse.x, map.treehouse.y);
}

function drawPath(scene: Phaser.Scene, world: World, width: number): void {
  const graphics = scene.add.graphics();
  graphics.lineStyle(width, PATH, 1);
  const start = world.path.pointAt(0);
  graphics.beginPath();
  graphics.moveTo(start[0], start[1]);
  const length = world.path.length;
  for (let distance = 20; distance <= length; distance += 20) {
    const point = world.path.pointAt(distance);
    graphics.lineTo(point[0], point[1]);
  }
  const end = world.path.pointAt(length);
  graphics.lineTo(end[0], end[1]);
  graphics.strokePath();
}

function drawBlockers(scene: Phaser.Scene, map: MapDef): void {
  const graphics = scene.add.graphics();
  for (const blocker of map.blockers) {
    const color = blocker.kind === 'pond' ? POND : blocker.kind === 'rock' ? ROCK : TREE;
    fillPolygon(graphics, blocker.polygon, color);
    if (blocker.kind === 'tree') {
      const [cx, cy] = center(blocker.polygon);
      graphics.fillStyle(LEAF, 1);
      graphics.fillCircle(cx, cy - 10, 36);
    }
  }
}

function fillPolygon(graphics: Phaser.GameObjects.Graphics, polygon: [number, number][], color: number): void {
  const first = polygon[0];
  if (!first) return;
  graphics.fillStyle(color, 1);
  graphics.beginPath();
  graphics.moveTo(first[0], first[1]);
  for (let n = 1; n < polygon.length; n++) {
    const point = polygon[n];
    if (!point) continue;
    graphics.lineTo(point[0], point[1]);
  }
  graphics.closePath();
  graphics.fillPath();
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

function drawTreehouse(scene: Phaser.Scene, x: number, y: number): void {
  scene.add.rectangle(x, y - 30, 90, 70, 0x8d6e63);
  scene.add.triangle(x, y - 80, 0, 40, 70, 40, 35, 0, 0x6d9b4a);
}
