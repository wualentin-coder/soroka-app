import {createPlannerRuntime} from './planner-runtime.mjs';
import {createPlannerOutbox} from './planner-outbox.mjs';

let englishLoading=null;
export async function getModuleHost(module){
  const native=window.sorokaPlannerSession,token=native?.owner();
  if(!token)throw Error('provider_authorization_required');
  return native.moduleSession(token,module);
}
export async function getEnglishHost(){
  const native=window.sorokaPlannerSession,token=native?.owner();
  if(!token)throw Error('english_authorization_required');
  if(!window.flowEnglishHost){
    if(!englishLoading)englishLoading=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL('./practice/english-host.js',import.meta.url).href;script.onload=resolve;script.onerror=()=>reject(Error('english_host_unavailable'));document.head.append(script);}).finally(()=>englishLoading=null);
    await englishLoading;
  }
  if(!native.isCurrent(token))throw Error('english_owner_changed');
  return native.englishSession(token);
}

export async function openPlannerRuntime(options={}){
  if(!window.sorokaPlannerSession){
    window.FLOW_HEADLESS_PLANNER=true;
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src=new URL('./bridge.js',import.meta.url).href;
      script.onload=resolve;script.onerror=()=>reject(Error('planner_bridge_unavailable'));
      document.head.append(script);
    });
  }
  if(!window.sorokaPlannerSession)throw Error('planner_bridge_unavailable');
  const native=window.sorokaPlannerSession;let writable=false,lockedScope=null,release=null,leasedToken=null,lockGeneration=0;
  const unlock=()=>{lockGeneration++;release?.();release=null;writable=false;lockedScope=null;};
  // Право записи одно на все окна Flow. Окно, где человек сейчас сохраняет, просит его у прежнего.
  // Свободное окно отдаёт сразу; занятое отправкой отдаст после неё; спящее не ответит, тогда право забираем.
  let runtime=null;const channel=window.BroadcastChannel?new BroadcastChannel('flow-planner-writer'):null;
  const acquire=(scope,token,options)=>{const attempt=++lockGeneration;let taken=null;
    return new Promise(resolve=>navigator.locks.request('flow-planner-writer:'+scope,options,async lock=>{
      if(!lock||attempt!==lockGeneration||lockedScope!==scope||!native.isCurrent(token)){resolve();return;}
      writable=true;resolve();await new Promise(done=>taken=release=done);
    }).catch(()=>{if(taken&&release===taken){release=null;writable=false;}resolve();}));
  };
  channel?.addEventListener('message',async({data})=>{
    if(!writable||data?.scope!==lockedScope)return;
    const asked=lockGeneration;
    for(let wait=0;wait<30&&runtime?.busy;wait++)await new Promise(done=>setTimeout(done,100));
    if(asked!==lockGeneration||!writable||runtime?.busy)return;
    release?.();release=null;writable=false;
  });
  const host={...native,async claimWriter(token){
    if(writable||!lockedScope||leasedToken!==token||!navigator.locks)return;
    const scope=lockedScope;
    channel?.postMessage({scope});
    await acquire(scope,token,{signal:AbortSignal.timeout(channel?1500:1)});
    if(!writable&&lockedScope===scope&&native.isCurrent(token))await acquire(scope,token,{steal:true});
  },async scope(token){
    const scope=await native.scope(token);
    if(!native.isCurrent(token))throw Error('planner_owner_changed');
    leasedToken=token;
    if(scope!==lockedScope){release?.();release=null;writable=false;lockedScope=scope;
      if(navigator.locks)await acquire(scope,token,{ifAvailable:true});
    }
    return scope;
  },subscribe(listener){const off=native.subscribe(()=>{if(leasedToken&&!native.isCurrent(leasedToken))unlock();listener();});return()=>{off();unlock();};}};
  return runtime=createPlannerRuntime(host,{...options,outbox:createPlannerOutbox(localStorage),canWrite:()=>writable,onInvalidate:()=>{unlock();options.onInvalidate?.();}});
}
