import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createShakeDetectorState,
  interpretHandLandmarks,
  mapVideoPointToCover,
  shouldPourBottle,
  updateHorizontalShake,
  type Point3D,
} from './handGestures';

function makeOpenHand(): Point3D[] {
  // 21 landmarks roughly representing an open palm upright
  return [
    { x: 0.5, y: 0.85 }, // 0 wrist
    { x: 0.42, y: 0.78 }, // 1
    { x: 0.36, y: 0.68 }, // 2
    { x: 0.31, y: 0.58 }, // 3
    { x: 0.26, y: 0.48 }, // 4 thumb tip
    { x: 0.42, y: 0.55 }, // 5 index mcp
    { x: 0.41, y: 0.42 }, // 6 index pip
    { x: 0.40, y: 0.31 }, // 7
    { x: 0.40, y: 0.20 }, // 8 index tip
    { x: 0.50, y: 0.53 }, // 9 middle mcp
    { x: 0.50, y: 0.39 }, // 10 middle pip
    { x: 0.50, y: 0.27 }, // 11
    { x: 0.50, y: 0.16 }, // 12 middle tip
    { x: 0.58, y: 0.56 }, // 13 ring mcp
    { x: 0.59, y: 0.43 }, // 14 ring pip
    { x: 0.60, y: 0.32 }, // 15
    { x: 0.61, y: 0.22 }, // 16 ring tip
    { x: 0.65, y: 0.60 }, // 17 pinky mcp
    { x: 0.67, y: 0.49 }, // 18 pinky pip
    { x: 0.69, y: 0.40 }, // 19
    { x: 0.71, y: 0.32 }, // 20 pinky tip
  ];
}

test('open 5-finger palm reports open_palm gesture with mirrored cursor X', () => {
  const lm = makeOpenHand();
  const state = interpretHandLandmarks(lm, false, true);
  assert.equal(state.isOpenPalm, true);
  assert.equal(state.gesture, 'open_palm');
  assert.equal(state.isPinching, false);
  assert.ok(Math.abs(state.cursorX - 0.6) < 0.02);
});

test('pinching thumb and index reports pinch gesture', () => {
  const lm = makeOpenHand();
  lm[4] = { x: 0.41, y: 0.22 };
  lm[8] = { x: 0.40, y: 0.21 };
  const state = interpretHandLandmarks(lm, false, true);
  assert.equal(state.isPinching, true);
  assert.equal(state.gesture, 'pinch');
});

test('tilted pinch reports pour gesture', () => {
  const lm = makeOpenHand();
  lm[4] = { x: 0.41, y: 0.22 };
  lm[8] = { x: 0.40, y: 0.21 };
  // Tilt palm sharply (index mcp lower than pinky mcp)
  lm[5] = { x: 0.42, y: 0.66 };
  lm[17] = { x: 0.62, y: 0.48 };
  const state = interpretHandLandmarks(lm, false, true);
  assert.equal(state.isPinching, true);
  assert.equal(state.gesture, 'pour');
  assert.ok(Math.abs(state.tiltAngleRad) > 0.36);
});

test('closed fist is detected for stirring gesture', () => {
  const lm = makeOpenHand();
  // Fold all fingertips close to wrist
  lm[8] = { x: 0.44, y: 0.68 };
  lm[12] = { x: 0.50, y: 0.69 };
  lm[16] = { x: 0.56, y: 0.70 };
  lm[20] = { x: 0.62, y: 0.72 };
  const state = interpretHandLandmarks(lm, false, true);
  assert.equal(state.isFist, true);
  assert.equal(state.isTwoFingers, false);
  assert.equal(state.gesture, 'fist');
});

test('two extended fingers (victory/peace) reports peace gesture for heater toggle', () => {
  const lm = makeOpenHand();
  // Keep index & middle extended and spread apart; fold ring & pinky
  lm[8] = { x: 0.36, y: 0.18 };
  lm[12] = { x: 0.54, y: 0.17 };
  lm[16] = { x: 0.56, y: 0.70 };
  lm[20] = { x: 0.62, y: 0.72 };
  const state = interpretHandLandmarks(lm, false, true);
  assert.equal(state.isTwoFingers, true);
  assert.equal(state.gesture, 'peace');

  // Open palm (all 4 fingers extended) must NOT report peace
  const open = interpretHandLandmarks(makeOpenHand(), false, true);
  assert.equal(open.isTwoFingers, false);
  assert.equal(open.gesture, 'open_palm');
});

test('horizontal hand shake detector triggers stir after rapid direction reversals', () => {
  let st = createShakeDetectorState();
  let triggered = false;
  const xs = [0.3, 0.7, 0.28, 0.72, 0.25];
  for (const x of xs) {
    const res = updateHorizontalShake(st, x, 100);
    st = res.next;
    if (res.triggered) triggered = true;
  }
  assert.equal(triggered, true);
});

test('mapVideoPointToCover accounts for horizontal crop on portrait phones', () => {
  // Center stays centered
  const center = mapVideoPointToCover(0.5, 0.5, 1280, 720, 390, 844, true);
  assert.ok(Math.abs(center.x - 0.5) < 0.001);
  assert.ok(Math.abs(center.y - 0.5) < 0.001);

  // Off-center x expands horizontally on portrait object-cover crop
  const right = mapVideoPointToCover(0.6, 0.5, 1280, 720, 390, 844, false);
  assert.ok(right.x > 0.75, `expected cropped x > 0.75, got ${right.x}`);
});

test('shouldPourBottle only pours when bottle is dragged right above the beaker mouth', () => {
  // Directly above the beaker mouth in the beaker Z plane on portrait phone (vesselZ = -1.75)
  assert.equal(
    shouldPourBottle({
      bottleX: 0.2,
      bottleY: 2.1,
      bottleZ: -1.67,
      vesselZ: -1.75,
      ndcDistToVessel: 0.1,
      isHandPourGesture: false,
    }),
    true,
  );

  // Hand actively tilting to pour WHILE STILL LOW / AWAY must NOT auto-pour!
  assert.equal(
    shouldPourBottle({
      bottleX: 0.4,
      bottleY: 0.9,
      bottleZ: 0.35,
      vesselZ: -1.75,
      ndcDistToVessel: 0.28,
      isHandPourGesture: true,
    }),
    false,
  );

  // Bottle lifted above beaker rim with tilted pour gesture pours cleanly
  assert.equal(
    shouldPourBottle({
      bottleX: 1.4,
      bottleY: 1.9,
      bottleZ: -1.6,
      vesselZ: -1.75,
      ndcDistToVessel: 0.2,
      isHandPourGesture: true,
    }),
    true,
  );

  // Bottle still resting on shelf should NOT accidentally pour
  assert.equal(
    shouldPourBottle({
      bottleX: -1.52,
      bottleY: 0,
      bottleZ: 1.45,
      vesselZ: -1.75,
      ndcDistToVessel: 0.75,
      isHandPourGesture: false,
    }),
    false,
  );
});
