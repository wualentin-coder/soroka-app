import { seedOf } from './glow-plants-light.mjs';

// Один файл на весь раздел. Отрезки в секундах, громкость до общей регулировки.
const single = [[.05, .48, .08], [.75, .57, .06], [1.45, .44, .08], [2.15, .49, .07], [2.85, .65, .08]];
const double = [[3.55, .63, .07], [4.25, .59, .07], [4.95, .62, .06], [5.65, .63, .07], [6.35, .62, .07]];
const effects = {
  soil: [7.1, 1.2, .28], leaves: [8.4, .85, .18], wipe: [9.35, .71, .20], drops: [10.3, 1, .25],
  bloom: [11.4, 2.78, .27], stream: [14.3, 4.7, .42], stroke: [19.1, 2.02, .13],
};

// У четырёх голосов одинаковая разметка внутри своих 6 секунд.
const voices = [21.3, 27.3, 33.3, 39.3];
const reactions = {
  tap: [0, .8, .40], reply: [.9, .8, .40], pet: [1.8, 1.76, .39],
  care: [3.65, .82, .39], evolve: [4.55, 1.41, .43],
};

/** Звук принадлежит открытой карточке. Один голос и один предметный шум. */
export function plantSounds() {
  let loading, lastTap = -Infinity;
  const nextTap = new Map();
  const active = new Map();
  const enabled = () => SND.on && !document.hidden && !document.querySelector('[data-assistant=voice][aria-label="Завершить запись"]');

  // Общий AudioContext Glow разблокируем под пальцем, до ожидания сервера.
  function prepare() {
    if (!enabled()) return;
    try {
      sndBus();
      const ctx = SND.ctx;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      loading ||= fetch(new URL('../assets/plant-life.mp3', import.meta.url))
        .then(response => {
          if (!response.ok) throw Error('plant audio');
          return response.arrayBuffer();
        })
        .then(bytes => ctx.decodeAudioData(bytes))
        .catch(() => { loading = null; });
    } catch { /* Без Web Audio действия остаются доступны. */ }
  }
  function stop(channel) {
    const sound = active.get(channel);
    if (!sound) return;
    active.delete(channel);
    if (!sound.source) return;
    const now = sound.source.context.currentTime;
    sound.gain.gain.cancelScheduledValues(now);
    sound.gain.gain.setTargetAtTime(0, now, .012);
    sound.source.stop(now + .06);
  }
  function quiet() {
    stop('voice');
    stop('effect');
  }
  async function play(clip, channel = 'effect', rate = 1, delay = 0) {
    if (!enabled() || !loading) return;
    stop(channel);
    const sound = {}, requested = performance.now();
    active.set(channel, sound);
    const buffer = await loading, ctx = SND.ctx;
    if (active.get(channel) !== sound) return;
    if (!buffer || !enabled() || ctx.state !== 'running' || performance.now() - requested > 450) {
      active.delete(channel);
      return;
    }
    const [offset, duration, volume] = clip, at = ctx.currentTime + delay;
    const media = [...document.querySelectorAll('audio,video')].some(el => !el.paused && !el.muted && el.volume);
    const source = sound.source = ctx.createBufferSource(), gain = sound.gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume * (media ? .22 : 1);
    // У потока есть свой конец и при раннем отпускании, и при точном наливе.
    gain.gain.setTargetAtTime(0, at + duration / rate - .05, .012);
    source.connect(gain).connect(ctx.destination);
    source.onended = () => {
      if (active.get(channel) === sound) active.delete(channel);
      source.disconnect();
      gain.disconnect();
    };
    source.start(at, offset, duration);
  }
  document.querySelector('#snd')?.addEventListener('click', () => { if (!SND.on) quiet(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); });
  window.addEventListener('pagehide', quiet);
  return {
    prepare, quiet,
    effect: name => play(effects[name]),
    stopPour: () => stop('effect'),
    voice(id, action) {
      if (!enabled() || !loading) return;
      const pitch = .93 + seedOf(id) * .14;
      const start = voices[Math.floor(seedOf(id + ':voice') * voices.length)];
      const delay = { tap: 0, pet: .16, care: .24, water: .34, evolve: .36 }[action];
      let cue = action === 'water' ? 'care' : action;
      if (action === 'tap') {
        const now = performance.now();
        if (now - lastTap < 200) return;
        lastTap = now;
        // Мешаем два ответа одного монстрика попарно. Листья слышны тихо под голосом.
        const reply = nextTap.get(id) ?? (Math.random() < .5);
        if (nextTap.has(id)) nextTap.delete(id);
        else nextTap.set(id, !reply);
        const index = Math.floor(seedOf(id + ':sound') * single.length * double.length);
        void play(reply ? double[index % double.length] : single[Math.floor(index / double.length)], 'effect', pitch);
        if (reply) cue = 'reply';
      }
      const [offset, duration, volume] = reactions[cue];
      return play([start + offset, duration, volume], 'voice', pitch, delay);
    },
  };
}
