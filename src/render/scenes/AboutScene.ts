import Phaser from 'phaser';
import { aboutSections } from '../../about/credits';
import { blockVisible, clampScroll, maxScroll } from '../../about/scroll';
import { FONT, pictureSign } from '../ui/menu';
import { bindView, overlayZoom, zoomedView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';

const PANEL = { x: 80, y: 20, w: 1440, h: 1160 };
/** The reading window inside the panel. */
const WINDOW = { x: 140, y: 50, w: 1320, h: 940 };
const GAP = 22;

interface Block {
  text: Phaser.GameObjects.Text;
  top: number;
  height: number;
}

/** About, license, terms, privacy and credits. Opens over Settings; Back closes it. Scroll by drag or wheel. */
export class AboutScene extends Phaser.Scene {
  private blocks: Block[] = [];
  private contentHeight = 0;
  private scroll = 0;
  private bar?: Phaser.GameObjects.Graphics;
  private lastY: number | null = null;

  constructor() {
    super({ key: 'About', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.lastY = this.inWindow(pointer) ? pointer.worldY : null;
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || this.lastY === null) return;
      this.scrollBy(this.lastY - pointer.worldY);
      this.lastY = pointer.worldY;
    });
    this.input.on('pointerup', () => {
      this.lastY = null;
    });
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.scrollBy(dy));
    bindView(this, {
      zoom: (ctx) => overlayZoom(ctx, 1160),
      rebuild: (ctx) => this.build(ctx),
    });
  }

  private inWindow(pointer: Phaser.Input.Pointer): boolean {
    return (
      pointer.worldX >= WINDOW.x && pointer.worldX <= WINDOW.x + WINDOW.w && pointer.worldY >= WINDOW.y && pointer.worldY <= WINDOW.y + WINDOW.h
    );
  }

  private build(ctx: ViewContext): void {
    this.blocks = [];
    this.lastY = null;
    const seen = zoomedView(ctx.view, overlayZoom(ctx, 1160));
    const dim = this.add.rectangle(800, 600, seen.width + 8, seen.height + 8, 0x143018, 0.72);
    dim.setInteractive({ useHandCursor: false });
    const panel = this.add.graphics();
    panel.fillStyle(0xfff8e8, 1);
    panel.fillRoundedRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 36);
    panel.lineStyle(8, 0x2e7d32, 1);
    panel.strokeRoundedRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 36);

    let top = 0;
    const add = (value: string, style: Phaser.Types.GameObjects.Text.TextStyle, before: number): void => {
      top += before;
      const text = this.add.text(WINDOW.x, WINDOW.y + top, value, {
        fontFamily: FONT,
        // Advanced wrap breaks a long web address that has no spaces.
        wordWrap: { width: WINDOW.w - 30, useAdvancedWrap: true },
        ...style,
      });
      this.blocks.push({ text, top, height: text.height });
      top += text.height;
    };
    aboutSections(__APP_VERSION__).forEach((section, index) => {
      add(section.heading, { fontSize: '52px', fontStyle: 'bold', color: '#2e7d32' }, index === 0 ? 0 : 40);
      for (const paragraph of section.paragraphs) add(paragraph, { fontSize: '40px', color: '#24501a' }, GAP);
    });
    this.contentHeight = top;
    this.bar = this.add.graphics();

    pictureSign(this, 800, 1100, 150, 'ui/btn_back', () => this.scene.stop());
    this.scrollBy(0);
  }

  private scrollBy(delta: number): void {
    this.scroll = clampScroll(this.scroll + delta, this.contentHeight, WINDOW.h);
    for (const block of this.blocks) {
      block.text.y = WINDOW.y + block.top - this.scroll;
      block.text.setVisible(blockVisible(block.top, block.height, this.scroll, WINDOW.h));
    }
    this.bar?.clear();
    const range = maxScroll(this.contentHeight, WINDOW.h);
    if (range > 0 && this.bar) {
      const size = Math.max(80, (WINDOW.h * WINDOW.h) / this.contentHeight);
      const y = WINDOW.y + (this.scroll / range) * (WINDOW.h - size);
      this.bar.fillStyle(0x2e7d32, 0.6);
      this.bar.fillRoundedRect(PANEL.x + PANEL.w - 40, y, 14, size, 7);
    }
  }
}
