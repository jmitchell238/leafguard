import type Phaser from 'phaser';
import type { StickerDef } from '../../data/stickers';
import { parseDailyArt } from '../../save/dailySticker';
import { gloopFrame } from '../art';

const SIZE = 256;

/**
 * The picture for a surprise sticker, drawn once on a small canvas: a round badge in the day's color, a sun, moon or
 * flower in the corner, the theme's gloop in the middle and a ribbon across the bottom. Returns the texture key,
 * or null when the art is not a recipe (or no canvas is available), so the caller can fall back.
 */
export function ensureDailyBadge(scene: Phaser.Scene, def: StickerDef): string | null {
  const key = `sticker/${def.id}`;
  if (scene.textures.exists(key)) return key;
  const art = parseDailyArt(def.art);
  if (!art) return null;
  const texture = scene.textures.createCanvas(key, SIZE, SIZE);
  if (!texture) return null;
  const ctx = texture.getContext();
  const mid = SIZE / 2;

  // Round badge with a white rim.
  ctx.beginPath();
  ctx.arc(mid, mid, mid - 6, 0, Math.PI * 2);
  ctx.fillStyle = art.color;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mid, mid, mid - 22, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.stroke();
  ctx.setLineDash([]);

  // The day's motif, up in the corner.
  const mx = 62;
  const my = 66;
  if (art.motif === 'sun') {
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(a) * 24, my + Math.sin(a) * 24);
      ctx.lineTo(mx + Math.cos(a) * 36, my + Math.sin(a) * 36);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(mx, my, 19, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd23f';
    ctx.fill();
  } else if (art.motif === 'moon') {
    ctx.beginPath();
    ctx.arc(mx, my, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3b0';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx + 13, my - 7, 23, 0, Math.PI * 2);
    ctx.fillStyle = art.color;
    ctx.fill();
  } else {
    for (let n = 0; n < 5; n++) {
      const a = (n * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(mx + Math.cos(a) * 17, my + Math.sin(a) * 17, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#ff7eb6';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(mx, my, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd23f';
    ctx.fill();
  }

  // The theme's gloop.
  const gloop = gloopFrame(art.gloop, 'idle', 0);
  if (scene.textures.exists(gloop)) {
    const frame = scene.textures.getFrame(gloop);
    const source = frame.source.image as CanvasImageSource;
    const fit = 150 / Math.max(frame.cutWidth, frame.cutHeight);
    const w = frame.cutWidth * fit;
    const h = frame.cutHeight * fit;
    ctx.drawImage(source, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, mid - w / 2 + 8, mid - h / 2 - 2, w, h);
  }

  // A red ribbon across the bottom, with a gold star in the middle.
  ctx.fillStyle = '#d6334a';
  ctx.beginPath();
  ctx.moveTo(34, 176);
  ctx.lineTo(222, 176);
  ctx.lineTo(222, 214);
  ctx.lineTo(34, 214);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a82339';
  ctx.beginPath();
  ctx.moveTo(34, 176);
  ctx.lineTo(18, 202);
  ctx.lineTo(34, 214);
  ctx.closePath();
  ctx.moveTo(222, 176);
  ctx.lineTo(238, 202);
  ctx.lineTo(222, 214);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  for (let n = 0; n < 10; n++) {
    const r = n % 2 === 0 ? 17 : 7;
    const a = (n * Math.PI) / 5 - Math.PI / 2;
    const x = mid + Math.cos(a) * r;
    const y = 195 + Math.sin(a) * r;
    if (n === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  texture.refresh();
  return key;
}
