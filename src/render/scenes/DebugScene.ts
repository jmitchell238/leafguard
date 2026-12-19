import Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { debugNow, defaultDebug, setDebug, type DebugOption, type DebugSettings } from '../../save/debug';
import { gameSave } from '../../save/device';
import { giftReadyNow } from '../../save/dailyGift';
import { today } from '../../platform/today';
import { dailyOffsetNow, setDailyOffset } from '../../save/dailyOffset';
import { giveStars } from '../../save/decor';
import { fillPowerups } from '../../save/powerups';
import { allStickers } from '../../save/stickers';
import { defaultSave, type SaveData } from '../../save/types';
import { inkText, woodText } from '../ui/menu';
import { slideSwitch, type SlideSwitch } from '../ui/slideSwitch';
import { bindView } from '../view/viewport';
import { backupTool, clearLogTool, restoreTool, shareLogTool } from '../ui/LogTools';
import type { ViewContext } from '../view/viewport';

interface Toggle {
  key: DebugOption;
  label: string;
  hint: string;
}

const TOGGLES: readonly Toggle[] = [
  { key: 'unlockAllMaps', label: 'Unlock all maps', hint: 'Every map is open' },
  { key: 'infiniteSeeds', label: 'Infinite seeds', hint: 'Seeds never run out' },
  { key: 'friendsMaxed', label: 'Friends maxed', hint: 'New friends start fully upgraded' },
  { key: 'cantLose', label: "Can't lose", hint: 'Leaks cost no hearts' },
  { key: 'bossesOnly', label: 'Bosses only', hint: 'A map starts at its boss round' },
  { key: 'extraSpeed', label: 'Extra speed', hint: 'Game runs 3x faster' },
];

const COL_X = [60, 820];
const BTN_W = 720;
const BTN_H = 140;

/** The parent's test menu. Opened by tapping the version on the title five times. */
export class DebugScene extends Phaser.Scene {
  private armedErase = false;
  private draw: (() => void) | null = null;

  constructor() {
    super('Debug');
  }

  create(): void {
    audioBus.setTrack('menu');
    this.cameras.main.setBackgroundColor('#f3d7a4');
    this.armedErase = false;
    bindView(this, { rebuild: (ctx) => this.build(ctx) });
  }

  private build(ctx: ViewContext): void {
    const { view } = ctx;
    this.add.rectangle((view.left + view.right) / 2, (view.top + view.bottom) / 2, view.width + 8, view.height + 8, 0xfff8e8);
    this.add.text(800, 80, 'DEBUG MENU', woodText(70)).setOrigin(0.5);
    const pen = this.add.graphics();
    const switches: SlideSwitch[] = [];

    TOGGLES.forEach((toggle, n) => {
      const x = COL_X[n % 2]!;
      const y = 150 + Math.floor(n / 2) * (BTN_H + 20);
      this.add.text(x + 30, y + 42, toggle.label, inkText(46)).setOrigin(0, 0.5);
      this.add.text(x + 30, y + 100, toggle.hint, inkText(28, { fontStyle: 'normal' })).setOrigin(0, 0.5);
      const hit = this.add.rectangle(x + BTN_W / 2, y + BTN_H / 2, BTN_W, BTN_H, 0xffffff, 0.001);
      hit.setInteractive({ useHandCursor: false });
      const flip = (): void => {
        const next: DebugSettings = { ...debugNow() };
        next[toggle.key] = !next[toggle.key];
        setDebug(next);
        this.draw?.();
      };
      hit.on('pointerdown', () => switches[n]!.toggle());
      switches.push(slideSwitch(this, x + BTN_W - 40 - 110, y + BTN_H / 2, 220, 100, debugNow()[toggle.key], flip));
    });

    const actionY = 150 + 3 * (BTN_H + 20) + 10;
    this.action(60, actionY, 'Turn all off', () => {
      setDebug(defaultDebug());
      setDailyOffset(0);
      dayLabel.setText(dayText());
      this.armedErase = false;
      this.draw?.();
    }, 470, 44);
    const eraseLabel = this.action(565, actionY, 'Erase save', () => this.erase(), 470, 44);
    // Previews the Daily Surprise map of a later day (this device only). Each tap goes one more day ahead; Turn all off goes back to today.
    const dayText = (): string => (dailyOffsetNow() > 0 ? `Next day map (+${dailyOffsetNow()})` : 'Next day map');
    const dayLabel = this.action(1070, actionY, dayText(), () => {
      setDailyOffset(dailyOffsetNow() + 1);
      dayLabel.setText(dayText());
    }, 470, 38);
    const ROW = 222;
    const W = 214;
    const FONT = 25;
    const fillLabel = this.action(20, actionY + 165, 'Fill backpack', () => {
      this.fillBackpack();
      fillLabel.setText('Backpack full!');
      this.time.delayedCall(1500, () => fillLabel.setText('Fill backpack'));
    }, W, FONT);
    const giftLabel = this.action(20 + ROW, actionY + 165, 'Gift ready now', () => {
      this.giftReady();
      giftLabel.setText('Gift ready!');
      this.time.delayedCall(1500, () => giftLabel.setText('Gift ready now'));
    }, W, FONT);
    const allLabel = this.action(20 + ROW * 2, actionY + 165, 'All stickers', () => {
      this.setStickers(true);
      allLabel.setText('Got them!');
      this.time.delayedCall(1500, () => allLabel.setText('All stickers'));
    }, W, FONT);
    const clearLabel = this.action(20 + ROW * 3, actionY + 165, 'Clear stickers', () => {
      this.setStickers(false);
      clearLabel.setText('Cleared!');
      this.time.delayedCall(1500, () => clearLabel.setText('Clear stickers'));
    }, W, FONT);
    const starsLabel = this.action(20 + ROW * 4, actionY + 165, 'Give 10 stars', () => {
      this.giveStars();
      starsLabel.setText('+10 stars!');
      this.time.delayedCall(1500, () => starsLabel.setText('Give 10 stars'));
    }, W, FONT);
    this.action(20 + ROW * 5, actionY + 165, 'Animals', () => this.scene.start('AnimalsDebug'), W, FONT);
    this.action(20 + ROW * 6, actionY + 165, 'Back', () => this.scene.start('Title'), W, FONT);

    // Log and backup tools. Share, backup and restore run on release: the share sheet and file picker need a finished tap.
    const status = this.add.text(1560, 80, ' ', woodText(36)).setOrigin(1, 0.5);
    const say = (text: string): void => {
      if (status.active) status.setText(text);
    };
    const toolY = actionY + 330;
    const TW = 380;
    this.action(20, toolY, 'Share log', () => void shareLogTool(say), TW, 44, 'pointerup');
    this.action(20 + 400, toolY, 'Clear log', () => void clearLogTool(say), TW, 44);
    this.action(20 + 800, toolY, 'Back up save', () => void backupTool(say), TW, 40, 'pointerup');
    this.action(20 + 1200, toolY, 'Restore save', () => restoreTool(this, { x: 800, y: 600 }, say, () => this.scene.start('Title')), TW, 40, 'pointerup');

    this.draw = (): void => {
      const settings = debugNow();
      pen.clear();
      TOGGLES.forEach((toggle, n) => {
        const x = COL_X[n % 2]!;
        const y = 150 + Math.floor(n / 2) * (BTN_H + 20);
        const on = settings[toggle.key];
        pen.fillStyle(0xffffff, 1);
        pen.fillRoundedRect(x, y, BTN_W, BTN_H, 28);
        pen.lineStyle(8, on ? 0x2e7d32 : 0xb0bec5, 1);
        pen.strokeRoundedRect(x, y, BTN_W, BTN_H, 28);
        switches[n]!.set(on);
      });
      eraseLabel.setText(this.armedErase ? 'Tap again to erase' : 'Erase save');
    };
    this.draw();
  }

