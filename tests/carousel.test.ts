import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BAND,
  COUPE_FILL,
  FLAVOURS,
  PROP_BOXES,
  PROPS_URL,
  RING_URL,
  STEP_DEG,
} from '../src/data/flavours.ts';
import {
  computeBowlState,
  computeLayoutMetrics,
  easeInOut,
  lerpRgb,
  parseHex,
} from '../src/utils/carouselMath.ts';

process.env.GELATO_TEST_NO_LISTEN = '1';

const indexPath = path.resolve(process.cwd(), 'index.html');
const html = fs.readFileSync(indexPath, 'utf8');

test('index.html loads exact Google Fonts and Vite module entry', () => {
  assert.match(html, /Dela\+Gothic\+One&family=Archivo:wght@500;600;700/);
  assert.match(html, /\/src\/main\.tsx/);
  assert.equal(FLAVOURS.length, 5);
  assert.equal(COUPE_FILL, 0.985);
  assert.ok(Math.abs(BAND - 0.8827027) < 1e-4);
  assert.equal(STEP_DEG, 72);
  assert.ok(RING_URL.startsWith('https://images.higgs.ai/'));
  assert.ok(PROPS_URL.startsWith('https://images.higgs.ai/'));
  assert.equal(Object.keys(PROP_BOXES).length, 5);
});

test('cubic-bezier(0.42, 0, 0.58, 1) easeInOut boundaries and symmetry', () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  assert.ok(Math.abs(easeInOut(0.5) - 0.5) < 1e-5);
  for (const x of [0.1, 0.25, 0.37, 0.75, 0.9]) {
    const sum = easeInOut(x) + easeInOut(1 - x);
    assert.ok(Math.abs(sum - 1) < 1e-5, `symmetry failed at x=${x}: sum=${sum}`);
  }
  let prev = 0;
  for (let i = 1; i <= 20; i++) {
    const cur = easeInOut(i / 20);
    assert.ok(cur > prev);
    prev = cur;
  }
});

test('color parsing and RGB interpolation match flavour palette', () => {
  assert.deepEqual([...parseHex('#9C8FD0')], [156, 143, 208]);
  assert.deepEqual([...parseHex('#E8A0B4')], [232, 160, 180]);
  assert.equal(lerpRgb([156, 143, 208], [232, 160, 180], 0), 'rgb(156, 143, 208)');
  assert.equal(lerpRgb([156, 143, 208], [232, 160, 180], 1), 'rgb(232, 160, 180)');
  assert.equal(lerpRgb([156, 143, 208], [232, 160, 180], 0.5), 'rgb(194, 152, 194)');
});

test('desktop, short-landscape, and portrait layout metrics match specification', () => {
  const d = computeLayoutMetrics(1440, 900);
  assert.equal(d.portrait, false);
  assert.equal(d.u, 1);
  assert.equal(d.R, 430);
  assert.equal(d.big, 470);
  assert.equal(d.small, 292);
  assert.equal(d.bowlY, 418);
  assert.equal(d.cx, 720);
  assert.equal(d.cy, -12);
  assert.equal(d.titleTargetW, 1062);

  const hd = computeLayoutMetrics(1440, 810);
  assert.equal(hd.portrait, false);
  assert.ok(Math.abs(hd.u - 0.9) < 1e-6);

  const shortL = computeLayoutMetrics(844, 390);
  assert.equal(shortL.portrait, false);
  assert.ok(Math.abs(shortL.u - 390 / 770) < 1e-6);

  const p = computeLayoutMetrics(390, 844);
  assert.equal(p.portrait, true);
  assert.equal(p.u, 1);
  assert.equal(p.stageW, 390);
  assert.equal(p.stageH, 844);
  assert.equal(p.R, 222);
  assert.equal(p.big, 262);
  assert.equal(p.small, 158);
  assert.equal(p.titleTargetW, 350);
  assert.ok(p.copyTop > p.bowlY + p.big / 2);
  assert.equal(p.titleTop, p.copyTop + 158);
});

