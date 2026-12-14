import Phaser from 'phaser';

/** Empty first scene: the title words, centered on the 1600 x 1200 board. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const centerX = this.scale.width / 2;
    const centerY = this.scale.height / 2;

    this.add
      .text(centerX, centerY, 'Leafguard\nHello', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '72px',
        color: '#24501a',
        align: 'center',
      })
      .setOrigin(0.5);
  }
}
