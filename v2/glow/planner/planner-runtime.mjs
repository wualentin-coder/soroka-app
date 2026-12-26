import {prepareSnapshot, plannerDiff, plannerCollections,applyPlannerChanges} from './planner-model.mjs';

export const plannerSyncLimit = 200;

// The existing authenticated bridge owns credentials and HTTP/native fallback.
// This owner publishes server snapshots, never a fixture or a locally saved success.
export function createPlannerRuntime(host, {onState=()=>{}, onPhase=()=>{},outbox=null,canWrite=()=>true,onInvalidate=()=>{},snapshotCache=null,isOffline=()=>false,onIdentity=()=>{}}={}) {
  if (!host?.owner || !host?.isCurrent || !host?.request) throw new TypeError('planner_host_required');
  const copy=value=>structuredClone(value);
  let owner=null, generation=0, state=null, phase='idle', flight=null, pending=null, ids={},scope=null;
  let cacheOwner=null, usingOfflineSnapshot=false, cachedStart=false;
  let secret=null, fullStart=false;
  const emit=value=>{phase=value;onPhase({phase,generation,pending:!!pending});};
  const publish=value=>{state=value;onState(value?copy(value):null);};
  const current=(lease,epoch)=>owner===lease&&generation===epoch&&host.isCurrent(lease);
  function invalidate(){secret=null;fullStart=false;generation++;owner=null;pending=null;flight=null;ids={};scope=null;cacheOwner=null;usingOfflineSnapshot=false;cachedStart=false;try{onInvalidate();}catch{}onIdentity(null);publish(null);emit('unauthorized');}
  const unsubscribe=host.subscribe?.(()=>{if(owner&&!host.isCurrent(owner))invalidate();});
  function lease(){const next=host.owner();if(!next)throw Error('planner_authorization_required');if(next!==owner){secret=null;fullStart=false;cachedStart=false;generation++;owner=next;pending=null;ids={};scope=null;cacheOwner=null;usingOfflineSnapshot=false;onIdentity(null);publish(null);}return {token:owner,epoch:generation};}
  function adopt(snapshot){
    const next=prepareSnapshot(snapshot,{searchHistory:state?.searchHistory||[]});
    snapshotCache?.write(cacheOwner, snapshot);
    snapshotCache?.writeStart?.(secret, next);
    usingOfflineSnapshot=false;cachedStart=false;publish(next);return copy(next);
  }
  function restoreOfflinePlan(){
    if(state)return null;
    const kept=snapshotCache?.read(cacheOwner);
    if(!kept)return null;
    const next=prepareSnapshot(kept);
    usingOfflineSnapshot=true;
    publish(next);
    emit('offline');
    return copy(next);
  }
  // early: при запуске сразу показать последний серверный снимок этого владельца (кэш устройства),
  // а свежий загрузить следом. Запись в это время ждёт окончания чтения, а не отклоняется.
  async function load({early=null}={}){
    if(flight||pending)throw Error('planner_write_pending');
    const {token,epoch}=lease();emit('loading');
    const operation={kind:'read'};flight=operation;
    operation.done=new Promise(resolve=>{operation.finish=resolve;});
    try{
      const identity=snapshotCache && host.snapshotOwner ? await host.snapshotOwner(token).catch(()=>null) : null;
      if(!current(token,epoch))throw Error('planner_owner_changed');
      cacheOwner=identity;
      if(!scope)onIdentity(identity);
      if(isOffline()){
        const kept=restoreOfflinePlan();
        if(kept)return kept;
      }
      // Проверка владельца и снимок идут параллельно: на телефоне это на один сетевой круг меньше.
      const verifying=outbox?host.scope(token):null;
      const snapshotRequest=host.request(token,{action:'planner_snapshot'});
      const server = Promise.all([verifying, snapshotRequest]);
      server.catch(()=>{});
      if (cacheOwner && host.snapshotKey && snapshotCache?.readStart) {
        const nextSecret = await host.snapshotKey(token).catch(()=>null);
        if (!current(token,epoch)) throw Error('planner_owner_changed');
        secret = nextSecret;
      }
      if (early && !state) {
        // A slow disk must not hold up the server response.
        const recent = secret && await Promise.race([
          snapshotCache.readStart(secret),
          server.then(()=>false,()=>false),
          new Promise(resolve=>setTimeout(resolve,150,null)),
        ]);
        if (!current(token,epoch)) throw Error('planner_owner_changed');
        const kept = recent === false ? null : recent || snapshotCache?.read(cacheOwner);
        if (kept) {
          fullStart = !!recent;
          cachedStart = true;
          publish(prepareSnapshot(kept));
          emit('refreshing');
          try { early(); } catch {}
        }
      }
      const [verified, snapshot] = await server;
      if (!current(token,epoch)) throw Error('planner_owner_changed');
      if (outbox) {
        if (!/^[a-f0-9]{64}$/.test(verified||'')) throw Error('planner_verified_scope_required');
        scope = verified;
        onIdentity(cacheOwner, scope);
      }
      const result = adopt(snapshot);
      const kept=outbox?.read(scope);if(kept){const next=copy(state);applyPlannerChanges(next,kept.changes,{});pending={owner:token,epoch,changes:kept.changes,next,outboxId:kept.id};}
      emit(pending?'pending':'ready');return result;
    }
    catch(error){
      if(owner===token&&generation===epoch){
        if(!host.isCurrent(token))invalidate();
        else if([401,403].includes(error?.status)){snapshotCache?.clear(cacheOwner);invalidate();}
        else {
          const unreachable=error instanceof TypeError && !error.message.startsWith('planner_full_snapshot_required')
            || error?.name==='AbortError' || [502,503,504].includes(error?.status);
          const kept=unreachable && restoreOfflinePlan();
          if(kept)return kept;
          // Ранний показ из кэша, а сервер не ответил: тот же режим «Без сети · План для просмотра».
          if(cachedStart&&state){cachedStart=false;usingOfflineSnapshot=true;publish(state);emit('offline');return copy(state);}
          emit(state?'offline':'error');
        }
      }
      throw error;
    }
    finally{if(flight===operation)flight=null;operation.finish();}
  }
  async function send(batch, motionDone = null){
    const operation={kind:'write'};flight=operation;emit('processing');
    try{
      const answer=await host.request(batch.owner,{action:'planner_sync',changes:copy(batch.changes)});
      if (motionDone) await motionDone;
      if(!current(batch.owner,batch.epoch)){if(owner===batch.owner&&generation===batch.epoch)invalidate();return false;}
      // Validate before replacing state or declaring any operation successful.
      const canonical=prepareSnapshot(answer?.snapshot,{searchHistory:state?.searchHistory||[]});
      if(!answer.ids||typeof answer.ids!=='object'||Array.isArray(answer.ids))throw Error('planner_ack_required');
      const nextIds={...ids};for(const [from,to] of Object.entries(answer.ids)){if(typeof to!=='string'||!to)throw Error('planner_id_map_invalid');nextIds[from]=to;}
      if(batch.outboxId)outbox.clear(scope,batch.outboxId);
      if(!answer.errors?.length)batch.onConfirm?.();
      snapshotCache?.write(cacheOwner,answer.snapshot);
      snapshotCache?.writeStart?.(secret, canonical);
      ids=nextIds;pending=null;publish(canonical);
      if(answer.errors?.length){emit('rejected');return false;}
      emit('confirmed');return true;
    }catch(error){
      if(!current(batch.owner,batch.epoch)){if(owner===batch.owner&&generation===batch.epoch)invalidate();return false;}
      if(error?.status===401||error?.status===403){snapshotCache?.clear(cacheOwner);invalidate();return false;}
      // Queued list edits are already durable and are rebuilt from item changes.
      if(batch.queued){emit('ready');return false;}
      // Keep the identical client IDs for createOnce after a lost HTTP ACK.
      // Explicit retry resends this batch; unrelated writes cannot overtake it.
      pending=batch;emit('pending');return false;
    }finally{if(flight===operation)flight=null;}
  }
  // Запись, начатая во время чтения снимка, дожидается его (раньше сразу отклонялась).
  async function settleRead() {
    const epoch = generation;
    while (flight?.kind === 'read' && epoch === generation) await flight.done;
    return epoch === generation;
  }
  // A grocery edit can only change one existing saved list. Its outbox and retry
  // still receive the same wire operation and full desired state as other edits.
  function editGrocery(change, id) {
    const lists = state.saved?.lists;
    const at = lists?.findIndex(row => row.id === (ids[id] || id)) ?? -1;
    if (at < 0) return fullEdit(change);
    const previous = lists[at];
    const slice = rows => ({ saved: { lists: rows }, savedSections: state.savedSections });
    const draft = slice([copy(previous)]);
    change(draft);
    const changes = plannerDiff(slice([previous]), draft);
    const updated = lists.slice();
    updated[at] = draft.saved.lists[0];
    return { changes, next: { ...state, saved: { ...state.saved, lists: updated } } };
  }
  function fullEdit(change) {
    const next=copy(state);change(next);
    // A partial server ACK may already have allocated a client ID while another
    // record failed. A retained new-record form must update that accepted record.
    for(const [,list] of plannerCollections(next))for(let index=list.length-1;index>=0;index--){
      const record=list[index],mapped=ids[record.id];if(!mapped)continue;
      const canonical=list.findIndex((row,at)=>at!==index&&String(row.id)===String(mapped));
      if(canonical>=0){list[canonical]={...list[canonical],...record,id:mapped};list.splice(index,1);}else record.id=mapped;
    }
    return { next, changes: plannerDiff(state, next) };
  }
  // Право записи могло быть занято другим окном Flow, которое уже закрыто: спросить ещё раз.
  async function claimWriter(){
    if(owner)await host.claimWriter?.(owner);
  }
  // Запись другого окна, которое закрылось до ответа сервера: досылаем её первой, потом свою.
  function adoptOutbox(){
    const kept=!pending&&state&&scope&&outbox?.read(scope);
    if(!kept)return false;
    const next=copy(state);applyPlannerChanges(next,kept.changes,{});
    pending={owner,epoch:generation,changes:kept.changes,next,outboxId:kept.id};
    return true;
  }
  function resend(change){
    // Незавершённые деньги повторяет только сам человек.
    if(pending.changes.some(edit=>edit.col.startsWith('finance.'))){emit('pending');return false;}
    return retry(change);
  }
  // Без журнала не отправляем: после обрыва запись могла бы задвоиться. Если память телефона
  // заполнена, освобождаем место от копии Плана: её пришлёт сервер.
  function journal(changes){
    try{return outbox.write(scope,changes);}
    catch(error){
      if(error?.message?.startsWith('planner_outbox')||!snapshotCache)throw error;
      snapshotCache.clear(cacheOwner);
      return outbox.write(scope,changes);
    }
  }
  // queued: правки списков из очереди телефона. Они хранятся там до подтверждения, поэтому не
  // занимают общий журнал и не ждут права записи (сервер сливает их по пунктам).
  async function commit(change, groceryId = null, motionDone = null, { queued = false, onConfirm = null } = {}){
    let claimed=false;
    if(!queued&&!canWrite()){await claimWriter();claimed=canWrite();}
    if(flight?.kind==='read' && !await settleRead())return false;
    // Право было у другого окна, и данные там могли измениться: сверяемся до своей правки.
    if(claimed&&state&&!usingOfflineSnapshot&&!flight&&!pending){
      try{await load();}catch{return false;}
      if(pending)return resend(change);
    }
    if(!state||usingOfflineSnapshot||flight||pending||!owner||!host.isCurrent(owner)||!queued&&!canWrite())return false;
    if(!queued){try{if(adoptOutbox())return resend(change);}catch{emit('storage-error');return false;}}
    const { changes, next } = groceryId ? editGrocery(change, groceryId) : fullEdit(change);
    if(!changes.length){onConfirm?.();return true;}
    if(changes.length>plannerSyncLimit||changes.filter(change=>change.op==='delete').length>12){emit('rejected');return false;}
    const batch={owner,epoch:generation,changes:copy(changes),next,queued,onConfirm};
    if(outbox&&!queued){try{batch.outboxId=journal(batch.changes);}catch{emit('storage-error');return false;}}
    return send(batch, motionDone);
  }
  async function retry(change){
    if(!canWrite())await claimWriter();
    if(flight?.kind==='read' && !await settleRead())return false;
    if(!pending||flight||!current(pending.owner,pending.epoch)||!canWrite())return false;
    // Пока это окно было в фоне, запись уже отправило другое: берём свежие данные и сохраняем только новое.
    let delivered=false;
    try{delivered=!!pending.outboxId&&outbox.read(scope)?.id!==pending.outboxId;}catch{}
    if(delivered){pending=null;try{await load();}catch{return false;}return change?commit(change):true;}
    const original=pending,desired=copy(original.next);
    if(change)change(desired);
    const edits=plannerDiff(original.next,desired);
    if(!await send(original))return false;
    if(!current(original.owner,original.epoch)||!state)return false;
    if(!edits.length)return true;
    // A user may continue typing after a lost ACK. First settle the same createOnce
    // request, then replay only their subsequent field edits onto canonical IDs.
    const pools=new Map(plannerCollections(state)),beforePools=new Map(plannerCollections(original.next));
    const merged=copy(state),mergedPools=new Map(plannerCollections(merged));
    const fieldEdits=(base,wanted,target)=>{for(const key of new Set([...Object.keys(base||{}),...Object.keys(wanted||{})])){if(key==='id'||JSON.stringify(base?.[key])===JSON.stringify(wanted?.[key]))continue;if(Object.hasOwn(wanted,key))target[key]=copy(wanted[key]);else delete target[key];}};
    for(const edit of edits){
      if(edit.op==='replace'&&edit.col==='app'){
        for(const key of ['settings','savedSections']){merged[key]??={};fieldEdits(original.next[key],desired[key],merged[key]);}
        if(JSON.stringify(original.next.mapCategories)!==JSON.stringify(desired.mapCategories))merged.mapCategories=copy(desired.mapCategories);
        continue;
      }
      const list=mergedPools.get(edit.col),previous=beforePools.get(edit.col),id=ids[edit.id]||edit.id;
      if(!list||edit.op==='purge'||edit.op==='replace')return false;
      const at=list.findIndex(row=>String(row.id)===String(id));
      if(edit.op==='delete'){if(at>=0)list.splice(at,1);continue;}
      if(edit.op==='create'){if(at>=0)return false;list.push({...copy(edit.rec),id});continue;}
      if(at<0||!pools.has(edit.col))return false;
      fieldEdits(previous?.find(row=>String(row.id)===String(edit.id))||edit.prev,edit.rec,list[at]);
    }
    return commit(next=>Object.assign(next,merged));
  }
  async function incomeSplit(ids, apply) {
    if(apply&&!canWrite())await claimWriter();
    if(flight?.kind==='read' && !await settleRead())return null;
    if (!state || usingOfflineSnapshot || flight || pending || !owner || !host.isCurrent(owner) || apply && !canWrite()) return null;
    const token=owner, epoch=generation, operation={kind:'income-split'};
    flight=operation;
    try {
      const answer=await host.incomeSplit(token,ids,apply);
      if (!current(token,epoch)) return null;
      if (apply) {
        const snapshot=answer?.snapshot || await host.request(token,{action:'planner_snapshot'});
        if (!current(token,epoch)) return null;
        if (answer?.made && (!answer.task || !snapshot?.tasks?.some(row=>row.id===answer.task))) throw Error('planner_ack_required');
        adopt(snapshot);
      }
      return answer;
    } catch (error) {
      if (current(token,epoch) && [401,403].includes(error?.status)) { snapshotCache?.clear(cacheOwner);invalidate(); }
      throw error;
    } finally {
      if (flight===operation) flight=null;
    }
  }
  return Object.freeze({load,commit,retry,invalidate,incomeSplit,
    getState:()=>state?copy(state):null,
    resolveId:id=>ids[id]||id,
    get hasPendingFinance(){return pending?.changes.some(change=>change.col.startsWith('finance.'))===true;},
    get generation(){return generation;},get phase(){return phase;},get hasPending(){return !!pending;},
    get usingOfflineSnapshot(){return usingOfflineSnapshot;},
    get refreshing(){return cachedStart;},get busy(){return !!flight;},
    get hasStartData(){return fullStart && (cachedStart || usingOfflineSnapshot);},
    dispose(){unsubscribe?.();invalidate();}
  });
}
