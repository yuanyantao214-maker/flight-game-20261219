'use strict';
/* Emberpost Dawn Run — flight.js
   Aircraft state and the rules of a sortie: throttle, bank, gusts,
   fuel and hull, ring scoring, hazards, and the landing judgement. */

function newSortie(sortie, score) {
  return {
    mode: 'fly',              // fly | land | done
    sortie, score, combo: 0, bestCombo: 0,
    course: buildCourse(sortie),
    nextRing: 0, ringsHit: 0, ringsMissed: 0,
    plane: {
      x: 0, y: 125, z: 0, bank: 0, pitch: 0,
      speed: 62, throttle: 0.55, heading: 352,
    },
    fuel: 100, hull: 100,
    gust: 0, gustClock: 2.5,
    message: 'Thread the amber rings — mail first, glory second.',
    messageClock: 4, shake: 0, time: 0, verdict: '',
  };
}

function stepFlight(g, input, dt) {
  const p = g.plane;
  g.time += dt;
  if (g.messageClock > 0) g.messageClock -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);

  // Throttle and speed: the engine answers slowly, drag answers always.
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  const targetSpeed = 34 + p.throttle * 72 - p.pitch * 16;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.7);

  // Bank turns the nose; pitch trades speed for height.
  const bankTarget = input.bank * 0.85 + (input.steerX || 0) * 0.7;
  p.bank += (bankTarget - p.bank) * Math.min(1, dt * 5);
  const pitchTarget = input.pitch * 0.5 + (input.steerY || 0) * 0.45;
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 4);
  p.heading = (p.heading + p.bank * dt * 14 + 360) % 360;

  // Gusts arrive in spells and shove the airframe sideways.
  g.gustClock -= dt;
  if (g.gustClock <= 0) {
    g.gustClock = 2 + Math.random() * 3.5;
    g.gust = (Math.random() - 0.5) * (10 + g.sortie * 4);
    if (Math.abs(g.gust) > 7) say(g, g.gust > 0 ? 'Gust off the east ridge!' : 'Gust off the west ridge!');
  }
  g.gust *= Math.pow(0.35, dt);

  const prevZ = p.z;
  p.z += p.speed * dt;
  p.x += (Math.sin(p.bank) * p.speed * 0.62 + g.gust) * dt;
  p.y += p.pitch * p.speed * 0.42 * dt - (p.speed < 42 ? (42 - p.speed) * 0.22 * dt : 0);
  p.x = clamp(p.x, -VALLEY_HALF - 30, VALLEY_HALF + 30);
  p.y = clamp(p.y, 6, 280);

  // Fuel burns with throttle; an empty tank turns the run into a glide.
  g.fuel = Math.max(0, g.fuel - dt * (0.55 + p.throttle * 1.15));
  if (g.fuel === 0) { p.throttle = 0; if (p.speed < 40) return finish(g, 'Out of fuel over the pines. The mail walks home.'); }
  if (p.y <= 8 && g.mode === 'fly') return finish(g, 'You clipped the valley floor.');
  if (Math.abs(p.x) > VALLEY_HALF + 18 && p.y < ridgeHeight(p.z, Math.sign(p.x))) {
    return finish(g, 'The ridge always wins that argument.');
  }

  judgeRings(g, prevZ);
  judgePickups(g);
  judgeHazards(g, dt);

  if (g.mode === 'fly' && g.nextRing >= g.course.ringCount) {
    g.mode = 'land';
    say(g, 'All rings done — line up on the strip, low and slow.');
  }
  if (g.mode === 'land' && p.z >= g.course.stripZ) judgeLanding(g);
  return g;
}

function say(g, text) { g.message = text; g.messageClock = 3.2; }

function judgeRings(g, prevZ) {
  const ring = g.course.rings[g.nextRing];
  if (!ring || prevZ >= ring.z || g.plane.z < ring.z) return;
  const dx = g.plane.x - ring.x, dy = g.plane.y - ring.y;
  const off = Math.hypot(dx, dy);
  if (off <= ring.r) {
    ring.passed = true; g.ringsHit += 1; g.combo += 1;
    g.bestCombo = Math.max(g.bestCombo, g.combo);
    const centre = 1 - off / ring.r;
    const points = Math.round(60 + centre * 90 + g.combo * 15);
    g.score += points;
    say(g, centre > 0.8 ? `Dead centre! +${points}` : `Through the ring +${points}`);
  } else {
    ring.missed = true; g.ringsMissed += 1; g.combo = 0;
    g.score = Math.max(0, g.score - 40);
    say(g, 'Missed a ring — the village below waves anyway. -40');
  }
  g.nextRing += 1;
}

function judgePickups(g) {
  for (const can of g.course.cans) {
    if (can.taken || Math.abs(g.plane.z - can.z) > 26) continue;
    if (Math.hypot(g.plane.x - can.x, g.plane.y - can.y) < 30) {
      can.taken = true;
      g.fuel = Math.min(100, g.fuel + 34);
      g.score += 25;
      say(g, 'Fuel can snagged +34 fuel, +25');
    }
  }
}

function judgeHazards(g, dt) {
  for (const h of g.course.hazards) {
    if (h.hit || Math.abs(g.plane.z - h.z) > 30) continue;
    const hx = h.kind === 'birds' ? h.x + Math.sin(g.time * 0.9 + h.phase) * 26 : h.x;
    const hy = h.kind === 'tower' ? Math.min(g.plane.y, 90) : h.y;
    if (Math.hypot(g.plane.x - hx, g.plane.y - hy) < 26) {
      h.hit = true;
      const damage = h.kind === 'storm' ? 16 : h.kind === 'tower' ? 22 : 10;
      g.hull -= damage; g.shake = 1; g.combo = 0;
      say(g, h.kind === 'storm' ? 'Storm cell chewed the wing!' :
             h.kind === 'tower' ? 'You grazed the lookout tower!' :
             'Bird strike — feathers everywhere!');
      if (g.hull <= 0) finish(g, 'The airframe gave up before the mail did.');
    }
  }
}

function judgeLanding(g) {
  const p = g.plane;
  const knots = Math.round(p.speed * 1.94);
  if (Math.abs(p.x) > 34) return finish(g, 'Down in the meadow beside the strip. Close, not landed.');
  if (p.y > 46) return finish(g, 'You floated clean over the strip and into the story books.');
  if (knots > 128) return finish(g, `Touched at ${knots}kt — the fence at the far end disagreed.`);
  const bonus = Math.round(150 + g.fuel * 1.2 + g.hull * 1.5 + (128 - knots));
  g.score += bonus;
  finish(g, `Down centred at ${knots}kt. Mail delivered, bonus +${bonus}.`, true);
}

function finish(g, verdict, landed) {
  g.mode = 'done';
  g.verdict = verdict;
  g.landed = !!landed;
  return g;
}
