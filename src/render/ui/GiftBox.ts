import Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { speak } from '../../audio/speech';
import { GIFT_DAYS, type GiftClaim } from '../../save/dailyGift';
import type { ViewRect } from '../view/viewport';
import { powerupKey, glyphKey } from './icons';

const CONFETTI = [0xe53935, 0xfdd835, 0x43a047, 0x1e88e5, 0xfb8c00, 0x8e24aa];
const GIFT_KEY = powerupKey('gift');

/** The bouncing present on the title screen. The tap target is the whole box (at least 110 units). */
export function bouncingGift(scene: Phaser.Scene, x: number, y: number, size: number, onTap: () => void): Phaser.GameObjects.Image {
  const box = scene.add.image(x, y, GIFT_KEY).setDisplaySize(size, size).setDepth(5);
  scene.tweens.add({ targets: box, y: y - 22, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  scene.tweens.add({ targets: box, angle: { from: -5, to: 5 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const hit = scene.add.rectangle(x, y, Math.max(size, 110) + 30, Math.max(size, 110) + 30, 0xffffff, 0.001).setDepth(6);
  hit.setInteractive({ useHandCursor: false });
  hit.on('pointerdown', () => {
    hit.disableInteractive();
    onTap();
  });
  box.once('destroy', () => hit.destroy());
  return box;
}

/** Colored bits that burst outward and fall. Drawn with plain shapes. */
function confettiBurst(scene: Phaser.Scene, x: number, y: number, depth: number, count = 46): void {
  for (let n = 0; n < count; n++) {
    const color = CONFETTI[n % CONFETTI.length]!;
    const bit = scene.add.rectangle(x, y, Phaser.Math.Between(14, 26), Phaser.Math.Between(10, 18), color).setDepth(depth);
    const angle = Phaser.Math.FloatBetween(-Math.PI * 0.95, -Math.PI * 0.05);
    const power = Phaser.Math.Between(260, 620);
    scene.tweens.add({
      targets: bit,
      x: x + Math.cos(angle) * power,
      y: { value: y + Math.sin(angle) * power + 700, ease: 'Quad.easeIn' },
      angle: Phaser.Math.Between(-540, 540),
      alpha: { from: 1, to: 0.2 },
      duration: Phaser.Math.Between(1100, 1700),
      onComplete: () => bit.destroy(),
    });
  }
}

/**
 * The opened present: box pops, confetti, a happy sound, "A present!", the power-ups won big, flying into
 * the backpack, and the seven streak boxes. Tap anywhere (after a short moment) to close. Nothing to read.
 */
export function openGiftOverlay(scene: Phaser.Scene, view: ViewRect, claim: GiftClaim, fromX: number, fromY: number, onClose: () => void): void {
  const D = 60;
  const cx = (view.left + view.right) / 2;
  const dim = scene.add.rectangle(cx, (view.top + view.bottom) / 2, view.width + 8, view.height + 8, 0x2a1a0a, 0.72).setDepth(D).setAlpha(0);
  scene.tweens.add({ targets: dim, alpha: 1, duration: 250 });
  audioBus.play('win');
  audioBus.play('powerup');
  speak('A present!');

  // The box pops: it grows from where it sat, overshoots, and settles.
  const boxY = 250;
  const box = scene.add.image(fromX, fromY, GIFT_KEY).setDepth(D + 1).setDisplaySize(200, 200);
  scene.tweens.add({ targets: box, x: cx, y: boxY, displayWidth: 300, displayHeight: 300, duration: 350, ease: 'Back.easeOut' });
  scene.time.delayedCall(350, () => {
    scene.tweens.add({ targets: box, displayWidth: 380, displayHeight: 380, duration: 140, yoyo: true, ease: 'Sine.easeOut' });
    confettiBurst(scene, cx, boxY, D + 3);
  });

  // Backpack and the seven boxes.
  const packY = 880;
  const pack = scene.add.image(cx, packY, powerupKey('backpack')).setDepth(D + 1).setDisplaySize(190, 190);
  const streakY = 1075;
  const gap = 165;
  const startX = cx - gap * ((GIFT_DAYS - 1) / 2);
  const streak: Phaser.GameObjects.GameObject[] = [];
  for (let day = 1; day <= GIFT_DAYS; day++) {
    const x = startX + (day - 1) * gap;
    const today = day === claim.day;
    const past = day < claim.day;
    if (today) {
      const ring = scene.add.circle(x, streakY, 84, 0xffd24a, 0.9).setDepth(D + 1);
      streak.push(ring);
      scene.tweens.add({ targets: ring, scale: 1.15, duration: 450, yoyo: true, repeat: -1 });
    }
    const small = scene.add.image(x, streakY, GIFT_KEY).setDepth(D + 2).setDisplaySize(today ? 128 : 112, today ? 128 : 112);
    if (!past && !today) small.setTint(0x777777).setAlpha(0.55);
    streak.push(small);
    if (past || today) {
      const tick = scene.add.image(x + 38, streakY + 38, glyphKey('check')).setDepth(D + 3).setDisplaySize(58, 58);
      streak.push(tick);
    }
  }

  // The prizes: big pictures in a row, then they fly into the backpack.
  const prizeGap = 270;
  const prizeX = cx - prizeGap * ((claim.won.length - 1) / 2);
  const prizes: Phaser.GameObjects.Image[] = [];
  claim.won.forEach((id, n) => {
    const x = prizeX + n * prizeGap;
    const pic = scene.add.image(x, boxY, powerupKey(id)).setDepth(D + 2).setDisplaySize(40, 40).setAlpha(0);
    prizes.push(pic);
    scene.tweens.add({ targets: pic, x, y: 580, displayWidth: 240, displayHeight: 240, alpha: 1, delay: 450 + n * 180, duration: 420, ease: 'Back.easeOut' });
    scene.tweens.add({
      targets: pic,
      x: cx,
      y: packY,
      displayWidth: 70,
      displayHeight: 70,
      delay: 2000 + n * 250,
      duration: 550,
      ease: 'Quad.easeIn',
      onComplete: () => {
        pic.destroy();
        audioBus.play('tap');
        scene.tweens.add({ targets: pack, displayWidth: 230, displayHeight: 230, duration: 110, yoyo: true });
      },
    });
  });

  // Tap anywhere to close, once the first pop has been seen.
  const catcher = scene.add.rectangle(cx, (view.top + view.bottom) / 2, view.width + 8, view.height + 8, 0xffffff, 0.001).setDepth(D + 10);
  scene.time.delayedCall(900, () => {
    catcher.setInteractive({ useHandCursor: false });
    catcher.once('pointerdown', () => {
      for (const thing of [dim, box, pack, catcher, ...prizes, ...streak]) thing.destroy();
      onClose();
    });
  });
}
