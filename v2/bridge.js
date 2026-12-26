/*
 * Мост между прототипом «Сорока — личное пространство» и ботом.
 *
 * Прототип — самостоятельная страница: держит всё в объекте data и после
 * каждого действия зовёт save(). Мост ничего в его экранах не переписывает:
 *   1. до запуска прототипа берёт у сервера снимок данных бота в том же
 *      формате (planner_snapshot) и отдаёт его load() через SOROKA_LIVE_DATA;
 *   2. подменяет save(): сравнивает data с последним снимком сервера и
 *      отправляет разницу списком «создать / изменить / удалить»;
 *   3. перехватывает то, что в прототипе было демо: «+» (разбирает бот),
 *      «в чат», пароли, подтверждение платежа.
 */
(function () {
  "use strict";
  const API = "https://flow.woosport.ru/functions/v1/soroka-app";
  const SCRIPTS = [{"src":"./design-mode.js?v=773e8e1fa5","integrity":null},{"src":"https://unpkg.com/leaflet@1.9.4/dist/leaflet.js","integrity":"sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="},{"src":"./movie-player.js?v=0fda78d56a","integrity":null},{"src":"./saved.js?v=8a5b892f94","integrity":null},{"src":"./movie-series.js?v=c3b2324a21","integrity":null},{"src":"./movie-universes.js?v=6e01e0ad17","integrity":null},{"src":"./movie-universe-status.js?v=57999d157e","integrity":null},{"src":"./movie-universe-episodes.js?v=b491d832d1","integrity":null},{"src":"./movie-marathon-cards.js?v=fc0fd565b4","integrity":null},{"src":"./loop-deck.js?v=f80f96b70c","integrity":null},{"src":"./movie-carousel.js?v=d80c7642d1","integrity":null},{"src":"./movies.js?v=f4e511e1f2","integrity":null},{"src":"./recipes.js?v=a35bb7a125","integrity":null},{"src":"./goods.js?v=fbd22b0a88","integrity":null},{"src":"./product-wishes.js?v=16106d3f7b","integrity":null},{"src":"./birthdays.js?v=7e4240e22b","integrity":null},{"src":"./sites.js?v=4b1ceed7a2","integrity":null},{"src":"./vpn.js?v=67f482c70e","integrity":null},{"src":"./server.js?v=e9537e8f86","integrity":null},{"src":"./pc.js?v=899d76d018","integrity":null},{"src":"./english-host.js?v=a7b54aed4e","integrity":null},{"src":"./english-sync.js?v=16d750199e","integrity":null},{"src":"./english-music-import.js?v=ab39abb2f5","integrity":null},{"src":"./english-music-media.js?v=7cfa709c18","integrity":null},{"src":"./english-music-remote.js?v=d8fa5c03fe","integrity":null},{"src":"./english-music-quiz.js?v=5d825081b6","integrity":null},{"src":"./english-music.js?v=358535dff8","integrity":null},{"src":"./english-browser.js?v=82c8aa2b1f","integrity":null},{"src":"./english.js?v=3eb3e39583","integrity":null},{"src":"./sport-core.js?v=cd8e79a87b","integrity":null},{"src":"./sport.js?v=ed0311e76b","integrity":null},{"src":"./sport-train.js?v=a4808140c6","integrity":null},{"src":"./sport-catalog-core.js?v=b003c218a9","integrity":null},{"src":"./sport-catalog.js?v=286432f99c","integrity":null},{"src":"./sport-plan.js?v=a09ba173df","integrity":null},{"src":"./sport-more.js?v=b408ed8931","integrity":null},{"src":"./sport-e8.js?v=08b295968b","integrity":null},{"src":"./sport-extra-core.js?v=9b671315c7","integrity":null},{"src":"./sport-extra.js?v=12e743316f","integrity":null},{"src":"./sport-health.js?v=d1a9246d53","integrity":null},{"src":"./sport-fingers.js?v=583a827080","integrity":null},{"src":"./sport-ai.js?v=e71074b322","integrity":null},{"src":"./sport-assistant.js?v=72a3106f65","integrity":null},{"src":"./sport-session-auto.js?v=dbf2c617b9","integrity":null},{"src":"./sport-session.js?v=28817c8812","integrity":null},{"src":"./sport-session-magic.js?v=33c526efae","integrity":null},{"src":"./sport-session-runtime.js?v=6464f538f9","integrity":null},{"src":"./sport-inline-core.js?v=c7ffa32871","integrity":null},{"src":"./sport-run.js?v=0a82970a9a","integrity":null},{"src":"./sport-history.js?v=beedfcf237","integrity":null},{"src":"./sport-coach.js?v=9855ea413d","integrity":null},{"src":"./sport-tips.js?v=9fc69ccbb9","integrity":null},{"src":"./sport-native-clock.js?v=1357ec562e","integrity":null},{"src":"./render-queue.js?v=1b946a5265","integrity":null},{"src":"./card-logos.js?v=52040d6e58","integrity":null},{"src":"./cards.js?v=66ad767710","integrity":null},{"src":"./card-swipe.js?v=1c084bc4c0","integrity":null},{"src":"./address-map.js?v=48c2939ebf","integrity":null},{"src":"./finance.js?v=a2f1416c44","integrity":null},{"src":"./vault-crypto.js?v=44894fa796","integrity":null},{"src":"./docs.js?v=8ecc60432e","integrity":null},{"src":"./more.js?v=6508313a43","integrity":null},{"src":"./capture.js?v=ac3b1fdc0b","integrity":null},{"src":"./holidays.js?v=707e8c4040","integrity":null},{"src":"./today-cards.js?v=659041b4d7","integrity":null},{"src":"./sections.js?v=154596c21e","integrity":null},{"src":"./packing-core.js?v=42d1c55510","integrity":null},{"src":"./packing.js?v=30074c8e0c","integrity":null},{"src":"./sheet-state.js?v=c1f2813322","integrity":null},{"src":"./task-repeat.js?v=fb04dd4907","integrity":null},{"src":"./piano/vendor/tone-midi.js?v=9165a2b3de","integrity":null},{"src":"./piano-voices.js?v=f570f34d18","integrity":null},{"src":"./piano.js?v=d5d606999f","integrity":null},{"src":"./glow-templates.js?v=6f468c8748","integrity":null},{"src":"./app.js?v=cc862b9874","integrity":null},{"src":"./english-practice-core.js?v=cd3dd3b8b8","integrity":null},{"src":"./english-media-practice-core.js?v=972c83f48d","integrity":null},{"src":"./english-lyrics-practice-core.js?v=d2a35d64d9","integrity":null},{"src":"./english-lyrics-practice.js?v=569cce6df9","integrity":null},{"src":"./english-practice.js?v=4b27961f45","integrity":null},{"src":"./english-media-practice.js?v=a8ffeafccf","integrity":null},{"src":"./english-render.js?v=4f378739e8","integrity":null},{"src":"./english-session.js?v=e0bdd2bd2e","integrity":null},{"src":"./notes.js?v=56b28a58fe","integrity":null},{"src":"./note-ink.js?v=83399ae8aa","integrity":null},{"src":"./note-editor.js?v=58ebb3cfc9","integrity":null},{"src":"./voice.js?v=5f362b7a88","integrity":null},{"src":"./task-drag.js?v=c3746c79b1","integrity":null},{"src":"./native-window.js?v=83d2f075fe","integrity":null},{"src":"./motion.js?v=a7efad2b0b","integrity":null},{"src":"./calendar-drag.js?v=45a730f239","integrity":null},{"src":"./digital-island.js?v=9f29f914e5","integrity":null},{"src":"./camera-island.js?v=06516d354d","integrity":null},{"src":"./activity-island.js?v=39e00b1b6c","integrity":null},{"src":"./nearby-card-island.js?v=1a66622019","integrity":null},{"src":"./digital-sound.js?v=3c27d0feab","integrity":null},{"src":"./digital-icons.js?v=a0f9371442","integrity":null},{"src":"./digital-pages.js?v=1b910ec7d9","integrity":null},{"src":"./digital-collections.js?v=c4a73db58b","integrity":null},{"src":"./digital-directory.js?v=eeae6874cc","integrity":null},{"src":"./digital-services.js?v=2613a0e587","integrity":null},{"src":"./digital-workspaces.js?v=1409e7ff79","integrity":null},{"src":"./digital-learning.js?v=7917344db8","integrity":null},{"src":"./english-presentation.js?v=3661411c43","integrity":null},{"src":"./english-presentation-install.js?v=e10a978901","integrity":null},{"src":"./digital-runtime.js?v=8d83eb8b8e","integrity":null},{"src":"./digital-brand.js?v=04dbf9134c","integrity":null},{"src":"./assistant-commands.js?v=9f1c6e9e87","integrity":null},{"src":"./digital-assistant.js?v=5ea6737f05","integrity":null},{"src":"./digital-assistant-visual.js?v=355f1a42e0","integrity":null},{"src":"./digital-controls.js?v=1815e251e8","integrity":null},{"src":"./digital-effects.js?v=2e67b24ff8","integrity":null},{"src":"./digital-ecosystem.js?v=49d12e4792","integrity":null},{"src":"./native-island.js?v=867a903460","integrity":null},{"src":"./digital-plan.js?v=443c8f5d01","integrity":null},{"src":"./digital-films.js?v=620f175873","integrity":null},{"src":"./digital-entry.js?v=f3c59aea1d","integrity":null},{"src":"./digital-pickers.js?v=bd3483cf6e","integrity":null},{"src":"./glow-plan.js?v=da79bac2ec","integrity":null},{"src":"./glow-saved.js?v=48714d73de","integrity":null},{"src":"./glow-saved-cats.js?v=588f4e3fdc","integrity":null},{"src":"./glow-saved-more.js?v=e2f1c69178","integrity":null},{"src":"./glow-add.js?v=8c5d0b6415","integrity":null},{"src":"./glow-marnew.js?v=fe94d33c84","integrity":null},{"src":"./glow-directory.js?v=1460fdaef3","integrity":null},{"src":"./glow-settings.js?v=aca72e6cdd","integrity":null},{"src":"./glow-motion.js?v=09dfca5e90","integrity":null}];
  const HEADLESS = window.FLOW_HEADLESS_PLANNER === true;
  const tg = window.Telegram && window.Telegram.WebApp;
  const root = document.getElementById("app");

  window.SOROKA_LIVE = true;
  // Приложение телефона (Android) открывает это же окно без Telegram — на
  // случай, если Telegram заблокируют. Входит оно ключом устройства.
  const android = window.SorokaAndroid;
  let nativeSuspended = false;
  const PAUSABLE_READS = new Set(['planner_snapshot','product_status','product_wish_state']);
  window.sorokaCanPoll = () => android && !inTelegram ? !nativeSuspended : !document.hidden;
  function deviceKey() { try { return (android && android.deviceKey && String(android.deviceKey())) || ""; } catch (_) { return ""; } }
  const inTelegram = Boolean(tg && tg.initData);
  if (!inTelegram && deviceKey()) document.documentElement.classList.add("in-android");
  // The published Glow shell owns fullscreen, insets and native gestures.
  if (!document.documentElement?.dataset?.flowWeb) {
    try { tg && tg.ready(); tg && tg.expand(); } catch (_) {}
    try { tg && tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (_) {}
  }

  // ------------------------------------------------------------ запросы

  /*
   * Снимок частями. Сервер отвечает либо целиком (с отпечатками разделов),
   * либо только изменившимися разделами — тогда полный снимок собирается из
   * сохранённого и пришедшего. Разделы, которых больше нет, убираются.
   */
  function widgetNoteRef(value) {
    if(typeof value!=="string"||!/^note:[1-9]\d{0,18}$/.test(value))return null;
    const id=value.slice(5);return id.length<19||id<="9223372036854775807"?value:null;
  }
  function widgetLaunchNote() {
    const params=new URLSearchParams(location.search),page=params.get("page"),start=params.get("tgWebAppStartParam")||tg?.initDataUnsafe?.start_param||"";
    return page==="notes"?widgetNoteRef("note:"+(params.get("rid")||"")):!page&&/^note_\d+$/.test(start)?widgetNoteRef("note:"+start.slice(5)):null;
  }
  let widgetNoteTarget=widgetLaunchNote(),widgetNoteIntent=null,widgetNoteRead=null,widgetNoteReadToken=null,warmWidgetSnapshot=null,widgetSnapshotWrites=0;
  const DELTA = new Set(["planner_snapshot", "planner_sync", "income_split"]);
  let lastFull = null;
  let lastFullRows = null;
  const cloneSnapshot = (value) => typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));
  function remember(full) { if (full && full.__hashes) { lastFull = cloneSnapshot(full); lastFullRows = null; } }
  // Большие разделы-списки (фильмы ~300 КБ) — построчно: серверу уходят отпечатки строк,
  // в ответе неизменённые строки — «#отпечаток», их берём из своей копии. Отпечаток — тот же FNV,
  // что в supabase/functions/_shared/snapshot-delta.ts.
  function rowFingerprint(text) {
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519); }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + text.length.toString(36);
  }
  function snapshotRows(full) {
    const rows = {}, maps = {};
    for (const [top, value] of Object.entries(full || {})) {
      const entries = (top === "saved" || top === "finance") && value && typeof value === "object" && !Array.isArray(value)
        ? Object.entries(value).map(([sub, inner]) => [`${top}.${sub}`, inner]) : [[top, value]];
      for (const [key, list] of entries) {
        if (!Array.isArray(list) || list.length < 40 || list.length > 5000) continue;
        const map = new Map();
        for (const row of list) map.set(rowFingerprint(JSON.stringify(row ?? null)), row);
        rows[key] = [...map.keys()]; maps[key] = map;
      }
    }
    return { rows, maps };
  }
  function expand(answer, rowMaps = null) {
    if (!answer || !answer.__partial) return answer;
    if (!lastFull) throw new Error("server");
    const full = cloneSnapshot(lastFull);
    for (let [key, value] of Object.entries(answer.parts || {})) {
      if (value && typeof value === "object" && Array.isArray(value.__rows)) {
        const map = rowMaps?.[key];
        if (!map) throw new Error("server");
        value = value.__rows.map(row => {
          if (typeof row !== "string") return row;
          if (!row.startsWith("#") || !map.has(row.slice(1))) throw new Error("server");
          return cloneSnapshot(map.get(row.slice(1)));
        });
      }
      const dot = key.indexOf(".");
      if (dot > 0) { const top = key.slice(0, dot); full[top] = full[top] || {}; full[top][key.slice(dot + 1)] = value; }
      else full[key] = value;
    }
    const keys = new Set(Object.keys(answer.__hashes || {}));
    for (const top of Object.keys(full)) {
      if (top === "__hashes") continue;
      if ((top === "saved" || top === "finance") && full[top] && typeof full[top] === "object") {
        for (const sub of Object.keys(full[top])) if (!keys.has(`${top}.${sub}`)) delete full[top][sub];
      } else if (!keys.has(top)) delete full[top];
    }
    full.__hashes = answer.__hashes;
    return full;
  }

  async function call(body, timeout = 20000, noteRefreshes = 0, widgetRead = null, englishBinding = null, listImageBinding = null, plannerBinding = null) {
    const speechSignal=englishBinding?.signal??plannerBinding?.signal;
    if(speechSignal&&!((body.action==='english'||body.action==='assistant')&&body.op==='speech'))throw new Error('speech_abort_read_only');
    const speechCancelled=()=>{const error=new Error(body.action==='assistant'?'assistant_speech_cancelled':'english_speech_cancelled');error.name='AbortError';return error;};
    const assertEnglishBinding = () => {
      if(speechSignal?.aborted)throw speechCancelled();
      if(listImageBinding&&(!['list_open','list_image','note_image'].includes(body.action)||listImageBinding.isCurrent()!==true))throw new Error('list_image_owner_changed');
      if(plannerBinding&&(!(plannerBinding.module?body.action===plannerBinding.module:['planner_snapshot','planner_sync'].includes(body.action))||plannerBinding.isCurrent()!==true))throw new Error('planner_owner_changed');
      if (englishBinding && (body.action !== 'english' || englishBinding.isCurrent() !== true)) throw new Error('english_owner_changed');
    };
    assertEnglishBinding();
    if(body.action==='english'&&['chat','word','bookword','bookadd'].includes(body.op)&&(body.args==null||typeof body.args==='object'&&!Array.isArray(body.args))&&!Object.prototype.hasOwnProperty.call(body.args||{},'attempt'))body={...body,args:{...(body.args||{}),attempt:crypto.randomUUID()}};
    if(nativeSuspended && (PAUSABLE_READS.has(body.action) || (body.action==='pc'&&body.op==='state'))) throw new Error('app-hidden');
    const boundCredentials=englishBinding||listImageBinding||plannerBinding;
    const init = boundCredentials ? boundCredentials.initData : tg && tg.initData;
    const device = boundCredentials ? boundCredentials.device : init ? "" : deviceKey();
    if (!init && !device) throw new Error("no-telegram");
    if (englishBinding) body = { ...body, englishOwnerProtocol: 2, englishOwnerScope: englishBinding.scope };
    if (body.action === "planner_capture" && body.requestId == null) body = { ...body, requestId: crypto.randomUUID() };
    const controller = new AbortController();
    const abortSpeech=()=>controller.abort();speechSignal?.addEventListener('abort',abortSpeech,{once:true});if(speechSignal?.aborted)abortSpeech();
    // В Android-приложении окно ждёт не дольше 20 секунд: зависший запрос
    // (сеть режет большие ответы) повторяется сетью самого приложения.
    const canNative = !init && android && android.api;
    const timer = setTimeout(() => controller.abort(), canNative ? Math.min(timeout, 20000) : timeout);
    const started = Date.now();
    const noteHint=["planner_snapshot","planner_sync"].includes(body.action)?widgetNoteTarget:null;
    if(noteHint)body={...body,noteId:noteHint};
    // Снимок по частям: отпечатки того, что уже есть, — в ответ только изменившееся.
    let rowMaps = null;
    if (DELTA.has(body.action) && lastFull && lastFull.__hashes) {
      const own = lastFullRows || (lastFullRows = snapshotRows(lastFull));
      rowMaps = own.maps;
      body = { ...body, have: lastFull.__hashes, ...(Object.keys(own.rows).length ? { haveRows: own.rows } : {}) };
    }
    const payload = JSON.stringify(init ? { initData: init, ...body } : { device, ...body });
    const snapshotWrite=DELTA.has(body.action)&&body.action!=="planner_snapshot";
    if(snapshotWrite)widgetSnapshotWrites++;
    try {
      // Android: если окно уже не достучалось до сервера — сразу сетью приложения.
      const answer = useNative ? await nativeFetch(payload, timeout,speechSignal) : await fetch(API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: payload,
        signal: controller.signal,
      }).catch((error) => {
        assertEnglishBinding();
        // PC queue commands have no request receipt. A second transport could
        // enqueue the same shutdown/render operation after a lost first reply.
        const scopedAction=plannerBinding?.module;
        const unconfirmed=scopedAction==='pc'&&body.op==='send'?'pc_delivery_unconfirmed'
          :['vault2_save','docs_save'].includes(scopedAction)&&body.id==null?'vault_delivery_unconfirmed'
          :scopedAction==='vpn'&&['restart','server-action'].includes(body.op)?'server_delivery_unconfirmed'
          :scopedAction==='english'&&body.op==='browserpair'?'browser_pairing_unconfirmed':'';
        if(unconfirmed){const uncertain=new Error(unconfirmed);uncertain.uncertain=true;throw uncertain;}
        // Сеть окна не пускает (а уведомления с телефона доходят) — повторяем
        // запрос сетью Android-приложения и дальше ходим так же.
        if (canNative) {
          useNative = true;
          try { android.log(`связь: ${body.action} ${error && error.name === "AbortError" ? "зависло" : "ошибка"} — повторяю сетью приложения`); } catch (_) {}
          return nativeFetch(payload, timeout,speechSignal);
        }
        throw error;
      });
      assertEnglishBinding();
      const json = await answer.json().catch(() => ({}));
      assertEnglishBinding();
      if(widgetRead?.cancelled)throw new Error("note-read-cancelled");
      if (!answer.ok) {
        // An invited Telegram account must authenticate separately on the personal origin.
        // Never retry an edit or a device request under a different identity.
        if (answer.status === 401 && json.error === 'unauthorized' && init &&
            (body.action === 'planner_snapshot' || (body.action === 'english' && body.op === 'context')) &&
            window.Telegram?.WebApp?.initData === init) {
          window.dispatchEvent(new Event('flow:telegram-denied'));
        }
        const error = new Error(json.error || (answer.status === 401 ? "unauthorized" : "server"));
        error.status = answer.status;
        throw error;
      }
      if(!plannerBinding&&!englishBinding?.plannerRead)reportFailures(body.action);
      // Копия «как на сервере» — отдельно от данных на экране: правки на
      // экране не должны менять то, с чем сравниваются следующие ответы.
      if (body.action === "planner_sync") { try { android?.refreshWidgets?.(); } catch (_) {} }
      // A reply started before the latest widget intent must not remove its old note.
      if (body.action === "planner_snapshot" && noteHint !== widgetNoteTarget) {
        if(noteRefreshes>=2)throw new Error("note-target-changed");
        const current=await call({action:"planner_snapshot"},timeout,noteRefreshes+1,widgetRead);
        return current;
      }
      if (body.action === "planner_snapshot") { const full = expand(json, rowMaps); remember(full); return full; }
      if (DELTA.has(body.action) && json.snapshot) { json.snapshot = expand(json.snapshot, rowMaps); remember(json.snapshot); }
      return json;
    } catch (error) {
      const ignoredFailure = error?.message === "note-read-cancelled"
        || error?.message === "list_image_owner_changed"
        || error?.message === "english_owner_changed"
        || error?.message === "planner_owner_changed"
        || error?.message === "app-hidden"
        || error?.message === "english_speech_cancelled"
        || error?.message === "assistant_speech_cancelled";
      if(!plannerBinding&&!englishBinding?.plannerRead&&!ignoredFailure&&!speechSignal?.aborted)noteFailure(body.action, error, Date.now() - started);
      throw error;
    } finally {
      if(snapshotWrite)widgetSnapshotWrites--;
      clearTimeout(timer);speechSignal?.removeEventListener('abort',abortSpeech);
    }
  }

  /*
   * Запрос сетью Android-приложения (SorokaNative.api): ответ приходит в
   * __sorokaNativeReply. Возвращает объект, похожий на Response.
   */
  let useNative = false;
  const nativeWaits = {};
  window.__sorokaNativeReply = (id, status, text) => {
    const wait = nativeWaits[id];
    if (!wait) return;
    delete nativeWaits[id];
    if (!status) { wait.fail(new TypeError("native: " + text)); return; }
    wait.done({ ok: status < 400, status, json: async () => JSON.parse(text) });
  };
  function nativeFetch(payload, timeout, signal=null) {
    return new Promise((done, fail) => {
      const id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      let timer;
      const cleanup=()=>{delete nativeWaits[id];clearTimeout(timer);signal?.removeEventListener('abort',cancel);};
      const cancel=()=>{cleanup();const error=new Error('english_speech_cancelled');error.name='AbortError';fail(error);};
      if(signal?.aborted){cancel();return;}
      nativeWaits[id]={done:value=>{cleanup();done(value);},fail:error=>{cleanup();fail(error);}};
      timer=setTimeout(()=>{if(nativeWaits[id]){const error=new Error("timeout");error.name="AbortError";nativeWaits[id].fail(error);}},timeout+5000);
      signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted){cancel();return;}
      try { android.api(id, payload); } catch (error) { cleanup();fail(error); }
    });
  }

  // English authorization is confirmed by the authenticated server, with credentials retained only here.
  let englishObserved = null, englishContext = null, englishChecking = null, englishGeneration = 0, englishDenied = false;
  const englishCredentials = new WeakMap(), englishCapabilities = new WeakMap(), englishAuthListeners = new Set();
  const englishVisible = () => !document.hidden && !nativeSuspended;
  function readEnglishCredentials() {
    try {
      const initData = String(window.Telegram?.WebApp?.initData || '');
      const currentNative = window.SorokaAndroid;
      return {initData, device: initData ? '' : currentNative?.deviceKey ? String(currentNative.deviceKey() || '') : ''};
    } catch (_) { return {initData:'',device:''}; }
  }
  const sameEnglishCredentials = (a, b) => !!a && !!b && a.initData === b.initData && a.device === b.device;
  function revokeEnglishAuth(denied = false) {
    englishGeneration++; englishContext = null; englishChecking = null; englishDenied = denied;
    for (const listener of [...englishAuthListeners]) { try { listener(); } catch (_) {} }
  }
  function observeEnglishCredentials() {
    const next = readEnglishCredentials();
    if (!sameEnglishCredentials(next, englishObserved)) {
      englishObserved = next;
      revokeEnglishAuth();
      if (englishVisible()) Promise.resolve().then(() => confirmEnglishAuth());
    }
    return englishObserved;
  }
  function englishAuthCurrent(context) {
    const credentials = observeEnglishCredentials();
    return englishVisible() && !!context && context === englishContext && sameEnglishCredentials(credentials, englishCredentials.get(context));
  }
  async function confirmEnglishAuth() {
    const credentials = observeEnglishCredentials();
    if (!englishVisible() || englishDenied || (!credentials.initData && !credentials.device)) return null;
    if (englishAuthCurrent(englishContext)) return englishContext;
    if (englishChecking) return englishChecking;
    const generation = englishGeneration, captured = {...credentials};
    const current = () => generation === englishGeneration && englishVisible() && sameEnglishCredentials(captured, observeEnglishCredentials());
    const pending = (async () => {
      try {
        const response = await call({action:'english', op:'context', args:{}}, 20000, 0, null, {...captured, isCurrent:current});
        if (!current()) throw new Error('english_owner_changed');
        if (response?.version !== 2 || !/^[a-f0-9]{64}$/.test(response.scope || '') || response.capabilities?.version !== 2 || typeof response.capabilities.completionAttempts !== 'boolean' || typeof response.capabilities.practiceEvents !== 'boolean') throw new Error('english_auth_contract');
        const context = Object.freeze({scope:response.scope, epoch:Object.freeze({}), authorized:true});
        englishCredentials.set(context, Object.freeze(captured));
        englishCapabilities.set(context, Object.freeze({...response.capabilities}));
        englishContext = context;
        for (const listener of [...englishAuthListeners]) { try { listener(); } catch (_) {} }
        return context;
      } catch (error) {
        if (generation === englishGeneration && error?.status === 401) revokeEnglishAuth(true);
        return null;
      } finally { if (englishChecking === pending) englishChecking = null; }
    })();
    englishChecking = pending;
    return pending;
  }
  const englishAuthSource = Object.freeze({
    version:1,
    captureAuth(){ observeEnglishCredentials(); return englishAuthCurrent(englishContext) ? englishContext : null; },
    isAuthCurrent:englishAuthCurrent,
    confirmedCapabilities(context){ return englishAuthCurrent(context) ? englishCapabilities.get(context) : null; },
    subscribeInvalidation(listener){ englishAuthListeners.add(listener); return () => englishAuthListeners.delete(listener); },
    speechAbort(context){return englishAuthCurrent(context);},
    async sendEnglishBound(op, args, context, options={}) {
      if (!englishAuthCurrent(context)) throw new Error('english_owner_changed');
      const captured = englishCredentials.get(context);
      try {
        const response = await call({action:'english', op, args}, ['rule','booktr','bookadd'].includes(op)?150000:['chat','speech','check','debrief'].includes(op)?60000:20000, 0, null, {...captured,scope:context.scope,signal:options.signal,isCurrent:()=>englishAuthCurrent(context)});
        if (!englishAuthCurrent(context)) throw new Error('english_owner_changed');
        return response;
      } catch (error) { if (error?.status === 401 && englishContext === context) revokeEnglishAuth(true); throw error; }
    }
  });
  async function installEnglishHost() {
    if (!window.flowEnglishHost?.create) throw new Error('english_host_missing');
    if (!window.sorokaEnglishSession) window.sorokaEnglishSession = window.flowEnglishHost.create(englishAuthSource);
    await confirmEnglishAuth();
  }
  for (const name of ['focus','pageshow','online']) window.addEventListener(name, () => { if (name === 'online') useNative = false; englishDenied=false; confirmEnglishAuth(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) revokeEnglishAuth(); else { englishDenied=false; confirmEnglishAuth(); } });
  // End of the private English authorization adapter.

  /*
   * Сбои связи — в журнал: «отваливается» без подробностей не починить.
   * Копим на телефоне и отправляем с первым удачным запросом.
   */
  const FAIL_KEY = "soroka-fail-log";
  function noteFailure(action, error, ms) {
    if (error && error.status && error.status !== 0 && error.status < 500 && error.status !== 429) return;
    const entry = { at: new Date().toISOString(), action: String(action || ""), error: String((error && (error.name === "AbortError" ? "timeout" : error.message)) || error).slice(0, 120), status: (error && error.status) || 0, ms, online: navigator.onLine, android: !inTelegram, hidden: document.hidden };
    try {
      const list = JSON.parse(localStorage.getItem(FAIL_KEY) || "[]").slice(-29);
      list.push(entry);
      localStorage.setItem(FAIL_KEY, JSON.stringify(list));
    } catch (_) {}
    try { if (android && android.log) android.log(`связь: ${entry.action} ${entry.error} ${ms} мс`); } catch (_) {}
  }
  let reporting = false;
  function reportFailures(action) {
    if (reporting || action === "client_log") return;
    let list = [];
    try { list = JSON.parse(localStorage.getItem(FAIL_KEY) || "[]"); } catch (_) {}
    if (!list.length) return;
    reporting = true;
    call({ action: "client_log", entries: list, agent: navigator.userAgent.slice(0, 200) }, 15000)
      .then(() => { try { localStorage.removeItem(FAIL_KEY); } catch (_) {} })
      .catch(() => {})
      .finally(() => { reporting = false; });
  }

  // «Улучшить» в заметке: модель оформляет текст в выбранном стиле.
  window.sorokaImproveNote = (text, style) =>
    call({ action: "note_improve", text, style }, 70000).then((answer) => {
      if (!answer.text) throw new Error("no_answer");
      return answer.text;
    });
  window.sorokaSummarizeMaterial = (ref) => call({ action: "material_summary", ref }, 75000);
  window.sorokaPackingGenerate = (config, existingItems) =>
    call({ action: "packing_generate", config, existingItems }, 70000);
  window.sorokaPackingMemory = (op = "list", id) => call({ action: "packing_memory", op, id });

  function closeApp() {
    try { if (inTelegram) tg.close(); else if (android && android.close) android.close(); } catch (_) {}
  }
  function say(message) { try { toast(message); } catch (_) {} }

  /** Подпись Telegram старше недели — её не примет сервер, нужно открыть приложение заново. */
  function staleInit() {
    const at = Number(tg && tg.initDataUnsafe && tg.initDataUnsafe.auth_date) || 0;
    return at > 0 && Date.now() / 1000 - at > 7 * 24 * 3600 - 600;
  }
  let reopenShown = false;
  /** Сервер перестал узнавать приложение посреди работы: объяснить и дать закрыть. */
  function askReopen() {
    // Сервер не узнал владельца — снимок данных в браузере больше не показываем
    // (на общем устройстве он иначе висел бы до трёх дней).
    try { localStorage.removeItem("soroka-snapshot-v1"); } catch (_) {}
    if (reopenShown) return;
    reopenShown = true;
    const layer = document.createElement("div");
    layer.className = "modal-backdrop live-reopen";
    layer.innerHTML = `<section class="sheet" role="alertdialog" aria-modal="true"><div class="sheet-handle"></div><h2>Откройте приложение заново</h2><p class="section-note">Приложение долго было открыто или свёрнуто, и Telegram перестал подтверждать, что это вы. Закройте его и откройте снова — правки, которые не сохранились, придётся повторить.</p><div class="sheet-actions"><button type="button" class="primary-button" data-reopen>Закрыть приложение</button></div></section>`;
    layer.querySelector("[data-reopen]").addEventListener("click", closeApp);
    document.body.appendChild(layer);
  }
  const ERRORS = {
    reopen_app: "Откройте приложение заново из Telegram — доступ к паролям действует пять минут",
    complex_transaction: "Эту операцию бот завёл сам (перевод, сверка) — поправьте её словами в чате",
    read_only: "Это пока меняется только в чате с ботом",
    sync_in_flight: "Прошлое сохранение ещё доходит — обновлю через пару секунд",
    empty_title: "Нужно название",
    invalid_amount: "Проверьте сумму",
    invalid_date: "Проверьте дату",
    too_many_deletes: "Слишком много удалений разом — ничего не удалил",
    savings_account: "Накопительный счёт постоянный — переименовать можно, удалить нельзя",
    goal_has_money: "В цели есть деньги — сначала снимите их кнопкой «Снять»",
    vault_key_pending: "Подтвердите доступ к паролям в Telegram — бот прислал кнопку «Разрешить»",
    vault_master_short: "Мастер-пароль — не короче 8 символов",
    vault_master_wrong: "Неверный мастер-пароль",
    vault_exists: "Хранилище уже создано — откройте его своим мастер-паролем",
    vault_bad_item: "Нужно название сервиса",
    vault_not_found: "Запись не найдена — обновите список",
    vault_key_revoked: "Доступ к паролям с этого телефона отклонён в Telegram",
    vault_cancel: "Пароли не открыты — нужно подтвердить отпечатком или PIN",
    vault_no_lock: "Включите на телефоне блокировку экрана (PIN или отпечаток) — без неё пароли не открыть",
    vault_unlock: "Не получилось подтвердить — попробуйте ещё раз",
    vault_key_failed: "Телефон не создал ключ для паролей",
  };
  const human = (code) => ERRORS[code] || "Не сохранилось — попробуйте ещё раз";

  // ------------------------------------------------------------ снимок

  const SAVED_KEYS = ["notes", "recipes", "movies", "files", "posts", "links", "lists", "products", "tickets", "addresses"];

  /** Снимок сервера → объект в формате прототипа (как его ждёт load()). */
  function prepare(snapshot, keep) {
    const sections = snapshot.savedSections || {};
    const savedSections = {};
    for (const key of SAVED_KEYS) savedSections[key] = Array.isArray(sections[key]) ? sections[key] : [];
    const value = {
      timezone: snapshot.timezone,
      tasks: snapshot.tasks, events: snapshot.events, notes: snapshot.notes, inbox: snapshot.inbox,
      saved: snapshot.saved, finance: snapshot.finance, projects: snapshot.projects, metrics: snapshot.metrics,
      trash: snapshot.trash, settings: snapshot.settings, savedSections,
      searchHistory: keep ? keep.searchHistory : readHistory(),
      vault: [],
    };
    // Папки, которых приложение ещё не видело, — с постоянным номером от
    // названия: случайный менялся бы при каждом обновлении, и открытая
    // папка терялась.
    const items = (key) => key === "notes" ? value.notes.filter(item => !item.packing) : key === "lists" ? [...(value.saved.lists || []), ...value.notes.filter(item => item.packing)] : (value.saved[key] || []);
    for (const key of SAVED_KEYS) {
      if (key === "addresses") continue;
      const list = savedSections[key];
      for (const item of items(key) || []) {
        const name = String(item.topic || "").trim();
        if (!name || list.some((s) => s.name.toLowerCase() === name.toLowerCase())) continue;
        list.push({ id: sectionId(key, name), name, icon: ICONS[key] || "bookmark", color: COLORS[list.length % COLORS.length], sortOrder: list.length });
      }
    }
    if (Array.isArray(snapshot.mapCategories)) value.mapCategories = snapshot.mapCategories;
    const places = value.saved.addresses || [];
    if (places.some((p) => p.topic)) {
      const cats = value.mapCategories || (value.mapCategories = []);
      for (const place of places) {
        const name = String(place.topic || "").trim();
        if (!name) continue;
        let cat = cats.find((c) => c.name.toLowerCase() === name.toLowerCase());
        if (!cat) { cat = { id: sectionId("map", name), name, icon: "pin", color: COLORS[cats.length % COLORS.length], sortOrder: cats.length }; cats.push(cat); }
        place.categoryId = cat.id;
      }
    }
    return value;
  }
  const ICONS = { notes: "note", recipes: "bookmark", movies: "event", files: "archive", posts: "note", links: "link", lists: "check", products: "wallet", tickets: "ticket" };
  const COLORS = ["#8dbbb4", "#ba9ad9", "#8ba9df", "#d8a572", "#d9949e"];
  function sectionId(key, name) {
    let h = 0;
    for (const ch of `${key}:${name.toLowerCase()}`) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return `s${h.toString(36)}`;
  }
  function readHistory() {
    try { const v = JSON.parse(localStorage.getItem("soroka-app-search") || "[]"); return Array.isArray(v) ? v : []; } catch (_) { return []; }
  }

  // ------------------------------------------------------------ разница

  const clone = (value) => JSON.parse(JSON.stringify(value));

  /** Коллекции, которые сравниваем по записям. */
  function collections(d) {
    const out = [
      ["tasks", d.tasks], ["events", d.events], ["notes", d.notes], ["inbox", d.inbox],
      ["projects", d.projects], ["metrics", d.metrics],
    ];
    for (const key of Object.keys(d.saved || {})) out.push([`saved.${key}`, d.saved[key]]);
    for (const key of ["accounts", "transactions", "transfers", "budgets", "goals", "debts", "payments"]) {
      out.push([`finance.${key}`, (d.finance || {})[key]]);
    }
    return out;
  }

  /** Имя раздела записи — сервер знает имена, а не номера разделов приложения. */
  function sectionOf(d, col, rec) {
    if (!rec || !rec.categoryId) return undefined;
    const key = col === "notes" ? "notes" : col.startsWith("saved.") ? col.slice(6) : "";
    const list = key === "addresses" ? d.mapCategories : (d.savedSections || {})[key];
    const found = (list || []).find((s) => s.id === rec.categoryId);
    return found ? found.name : undefined;
  }

  function diff(before, after) {
    const changes = [];
    const was = new Map(collections(before).map(([col, items]) => [col, items || []]));
    const inboxMoves = new Set(["files", "posts", "links"].flatMap(key => (after.saved?.[key] || [])
      .filter(rec => rec.sourceInboxId && !(was.get(`saved.${key}`) || []).some(old => old.id === rec.id)).map(rec => rec.sourceInboxId)));
    for (const [col, items] of collections(after)) {
      const old = new Map((was.get(col) || []).map((r) => [String(r.id), r]));
      const now = new Map((items || []).map((r) => [String(r.id), r]));
      for (const [id, rec] of now) {
        const prev = old.get(id);
        if (!prev) changes.push({ op: "create", col, id, rec, section: sectionOf(after, col, rec) });
        else if (JSON.stringify(prev) !== JSON.stringify(rec)) {
          changes.push({ op: "update", col, id, rec, prev, section: sectionOf(after, col, rec) });
        }
      }
      for (const id of old.keys()) if (!now.has(id) && !(col === "inbox" && inboxMoves.has(id))) changes.push({ op: "delete", col, id });
    }
    // Возврат из корзины в прототипе — снова «создать» с прежним номером:
    // сервер снимет отметку удаления. «Удалить навсегда» — запись ушла из
    // корзины и никуда не вернулась.
    const present = new Set(collections(after).flatMap(([, items]) => (items || []).map((r) => String(r.id))));
    const trashNow = new Set((after.trash || []).map((t) => t.id));
    for (const entry of before.trash || []) {
      if (trashNow.has(entry.id)) continue;
      const itemId = String(entry.item && entry.item.id || "");
      if (!present.has(itemId) && /^[a-z]+:\d+$/.test(itemId)) {
        changes.push({ op: "purge", col: COL_OF_KIND[itemId.split(":")[0]] || "tasks", id: itemId });
      }
    }
    if (JSON.stringify((before.finance || {}).rules) !== JSON.stringify((after.finance || {}).rules)) {
      changes.push({ op: "replace", col: "finance.rules", rec: { list: (after.finance || {}).rules || [] } });
    }
    const appState = (d) => JSON.stringify([d.savedSections, d.mapCategories, d.settings]);
    if (appState(before) !== appState(after)) {
      changes.push({ op: "replace", col: "app", rec: { savedSections: after.savedSections, mapCategories: after.mapCategories, settings: after.settings } });
    }
    return changes;
  }
  const COL_OF_KIND = {
    task: "tasks", event: "events", note: "notes", link: "saved.links", movie: "saved.movies", recipe: "saved.recipes",
    list: "saved.lists", product: "saved.products", place: "saved.addresses", metric: "metrics", tx: "finance.transactions",
    debt: "finance.debts", budget: "finance.budgets", goal: "finance.goals", payment: "finance.payments", project: "projects",
  };

  /** Правки, сделанные, пока летел запрос, — поверх свежего снимка. */
  function applyChanges(d, changes, ids) {
    const map = (id) => ids[id] || id;
    const lists = new Map(collections(d));
    for (const c of changes) {
      if (c.op === "replace") {
        if (c.col === "finance.rules") d.finance.rules = c.rec.list;
        if (c.col === "app") Object.assign(d, { savedSections: c.rec.savedSections, mapCategories: c.rec.mapCategories, settings: c.rec.settings });
        continue;
      }
      const list = lists.get(c.col);
      if (!list) continue;
      const at = list.findIndex((r) => String(r.id) === map(c.id));
      if (c.op === "delete" || c.op === "purge") { if (at >= 0) list.splice(at, 1); continue; }
      const rec = { ...c.rec, id: map(c.id) };
      if (at >= 0) list[at] = rec; else list.push(rec);
    }
  }

  // ------------------------------------------------------------ отправка

  let base = null;        // последнее, что знаем о сервере
  let warming = false;    // открыты на снимке из прошлого запуска, свежий ещё идёт
  let heldRender = false; // свежие данные пришли при открытой форме — перерисуем после неё
  const SNAP_KEY = "soroka-snapshot-v1";
  // Правки, не дошедшие до сервера, — на диске: закрыли приложение без сети,
  // а при следующем открытии они ложатся поверх свежего снимка и уходят.
  const PENDING_KEY = "soroka-pending-v1";
  function keepPending() {
    try {
      const changes = base ? diff(base, data) : [];
      if (changes.length) localStorage.setItem(PENDING_KEY, JSON.stringify({ at: Date.now(), changes }));
      else localStorage.removeItem(PENDING_KEY);
    } catch (_) {}
  }
  function takePending() {
    try {
      const saved = JSON.parse(localStorage.getItem(PENDING_KEY) || "null");
      localStorage.removeItem(PENDING_KEY);
      return saved && Date.now() - saved.at < 3 * 86400000 && Array.isArray(saved.changes) ? saved.changes : [];
    } catch (_) { return []; }
  }
  function keepSnapshot(snapshot) {
    // На диск — чистая копия «как на сервере», снятая сразу, а не данные,
    // которые экран успеет поменять до записи.
    const text = JSON.stringify({ at: Date.now(), snapshot: lastFull || snapshot });
    setTimeout(() => { try { localStorage.setItem(SNAP_KEY, text); } catch (_) {} }, 0);
  }
  // Как основа для правок снимок годится 3 дня; показать без сети (билет в
  // поезде) — до двух месяцев.
  function lastSnapshot(days = 3) {
    try {
      const saved = JSON.parse(localStorage.getItem(SNAP_KEY) || "null");
      return saved && Date.now() - saved.at < days * 86400000 ? saved.snapshot : null;
    } catch (_) { return null; }
  }
  let listImageInFlight=0;
  let flying = false;
  let again = false;
  let timer = null;

  // Presentation follows the existing queue; unknown/mixed batches have no inferred UI owner.
  let windowQueue = null, windowRetry = null;
  function windowSignal(batch,phase) { try { return batch?.handle?.update(phase) || false; } catch (_) { return false; } }
  function sameWindow(batch,owner) { try { return batch?.handle?.sameOwner(owner) || false; } catch (_) { return false; } }
  function currentWindow(batch) { try { return batch?.handle?.current() || false; } catch (_) { return false; } }
  function cancelWindow(batch) { try { batch?.handle?.cancel(); } catch (_) {} }
  function startWindow(owner,phase) { try { return owner?window.flowEcosystem?.beginOperation?.(owner,phase):null; } catch (_) { return null; } }
  function rememberWindowSave() {
    try {
      const owner = window.flowEcosystem?.interactionOwner?.() || null;
      if (!windowQueue) {
        const previous=windowRetry;windowRetry=null;
        if(previous&&owner&&sameWindow(previous,owner)){windowQueue=previous;windowQueue.owner=owner;if(currentWindow(windowQueue))windowSignal(windowQueue,'queued');else windowQueue.handle=startWindow(owner,'queued');}
        else { cancelWindow(previous);windowQueue={owner:previous?null:owner,handle:previous?null:startWindow(owner,'queued')}; }
      } else if (!owner || !sameWindow(windowQueue,owner)) { cancelWindow(windowQueue);windowQueue={owner:null,handle:null}; }
      else if(!currentWindow(windowQueue))windowQueue.handle=startWindow(owner,'queued');
    } catch (_) { cancelWindow(windowQueue);windowQueue={owner:null,handle:null}; }
  }
  function takeWindowBatch() { const queued=windowQueue;windowQueue=null;const retry=windowRetry;windowRetry=null;if(queued){cancelWindow(retry);return queued;}return retry; }
  function retainWindowBatch(batch) {
    if(windowQueue){if(!batch?.owner||!sameWindow(batch,windowQueue.owner)){cancelWindow(windowQueue);windowQueue={owner:null,handle:null};}}
    else windowRetry=batch || {owner:null,handle:null};
  }
  function schedule(ms = 350) {
    clearTimeout(timer);
    timer = setTimeout(push, ms);
  }

  async function push() {
    if (!base) return;
    if(listImageInFlight){again=true;return;}
    if(widgetNoteIntent&&!widgetNoteIntentCurrent(widgetNoteIntent))endWidgetNoteIntent(widgetNoteIntent);
    if(widgetNoteRead){again=true;return;}
    // Открылись на прошлом снимке — правки ждут свежего, чтобы не спорить со старым.
    if (warming) { again = true; return; }
    if (flying) { again = true; return; }
    const changes = diff(base, data);
    if (!changes.length) { cancelWindow(takeWindowBatch());return; }
    // Много удалений разом — почти наверняка сбой загрузки, а не решение
    // человека: не отправляем, перечитываем с сервера.
    if (changes.filter((c) => c.op === "delete").length > 12) {
      cancelWindow(takeWindowBatch());
      say("Похоже на сбой загрузки — ничего не удалил, перечитываю данные");
      await refresh(true);
      return;
    }
    flying = true;
    const sent = clone(data);
    const windowBatch=takeWindowBatch();windowSignal(windowBatch,'processing');
    try {
      const answer = await call({ action: "planner_sync", changes }, 60000);
      const late = diff(sent, data);
      // A partial response must not erase the records the server could not save.
      // Replay failed changes before edits made while this request was in flight.
      const failed = changes.filter(change => (answer.errors || []).some(error =>
        error.col === "*" || error.col === change.col && error.id === change.id));
      adopt(answer.snapshot, answer.ids || {}, [...failed, ...late]);
      if (answer.errors && answer.errors.length) say(human(answer.errors[0].error));
      if (late.length) again = true;
      unsaved(Boolean(failed.length || late.length), failed.length ? human(answer.errors[0].error) : "");
      windowSignal(windowBatch,failed.length?'rejected':'confirmed');
      if(failed.length)retainWindowBatch(windowBatch);
    } catch (error) {
      flying = false;
      if (error.status === 401) { windowSignal(windowBatch,'rejected');askReopen(); return; }
      if (error.message === "no-telegram") { say("Откройте приложение из Telegram");windowSignal(windowBatch,'pending');return; }
      // Нет связи или сервер упал — правку не теряем: плашка «не сохранено»
      // висит, пока не уйдёт, и отправка повторяется сама.
      if (!error.status || error.status >= 500) { unsaved(true);windowSignal(windowBatch,'pending');retainWindowBatch(windowBatch);return; }
      // Сервер правку отклонил — возвращаемся к тому, что на нём есть. Раньше
      // это не срабатывало: refresh выходил, пока стоял флаг «летит».
      say("Сервер не принял правку — вернул как было");
      windowSignal(windowBatch,'rejected');
      await refresh(true);
    } finally {
      flying = false;
      if (again) { again = false; schedule(50); }
    }
  }

  /** Плашка «Изменения не сохранены» с повтором — пока правка не дошла до сервера. */
  let retryIn = 0, retryTimer = null;
  function unsaved(on, reason = "") {
    let bar = document.getElementById("sync-banner");
    clearTimeout(retryTimer);
    if (!on) { retryIn = 0; bar?.remove(); try { localStorage.removeItem(PENDING_KEY); } catch (_) {} return; }
    keepPending();
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "sync-banner";
      bar.className = "sync-banner";
      bar.setAttribute("role", "status");
      bar.innerHTML = '<span>Изменения не сохранены — нет связи</span><button type="button">Повторить</button>';
      bar.querySelector("button").addEventListener("click", () => { clearTimeout(retryTimer); push(); });
      document.body.appendChild(bar);
    }
    bar.querySelector("span").textContent = reason ? `Изменения не сохранены. ${reason}` : "Изменения не сохранены — нет связи";
    // A rejected record needs an edit or an explicit retry, not endless network retries.
    if (reason) { retryIn = 0; return; }
    retryIn = Math.min(120, retryIn ? retryIn * 2 : 10);
    retryTimer = setTimeout(push, retryIn * 1000);
  }
  window.sorokaRenderShare = args => call({action:'render_share',args},30000);
  window.sorokaExportAll = async () => {
    say("Собираю выгрузку…");
    try { const answer = await call({ action: "export_all" }, 60000); say(answer.text || "Выгрузка в чате"); }
    catch (_) { say("Не получилось — попробуйте ещё раз"); }
  };
  if(!HEADLESS)window.addEventListener("online", () => { if (document.getElementById("sync-banner")) push(); });

  /** Принять снимок сервера. late — правки, сделанные за время запроса. */
  function adopt(snapshot, ids, late) {
    const keep = data;
    const fresh = hydrateExtra(prepare(snapshot, keep), seed());
    keepSnapshot(snapshot);
    base = clone(fresh);
    if (late && late.length) applyChanges(fresh, late, ids);
    fresh.vault = keep.vault;
    data = fresh;
    remapUi(ids);
    // На экране строка «Удалено · Вернуть» — не перерисовываем, пока человек
    // не уйдёт с экрана сам: иначе «Вернуть» исчезнет через секунду.
    // Открыта форма (кредит, платёж, заметка) — не перерисовываем: иначе всё,
    // что человек успел ввести, сбрасывается к старым значениям. Новые данные
    // покажутся, когда форму закроют.
    if (document.querySelector(".sheet form, .composer") || listViewOpen()) { heldRender = true; return; }
    if (!document.querySelector(".swipe-undo")) render();
  }

  /** Окно списка в просмотре: отметка уже применена на месте, а полная отрисовка
   *  пересоздаёт контур окна — он «моргает». Ждём, пока окно закроют. */
  function listViewOpen() {
    return Boolean(ui.sheet && ui.sheet.kind === "saved" && ui.sheet.category === "lists" && ui.sheet.mode === "view");
  }

  /** Номера, которые сервер выдал новым записям, — и в открытых окнах. */
  function remapUi(ids) {
    const entries = Object.entries(ids || {});
    if (!entries.length || !ui.sheet) return;
    let text = JSON.stringify(ui.sheet);
    for (const [from, to] of entries) text = text.split(JSON.stringify(from)).join(JSON.stringify(to));
    ui.sheet = JSON.parse(text);
  }

  let lastRefreshAt = Date.now();
  async function refresh(force = false) {
    if(widgetNoteIntent&&!widgetNoteIntentCurrent(widgetNoteIntent))endWidgetNoteIntent(widgetNoteIntent);
    if (!base || flying || refreshing || widgetNoteRead || listImageInFlight) return;
    lastRefreshAt = Date.now();
    if (!force && diff(base, data).length) return;
    refreshing = true;
    try {
      const snapshot = await call({ action: "planner_snapshot" }, 60000);
      stale(false);
      if (!force && (flying || diff(base, data).length)) return;
      adopt(snapshot, {}, []);
    } catch (error) {
      if (error && error.status === 401) askReopen();
      else stale(true);
    } finally {
      refreshing = false;
    }
  }
  let refreshing = false;

  /*
   * Свежие данные не пришли — показываем, от какого они времени, и пробуем
   * снова сами. Раньше была одна всплывающая строка «Нет связи с ботом», и
   * приложение больше не пыталось: так и висели данные прошлого раза.
   */
  let staleTimer = null, staleIn = 0;
  function stale(on) {
    let bar = document.getElementById("stale-banner");
    clearTimeout(staleTimer);
    if (!on) { staleIn = 0; bar?.remove(); return; }
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "stale-banner";
      bar.className = "sync-banner";
      bar.setAttribute("role", "status");
      bar.innerHTML = '<span></span><button type="button">Обновить</button>';
      bar.querySelector("button").addEventListener("click", () => { bar.querySelector("span").textContent = "Обновляю…"; refresh(true); });
      document.body.appendChild(bar);
    }
    let at = "";
    try { const saved = JSON.parse(localStorage.getItem(SNAP_KEY) || "null"); if (saved && saved.at) at = new Date(saved.at).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (_) {}
    bar.querySelector("span").textContent = at ? `Нет связи с сервером · данные от ${at}` : "Нет связи с сервером";
    staleIn = Math.min(60, staleIn ? staleIn * 2 : 5);
    staleTimer = setTimeout(() => refresh(true), staleIn * 1000);
  }
  // Пока приложение открыто, правки из чата (бот, уведомления банков)
  // подтягиваются сами — раньше только при сворачивании и разворачивании.
  // Раз в 3 минуты и только если окно на экране и в фокусе: каждое
  // обновление — около 30 запросов к базе, а окно Flow, забытое открытым в
  // Telegram на компьютере, раз в минуту давало ~40 тыс. запросов в сутки.
  // Вернулись в окно — обновится сразу (visibilitychange / focus).
  if(!HEADLESS){
    setInterval(() => { if (!document.hidden && document.hasFocus() && !document.querySelector(".sheet form, .composer")) refresh(); }, 180000);
    window.addEventListener("focus", () => { if (Date.now() - lastRefreshAt > 60000) refresh(); });
    window.addEventListener("online", () => refresh(true));
  }
  // Android-приложение вернулось из фона: WebView не всегда сообщает об этом
  // через visibilitychange, поэтому приложение зовёт сюда само.
  window.sorokaSuspend = () => {
    nativeSuspended=true;
    revokeEnglishAuth();
    window.dispatchEvent(new Event('flow:suspend'));
    pcStateSource?.invalidate();
  };
  window.sorokaResume = (options = {}) => {
    nativeSuspended=false;
    useNative=false;
    englishDenied=false; confirmEnglishAuth();
    if(HEADLESS){window.dispatchEvent(new CustomEvent('flow:resume',{detail:{refresh:options?.refresh!==false}}));return;}
    if(typeof resumeProductWish==='function') resumeProductWish();
    return options?.refresh === false ? undefined : refresh(true);
  };
  // Ошибка страницы — с местом (файл:строка): по одному тексту не найти, где она.
  window.addEventListener("error", (event) => {
    try { if (android && android.log && event.message) android.log(`ошибка: ${event.message} @ ${String(event.filename || "").split("/").pop()}:${event.lineno}:${event.colno}`); } catch (_) {}
  });
  // Сериал: сезоны и число серий с IMDb (сервер сохраняет сам).
  window.sorokaSeriesFill = (id) => call({ action: "series_fill", id }, 30000);
  window.sorokaExpenseCategory = async (id, category) => {
    await call({action:"expense_category",id:Number(String(id).replace(/^tx:/,"")),category,remember:true});
    const item = data.finance.transactions.find(t => t.id === id);
    if (item) item.category = category;
    const previous = base?.finance?.transactions?.find(t => t.id === id);
    if (previous) previous.category = category;
  };
  // «Распределить доходы»: расчёт и сами переводы — на сервере, по тем же
  // правилам, что и кнопка в чате.
  window.sorokaIncomeSplit = (ids, apply) => call({ action: "income_split", ids, apply: !!apply }, 30000).then((answer) => {
    if (apply && answer.snapshot) adopt(answer.snapshot, {}, diff(base, data));
    return answer;
  });

  // ------------------------------------------------------------ перехваты

  function sheetItem() {
    const sheet = ui.sheet || {};
    if (!sheet.category || !sheet.id) return null;
    const list = sheet.category === "notes" ? data.notes : (data.saved[sheet.category] || []);
    return list.find((x) => x.id === sheet.id) || null;
  }

  async function sendToChat(ref) {
    try {
      await call({ action: "planner_send", ref });
      say("Прислал в чат");
      if (inTelegram) setTimeout(closeApp, 600);
    } catch (error) {
      say(error.message === "no_file" ? "У записи нет файла" : "Не удалось прислать");
    }
  }

  /*
   * Пароли в приложении телефона: каждый запрос подписан ключом из защищённого
   * хранилища Android. Ключ годен 5 минут после отпечатка или PIN — истёк, и
   * телефон снова спросит. Новый ключ один раз разрешается кнопкой в Telegram.
   */
  const phoneVault = () => !(tg && tg.initData) && android && typeof android.vaultSign === "function";
  const unlockWaits = {};
  window.__sorokaVaultUnlocked = (id, ok, why) => { const w = unlockWaits[id]; if (!w) return; delete unlockWaits[id]; w({ ok, why }); };
  const phoneUnlock = () => new Promise((done) => {
    const id = "u" + Date.now().toString(36);
    unlockWaits[id] = done;
    try { android.vaultUnlock(id); } catch (_) { delete unlockWaits[id]; done({ ok: false, why: "cancel" }); }
  });
  async function vaultCall(body) {
    if (!phoneVault()) return call(body);
    const key = android.vaultKey();
    if (!key) throw new Error("vault_key_failed");
    const sign = () => { const ts = Date.now(); return { ts, sig: android.vaultSign(`flow-vault|${body.action}|${body.id ?? ""}|${ts}`) }; };
    let proof = sign();
    if (proof.sig === "auth") {
      const result = await phoneUnlock();
      if (!result.ok) throw new Error(result.why === "no_lock" ? "vault_no_lock" : "vault_cancel");
      proof = sign();
    }
    if (!proof.sig || proof.sig === "auth") throw new Error("vault_unlock");
    try {
      return await call({ ...body, vaultProof: { key, ts: proof.ts, sig: proof.sig } });
    } catch (error) {
      // Ключ ещё не знаком серверу — просим разрешение в Telegram.
      if (error.message === "vault_key_unknown") {
        await call({ action: "vault_key_register", key, label: "Телефон" }).catch(() => null);
        throw new Error("vault_key_pending");
      }
      throw error;
    }
  }

  // Пароли — настоящее хранилище: список без паролей, пароль по запросу.
  const vault = {
    async list() {
      const answer = await vaultCall({ action: "vault_list" });
      data.vault = (answer.entries || []).map((e) => ({ id: `v:${e.id}`, service: e.service, login: e.login || "", password: null, note: "" }));
    },
    async reveal(item) {
      if (!item || item.password !== null) return item;
      const answer = await vaultCall({ action: "vault_reveal", id: Number(String(item.id).slice(2)) });
      Object.assign(item, { password: answer.entry.password, note: answer.entry.note || "", login: answer.entry.login || item.login });
      return item;
    },
    fail(error) { say(human(error.message)); },
  };

  /*
   * Пароли со сквозным шифрованием (vault-crypto.js). Сервер хранит только
   * шифр; ключ хранилища живёт в памяти окна и забывается через 5 минут без
   * действий или когда приложение свёрнуто. Старое хранилище (vault выше)
   * нужно только для переноса прежних паролей.
   */
  const v2 = {
    state: null, key: null, timer: 0, loading: null,
    load() {
      if (!v2.loading) v2.loading = call({ action: "vault2_state" }).then(async (s) => {
        v2.state = s.setup ? s : null; ui.vaultSetup = Boolean(s.setup);
        biometricState(); await trustedState();
        if (ui.page === "vault" || ui.page === "docs") render();
      }).catch((e) => { v2.loading = null; vault.fail(e); });
      return v2.loading;
    },
    touch() { clearTimeout(v2.timer); v2.timer = setTimeout(v2.lock, 5 * 60000); },
    lock() {
      v2.key = null; clearTimeout(v2.timer);
      if (!ui.vaultUnlocked) return;
      ui.vaultUnlocked = false; ui.vaultShown = null; data.vault = [];
      if (ui.page === "vault" || ui.page === "docs") render();
    },
    num: (item) => Number(String(item.id).slice(2)),
    async list() {
      const answer = await call({ action: "vault2_list" });
      data.vault = (answer.items || []).map((e) => ({ id: `w:${e.id}`, service: e.service, login: null, password: null, note: "" }));
    },
    async reveal(item) {
      if (!item || item.password !== null) return item;
      const key = v2.key;
      if (!key || !ui.vaultUnlocked) throw new Error("vault_locked");
      const answer = await call({ action: "vault2_get", id: v2.num(item) });
      const secret = await FlowVault.decrypt(key, answer.envelope);
      if (v2.key !== key || !ui.vaultUnlocked || document.hidden) throw new Error("vault_locked");
      Object.assign(item, { login: secret.login || "", password: secret.password || "", note: secret.note || "" });
      v2.touch();
      return item;
    },
    async save(id, service, secret) {
      const envelope = await FlowVault.encrypt(v2.state.publicKey, secret);
      await call({ action: "vault2_save", ...(id ? { id } : {}), service, envelope });
      v2.touch();
    },
    async opened() {
      const key = v2.key;
      await v2.list();
      if (!key || key !== v2.key || document.hidden) return;
      ui.vaultUnlocked = true; ui.vaultError = ""; v2.touch();
      // Старые пароли — только из Telegram: на телефоне проверка спросила бы отпечаток.
      // Уже перенесённые (то же название есть в новом хранилище) второй раз не предлагаем.
      if (!phoneVault()) vaultCall({ action: "vault_list" }).then((a) => {
        const have = new Set(data.vault.map((x) => x.service.toLowerCase()));
        ui.vaultLegacy = (a.entries || []).filter((e) => !have.has(String(e.service || "").toLowerCase())).length;
        if (ui.page === "vault" || ui.page === "docs") render();
      }).catch(() => {});
      render();
    },
  };
  const trustedPending = new Map();
  let trustedVisitAttempted = false;
  function trustedRequest(action, master, binding = biometricBinding()) {
    return new Promise((resolve,reject) => {
      if (!window.FlowTrusted?.postMessage) { reject(new Error("trusted_unavailable")); return; }
      window.FlowTrusted.onmessage = event => {
        try { const answer=JSON.parse(event.data),pending=trustedPending.get(answer.id); if(!pending)return;
          trustedPending.delete(answer.id);clearTimeout(pending.timer);
          if(answer.ok)pending.resolve(answer);else pending.reject(new Error("trusted_unavailable"));
        } catch (_) {}
      };
      const id=crypto.randomUUID().replaceAll("-","");
      const timer=setTimeout(()=>{trustedPending.delete(id);reject(new Error("trusted_unavailable"));},15000);
      trustedPending.set(id,{resolve,reject,timer});
      try { window.FlowTrusted.postMessage(JSON.stringify({id,action,binding,...(master===undefined?{}:{master})})); }
      catch (_) { trustedPending.delete(id);clearTimeout(timer);reject(new Error("trusted_unavailable")); }
    });
  }
  async function trustedState() {
    ui.vaultTrustedAvailable=false;ui.vaultTrustedEnrolled=false;
    if(!window.FlowTrusted?.postMessage || !v2.state)return;
    try { const state=await trustedRequest("state");ui.vaultTrustedAvailable=Boolean(state.available);ui.vaultTrustedEnrolled=Boolean(state.enrolled); } catch (_) {}
  }
  async function rememberTrustedDevice(master) {
    if(!ui.vaultTrustedAvailable || ui.vaultTrustedEnrolled)return;
    try { await trustedRequest("save",master);await trustedState(); }
    catch (_) { say("Не удалось запомнить телефон. Вход по мастер-паролю остаётся доступен"); }
  }
  async function unlockTrustedDevice() {
    trustedVisitAttempted=true;
    const binding=biometricBinding();
    try {
      const {master}=await trustedRequest("read");
      if(document.hidden || !["vault","docs"].includes(ui.page) || binding!==biometricBinding())return;
      const key=await FlowVault.unlock(master,v2.state);
      if(document.hidden || !["vault","docs"].includes(ui.page) || binding!==biometricBinding())return;
      v2.key=key;await v2.opened();
    } catch (_) {
      await trustedRequest("clear").catch(()=>{}); await trustedState();
      ui.vaultError="Введите мастер-пароль, чтобы снова подключить этот телефон";if(["vault","docs"].includes(ui.page))render();
    }
  }
  function autoUnlockTrustedDevice() {
    if(!["vault","docs"].includes(ui.page)){trustedVisitAttempted=false;return;}
    if(document.hidden || ui.vaultUnlocked || v2.key || trustedVisitAttempted || trustedPending.size)return;
    if(!v2.state || !ui.vaultTrustedEnrolled || !ui.vaultTrustedAvailable)return;
    trustedVisitAttempted=true;void unlockTrustedDevice();
  }
  const biometricPending = new Map();
  let biometricVisitAttempted = false;
  async function unlockWithBiometric() {
    if (biometricPending.size || !v2.state) return;
    biometricVisitAttempted = true;
    const binding = biometricBinding();
    try {
      const master = await biometricRequest();
      if (document.hidden || ui.page !== "vault" || binding !== biometricBinding()) return;
      const key = await FlowVault.unlock(master, v2.state);
      if (document.hidden || ui.page !== "vault" || binding !== biometricBinding()) return;
      v2.key = key; await v2.opened();
    } catch (error) {
      if (error.message !== "biometric_cancel") say("Введите мастер-пароль и включите биометрию заново");
    }
  }
  function autoUnlockWithBiometric() {
    if (ui.page !== "vault") { biometricVisitAttempted = false; return; }
    if (document.hidden || ui.vaultUnlocked || v2.key || biometricVisitAttempted || biometricPending.size) return;
    if (!v2.state || !ui.vaultBiometricEnrolled || !ui.vaultBiometricAvailable) return;
    biometricVisitAttempted = true;
    void unlockWithBiometric();
  }

  const biometricBinding = () => v2.state ? `${v2.state.publicKey.x}.${v2.state.publicKey.y}.${v2.state.salt}` : "";
  function biometricState() {
    try {
      const state = JSON.parse(window.SorokaNative?.vaultBiometricState?.(biometricBinding()) || "{}");
      ui.vaultBiometricAvailable = Boolean(state.available);
      ui.vaultBiometricEnrolled = Boolean(state.enrolled);
    } catch { ui.vaultBiometricAvailable = ui.vaultBiometricEnrolled = false; }
  }
  window.__flowBiometric = (id, ok, value) => {
    const pending = biometricPending.get(id);
    if (!pending) return;
    biometricPending.delete(id); clearTimeout(pending.timer);
    if (ok) pending.resolve(value); else pending.reject(new Error(value === "cancel" ? "biometric_cancel" : "biometric_unavailable"));
  };
  function biometricRequest(master, binding = biometricBinding()) {
    return new Promise((resolve, reject) => {
      if (biometricPending.size) { reject(new Error("biometric_busy")); return; }
      const id = crypto.randomUUID().replaceAll("-", "");
      const timer = setTimeout(() => { biometricPending.delete(id); reject(new Error("biometric_unavailable")); }, 90000);
      biometricPending.set(id, { resolve, reject, timer });
      try { window.SorokaNative.vaultBiometric(id, binding, master || "", master !== undefined); }
      catch { window.__flowBiometric(id, false, "unavailable"); }
    });
  }
  if(!HEADLESS)document.addEventListener("visibilitychange", () => { if (document.hidden) v2.lock(); });

  /*
   * Документы — тем же ключом хранилища: поля и фото шифруются на устройстве,
   * сервер хранит вид (passport, inn…), название и шифр. Закрылось хранилище —
   * расшифрованное из памяти тоже уходит.
   */
  window.FlowDocs = {
    ready: () => Boolean(ui.vaultUnlocked && v2.key),
    async list() {
      const answer = await call({ action: "docs_list" });
      v2.touch();
      return (answer.items || []).map((d) => ({ id: d.id, kind: d.kind, title: d.title }));
    },
    async get(id) {
      const key = v2.key;
      if (!key || !ui.vaultUnlocked) throw new Error("vault_locked");
      const row = await call({ action: "docs_get", id: Number(id) });
      const secret = await FlowVault.decrypt(key, row.envelope);
      const imports = [];
      for (const item of row.imports || []) imports.push({ id: item.id, payload: await FlowVault.decrypt(key, item.envelope) });
      if (v2.key !== key || !ui.vaultUnlocked) throw new Error("vault_locked");
      let doc = { ...secret, id: row.id, kind: row.kind, title: row.title, _serverUpdatedAt: row.updated_at };
      if (imports.length) {
        let next = doc;
        const ids = [];
        for (const item of imports) {
          try {
            const merged = FlowDocumentImports.merge(next, [item]);
            next = merged.doc; ids.push(...merged.ids);
          } catch (error) {
            if (error.message !== "docs_too_large") throw error;
            toast("Для нового скана не хватает места в карточке. Удалите лишние вложения и откройте её снова.");
            break;
          }
        }
        if (!ids.length) return doc;
        next._serverImportIds = ids;
        // Save and acknowledge together. An interrupted response is safe because
        // appliedImports is encrypted in the saved document, and merging is idempotent.
        await window.FlowDocs.save(next);
        doc = next;
      }
      if (v2.key !== key || !ui.vaultUnlocked) throw new Error("vault_locked");
      v2.touch();
      return doc;
    },
    async save(doc) {
      const key = v2.key;
      if (!key || !ui.vaultUnlocked) throw new Error("vault_locked");
      const { id, kind, title } = doc;
      const secret = Object.fromEntries(Object.entries(doc).filter(([name]) => !["id", "kind", "title"].includes(name) && !name.startsWith("_server")));
      if (JSON.stringify(secret).length > 8_000_000) throw new Error("docs_too_large");
      const envelope = await FlowVault.encrypt(v2.state.publicKey, secret);
      if (v2.key !== key || !ui.vaultUnlocked) throw new Error("vault_locked");
      const answer = await call({ action: "docs_save", ...(id ? { id: Number(id) } : {}), kind, title, envelope,
        ...(doc._serverUpdatedAt ? { if_updated_at: doc._serverUpdatedAt } : {}),
        ...(doc._serverImportIds?.length ? { import_ids: doc._serverImportIds } : {}),
      }, 60000);
      doc._serverUpdatedAt = answer.updated_at;
      delete doc._serverImportIds;
      v2.touch();
      return answer.id;
    },
    async remove(id) { await call({ action: "docs_delete", id: Number(id) }); v2.touch(); },
  };
  const lockVault = v2.lock;
  v2.lock = function () {
    ui.docs = null;
    if (ui.sheet && String(ui.sheet.kind).startsWith("doc")) ui.sheet = null;
    const was = ui.vaultUnlocked;
    lockVault();
    if (was && ui.page === "docs") render();
  };

  // ------------------------------------------------------------ файлы из чата

  const STORE_KEY = "soroka-html-file:";

  /**
   * Страница живёт в песочнице без доступа к приложению: чужой скрипт не видит
   * ни данных бота, ни подписи Telegram. Но у песочницы нет своего хранилища,
   * а страницы вроде трекера курса хранят прогресс в localStorage — поэтому
   * внутрь подкладывается «хранилище» и присылает изменения родителю, а тот
   * запоминает их отдельно для каждого файла.
   */
  function storageShim(saved) {
    return `<script>(function(){var s=${JSON.stringify(saved).replace(/</g, "\u003c")};function mk(track){var api={getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(s,k)?s[k]:null},setItem:function(k,v){s[String(k)]=String(v);if(track)parent.postMessage({soroka:"storage",data:s},"*")},removeItem:function(k){delete s[String(k)];if(track)parent.postMessage({soroka:"storage",data:s},"*")},clear:function(){s={};if(track)parent.postMessage({soroka:"storage",data:s},"*")},key:function(i){return Object.keys(s)[i]||null}};Object.defineProperty(api,"length",{get:function(){return Object.keys(s).length}});return api}try{Object.defineProperty(window,"localStorage",{value:mk(true),configurable:true});Object.defineProperty(window,"sessionStorage",{value:mk(false),configurable:true})}catch(e){}})();<\/script>`;
  }

  window.sorokaOpenFile = (item) => openFile(item);
  window.sorokaSendSavedFile = (ref) => call({ action: "planner_send", ref });
  window.sorokaMovieSeries = ref => call({ action: "movie_series", ref }, 35000);
  window.sorokaUniverse = (action, fields = {}) => call({ ...fields, action: `universe_${action}` }, action === "order" ? 85000 : action === "hook" ? 60000 : 50000);
  window.sorokaMovieFind = query => call({ action: "movie_find", query }, 65000);
  window.sorokaMovieSeriesOrder = ref => call({ action: "movie_series_order", ref }, 85000);
  window.sorokaMovieSeriesPart = (ref, imdbId) => call({ action: "movie_series_part", ref, imdbId }, 35000);
  window.sorokaMovieSeriesHook = (ref, imdbId) => call({ action: "movie_series_hook", ref, imdbId }, 60000);
  window.sorokaMovieCard = async (ref) => {
    const identity = item => JSON.stringify([item?.title,item?.originalTitle,item?.year]);
    const before = identity(data?.saved?.movies?.find(movie=>movie.id===ref));
    const answer=await call({action:"movie_card",ref},30000);
    if (identity(data?.saved?.movies?.find(movie=>movie.id===ref)) !== before) throw new Error("superseded-movie-card");
    for(const store of [data,base]) {
      const item=store?.saved?.movies?.find(movie=>movie.id===ref);
      if(item){ const {genres,...fields}=answer;Object.assign(item,fields,{year:answer.year || undefined,minutes:answer.minutes || undefined});if(genres?.length){item.genre=genres[0];item.tags=genres.slice(1);} }
    }
    return answer;
  };
  window.sorokaMovieFacts = async (ref) => {
    const answer = await call({ action: "movie_facts", ref }, 30000);
    for (const store of [data, base]) {
      const item = store?.saved?.movies?.find(movie => movie.id === ref);
      if (item) Object.assign(item, { countries: answer.countries || [], minutes: answer.minutes || undefined });
    }
    return answer;
  };
  function acceptProductStatus(ref, answer) {
    // Цена пришла от сервера: обновляем и данные, и основу сравнения правок.
    for (const store of [data, base]) {
      const item = store?.saved?.products?.find(p => p.id === ref);
      if (!item) continue;
      if (answer.price > 0) { item.price = Number(answer.price); item.maxPrice = Math.max(Number(item.maxPrice) || 0, Number(answer.price)); }
      if (answer.oldPrice !== undefined) item.oldPrice = answer.oldPrice || undefined;
      if (answer.image) item.image = answer.image;
      if (answer.checkedAt !== undefined) item.checkedAt = answer.checkedAt;
      if (answer.checkState === "success" || answer.checkState === "failed") item.checkFailed = answer.unavailable;
    }
    return answer;
  }
  const productRevisions = new Map();
  const wishPhoneWakes = new Map();
  function wakeWishPrices(answer) {
    if (!answer.result?.priceCheck?.pending) return answer;
    let immediate=false;
    try { immediate=Boolean(android?.phoneAction && android?.phoneState && JSON.parse(android.phoneState()).priceChecks); } catch (_) {}
    answer.phoneMode=immediate?'immediate':'background';
    const task=answer.phoneTask;
    if (immediate && task && Date.now()-(wishPhoneWakes.get(task.id)||0)>30000) {
      try { android.phoneAction('priceCheck:'+task.productId+':'+task.id);wishPhoneWakes.set(task.id,Date.now()); }
      catch (_) { answer.phoneMode='background'; }
    }
    return answer;
  }
  window.sorokaWishState = async (ref, searchId) => wakeWishPrices(await call({ action: "product_wish_state", ref, ...(searchId ? { searchId } : {}) }, 15000));
  window.sorokaWishSearch = async (ref, params) => wakeWishPrices(await call({ action: "product_find", ref, ...params }, 15000));
  window.sorokaWishRetry = async (ref, searchId) => wakeWishPrices(await call({action:'product_wish_retry',ref,searchId},15000));
  window.sorokaWishSelect = async (ref, params) => {
    const answer = await call({ action: "product_wish_select", ref, ...params }, 15000);
    productRevisions.set(ref, (productRevisions.get(ref) || 0) + 1);
    for (const store of [data, base]) {
      const item = store?.saved?.products?.find(p => p.id === ref);
      if (item) Object.assign(item, answer.product);
    }
    return answer;
  };
  window.sorokaProductStatus = async (ref) => {
    const revision = productRevisions.get(ref) || 0;
    const answer = await call({ action: "product_status", ref }, 15000);
    if ((productRevisions.get(ref) || 0) !== revision) throw new Error("superseded-status");
    return acceptProductStatus(ref, answer);
  };
  window.sorokaProductRefresh = async (ref) => {
    productRevisions.set(ref, (productRevisions.get(ref) || 0) + 1);
    const answer = await call({ action: "product_refresh", ref }, 30000);
    acceptProductStatus(ref, answer);
    if (answer.pending && android?.phoneAction && android?.phoneState) {
      try {
        if (JSON.parse(android.phoneState()).priceChecks && answer.taskId) android.phoneAction("priceCheck:" + ref.replace(/^product:/, "") + ":" + answer.taskId);
        else answer.needsPhoneUpdate = true;
      } catch (_) { /* очередь остаётся доступной фоновому опросу */ }
    }
    if (!answer.pending && !answer.processing) return window.sorokaProductStatus(ref).catch(() => answer);
    return answer;
  };
  const priceWaits = {};
  window.__sorokaPriceReply = (id, json) => { const w = priceWaits[id]; if (!w) return; delete priceWaits[id]; try { w(JSON.parse(json)); } catch (_) { w(null); } };
  function pagePrice(url) {
    return new Promise((done) => {
      const id = "p" + Date.now().toString(36);
      priceWaits[id] = done;
      setTimeout(() => { if (priceWaits[id]) { delete priceWaits[id]; done(null); } }, 40000);
      try { android.pagePrice(id, url); } catch (_) { delete priceWaits[id]; done(null); }
    });
  }
  window.sorokaCardStores = (title, lat, lng) => call({ action: "card_stores", title, lat, lng }, 30000);
  /** Раздел «VPN»: действия с сервером идут через приложение бота к сервису управления. */
  // Ответ тренера потоком: onEvent(type, data) на каждое событие SSE.
  // Сеть Android-приложения поток не отдаёт — тогда бросаем, и экран
  // переходит на обычный ответ с озвучкой следом.
  window.sorokaEnglishStream = async (args, onEvent) => {
    const init = tg && tg.initData;
    const device = init ? "" : deviceKey();
    if (!init && !device) throw new Error("no-stream");
    const response = await fetch(API, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...(init ? { initData: init } : { device }), action: "english_stream", args: args || {} }),
      signal: AbortSignal.timeout(90000),
    });
    if (!response.ok || !response.body) throw new Error("stream-failed");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let cut;
      while ((cut = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, cut); buffer = buffer.slice(cut + 2);
        const type = (block.match(/^event: (.+)$/m) || [])[1];
        const data = (block.match(/^data: (.*)$/m) || [])[1] || "";
        if (type) onEvent(type, type === "audio" ? data : (() => { try { return JSON.parse(data); } catch (_) { return {}; } })());
      }
    }
  };
  window.sorokaEnglish = (op, args) => call({ action: "english", op, args: args || {} }, ["rule", "booktr", "bookadd"].includes(op) ? 150000 : ["chat", "speech", "check", "debrief"].includes(op) ? 60000 : 20000);
  window.sorokaPiano = (op, args) => call({ action: "piano", op, args: args || {} }, ["review", "reply", "speak", "speech", "transcribe"].includes(op) ? 60000 : 20000);
  // Спорт (перенос WooSport): состояние, правки путями, импорт программы от ИИ.
  const sportPhaseRead=()=>{try{return JSON.parse(android?.sportPhaseState?.()||"{}")}catch(_){return {}}};
  window.sorokaSportTimer = {
    get available(){const state=sportPhaseRead();return state.contract===2&&state.bindingValid===true&&state.capabilities?.phaseOnly===2;},
    update: state => {try {if(state?.contract!==2)return window.flowSportNativeClock?.publishLegacy?.(state)===true;return android?.sportPhaseUpdate?.(JSON.stringify(state))===true;}catch(_){return false;}},
    read: sportPhaseRead,
    stop: expected => {if(!expected||expected.contract!==2)return false;try{return android?.sportPhaseUpdate?.(JSON.stringify({...expected,op:"stop"}))===true}catch(_){return false;}},
  };
  window.sorokaOpenSport = target => { if(target)return window.flowSportNativeClock?.open?.(target)===true;navigate("sport");if(typeof spState==="function")spState().tab="training";render();return true; };
  window.sorokaSport = (op, args) => call({ action: "sport", op, args: args || {} }, op === "import" ? 30000 : 20000);
  window.sorokaVpn = (op, args) => call({ action: "vpn", op, args: args || {} }, 30000);
  let pcStateSource = null;
  window.sorokaPc = (payload) => {
    if (payload.op === "state" && window.FlowActivity) {
      pcStateSource ||= window.FlowActivity.createStateSource(() => call({ action: "pc", op: "state" }, 30000), { publish: state => window.dispatchEvent(new CustomEvent("flow:pc-state", { detail: state })) });
      return pcStateSource.read();
    }
    if (payload.op === "send") {
      pcStateSource?.invalidate();
      return call({ action: "pc", ...payload }, 30000).finally(() => pcStateSource?.invalidate());
    }
    return call({ action: "pc", ...payload }, 30000).then(answer => {
      if (payload.op === "result" && answer?.status === "done" && answer?.cmd === "rm_targets") pcStateSource?.invalidate();
      return answer;
    });
  };
  window.sorokaHear = (audio) => call({ action: "voice_text", audio, format: "wav" }, 70000);
  window.sorokaFindRecipes = (query) => call({ action: "recipe_find", query }, 60000);
  // List-image wire v1: credentials stay private and uploads never change owner.
  const listImageOwnerCredentials=new WeakMap(),listImageCapabilities=new WeakSet();
  let listImageOwnerToken=null,listImageObserved=null,listImageProvider=null;
  function invalidateListImageOwner(){listImageOwnerToken=null;listImageObserved=null;listImageProvider=null;}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)invalidateListImageOwner();});
  window.addEventListener('flow:suspend',invalidateListImageOwner);
  function listImageOwner(){const value=readEnglishCredentials(),provider=value.initData?window.Telegram?.WebApp:window.SorokaAndroid;if(document.hidden||nativeSuspended||!value.initData&&!value.device){invalidateListImageOwner();return null;}if(!listImageOwnerToken||listImageProvider!==provider||!sameEnglishCredentials(value,listImageObserved)){listImageObserved={...value};listImageProvider=provider;listImageOwnerToken=Object.freeze({kind:'list-image-owner'});listImageOwnerCredentials.set(listImageOwnerToken,listImageObserved);}return listImageOwnerToken;}
  function requireListImageOwner(owner){if(!owner||owner!==listImageOwner()||!listImageOwnerCredentials.has(owner))throw new Error('list_image_owner_changed');return listImageOwnerCredentials.get(owner);}
  function listImageId(ref){const match=String(ref||'').match(/^list[:-](\d+)$/);if(!match||!Number.isSafeInteger(Number(match[1]))||Number(match[1])<1)throw new Error('list_image_invalid_ref');return Number(match[1]);}
  async function listImageCall(body,owner){const captured=requireListImageOwner(owner),answer=await call(body,60000,0,null,null,{...captured,isCurrent:()=>owner===listImageOwner()});requireListImageOwner(owner);return answer;}
  function reconcileListImage(ref,list,itemId){
    const id=listImageId(ref),localId='list:'+id,accepted=list.items?.find(item=>String(item.id)===String(itemId));
    if(!accepted)throw new Error('list_image_invalid_ack');
    const patch=pool=>{const row=pool?.find(item=>String(item.id)===localId||String(item.id)===String(id));if(!row)return;const item=row.items?.find(item=>String(item.id)===String(itemId));if(item){if(accepted.image==null)delete item.image;else item.image=clone(accepted.image);}row.version=list.version;row.imageVersion=1;};
    patch(base?.saved?.lists);patch(typeof data==='undefined'?null:data?.saved?.lists);patch(lastFull?.saved?.lists);keepPending();if(lastFull)keepSnapshot(lastFull);
  }
  window.sorokaListImage=Object.freeze({
    owner:listImageOwner,
    async open(ref,owner=listImageOwner()){const answer=await listImageCall({action:'list_open',id:listImageId(ref)},owner),list=answer.list;if(!list||list.imageVersion!==1)throw new Error('list_image_unsupported');listImageCapabilities.add(owner);return list;},
    async upload(fileData,mime,owner=listImageOwner()){requireListImageOwner(owner);if(!listImageCapabilities.has(owner))throw new Error('list_image_unsupported');const answer=await listImageCall({action:'note_image',data:fileData,mime},owner);if(!answer.url)throw new Error(answer.error||'upload');return answer.url;},
    async patch(ref,itemId,version,image,owner=listImageOwner()){
      requireListImageOwner(owner);if(!listImageCapabilities.has(owner))throw new Error('list_image_unsupported');listImageInFlight++;
      try{const until=Date.now()+60000;while(flying||refreshing){requireListImageOwner(owner);if(Date.now()>until)throw new Error('list_image_sync_busy');await new Promise(resolve=>setTimeout(resolve,30));}
        const answer=await listImageCall({action:'list_image',id:listImageId(ref),itemId,version,imageVersion:1,image},owner),list=answer.list;
        if(!list||list.imageVersion!==1)throw new Error('list_image_invalid_ack');reconcileListImage(ref,list,itemId);return list;
      }finally{listImageInFlight--;if(again&&!flying)schedule(0);}
    }
  });

  /** Картинка из заметки: Storage возвращает публичный URL, тело остаётся Markdown. */
  window.sorokaUploadNoteImage = async (fileData, mime) => {
    const answer = await call({ action: "note_image", data: fileData, mime }, 60000);
    if (!answer.url) throw new Error(answer.error || "upload");
    return answer.url;
  };
  /** Мини-сайт с телефона: файл уходит в чат с ботом и становится записью «Файлы». */
  window.sorokaUploadSite = async (name, html) => {
    const answer = await call({ action: "site_upload", name, html }, 60000);
    if (!answer.id) throw new Error("upload");
    (data.saved.files = data.saved.files || []).unshift({ id: answer.id, title: answer.title, description: "", topic: "", tags: [], source: "Из приложения", inChat: true, viewed: false, pinned: false, created: new Date().toISOString() });
    if (base && base.saved && Array.isArray(base.saved.files)) base.saved.files.unshift(JSON.parse(JSON.stringify(data.saved.files[0])));
    try { localStorage.setItem("soroka-site:" + answer.id, JSON.stringify({ kind: "html", name: answer.title, html })); } catch (_) {}
    return answer;
  };
  async function openFile(item) {
    if (!item) return;
    const layer = document.createElement("div");
    layer.className = "live-file";
    layer.innerHTML = `<header><strong>${escape(item.title)}</strong><button type="button" class="live-file-close" aria-label="Закрыть">Закрыть</button></header><div class="live-file-body"><div class="live-file-wait"><span class="live-spin big"></span><small>Открываю файл…</small></div></div>`;
    document.body.appendChild(layer);
    let channel = null;
    const close = () => { layer.remove(); if (channel) window.removeEventListener("message", channel); };
    layer.querySelector(".live-file-close").addEventListener("click", close);
    const body = layer.querySelector(".live-file-body");
    try {
      // Мини-сайт открываем из копии на телефоне сразу, а свежую версию тянем в фоне.
      const CACHE = "soroka-site:" + item.id;
      let cached = null;
      try { cached = JSON.parse(localStorage.getItem(CACHE) || "null"); } catch (_) {}
      const fresh = call({ action: "file_open", ref: String(item.id) }, 40000).then((f) => {
        if (f && f.kind === "html" && f.html.length < 2_500_000) { try { localStorage.setItem(CACHE, JSON.stringify(f)); } catch (_) {} }
        return f;
      });
      const file = cached && cached.kind === "html" ? cached : await fresh;
      fresh.catch(() => null);
      if (file.kind === "html") {
        const key = STORE_KEY + item.id;
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch (_) {}
        const frame = document.createElement("iframe");
        // Без allow-same-origin: страница чужая, приложению она не родная.
        frame.setAttribute("sandbox", "allow-scripts allow-forms allow-modals allow-popups allow-downloads");
        frame.title = item.title;
        const shim = storageShim(saved);
        const html = /<head[^>]*>/i.test(file.html) ? file.html.replace(/<head[^>]*>/i, (m) => m + shim) : shim + file.html;
        frame.srcdoc = html;
        body.innerHTML = "";
        body.appendChild(frame);
        channel = (event) => {
          if (event.source !== frame.contentWindow || !event.data || event.data.soroka !== "storage") return;
          try {
            const text = JSON.stringify(event.data.data || {});
            if (text.length < 1_000_000) localStorage.setItem(key, text);
          } catch (_) {}
        };
        window.addEventListener("message", channel);
      } else if (file.kind === "image") {
        body.innerHTML = `<img class="live-file-image" alt="${escape(item.title)}" src="data:${escape(file.mime)};base64,${file.base64}">`;
      } else if (file.kind === "text") {
        body.innerHTML = `<pre class="live-file-text">${escape(file.text)}</pre>`;
      } else {
        body.innerHTML = `<div class="live-file-wait"><small>${escape(file.reason || "Этот файл здесь не открыть.")}</small><button type="button" class="primary-button" data-file-send>Прислать в чат</button></div>`;
        body.querySelector("[data-file-send]").addEventListener("click", () => { close(); sendToChat(String(item.id)); });
      }
    } catch (error) {
      body.innerHTML = `<div class="live-file-wait"><small>${error.status === 404 ? "Файл не найден." : "Не получилось открыть файл — проверьте связь."}</small></div>`;
    }
  }

  function intercept(event) {
    const control = event.target.closest && event.target.closest("[data-action]");
    if (!control) return;
    const action = control.dataset.action;
    const stop = () => { event.preventDefault(); event.stopImmediatePropagation(); };
    if (action === "file-open") { stop(); openFile(sheetItem()); return; }
    // Карты — сразу форма: номер карты модели угадывать нечего.
    if (action === "saved-new" && ui.page === "saved" && ui.savedCategory === "cards") { stop(); openSavedRecord("cards"); return; }
    if (action === "saved-new" && ui.page === "saved" && ui.savedCategory === "products" && ui.productTab === "wishes") { stop(); openSavedRecord("products"); return; }
    if (action === "saved-new" && ui.page === "saved" && ["notes", "lists"].includes(ui.savedCategory)) { stop(); ui.sheet = { kind: "saved-add-menu" }; render(); return; }
    if (action === "universal-add" || action === "saved-new" || action === "saved-search") { stop(); openComposer(); return; }
    if (action === "ticket-code-kind" && !control.closest(".live-code-full")) {
      stop();
      const item = (data.saved.tickets || []).find((t) => t.id === control.dataset.ticket);
      if (flipCodes(item, control.dataset.kind)) render();
      return;
    }

    if (action === "reset") { stop(); ui.menu = false; render(); refresh(true).then(() => say("Обновлено")); return; }
    if (action === "return-chat") { stop(); closeApp(); return; }
    // Настройки телефона теперь в «Настройках» приложения (раздел «Телефон»);
    // старое приложение без моста — по-прежнему нативный экран.
    if (action === "android-settings") {
      stop(); ui.menu = false;
      if (android && android.phoneState) {
        if (document.documentElement.dataset.flowSkin === "glow") location.hash = "settings/phone";
        else { ui.page = "settings"; render(); setTimeout(() => document.querySelector(".phone-panel")?.scrollIntoView({ block: "start", behavior: "smooth" }), 80); }
      } else { render(); try { android.settings(); } catch (_) {} }
      return;
    }
    if (action === "saved-send") {
      stop();
      const item = sheetItem();
      if (item) sendToChat(String(item.id));
      return;
    }
    if (action === "post-open-bot") { stop(); const item = sheetItem(); if (item) sendToChat(String(item.id)); return; }
    if (action === "payment-confirm") {
      // Списание запишет бот (как по кнопке в чате): сам платёж отмечаем, а
      // операцию не заводим здесь, иначе их будет две.
      stop();
      const p = data.finance.payments.find((x) => x.id === control.dataset.id);
      if (p) { p.status = "confirmed"; p.paidAt = todayIso(); save(); say("Отметил — списание запишется"); }
      return;
    }
    if (action === "vault-lock") { stop(); trustedVisitAttempted=true; v2.lock(); return; }
    if (action === "vault-trusted-forget") {
      stop(); trustedRequest("clear").then(async()=>{await trustedState();v2.lock();render();}).catch(()=>say("Не удалось отключить быстрый вход")); return;
    }
    if (action === "vault-biometric-disable") {
      stop(); window.SorokaNative?.vaultBiometricClear?.(); biometricState(); render(); say("Вход по биометрии отключён на этом телефоне"); return;
    }
    if (action === "vault-biometric") {
      stop();
      void unlockWithBiometric();
      return;
    }
    if (action === "vault-reveal" || action === "vault-edit" || action === "vault-copy" || action === "vault-open") {
      const item = data.vault.find((x) => x.id === control.dataset.id);
      if (item && item.password === null && v2.key) {
        stop();
        v2.reveal(item).then(() => control.click()).catch((e) => vault.fail(e));
      } else v2.touch();
      return;
    }
    if (action === "vault-delete") {
      stop();
      const item = data.vault.find((x) => x.id === (ui.sheet && ui.sheet.id));
      if (!item || !window.confirm(`Удалить «${item.service}» из хранилища?`)) return;
      call({ action: "vault2_delete", id: v2.num(item) })
        .then(() => v2.list()).then(() => { ui.sheet = null; render(); say("Удалено"); }).catch((e) => vault.fail(e));
      return;
    }
    if (action === "vault-migrate") {
      // Прежнее хранилище: список и каждый пароль по одному, сюда — уже шифром.
      stop();
      vault.list().then(async () => {
        const have = new Set((await call({ action: "vault2_list" })).items.map((x) => String(x.service).toLowerCase()));
        const old = data.vault.filter((x) => !have.has(x.service.toLowerCase()));
        let moved = 0;
        for (const item of old) {
          await vault.reveal(item);
          await v2.save(null, item.service, { login: item.login || "", password: item.password || "", note: item.note || "" });
          moved++;
        }
        ui.vaultLegacy = 0;
        await v2.list(); render();
        say(`Перенёс ${moved} — старые записи можно удалить в прежнем хранилище`);
      }).catch((e) => { vault.fail(e); v2.list().then(render).catch(() => {}); });
      return;
    }
  }

  function interceptSubmit(event) {
    const form = event.target;
    if (!form || !form.id) return;
    if (form.id === "quick-capture-form") {
      // «+» — как сообщение боту: разбирает он. Пока думает — видно, что думает;
      // разобрал — видно, что завёл, и запись открывается отсюда же.
      event.preventDefault(); event.stopImmediatePropagation();
      const text = String(new FormData(form).get("text") || "").trim();
      if (!text) return;
      const button = form.querySelector("button[type=submit]");
      if (button) { button.disabled = true; button.innerHTML = '<span class="live-spin"></span>Отправляю…'; }
      call({ action: "planner_capture", text }).then((answer) => {
        ui.sheet = null; render();
        captureProgress(text, answer.item);
      }).catch(() => {
        if (button) { button.disabled = false; button.textContent = "Разобрать сообщение"; }
        say("Не отправилось — попробуйте ещё раз");
      });
      return;
    }
    const vaultForm = { "vault-form": 1, "vault-unlock-form": 1, "vault-setup-form": 1, "vault-master-form": 1 };
    if (!vaultForm[form.id]) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const f = new FormData(form);
    const busy = (on) => { const b = form.querySelector("button[type=submit]"); if (b) { b.disabled = on; if (on) b.dataset.label = b.textContent; b.innerHTML = on ? '<span class="live-spin"></span>Шифрую…' : (b.dataset.label || "Готово"); } };
    const master = String(f.get("master") || "");
    if ((form.id === "vault-setup-form" || form.id === "vault-master-form") && master !== String(f.get("repeat") || "")) { say("Пароли не совпадают"); return; }
    busy(true);
    const done = (p) => p.catch((e) => { busy(false); if (e.message === "vault_master_wrong") { ui.vaultError = "Неверный мастер-пароль"; render(); } else vault.fail(e); });
    if (form.id === "vault-unlock-form") {
      done((async () => {
        if (!v2.state) await v2.load();
        const unlockedKey = await FlowVault.unlock(master, v2.state);
        await rememberTrustedDevice(master);
        if (document.hidden) return;
        v2.key = unlockedKey;
        await v2.opened();
      })());
    } else if (form.id === "vault-setup-form") {
      done((async () => {
        const keys = await FlowVault.setup(master);
        await call({ action: "vault2_setup", ...keys });
        v2.loading = null; await v2.load();
        await rememberTrustedDevice(master);
        if(document.hidden)return;
        v2.key = await FlowVault.unlock(master, v2.state);
        await v2.opened();
        say("Хранилище создано. Мастер-пароль нигде не сохранён — запомните его");
      })());
    } else if (form.id === "vault-master-form") {
      done((async () => {
        const wrapped = await FlowVault.rewrap(String(f.get("old") || ""), master, v2.state);
        await call({ action: "vault2_rewrap", ...wrapped });
        window.SorokaNative?.vaultBiometricClear?.();
        if(window.FlowTrusted?.postMessage) await trustedRequest("clear").catch(()=>{});
        await trustedState();
        v2.loading = null; await v2.load();
        ui.sheet = null; render(); say("Мастер-пароль сменён");
      })());
    } else {
      const existing = data.vault.find((x) => x.id === (ui.sheet && ui.sheet.id));
      done((async () => {
        await v2.save(existing ? v2.num(existing) : null, String(f.get("service") || "").trim(), {
          login: String(f.get("login") || "").trim(), password: String(f.get("password") || ""), note: String(f.get("note") || "").trim(),
        });
        await v2.list(); ui.sheet = null; render(); say("Сохранено");
      })());
    }
  }

  // ------------------------------------------------------------ ход разбора

  const KIND_NAME = { task: "Дело", event: "Событие", note: "Заметка", link: "Материал", recipe: "Рецепт", movie: "Фильм",
    product: "Товар", debt: "Долг", payment: "Платёж", tx: "Операция", place: "Адрес", metric: "Показатель", list: "Список" };

  let captureSequence = 0, assistantCaptureOwner = null;
  function captureSignal(detail) {
    document.dispatchEvent(new CustomEvent("flow:composecapture", { detail }));
  }
  function captureProgress(text, item, options = {}) {
    const embedded = options.embedded === true;
    const signal = (phase, detail = {}) => { if (embedded) captureSignal({ phase, requestId: options.requestId, item, ...detail }); };
    const layer = embedded ? null : document.createElement("div");
    let open = true, timer = null, reading = false;
    const close = () => { open = false; clearTimeout(timer); layer?.remove(); document.removeEventListener("flow:composecapture", closed); document.removeEventListener("visibilitychange", visibility); };
    function closed(event) { if (event.detail?.phase === "closed" && !(options.retainOnClose === true && event.detail.retain === true && event.detail.requestId === options.requestId)) close(); }
    if (embedded) document.addEventListener("flow:composecapture", closed);
    if (layer) {
    layer.className = "modal-backdrop live-capture-backdrop";
    layer.innerHTML = `<section class="sheet live-capture" role="dialog" aria-modal="true" aria-live="polite"><div class="sheet-handle"></div>
      <div class="live-capture-state"><span class="live-spin big"></span><strong>Бот разбирает сообщение…</strong><small>Обычно это несколько секунд</small></div>
      <p class="live-capture-source">${escape(text)}</p><div class="live-capture-actions"><button type="button" class="ghost-button" data-close>Закрыть</button></div></section>`;
    document.body.appendChild(layer);
    layer.addEventListener("click", (event) => {
      if (event.target === layer || event.target.closest("[data-close]")) close();
      const again = event.target.closest("[data-again]");
      if (again) { close(); openComposer(); }
      const ref = event.target.closest("[data-ref]");
      if (ref) { close(); openRef(ref.dataset.ref); }
    });
    }
    const started = Date.now();
    const tick = async () => {
      if (!open || reading || options.retainOnClose === true && document.hidden) return;
      reading = true;
      try {
      const status = await call({ action: "planner_capture_status", item }).catch(() => null);
      if (!open) return;
      if (status && status.done) {
        await refresh(options.retainOnClose !== true);
        if (!open) return;
        const records = status.records || [];
        if (embedded) {
          const reply = typeof status.reply === "string" ? status.reply : typeof status.message === "string" ? status.message : "";
          signal("result", { records: records.map(record => ({ ref: record.ref, kind: record.kind, title: record.title || "" })), recordCount: records.length, reply, empty: !records.length && !reply.trim() });
          close();
          return;
        }
        layer.querySelector(".live-capture-state").innerHTML = records.length
          ? `<span class="live-done">✓</span><strong>${records.length === 1 ? "Записал" : `Записал ${records.length}`}</strong>`
          : `<span class="live-done">✓</span><strong>Бот ответил в чате</strong><small>Записей из этого сообщения не получилось</small>`;
        layer.querySelector(".live-capture-actions").innerHTML =
          records.map((r) => `<button type="button" class="live-capture-record" data-ref="${escape(r.ref)}"><small>${escape(KIND_NAME[r.kind] || "Запись")}</small><span>${escape(r.title || "Без названия")}</span></button>`).join("") +
          `<div class="live-capture-buttons"><button type="button" class="ghost-button" data-close>Закрыть</button><button type="button" class="primary-button" data-again>Разобрать ещё</button></div>`;
        return;
      }
      if (Date.now() - started > 90000) {
        if (embedded) { signal("pending", { message: "Обработка продолжается. Ответ придёт в чат, запись появится в Flow." }); close(); return; }
        layer.querySelector(".live-capture-state").innerHTML = `<strong>Бот ещё думает</strong><small>Ответ придёт в чат, запись появится здесь сама</small>`;
        return;
      }
      timer = setTimeout(tick, 1500);
      } finally { reading = false; }
    };
    function visibility() { if (!open || options.retainOnClose !== true) return; clearTimeout(timer); if (!document.hidden && !reading) timer = setTimeout(tick, 0); }
    if (options.retainOnClose === true) document.addEventListener("visibilitychange", visibility);
    timer = setTimeout(tick, 1200);
    return close;
  }

  /**
   * Открыть запись по ссылке «вид:номер» — ту самую карточку, а не раздел.
   * Событие с билетом открывается билетом: у него коды и места. Раньше здесь
   * открывалось окно вида «edit», которого в приложении нет, — и кнопка из
   * чата показывала просто главный экран.
   */
  window.sorokaOpenRef = (ref) => openRef(ref);
  function openRef(ref) {
    const [kind, num] = String(ref).split(":");
    const has = (list, id) => (list || []).some((r) => r.id === id);
    if (kind === "event" && has(data.saved.tickets, `ticket:${num}`)) { navigate("saved"); openSavedRecord("tickets", `ticket:${num}`); return; }
    if (kind === "task" && has(data.tasks, ref)) { navigate("tasks"); openEntry("task", undefined, ref); return; }
    if (kind === "event" && has(data.events, ref)) { navigate("upcoming"); openEntry("event", undefined, ref); return; }
    if (kind === "note") { navigate("saved"); openSavedRecord("notes", ref); return; }
    // Скидочная карта — раскрытой в кошельке, с кодом.
    if (kind === "card") { navigate("saved"); ui.savedCategory = "cards"; ui.walletOpen = ref; ui.sheet = null; render(); return; }
    for (const key of Object.keys(data.saved)) {
      if (has(data.saved[key], ref)) { navigate("saved"); openSavedRecord(key, ref); return; }
    }
    const f = data.finance || {};
    if (kind === "goal" && has(f.goals, ref)) { navigate("finance"); openGoalDeposit(ref); return; }
    const entity = kind === "debt" ? "debt" : kind === "payment" ? "payment" : kind === "budget" ? "budget"
      : kind === "tx" ? (has(f.transfers, ref) ? "transfer" : "transaction") : "";
    if (entity && has(financeEntityList(entity), ref)) { navigate("finance"); openFinanceForm(entity, ref); return; }
    if (kind === "metric") { navigate("metrics"); if (has(data.metrics, ref)) { ui.sheet = { kind: "metric", id: ref, justRendered: false }; render(); } return; }
    if (kind === "project") { navigate("projects"); if (has(data.projects, ref)) { ui.sheet = { kind: "project", id: ref, justRendered: false }; render(); } return; }
    if (["tx", "debt", "payment", "budget", "goal"].includes(kind)) navigate("finance");
  }

  // ------------------------------------------------------------ ссылка из бота

  // Кнопка «Открыть в приложении» у карточки: ?page=movies&rid=5.
  const PAGE_KIND = {
    tasks: "task", events: "event", notes: "note", links: "link", recipes: "recipe", movies: "movie", goods: "product",
    debts: "debt", payments: "payment", money: "tx", shop: "list", projects: "project", lists: "list", tickets: "ticket",
    places: "place", metrics: "metric", goals: "goal", budgets: "budget", cards: "card",
  };
  window.sorokaOpenPC = () => { navigate("pc"); render(); return true; };
  window.sorokaOpenPlannerDay = (date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return false;
    const at = new Date(date + "T12:00:00Z");
    if (!Number.isFinite(at.getTime()) || at.toISOString().slice(0,10) !== date) return false;
    navigate("today");
    ui.selected = date; ui.calendarAnchor = date; ui.month = date.slice(0,7) + "-01";
    render(); return true;
  };
  function widgetNoteIntentCurrent(intent) {
    return Boolean(intent)&&widgetNoteIntent===intent&&!intent.cancelled&&!nativeSuspended&&!document.hidden&&ui.page===intent.page&&ui.sheet===intent.sheet;
  }
  function endWidgetNoteIntent(intent, continuing = false) {
    intent.cancelled=true;intent.cleanup();
    if(widgetNoteIntent!==intent)return;
    widgetNoteIntent=null;
    if(!continuing&&widgetNoteReadToken){
      widgetNoteReadToken.cancelled=true;widgetNoteReadToken=null;widgetNoteRead=null;
      if(again&&!flying&&!warming){again=false;schedule(50);}
    }
  }
  function readWidgetNoteSnapshot() {
    if(widgetNoteRead)return widgetNoteRead;
    const token={cancelled:false};widgetNoteReadToken=token;
    let task;
    task=(async()=>{
      if(warming&&warmWidgetSnapshot)return await warmWidgetSnapshot;
      const started=Date.now();
      while(flying||refreshing||widgetSnapshotWrites){
        if(token.cancelled||!widgetNoteIntentCurrent(widgetNoteIntent))return null;
        if(Date.now()-started>20000)throw new Error("note-read-busy");
        await new Promise(resolve=>setTimeout(resolve,50));
      }
      if(token.cancelled||!widgetNoteIntent||!widgetNoteIntentCurrent(widgetNoteIntent))return null;
      const snapshot=await call({action:"planner_snapshot"},60000,0,token);
      if(!token.cancelled&&widgetNoteIntent&&widgetNoteIntentCurrent(widgetNoteIntent))adopt(snapshot,{},diff(base,data));
      return snapshot;
    })().finally(()=>{
      if(widgetNoteRead===task)widgetNoteRead=null;
      if(widgetNoteReadToken===token)widgetNoteReadToken=null;
      if(again&&!flying&&!warming){again=false;schedule(50);}
    });
    widgetNoteRead=task;return task;
  }
  window.sorokaOpenNote = (ref) => {
    if(!widgetNoteRef(ref))return false;
    if(typeof savedItems!=="function"||typeof data==="undefined"||typeof ui==="undefined"||!base)return null;
    if(widgetNoteIntent)endWidgetNoteIntent(widgetNoteIntent,true);
    if(!warming&&!flying&&!refreshing&&!widgetSnapshotWrites&&!widgetNoteRead&&savedItems("notes").some(note=>note.id===ref)){
      navigate("saved");if(ui.page!=="saved"||ui.sheet)return false;
      widgetNoteTarget=ref;openSavedRecord("notes",ref);return true;
    }
    widgetNoteTarget=ref;
    const intent={ref,page:ui.page,sheet:ui.sheet,cancelled:false,cleanup:()=>{}};
    const cancel=()=>endWidgetNoteIntent(intent),visibility=()=>{if(document.hidden)cancel();};
    const events=["pointerdown","keydown","input","change"];
    for(const event of events)document.addEventListener(event,cancel,true);
    document.addEventListener("visibilitychange",visibility);window.addEventListener("flow:suspend",cancel);
    intent.cleanup=()=>{for(const event of events)document.removeEventListener(event,cancel,true);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("flow:suspend",cancel);};
    widgetNoteIntent=intent;
    readWidgetNoteSnapshot().then(snapshot=>{
      if(!snapshot||!widgetNoteIntentCurrent(intent))return;
      if(!savedItems("notes").some(note=>note.id===ref)){say("Заметка недоступна");return;}
      navigate("saved");if(ui.page==="saved"&&!ui.sheet)openSavedRecord("notes",ref);
    }).catch(error=>{if(widgetNoteIntentCurrent(intent)){if(error?.status===401)askReopen();else say("Не удалось открыть заметку. Проверьте связь и попробуйте ещё раз.");}})
      .finally(()=>endWidgetNoteIntent(intent));
    return true;
  };
  // Widget + opens the existing ordinary-note editor; it never creates a record itself.
  window.sorokaCreateNote = () => {
    if(typeof data==="undefined"||typeof ui==="undefined"||!base||typeof openSavedRecord!=="function")return null;
    if(document.hidden||(typeof window.sorokaCanPoll==="function"&&!window.sorokaCanPoll()))return null;
    if(ui.page==="saved"&&ui.savedCategory==="notes"&&ui.sheet?.kind==="saved"&&ui.sheet.category==="notes"&&!ui.sheet.id)return true;
    navigate("saved");
    if(ui.page!=="saved"||ui.sheet)return false;
    ui.savedCategory="notes";ui.savedSection="";ui.savedQuery="";
    openSavedRecord("notes");
    return true;
  };

  function openDeepLink() {
    const params = new URLSearchParams(location.search);
    const page = params.get("page") || "";
    const rid = params.get("rid") || "";
    const start=params.get("tgWebAppStartParam")||window.Telegram?.WebApp?.initDataUnsafe?.start_param||"";
    if(!page&&/^note_[1-9]\d{0,18}$/.test(start)){window.sorokaOpenNote("note:"+start.slice(5));return;}
    if(page==="notes"&&params.get("create")==="1"){window.sorokaCreateNote();return;}
    if(page==="notes"&&rid){window.sorokaOpenNote("note:"+rid);return;}
    if (page === "pc") { window.sorokaOpenPC(); return; }
    if (page === "render") { navigate("render"); render(); return; }
    if (page === "english") { navigate("english"); render(); return; }
    if (page === "piano") { navigate("piano"); render(); return; }
    if (page === "sport") { navigate("sport"); render(); return; }
    if (page === "sleep") { navigate("today"); render(); return; }
    if (page === "tasks" && params.has("date") && window.sorokaOpenPlannerDay(params.get("date"))) return;
    // «Открыть пароли» из чата.
    if (params.get("tab") === "vault") { navigate("vault"); return; }
    if (params.get("tab") === "docs") { navigate("docs"); return; }
    if (!page) return;
    const kind = PAGE_KIND[page];
    if (!rid || !kind) {
      const to = { tasks: "tasks", events: "upcoming", money: "finance", debts: "finance", payments: "finance", projects: "projects" }[page];
      if (to) navigate(to);
      return;
    }
    // Билет из чата («Открыть в приложении» у события с билетом) — его карточка.
    openRef(kind === "ticket" ? `event:${rid}` : `${kind}:${rid}`);
  }

  // ------------------------------------------------------------ коды билетов

  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "\u003c": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function liveTicketCodes(item) {
    const codes = (Array.isArray(item.codes) ? item.codes : []).filter((c) => c.text);
    const send = item.inChat ? '<button class="ghost-button live-code-send" type="button" data-action="saved-send">Прислать билет в чат</button>' : "";
    if (!codes.length) {
      const why = item.codesPending
        ? "Бот распознаёт код с фото билета — через минуту он появится здесь."
        : item.inChat
          ? "На фото билета код не нашёлся (или билет в PDF). Вписать код можно через «Изменить»."
          : "К билету не прикреплён файл. Пришлите фото билета боту — он найдёт код.";
      return `<section class="ticket-code-block"><div class="ticket-code-heading"><strong>Код билета</strong></div><div class="ticket-code-placeholder"><span>${why}</span></div>${send}</section>`;
    }
    const kind = codes.every((c) => c.kind === "barcode") ? "Штрихкод" : "QR-код";
    const flip = kindSwitch(item) || `<span>${kind}</span>`;
    // Миниатюры: коды мелко в ряд; нажал — на весь экран, дальше листаешь.
    return `<section class="ticket-code-block live-codes"><div class="ticket-code-heading"><strong>${codes.length > 1 ? `Коды · ${codes.length} билета` : "Код билета"}</strong>${flip}</div><div class="live-code-thumbs" style="--codes:${Math.min(codes.length, 3)}">` +
      codes.map((c, i) => `<button type="button" class="live-code-thumb ${c.kind}" data-live-code="${i}" aria-label="Открыть код ${i + 1} на весь экран">${c.svg || `<b class="live-code-text">${escape(c.text)}</b>`}<span>${escape(c.seat || (codes.length > 1 ? `Билет ${i + 1}` : "Открыть"))}</span></button>`).join("") +
      `</div>${send}</section>`;
  }

  /*
   * QR ↔ штрихкод одной кнопкой. Сервер присылает у кода и другой вид (alt),
   * поэтому картинка меняется сразу, а выбор сохраняется правкой билета.
   */
  function kindSwitch(item) {
    const codes = ((item && item.codes) || []).filter((c) => c.text);
    if (!codes.length || !codes.every((c) => c.alt)) return "";
    const now = codes[0].kind;
    return `<div class="code-kind-switch" role="group" aria-label="Вид кода">${[["qr", "QR"], ["barcode", "Штрихкод"]].map(([key, label]) => `<button type="button" class="${now === key ? "on" : ""}" data-action="ticket-code-kind" data-kind="${key}" data-ticket="${escape(item.id)}" aria-pressed="${now === key}">${label}</button>`).join("")}</div>`;
  }
  function flipCodes(item, kind) {
    if (!item || !Array.isArray(item.codes)) return false;
    let changed = false;
    item.codes = item.codes.map((c) => {
      if (!c.text || !c.alt || c.kind === kind) return c;
      changed = true;
      return { ...c, kind, svg: c.alt, alt: c.svg, format: "" };
    });
    if (!changed) return false;
    item.codeType = item.codes[0] ? item.codes[0].kind : "";
    save();
    return true;
  }

  /** Штрихкод на весь экран — повёрнутым вдоль экрана: так он во всю высоту, сканеру проще. */
  function fullArt(c) {
    const svg = c.svg || "";
    return c.kind === "barcode" ? svg.replace("<svg ", '<svg preserveAspectRatio="none" ') : svg;
  }

  /** Коды на весь экран: белый фон, крупно — для турникета; листаются свайпом. */
  function fullCode(button) {
    // Корешок билета в списке знает свой билет сам; в карточке — открытая запись.
    const sheet = ui.sheet || {};
    const item = (data.saved.tickets || []).find((t) => t.id === (button.dataset.ticket || sheet.id));
    const codes = ((item && item.codes) || []).filter((c) => c.text);
    if (!codes.length) return;
    const start = Number(button.dataset.liveCode) || 0;
    const layer = document.createElement("div");
    layer.className = "live-code-full";
    layer.innerHTML = `<div class="live-code-track">${codes.map((c, i) => `<figure class="live-code-slide"><div class="live-code-full-art ${c.kind}">${fullArt(c)}</div><figcaption><b>${escape(codes.length > 1 ? `Билет ${i + 1} из ${codes.length}` : item.title)}</b>${c.seat ? `<span>${escape(c.seat)}</span>` : ""}<small>${escape(c.text)}</small></figcaption></figure>`).join("")}</div>` +
      `${codes.length > 1 ? `<div class="live-code-dots">${codes.map((_, i) => `<i data-dot="${i}"></i>`).join("")}</div>` : ""}<div class="live-code-kind">${kindSwitch(item)}</div><button type="button" class="live-code-close">Закрыть</button>`;
    document.body.appendChild(layer);
    // Переключатель вида прямо у турникета: картинки меняются на месте.
    layer.addEventListener("click", (event) => {
      const pick = event.target.closest && event.target.closest('[data-action="ticket-code-kind"]');
      if (!pick) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (!flipCodes(item, pick.dataset.kind)) return;
      const shown = item.codes.filter((c) => c.text);
      layer.querySelectorAll(".live-code-full-art").forEach((art, i) => { art.className = `live-code-full-art ${shown[i].kind}`; art.innerHTML = fullArt(shown[i]); });
      layer.querySelector(".live-code-kind").innerHTML = kindSwitch(item);
      render();
    }, true);
    const track = layer.querySelector(".live-code-track");
    const dots = [...layer.querySelectorAll("[data-dot]")];
    const mark = () => {
      const at = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      dots.forEach((d, i) => d.classList.toggle("on", i === at));
    };
    track.scrollLeft = start * track.clientWidth;
    mark();
    track.addEventListener("scroll", () => requestAnimationFrame(mark), { passive: true });
    const close = () => { layer.remove(); document.removeEventListener("keydown", keys, true); };
    const keys = (event) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        track.scrollBy({ left: (event.key === "ArrowRight" ? 1 : -1) * track.clientWidth, behavior: "smooth" });
      }
    };
    document.addEventListener("keydown", keys, true);
    layer.querySelector(".live-code-close").addEventListener("click", close);
  }

  // ------------------------------------------------------------ запуск

  function loadScript(entry) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = entry.src; s.async = false;
      if (entry.integrity) { s.integrity = entry.integrity; s.crossOrigin = "anonymous"; }
      const slow = setTimeout(() => reject(new Error("timeout " + entry.src)), 20000);
      s.onload = () => { clearTimeout(slow); resolve(); };
      s.onerror = () => { clearTimeout(slow); reject(new Error("script " + entry.src)); };
      document.body.appendChild(s);
    });
  }

  function splash(text, retry) {
    root.innerHTML = `<div class="live-splash"><div class="splash-mark"><img src="./assets/flow-vortex-magic.svg" alt=""></div>${retry ? "" : '<div class="splash-bar"></div>'}<p class="${retry ? "" : "dots"}">${text}</p>${retry ? '<button type="button" id="live-retry">Попробовать ещё раз</button>' : ""}</div>`;
    const button = document.getElementById("live-retry");
    if (button) button.onclick = () => location.reload();
  }

  async function boot() {
    if (!inTelegram && !deviceKey()) {
      splash("Откройте приложение из Telegram — кнопкой «Приложение» в меню бота.");
      return;
    }
    splash("Загружаю");
    // Скрипты приложения — сразу, параллельно с данными (раньше ждали снимок).
    for (const entry of SCRIPTS) {
      const link = document.createElement("link");
      link.rel = "preload"; link.as = "script"; link.href = entry.src;
      if (entry.integrity) { link.integrity = entry.integrity; link.crossOrigin = "anonymous"; }
      document.head.appendChild(link);
    }
    // Прошлый снимок есть — открываемся сразу на нём, свежий подхватим следом.
    const bootAt = Date.now();
    // Копия с диска годится как основа только если записана уже с отпечатками.
    if (!lastFull) { const kept = lastSnapshot(); if (kept && kept.__hashes) remember(kept); }
    const freshSnapshot = call({ action: "planner_snapshot" }, 60000);
    // Android: итог первой загрузки — в журнал приложения (оттуда он уходит
    // на сервер), чтобы «нет связи» было видно с причиной.
    freshSnapshot.then(() => { try { android && android.log && android.log(`снимок: ok ${Date.now() - bootAt} мс${useNative ? " через сеть приложения" : ""}`); } catch (_) {} },
      (error) => { try { android && android.log && android.log(`снимок: ${(error && (error.name === "AbortError" ? "timeout" : error.message)) || error} ${Date.now() - bootAt} мс`); } catch (_) {} });
    const cachedSnapshot = lastSnapshot(navigator.onLine === false ? 60 : 3);
    let snapshot;
    try {
      if (cachedSnapshot) { snapshot = cachedSnapshot; warming = true; freshSnapshot.catch(() => null); }
      else { snapshot = await freshSnapshot; keepSnapshot(snapshot); }
    } catch (error) {
      splash(error.message !== "unauthorized" ? "Бот не ответил. Проверьте связь."
        : staleInit() ? "Telegram открыл старую копию приложения. Закройте его и откройте снова — кнопкой меню у поля ввода."
        : "Это приложение открывается только владельцем бота.", error.message !== "unauthorized");
      return;
    }
    try { performance.mark("soroka-data"); } catch (_) {}
    window.SOROKA_LIVE_DATA = prepare(snapshot);
    // Keep the existing loading surface while decorators and launchers are installed.
    // app.js and module refreshes must not paint an intermediate legacy shell.
    window.FLOW_SHELL_BOOTING = true;
    // Digital Magic uses a dark surface; accent is independent of the client theme.
    try {
      const currentTheme = localStorage.getItem("soroka-planner-theme");
      if (document.documentElement.dataset.flowDesign !== "classic" && !["dark", "midnight", "graphite"].includes(currentTheme)) localStorage.setItem("soroka-planner-theme", "dark");
    } catch (_) {}
    for (const entry of SCRIPTS) {
      // Карта (Leaflet) не должна валить всё приложение, если CDN недоступен.
      if (/\/(?:english-session)\.js(?:\?|$)/.test(entry.src)) await installEnglishHost();
      try { await loadScript(entry); } catch (error) { if (!entry.integrity) throw error; }
      if (/\/(?:english-host)\.js(?:\?|$)/.test(entry.src)) await installEnglishHost();
    }

    // «Поделиться» — меню Telegram «Переслать в чат»: системное меню браузера
    // внутри Telegram обычно недоступно, а копирование молча не срабатывает.
    const shareInBrowser = window.shareRecord;
    window.shareRecord = async function (type, recordId) {
      const payload = sharePayload(type, recordId);
      if (!payload) { say("Запись не найдена"); return; }
      let text = payload.text || payload.title || "";
      if (type === "saved:tickets") {
        const ticket = (data.saved.tickets || []).find((t) => t.id === recordId);
        const codes = (ticket && ticket.codes) || [];
        if (ticket) {
          const when = [ticket.eventDate ? fullDate(ticket.eventDate) : "", ticket.eventTime].filter(Boolean).join(", ");
          text = [ticket.title, when, ticket.venue].filter(Boolean).join("\n");
        }
        const rows = codes.filter((c) => c.text || c.seat);
        if (rows.length) text += "\n\n" + rows.map((c, i) => [rows.length > 1 ? `Билет ${i + 1}` : "Билет", c.seat, c.text && `код ${c.text}`].filter(Boolean).join(" · ")).join("\n");
        if (ticket && ticket.inChat) text += "\n\nФото билета — в чате с ботом («Прислать билет в чат»).";
      }
      const link = payload.url && /^https?:\/\//.test(payload.url) && !String(payload.url).startsWith(location.origin) ? payload.url : "";
      if (!inTelegram && android && android.share) {
        android.share([text, link].filter(Boolean).join("\n\n"));
        return;
      }
      if (inTelegram && tg.openTelegramLink) {
        try { closeSwipeRows(); } catch (_) {}
        tg.openTelegramLink(link
          ? `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`
          : `https://t.me/share/url?url=${encodeURIComponent(text)}`);
        return;
      }
      return shareInBrowser(type, recordId);
    };

    // Подборка фильмов: вкус считает приложение, новые названия — бот (до полуминуты).
    window.sorokaRecommend = (filter = {}) => call({ action: "movie_recommend", ...filter }, 30000);
    window.sorokaSimilar = (movie) => call({ action: "movie_similar", ...movie }, 75000);
    window.sorokaRecoGet = () => call({ action: "movie_reco_get" }, 20000);

    // Адреса ищет сервер бота: из браузера в России бесплатный геокодер
    // отвечает через раз, а серверу — стабильно (Photon).
    window.suggestAddresses = async (query, city) => ((await call({ action: "geocode_suggest", q: query, city }, 15000)) || {}).hits || [];
    window.reverseGeocode = async (lat, lng) => {
      const answer = await call({ action: "geocode_reverse", lat, lng }, 15000).catch(() => null);
      const hit = answer && answer.hit;
      return hit ? { street: [hit.street, hit.house].filter(Boolean).join(", ") || hit.name, city: hit.city } : null;
    };

    // Коды билетов — настоящие, распознанные ботом с фото (вместо демо-картинки).
    window.ticketCodeBlock = liveTicketCodes;
    document.addEventListener("click", (event) => {
      const code = event.target.closest && event.target.closest("[data-live-code]");
      if (code) { event.preventDefault(); event.stopImmediatePropagation(); fullCode(code); }
    }, true);

    // Какая страница открыта — в разметку: по ней CSS прячет «+», где он мешает.
    const paint = window.render;
    window.render = function () {
      heldRender = false;
      paint();
      document.body.dataset.page = ui.page;
      if ((ui.page === "vault" || ui.page === "docs") && ui.vaultSetup === undefined) v2.load();
      document.body.dataset.financeTab = ui.financeTab || "";
      topTitle();
      autoUnlockTrustedDevice();
    };
    if (tg && tg.onEvent) ["fullscreenChanged", "safeAreaChanged", "contentSafeAreaChanged"].forEach((name) => { try { tg.onEvent(name, topTitle); } catch (_) {} });
    try { performance.mark("soroka-scripts"); } catch (_) {}
    window.FLOW_SHELL_BOOTING = false;
    render();
    try { performance.mark("soroka-ready"); } catch (_) {}
    const assistantLaunch = new URL(location.href);
    if (assistantLaunch.searchParams.get("assistant") === "1") {
      assistantLaunch.searchParams.delete("assistant");
      history.replaceState(history.state, "", assistantLaunch);
      void Promise.resolve(window.flowAssistant?.ready()).then(() => window.flowAssistant?.open());
    }
    try { sessionStorage.removeItem("soroka-boot-retry"); } catch (_) {}
    // Открыли через «Поделиться» — сразу «+» с присланным.
    setTimeout(() => window.sorokaTakeShared && window.sorokaTakeShared(), 400);
    // С язычка карты у края экрана (Android): открыть эту карту с кодом.
    try { const open = new URLSearchParams(location.search).get("open"); if (open && /^card:\d+$/.test(open)) setTimeout(() => openRef(open), 300); } catch (_) {}
    root.classList.add("live-enter");
    setTimeout(() => root.classList.remove("live-enter"), 700);

    const original = window.save;
    window.save = function () {
      rememberWindowSave();
      try { localStorage.setItem("soroka-app-search", JSON.stringify(data.searchHistory || [])); } catch (_) {}
      schedule();
      return true;
    };
    void original;
    document.addEventListener("click", intercept, true);
    document.addEventListener("submit", interceptSubmit, true);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastRefreshAt > 30000) refresh(); });
    // Свернули сразу после правки (отправка ещё не ушла) — тоже на диск.
    const stash = () => { if (base && (flying || timer || document.getElementById("sync-banner"))) keepPending(); };
    document.addEventListener("visibilitychange", () => { if (document.hidden) stash(); });
    window.addEventListener("pagehide", stash);
    // Форму закрыли, а свежие данные ждали — показываем.
    setInterval(() => { if (heldRender && !document.querySelector(".sheet form, .composer") && !listViewOpen()) render(); }, 700);
    setTimeout(() => {
      base = clone(data);
      const pending = takePending();
      if (pending.length) {
        applyChanges(data, pending, {});
        render();
        say("Возвращаю правки, которые не успели сохраниться");
        if (!warming) schedule(50);
      }
      if (!warming) { openDeepLink(); return; }
      warmWidgetSnapshot=freshSnapshot.then((snapshot) => {
        // Правки, сделанные за эти секунды, ложатся поверх свежего снимка.
        const late = diff(base, data);
        warming = false;
        adopt(snapshot, {}, late);
        if (late.length) schedule(50);
        return snapshot;
      }).catch((error) => {
        warming = false;
        if (error && error.status === 401) askReopen();
        else stale(true);
        return null;
      });
      openDeepLink();
    }, 0);
  }

  // ------------------------------------------------------------ «+»: ввод и поиск сразу

  /*
   * «+» — одно поле внизу, как строка сообщения: над ним сразу находится уже
   * сохранённое (набрали «Бо…» — вот «Борат»), а отправка добавляет новое с
   * пониманием, где вы: в «Фильмах» модель ищет фильм по названию или описанию,
   * в «Постах» текст сохраняется постом и т. д. Поле держится над клавиатурой.
   * Без ИИ (кончились деньги на OpenRouter или выключено в настройках) —
   * отправка открывает обычную форму.
   */
  const COMPOSE = {
    movies: { label: "Фильм", placeholder: "Название или о чём фильм", hint: "" },
    posts: { label: "Пост", placeholder: "Текст поста или ссылка t.me", hint: "Сохрани как пост: " },
    links: { label: "Ссылка", placeholder: "Ссылка или что сохранить", hint: "Сохрани ссылку: " },
    birthdays: { label: "День рождения", placeholder: "Кто и когда: Маша, 12 марта", hint: "Запиши день рождения, повтор каждый год: " },
    recipes: { label: "Рецепт", placeholder: "Блюдо, продукты или ссылка на рецепт", hint: "Сохрани рецепт: " },
    notes: { label: "Заметка", placeholder: "Текст заметки", hint: "Заметка: ", manual: true },
    files: { label: "Файл", placeholder: "Что за файл — сам файл пришлите боту", hint: "Сохрани в файлы: " },
    lists: { label: "Список", placeholder: "Например: купить молоко, хлеб, сыр", hint: "Список: ", manual: true },
    products: { label: "Товар", placeholder: "Ссылка на товар или название", hint: "Сохрани товар: " },
    addresses: { label: "Адрес", placeholder: "Адрес или место", hint: "Сохрани адрес: ", manual: true },
    tickets: { label: "Билет", placeholder: "Фото или PDF билета пришлите боту", hint: "Билет: ", manual: true },
    plan: { label: "Запись", placeholder: "Что угодно: завтра в 12 забрать заказ, кофе 350 ₽", hint: "", manual: true },
    finance: { label: "Деньги", placeholder: "Кофе 350 ₽", hint: "", manual: true },
    any: { label: "Flow", placeholder: "Напишите как боту", hint: "", manual: true },
  };
  const norm = (s) => String(s || "").toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
  const movieSearchText = (s) => norm(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zа-я0-9]+/g, " ").trim();
  function composeContext() {
    if (ui.page === "saved" && ui.savedCategory && COMPOSE[ui.savedCategory]) return ui.savedCategory;
    if (["today", "upcoming", "tasks"].includes(ui.page)) return "plan";
    if (ui.page === "finance") return "finance";
    return "any";
  }
  function aiOff() {
    const router = data.settings && data.settings.openRouter;
    return Boolean(data.settings && data.settings.manualOnly) || Boolean(router && Number(router.left) <= 0);
  }
  /** Уже сохранённое, что похоже на набранное: в разделе — его записи, в плане — дела и события. */
  function composeMatches(ctx, query) {
    const q = ctx === "movies" ? movieSearchText(query) : norm(query).trim();
    if (q.length < 2) return [];
    const hit = (...values) => values.some((v) => norm(v).includes(q));
    if (ctx === "plan") {
      return [...(data.tasks || []).map((x) => ({ kind: "task", x })), ...(data.events || []).map((x) => ({ kind: "event", x }))]
        .filter(({ x }) => hit(x.title)).slice(0, 6)
        .map(({ kind, x }) => ({ ref: x.id, open: () => openRef(x.id), title: x.title, meta: `${kind === "task" ? "Дело" : "Событие"}${x.due ? " · " + x.due.split("-").reverse().slice(0, 2).join(".") : ""}` }));
    }
    const list = (data.saved && data.saved[ctx]) || [];
    // Сначала названия, начинающиеся с набранного, потом — где слово с него начинается;
    // описание — только с трёх букв и не у фильмов («Бо» в описании — не «Борат»).
    const starts = (v) => {
      const text = ctx === "movies" ? movieSearchText(v) : norm(v);
      return text.startsWith(q) ? 0 : ctx === "movies" ? (` ${text}`).includes(` ${q}`) ? 1 : 9
        : text.split(/[^a-zа-я0-9]+/).some((w) => w.startsWith(q)) ? 1 : 9;
    };
    const rank = (x) => Math.min(starts(x.title), starts(x.originalTitle), ctx !== "movies" && q.length >= 3 && hit(x.title, x.description) ? 2 : 9,
      ctx === "addresses" && hit(x.address) ? 2 : 9,
      ctx === "recipes" && q.length >= 3 && hit(...(x.ingredients || [])) ? 3 : 9);
    return list.map((x) => [rank(x), x]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).map(([, x]) => x).slice(0, 6).map((x) => ({
      title: x.title, cover: ctx === "movies" ? x.coverPath : "",
      meta: ctx === "movies" ? [x.year, x.status].filter(Boolean).join(" · ")
        : ctx === "addresses" ? [x.address, ...(typeof addressParts === "function" ? addressParts(x) : [])].filter(Boolean).join(" · ")
        : (x.topic || x.source || ""),
      open: () => { navigate("saved"); openSavedRecord(ctx, x.id); },
    }));
  }

  let composer = null;
  function openComposer(preset = null) {
    closeComposer();
    const ctx = preset?.context && COMPOSE[preset.context] ? preset.context : composeContext();
    const conf = COMPOSE[ctx];
    const off = aiOff();
    const layer = document.createElement("div");
    layer.className = "composer-layer";
    layer.innerHTML = `<div class="composer-scrim" data-close></div>
      <section class="composer" role="dialog" aria-label="${ctx==="movies"?"Поиск фильмов":"Добавить: "+escape(conf.label)}">
        <div class="composer-results" aria-live="polite"></div>
        <div class="composer-head"><span class="composer-chip">${escape(conf.label)}</span>${off ? '<span class="composer-off">без ИИ</span>' : ""}${conf.manual || off ? '<button type="button" class="composer-manual" data-manual>Вручную</button>' : ""}</div>
        <div class="composer-attach-row" hidden></div>
        <form class="composer-row"><button type="button" class="composer-clip" data-clip aria-label="Прикрепить фото или файл">${icon("clip")}</button><input type="file" class="composer-file" accept="image/*,application/pdf,text/plain" hidden><textarea rows="1" placeholder="${escape(conf.placeholder)}" aria-label="${escape(conf.placeholder)}"></textarea><button type="button" class="composer-mic" data-mic aria-label="Надиктовать">${icon("mic")}</button><button type="submit" class="composer-send" aria-label="${ctx==="movies"&&!off?"Найти в каталоге":off ? "Открыть форму" : "Добавить"}" disabled>${off ? icon("note") : icon("arrow")}</button></form>
      </section>`;
    document.body.appendChild(layer);
    document.documentElement.classList.add("composer-open");
    const field = layer.querySelector("textarea");
    const send = layer.querySelector(".composer-send");
    const results = layer.querySelector(".composer-results");
    composer = { layer, ctx, conf, field, results, off, found: [], file: null, captureAttempt: preset?.captureAttempt || null, assistantHandoff: preset?.assistantHandoff === true };
    const attachRow = layer.querySelector(".composer-attach-row");
    // Вложение: фото уменьшаем до 1600 px (JPEG) — быстрее уходит и читается так же.
    const attach = async (file) => {
      if (!file) return;
      const owner = composer;
      if (!owner || owner.layer !== layer) return;
      const revision = owner.attachRevision = (owner.attachRevision || 0) + 1;
      const current = () => composer === owner && owner.attachRevision === revision;
      if (file.size > 10_000_000) { say("Файл больше 10 МБ — такой не отправить"); return; }
      let data, mime = file.type || "application/octet-stream", name = file.name || "file";
      if (/^image\//.test(mime)) {
        const img = await createImageBitmap(file).catch(() => null);
        if (!current()) { img?.close?.(); return; }
        if (img) {
          const k = Math.min(1, 1600 / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * k); canvas.height = Math.round(img.height * k);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          data = canvas.toDataURL("image/jpeg", 0.86).split(",")[1];
          img.close?.();
          mime = "image/jpeg"; name = name.replace(/\.\w+$/, "") + ".jpg";
        }
      }
      if (!data) {
        const buf = new Uint8Array(await file.arrayBuffer());
        if (!current()) return;
        let bin = "";
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        data = btoa(bin);
      }
      if (!current()) return;
      owner.file = { name, mime, data };
      attachRow.hidden = false;
      attachRow.innerHTML = `<span class="composer-attach">${/^image\//.test(mime) ? `<img src="data:${mime};base64,${data}" alt="">` : icon("note", "icon-sm")}<b>${escape(name)}</b><button type="button" data-unclip aria-label="Убрать">×</button></span>`;
      send.disabled = false;
    };
    composer.attach = attach;
    layer.querySelector(".composer-file").addEventListener("change", (event) => { void attach(event.target.files[0]); event.target.value = ""; });
    const grow = () => { field.style.height = "auto"; field.style.height = Math.min(field.scrollHeight, 140) + "px"; };
    const show = () => {
      const text = field.value;
      send.disabled = !text.trim() && !composer.file;
      // Пусто — справа микрофон; появился текст или вложение — на его месте «отправить».
      layer.classList.toggle("has-text", !send.disabled);
      grow();
      if (composer.found.length) return;
      const hits = composeMatches(ctx, text);
      results.innerHTML = hits.length ? `<p class="composer-caption">${ctx==="movies"?"У вас":"Уже есть"}</p>` + hits.map((h, i) => `<button type="button" class="composer-hit" data-hit="${i}">${h.cover ? `<img src="${escape(h.cover)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span><b>${escape(h.title)}</b>${h.meta ? `<small>${escape(h.meta)}</small>` : ""}</span>${icon("right", "icon-sm")}</button>`).join("") : "";
      composer.hits = hits;
    };
    field.addEventListener("input", () => { composer.movieSearchRevision=(composer.movieSearchRevision||0)+1; if (ctx === "movies") send.innerHTML=icon("arrow"); if (composer.found.length) { composer.found = []; } show(); });
    field.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !/Android|iPhone|iPad/.test(navigator.userAgent)) { event.preventDefault(); layer.querySelector("form").requestSubmit(); }
      if (event.key === "Escape") closeComposer();
    });
    layer.addEventListener("click", (event) => {
      if (event.target.closest("[data-close]")) { closeComposer(); return; }
      if (event.target.closest("[data-clip]")) { layer.querySelector(".composer-file").click(); return; }
      if (event.target.closest("[data-unclip]")) { composer.file = null; attachRow.hidden = true; attachRow.innerHTML = ""; show(); return; }
      // Микрофон: надиктовал — текст встаёт в поле, дальше как с набранным.
      if (event.target.closest("[data-mic]")) {
        if (typeof startVoice === "function") void startVoice((text) => {
          if (!composer) return;
          field.value = (field.value.trim() ? field.value.trim() + " " : "") + text;
          field.dispatchEvent(new Event("input", { bubbles: true }));
          field.focus();
        });
        return;
      }
      if (event.target.closest("[data-manual]")) { const text = field.value.trim(); closeComposer(); composeManual(ctx, text); return; }
      const hit = event.target.closest("[data-hit]");
      if (hit) { const h = composer.hits[Number(hit.dataset.hit)]; closeComposer(); h.open(); return; }
      const keep = event.target.closest("[data-recipe]");
      if (keep) { saveFoundRecipe(Number(keep.dataset.recipe), keep); return; }
      const add = event.target.closest("[data-add]");
      if (add) { addFoundMovie(Number(add.dataset.add), add.dataset.mode || "plans", add); return; }
      const own = event.target.closest("[data-own]");
      if (own) { const id = `movie:${own.dataset.own}`; closeComposer(); navigate("saved"); openSavedRecord("movies", id); }
    });
    layer.querySelector("form").addEventListener("submit", (event) => {
      event.preventDefault();
      const owner = composer;
      if (!owner || owner.layer !== layer) return;
      const text = field.value.trim();
      const file = owner.file;
      if (!text && !file) return;
      if (off && !file) { closeComposer(); composeManual(ctx, text); return; }
      if (ctx === "movies" && !file) { findMovie(text); return; }
      // Рецепт: ссылку или целый рецепт разбирает бот; название или продукты — ищем в интернете.
      if (ctx === "recipes" && !file && !/https?:\/\//.test(text) && text.length < 160) { findRecipe(text); return; }
      send.disabled = true;
      send.innerHTML = '<span class="live-spin"></span>';
      const embedded = Boolean(owner.layer.closest(".dm-live-assistant"));
      const captureText = text ? (conf.hint || "") + text : file ? (conf.hint || "") : "";
      const prior = owner.captureAttempt;
      if (!prior || prior.text !== captureText || prior.file?.data !== file?.data || prior.file?.name !== file?.name || prior.file?.mime !== file?.mime) owner.captureAttempt = { id: crypto.randomUUID(), text: captureText, file: file ? { name: file.name, mime: file.mime, data: file.data } : null };
      const captureAttempt = owner.captureAttempt;
      const requestId = `capture-${++captureSequence}`;
      const windowResponse={handle:startWindow(owner.field,'processing')};
      const handoff = embedded && owner.assistantHandoff ? { requestId, active: true, detached: false, draft: { text, file, context: ctx, captureAttempt }, stop: null } : null;
      if (handoff) { assistantCaptureOwner?.stop?.(); if (assistantCaptureOwner) assistantCaptureOwner.active = false; assistantCaptureOwner = handoff; owner.handoff = handoff; }
      if (embedded) captureSignal({ phase: "submitting", requestId, context: ctx });
      call({ action: "planner_capture", requestId: captureAttempt.id, text: captureText, ...(file ? { file } : {}) }, file ? 60000 : 20000).then((answer) => {
        if (composer !== owner && !(handoff?.active && handoff.detached && assistantCaptureOwner === handoff)) { say("Предыдущая запись передана в Flow"); return; }
        windowSignal(windowResponse,'accepted');
        if (embedded) captureSignal({ phase: "accepted", requestId, item: answer.item });
        if (handoff) handoff.draft = null;
        if (composer === owner) closeComposer({ reason: "submitted", embedded });
        const stop = captureProgress(text || (file ? `Файл: ${file.name}` : ""), answer.item, { embedded, requestId, retainOnClose: Boolean(handoff) });
        if (handoff) handoff.stop = () => { handoff.active = false; stop(); };
      }).catch(() => { if (composer !== owner && !(handoff?.active && handoff.detached && assistantCaptureOwner === handoff)) return; windowSignal(windowResponse,'rejected');if (composer === owner) { send.disabled = false; send.innerHTML = icon("arrow"); } if (embedded) captureSignal({ phase: "error", requestId, message: "Не отправилось — попробуйте ещё раз", ...(handoff ? { draft: handoff.draft } : {}) }); if (!handoff?.detached) say("Не отправилось — попробуйте ещё раз"); });
    });
    if (preset) {
      if (preset.text) field.value = preset.text;
      if (preset.file) { composer.file = preset.file; attachRow.hidden = false; attachRow.innerHTML = `<span class="composer-attach">${/^image\//.test(preset.file.mime) ? `<img src="data:${preset.file.mime};base64,${preset.file.data}" alt="">` : icon("note", "icon-sm")}<b>${escape(preset.file.name)}</b><button type="button" data-unclip aria-label="Убрать">×</button></span>`; }
    }
    if (preset?.focus !== false) setTimeout(() => { if (composer?.field === field) field.focus(); }, 60);
    show();
    document.dispatchEvent(new CustomEvent("flow:composer", { detail: { open: true, context: ctx, layer } }));
  }
  // «Поделиться» на Android: присланное в Magpie открывается в «+» — текст в поле, фото вложением.
  async function takeShared() {
    if(HEADLESS)return false;
    try {
      let raw = android && android.takeShared ? android.takeShared() : "";
      const launch = new URL(location.href);
      const share = launch.searchParams.get("share");
      if (share && !raw && launch.pathname.endsWith("/classic.html")) {
        launch.searchParams.delete("share");
        history.replaceState(history.state, "", launch);
        const { takeAndroidShare } = await import("./glow/planner/glow-android-share.mjs");
        raw = await takeAndroidShare(share);
      }
      if (!raw) return;
      const shared = JSON.parse(raw);
      if (!shared || (!shared.text && !shared.file)) return;
      // Coach Eyes: JSON is an app event, not a note. Keep it buffered until
      // the Sport runner is loaded, then dispatch it as a custom event.
      if (shared.text) {
        try {
          const payload = JSON.parse(shared.text);
          if (payload?.schema === "coach-eyes.workout" && payload?.version === 1 && Array.isArray(payload.workouts)) {
            window.__flowCoachEyes = payload;
            window.dispatchEvent(new CustomEvent("flow:coach-eyes", { detail: payload }));
            // The Sport runner is lazy-loaded. Open Sport here so sport-train.js
            // can consume __flowCoachEyes and show the result sheet.
            try { navigate("sport"); } catch (_) {}
            return true;
          }
        } catch (_) {}
      }
      navigate("today");
      openComposer({ text: shared.text || "", file: shared.file || null });
    } catch (_) {}
  }
  if(!HEADLESS)window.addEventListener("soroka-shared", takeShared);
  window.sorokaTakeShared = takeShared;
  function closeComposer(options = {}) {
    if (!composer) return;
    if (options.handoff === true && composer.handoff?.active && assistantCaptureOwner === composer.handoff) composer.handoff.detached = true;
    composer.layer.remove();
    composer = null;
    document.documentElement.classList.remove("composer-open");
    document.dispatchEvent(new CustomEvent("flow:composer", { detail: { open: false, reason: options?.reason || "closed", embedded: options?.embedded === true } }));
  }
  // Presentation adapter only: submissions, permissions and saves stay in the existing composer.
  window.flowCompose = {
    open: preset => { openComposer(preset); return composer?.layer || null; },
    adoptAssistant: layer => { if (!composer || composer.layer !== layer || !layer?.closest(".dm-live-assistant")) return false; composer.assistantHandoff = true; return true; },
    close: closeComposer,
    back: () => {
      if (!composer || !composer.layer.isConnected || composer.layer.closest(".dm-live-assistant")) return false;
      if ((composer.field.value.trim() || composer.file) && !window.confirm("Закрыть без сохранения? Введённые изменения будут потеряны.")) return true;
      closeComposer({ reason: "back" });
      return true;
    },
    openRef,
    manual: (context, text = "") => { closeComposer(); composeManual(COMPOSE[context] ? context : composeContext(), text); },
    getState: () => composer ? { open: true, context: composer.ctx, layer: composer.layer, text: composer.field.value, hasFile: Boolean(composer.file) } : { open: false },
    getDraft: () => composer ? { text: composer.field.value, file: composer.file, captureAttempt: composer.captureAttempt } : { text: "" },
    contexts: () => Object.entries(COMPOSE).map(([id, conf]) => ({ id, label: conf.label })),
  };
  /** Обычная форма раздела — для того, что без ИИ не угадать (адрес на карте, билет с кодами). */
  function composeManual(ctx, text) {
    if (ctx === "plan") { openEntry("task"); prefill(text); return; }
    if (ctx === "finance") { openFinanceForm("transaction", null, "expense"); return; }
    if (ctx === "birthdays" && typeof birthdayAction === "function") { birthdayAction("birthday-add", document.createElement("button")); prefill(text); return; }
    if (ctx === "any") { pickManual(text); return; }
    if (ctx === "addresses" || ctx === "lists") { ui.sheet = { kind: "saved-add-menu" }; render(); return; }
    openSavedRecord(ctx);
    prefill(text);
  }
  const MANUAL_CHOICES = [["task", "Задача", "check"], ["event", "Событие", "calendar"], ["note", "Заметка", "note"], ["packing", "Сборы", "plane"], ["list", "Список", "list"],
    ["expense", "Расход", "wallet"], ["income", "Доход", "wallet"], ["link", "Ссылка", "link"], ["recipe", "Рецепт", "recipe"],
    ["movie", "Фильм", "event"], ["address", "Адрес", "pin"], ["ticket", "Билет", "ticket"], ["password", "Пароль", "key"]];
  /** «Вручную» без контекста: что создать — плитками в том же окне, без старого меню. */
  function pickManual(text) {
    openComposer();
    const c = composer;
    c.found = [{}];
    c.results.innerHTML = `<p class="composer-caption">Что создать</p><div class="composer-choices">${MANUAL_CHOICES.map(([key, label, symbol]) => `<button type="button" data-choice="${key}">${icon(symbol)}<span>${label}</span></button>`).join("")}</div>`;
    c.results.addEventListener("click", (event) => {
      const pick = event.target.closest("[data-choice]");
      if (!pick) return;
      closeComposer();
      if (pick.dataset.choice === "packing") { packingOpen(); return; }
      openChoice(pick.dataset.choice);
      prefill(text);
    });
    c.field.value = text || "";
  }
  function prefill(text) {
    if (!text) return;
    const owner = ui.sheet;
    const form = document.querySelector('.sheet form');
    setTimeout(() => {
      if (ui.sheet !== owner || !form?.isConnected) return;
      const input = form.querySelector('input[name="title"], textarea[name="title"]');
      if (input && !input.value) { input.value = text.slice(0, 120); input.dispatchEvent(new Event('input', { bubbles: true })); }
    }, 30);
  }

  /** Фильм по названию или описанию: модель предлагает, IMDb подтверждает. */
  function findMovie(text) {
    const c = composer;
    const revision=c.movieSearchRevision=(c.movieSearchRevision||0)+1;
    const send = c.layer.querySelector(".composer-send");
    send.disabled = true;
    send.innerHTML = '<span class="live-spin"></span>';
    c.results.innerHTML = `<p class="composer-caption composer-wait"><span class="live-spin"></span>Ищу «${escape(text.slice(0, 60))}»…</p>`;
    call({ action: "movie_find", query: text }, 65000).then((answer) => {
      if (composer !== c || c.movieSearchRevision !== revision) return;
      send.disabled = false; send.innerHTML = icon("arrow");
      c.found = answer.found || [];
      c.hits=composeMatches("movies",text);
      const ownHits=c.hits.length?`<p class="composer-caption">У вас</p>`+c.hits.map((h,i)=>`<button type="button" class="composer-hit" data-hit="${i}"><span><b>${escape(h.title)}</b><small>${escape(h.meta||"")}</small></span>${icon("right","icon-sm")}</button>`).join(""):"";
      if (!c.found.length) { c.results.innerHTML = ownHits+`<p class="composer-caption">${escape(answer.note || "Не нашёл.")}</p><button type="button" class="composer-hit composer-manual-row" data-manual><span><b>Добавить вручную</b><small>${escape(text.slice(0, 60))}</small></span>${icon("right", "icon-sm")}</button>`; return; }
      c.results.innerHTML = ownHits+`<p class="composer-caption">В каталоге</p>` + c.found.map((f, i) => {
        const facts = [f.year, f.genre, f.kind === "series" ? "сериал" : ""].filter(Boolean).join(" · ");
        const scores = [f.kpRating ? `КП ${String(f.kpRating).replace(".", ",")}` : "", f.imdbRating ? `IMDb ${String(f.imdbRating).replace(".", ",")}` : ""].filter(Boolean).join(" · ");
        return `<article class="composer-movie">${f.poster ? `<img src="${escape(f.poster)}" alt="" loading="lazy" onerror="this.remove()">` : '<span class="composer-movie-blank"></span>'}<div><b>${escape(f.title)}</b>${f.originalTitle && f.originalTitle !== f.title ? `<small>${escape(f.originalTitle)}</small>` : ""}<small>${escape(facts)}${scores ? ` · ${escape(scores)}` : ""}</small>${f.why ? `<p>${escape(f.why)}</p>` : ""}</div>${f.existing ? `<button type="button" class="ghost-button" data-own="${f.existing}">Уже есть — открыть</button>` : `<span class="composer-movie-acts"><button type="button" class="primary-button" data-add="${i}">В планы</button><button type="button" class="ghost-button" data-add="${i}" data-mode="seen">Смотрел</button></span>`}</article>`;
      }).join("");
    }).catch(() => {
      if (composer !== c || c.movieSearchRevision !== revision) return;
      send.disabled = false; send.innerHTML = icon("arrow");
      c.results.innerHTML = `<p class="composer-caption">Поиск не ответил — попробуйте ещё раз.</p>`;
    });
  }
  /** Рецепт из интернета: до трёх настоящих рецептов целиком, сохранить — в «Рецепты». */
  function findRecipe(text) {
    const c = composer;
    const send = c.layer.querySelector(".composer-send");
    send.disabled = true;
    send.innerHTML = '<span class="live-spin"></span>';
    c.results.innerHTML = `<p class="composer-caption composer-wait"><span class="live-spin"></span>Ищу рецепт «${escape(text.slice(0, 60))}»…</p>`;
    call({ action: "recipe_find", query: text }, 60000).then((answer) => {
      if (composer !== c) return;
      send.disabled = false; send.innerHTML = icon("arrow");
      c.found = answer.found || [];
      if (!c.found.length) { c.results.innerHTML = `<p class="composer-caption">${escape(answer.note || "Не нашёл.")}</p><button type="button" class="composer-hit composer-manual-row" data-manual><span><b>Добавить вручную</b><small>${escape(text.slice(0, 60))}</small></span>${icon("right", "icon-sm")}</button>`; return; }
      c.results.innerHTML = `<p class="composer-caption">Нашёл в интернете</p>` + c.found.map((r, i) => {
        const facts = [r.minutes ? `${r.minutes} мин` : "", r.servings ? `${r.servings} порц.` : "", `${r.ingredients.length} ингр.`].filter(Boolean).join(" · ");
        let host = ""; try { host = r.source ? new URL(r.source).hostname.replace(/^www\./, "") : ""; } catch (_) {}
        return `<article class="composer-movie composer-recipe"><div><b>${escape(r.title)}</b><small>${escape(facts)}${host ? ` · ${escape(host)}` : ""}</small>${r.summary ? `<p>${escape(r.summary)}</p>` : ""}<details><summary>Ингредиенты</summary><p>${r.ingredients.map(escape).join("<br>")}</p></details></div><span class="composer-movie-acts"><button type="button" class="primary-button" data-recipe="${i}">Сохранить</button></span></article>`;
      }).join("");
    }).catch(() => {
      if (composer !== c) return;
      send.disabled = false; send.innerHTML = icon("arrow");
      c.results.innerHTML = `<p class="composer-caption">Поиск не ответил — попробуйте ещё раз.</p>`;
    });
  }
  function saveFoundRecipe(index, button) {
    const c = composer;
    const r = c && c.found[index];
    if (!r || r.saved) return;
    r.saved = true;
    data.saved.recipes.push({
      id: id(), title: r.title, description: r.summary || "", topic: "", tags: [], minutes: r.minutes || undefined, servings: r.servings || 2,
      ingredients: r.ingredients, steps: r.steps, source: "Из интернета", url: r.source || "", viewed: false, pinned: false, created: new Date().toISOString(),
    });
    save();
    if (ui.page === "saved") render();
    const row = button.closest(".composer-movie-acts");
    if (row) row.outerHTML = `<span class="composer-movie-done">${icon("check", "icon-sm")}Сохранено</span>`;
    say(`«${r.title}» — в рецептах. Шаги для готовки подготовлю за пару минут`);
  }
  /**
   * Найденный фильм — в «В планах» (поиск остаётся открытым: можно добавить ещё)
   * или «Смотрел» — тогда открываем его карточку: оценка и пара слов.
   * Такой уже есть — открыть его, а не заводить второй.
   */
  function addFoundMovie(index, mode = "plans", button = null) {
    const c = composer;
    const f = c && c.found[index];
    if (!f) return;
    const twin = (data.saved.movies || []).find(m=>m.id===`movie:${f.existing}`||movieSameIdentity(m,f));
    const seen = mode === "seen";
    if (twin || seen) { closeComposer(); navigate("saved"); }
    if (twin) { openSavedRecord("movies", twin.id); say("Этот фильм уже есть"); return; }
    const movieId = id();
    data.saved.movies.push({
      id: movieId, title: f.title, description: f.why || "", kind: f.kind === "series" ? "series" : "movie", topic: f.kind === "series" ? "Сериалы" : "Кино", tags: f.genres?.slice(1) || [], genre: f.genre || "", year: f.year || undefined,
      director: f.director || "", countries:f.countries || [],minutes:f.minutes || undefined,plot:f.plot || "",cast:f.cast || [],infoReady:f.infoReady===true,
      originalTitle: f.originalTitle || "", status: seen ? "Посмотрел" : "Хочу посмотреть", viewed: seen, rating: 0, skipped: false,
      seenAt: seen ? new Date().toISOString().slice(0, 10) : "",
      kinopoiskUrl: f.kpUrl || "", imdbUrl: f.imdbUrl || "", kinopoiskRating: f.kpRating ?? "", imdbRating: f.imdbRating ?? "",
      coverPath: f.poster || "", source: "Поиск", created: new Date().toISOString(), pinned: false,
    });
    ui.savedCategory = "movies";
    save();
    if (seen) { ui.savedFilter = "viewed"; openSavedRecord("movies", movieId); say("Поставьте оценку — и пару слов, если хочется"); return; }
    if (ui.page === "saved") { ui.savedFilter = "all"; render(); }
    f.existing = true;
    const row = button && button.closest(".composer-movie-acts");
    if (row) row.outerHTML = `<span class="composer-movie-done">${icon("check", "icon-sm")}В планах</span>`;
    say(`«${f.title}» — в планах`);
  }

  // ------------------------------------------------------------ клавиатура

  /*
   * Клавиатура: нижний бар и «+» прячутся, а окна и поле ввода встают над ней
   * (--kb — сколько экрана она заняла, --vvh — сколько осталось видно). На
   * Android окно само сжимается, на iOS — нет, поэтому считаем по visualViewport.
   */
  (function watchKeyboard() {
    if(HEADLESS)return;
    const vv = window.visualViewport;
    if (!vv) return;
    let tallest = vv.height;
    const update = () => {
      tallest = Math.max(tallest, vv.height);
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.type !== "checkbox";
      const open = typing && (kb > 80 || vv.height < tallest - 150);
      const root = document.documentElement;
      root.style.setProperty("--kb", `${Math.round(kb)}px`);
      root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
      root.classList.toggle("kb-open", Boolean(open));
    };
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("orientationchange", () => { tallest = 0; setTimeout(update, 300); });
    document.addEventListener("focusin", () => setTimeout(update, 250));
    document.addEventListener("focusout", () => setTimeout(update, 250));
    update();
  })();

  /*
   * Полноэкранный Telegram: сверху его кнопки «Закрыть» и «⋯». Между ними —
   * название раздела такой же «таблеткой», но в акцентном цвете; страница
   * начинается ниже этой полосы, а не под кнопками.
   */
  let titleBar = null;
  function pinnedEntries() {
    const hidden = new Set((data.settings && data.settings.pinsHidden) || []);
    return Object.keys(data.saved || {}).flatMap((category) => (data.saved[category] || [])
      .filter((item) => item.pinned && !hidden.has(item.id)).map((item) => ({ category, item })));
  }
  function showPinned() {
    try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred("light"); } catch (_) {}
    if (ui.page === "saved" && (!ui.savedCategory || ui.savedCategory === "overview") && !ui.sheet) {
      ui.savedPinsOpen = true;
      render();
      const panel = root.querySelector(".saved-pinned-panel");
      if (panel) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        panel.classList.remove("pins-pulse"); void panel.offsetWidth; panel.classList.add("pins-pulse");
      }
      return;
    }
    const old = document.querySelector(".pins-drop");
    if (old) { old.classList.add("closing"); setTimeout(() => old.remove(), 180); return; }
    const pins = pinnedEntries();
    const layer = document.createElement("div");
    layer.className = "pins-drop";
    layer.innerHTML = `<div class="pins-drop-scrim"></div><section class="pins-drop-card" role="dialog" aria-label="Закреплённое"><header>${icon("bookmark", "icon-sm")}<strong>Закреплённое</strong><small>${pins.length}</small></header>` +
      (pins.length ? pins.map(({ category, item }, i) => `<button type="button" data-pin="${i}" style="--i:${i}"><b>${escape(item.title)}</b><small>${escape((typeof SAVED_NAMES !== "undefined" && SAVED_NAMES[category]) || "")}</small>${icon("right", "icon-sm")}</button>`).join("")
        : `<p>Закрепите карточку в любом разделе — она появится здесь.</p>`) + `</section>`;
    document.body.appendChild(layer);
    const close = () => { layer.classList.add("closing"); setTimeout(() => layer.remove(), 180); };
    layer.addEventListener("click", (event) => {
      const pick = event.target.closest("[data-pin]");
      if (pick) { const { category, item } = pins[Number(pick.dataset.pin)]; layer.remove(); navigate("saved"); openSavedRecord(category, item.id); return; }
      if (event.target.closest(".pins-drop-scrim")) close();
    });
  }
  // Приложение телефона: кнопок Telegram сверху нет, поэтому отдельной полосы
  // тоже нет — плашка с названием встаёт в строку заголовка страницы, между
  // надзаголовком и кнопками; настройки телефона — в меню «⋮».
  const androidApp = !inTelegram && Boolean(deviceKey());
  if (androidApp) {
    document.documentElement.style.setProperty("--tg-safe-area-inset-top", "0px");
    document.documentElement.style.setProperty("--tg-content-safe-area-inset-top", "0px");
  }
  function headPill(text) {
    const shared = root.querySelector(".dm-topbar .head-pill");
    if (shared) { mountIsland(shared, text || "Flow"); return; }
    const row = root.querySelector(".main .page-header, .main .notes-topline");
    if (!row || !text) return;
    const host = row;
    const pill = host.querySelector(".head-pill") || document.createElement("button");
    pill.type = "button";
    pill.className = "head-pill";
    row.classList.add("has-pill");
    host.appendChild(pill);
    mountIsland(pill, text);
  }
  function mountIsland(pill, text) {
    if (window.FlowActivity) window.FlowActivity.mount(pill, {
      section: text, page: () => ui.page, data: () => data, pinned: showPinned,
      open: (type, recordId) => openEntry(type, "", recordId),
    });
    else { pill.textContent = text; pill.onclick = showPinned; }
  }
  let barsColor = "";
  function paintBars() {
    if (!androidApp || !android.bars) return;
    const rgb = getComputedStyle(document.documentElement).backgroundColor.match(/\d+/g);
    if (!rgb) return;
    const hex = "#" + rgb.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");
    if (hex === barsColor) return;
    barsColor = hex;
    const light = (Number(rgb[0]) * 299 + Number(rgb[1]) * 587 + Number(rgb[2]) * 114) / 1000 > 150;
    try { android.bars(hex, light); } catch (_) {}
  }
  // Жестов на краях страницы нет: «Закреплённое» и поиск открываются кнопками.
  // Разделы и вкладки переключаются только явным нажатием.

  function topTitle() {
    paintBars();
    if (root.querySelector('.dm-topbar')) {
      document.documentElement.classList.toggle('tg-fs', Boolean(inTelegram && tg.isFullscreen) || androidApp);
      if (titleBar) titleBar.hidden = true;
      root.querySelectorAll('.main .head-pill:not(.movie-prototype-header .head-pill)').forEach(node => node.remove());
      const island = root.querySelector('.dm-island');
      if (island) mountIsland(island, 'Flow рядом');
      return;
    }
    const moviePill = root.querySelector(".movie-prototype-header .head-pill");
    if (moviePill) {
      document.documentElement.classList.toggle("tg-fs", Boolean(inTelegram && tg.isFullscreen) || androidApp);
      if (titleBar) titleBar.hidden = true;
      mountIsland(moviePill, "Фильмы");
      return;
    }
    const full = Boolean(inTelegram && tg.isFullscreen) || androidApp;
    document.documentElement.classList.toggle("tg-fs", full);
    if (!full) { if (titleBar) titleBar.hidden = true; }
    if (!full || androidApp) {
      const heading = root.querySelector(".main .page-header h1, .main .saved-section-heading h1");
      headPill(heading ? heading.textContent.trim() : root.querySelector(".main .notes-topline h1")?.textContent.trim() || "Flow");
      return;
    }
    if (!titleBar) {
      titleBar = document.createElement("div");
      titleBar.className = "tg-title";
      titleBar.innerHTML = '<button type="button" class="tg-island-pill"></button>';
      document.body.appendChild(titleBar);
    }
    const heading = root.querySelector(".main .page-header h1, .main .saved-section-heading h1");
    const text = heading ? heading.textContent.trim() : "";
    const pill = titleBar.firstChild;
    mountIsland(pill, text || "Flow");
    titleBar.hidden = false;
    // Слово целиком: не влезает — шрифт чуть меньше, а не «Предсто…».
    let size = 14;
    pill.style.fontSize = size + "px";
    while (pill.textContent && size > 10 && pill.scrollWidth > pill.clientWidth + 1) { size -= 0.5; pill.style.fontSize = size + "px"; }
  }

  // Загрузка не должна висеть молча: что бы ни сломалось — сказать и дать повторить.
  // An opaque planner lease reuses this bridge's real Telegram/Android transport.
  // The common-component RC does not load or render the historical application.
  const plannerOwners=new WeakMap(),plannerListeners=new Set();
  let plannerToken=null,plannerIdentity=null,plannerProvider=null;
  function observePlannerOwner(){
    const credentials=readEnglishCredentials(),provider=credentials.initData?window.Telegram?.WebApp:window.SorokaAndroid;
    if(!sameEnglishCredentials(credentials,plannerIdentity)||provider!==plannerProvider){
      const initialized=plannerIdentity!==null;
      plannerIdentity=credentials;plannerProvider=provider;plannerToken=null;if(initialized)lastFull=null;
      for(const listener of [...plannerListeners]){try{listener();}catch(_){}}
    }
    if(!credentials.initData&&!credentials.device)return null;
    if(!plannerToken){plannerToken=Object.freeze({kind:'planner-owner'});plannerOwners.set(plannerToken,{...credentials,provider,epoch:crypto.randomUUID()});}
    return plannerToken;
  }
  function currentPlannerOwner(token){
    const captured=plannerOwners.get(token),credentials=readEnglishCredentials();
    return !!captured&&token===plannerToken&&sameEnglishCredentials(captured,credentials)&&captured.provider===(credentials.initData?window.Telegram?.WebApp:window.SorokaAndroid);
  }
  window.sorokaPlannerSession=Object.freeze({
    owner(){const token=observePlannerOwner();return document.hidden||nativeSuspended?null:token;},
    isCurrent:currentPlannerOwner,
    async snapshotKey(token) {
      if (!currentPlannerOwner(token)) throw Error('planner_owner_changed');
      const { initData, device } = plannerOwners.get(token);
      const bytes = new TextEncoder().encode(JSON.stringify(['flow-start-key-v1', initData, device]));
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      if (!currentPlannerOwner(token)) throw Error('planner_owner_changed');
      return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
    },
    async snapshotOwner(token) {
      if (!currentPlannerOwner(token)) throw Error('planner_owner_changed');
      const { initData, device } = plannerOwners.get(token);
      const bytes = new TextEncoder().encode(JSON.stringify(['flow-plan-offline-v1', initData, device]));
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      if (!currentPlannerOwner(token)) throw Error('planner_owner_changed');
      return Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, '0')).join('');
    },
    subscribe(listener){plannerListeners.add(listener);return()=>plannerListeners.delete(listener);},
    async englishSession(token){
      if(!currentPlannerOwner(token))throw Error('planner_owner_changed');
      await installEnglishHost();
      if(!currentPlannerOwner(token))throw Error('planner_owner_changed');
      return window.sorokaEnglishSession;
    },
    async moduleSession(token,module){
      const operations={assistant:['turn','dial','confirm_delete','speech','apply_operations','command_status'],piano:['progress_load','progress_save','composition_list','composition_get','composition_import','status','review','reply','speak','transcribe'],sport:['load','patch','import','consult','generate','generation','cancel_generation','activate_generation','read_session_plans','read_session','list_sessions','start_session','apply_session_events','complete_session','edit_set_results','session_feedback','analysis_settings','analysis_status','analysis_confirm','analysis_retry','analysis_revert','health_session','health_link','schedule_status','schedule_shift','schedule_swap','adapt_workout','restore_workout','day_build','day_status','day_avoid'],englishVoice:['transcribe'],pc:['state','send','result'],groceries:['state'],plants:['list','catalog','cities','home','save','water','check','undo','look','care','uncare','remove','restore'],vpn:['summary','links','create','disable','enable','delete','rename','exceptions','restart','server','server-action','server-settings','service-route'],vault:['state','setup','rewrap','list','get','save','delete'],docs:['list','get','save','delete'],browser:['browserdevices','browserpair','browserrevoke'],movies:['movie_find','movie_reco_get','movie_recommend','movie_similar','movie_card','movie_facts','series_fill'],render_share:['create'],packing:['generate','memory']};
      if(!Object.hasOwn(operations,module)||!currentPlannerOwner(token))throw Error('planner_owner_changed');
      const scope=await window.sorokaPlannerSession.scope(token),credentials=plannerOwners.get(token);
      if(!currentPlannerOwner(token))throw Error('planner_owner_changed');
      const owner=Object.freeze({scope,epoch:credentials.epoch});
      let vaultLastState=null,vaultRewrap=null,vaultCleanupJob=null;
      const vaultBinding=state=>state?.setup===true&&typeof state.publicKey?.x==='string'&&typeof state.publicKey?.y==='string'&&typeof state.salt==='string'?`${state.publicKey.x}.${state.publicKey.y}.${state.salt}`:null;
      const clearDeviceAccess=()=>{
        if(vaultCleanupJob)return vaultCleanupJob;
        const attempted=vaultRewrap,native=window.SorokaNative,trusted=window.FlowTrusted;
        const check=()=>{if(!currentPlannerOwner(token)||window.SorokaNative!==native||window.FlowTrusted!==trusted||vaultRewrap!==attempted)throw Error('planner_owner_changed');};
        const job=(async()=>{
          check();if(!attempted?.readback||!attempted.oldBinding||!attempted.newBinding)throw Error('vault_cleanup_readback_required');
          const bindings=[...new Set([attempted.oldBinding,attempted.newBinding])];
          const hasBiometric=typeof native?.vaultBiometricClear==='function'||typeof native?.vaultBiometricState==='function';
          const hasTrusted=typeof trusted?.postMessage==='function';
          if(hasBiometric){
            if(typeof native.vaultBiometricClear!=='function'||typeof native.vaultBiometricState!=='function')throw Error('vault_cleanup_unconfirmed');
            native.vaultBiometricClear();check();
            for(const binding of bindings){const state=JSON.parse(native.vaultBiometricState(binding)||'{}');check();if(state.enrolled!==false)throw Error('vault_cleanup_unconfirmed');}
          }
          if(hasTrusted){
            const cleared=await trustedRequest('clear',undefined,bindings[0]);check();if(cleared.ok!==true)throw Error('vault_cleanup_unconfirmed');
            for(const binding of bindings){const state=await trustedRequest('state',undefined,binding);check();if(state.ok!==true||state.enrolled!==false)throw Error('vault_cleanup_unconfirmed');}
          }
          check();vaultRewrap=null;return{ok:true,biometric:hasBiometric?'cleared':'absent',trusted:hasTrusted?'cleared':'absent'};
        })();
        vaultCleanupJob=job;void job.finally(()=>{if(vaultCleanupJob===job)vaultCleanupJob=null;}).catch(()=>{});return job;
      };
      const biometric = async (op, master) => {
        const native=window.SorokaNative,binding=vaultBinding(vaultLastState);
        const check=()=>{if(!currentPlannerOwner(token)||native!==window.SorokaNative||binding!==vaultBinding(vaultLastState))throw Error('planner_owner_changed');};
        check();
        if(!binding||typeof native?.vaultBiometricState!=='function')return {available:false,enrolled:false};
        const state=()=>JSON.parse(native.vaultBiometricState(binding)||'{}');
        if(op==='state')return state();
        if(op==='clear'){native.vaultBiometricClear();check();return state();}
        if(op==='read'&&state().enrolled!==true||op==='save'&&typeof master!=='string'||!['read','save'].includes(op))throw Error('biometric_unavailable');
        const answer=await biometricRequest(op==='save'?master:undefined,binding);check();
        return op==='save'?state():answer;
      };
      return Object.freeze({owner,isCurrent:()=>currentPlannerOwner(token),subscribe(listener){if(typeof listener!=='function')throw Error('provider_listener_required');plannerListeners.add(listener);return()=>plannerListeners.delete(listener);},...(module==='vault'?{clearDeviceAccess,biometric}:{}),async request(op,args={},options={}){
        if(options.signal&&(module!=='assistant'||op!=='speech'))throw Error('speech_abort_read_only');
        if(!currentPlannerOwner(token))throw Error('planner_owner_changed');
        if(!operations[module].includes(op)||!args||typeof args!=='object'||Array.isArray(args))throw Error('provider_operation_unavailable');
        const action=module==='vault'?'vault2_'+op:module==='docs'?'docs_'+op:module==='packing'?'packing_'+op:module==='browser'?'english':module==='movies'?op:module==='englishVoice'?'voice_text':module,binding={...credentials,module:action,isCurrent:()=>currentPlannerOwner(token),...(options.signal?{signal:options.signal}:{})};
        if(module==='browser'&&op==='browserrevoke'&&!/^[0-9a-f-]{36}$/i.test(args.id||''))throw Error('provider_operation_unavailable');
        let command=module==='pc'?{action:'pc',op,...(op==='send'?{cmd:args.cmd,args:structuredClone(args.args||{})}:op==='result'?{id:args.id}:{})}:{action:module,op,args:structuredClone(args)};
        if(module==='englishVoice'){
          if(typeof args.audio!=='string'||args.audio.length>1_350_000||!/^UklGR[A-Za-z0-9+/]+={0,2}$/.test(args.audio))throw Error('english_voice_audio_invalid');
          command={action,audio:args.audio,format:'wav'};
        }
        if(module==='packing')command=op==='generate'?{action,config:structuredClone(args.config),existingItems:structuredClone(args.existingItems||[])}:{action,op:args.op==='forget'?'forget':'list',...(args.op==='forget'?{id:String(args.id||'')}:{})};
        if(module==='render_share')command={action,args:{op,jobId:args.jobId,requestId:args.requestId,label:args.label}};
        if(module==='browser')command={action,op,args:op==='browserrevoke'?{id:args.id}:{},englishOwnerProtocol:2,englishOwnerScope:owner.scope};
        if(module==='vault'||module==='movies'){const fields=module==='vault'?{state:[],list:[],get:['id'],delete:['id'],save:['id','service','envelope'],setup:['publicKey','wrappedKey','salt','iterations'],rewrap:['wrappedKey','salt','iterations']}[op]:['query','ref','id','title','original_title','year','kind','genre'];command={action};for(const name of fields)if(Object.hasOwn(args,name))command[name]=structuredClone(args[name]);}
        if(module==='docs'){const fields={list:[],get:['id'],delete:['id'],save:['id','kind','title','envelope','if_updated_at','import_ids']}[op];command={action};for(const name of fields)if(Object.hasOwn(args,name))command[name]=structuredClone(args[name]);}
        if(module==='vault'&&op==='rewrap'){
          const oldBinding=vaultBinding(vaultLastState);if(!oldBinding||oldBinding.length>2000)throw Error('vault_cleanup_state_required');
          vaultRewrap={oldBinding,publicX:vaultLastState.publicKey.x,publicY:vaultLastState.publicKey.y,wrappedKey:command.wrappedKey,salt:command.salt,iterations:command.iterations,readback:false};
        }
        const cleanupAttempt=vaultRewrap;
        const longPiano=module==='piano'&&['review','reply','speak','transcribe'].includes(op);
        const answer=await call(command,module==='englishVoice'||module==='packing'&&op==='generate'?70000:module==='docs'||longPiano||module==='sport'&&op==='consult'?60000:module==='assistant'?35000:module==='movies'?(op==='movie_find'?65000:op==='movie_similar'?75000:30000):module==='pc'||module==='vpn'||module==='sport'&&op==='import'?30000:20000,0,null,null,null,binding);
        if(module==='assistant'&&(answer?.created?.length||answer?.deleted?.length||answer?.updated?.length)&&currentPlannerOwner(token)&&base&&!flying&&!refreshing&&!diff(base,data).length){
          const prior=base;const assistantRefresh=call({action:'planner_snapshot'},60000,0,null,null,null,{...credentials,isCurrent:()=>currentPlannerOwner(token)}).then(snapshot=>{if(currentPlannerOwner(token)&&base===prior&&!flying&&!diff(base,data).length)adopt(snapshot,{},[]);}).catch(()=>{});if(answer.actions?.some(action=>action.kind==='open_record'))await assistantRefresh;
        }
        if(module==='vault'&&op==='state'){
          vaultLastState=structuredClone(answer);
          if(cleanupAttempt&&vaultRewrap===cleanupAttempt){const actual=vaultBinding(answer);cleanupAttempt.readback=!!actual&&actual.length<=2000&&answer.publicKey.x===cleanupAttempt.publicX&&answer.publicKey.y===cleanupAttempt.publicY&&['wrappedKey','salt','iterations'].every(key=>answer[key]===cleanupAttempt[key]);cleanupAttempt.newBinding=cleanupAttempt.readback?actual:null;}
        }
        return answer;
      }});
    },
    async scope(token){
      if(!currentPlannerOwner(token))throw Error('planner_owner_changed');
      const credentials=plannerOwners.get(token);if(credentials.scope)return credentials.scope;
      // Reuse the existing server-authenticated actor/chat HMAC identity. No
      // English progress/provider capability is enabled by this read-only call.
      const answer=await call({action:'english',op:'context',args:{}},20000,0,null,{...credentials,plannerRead:true,isCurrent:()=>currentPlannerOwner(token)});
      if(!currentPlannerOwner(token)||answer?.version!==2||!/^[a-f0-9]{64}$/.test(answer.scope||''))throw Error('planner_verified_scope_required');
      credentials.scope=answer.scope;return answer.scope;
    },
    async request(token,body){
      if(!currentPlannerOwner(token)||!['planner_snapshot','planner_sync'].includes(body?.action))throw Error('planner_owner_changed');
      if(body.action==='planner_sync'&&!Array.isArray(body.changes))throw Error('planner_changes_required');
      const credentials=plannerOwners.get(token),binding={...credentials,isCurrent:()=>currentPlannerOwner(token)};
      const command=body.action==='planner_sync'?{action:'planner_sync',changes:structuredClone(body.changes)}:{action:'planner_snapshot'};
      return call(command,60000,0,null,null,null,binding);
    },
    async incomeSplit(token,ids,apply){
      if(!currentPlannerOwner(token))throw Error('planner_owner_changed');
      if(!Array.isArray(ids)||ids.length!==1||!/^tx:[1-9]\d*$/.test(ids[0]))throw Error('planner_income_required');
      const credentials=plannerOwners.get(token),binding={...credentials,module:'income_split',isCurrent:()=>currentPlannerOwner(token)};
      return call({action:'income_split',ids:[ids[0]],apply:apply===true},30000,0,null,null,null,binding);
    }
  });
  for(const event of ['focus','pageshow','flow:resume'])window.addEventListener(event,observePlannerOwner);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)observePlannerOwner();});

  if(!HEADLESS)boot().catch((error) => {
    const why = String((error && (error.stack || error.message)) || error).slice(0, 300);
    try { if (android && android.log) android.log(why); } catch (_) {}
    // Первый сбой — сбрасываем данные прошлого запуска и пробуем заново один раз:
    // испорченный сохранённый снимок не должен запирать приложение.
    let tried = false;
    try { tried = sessionStorage.getItem("soroka-boot-retry") === "1"; } catch (_) {}
    if (!tried) {
      // Без сети снимок — единственная копия данных (билеты): не стираем.
      try { sessionStorage.setItem("soroka-boot-retry", "1"); if (navigator.onLine !== false) localStorage.removeItem(SNAP_KEY); } catch (_) {}
      location.reload();
      return;
    }
    splash("Не получилось открыть приложение. Проверьте связь и попробуйте ещё раз.", true);
    const box = root.querySelector(".live-splash");
    if (box) {
      const note = document.createElement("small");
      note.className = "live-splash-error";
      note.textContent = why.split("\n")[0];
      box.appendChild(note);
      if (androidApp && android.settings) {
        const gear = document.createElement("button");
        gear.type = "button"; gear.textContent = "Настройки телефона";
        gear.addEventListener("click", () => { try { android.settings(); } catch (_) {} });
        box.appendChild(gear);
      }
    }
    try { sessionStorage.removeItem("soroka-boot-retry"); } catch (_) {}
  });
})();
