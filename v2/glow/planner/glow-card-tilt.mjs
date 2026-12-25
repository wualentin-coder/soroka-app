import { attitude, lean } from './glow-background-tilt.mjs';

// Карточка поворачивается вслед за телефоном, пальцем или мышью. Стили читают --tx и --ty от −1 до 1.
const sensor = window.DeviceOrientationEvent;
const asks = typeof sensor?.requestPermission === 'function';
let answered = false;

/** Карточка сама медленно покачивается; датчик, палец и мышь складываются с этим движением.
 *  Захваченную карточку можно повернуть на полный оборот, отпущенная возвращается лицом.
 *  Без анимаций в системе она не движется сама, но руку слушается.
 *  paint(x, y, spin, time) рисует плёнку под новый угол, turns прокручивает карточку: −.5 показывает сначала рубашку. */
export function tiltCard(stage, card, { paint = () => {}, turns = 0 } = {}) {
  let drift = [0, 0], lean_ = null, neutral = null, frame = 0, timer = 0, held = false, x = 0, y = 0, goalX = 0, goalY = 0, lastTime = 0, lastPaint = 0, clock = 0, sway = 0, spin = turns, rest = 0, grip = null, turned = false, speedX = 0, speedY = 0;
  const screen_ = card.closest('.screen'), slot = card.closest('.plslot');
  // По правилу Glow (DECISIONS 26.11): системный prefers-reduced-motion не отключает движение, только #phone.calm.
  const still = () => document.hidden || !!document.querySelector('#phone.calm');
  const away = () => still() || (screen_ && !screen_.classList.contains('on')) || !!slot?.inert; // прокрученная карточка тоже отдыхает
  function draw(time) {
    frame = 0;
    if (!card.isConnected) { stop(); return; }
    const step = Math.min(400, time - lastTime || 16), idle = away() || held ? 0 : 1;
    lastTime = time;
    clock += Math.min(64, step) / 1000;
    sway += (idle - sway) * (1 - Math.exp(-step / 500));
    // Поза, в которой телефон держат, за пару секунд становится прямой: карточка не остаётся перекошенной.
    if (lean_ && !held) {
      const ease = 1 - Math.exp(-step / 1800);
      drift = drift.map((value, i) => value + (lean_[i] - value) * ease);
      goalX = Math.max(-1, Math.min(1, lean_[0] - drift[0]));
      goalY = Math.max(-1, Math.min(1, lean_[1] - drift[1]));
    }
    if (still()) {
      const follow = 1 - Math.exp(-step / 90);
      x += (goalX - x) * follow;
      y += (goalY - y) * follow;
      speedX = speedY = 0;
    } else for (let k = 0, part = Math.min(64, step) / 4000; k < 4; k++) {
      // Карточка на пружине: чуть проскакивает и успокаивается, поэтому чувствуется её вес.
      speedX += ((goalX - x) * 170 - speedX * 17) * part; x += speedX * part;
      speedY += ((goalY - y) * 170 - speedY * 17) * part; y += speedY * part;
    }
    if (!grip?.turning) {
      spin = rest + (spin - rest) * Math.exp(-step / 330);
      if (Math.abs(spin - rest) < .002) spin = rest = 0;
    }
    // Сам по себе угол меняется медленно, для него хватает 30 кадров в секунду.
    const quick = held || spin || Math.abs(goalX - x) + Math.abs(goalY - y) > .02 || Math.abs(speedX) + Math.abs(speedY) > .08;
    const done = away() && sway < .01 && !spin && !held && Math.abs(goalX - x) + Math.abs(goalY - y) < .004; // последний кадр рисуется всегда
    if (quick || done || time - lastPaint > 30) {
      lastPaint = time;
      const angleX = x + Math.sin(clock * .85) * .3 * sway, angleY = y + Math.sin(clock * .57 + 1) * .15 * sway;
      card.style.setProperty('--tx', angleX.toFixed(3));
      card.style.setProperty('--ty', angleY.toFixed(3));
      card.style.setProperty('--spin', spin.toFixed(4));
      card.toggleAttribute('data-turned', !!spin);
      paint(angleX, angleY, spin, time);
    }
    if (done) timer = setTimeout(wake, still() ? 500 : 80);
    else frame = requestAnimationFrame(draw);
  }
  function wake() {
    clearTimeout(timer);
    if (!card.isConnected) { stop(); return; }
    if (away()) timer = setTimeout(wake, still() ? 500 : 80);
    else if (!frame) { lastTime = 0; frame = requestAnimationFrame(draw); }
  }
  function aim(nextX, nextY) {
    goalX = Math.max(-1, Math.min(1, nextX));
    goalY = Math.max(-1, Math.min(1, nextY));
    if (!frame) { lastTime = 0; frame = requestAnimationFrame(draw); }
  }
  function sample({ alpha, beta, gamma }) {
    if (!card.isConnected) { stop(); return; }
    if (held || still() || !Number.isFinite(beta) || !Number.isFinite(gamma)) return;
    const rotation = screen.orientation?.angle ?? 0, heading = Number.isFinite(alpha);
    const pose = attitude(heading ? alpha : 0, beta, gamma);
    if (!neutral || neutral.heading !== heading || neutral.rotation !== rotation) {
      neutral = { inverse: pose.inverse(), up: pose.m23, right: pose.m13, heading, rotation };
      return;
    }
    const tilt = lean(neutral, pose, rotation);
    lean_ = [tilt.x * 2.4, tilt.y * 2.4];
    aim(lean_[0] - drift[0], lean_[1] - drift[1]);
  }
  const point = event => {
    const box = stage.getBoundingClientRect();
    aim((event.clientX - box.left) / box.width * 2 - 1, (event.clientY - box.top) / box.height * 2 - 1);
  };
  const release = () => {
    if (grip?.turning) rest = Math.round(spin + Math.max(-1, Math.min(1, grip.speed * 260)));
    grip = null; held = false; neutral = lean_ = null; drift = [0, 0]; aim(0, 0);
  };
  stage.addEventListener('pointerdown', event => {
    if (event.button) return;
    held = true; turned = false;
    grip = { id: event.pointerId, x: event.clientX, last: event.clientX, time: event.timeStamp, from: spin, speed: 0, turning: false };
    point(event);
  });
  stage.addEventListener('pointermove', event => {
    if (!grip) { if (event.pointerType === 'mouse') point(event); return; }
    if (event.pointerId !== grip.id) return;
    const width = card.offsetWidth || 1;
    if (!grip.turning && Math.abs(event.clientX - grip.x) > 8) {
      grip.turning = turned = true; grip.x = event.clientX;
      stage.setPointerCapture(grip.id);
    }
    if (grip.turning) {
      const pass = Math.max(1, event.timeStamp - grip.time);
      grip.speed += ((event.clientX - grip.last) / width / 1.8 / pass - grip.speed) * .4;
      spin = grip.from + (event.clientX - grip.x) / width / 1.8;
      const box = stage.getBoundingClientRect();
      aim(0, (event.clientY - box.top) / box.height * 2 - 1);
    } else point(event);
    grip.last = event.clientX; grip.time = event.timeStamp;
  });
  for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, release);
  stage.addEventListener('pointerleave', () => { if (!grip?.turning) release(); });
  stage.addEventListener('dragstart', event => event.preventDefault());
  // Поворот не должен засчитываться как поглаживание.
  stage.addEventListener('click', event => { if (turned) { turned = false; event.stopPropagation(); event.preventDefault(); } }, true);
  const listen = () => window.addEventListener('deviceorientation', sample);
  function stop() {
    window.removeEventListener('deviceorientation', sample);
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = 0;
  }
  if (still()) spin = 0;
  card.style.setProperty('--spin', spin);
  card.toggleAttribute('data-turned', !!spin);
  wake();
  if (sensor && navigator.maxTouchPoints) {
    listen();
    // iPhone отдаёт датчик только после касания и вопроса системы. Спрашиваем один раз за запуск.
    if (asks) stage.addEventListener('click', () => {
      if (answered || still()) return;
      answered = true;
      sensor.requestPermission().catch(() => {});
    });
  }
  return stop;
}