test('five bowls sit at correct positions, scales, rotations, and z-order on the ring', () => {
  const m = computeLayoutMetrics(1440, 900);

  const b0 = computeBowlState(0, 0, m);
  assert.ok(Math.abs(b0.x - 720) < 1e-6);
  assert.ok(Math.abs(b0.y - 418) < 1e-6);
  assert.equal(b0.scale, 1);
  assert.equal(b0.rotation, 0);
  assert.equal(b0.zIndex, 104);

  const b1 = computeBowlState(1, 0, m);
  assert.ok(b1.x > 720);
  assert.ok(b1.y < 418);
  assert.ok(Math.abs(b1.scale - 292 / 470) < 1e-6);
  assert.equal(b1.rotation, -72);
  assert.equal(b1.zIndex, 84);

  const b4 = computeBowlState(4, 0, m);
  assert.ok(Math.abs(b4.x + b1.x - 1440) < 1e-6);
  assert.ok(Math.abs(b4.y - b1.y) < 1e-6);

  const b1Next = computeBowlState(1, 1, m);
  assert.ok(Math.abs(b1Next.x - 720) < 1e-6);
  assert.ok(Math.abs(b1Next.y - 418) < 1e-6);
  assert.equal(b1Next.scale, 1);
  assert.equal(b1Next.rotation, 0);
  assert.equal(b1Next.zIndex, 104);
});

test('all five flavours provide structured ingredients, allergens, and 3D PBR specs', () => {
  for (const flavour of FLAVOURS) {
    assert.ok(flavour.label.length > 0);
    assert.ok(flavour.bowlUrl.startsWith('https://images.higgs.ai/'));
    assert.ok(Array.isArray(flavour.ingredients) && flavour.ingredients.length >= 3);
    for (const entry of flavour.ingredients) {
      assert.ok(entry.group.length > 0);
      assert.ok(entry.items.length > 0);
    }
    assert.ok(Array.isArray(flavour.allergens) && flavour.allergens.length >= 1);
    assert.ok(flavour.note.length > 0);
    assert.equal(flavour.scoopColors.length, 3);
    assert.equal(flavour.scoopLabels.length, 3);
  }
});

test('Express concierge endpoint validates empty and oversized messages', async () => {
  const { createApp } = await import('../server.ts');
  const app = createApp();
  const server = app.listen(0);
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  try {
    const emptyRes = await fetch(`http://127.0.0.1:${port}/api/concierge/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
  assert.equal(emptyRes.status, 400);

    const longRes = await fetch(`http://127.0.0.1:${port}/api/concierge/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'a'.repeat(2005) }),
    });
    assert.equal(longRes.status, 400);
  } finally {
    server.close();
  }
});

test('order status lifecycle transitions and default notes behave deterministically', async () => {
  const {
    normalizeOrderStatus,
    getNextOrderStatus,
    getStatusDefaultNote,
    toTimestampMs,
    formatUpdateTime,
  } = await import('../src/lib/orderStatus.ts');

  assert.equal(normalizeOrderStatus('submitted'), 'Submitted');
  assert.equal(normalizeOrderStatus('Preparing'), 'Preparing');
  assert.equal(normalizeOrderStatus('Out for Delivery'), 'Out for Delivery');
  assert.equal(normalizeOrderStatus('Delivered'), 'Delivered');

  assert.equal(getNextOrderStatus('submitted'), 'Preparing');
  assert.equal(getNextOrderStatus('Preparing'), 'Out for Delivery');
  assert.equal(getNextOrderStatus('Out for Delivery'), 'Delivered');
  assert.equal(getNextOrderStatus('Delivered'), null);

  assert.match(getStatusDefaultNote('Preparing', 'Pickup at 6pm'), /Pickup at 6pm/);
  assert.match(getStatusDefaultNote('Out for Delivery'), /Chilled courier/);
  assert.match(getStatusDefaultNote('Delivered'), /Delivered fresh/);

  assert.equal(toTimestampMs(null), Number.MAX_SAFE_INTEGER);
  assert.equal(toTimestampMs({ toMillis: () => 1700000000000 }), 1700000000000);
  assert.equal(formatUpdateTime(null), 'Just now');
});
