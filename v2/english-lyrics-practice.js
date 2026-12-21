/* Sequential lyrics typing. The native English journal owns answers and receipts. */
(()=>{'use strict';
const core=()=>window.FlowEnglishLyricsPracticeCore?.forRevision(enState().ex?.contentRevision)||window.FlowEnglishLyricsPracticeCore;
const owns=ex=>ex?.practiceKind==='media'&&!!window.FlowEnglishLyricsPracticeCore?.forRevision(ex.contentRevision);
const terms=q=>q?.target?[q.target]:[];
const translation=(ex,q)=>q?ex.sourceMeta.lines[q.sourceLine]?.ru||'':'';
const h=value=>esc(String(value??''));
let run=null,primed=null,epoch=0;
const exNow=()=>{const ex=enState().ex;return owns(ex)?ex:null;};
const answerSelector='.en-lyrics-input input[type="text"]';
const answerInput=node=>node.querySelector(answerSelector);
const pauseIcon='<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg>';
const soundIcon='<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m11 5-6 4H2v6h3l6 4Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg>';
const label=(name,title)=>`<button type="button" class="icon-button ef-icon-control" data-lyrics="${name}" aria-label="${title}" title="${title}">${name==='speak'?soundIcon:icon(name==='back'?'left':name==='play'?'play':name==='replay'?'reset':name==='hint'?'eye':name==='skip'?'arrow':'book','icon-sm')}</button>`;
const valid=r=>run===r&&ui.page==='english'&&exNow()?.sessionId===r.sid&&!exNow()?.blockedReason&&window.sorokaEnglishSession===r.host&&r.host.isCurrent(r.owner);
function cancelPrepared(ticket=primed,notify=true){if(!ticket||ticket!==primed)return;primed=null;ticket.node.remove();if(notify)ticket.onCancel?.();if(ticket.focus?.isConnected)ticket.focus.focus({preventScroll:true});}
function inputPrepared(ticket){return !!ticket&&primed===ticket&&ticket.node.isConnected&&window.sorokaEnglishSession===ticket.host&&ticket.host.isCurrent(ticket.owner);}
function keepPreparedDuring(callback){const ticket=primed;primed=null;try{return callback();}finally{if(ticket?.node.isConnected){if(!primed&&window.sorokaEnglishSession===ticket.host&&ticket.host.isCurrent(ticket.owner))primed=ticket;else ticket.node.remove();}}}
function prepareInput(){
 if(inputPrepared(primed))return primed;
 cancelPrepared();const host=window.sorokaEnglishSession,owner=host?.captureOwner();if(!owner?.authorized||!host.isCurrent(owner))return null;
 const node=document.createElement('section');node.className='en-lyrics en-page';node.setAttribute('role','dialog');node.setAttribute('aria-modal','true');node.setAttribute('aria-label','Практика по записи');
 node.innerHTML=`<div data-lyrics-wait class="en-lyrics-wait"><button type="button" class="icon-button" aria-label="Отменить подготовку">${icon('left','icon-sm')}</button><p role="status">Готовим упражнение…</p></div><label class="field en-lyrics-input"><span class="en-lyrics-sr">Впиши пропущенное слово</span><input type="text" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="next" aria-label="Пропущенное слово" maxlength="200"></label>`;
 const ticket={node,host,owner,focus:document.activeElement,viewportHeight:Math.max(innerHeight,window.visualViewport?.height||0)};primed=ticket;document.body.append(node);
 node.addEventListener('compositionstart',()=>{if(primed===ticket)ticket.composing=true;});
 node.addEventListener('compositionend',()=>{if(primed===ticket)ticket.composing=false;});
 node.querySelector('[data-lyrics-wait] button').onclick=()=>cancelPrepared(ticket);
 node.addEventListener('keydown',e=>{if(primed===ticket&&e.key==='Escape'){e.preventDefault();cancelPrepared(ticket);}});
 // This focus runs in the song-selection gesture, before any network await.
 answerInput(node).focus({preventScroll:true});return ticket;
}
function stop(){epoch++;cancelPrepared();if(!run)return;const r=run;run=null;endWordPreview(r,false);clearTimeout(r.next);cancelAnimationFrame(r.compositionFrame);cancelAnimationFrame(r.layoutFrame);cancelAnimationFrame(r.wordFrame);window.enStopSpeech?.();r.layoutObserver?.disconnect();r.viewportCleanup?.();r.media.pause();r.media.dispose();if(r.url)URL.revokeObjectURL(r.url);r.observer?.disconnect();r.node.remove();const app=document.getElementById('app');if(app)app.inert=r.previousInert;if(r.focus?.isConnected)r.focus.focus({preventScroll:true});}
function fitViewport(r){
 cancelAnimationFrame(r.layoutFrame);r.layoutFrame=requestAnimationFrame(()=>{if(!valid(r))return;const node=r.node,wrap=node.querySelector('.en-lyrics-wrap');if(!wrap)return;
  if(node.dataset.keyboard!=='true'){node.style.removeProperty('--lyrics-video-width');return;}
  const spacing=e=>{const s=getComputedStyle(e);return e.getBoundingClientRect().height+parseFloat(s.marginTop)+parseFloat(s.marginBottom);},style=getComputedStyle(node);
  const used=['header','.en-lyrics-settings','.en-lyrics-toolbar','.en-lyrics-task'].map(q=>node.querySelector(q)).filter(e=>e&&!e.hidden).reduce((n,e)=>n+spacing(e),0)+parseFloat(style.paddingTop)+parseFloat(style.paddingBottom);
  const room=Math.max(112,node.clientHeight-used-8),width=Math.min(wrap.clientWidth,room*16/9);node.style.setProperty('--lyrics-video-width',width+'px');
 });
}
function viewport(r){
 const v=window.visualViewport;let frame=0;r.maxViewport=Math.max(r.initialViewport||0,innerHeight,v?.height||0);
 const update=()=>{frame=0;if(!valid(r))return;const height=Math.min(innerHeight,v?.height||innerHeight);r.maxViewport=Math.max(r.maxViewport,height);r.node.style.setProperty('--lyrics-height',height+'px');r.node.style.setProperty('--lyrics-top',(v?.offsetTop||0)+'px');r.node.dataset.keyboard=String(r.maxViewport-height>120);fitViewport(r);};
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};v?.addEventListener('resize',schedule);v?.addEventListener('scroll',schedule);window.addEventListener('resize',schedule);update();
 r.viewportCleanup=()=>{cancelAnimationFrame(frame);v?.removeEventListener('resize',schedule);v?.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);};
}
function dispatch(name,extra={}){return englishAction('en-training-lyrics-'+name,{dataset:{},...extra});}
function payload(ex,index,event,extra={}){const q=ex.items[index];return{sessionId:ex.sessionId,kind:'media',contentId:ex.contentId,revision:ex.contentRevision,seed:ex.seed,index,event,...(q?.gapPercent!==undefined?{gapPercent:q.gapPercent}:{}),answer:q?.answers||[],assistance:q?.assistance||{},heard:q?.heard||[],skipped:!!q?.skipped,...extra};}
function active(ex){return ex?.items[ex.index];}
function answered(q){return q?.kind==='info'||q?.answers?.length===q?.gaps?.length;}
function heard(q){return q?.heard?.includes('clip:0');}
function keepCurrentLine(r,q){return !!(q?.answers?.length||q?.typed||r?.composing||r?.compositionPending||r&&answerInput(r.node)?.value);}
const effect=fn=>window.flowEnglishSession.effect(fn);
const tokens=text=>[...String(text).matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)].map(m=>({text:m[0],at:m.index}));
function timedWords(text,start,end,words=[],offset=0){
 const list=tokens(text), keys=list.map(word=>norm(word.text));
 const total=list.reduce((sum,word)=>sum+Math.sqrt(word.text.length),0);
 let weight=0;
 const result=list.map(word=>{
  const from=start+(end-start)*weight/total;
  weight+=Math.sqrt(word.text.length);
  return {...word,start:from,end:start+(end-start)*weight/total,estimated:true};
 });
 const matchesAt=(parts,at)=>parts.every((part,index)=>part===keys[at+index]);
 const matches=[];
 let cursor=0;
 for(const word of words){
  if(!Number.isFinite(word.start)||!Number.isFinite(word.end)||word.end<=word.start)continue;
  const parts=tokens(word.text||'').map(part=>norm(part.text));
  if(!parts.length)continue;
  let first=cursor;
  while(first<=keys.length-parts.length&&!matchesAt(parts,first))first++;
  if(first>keys.length-parts.length)continue;
  matches.push({word,parts,first});
  cursor=first+parts.length;
 }
 // A timing belongs to a specific occurrence only when the full ordered
 // sequence gives it the same position in both directions.
 cursor=keys.length;
 for(let i=matches.length-1;i>=0;i--){
  const {word,parts,first}=matches[i];
  let last=cursor-parts.length;
  while(last>first&&!matchesAt(parts,last))last--;
  cursor=last;
  if(last!==first)continue;
  const span=(word.end-word.start)/parts.length;
  for(let k=0;k<parts.length;k++)Object.assign(result[first+k],{
   start:word.start+offset+span*k,end:word.start+offset+span*(k+1),estimated:parts.length>1,
  });
 }
 return result;
}
function spokenWordAt(words,time){
 return words.findLast(word=>!word.estimated&&time>=word.start&&time<word.end);
}
function wordMarkup(text,offset){let at=0,out='';for(const word of tokens(text)){out+=h(text.slice(at,word.at))+`<span data-lyrics-token="${offset+word.at}">${h(word.text)}</span>`;at=word.at+word.text.length;}return out+h(text.slice(at));}
function paintSpeaking(r){
 const ex=exNow(),q=active(ex);if(!valid(r)||!q)return;const line=ex.sourceMeta.lines[q.sourceLine],stamp=`${ex.index}:${q.en}`;
 if(r.wordStamp!==stamp){r.wordStamp=stamp;r.wordTimes=timedWords(q.en,q.clips[0].start,q.clips[0].end,q.playbackWords||line.words||[],ex.sourceMeta.lyricOffset||0);}
 const time=r.media.currentTime;
 const estimate=()=>ex.sourceMeta.songId?undefined:r.wordTimes.find(word=>time>=word.start&&time<word.end);
 const spoken=r.speechCursor?q.gaps?.[q.answers?.length||0]:spokenWordAt(r.wordTimes,time)||estimate();
 for(const node of r.node.querySelectorAll('[data-lyrics-token]'))node.classList.toggle('en-lyrics-speaking',!!spoken&&Number(node.dataset.lyricsToken)===(spoken.at??spoken.start));
}
function wordRange(ex,q){
 const gap=q?.gaps?.[q.answers?.length||0],line=ex.sourceMeta.lines[q?.sourceLine];if(!gap||!line)return null;
 const words=timedWords(q.en,q.clips[0].start,q.clips[0].end,q.playbackWords||line.words||[],ex.sourceMeta.lyricOffset||0),at=words.findIndex(w=>w.at===gap.start);if(at<0)return null;
 const context=words.slice(Math.max(0,at-1),at+2),estimated=context.some(w=>w.estimated),clip=q.playbackClip||q.clips[0],padding=estimated?.16:.06,start=Math.max(clip.start,Math.min(...context.map(w=>w.start))-padding),end=Math.min(clip.end,Math.max(...context.map(w=>w.end),start+.12)+padding);
 return end>start&&end-start<=8?{start,end,estimated}:null;
}
function endWordPreview(r,restore=true){
 const p=r.preview;if(!p)return;r.preview=null;clearTimeout(p.timeout);p.controller.abort();r.speechCursor=null;r.anchor=null;r.pauseAfterPreview=true;r.restoringPreview=true;r.media.pause();
 if(restore&&valid(r)){seek(r,p.returnTime);r.atEnd=p.atEnd;if(r.media.playbackRate!==p.rate)r.media.playbackRate=p.rate;}r.restoringPreview=false;
}
function previewTick(r){
 const p=r.preview;if(!p||!p.playing)return;const t=r.media.currentTime;if(t>=p.range.start-.08&&t<=p.range.end+.35)p.entered=true;
 if(p.entered&&t>=p.range.end-.015){endWordPreview(r);paint(r);}
}
function wordFrame(r){if(!valid(r)||r.media.paused||document.hidden){r.wordFrame=0;return;}if(r.preview)previewTick(r);paintSpeaking(r);r.wordFrame=requestAnimationFrame(()=>wordFrame(r));}
function lineMarkup(q){
 if(!q)return'';let at=0,out='';const cursor=q.answers?.length||0;
 for(let i=0;i<(q.gaps||[]).length;i++){
  const gap=q.gaps[i];out+=wordMarkup(q.en.slice(at,gap.start),at);const solved=i<cursor,typing=i===cursor,typed=typing?q.typed||'':'';
  out+=`<span data-lyrics-token="${gap.start}" class="en-lyrics-gap ${solved?'is-correct':typing?'is-active':''} ${typing&&typed&&!norm(gap.text).startsWith(norm(typed))?'is-error':''}" ${typing?'aria-current="true"':''}>${solved?h(q.answers[i]):h(typed)+`<span class="en-lyrics-dots">${'·'.repeat(Math.max(0,gap.text.length-typed.length))}</span>`}</span>`;at=gap.end;
 }
 return out+wordMarkup(q.en.slice(at),at);
}
function norm(text){return String(text||'').normalize('NFKC').replace(/[’‘]/g,"'").trim().toLowerCase();}
function reviewWords(ex){
 const seen=new Set(),words=[];for(const [index,row]of (ex.items||[]).entries())for(const gap of row.gaps||[]){const key=norm(gap.text);if(!key||seen.has(key))continue;seen.add(key);words.push({key,word:gap.text,index,en:row.en,ru:translation(ex,row),state:row.vocabWords?.[key]||{}});}return words;
}
function paintWords(r,ex){
 const box=r.node.querySelector('[data-lyrics-vocab]'),done=!active(ex);box.hidden=!done;r.node.dataset.review=String(done);r.node.querySelector('header [data-lyrics=translation]').hidden=done;if(!done)return;
 const words=reviewWords(ex);r.vocabAt=Math.max(0,Math.min(r.vocabAt||0,words.length-1));const item=words[r.vocabAt],state=item?.state||{},stamp=JSON.stringify([r.vocabAt,words.length,state,!!ex.result?.completed]);
 if(r.vocabStamp!==stamp){const focused=document.activeElement?.dataset.lyrics,open=r.vocabKey===item?.key&&box.querySelector('.en-lyrics-word-context')?.open;r.vocabStamp=stamp;r.vocabKey=item?.key;
  box.innerHTML=item?`<p class="en-lyrics-vocab-label">Слова из пропусков</p><p class="en-lyrics-result-note" role="status">${ex.result?.completed?'Упражнение сохранено':'Ответы сохранены на устройстве'}</p><article class="en-lyrics-word-card"><h3 tabindex="-1" lang="en">${h(item.word)}</h3>${state.data?.ru?`<p class="en-lyrics-word-ru" lang="ru">${h(state.data.ru)}</p>`:''}<p class="en-lyrics-word-state" role="status" aria-live="polite">${state.saved?(state.receipt?.deck?'На изучении':'Добавлено'):state.saving?'Сохраняется…':state.lookup==='loading'?'Ищем перевод…':state.error||''}</p><details class="en-lyrics-word-context" ${open?'open':''}><summary>Строка из фрагмента</summary><p lang="en">${h(item.en)}</p>${item.ru?`<p lang="ru">${h(item.ru)}</p>`:''}</details><button type="button" class="primary-button" data-lyrics="vocab-add" ${state.saved||state.saving||state.lookup==='loading'?'disabled':''}>${state.saved?'Добавлено':state.saving?'Сохраняется…':'В мои слова'}</button></article><nav class="en-lyrics-word-nav" aria-label="Слова из упражнения"><button type="button" class="icon-button" data-lyrics="vocab-prev" aria-label="Предыдущее слово" ${r.vocabAt===0?'disabled':''}>${icon('left','icon-sm')}</button><span>${r.vocabAt+1} / ${words.length}</span><button type="button" class="icon-button" data-lyrics="vocab-next" aria-label="Следующее слово" ${r.vocabAt===words.length-1?'disabled':''}>${icon('arrow','icon-sm')}</button></nav>`:'<p>В этом фрагменте не было слов-пропусков.</p>';
  if(focused?.startsWith('vocab-'))(box.querySelector(`[data-lyrics="${focused}"]:not(:disabled)`)||box.querySelector('h3'))?.focus({preventScroll:true});
 }
 if(!r.reviewShown){r.reviewShown=true;box.querySelector('h3')?.focus({preventScroll:true});}
 if(item&&ex.sourceMeta.songId&&!state.lookup&&!state.saved&&!state.saving){queueMicrotask(()=>{if(valid(r))dispatch('vocab-load',{index:item.index,key:item.key});});}
}
function vocabAction(name,control,ex){
 const r=run;if(!r||!valid(r)||active(ex))return true;
 if(name==='vocab-prev'||name==='vocab-next'){r.vocabAt=(r.vocabAt||0)+(name==='vocab-next'?1:-1);paint(r);return true;}
 if(name==='vocab-reset'){for(const row of ex.items)for(const state of Object.values(row.vocabWords||{})){state.saving=false;if(state.lookup==='loading')delete state.lookup;}return true;}
 const item=name==='vocab-add'?reviewWords(ex)[r.vocabAt||0]:reviewWords(ex).find(word=>word.index===control.index&&word.key===control.key);if(!item)return true;
 const row=ex.items[item.index];row.vocabWords||={};const state=row.vocabWords[item.key]||={};
 if(name==='vocab-result'){if(control.mode==='lookup'){state.lookup=control.error?'error':'ready';if(control.data)state.data=control.data;}else{state.saving=false;if(control.data){state.saved=true;state.receipt={deck:control.data.deck??null,saved:control.data.saved??null};state.data={...state.data,...(control.data.ru?{ru:String(control.data.ru).slice(0,300)}:{})};const s=enState();s.words=null;s.wordlist=null;s.list=null;s.today=null;s.progress=null;}}state.error=control.error?'Не удалось связаться с Flow. Попробуй ещё раз.':'';effect(()=>{if(valid(r))paint(r);});return true;}
 if(name==='vocab-load'){
  if(state.lookup||state.saved||!ex.sourceMeta.songId)return true;state.lookup='loading';
  effect(()=>{if(!valid(r))return;paint(r);r.host.send('songlookup',{id:ex.sourceMeta.songId,word:item.word,sentence:item.en},r.owner).then(data=>{if(!data?.ru||data.error)throw Error('lookup_failed');if(valid(r))dispatch('vocab-result',{index:item.index,key:item.key,mode:'lookup',data:{ru:String(data.ru).slice(0,300),lemma:String(data.lemma||item.word).slice(0,80)}});}).catch(()=>{if(valid(r))dispatch('vocab-result',{index:item.index,key:item.key,mode:'lookup',error:true});});});return true;
 }
 if(name==='vocab-add'){
  if(state.saved||state.saving||state.lookup==='loading')return true;state.saving=true;state.error='';
  effect(()=>{if(!valid(r))return;paint(r);const op=state.data?.ru?'songlearn':'word',args={word:item.word,sentence:item.en,...(state.data?.ru?{ru:state.data.ru,lemma:state.data.lemma||item.word}:{})};r.host.send(op,args,r.owner).then(data=>{if(data?.error||!data?.saved&&!data?.deck)throw Error('word_save_failed');if(valid(r))dispatch('vocab-result',{index:item.index,key:item.key,mode:'save',data});}).catch(()=>{if(valid(r))dispatch('vocab-result',{index:item.index,key:item.key,mode:'save',error:true});});});return true;
 }
 return true;
}
function composingInput(r,full){
 const consumed=r.compositionConsumed||'';
 const hasPrefix=consumed&&norm(full.slice(0,consumed.length))===norm(consumed);
 r.compositionValue=(hasPrefix?full.slice(consumed.length):full).replace(/^\s+/,'');
 if(consumed&&!hasPrefix)r.compositionConsumed='';
 const q=active(exNow()),expected=q?.gaps?.[q.answers?.length||0]?.text;
 if(expected&&norm(r.compositionValue)===norm(expected)){
  // Accept the visible word immediately, but leave the IME's native buffer intact.
  dispatch('input',{value:r.compositionValue});r.compositionConsumed=full;r.compositionValue='';
 }
}
function paint(r){
 if(!valid(r)){if(run===r)stop();return;}const ex=exNow(),q=active(ex),done=!q;
 if(r.speechCursor&&r.speechCursor!==`${ex.index}:${q?.answers?.length||0}`){endWordPreview(r);window.enStopSpeech?.();r.speechCursor=null;}
 r.node.querySelector('[data-lyrics-count]').textContent=`${Math.min(ex.index+1,ex.items.length)} / ${ex.items.length}`;
 r.node.querySelector('progress').value=ex.index;r.node.querySelector('progress').max=ex.items.length;
 const line=r.node.querySelector('[data-lyrics-line]');line.innerHTML=done?'Готово':lineMarkup(r.composing||r.compositionPending?{...q,typed:r.compositionValue}:q);
 r.node.querySelector('[data-lyrics-translation]').textContent=done?'':q.showTranslation?translation(ex,q)||'Перевод не добавлен':'';
 const input=answerInput(r.node);input.disabled=done;if(!r.composing&&!r.compositionPending&&input.value!==(q?.typed||''))input.value=q?.typed||'';
 input.setAttribute('aria-label',done?'Упражнение завершено':answered(q)?'Строка заполнена':`Пропущенное слово ${(q?.answers?.length||0)+1} из ${q?.gaps?.length||0}`);
 const status=r.node.querySelector('[data-lyrics-status]');
 status.textContent=r.mediaProblem||(r.preview?(r.preview.range.estimated?'Фрагмент со словом':'Слово из записи'):done?(ex.result?.completed?'Сохранено · самостоятельно '+(ex.result.summary?.independent||0)+' · с поддержкой '+(ex.result.summary?.aided||0):'Ответы сохранены на устройстве'):(q.typed&&!norm(q.gaps?.[q.answers?.length||0]?.text).startsWith(norm(q.typed))?'Исправь слово':answered(q)?(heard(q)?'':'Дослушай строку'):r.atEnd?'Впиши оставшиеся слова':''));
 const speaker=r.node.querySelector('[data-lyrics=speak]');speaker.classList.toggle('is-busy',!!r.preview);speaker.setAttribute('aria-busy',String(!!r.preview));
 const play=r.node.querySelector('[data-lyrics="play"]');play.innerHTML=r.media.paused?icon('play','icon-sm'):pauseIcon;play.setAttribute('aria-label',r.media.paused?'Слушать строку':'Пауза');
 r.node.querySelector('[data-lyrics="translation"]').setAttribute('aria-pressed',String(!!q?.showTranslation));
 for(const name of ['play','replay','speak','translation'])r.node.querySelector(`[data-lyrics="${name}"]`).disabled=done||(name==='speak'&&answered(q));
 const hint=r.node.querySelector('[data-lyrics=hint]'),next=!!q?.awaitNext&&answered(q);hint.innerHTML=icon(next?'arrow':'eye','icon-sm');hint.setAttribute('aria-label',next?'Следующая строка':'Раскрыть слово');hint.title=next?'Следующая строка':'Раскрыть слово';hint.disabled=done||(answered(q)&&(!next||!heard(q)));
 const history=r.node.querySelector('[data-lyrics-history]'),past=ex.items.slice(0,ex.index),historyStamp=JSON.stringify(past.map(row=>[row.id,row.skipped,row.assistance,row.wordSaves]));
 if(r.historyStamp!==historyStamp){const open=[...history.querySelectorAll('details')].map(n=>n.open);history.innerHTML=past.map((row,index)=>`<details ${open[index]?'open':''}><summary><span lang="en">${h(row.en)}</span><small>${row.skipped?'Пропущено':row.assistance?.hint||row.assistance?.shown||row.assistance?.transcript||row.assistance?.slow||row.assistance?.replays>1?'С поддержкой':'Самостоятельно'}</small></summary><p>${h(translation(ex,row))}</p>${terms(row).map((word,term)=>`<button type="button" class="ghost-button" data-lyrics-word="${index}" data-term="${term}" ${row.wordSaves?.[term]?'disabled':''}>${row.wordSaves?.[term]?.ok?'В словаре':row.wordSaves?.[term]?'Сохраняется…':'В мои слова'}</button>`).join('')}</details>`).join('');r.historyStamp=historyStamp;}
 r.node.querySelector('[data-lyrics-history-wrap]').hidden=!ex.index;
 r.node.querySelector('[data-lyrics-finish]').hidden=!done;
 const jump=r.node.querySelector('[data-lyrics=jump]');jump.hidden=done||!(r.clip?.start>1)||r.started&&r.media.currentTime>=r.clip.start-.3;jump.textContent='К началу строки · '+Math.floor((r.clip?.start||0)/60)+':'+String(Math.floor((r.clip?.start||0)%60)).padStart(2,'0');
 const picture=r.node.querySelector('[data-lyrics=picture]');picture.setAttribute('aria-pressed',String(!!r.pictureHidden));picture.setAttribute('aria-label',r.pictureHidden?'Показать видео':'Скрыть видео с подсказками');r.node.querySelector('.en-lyrics-video').classList.toggle('is-picture-hidden',!!r.pictureHidden);r.node.querySelector('[data-lyrics-picture-cover]').hidden=!r.pictureHidden;
 const settings=r.node.querySelector('[data-lyrics=settings]'),percent=ex.gapPercent||40;settings.hidden=done;picture.hidden=done;settings.textContent=percent+'%';settings.disabled=done||r.host.capabilities?.lyricsDifficulty!==true;settings.setAttribute('aria-expanded',String(!!r.settingsOpen));r.node.querySelector('[data-lyrics-settings]').hidden=!r.settingsOpen||done;r.node.querySelector('[data-lyrics-percent]').value=String(percent);r.node.querySelector('[data-lyrics-percent-value]').textContent=percent+'%';r.node.querySelector('[data-lyrics-percent-scope]').textContent=keepCurrentLine(r,q)?'Со следующей строки':'С текущей строки';
 paintWords(r,ex);
 paintSpeaking(r);
 fitViewport(r);
 schedule(r);
}
function schedule(r){
 clearTimeout(r.next);const ex=exNow(),q=active(ex);if(!valid(r)||r.preview||!r.started||!r.atEnd||r.nextBlocked||document.hidden||!q||q.awaitNext||!answered(q)||!heard(q))return;
 const index=ex.index;r.next=setTimeout(()=>{if(valid(r)&&!document.hidden&&exNow().index===index&&dispatch('next')===false)r.nextBlocked=true;},380);
}
function seek(r,time){r.anchor=null;r.lastTime=null;r.seeking={target:time,at:performance.now()};r.media.currentTime=time;}
function selectLine(r){
 const ex=exNow(),q=active(ex);if(r.preview&&r.index!==ex.index)endWordPreview(r,false);if(!q){r.media.pause();paint(r);return;}
 if(r.index===ex.index){paint(r);return;}
 if(r.index>=0){cancelAnimationFrame(r.compositionFrame);r.composing=false;r.compositionPending=false;r.compositionValue='';r.compositionConsumed='';}
 r.index=ex.index;r.lineStarted=false;r.ranges=[];r.anchor=null;r.lastTime=null;r.listenStart=null;r.atEnd=false;r.counted=false;
 if(q.showTranslation===undefined){const previous=ex.items.slice(0,ex.index).reverse().find(row=>typeof row.showTranslation==='boolean');dispatch('translation-init',{value:previous?.showTranslation??true});}
 const clip=q.playbackClip||q.clips[0];r.clip=clip;if(r.initialized)seek(r,clip.start);paint(r);
}
function covered(r){const start=r.listenStart??r.clip.start;return window.FlowEnglishMediaPractice.tools.coverage(r.ranges,start,r.clip.end)>=.9*(r.clip.end-start);}
function tick(r){
 if(!valid(r)){if(run===r)stop();return;}if(document.hidden)return;
 if(r.restoringPreview)return;if(r.preview){previewTick(r);return;}
 const t=r.media.currentTime,now=performance.now();
 paintSpeaking(r);
 if(r.seeking){
  const arrived=t>=r.seeking.target-.05&&t<=r.seeking.target+1;
  if(!arrived&&now-r.seeking.at<6000){r.anchor=null;return;}
  r.seeking=null;r.anchor=null;r.lastTime=null;
  if(!r.media.paused&&r.listenStart==null&&t>=r.clip.start-.05&&t<=r.clip.start+Math.min(.75,(r.clip.end-r.clip.start)*.25))r.listenStart=Math.max(r.clip.start,t);
 }
 const last=r.anchor;
 if(r.lastTime!==null&&t<r.lastTime-.25)dispatch('support');r.lastTime=t;
 // The clock may report PAUSED/ENDED before its final timeupdate. An anchor
 // exists only for an interval which began playing; consume its real tail once.
 if(last){const elapsed=(now-last.at)/1000,delta=t-last.time;if(elapsed>0&&elapsed<=3&&delta>0&&delta<=elapsed*r.media.playbackRate*1.35+.15)r.ranges.push([last.time,t]);}
 r.anchor=r.media.paused?null:{time:t,at:now};
 if(covered(r)&&!r.counted)r.counted=dispatch('heard')!==false;
 if(t>=r.clip.end){r.atEnd=true;if(!r.media.paused)r.media.pause();paint(r);}else if(t<r.clip.start-.3){seek(r,r.clip.start);}
}
function mount(ex){
 if(!owns(ex)||ex.blockedReason||ui.page!=='english')return;
 if(run?.sid===ex.sessionId){selectLine(run);return;}
 const ticket=inputPrepared(primed)?primed:null;if(!ticket)cancelPrepared(undefined,false);primed=null;stop();const host=window.sorokaEnglishSession,owner=host?.captureOwner();if(!owner?.authorized||!host.isCurrent(owner)){ticket?.node.remove();return;}
 const prepared=ticket||prepareInput(),node=prepared?.node;if(!node)return;primed=null;node.querySelector('[data-lyrics-wait]')?.remove();
 node.insertAdjacentHTML('beforeend',`<div class="en-lyrics-wrap"><header>${label('back',ex.videoLibraryId?'Библиотека видео':'Вся практика')}<div class="en-lyrics-title"><h2 title="${h(ex.title)}">${h(ex.title)}</h2><small>${h(ex.sourceMeta.artist||'')}</small></div><div class="en-lyrics-head-tools"><button type="button" class="icon-button ef-icon-control" data-lyrics="picture" aria-label="Скрыть видео с подсказками" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3Z"/></svg></button><button type="button" class="icon-button ef-icon-control" data-lyrics="translation" aria-label="Перевод" aria-pressed="false">EN/RU</button><button type="button" class="icon-button" data-lyrics="settings" aria-label="Пропущенные слова" aria-expanded="false">40%</button></div></header><section class="en-lyrics-settings" data-lyrics-settings hidden aria-label="Сложность упражнения"><label><span>Пропущено слов <output data-lyrics-percent-value>40%</output></span><input type="range" min="10" max="100" step="10" data-lyrics-percent aria-label="Процент пропущенных слов"></label><small data-lyrics-percent-scope></small></section><div class="en-lyrics-video"><video playsinline preload="metadata" disablepictureinpicture></video><div data-lyrics-youtube></div><div class="en-lyrics-picture-cover" data-lyrics-picture-cover hidden>Только звук</div><button type="button" class="en-lyrics-jump" data-lyrics="jump" hidden>К началу строки</button></div><div class="en-lyrics-toolbar"><div class="en-lyrics-progress"><span data-lyrics-count></span><progress value="0" max="1" aria-label="Строки"></progress></div><nav aria-label="Управление строкой">${label('replay','Повторить строку')}${label('play','Слушать строку')}${label('hint','Раскрыть слово')}${label('speak','Послушать слово из записи')}</nav></div><div class="en-lyrics-task"><p data-lyrics-line lang="en" class="en-lyrics-line"></p><p data-lyrics-translation class="en-lyrics-translation" lang="ru"></p><p data-lyrics-status role="status" aria-live="polite"></p></div><details data-lyrics-history-wrap hidden class="en-lyrics-history"><summary>Пройденные строки</summary><div data-lyrics-history></div></details><button type="button" class="primary-button" data-lyrics-finish hidden data-lyrics="back">${ex.videoLibraryId?'К библиотеке':'К практике'}</button></div>`);
 node.querySelector('[data-lyrics-finish]').insertAdjacentHTML('beforebegin','<section class="en-lyrics-vocab" data-lyrics-vocab hidden aria-label="Слова из упражнения"></section>');
 const app=document.getElementById('app'),buffer=answerInput(node).value,r={node,host,owner,sid:ex.sessionId,focus:prepared.focus,initialViewport:prepared.viewportHeight,previousInert:app.inert,media:new FlowSongMedia(node.querySelector('video'),{controls:false,autoplay:ex.autoPlay===true,captions:false}),clip:ex.items.at(-1)?.playbackClip||ex.items.at(-1)?.clips?.[0],index:-1,initialized:false,ranges:[],anchor:null,atEnd:false,counted:false,supported:new Set(),composing:!!prepared.composing,compositionValue:buffer,compositionIndex:ex.index};run=r;app.inert=true;viewport(r);if(!active(ex))dispatch('vocab-reset');selectLine(r);if(buffer){if(r.composing)composingInput(r,buffer);else dispatch('input',{value:buffer});paint(r);}
 node.addEventListener('input',e=>{if(!valid(r)||!e.target.matches(answerSelector))return;if(e.isComposing||r.composing||r.compositionPending){if(e.isComposing&&!r.composing){r.composing=true;r.compositionIndex=exNow().index;}composingInput(r,e.target.value);paint(r);return;}dispatch('input',{value:e.target.value});paint(r);});
 node.addEventListener('beforeinput',e=>{if(valid(r)&&e.target.matches(answerSelector)&&answered(active(exNow())))e.preventDefault();});
 node.addEventListener('compositionstart',e=>{if(!valid(r)||!e.target.matches(answerSelector))return;cancelAnimationFrame(r.compositionFrame);r.composing=true;r.compositionPending=false;r.compositionIndex=exNow().index;r.compositionConsumed='';r.compositionValue=e.target.value;});
 node.addEventListener('compositionend',e=>{if(!valid(r)||!e.target.matches(answerSelector))return;if(r.compositionIndex!==exNow().index){r.composing=false;r.compositionPending=false;r.compositionConsumed='';paint(r);return;}r.composing=false;r.compositionPending=true;composingInput(r,e.target.value);const index=exNow().index;cancelAnimationFrame(r.compositionFrame);r.compositionFrame=requestAnimationFrame(()=>{if(!valid(r)||exNow().index!==index)return;const value=r.compositionValue;r.compositionPending=false;r.compositionConsumed='';dispatch('input',{value});paint(r);});});
 node.addEventListener('keydown',e=>{
  if(!valid(r))return;
  if(e.key==='Escape'){e.preventDefault();dispatch('close');return;}
  if(e.target.matches(answerSelector)&&e.key==='Enter'&&!e.isComposing&&!r.composing&&!r.compositionPending){e.preventDefault();dispatch('input',{value:e.target.value});paint(r);}
  if(e.key==='Tab'){const nodes=[...node.querySelectorAll('button:not([disabled]),input:not([disabled]),summary,video,iframe')].filter(x=>x.getClientRects().length),first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
 });
 node.addEventListener('click',e=>{if(!valid(r))return;const word=e.target.closest('[data-lyrics-word]');if(word){dispatch('word',{index:Number(word.dataset.lyricsWord),term:Number(word.dataset.term)});paint(r);return;}const b=e.target.closest('[data-lyrics]');if(b?.dataset.lyrics==='settings'){r.settingsOpen=!r.settingsOpen;paint(r);if(!answerInput(node).disabled)answerInput(node).focus({preventScroll:true});return;}if(b?.dataset.lyrics==='picture'){r.pictureHidden=!r.pictureHidden;paint(r);if(!answerInput(node).disabled)answerInput(node).focus({preventScroll:true});return;}if(!b){if(e.target.closest('.en-lyrics-task')&&!answerInput(node).disabled)answerInput(node).focus({preventScroll:true});return;}dispatch(b.dataset.lyrics==='back'?'close':b.dataset.lyrics);if(valid(r)){paint(r);if(!answerInput(node).disabled)answerInput(node).focus({preventScroll:true});}});
 node.addEventListener('input',e=>{if(e.target.matches('[data-lyrics-percent]'))node.querySelector('[data-lyrics-percent-value]').textContent=e.target.value+'%';});
 node.addEventListener('change',e=>{if(e.target.matches('[data-lyrics-percent]')){if(dispatch('difficulty',{value:Number(e.target.value)})!==false)r.settingsOpen=false;paint(r);if(!answerInput(node).disabled)answerInput(node).focus({preventScroll:true});}});
 r.media.addEventListener('loadedmetadata',()=>{if(!valid(r))return;if(!r.media.error)r.mediaProblem='';if(!r.initialized){r.initialized=true;seek(r,r.clip.start);if(exNow().autoPlay)dispatch('start');}paint(r);});
 r.media.addEventListener('autoplayblocked',()=>{if(valid(r)){endWordPreview(r);r.mediaProblem='Нажми ▶ в упражнении, чтобы включить звук.';paint(r);}});
 r.media.addEventListener('timeupdate',()=>tick(r));
 r.media.addEventListener('play',()=>{if(!valid(r)||document.hidden){r.media.pause();return;}if(r.pauseAfterPreview&&!r.preview){r.media.pause();return;}if(r.preview){r.preview.playing=true;r.anchor=null;cancelAnimationFrame(r.wordFrame);wordFrame(r);paint(r);return;}if(!r.preparedPlay)dispatch('native-play');r.preparedPlay=false;r.lineStarted=true;r.started=true;r.mediaProblem='';const time=r.media.currentTime;if(r.seeking&&time>=r.seeking.target-.05&&time<=r.seeking.target+1)r.seeking=null;if(r.listenStart==null&&!r.seeking&&time>=r.clip.start-.05&&time<=r.clip.start+Math.min(.75,(r.clip.end-r.clip.start)*.25))r.listenStart=Math.max(r.clip.start,time);r.anchor=r.seeking?null:{time,at:performance.now()};cancelAnimationFrame(r.wordFrame);wordFrame(r);paint(r);});
 r.media.addEventListener('ratechange',()=>{if(valid(r)&&r.media.playbackRate<1)dispatch('support');});
 r.media.addEventListener('pause',()=>{cancelAnimationFrame(r.wordFrame);if(r.preview||r.restoringPreview)return;if(valid(r)){tick(r);paint(r);}else r.anchor=null;});
 r.media.addEventListener('ended',()=>{if(r.preview){endWordPreview(r);if(valid(r))paint(r);return;}tick(r);});
 r.media.addEventListener('error',()=>{if(valid(r)){endWordPreview(r);r.mediaProblem='Видео не загрузилось. Повтори воспроизведение или выбери другой источник.';paint(r);}});
 if(active(ex)){
 const source=ex.sourceMeta,local=window.FlowEnglishLyricsSource?.(source)||window.FlowEnglishMediaPractice.tools.fileSource?.(source),track=local?{source:local,start:r.clip.start}:source.youtubeId?{youtubeId:source.youtubeId,start:r.clip.start,watchUrl:'https://www.youtube.com/watch?v='+source.youtubeId}:{source:source.source,start:r.clip.start};
 if(!track.youtubeId&&!track.source){
  r.mediaProblem='Выбери исходное видео упражнения.';const attach=document.createElement('input');attach.type='file';attach.accept='video/*';attach.setAttribute('aria-label','Исходное видео');node.querySelector('.en-lyrics-video').append(attach);let selection=0;
  attach.onchange=async()=>{const serial=++selection,selected=()=>valid(r)&&serial===selection&&attach.isConnected;
   try{if(!selected())return;const file=attach.files[0];if(!file)return;const id=await FlowEnglishMediaPractice.tools.fileIdentity(file);if(!selected())return;if(id.sha256!==source.file?.sha256||id.size!==source.file?.size)throw Error('Выбери исходное видео упражнения.');
    const url=URL.createObjectURL(file);if(r.url)URL.revokeObjectURL(r.url);r.url=url;r.mediaProblem='';r.media.setTrack({source:url,start:r.clip.start});attach.remove();paint(r);answerInput(node).focus({preventScroll:true});
   }catch(error){if(selected()){r.mediaProblem=error.message||'Не удалось прочитать видео.';paint(r);}}
  };paint(r);
 }
 else{node.querySelector('video').hidden=!!track.youtubeId;r.media.setTrack(track);r.media.mount(node.querySelector('[data-lyrics-youtube]'));}
 }
 r.observer=new MutationObserver(()=>{if(run===r&&(!node.isConnected||!valid(r)))stop();});r.observer.observe(app,{childList:true,subtree:true});if(window.ResizeObserver){r.layoutObserver=new ResizeObserver(()=>fitViewport(r));for(const selector of ['header','.en-lyrics-task'])r.layoutObserver.observe(node.querySelector(selector));}
 if(active(ex))answerInput(node).focus({preventScroll:true});
}
function screen(ex){queueMicrotask(()=>{if(exNow()?.sessionId===ex.sessionId)mount(exNow());});return'<div class="en-lyrics-placeholder" aria-hidden="true"></div>';}
function action(name,control){
 const ex=exNow();if(!ex)return true;const q=active(ex);
 if(name==='close'){const s=enState();s.ex=null;s.tab='course';s.practiceView='hub';effect(stop);if(ex.videoLibraryId)effect(()=>window.FlowEnglishMediaPractice?.action('catalog-video',{}));else render();return true;}
 if(ex.blockedReason)return true;
 if(name.startsWith('vocab-'))return vocabAction(name,control,ex);
 if(name==='word'){const index=control.index,term=control.term,row=ex.items[index];if(!row?.result||!terms(row)[term])return true;row.wordSaves||={};if(row.wordSaves[term])return true;if(!enRecord('practiceword',payload(ex,index,'word',{term})))throw Error('practice_word_save');row.wordSaves[term]='pending';return true;}
 if(name==='difficulty'){
  const percent=Number(control.value);if(run?.host.capabilities?.lyricsDifficulty!==true||!Number.isInteger(percent)||percent<10||percent>100||percent%10||percent===(ex.gapPercent||40))return true;
  const from=ex.index+(keepCurrentLine(run,q)?1:0),variant=window.FlowEnglishLyricsPracticeCore.create(ex.sourceMeta,ex.seed,ex.contentId,percent);
  for(let i=from;i<ex.items.length;i++){const row=ex.items[i],next=variant.items[i];Object.assign(row,{kind:next.kind,gaps:next.gaps,expected:next.expected,gapPercent:percent,answers:[],typed:''});if(i===ex.index&&run?.started){row.assistance||={};row.assistance.hint=true;run.supported.add(i);}}
  ex.gapPercent=percent;window.FlowEnglishMediaPractice?.setDifficulty?.(percent);return true;
 }
 if(!q)return true;q.answers||=[];q.assistance||={};
 if(name==='speak'){
  const r=run,range=wordRange(ex,q);if(!range||!r||!valid(r))return true;ex.autoPlay=false;q.assistance.hint=true;r.supported.add(ex.index);
  effect(()=>{if(!valid(r))return;const returnTime=r.preview?.returnTime??r.media.currentTime,atEnd=r.preview?.atEnd??r.atEnd,rate=r.preview?.rate??r.media.playbackRate;endWordPreview(r);tick(r);clearTimeout(r.next);window.enStopSpeech?.();r.anchor=null;r.seeking=null;r.mediaProblem='';const p={range,returnTime,atEnd,rate,controller:new AbortController()};r.preview=p;r.speechCursor=`${ex.index}:${q.answers.length}`;r.pauseAfterPreview=false;r.media.pause();
   p.timeout=setTimeout(()=>{if(valid(r)&&r.preview===p){endWordPreview(r);r.mediaProblem='Не получилось включить фрагмент. Повтори нажатие.';paint(r);}},16000);
   r.media.playRange(range.start,range.end,{signal:p.controller.signal}).catch(error=>{if(valid(r)&&r.preview===p){endWordPreview(r);r.mediaProblem=error.message||'Не получилось включить фрагмент';paint(r);}});paint(r);
  });return true;
 }
 if(name==='input'){
  if(answered(q))return true;const value=String(control.value||'').slice(0,200).replace(/^\s+/,'');q.typed=value;
  const expected=q.gaps[q.answers.length].text;if(value&&!norm(expected).startsWith(norm(value))){q.assistance.hint=true;run?.supported?.add(ex.index);q.mistakes=(q.mistakes||0)+1;}
  if(norm(value)===norm(expected)){q.answers.push(expected);q.typed='';}
  return true;
 }
 if(name==='translation'){q.showTranslation=!q.showTranslation;if(q.showTranslation){q.assistance.transcript=true;run?.supported?.add(ex.index);}return true;}
 if(name==='translation-init'){q.showTranslation=!!control.value&&!!translation(ex,q);if(q.showTranslation)q.assistance.transcript=true;return true;}
 if(name==='hint'||name==='skip'){if(name==='hint'&&answered(q)&&q.awaitNext)return action('next',control);if(!answered(q)){const gap=q.gaps[q.answers.length];q.assistance.shown=true;run?.supported?.add(ex.index);if(name==='skip'){q.skippedWords||=[];q.skippedWords.push(gap.id);}q.answers.push(gap.text);if(answered(q))q.awaitNext=true;q.typed='';effect(()=>{const r=run;if(!r||!valid(r))return;cancelAnimationFrame(r.compositionFrame);r.composing=false;r.compositionPending=false;r.compositionConsumed='';r.compositionValue='';answerInput(r.node).value='';});}return true;}
 if(name==='heard'){q.heard=['clip:0'];return true;}
 if(name==='support'){q.assistance.hint=true;run?.supported?.add(ex.index);return true;}
 if(name==='native-play'){if(!q.listens||!run?.lineStarted||run?.atEnd){q.listens=(q.listens||0)+1;q.assistance.replays=q.listens;if(q.listens>1){q.assistance.hint=true;run?.supported?.add(ex.index);}}return true;}
 if(name==='play'||name==='replay'||name==='continue'||name==='start'||name==='jump'){
  const r=run;if(!r||!valid(r))return true;
  if(r.preview){effect(()=>endWordPreview(r));if(name==='play')return true;}
  if(name==='start')ex.autoPlay=false;
  r.nextBlocked=false;
  if(name==='play'&&!r.media.paused){effect(()=>r.media.pause());return true;}
  const restart=name==='replay'||name==='jump'||r.media.currentTime>=r.clip.end||r.media.currentTime<r.clip.start;
  const introJump=name==='jump'&&r.media.currentTime<r.clip.start;
  if(restart&&!introJump||!q.listens||!r.lineStarted){q.listens=(q.listens||0)+1;q.assistance.replays=q.listens;if(q.listens>1){q.assistance.hint=true;run?.supported?.add(ex.index);}}
  effect(()=>{if(!valid(r)||document.hidden)return;window.enStopSpeech?.();r.speechCursor=null;r.pauseAfterPreview=false;if(restart){r.atEnd=false;seek(r,r.clip.start);}r.preparedPlay=true;r.lineStarted=true;r.media.play().catch(()=>{r.preparedPlay=false;if(valid(r))r.node.querySelector('[data-lyrics-status]').textContent='Нажми ▶ в упражнении, чтобы включить звук.';});});return true;
 }
 if(name==='next'){
  if(run?.supported?.has(ex.index))q.assistance.hint=true;if(run?.media.playbackRate<1)q.assistance.slow=true;
  if(!answered(q)||!heard(q))return true;q.result=q.kind==='info'?{correct:null,engine:'instruction'}:core().check(q,q.answers);
  q.typed='';if(!enRecord('practiceevent',payload(ex,ex.index,'answer')))throw Error('practice_save');ex.index++;
  if(ex.index===ex.items.length){if(!enRecord('practiceevent',payload(ex,ex.index,'complete')))throw Error('practice_complete');ex.sent=true;}
  enState().practiceProgress=null;
  effect(()=>{const r=run;if(!r||!valid(r))return;window.FlowEnglishMediaPractice?.saveVideoProgress?.(ex,q.clips[0].end,r.host,r.owner);selectLine(r);const next=active(exNow());if(next){dispatch('continue');if(!answerInput(r.node).disabled)answerInput(r.node).focus({preventScroll:true});}});render();return true;
 }
 return true;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run){endWordPreview(run);clearTimeout(run.next);run.media.pause();}});
window.addEventListener('pagehide',stop);window.sorokaEnglishSession?.subscribeInvalidation(stop);
window.FlowEnglishLyricsPractice={owns,screen,action,stop,prepareInput,inputPrepared,cancelPrepared,keepPreparedDuring,tools:{norm,lineMarkup,reviewWords,timedWords,wordRange}};
})();
