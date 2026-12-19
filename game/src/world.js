'use strict';
/* Emberpost Dawn Run — world.js
   The valley course: seeded ring line, hazards, fuel cans, the strip,
   and the ridge profile the renderer draws. Pure data, no drawing. */

function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VALLEY_HALF = 150;      // metres from centreline to the ridge foot
const RING_GAP = 420;         // metres between rings along the course

function buildCourse(sortie) {
  const rand = mulberry(20261219 + sortie * 7919);
  const ringCount = 7 + sortie * 2;
  const rings = [];
  let x = 0, y = 120;
  for (let i = 0; i < ringCount; i++) {
    x = clamp(x + (rand() - 0.5) * 150, -105, 105);
    y = clamp(y + (rand() - 0.5) * 95, 55, 215);
    rings.push({
      z: 650 + i * RING_GAP, x, y,
      r: Math.max(26, 40 - sortie * 2.2),
      passed: false, missed: false,
    });
  }
  const stripZ = 650 + ringCount * RING_GAP + 900;
  const hazards = [];
  const kinds = ['tower', 'storm', 'birds'];
  for (let i = 0; i < 4 + sortie; i++) {
    hazards.push({
      kind: kinds[i % kinds.length],
      z: 900 + rand() * (stripZ - 1600),
      x: (rand() - 0.5) * 210,
      y: 60 + rand() * 150,
      hit: false, phase: rand() * Math.PI * 2,
    });
  }
  const cans = [];
  for (let i = 0; i < 3 + Math.floor(sortie / 2); i++) {
    cans.push({
      z: 1000 + rand() * (stripZ - 1800),
      x: (rand() - 0.5) * 190,
      y: 55 + rand() * 140,
      taken: false,
    });
  }
  return { rings, hazards, cans, stripZ, ringCount };
}

/* Ridge height at a distance along the valley, for one side. Layered
   sines give a hand-drawn feel and never repeat inside one sortie. */
function ridgeHeight(z, side) {
  const s = side > 0 ? 1.7 : 0.4;
  return 150
    + 70 * Math.sin(z * 0.0011 + s)
    + 45 * Math.sin(z * 0.0027 + s * 2.3)
    + 22 * Math.sin(z * 0.0061 + s * 4.1);
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
