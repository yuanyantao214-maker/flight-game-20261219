'use strict';
/* Emberpost Dawn Run — main.js
   Boot, keyboard and mouse input, the frame loop, and the title /
   debrief screens that wrap each sortie. */

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const keys = new Set();
const pointer = { down: false, x: 0, y: 0 };
let screen = 'title';           // title | fly | debrief
let game = newSortie(1, 0);
let paused = false;
let lastStamp = 0;

function readInput() {
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  const up = keys.has('ArrowUp') || keys.has('KeyW');
  const down = keys.has('ArrowDown') || keys.has('KeyS');
  return {
    bank: (right ? 1 : 0) - (left ? 1 : 0),
    pitch: (up ? 1 : 0) - (down ? 1 : 0),
    throttleUp: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    throttleDown: keys.has('ControlLeft') || keys.has('ControlRight'),
    steerX: pointer.down ? clamp((pointer.x / VIEW.w - 0.5) * 2.4, -1, 1) : 0,
    steerY: pointer.down ? clamp((0.52 - pointer.y / VIEW.h) * 2.2, -1, 1) : 0,
  };
}

function frame(stamp) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastStamp ? (stamp - lastStamp) / 1000 : 0.016);
  lastStamp = stamp;
  if (screen === 'fly' && !paused) {
    stepFlight(game, readInput(), dt);
    if (game.mode === 'done') screen = 'debrief';
  }
  drawScene(ctx, game);
  if (screen === 'title') drawTitle(ctx);
  if (screen === 'debrief') drawDebrief(ctx);
  if (paused && screen === 'fly') drawPaused(ctx);
}

function startSortie(sortie, score) {
  game = newSortie(sortie, score);
  screen = 'fly';
  paused = false;
}

function drawTitle(ctx) {
  shade(ctx, 0.34);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText('EMBERPOST', VIEW.w / 2, 238);
  ctx.font = 'italic 40px Georgia, serif';
  ctx.fillStyle = '#f2a65a';
  ctx.fillText('— dawn run —', VIEW.w / 2, 292);
  ctx.font = '22px Georgia, serif';
  ctx.fillStyle = '#f4ead3';
  ctx.fillText('One mail plane, one valley, first light. Thread every amber ring,', VIEW.w / 2, 356);
  ctx.fillText('mind the fuel and the gusts, then put her down on the strip.', VIEW.w / 2, 388);
  ctx.font = '600 19px Georgia, serif';
  ctx.fillStyle = '#cbb8e8';
  ctx.fillText('← → or A D bank · ↑ ↓ climb and sink · Shift / Ctrl throttle · hold mouse to steer', VIEW.w / 2, 452);
  pulse(ctx, 'Press Enter or click to take off', 530);
}

function drawDebrief(ctx) {
  shade(ctx, 0.42);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.landed ? '#a8e6b0' : '#ffb0a0';
  ctx.font = '700 58px Georgia, serif';
  ctx.fillText(game.landed ? 'MAIL DELIVERED' : 'SORTIE OVER', VIEW.w / 2, 232);
  ctx.font = '23px Georgia, serif';
  ctx.fillStyle = '#f4ead3';
  wrapText(ctx, game.verdict, VIEW.w / 2, 292, 820, 32);
  ctx.font = '600 24px Georgia, serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(
    `Score ${game.score} · Rings ${game.ringsHit}/${game.course.ringCount}` +
    ` · Best combo x${game.bestCombo} · Fuel ${Math.round(game.fuel)} · Hull ${Math.round(game.hull)}`,
    VIEW.w / 2, 408);
  pulse(ctx, game.landed
    ? 'Enter — next sortie, more rings and worse weather'
    : 'Enter — fly the dawn run again', 486);
}

function drawPaused(ctx) {
  shade(ctx, 0.4);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillText('PAUSED', VIEW.w / 2, 380);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#f4ead3';
  ctx.fillText('The valley waits. Press P to fly on.', VIEW.w / 2, 428);
}

function shade(ctx, alpha) {
  ctx.fillStyle = `rgba(18,11,32,${alpha})`;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function pulse(ctx, text, y) {
  ctx.globalAlpha = 0.72 + Math.sin(performance.now() / 380) * 0.28;
  ctx.fillStyle = '#ffe3ae';
  ctx.font = '700 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.w / 2, y);
  ctx.globalAlpha = 1;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth && line) {
      ctx.fillText(line.trim(), x, yy);
      line = ''; yy += lineHeight;
    }
    line += word + ' ';
  }
  ctx.fillText(line.trim(), x, yy);
}

addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  keys.add(event.code);
  if (event.code === 'KeyP' && screen === 'fly') paused = !paused;
  if (event.code === 'Enter' || event.code === 'Space') advance();
});
addEventListener('keyup', (event) => keys.delete(event.code));

function advance() {
  if (screen === 'title') startSortie(1, 0);
  else if (screen === 'debrief') {
    if (game.landed) startSortie(game.sortie + 1, game.score);
    else startSortie(1, 0);
  }
}

function toCanvas(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = (event.clientX - rect.left) / rect.width * VIEW.w;
  pointer.y = (event.clientY - rect.top) / rect.height * VIEW.h;
}
canvas.addEventListener('pointerdown', (event) => {
  toCanvas(event);
  pointer.down = true;
  if (screen !== 'fly') advance();
});
addEventListener('pointermove', toCanvas);
addEventListener('pointerup', () => { pointer.down = false; });

/* Screenshot poses: ?shot=cover|rings|landing|title parks the plane at a
   photogenic moment so the maker can capture real renders headlessly. */
function applyShotPose() {
  const shot = new URLSearchParams(location.search).get('shot');
  if (!shot) return;
  if (shot === 'title') { screen = 'title'; return; }
  startSortie(2, 1240);
  const ring = game.course.rings[2];
  game.nextRing = 2;
  game.ringsHit = 2;
  game.combo = 2;
  game.plane.z = ring.z - 340;
  game.plane.x = ring.x - 26;
  game.plane.y = ring.y + 8;
  game.plane.bank = 0.34;
  game.plane.speed = 74;
  game.fuel = 68; game.hull = 84;
  if (shot === 'rings') {
    game.plane.z = ring.z - 240;
    game.plane.bank = -0.28;
    say(game, 'Dead centre! +183');
  }
  if (shot === 'landing') {
    game.mode = 'land';
    game.nextRing = game.course.ringCount;
    game.ringsHit = game.course.ringCount;
    game.plane.z = game.course.stripZ - 780;
    game.plane.x = 12; game.plane.y = 38;
    game.plane.bank = 0.1; game.plane.speed = 52;
    say(game, 'All rings done — line up on the strip, low and slow.');
  }
  if (shot === 'cover') say(game, 'Thread the amber rings — mail first, glory second.');
}

applyShotPose();
requestAnimationFrame(frame);
