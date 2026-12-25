import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { framesAt, sceneAt, TIDES, limitFor } from '../src/hero/timeline.js';

const times = JSON.parse(fs.readFileSync(new URL('../src/hero/timing.json', import.meta.url)));

test('timing covers every frame, in order, from 0 to 1', () => {
  assert.equal(times.length, 56); assert.equal(times[0], 0); assert.equal(times.at(-1), 1);
  times.slice(1).forEach((t, i) => assert.ok(t > times[i], `frame ${i + 1}`));
});
test('frames stay in range at and beyond both ends', () => {
  assert.deepEqual(framesAt(times, -1), { a: 0, b: 1, mix: 0 });
  assert.deepEqual(framesAt(times, 2), { a: 54, b: 55, mix: 1 });
});
test('the blend never jumps as the scroll moves', () => {
  let last = 0;
  for (let t = 0; t <= 1; t += 0.001) { const f = framesAt(times, t), at = f.a + f.mix; assert.ok(at >= last && at - last < 0.25, `${t}`); last = at; }
});
test('scenes follow each other without gaps', () => {
  assert.deepEqual(sceneAt(0), { scene: 0, tide: 0 });
  assert.deepEqual(sceneAt(1), { scene: 3, tide: 0 });
  for (const [i, [, end]] of TIDES.entries()) { assert.equal(sceneAt(end - 1e-6).scene, i); assert.ok(sceneAt(end - 1e-6).tide > 0.999); assert.deepEqual(sceneAt(end), { scene: i + 1, tide: 0 }); }
});

test('the hero waits for what is still loading and skips a failed photo', () => {
  assert.equal(limitFor(['waiting', 'waiting', 'waiting']), TIDES[0][0]);
  assert.equal(limitFor(['ready', 'waiting', 'ready']), TIDES[1][0]);
  assert.equal(limitFor(['ready', 'ready', 'waiting']), TIDES[2][0]);
  assert.equal(limitFor(['failed', 'ready', 'ready']), 1);
  assert.equal(limitFor(['ready', 'ready', 'failed']), TIDES[2][0]);
  assert.equal(limitFor(['ready', 'ready', 'ready']), 1);
});
