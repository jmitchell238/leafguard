import { expect, test } from 'vitest';
import { AnimalSprite } from '../../src/render/anim/AnimalSprite';
import { animalById } from '../../src/render/anim/animalDefs';

const SQUIRREL = animalById('acorn_squirrel')!.def;

/** A stand-in for the Phaser image: only what AnimalSprite touches. */
function fakeScene() {
  const image = {
    x: 0, y: 0, frame: '', flipX: false,
    setOrigin() { return image; },
    setScale() { return image; },
    setFrame(f: string) { image.frame = f; return image; },
    setFlipX(v: boolean) { image.flipX = v; return image; },
    destroy() {},
  };
  const scene = { add: { image: (x: number, y: number) => { image.x = x; image.y = y; return image; } } };
  return { scene: scene as never, image };
}

test('a target up and to the left turns the squirrel and plays attack_up, which then releases', () => {
  const { scene, image } = fakeScene();
  const sq = new AnimalSprite(scene, 1000, 800, 2.4, SQUIRREL);
  let released = 0;
  sq.onRelease = () => released++;
  const action = sq.aimAtPoint(490, 210);
  expect(action).toBe('attack_up');
  expect(sq.facingSide).toBe('left');
  expect(image.flipX).toBe(true);
  expect(sq.current).toBe('attack_up');
  for (let t = 0; t < 700; t += 16) sq.update(16);
  expect(released).toBe(1);
  expect(sq.current).toBe('idle');
});

test('a low target near the feet line picks attack_down, measured from the paw', () => {
  const { scene } = fakeScene();
  const sq = new AnimalSprite(scene, 1000, 800, 2.4, SQUIRREL);
  expect(sq.aimAtPoint(1400, 790)).toBe('attack_down');
  expect(sq.facingSide).toBe('right');
  // a point only a little below the paw still counts as down
  expect(sq.aimAtPoint(1700, 720)).toBe('attack_down');
});
