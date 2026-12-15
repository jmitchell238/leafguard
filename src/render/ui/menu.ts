import type Phaser from 'phaser';

/** A big picture button. The hit area is the whole plate. */
export function menuButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  onPress: () => void,
): Phaser.GameObjects.Container {
  const plate = scene.add.graphics();
  plate.fillStyle(color, 1);
  plate.fillRoundedRect(0, 0, w, h, 28);
  const root = scene.add.container(x, y, plate);
  const hit = scene.add.rectangle(w / 2, h / 2, w, h, 0xffffff, 0.001);
  hit.setInteractive({ useHandCursor: false });
  root.add(hit);
  hit.on('pointerdown', onPress);
  return root;
}

/** A five-point star, drawn from its center. */
export function drawStar(pen: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, color: number): void {
  pen.fillStyle(color, 1);
  pen.beginPath();
  for (let n = 0; n < 10; n++) {
    const angle = -Math.PI / 2 + (n * Math.PI) / 5;
    const distance = n % 2 === 0 ? radius : radius * 0.45;
    const px = x + Math.cos(angle) * distance;
    const py = y + Math.sin(angle) * distance;
    if (n === 0) pen.moveTo(px, py);
    else pen.lineTo(px, py);
  }
  pen.closePath();
  pen.fillPath();
}
