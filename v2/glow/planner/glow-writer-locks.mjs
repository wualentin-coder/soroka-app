// Английский и Спорт пишет одно окно Flow. Раньше второе окно получало отказ, пока жило первое.
// Теперь право переходит окну, где человек занимается: прежнее отдаёт его само, а у спящего
// через полторы секунды оно забирается. Потерявшее окно узнаёт об этом через onLost.
export function handoffLocks({ onLost = () => {}, ask = () => true, locks = navigator.locks } = {}) {
  if (!locks) return undefined;
  return { async request(name, options, callback) {
    const channel = globalThis.BroadcastChannel ? new BroadcastChannel('flow-writer:' + name) : null;
    let held = false, lose;
    const lost = new Promise((_, reject) => { lose = reject; });
    lost.catch(() => {});
    const attempt = how => locks.request(name, { mode: 'exclusive', ...how }, lock => {
      if (!lock) return undefined;
      held = true;
      if (channel) channel.onmessage = () => lose(new DOMException('writer_moved', 'AbortError'));
      return Promise.race([callback(lock), lost]);
    });
    try {
      let result = await attempt({ ifAvailable: true });
      if (held) return result;
      if (!ask()) return await callback(null);
      channel?.postMessage('ask');
      result = await attempt({ signal: AbortSignal.timeout(channel ? 1500 : 1) }).catch(error => { if (held) throw error; });
      return held ? result : await attempt({ steal: true });
    } catch (error) {
      if (held && error?.name === 'AbortError') onLost();
      throw error;
    } finally { channel?.close(); }
  } };
}
