'use strict';
/* Emberpost Dawn Run — render.js
   Chase view over a dawn valley: sky, ridges, river, rings, hazards,
   the strip, the mail plane, and a lit instrument panel. All canvas,
   all drawn in code, no assets. */

const VIEW = { w: 1280, h: 800, horizon: 330, focal: 560 };

function project(g, wx, wy, wz) {
  const p = g.plane;
  const dz = wz - p.z;
  if (dz < 4) return null;
  const scale = VIEW.focal / dz;
  return {
    x: VIEW.w / 2 + (wx - p.x * 0.82) * scale,
    y: VIEW.horizon - (wy - p.y) * scale + p.pitch * 46,
    scale, dz,
  };
}

function drawScene(ctx, g) {
  const shakeX = g.shake ? (Math.random() - 0.5) * 14 * g.shake : 0;
  const shakeY = g.shake ? (Math.random() - 0.5) * 10 * g.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, g);
  drawValley(ctx, g);
  drawCourse(ctx, g);
  drawPlane(ctx, g);
  ctx.restore();
  drawPanel(ctx, g);
}

function drawSky(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 190);
  grad.addColorStop(0, '#241a44');
  grad.addColorStop(0.45, '#5b3468');
  grad.addColorStop(0.78, '#c65d4e');
  grad.addColorStop(1, '#f2a65a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Dawn sun sitting in the notch of the valley, with a soft halo.
  const sunX = VIEW.w / 2 - g.plane.x * 0.35, sunY = VIEW.horizon - 58;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 210);
  halo.addColorStop(0, 'rgba(255,214,150,0.95)');
  halo.addColorStop(0.25, 'rgba(255,170,100,0.45)');
  halo.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
  ctx.fillStyle = '#ffe3ae';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();

  // Early stars fading out overhead, and two cloud bands catching light.
  ctx.fillStyle = 'rgba(255,240,220,0.75)';
  for (let i = 0; i < 46; i++) {
    const sx = (i * 173) % VIEW.w, sy = (i * 97) % 190;
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 16;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  cloudBand(ctx, 120 - (g.plane.z * 0.01) % 60, '#7a4470', 0.5);
  cloudBand(ctx, 205 - (g.plane.z * 0.02) % 80, '#a85a63', 0.55);
}

