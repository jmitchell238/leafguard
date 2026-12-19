import type Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { loadGameData } from '../../data/load';
import { today } from '../../platform/today';
import { changesRun, debugNow } from '../../save/debug';
import { gameSave } from '../../save/device';
import { earnStickers, factsFromEvents } from '../../save/stickers';
import type { SaveData } from '../../save/types';
import type { SimEvent } from '../../sim/types';
import type { World } from '../../sim/world';
import type { ViewRect } from '../view/viewport';
import { drawSticker } from './sticker';

const MAX_FLIGHTS = 3;

/**
 * Look at this frame's sim events, give the player any stickers they earn, save them, and fly each new
 * sticker from where it happened to the top-left. Same save pattern as the backpack: compare and save.
 * A run with test switches on never changes the real book.
 */
export function awardLiveStickers(scene: Phaser.Scene, world: World, view: ViewRect): void {
  if (world.events.length === 0 || changesRun(debugNow())) return;
  const save = scene.registry.get('save') as SaveData | undefined;
  if (!save) return;
  const data = loadGameData();
  const facts = factsFromEvents(world.events as readonly SimEvent[], {
    isBoss: (id) => data.enemiesById.get(id)?.boss !== undefined,
    towerIdOf: (uid) => world.towers.find((tower) => tower.uid === uid)?.towerId,
  });
  const { book, fresh } = earnStickers(save.stickers ?? {}, facts, today());
  if (fresh.length === 0) return;
  const next: SaveData = { ...save, stickers: book };
  scene.registry.set('save', next);
  void gameSave().then((store) => store.save(next, 'sticker earned'));

  const spot = (event: SimEvent | undefined): { x: number; y: number } => {
    if (event && 'x' in event && 'y' in event) return { x: event.x, y: event.y };
    const uid = event && 'towerUid' in event ? event.towerUid : undefined;
    const tower = uid === undefined ? undefined : world.towers.find((entry) => entry.uid === uid);
    return tower ? { x: tower.x, y: tower.y } : { x: (view.left + view.right) / 2, y: (view.top + view.bottom) / 2 };
  };
  const origin = spot(world.events.find((event) => event.type !== 'towerFired' && event.type !== 'projectileHit'));
  const target = { x: view.left + 90, y: view.top + 190 };
  fresh.slice(0, MAX_FLIGHTS).forEach((def, n) => {
    const from = n === 0 ? origin : { x: origin.x + (n - 1) * 90, y: origin.y - 40 };
    const sticker = drawSticker(scene, from.x, from.y, def, 150, true).setDepth(40).setScale(0.2).setAlpha(0);
    scene.time.delayedCall(n * 350, () => {
      audioBus.play('peel');
      scene.tweens.add({ targets: sticker, alpha: 1, scale: 1, y: from.y - 70, duration: 280, ease: 'Back.easeOut' });
      scene.tweens.add({
        targets: sticker,
        x: target.x,
        y: target.y,
        scale: 0.55,
        delay: 650,
        duration: 650,
        ease: 'Cubic.easeInOut',
        onComplete: () => {
          scene.tweens.add({ targets: sticker, alpha: 0, scale: 0.8, duration: 450, onComplete: () => sticker.destroy() });
        },
      });
    });
  });
}
