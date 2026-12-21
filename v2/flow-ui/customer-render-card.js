import {FlowControl} from './control-base.js?v=c0c7a5b251';
import {motionDisabled,trackMotion} from './feedback.js?v=c0c7a5b251';
import {mapIcon} from '../../../docs/design/component-map/map-icons.js';

/** @typedef {import('../../../supabase/functions/_shared/render-customer-share.ts').CustomerView} CustomerView */
const phases={queued:['В очереди','Рендер начнётся после текущей работы.'],preparing:['Подготовка','Подготавливаем сцену к рендеру.'],rendering:['Рендерится',''],paused:['На паузе','Работа продолжится после возобновления.'],postprocessing:['Обработка результата','Собираем и проверяем готовое видео.'],syncing:['Загрузка в облако','Рендер завершён. Ссылка появится после загрузки.'],ready:['Готово',''],complete:['Готово','Облачная доставка не была включена для этого рендера.'],delivery_failed:['Доставка задерживается','Рендер завершён. Ссылка пока недоступна.'],failed:['Рендер остановлен','Не удалось завершить рендер.'],cancelled:['Рендер отменён','Эта работа была отменена.'],unavailable:['Статус пока недоступен','Попробуй открыть страницу позже.']};
const validNumber=(value,max)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=max?value:null;
const readQueue=value=>Array.isArray(value)?value.slice(0,3).map(item=>{if(!item||typeof item!=='object')return null;const state=item.state==='paused'?'paused':item.state==='queued'?'queued':null;return state?{label:typeof item.label==='string'?safeTitle(item.label).slice(0,80):'',state,percent:validNumber(item.percent,100)}:null;}).filter(Boolean):[];
const projectStates=new Set(['done','rendering','queued','paused','failed','cancelled','preparing','postprocessing','delivering','syncing']);
const readProject=value=>{if(!value||typeof value!=='object')return null;const items=Array.isArray(value.items)?value.items.slice(0,200).map(item=>{if(!item||typeof item!=='object')return null;const state=projectStates.has(item.state)?item.state:'unavailable';return {label:typeof item.label==='string'?safeTitle(item.label).slice(0,80):'Рендер',state,percent:validNumber(item.percent,100),finishedAt:date(item.finishedAt),downloadUrl:state==='done'?httpsUrl(item.downloadUrl):null};}).filter(Boolean):[];const done=validNumber(value.done,200),total=validNumber(value.total,200);return {name:typeof value.name==='string'?safeTitle(value.name).slice(0,40):'Проект',done:done===null?items.filter(item=>item.state==='done').length:Math.trunc(done),total:total===null?items.length:Math.trunc(total),items,folderUrl:httpsUrl(value.folderUrl)};};
const date=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;
const safeTitle=value=>{const text=typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim():'';return !text||/(?:[a-z]:[\\/]|\\\\|\b(?:https?|file):\/\/|\/(?:users|home|opt|tmp)\/)/i.test(text)?'Рендер':text.slice(0,100);};
function httpsUrl(value){try{if(typeof value!=='string')return null;const url=new URL(value),host=url.hostname.toLowerCase().replace(/\.+$/,'');return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.hash&&host.includes('.')&&!host.endsWith('.local')&&!host.endsWith('.localhost')&&host!=='localhost'&&!/^\[/.test(host)&&!/^\d+(?:\.\d+){3}$/.test(host)?url.href:null;}catch{return null;}}
/** Client-side shape check, not authentication or a cloud receipt verifier.
 * Only the public CustomerView projection belongs here. Do not pass a raw job.
 */
export function readCustomerView(value){
 if(!value||typeof value!=='object')return {availability:'unavailable'};
 if(value.availability!=='available')return {availability:['revoked','expired'].includes(value.availability)?value.availability:'unavailable'};
 const input=value.render;if(!input||input.version!==1||!Object.hasOwn(phases,input.phase))return {availability:'unavailable'};
 const queue=readQueue(input.queue),queued=validNumber(input.queued,99);
 const preview=httpsUrl(input.preview);
 const frame=preview && new URL(preview).origin===location.origin && /^\/functions\/v1\/soroka-app\/render-frame\/[a-f0-9-]{36}\/image\.jpg$/.test(new URL(preview).pathname)?preview:null;
 const r={...(frame?{preview:frame}:{}),version:1,title:safeTitle(input.title),phase:input.phase,percent:validNumber(input.percent,100),etaSeconds:validNumber(input.etaSeconds,604800),framesDone:validNumber(input.framesDone,1e8),framesTotal:validNumber(input.framesTotal,1e8),observedAt:date(input.observedAt),stale:input.stale!==false,finishedAt:date(input.finishedAt),downloadUrl:null,queued:queued===null?queue.filter(item=>item.state==='queued').length:Math.trunc(queued),queue,project:readProject(input.project)};
 if(r.phase==='ready'){r.downloadUrl=httpsUrl(input.downloadUrl);if(!r.downloadUrl){r.phase='syncing';r.percent=null;}else r.percent=100;}
 if(!['rendering','paused','ready','complete'].includes(r.phase))r.percent=null;
 if(r.phase!=='rendering'||r.stale)r.etaSeconds=null;
 return {availability:'available',render:r};
}
const eta=seconds=>{if(seconds<60)return 'меньше минуты';const minutes=Math.ceil(seconds/60);return minutes<60?`${minutes} мин`:`${Math.floor(minutes/60)} ч${minutes%60?` ${minutes%60} мин`:''}`;};
const timestamp=value=>value?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(value)):'';
const sheet=new CSSStyleSheet();
sheet.replaceSync(`
:host{display:block;min-width:0;color:var(--fu-text);font:15px/1.5 var(--fu-font)}
*,*::before,*::after{box-sizing:border-box}
.card{position:relative;min-width:0;padding:18px;border-radius:24px;background:var(--fu-surface);box-shadow:inset 0 1px color-mix(in srgb,var(--fu-text) 14%,transparent);overflow:hidden}
.head,.progress-copy,.phead{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0}
.eyebrow,.when{font:500 11px/1.4 var(--fu-font);color:var(--fu-muted);overflow-wrap:anywhere}
.when{flex:none}.statusrow{display:flex;align-items:center;gap:7px;margin:14px 0 6px;color:var(--fu-accent)}
.statusrow svg{display:none}.phase{display:flex;align-items:center;gap:7px;font:600 10px/1.4 var(--fu-font);letter-spacing:.07em;text-transform:uppercase}
.phase:before{content:'';width:6px;height:6px;flex:none;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}
.card[data-phase=rendering] .phase:before{animation:live 2.4s ease-in-out infinite}
.title{margin:0;font:600 20px/1.28 var(--fu-font);letter-spacing:-.025em;overflow-wrap:anywhere}
.job-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:14px}
.percent{padding-top:3px;font:600 24px/1.1 var(--fu-font);letter-spacing:-.03em;color:var(--fu-accent);font-variant-numeric:tabular-nums}
.percent span{font:inherit}.progress{margin-top:12px}.progress-copy{margin-top:6px}
.estimate,.frame-count,.message{margin:0;color:var(--fu-muted);font:400 12px/1.55 var(--fu-font);overflow-wrap:anywhere}
.message:not(:empty){margin-top:10px}
.column{position:relative;height:22px;border:1px solid var(--fu-line);border-radius:8px;overflow:hidden;background:linear-gradient(0deg,transparent 21%,var(--fu-bg) 21% 77%,transparent 77%),repeating-linear-gradient(90deg,transparent 0 3px,var(--fu-line) 3px 7px,transparent 7px 12px)}
.light{position:absolute;inset:0 auto 0 0;width:var(--progress,0%);border-right:1px solid var(--fu-accent);background:color-mix(in srgb,var(--fu-accent) 22%,transparent);transition:width .55s cubic-bezier(.2,.8,.2,1)}
.column[data-unknown=true] .light{width:34%;border:0;animation:sweep 1.5s ease-in-out infinite}
.download,.folder{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;margin-top:14px;padding:9px 12px;border:1px solid color-mix(in srgb,var(--fu-accent) 32%,var(--fu-line));border-radius:14px;background:color-mix(in srgb,var(--fu-accent) 12%,transparent);color:var(--fu-accent);font:600 12px/1.35 var(--fu-font);text-decoration:none;text-align:center}
.download svg,.folder svg{width:17px;height:17px;flex:none}
a:focus-visible{outline:2px solid var(--fu-accent);outline-offset:3px}
.card[data-stale=true] .statusrow,.card[data-phase=queued] .statusrow,.card[data-phase=paused] .statusrow,.card[data-phase=cancelled] .statusrow{color:var(--fu-muted)}
.card[data-phase=failed] .statusrow,.card[data-phase=delivery_failed] .statusrow{color:var(--fu-danger)}.card[data-stale=true] .light{opacity:.45;animation:none}
.frame-preview{display:block;width:100%;max-height:270px;object-fit:contain;background:#12131a;border-radius:12px;margin:12px 0}.frame-preview[hidden]{display:none}
.queue,.project{margin-top:16px;padding-top:14px;border-top:1px solid var(--fu-line);color:var(--fu-muted);font:500 12px/1.4 var(--fu-font)}
.queue summary{display:flex;justify-content:space-between;gap:8px;min-height:30px;cursor:pointer}
.phead{margin-bottom:8px}.pname{font-size:14px;color:var(--fu-text);font-weight:650}.pcount,.qcount{color:var(--fu-accent);font-variant-numeric:tabular-nums}
.psegments{display:flex;gap:4px;margin:0 0 10px}.psegments span{flex:1;height:4px;border-radius:99px;background:var(--fu-line)}
.psegments [data-state=done]{background:var(--fu-accent)}.psegments [data-state=rendering]{background:color-mix(in srgb,var(--fu-accent) 50%,var(--fu-line))}
.psegments [data-state=failed],.psegments [data-state=cancelled]{background:var(--fu-danger)}
.prow,.qrow{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--fu-line)}
.plabel,.qn{flex:1;min-width:0;color:var(--fu-text);overflow-wrap:anywhere}.pstate,.qp{flex:none;color:var(--fu-muted);font-size:11px}.qindex{font-size:10px}
a.pstate{display:grid;align-items:center;min-height:44px;color:var(--fu-accent);text-underline-offset:3px}
.psection{margin:14px 0 0;font:600 12px/1.4 var(--fu-font);color:var(--fu-text)}.ready-mark{display:none}
[hidden]{display:none!important}
@keyframes live{50%{opacity:.5}}@keyframes sweep{0%{transform:translateX(-120%)}100%{transform:translateX(320%)}}
@media(max-width:350px){.card{padding:14px}.title{font-size:18px}.prow{gap:7px}.pstate{font-size:10px}.when{font-size:10px}}
@media(prefers-reduced-motion:reduce){.light,.phase:before{animation:none!important;transition:none}}
`);
export class FlowCustomerRenderCard extends FlowControl{
 constructor(){super();this.shadowRoot.adoptedStyleSheets=[...this.shadowRoot.adoptedStyleSheets,sheet];this._model={availability:'unavailable'};}
 set model(value){this._model=readCustomerView(value);if(this.isConnected)this.render();}
 get model(){return structuredClone(this._model);}
 feedbackTarget(){return this.shadowRoot.querySelector('.card');}
 connectedCallback(){this.render();}
 render(){
  if(!this._root){this.shadowRoot.innerHTML=`<article class="card"><div class="head"><span class="eyebrow"></span><time class="when"></time></div><div class="statusrow">${mapIcon('render')}<span class="phase"></span></div><div class="job-head"><h1 class="title"></h1><strong class="percent"></strong></div><img class="frame-preview" hidden alt="Кадр рендера" referrerpolicy="no-referrer"><div class="ready-mark" hidden><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="m14 24 7 7 14-15"/></svg></div><div class="progress"><div class="column"><span class="light"></span></div><div class="progress-copy"><span class="frame-count"></span><p class="estimate"></p></div></div><p class="copy message" role="status" aria-live="polite" aria-atomic="true"></p><a class="download" hidden referrerpolicy="no-referrer" rel="noopener noreferrer" target="_blank"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg><span>Скачать результат</span></a><details class="queue" open hidden><summary><span>Очередь</span><span class="qcount"></span></summary><div class="queue-rows"></div></details><section class="project" hidden><div class="phead"><span class="pname">Готово</span><span class="pcount"></span></div><div class="psegments"></div><div class="presults"></div><a class="folder" hidden referrerpolicy="no-referrer" rel="noopener noreferrer" target="_blank"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg><span></span></a></section></article>`;this._root=this.shadowRoot.querySelector('.card');}
  const $=selector=>this.shadowRoot.querySelector(selector),view=this._model,r=view.availability==='available'?view.render:null,phase=r?.phase||'unavailable',prior=this._percent,current=r?.percent??null,from=Number.parseFloat(getComputedStyle($('.light')).width)||0;
  this._motion?.cancel();this._motion=null;this._percent=current;this._root.dataset.phase=phase;this._root.dataset.stale=String(!!r?.stale&&phase!=='ready');this._root.classList.toggle('unavailable',!r);this._root.style.setProperty('--progress',`${current??50}%`);
  const project=r?.project,projectName=project?.name||'';
  const grouped=project?.total>1;
  const image=$('.frame-preview');
  if(r?.preview){
   if(image.getAttribute('src')!==r.preview){image.hidden=true;image.onload=()=>{image.hidden=false;};image.onerror=()=>{image.hidden=true;};image.src=r.preview;}
  }else{image.onload=image.onerror=null;image.removeAttribute('src');image.hidden=true;}
  $('.eyebrow').textContent=grouped?'Очередь рендера':'';
  $('.phase').textContent=grouped?`Готово ${project.done} из ${project.total}`:r?phases[phase][0]:'Рендер';$('.title').textContent=r?(grouped?projectName:r.title):view.availability==='revoked'?'Доступ закрыт':view.availability==='expired'?'Срок доступа истёк':'Статус недоступен';
  $('.progress').hidden=!r||grouped||!['preparing','rendering','paused','postprocessing','ready','complete'].includes(phase);
  $('.percent').hidden=grouped||current===null;
  $('.frame-count').textContent=r?.framesTotal&&r.framesDone!==null?`готово ${r.framesDone} из ${r.framesTotal}`:'';$('.column').dataset.unknown=String(current===null);$('.light').style.width=current===null?'':`${current}%`;
  const progress=$('.column');progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Прогресс рендера');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');if(current===null)progress.removeAttribute('aria-valuenow');else progress.setAttribute('aria-valuenow',String(current));
  $('.percent').replaceChildren(document.createTextNode(current===null?'—':String(Math.round(current))));if(current!==null){const unit=document.createElement('span');unit.textContent='%';$('.percent').append(unit);}
  $('.estimate').replaceChildren();if(r?.etaSeconds!==null&&r?.etaSeconds!==undefined){$('.estimate').append(document.createTextNode('Осталось ≈ '));const strong=document.createElement('strong');strong.textContent=eta(r.etaSeconds);$('.estimate').append(strong);}else if(r&&['rendering','paused'].includes(phase))$('.estimate').textContent=r.stale?'Последний известный прогресс':phase==='paused'?'Оценка времени появится после возобновления':'Оцениваем оставшееся время';
  $('.message').textContent=!r?view.availability==='revoked'?'Владелец закрыл доступ к этой работе.':view.availability==='expired'?'Попроси владельца прислать новую ссылку.':'Попробуй открыть страницу позже.':r.stale&&phase!=='ready'?'Данные не обновляются. Показываем последний полученный статус.':phases[phase][1];$('.message').hidden=Boolean(grouped)||!$('.message').textContent;
  $('.ready-mark').hidden=grouped||phase!=='ready';const link=$('.download'),url=project?.total>1&&(project.folderUrl||project.items.some(item=>item.downloadUrl===r?.downloadUrl))?null:r?.downloadUrl,restoreFocus=this.shadowRoot.activeElement===link;if(url){link.href=url;link.hidden=false;}else{link.removeAttribute('href');link.hidden=true;if(restoreFocus){$('.title').tabIndex=-1;$('.title').focus({preventScroll:true});}}
  const stamp=r?(['ready','complete'].includes(phase)&&!grouped?r.finishedAt:r.observedAt):null;$('.when').textContent=stamp?`${['ready','complete'].includes(phase)&&!grouped?'Завершено':'Обновлено'} ${timestamp(stamp)}`:'';
  const queue=Array.isArray(r?.queue)?r.queue:[],queued=r?.queued??0,queueTotal=queued+queue.filter(item=>item.state==='paused').length;
  $('.queue').hidden=!queue.length||project?.total>1;
  if(queue.length){
   $('.qcount').textContent=String(queueTotal);
   const box=$('.queue-rows');box.replaceChildren();
   for(let index=0;index<queue.length;index++){const item=queue[index],line=document.createElement('div'),order=document.createElement('span'),name=document.createElement('span'),state=document.createElement('span');line.className='qrow';order.className='qindex';name.className='qn';state.className='qp';order.textContent=String(index+1);name.textContent=item.label||(item.state==='paused'?'На паузе':'В очереди');state.textContent=(item.state==='paused'?'пауза':'в очереди')+(item.percent===null?'':` · ${Math.round(item.percent)}%`);line.append(order,name,state);box.append(line);}
   if(queueTotal>queue.length){const line=document.createElement('div'),name=document.createElement('span');line.className='qrow';name.className='qn';name.textContent=`+ ещё ${queueTotal-queue.length}`;line.append(name);box.append(line);}
  }
  $('.project').hidden=!grouped;
  if(project){
   $('.pname').textContent=project.name;
   $('.pcount').textContent=`${project.done} из ${project.total}`;
   const segments=$('.psegments');segments.replaceChildren();
   for(const item of project.items){const bar=document.createElement('span');bar.dataset.state=item.state;segments.append(bar);}
   const results=project.items,box=$('.presults');box.replaceChildren();
   if(results.length){
    const states={done:'Готово',rendering:'Рендер',queued:'В очереди',paused:'На паузе',failed:'Ошибка',cancelled:'Отменён',
      preparing:'Подготовка',postprocessing:'Обработка',delivering:'Доставка',syncing:'Синхронизация'};
    const running=results.filter(item=>!['done','failed','cancelled','unavailable'].includes(item.state)),history=results.filter(item=>!running.includes(item));
    for(const [name,section] of [['В процессе',running],['Готовые рендеры',history]]){
     if(!section.length)continue;
     const heading=document.createElement('h2');heading.className='psection';heading.textContent=name;box.append(heading);
     for(const item of section){
     const line=document.createElement('div'),label=document.createElement('span'),state=document.createElement('span');
     line.className='prow';label.className='plabel';state.className='pstate';label.textContent=item.label;
     const pct=item.state==='done'?100:item.percent;
     state.textContent=(states[item.state]||'Статус неизвестен')+(pct===null?'':` · ${Math.round(pct)}%`);
     line.append(label,state);
     if(item.downloadUrl&&!project.folderUrl){
      const link=document.createElement('a');link.className='pstate';link.textContent='Скачать';link.href=item.downloadUrl;
      link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
      link.setAttribute('aria-label','Скачать '+item.label);line.append(link);
     }
     box.append(line);
     }
    }
   }
   else{const line=document.createElement('div');line.className='prow';line.textContent='Пока нет готовых файлов.';box.append(line);}
   const folder=$('.folder');
   if(project.folderUrl){folder.href=project.folderUrl;folder.querySelector('span').textContent=`Общая папка ${project.name}`;folder.hidden=false;}
   else{folder.removeAttribute('href');folder.hidden=true;}
  }
  if(prior!==undefined&&current!==null&&prior!==null&&prior!==current&&phase==='rendering'&&!r.stale&&!document.hidden&&!motionDisabled()){const to=$('.light').getBoundingClientRect().width;this._motion=trackMotion($('.light').animate([{width:from+'px'},{width:to+'px'}],{duration:680,easing:'cubic-bezier(.4,0,.2,1)'}));}
 }
 disconnectedCallback(){this._motion?.cancel();this._motion=null;super.disconnectedCallback();}
}
if(!customElements.get('flow-customer-render-card'))customElements.define('flow-customer-render-card',FlowCustomerRenderCard);