function cloudBand(ctx, y, colour, alpha) {
  ctx.fillStyle = colour;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 7; i++) {
    const cx = (i * 211 + y * 3) % (VIEW.w + 240) - 120;
    ctx.beginPath();
    ctx.ellipse(cx, y + (i % 3) * 14, 130, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawValley(ctx, g) {
  const p = g.plane;
  ctx.fillStyle = '#2c2145';
  ctx.fillRect(0, VIEW.horizon + 60, VIEW.w, VIEW.h - VIEW.horizon);
  const step = 160, reach = 5200;
  // Far snow range first, then both ridges as stepped silhouettes.
  ridgeLayer(ctx, g, -1, '#4a3566', 1.35);
  ridgeLayer(ctx, g, 1, '#4a3566', 1.35);
  ridgeLayer(ctx, g, -1, '#33264f', 1.0);
  ridgeLayer(ctx, g, 1, '#33264f', 1.0);

  // Valley floor: alternating meadow strips rushing underneath.
  for (let dz = reach; dz > 60; dz -= step) {
    const zNear = p.z + dz, zFar = p.z + dz + step;
    const a = project(g, -VALLEY_HALF, 0, zNear), b = project(g, VALLEY_HALF, 0, zNear);
    const c = project(g, VALLEY_HALF, 0, zFar), d = project(g, -VALLEY_HALF, 0, zFar);
    if (!a || !b || !c || !d) continue;
    const band = Math.floor(zNear / step) % 2 === 0;
    ctx.fillStyle = band ? '#3d5a44' : '#46654b';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
    // The river keeps the centreline honest.
    const r1 = project(g, Math.sin(zNear * 0.0016) * 38 - 9, 0, zNear);
    const r2 = project(g, Math.sin(zNear * 0.0016) * 38 + 9, 0, zNear);
    const r3 = project(g, Math.sin(zFar * 0.0016) * 38 + 9, 0, zFar);
    const r4 = project(g, Math.sin(zFar * 0.0016) * 38 - 9, 0, zFar);
    if (r1 && r2 && r3 && r4) {
      ctx.fillStyle = 'rgba(140,190,215,0.8)';
      ctx.beginPath();
      ctx.moveTo(r1.x, r1.y); ctx.lineTo(r2.x, r2.y); ctx.lineTo(r3.x, r3.y); ctx.lineTo(r4.x, r4.y);
      ctx.closePath(); ctx.fill();
    }
  }
  drawPines(ctx, g);
}

function ridgeLayer(ctx, g, side, colour, lift) {
  const p = g.plane;
  const crestPts = [], footPts = [];
  for (let dz = 5200; dz >= 120; dz -= 160) {
    const z = p.z + dz;
    const foot = project(g, side * VALLEY_HALF, 0, z);
    const crest = project(g, side * (VALLEY_HALF + 130), ridgeHeight(z, side) * lift * 0.72, z);
    if (!foot || !crest) continue;
    crestPts.push(crest);
    footPts.push(foot);
  }
  if (crestPts.length < 2) return;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(crestPts[0].x, crestPts[0].y);
  for (const pt of crestPts) ctx.lineTo(pt.x, pt.y);
  for (let i = footPts.length - 1; i >= 0; i--) ctx.lineTo(footPts[i].x, footPts[i].y);
  ctx.lineTo(side < 0 ? -80 : VIEW.w + 80, VIEW.h + 40);
  ctx.closePath(); ctx.fill();
  // Snow line along the near crest.
  if (lift === 1.0) {
    ctx.strokeStyle = 'rgba(245,238,230,0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    crestPts.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
  }
}

function drawPines(ctx, g) {
  const p = g.plane;
  for (let i = 0; i < 42; i++) {
    const z = p.z + 140 + ((i * 389 + Math.floor(p.z / 389) * 389) % 2600);
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (58 + (i * 53) % 82);
    const base = project(g, x, 0, z);
    if (!base || base.y > VIEW.h + 40) continue;
    const h = 15 * base.scale;
    if (h < 3) continue;
    ctx.fillStyle = '#24382c';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h);
    ctx.lineTo(base.x - h * 0.32, base.y);
    ctx.lineTo(base.x + h * 0.32, base.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawCourse(ctx, g) {
  drawStrip(ctx, g);
  for (const can of g.course.cans) if (!can.taken) drawCan(ctx, g, can);
  for (const h of g.course.hazards) if (!h.hit) drawHazard(ctx, g, h);
  // Rings far to near so the next one sits on top.
  const rings = g.course.rings.slice().sort((a, b) => b.z - a.z);
  for (const ring of rings) drawRing(ctx, g, ring);
}

function drawRing(ctx, g, ring) {
  const c = project(g, ring.x, ring.y, ring.z);
  if (!c || c.dz > 4200 || c.dz < 70) return;
  const r = ring.r * c.scale;
  const isNext = g.course.rings[g.nextRing] === ring;
  ctx.save();
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.strokeStyle = ring.passed ? 'rgba(120,220,150,0.55)'
    : ring.missed ? 'rgba(150,140,160,0.4)'
    : isNext ? '#ffb84d' : 'rgba(255,184,77,0.55)';
  if (isNext) { ctx.shadowColor = '#ff9d2e'; ctx.shadowBlur = 22; }
  ctx.beginPath(); ctx.ellipse(c.x, c.y, r, r * 0.92, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  if (isNext && r > 14) {
    // Guide chevrons point at the ring you owe the valley next.
    ctx.fillStyle = '#ffd9a0';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(c.x + s * (r + 26), c.y);
      ctx.lineTo(c.x + s * (r + 46), c.y - 13);
      ctx.lineTo(c.x + s * (r + 46), c.y + 13);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function drawCan(ctx, g, can) {
  const c = project(g, can.x, can.y + Math.sin(g.time * 2 + can.z) * 3, can.z);
  if (!c || c.dz > 2600) return;
  const s = Math.max(3, 9 * c.scale);
  ctx.fillStyle = '#c8402e';
  ctx.fillRect(c.x - s * 0.7, c.y - s, s * 1.4, s * 2);
  ctx.fillStyle = '#f4ead3';
  ctx.fillRect(c.x - s * 0.7, c.y - s * 0.25, s * 1.4, s * 0.5);
  ctx.strokeStyle = 'rgba(255,220,170,0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(c.x - s * 0.7, c.y - s, s * 1.4, s * 2);
}

function drawHazard(ctx, g, h) {
  if (h.kind === 'tower') {
    const base = project(g, h.x, 0, h.z), top = project(g, h.x, 92, h.z);
    if (!base || !top || base.dz > 3000) return;
    ctx.strokeStyle = '#2b2038';
    ctx.lineWidth = Math.max(2, 5 * base.scale);
    ctx.beginPath();
    ctx.moveTo(base.x - 14 * base.scale, base.y); ctx.lineTo(top.x, top.y);
    ctx.moveTo(base.x + 14 * base.scale, base.y); ctx.lineTo(top.x, top.y);
    ctx.stroke();
    ctx.fillStyle = '#57406b';
    const w = 30 * top.scale;
    ctx.fillRect(top.x - w / 2, top.y - w * 0.55, w, w * 0.55);
    ctx.fillStyle = Math.sin(g.time * 4 + h.phase) > 0 ? '#ff5347' : '#7a2a24';
    ctx.beginPath(); ctx.arc(top.x, top.y - w * 0.7, Math.max(2, 4 * top.scale), 0, Math.PI * 2); ctx.fill();
  } else if (h.kind === 'storm') {
    const c = project(g, h.x, h.y, h.z);
    if (!c || c.dz > 3000) return;
    const r = 46 * c.scale;
    ctx.fillStyle = 'rgba(52,42,78,0.88)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(c.x + (i - 2) * r * 0.55, c.y + (i % 2) * r * 0.22, r * 0.62, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (Math.sin(g.time * 7 + h.phase) > 0.86) {
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y + r * 0.3); ctx.lineTo(c.x - r * 0.2, c.y + r * 0.8);
      ctx.lineTo(c.x + r * 0.12, c.y + r * 0.85); ctx.lineTo(c.x - r * 0.1, c.y + r * 1.35);
      ctx.stroke();
    }
  } else {
    const bx = h.x + Math.sin(g.time * 0.9 + h.phase) * 26;
    for (let i = 0; i < 7; i++) {
      const c = project(g, bx + (i % 3 - 1) * 13, h.y + Math.floor(i / 3) * 8, h.z + i * 7);
      if (!c || c.dz > 2400) continue;
      const s = Math.max(2, 7 * c.scale);
      const flap = Math.sin(g.time * 11 + i * 1.7) * s * 0.55;
      ctx.strokeStyle = '#241a33'; ctx.lineWidth = Math.max(1.5, s * 0.22);
      ctx.beginPath();
      ctx.moveTo(c.x - s, c.y - flap); ctx.lineTo(c.x, c.y); ctx.lineTo(c.x + s, c.y - flap);
      ctx.stroke();
    }
  }
}

function drawStrip(ctx, g) {
  const z0 = g.course.stripZ - 260, z1 = g.course.stripZ + 420;
  const a = project(g, -30, 0, z0), b = project(g, 30, 0, z0);
  const c = project(g, 30, 0, z1), d = project(g, -30, 0, z1);
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = '#4c4453';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f4ead3';
  for (let i = 0; i < 7; i++) {
    const z = z0 + 60 + i * 88;
    const p1 = project(g, 0, 0, z), p2 = project(g, 0, 0, z + 42);
    if (!p1 || !p2) continue;
    ctx.lineWidth = Math.max(1.5, 4.5 * p1.scale);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  // Threshold lamps so the strip reads from a long way out.
  for (const sx of [-32, 32]) {
    const lamp = project(g, sx, 3, z0);
    if (!lamp) continue;
    ctx.fillStyle = '#7dffb0';
    ctx.shadowColor = '#3dff7d'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(2, 4 * lamp.scale), 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawPlane(ctx, g) {
  const p = g.plane;
  const cx = VIEW.w / 2, cy = 560 - p.pitch * 60;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.62);
  const prop = Math.sin(g.time * 55) * 0.5 + 0.5;

  // Tailplane and fin behind the wing line.
  ctx.fillStyle = '#8c3b2e';
  ctx.beginPath();
  ctx.moveTo(-58, 34); ctx.lineTo(58, 34); ctx.lineTo(34, 52); ctx.lineTo(-34, 52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8473a';
  ctx.beginPath();
  ctx.moveTo(-7, 44); ctx.lineTo(0, -6); ctx.lineTo(9, 44);
  ctx.closePath(); ctx.fill();

  // Main wing with cream tips and a mail stripe.
  const wing = ctx.createLinearGradient(-260, 0, 260, 0);
  wing.addColorStop(0, '#7c3329'); wing.addColorStop(0.5, '#c05a3c'); wing.addColorStop(1, '#7c3329');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-262, -6); ctx.lineTo(-70, 14); ctx.lineTo(70, 14); ctx.lineTo(262, -6);
  ctx.lineTo(252, 16); ctx.lineTo(60, 34); ctx.lineTo(-60, 34); ctx.lineTo(-252, 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4ead3';
  ctx.fillRect(-262, -6, 44, 20); ctx.fillRect(218, -6, 44, 20);
  ctx.fillStyle = '#f2a65a';
  ctx.fillRect(-150, 6, 300, 6);

  // Fuselage, canopy glass catching the dawn, mail sack bulge.
  const body = ctx.createLinearGradient(0, -46, 0, 58);
  body.addColorStop(0, '#d9764f'); body.addColorStop(1, '#8c3b2e');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 8, 42, 56, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e4a63';
  ctx.beginPath(); ctx.ellipse(0, -18, 27, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,205,150,0.75)';
  ctx.beginPath(); ctx.ellipse(-9, -30, 11, 16, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.ellipse(0, 38, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b84d3d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-24, 38); ctx.lineTo(24, 38); ctx.stroke();

  // Propeller blur disc and spinner.
  ctx.fillStyle = `rgba(240,230,215,${0.10 + prop * 0.08})`;
  ctx.beginPath(); ctx.ellipse(0, -52, 66, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c33';
  ctx.beginPath(); ctx.ellipse(0, -52, 11, 8, 0, 0, Math.PI * 2); ctx.fill();

  // Wingtip lamps: port red, starboard green, strobing.
  const strobe = Math.sin(g.time * 6) > 0.55;
  ctx.fillStyle = '#ff5347'; ctx.shadowColor = '#ff5347'; ctx.shadowBlur = strobe ? 16 : 4;
  ctx.beginPath(); ctx.arc(-258, 4, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4dff88'; ctx.shadowColor = '#4dff88';
  ctx.beginPath(); ctx.arc(258, 4, 5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawPanel(ctx, g) {
  const p = g.plane;
  // Top strip: the three numbers a pilot actually reads.
  ctx.fillStyle = 'rgba(24,16,38,0.72)';
  roundRect(ctx, 318, 18, 644, 58, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(242,166,90,0.55)'; ctx.lineWidth = 1.5;
  roundRect(ctx, 318, 18, 644, 58, 12); ctx.stroke();
  const alt = Math.round(p.y * 3.28), knots = Math.round(p.speed * 1.94);
  const hdg = String(Math.round(p.heading) % 360).padStart(3, '0');
  readout(ctx, 430, 'ALT', alt + ' ft');
  readout(ctx, 640, 'SPD', knots + ' kt');
  readout(ctx, 850, 'HDG', hdg + '°');
  drawCompass(ctx, g);

  // Score and ring tally, top corners.
  ctx.fillStyle = 'rgba(24,16,38,0.66)';
  roundRect(ctx, 22, 18, 292, 86, 12); ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '700 34px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(String(g.score), 42, 62);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#cbb8e8';
  ctx.fillText(`SORTIE ${g.sortie} · RINGS ${g.ringsHit}/${g.course.ringCount}` +
    (g.combo > 1 ? ` · COMBO x${g.combo}` : ''), 42, 90);

  // Bottom instrument cluster: attitude, gauges, fuel and hull.
  ctx.fillStyle = 'rgba(24,16,38,0.78)';
  roundRect(ctx, 22, 612, 1236, 168, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(242,166,90,0.4)';
  roundRect(ctx, 22, 612, 1236, 168, 16); ctx.stroke();
  drawAttitude(ctx, g, 150, 696, 62);
  gauge(ctx, 330, 696, 58, knots / 210, knots, 'KNOTS');
  gauge(ctx, 490, 696, 58, alt / 920, alt, 'FEET');
  gauge(ctx, 650, 696, 58, p.throttle, Math.round(p.throttle * 100), 'THROTTLE %');
  bar(ctx, 790, 652, 400, 'FUEL', g.fuel, g.fuel < 24 ? '#ff5347' : '#f2a65a');
  bar(ctx, 790, 706, 400, 'HULL', g.hull, g.hull < 30 ? '#ff5347' : '#7fc98a');
  ctx.fillStyle = '#cbb8e8'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'left';
  const toStrip = Math.max(0, Math.round(g.course.stripZ - p.z));
  ctx.fillText(g.mode === 'land'
    ? `STRIP ${toStrip} m — centre, low, under 128 kt`
    : `NEXT RING ${g.nextRing < g.course.ringCount
        ? Math.max(0, Math.round(g.course.rings[g.nextRing].z - p.z)) + ' m' : '—'}`,
    790, 762);

  if (g.messageClock > 0 && g.mode !== 'done') {
    ctx.globalAlpha = Math.min(1, g.messageClock);
    ctx.fillStyle = 'rgba(24,16,38,0.72)';
    ctx.font = '600 21px Georgia, serif';
    const w = ctx.measureText(g.message).width + 90;
    roundRect(ctx, VIEW.w / 2 - w / 2, 138, w, 44, 22); ctx.fill();
    ctx.fillStyle = '#ffe3ae';
    ctx.font = '600 21px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(g.message, VIEW.w / 2, 167);
    ctx.globalAlpha = 1;
  }
}

function readout(ctx, x, label, value) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9b8fb8'; ctx.font = '600 13px Georgia, serif';
  ctx.fillText(label, x, 40);
  ctx.fillStyle = '#ffe3ae'; ctx.font = '700 27px Georgia, serif';
  ctx.fillText(value, x, 68);
}

function drawCompass(ctx, g) {
  const cx = VIEW.w / 2, y = 92;
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - 210, y - 4, 420, 30); ctx.clip();
  ctx.fillStyle = 'rgba(24,16,38,0.55)';
  ctx.fillRect(cx - 210, y - 4, 420, 30);
  ctx.font = '600 15px Georgia, serif'; ctx.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 15) {
    const heading = ((Math.round(g.plane.heading / 15) * 15 + d) % 360 + 360) % 360;
    const x = cx + (d - (g.plane.heading % 15)) * 3.4;
    ctx.fillStyle = names[heading] ? '#ffd9a0' : '#8d7fb0';
    ctx.fillText(names[heading] || String(Math.round(heading / 10)), x, y + 17);
  }
  ctx.restore();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.moveTo(cx - 7, y - 8); ctx.lineTo(cx + 7, y - 8); ctx.lineTo(cx, y + 2);
  ctx.closePath(); ctx.fill();
}

function drawAttitude(ctx, g, cx, cy, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-g.plane.bank * 0.8);
  ctx.translate(0, g.plane.pitch * 52);
  ctx.fillStyle = '#7a9cc4'; ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 1.6);
  ctx.fillStyle = '#6b4a35'; ctx.fillRect(-r * 1.6, 0, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#f4ead3'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, 0); ctx.lineTo(r * 1.6, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#f2a65a'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 10, cy); ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx + 10, cy); ctx.lineTo(cx + 34, cy);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244,234,211,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  label(ctx, cx, cy + r + 20, 'ATTITUDE');
}

function gauge(ctx, cx, cy, r, frac, value, name) {
  const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
  ctx.strokeStyle = 'rgba(203,184,232,0.35)'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(cx, cy, r - 8, start, start + sweep); ctx.stroke();
  ctx.strokeStyle = frac > 0.85 ? '#ff8a5c' : '#ffb84d';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 8, start, start + sweep * clamp(frac, 0, 1));
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = start + sweep * i / 10;
    ctx.strokeStyle = 'rgba(244,234,211,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20));
    ctx.lineTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14));
    ctx.stroke();
  }
  const needle = start + sweep * clamp(frac, 0, 1);
  ctx.strokeStyle = '#ffe3ae'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 24), cy + Math.sin(needle) * (r - 24));
  ctx.stroke();
  ctx.fillStyle = '#ffe3ae'; ctx.font = '700 22px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(String(value), cx, cy + 34);
  label(ctx, cx, cy + r + 20, name);
}

function bar(ctx, x, y, w, name, value, colour) {
  ctx.fillStyle = '#9b8fb8'; ctx.font = '600 14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(name, x, y - 8);
  ctx.fillStyle = 'rgba(203,184,232,0.22)';
  roundRect(ctx, x, y, w, 16, 8); ctx.fill();
  ctx.fillStyle = colour;
  if (value > 0) { roundRect(ctx, x, y, w * clamp(value, 0, 100) / 100, 16, 8); ctx.fill(); }
  ctx.fillStyle = '#ffe3ae'; ctx.font = '700 16px Georgia, serif';
  ctx.fillText(Math.round(value) + '', x + w + 12, y + 14);
}

function label(ctx, x, y, text) {
  ctx.fillStyle = '#9b8fb8'; ctx.font = '600 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