  /** A big plain button with a label; its press runs `onPress`. */
  private action(x: number, y: number, label: string, onPress: () => void, width = BTN_W, size = 48, on: 'pointerdown' | 'pointerup' = 'pointerdown'): Phaser.GameObjects.Text {
    const pen = this.add.graphics();
    pen.fillStyle(0x6d4c41, 1);
    pen.fillRoundedRect(x, y, width, 150, 28);
    const text = this.add.text(x + width / 2, y + 75, label, woodText(size)).setOrigin(0.5);
    const hit = this.add.rectangle(x + width / 2, y + 75, width, 150, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on(on, onPress);
    return text;
  }

  /** Add 5 of every power-up and save it. */
  private fillBackpack(): void {
    const current = (this.registry.get('save') as SaveData | undefined) ?? defaultSave();
    const next: SaveData = { ...current, powerups: fillPowerups(current.powerups ?? {}) };
    this.registry.set('save', next);
    void gameSave().then((store) => store.save(next, 'debug: backpack'));
  }

  /** Give the current player 10 stars in the decoration wallet only (the star record is untouched). */
  private giveStars(): void {
    const current = (this.registry.get('save') as SaveData | undefined) ?? defaultSave();
    const next: SaveData = giveStars(current, 10);
    this.registry.set('save', next);
    void gameSave().then((store) => store.save(next, 'debug: stars'));
  }

  /** Give the current player every sticker, or none. Only the current player's book changes. */
  private setStickers(all: boolean): void {
    const current = (this.registry.get('save') as SaveData | undefined) ?? defaultSave();
    const next: SaveData = { ...current, stickers: all ? allStickers(current.stickers ?? {}, today()) : {} };
    this.registry.set('save', next);
    void gameSave().then((store) => store.save(next, 'debug: stickers'));
  }

  /** Make the daily gift ready again today, keeping the streak going. */
  private giftReady(): void {
    const current = (this.registry.get('save') as SaveData | undefined) ?? defaultSave();
    const next: SaveData = { ...current, gift: giftReadyNow(current.gift, today()) };
    this.registry.set('save', next);
    void gameSave().then((store) => store.save(next, 'debug: gift'));
  }

  /** Erase the progress (stars, bests, the resume point). The first tap arms it; the second does it. */
  private erase(): void {
    if (!this.armedErase) {
      this.armedErase = true;
      this.draw?.();
      this.time.delayedCall(3000, () => {
        this.armedErase = false;
        this.draw?.();
      });
      return;
    }
    this.armedErase = false;
    const current = this.registry.get('save') as SaveData | undefined;
    const fresh = defaultSave();
    const next: SaveData = current ? { ...fresh, settings: current.settings, gift: current.gift } : fresh;
    this.registry.set('save', next);
    void gameSave().then((store) => store.save(next, 'debug: erase'));
    this.draw?.();
  }
}
