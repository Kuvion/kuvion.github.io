/* =====================================================================
   Kuvion Admin · admin.js — вся логика панели в одном файле.
   Сборка: ядро -> демо-данные -> демо-бэкенд -> разделы (вьюхи).
   Дизайн и токены — из общего CSS сайта (assets/kuvion-common.css),
   слой панели — assets/admin.css. Собрано scripts/build_admin_v2.py.
   ===================================================================== */

/* =================================================================
   из admin-core.js
   ================================================================= */
/* =====================================================================
   Kuvion Admin · ядро
   Два режима работы (кнопка внизу сайдбара):
     demo — панель работает на локальной демо-базе (localStorage браузера);
     live — все запросы уходят на боевой бэкенд (fetch /api/admin/*).
   Список эндпоинтов один (ROUTES) — он же рисуется в разделе «API-контракт».
   ===================================================================== */
'use strict';

const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now=()=>Math.floor(Date.now()/1000);
const DEMO_TODAY=new Date('2026-11-26T12:00:00');           /* якорь «сегодня» демо */
const CDN='https://z-cdn.chatglm.cn/image-search-mcp/images-ppt/';
const MONTHS_RU=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];

/* ---------- конфиг (localStorage) ---------- */
const CFG_KEY='kuvion_admin_cfg_v1';
let CFG={mode:'demo',base:'',token:'',admin:'danil',role:'owner'};
try{Object.assign(CFG,JSON.parse(localStorage.getItem(CFG_KEY)||'{}'))}catch(e){}
function cfgSave(){localStorage.setItem(CFG_KEY,JSON.stringify(CFG))}
const SESSION_KEY='kuvion_admin_session_v1';
let SESSION=null;
try{SESSION=JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null')}catch(e){}
if(SESSION&&SESSION.role){CFG.role=SESSION.role;CFG.admin=SESSION.admin}
function sessionSave(){sessionStorage.setItem(SESSION_KEY,JSON.stringify(SESSION))}
let SITE_URL='https://kuvion.app';

/* ---------- роли и права ---------- */
const ROLE_RU_CORE={owner:'владелец',moderator:'модератор'};
const ROLE_TABS={
  owner:['*'],
  moderator:['dash','users','catalog','manga','people','colls','comments','reports','schedule','audit'],
};
function can(tab){
  const r=CFG.role||'owner';
  const tabs=ROLE_TABS[r]||ROLE_TABS.owner;
  return tabs[0]==='*'||tabs.includes(tab);
}
function isOwner(){return (CFG.role||'owner')==='owner'}

/* ---------- утилиты ---------- */
function fmtDate(ts){if(!ts)return '—';const d=new Date(ts*1000);return d.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'2-digit'})}
function fmtTime(ts){if(!ts)return '—';const d=new Date(ts*1000);return d.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'})+' '+d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}
function fmtRub(n){return (n||0).toLocaleString('ru-RU')+' ₽'}
function fmtNum(n){return (n||0).toLocaleString('ru-RU')}
function plural(n,a,b,c){const m=n%100,k=n%10;return n+' '+(m>=11&&m<=14?c:k===1?a:k>=2&&k<=4?b:c)}
function toast(msg,isErr){
  const t=document.createElement('div');t.className='toast'+(isErr?' err':'');t.textContent=msg;
  $('#toasts').appendChild(t);setTimeout(()=>{t.style.opacity='0';t.style.transition='.3s';setTimeout(()=>t.remove(),320)},3400);
}
async function copyText(txt,okMsg){
  try{await navigator.clipboard.writeText(txt);toast(okMsg||'Скопировано')}
  catch(e){
    const ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();
    try{document.execCommand('copy');toast(okMsg||'Скопировано')}catch(e2){toast('Не удалось скопировать',true)}
    ta.remove();
  }
}
function hashColor(s){let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;const a=h%360;return `hsl(${a},20%,24%)`}
function avatarHtml(name,size){
  const ini=String(name||'?').trim().split(/[\s_]+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
  return `<div class="ava" style="background:${hashColor(String(name))};${size?`width:${size}px;height:${size}px;font-size:${Math.round(size*.36)}px`:''}">${esc(ini)}</div>`;
}
/* ---------- иконки: один набор, штрих 1.5 ---------- */
const ICONS={"plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>", "code": "<polyline points=\"16 18 22 12 16 6\"/><polyline points=\"8 6 2 12 8 18\"/>", "copy": "<rect x=\"9\" y=\"9\" width=\"13\" height=\"13\" rx=\"2\"/><path d=\"M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1\"/>", "edit": "<path d=\"M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z\"/><path d=\"m15 5 4 4\"/>", "trash": "<path d=\"M3 6h18\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>", "refresh": "<path d=\"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/>", "eye": "<path d=\"M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "eye-off": "<path d=\"M9.88 9.88a3 3 0 1 0 4.24 4.24\"/><path d=\"M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68\"/><path d=\"M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61\"/><path d=\"m2 2 20 20\"/>", "pin": "<path d=\"M12 17v5\"/><path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\"/>", "pin-off": "<path d=\"M12 17v5\"/><path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\"/><path d=\"m2 2 20 20\"/>", "x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>", "chevron-right": "<path d=\"m9 18 6-6-6-6\"/>", "play": "<polygon points=\"6 3 20 12 6 21 6 3\"/>", "pause": "<rect x=\"14\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\"/><rect x=\"6\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\"/>", "stop": "<rect x=\"5\" y=\"5\" width=\"14\" height=\"14\" rx=\"2\"/>", "alert": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/>", "message": "<path d=\"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z\"/>", "card": "<rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\"/><line x1=\"2\" x2=\"22\" y1=\"10\" y2=\"10\"/>", "wrench": "<path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z\"/>", "ban": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m4.9 4.9 14.2 14.2\"/>", "thumb": "<path d=\"M7 10v12\"/><path d=\"M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z\"/>", "film": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M7 3v18\"/><path d=\"M3 7.5h4\"/><path d=\"M3 12h18\"/><path d=\"M3 16.5h4\"/><path d=\"M17 3v18\"/><path d=\"M17 7.5h4\"/><path d=\"M17 16.5h4\"/>", "megaphone": "<path d=\"m3 11 18-5v12L3 14v-3z\"/><path d=\"M11.6 16.8a3 3 0 1 1-5.8-1.6\"/>", "bug": "<path d=\"m8 2 1.88 1.88\"/><path d=\"M14.12 3.88 16 2\"/><path d=\"M9 7.13v-1a3.003 3.003 0 1 1 6 0v1\"/><path d=\"M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6\"/><path d=\"M12 20v-9\"/><path d=\"M6.53 9C4.6 8.8 3 7.1 3 5\"/><path d=\"M6 13H2\"/><path d=\"M3 21c0-2.1 1.7-3.9 3.8-4\"/><path d=\"M20.97 5c0 2.1-1.6 3.8-3.5 4\"/><path d=\"M22 13h-4\"/><path d=\"M17.2 17c2.1.1 3.8 1.9 3.8 4\"/>", "help": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3\"/><path d=\"M12 17h.01\"/>", "info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>", "zap": "<path d=\"M13 2 3 14h9l-1 8 10-12h-9l1-8z\"/>", "settings": "<line x1=\"4\" y1=\"21\" x2=\"4\" y2=\"14\"/><line x1=\"4\" y1=\"10\" x2=\"4\" y2=\"3\"/><line x1=\"12\" y1=\"21\" x2=\"12\" y2=\"12\"/><line x1=\"12\" y1=\"8\" x2=\"12\" y2=\"3\"/><line x1=\"20\" y1=\"21\" x2=\"20\" y2=\"16\"/><line x1=\"20\" y1=\"12\" x2=\"20\" y2=\"3\"/><line x1=\"1\" y1=\"14\" x2=\"7\" y2=\"14\"/><line x1=\"9\" y1=\"8\" x2=\"15\" y2=\"8\"/><line x1=\"17\" y1=\"16\" x2=\"23\" y2=\"16\"/>", "star": "<path d=\"M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 7.7l5.4-.8z\"/>", "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><polyline points=\"12 6 12 12 16 14\"/>", "library": "<path d=\"m16 6 4 14\"/><path d=\"M12 6v14\"/><path d=\"M8 8v12\"/><path d=\"M4 4v16\"/>"};
function ic(n,s){s=s||16;return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]||''}</svg>`}
function chip(txt,cls){return `<span class="chip ${cls||'mut'}">${esc(txt)}</span>`}
function idTag(label,val){return val?`<span class="idtag" onclick="copyText('${esc(val)}','Скопировано: ${esc(label)}')" title="${esc(label)}: ${esc(val)} — клик, чтобы копировать">${esc(label)} ${esc(val)}</span>`:''}

/* ---------- модалки ---------- */
let _modalDown=null;
function openModal(html,cls){
  const root=$('#modalRoot');
  root.innerHTML='';                                   /* одна модалка за раз */
  const w=document.createElement('div');w.className='modal-wrap'+(/\bslim\b/.test(cls||'')?' center':'');
  w.innerHTML=`<div class="modal-box ${cls||''}">${html}</div>`;
  w.addEventListener('mousedown',e=>{_modalDown=e.target});
  w.addEventListener('click',e=>{if(e.target===w&&_modalDown===w)closeModal()});
  root.appendChild(w);
  document.body.style.overflow='hidden';
  return w;
}
function closeModal(){const r=$('#modalRoot');if(r.lastElementChild)r.lastElementChild.remove();if(!r.children.length)document.body.style.overflow=''}
function closeAllModals(){$('#modalRoot').innerHTML='';document.body.style.overflow=''}
function confirmBox(title,text,okLabel,danger){
  return new Promise(ok=>{
    const w=openModal(`
      <div class="modal-h"><h3>${esc(title)}</h3></div>
      <p style="font-size:13.5px;color:var(--text-2);line-height:1.6;margin:6px 0 18px">${text}</p>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn" onclick="closeModal()">Отмена</button>
        <button class="btn ${danger?'danger':'primary'}" id="cfOk">${esc(okLabel||'Подтвердить')}</button>
      </div>`,'slim');
    w.querySelector('#cfOk').onclick=()=>{closeModal();ok(true)};
  });
}
function showSecret(title,value,note){
  openModal(`
    <div class="modal-h"><h3>Одноразовый секрет</h3></div>
    <p style="font-size:13px;color:var(--text-2);margin:4px 0 12px">${esc(title)}</p>
    <pre style="user-select:all;font-size:16px;text-align:center;color:var(--text)">${esc(value)}</pre>
    <div style="display:flex;gap:8px;margin-top:14px">
      <button class="btn primary" onclick='copyText(${JSON.stringify(value)},"Секрет скопирован")'>${ic('copy',14)} Копировать</button>
      <button class="btn" onclick="closeModal()">Закрыть</button>
    </div>
    <p class="hint">Показывается один раз — скопируй сейчас. ${esc(note||'')}</p>`,'slim');
}
function showJson(obj,title){
  openModal(`
    <div class="modal-h"><h3>${esc(title||'Raw JSON Inspector')}</h3><button class="btn sm" onclick="closeModal()">Закрыть</button></div>
    <pre>${esc(JSON.stringify(obj,null,2))}</pre>`,'wide');
}

/* =====================================================================
   РОУТЫ API — единственный источник правды.
   Каждая запись: [метод, путь, описание, {параметры}, пример ответа]
   Путь с «:id» — подставляется реальный идентификатор.
   ===================================================================== */
const ROUTES={
  'Авторизация':[
    ['POST','/api/admin/login','вход: логин и пароль аккаунта админа',{login:'строка',password:'строка'},'{"token":"adm_…","admin":"danil","role":"owner"}'],
    ['POST','/api/admin/logout','завершить сессию по токену',{},'{"ok":true}'],
  ],
  'Обзор':[
    ['GET','/api/admin/overview','плитки, графики, сборщик, квоты ключей и лента обзора',{},'{users:1284,titles:186,builder:{state:"idle"},usage:{api1:{…}}}'],
  ],
  'Пользователи':[
    ['GET','/api/admin/users','список: query, role, status, plus, page, page_size',{},'{items:[…],total:1284,page:1}'],
    ['GET','/api/admin/users/:id','карточка пользователя + сессии + статистика',{},'{user:{…},sessions:[…],stats:{…}}'],
    ['POST','/api/admin/users/:id/ban','бан с причиной и сроком',{reason:'строка',days:'число|0=навсегда'},'{"ok":true}'],
    ['POST','/api/admin/users/:id/unban','снять бан',{},'{"ok":true}'],
    ['POST','/api/admin/users/:id/role','смена роли: user | moderator | owner',{role:'строка'},'{"ok":true}'],
    ['POST','/api/admin/users/:id/logout-all','завершить все сессии пользователя',{},'{"killed":3}'],
    ['POST','/api/admin/users/:id/reset-password','сброс пароля → временный (одноразовый)',{},'{"temp_password":"Kv-XXXXXX"}'],
    ['POST','/api/admin/users/:id/plus','выдать Kuvion+ на срок',{plan:'month|q|year',months:'число'},'{"ok":true}'],
    ['POST','/api/admin/users/:id/plus/off','отключить Kuvion+ вручную',{},'{"ok":true}'],
    ['POST','/api/admin/users/:id/clear-history','очистить историю просмотров',{},'{"ok":true}'],
    ['GET','/api/admin/users/:id/export','выгрузка данных пользователя (JSON)',{},'{…данные…}'],
    ['DELETE','/api/admin/users/:id','удалить аккаунт и данные',{},'{"ok":true}'],
  ],
  'Каталог':[
    ['GET','/api/admin/catalog/list','фильтр: query, type, year_from, year_to, no_poster, no_desc, no_kp, page, page_size',{},'{items:[…],total:186}'],
    ['GET','/api/admin/catalog/item','один тайтл (id / kp-id / слаг) — без выгрузки каталога',{id:'t12'},'{item:{…}}'],
    ['POST','/api/admin/catalog/create','создать тайтл',{title:'…',year:2024,type:'movie'},'{"id":"t187"}'],
    ['POST','/api/admin/catalog/update','обновить поля тайтла (в т.ч. castIds, kodikId)',{id:'t12',fields:'{…}'},'{"ok":true}'],
    ['POST','/api/admin/catalog/delete','удалить по ids[] или фильтру',{ids:['t12']},'{"deleted":1}'],
    ['POST','/api/admin/catalog/recheck','пересканировать источники тайтла',{id:'t12'},'{"ok":true}'],
  ],
  'Манга':[
    ['GET','/api/admin/manga/list','фильтр: query, status, plus, page, page_size',{},'{items:[…],total:24}'],
    ['GET','/api/admin/manga/item','одна манга (id) — без выгрузки списка',{id:'m3'},'{item:{…}}'],
    ['POST','/api/admin/manga/create','добавить мангу',{title:'…',author:'…',chapters:139},'{"id":"m25"}'],
    ['POST','/api/admin/manga/update','обновить поля',{id:'m3',fields:'{…}'},'{"ok":true}'],
    ['POST','/api/admin/manga/delete','удалить мангу',{ids:['m3']},'{"deleted":1}'],
  ],
  'Персоны':[
    ['GET','/api/admin/people/list','фильтр: query, role, page, page_size',{},'{items:[…],total:42}'],
    ['GET','/api/admin/people/item','одна персона (id) — без выгрузки списка',{id:'p3'},'{item:{…}}'],
    ['POST','/api/admin/people/create','создать персону',{name:'…',role:'seiyuu'},'{"id":"p43"}'],
    ['POST','/api/admin/people/update','обновить персону',{id:'p7',fields:'{…}'},'{"ok":true}'],
    ['POST','/api/admin/people/delete','удалить персону',{id:'p7'},'{"deleted":1}'],
  ],
  'Подборки':[
    ['GET','/api/admin/collections/list','фильтр: query, status, page',{},'{items:[…],total:57}'],
    ['POST','/api/admin/collections/:id/pin','закрепить на главной',{},'{"ok":true}'],
    ['POST','/api/admin/collections/:id/unpin','снять закрепление',{},'{"ok":true}'],
    ['POST','/api/admin/collections/:id/hide','скрыть из каталога',{},'{"ok":true}'],
    ['POST','/api/admin/collections/:id/unhide','вернуть в каталог',{},'{"ok":true}'],
    ['POST','/api/admin/collections/:id/delete','удалить подборку',{},'{"ok":true}'],
  ],
  'Комментарии':[
    ['GET','/api/admin/comments/list','фильтр: query, filter(active|reported|deleted), target, page',{},'{items:[…],total:812}'],
    ['POST','/api/admin/comments/:id/delete','скрыть комментарий',{},'{"ok":true}'],
    ['POST','/api/admin/comments/:id/restore','восстановить комментарий',{},'{"ok":true}'],
    ['POST','/api/admin/comments/:id/ban-author','бан автора комментария',{reason:'строка'},'{"ok":true}'],
  ],
  'Жалобы':[
    ['GET','/api/admin/reports','список: status=open|fixed|dismissed',{},'{items:[…],open:4}'],
    ['POST','/api/admin/reports/:id/fix','отметить исправленной',{},'{"ok":true}'],
    ['POST','/api/admin/reports/:id/dismiss','отклонить',{},'{"ok":true}'],
    ['POST','/api/admin/reports/bulk','действие по всем открытым: dismiss | delete',{action:'dismiss'},'{"done":4}'],
  ],
  'Уведомления':[
    ['GET','/api/admin/notifications/history','история рассылок',{},'{items:[…]}'],
    ['POST','/api/admin/notifications/send','рассылка: title, text, audience, kind',{title:'…',text:'…'},'{"delivered":1284}'],
    ['POST','/api/admin/notifications/auto','авто-уведомления (флаги)',{auto_series:true,auto_reply:true,auto_plus:true},'{"ok":true}'],
  ],
  'Kuvion+':[
    ['GET','/api/admin/plus/subscriptions','активные подписки: query, page',{},'{items:[…],total:212}'],
    ['POST','/api/admin/plus/plans','цены тарифов',{month:299,q:807,year:2388},'{"ok":true}'],
    ['POST','/api/admin/plus/codes','выпустить промо-код → текст один раз',{plan:'month',uses:1,note:'…'},'{"code":"KUVION-…"}'],
    ['POST','/api/admin/plus/codes/:id/revoke','отозвать промо-код',{},'{"ok":true}'],
    ['GET','/api/admin/plus/transactions','транзакции: page',{},'{items:[…],total:934}'],
    ['POST','/api/admin/plus/subscriptions/:id/extend','продлить подписку на N месяцев',{months:1},'{"ok":true}'],
    ['POST','/api/admin/plus/subscriptions/:id/cancel','отменить продление (до конца периода)',{},'{"ok":true}'],
  ],
  'Расписание':[
    ['GET','/api/admin/schedule','сетка недели + список тайтлов для выбора',{},'{items:[{dow,time,title_id,season,episode},…],titles:[{id,title,orig,type},…]}'],
    ['POST','/api/admin/schedule/create','добавить выпуск',{title_id:'aot',season:4,episode:25,dow:4,time:'19:00'},'{"id":"s25"}'],
    ['POST','/api/admin/schedule/:id/delete','удалить выпуск',{},'{"ok":true}'],
  ],
  'Сборщик':[
    ['GET','/api/admin/builder/status','состояние, статистика прогона и журнал',{},'{state:"running",phase_text:"…",logs:[…]}'],
    ['POST','/api/admin/builder/start','запустить сбор',{source:'top250_films',params:'{from_year,to_year,type,slug,urls,auto_resume}'},'{state:"running"}'],
    ['POST','/api/admin/builder/pause','пауза — прогресс сохраняется',{},'{state:"paused"}'],
    ['POST','/api/admin/builder/resume','продолжить после паузы/лимита',{},'{state:"running"}'],
    ['POST','/api/admin/builder/stop','стоп — очередь сбрасывается',{},'{state:"idle"}'],
    ['POST','/api/admin/builder/auto-resume','автопродолжение при сбросе лимита',{enabled:true},'{state:"paused"}'],
  ],
  'Ключи API':[
    ['GET','/api/admin/keys/status','ключи по пулам + остатки на сегодня',{},'{api1:{site:{keys:[…],total_remaining:967}},…}'],
    ['POST','/api/admin/keys/save','добавить ключи (дописываются, дубли игнорируются)',{kinopoisk_unofficial:'{site:[],builder:[]}',poiskkino:'{…}',tmdb:'строка'},'{"added":3}'],
    ['POST','/api/admin/keys/test','тестовый реальный запрос ключом (тратит квоту)',{api:'api1',pool:'site',index:0},'{ok:true,status:200,latency_ms:184}'],
    ['POST','/api/admin/keys/reset-day','сбросить дневной счётчик ключа',{api:'api1',pool:'site',index:0},'{"ok":true}'],
    ['POST','/api/admin/keys/reset-day-all','сбросить счётчики всех ключей',{},'{"reset":8}'],
    ['POST','/api/admin/keys/remove','удалить ключ из пула',{api:'api1',pool:'site',index:0},'{"removed":"kpu-…","left":1}'],
    ['GET','/api/admin/keys/history','расход по дням (пулы site/builder)',{},'{rows:[{day:"2026-11-25",api:"api1",pool:"site",count:512}]}'],
  ],
  'Админы':[
    ['GET','/api/admin/staff','аккаунты администраторов (маски паролей)',{},'{items:[{login:"danil",role:"owner"}]}'],
    ['POST','/api/admin/staff','создать аккаунт (пароль не задан — выдаётся одноразовый)',{login:'mira',name:'Мира',role:'moderator',password:'опционально'},'{"login":"mira","temp_password":"Kv-XXXXXX"}'],
    ['POST','/api/admin/staff/:login/update','имя и роль (последнего владельца разжаловать нельзя)',{role:'moderator'},'{"ok":true}'],
    ['POST','/api/admin/staff/:login/reset-password','сброс пароля → одноразовый',{},'{"temp_password":"Kv-XXXXXX"}'],
    ['POST','/api/admin/staff/:login/remove','удалить аккаунт админа',{},'{"ok":true}'],
  ],
  'Доступ':[
    ['GET','/api/admin/access/data','режим регистрации, коды, последние входы',{},'{mode:"open",codes:[…],logins:[…]}'],
    ['POST','/api/admin/access/policy','режим: open | codes | closed',{mode:'codes'},'{"ok":true}'],
    ['POST','/api/admin/access/codes','выдать инвайт → текст один раз',{label:'…',custom:'…'},'{"code":"KUV-XXXX"}'],
    ['POST','/api/admin/access/codes/:id/revoke','отозвать инвайт',{},'{"ok":true}'],
  ],
  'Настройки':[
    ['GET','/api/admin/settings','текущие настройки сайта',{},'{site:{…},maintenance:{…},flags:{…},integrations:{…}}'],
    ['POST','/api/admin/settings','сохранить настройки',{site:'{…}',flags:'{…}'},'{"ok":true}'],
  ],
  'Журнал':[
    ['GET','/api/admin/audit','журнал: limit, query',{},'{items:[…]}'],
  ],
  'Бэкапы':[
    ['GET','/api/admin/backups','список бэкапов + политика',{},'{items:[…],auto:"daily"}'],
    ['POST','/api/admin/backups/create','создать бэкап сейчас',{},'{"name":"backup-2026-11-26.zip"}'],
    ['POST','/api/admin/backups/:id/restore','восстановить из бэкапа',{},'{"ok":true}'],
    ['POST','/api/admin/backups/policy','автобэкап: off | daily | weekly',{auto:'daily'},'{"ok":true}'],
  ],
};

/* =====================================================================
   API-слой. В demo — маршрутизация в DemoBackend, в live — fetch.
   ===================================================================== */
const apiState={inflight:0};
async function api(path,method,body){
  if(CFG.mode==='live')return apiLive(path,method,body);
  return apiDemo(path,method,body);
}
async function apiLive(path,method,body){
  let base=(CFG.base||'').replace(/\/+$/,'');
  if(!base){
    /* панель открыта на сайте (kuvion.github.io/admin/) — адрес API берём
       из api-url.json того же источника, как делает сам сайт */
    try{
      const r=await fetch('/api-url.json',{cache:'no-store'});
      const j=r.ok?await r.json():null;
      base=((j&&typeof j.apiUrl==='string'&&j.apiUrl.trim())||'').replace(/\/+$/,'');
    }catch(e){}
  }
  const res=await fetch(base+path,{
    method:method||'GET',
    headers:{'Content-Type':'application/json',...(CFG.token?{'Authorization':'Bearer '+CFG.token}:{})},
    body:body!==undefined?JSON.stringify(body):undefined
  });
  if(res.status===401){doLogout(true);throw new Error('сессия истекла — войди заново')}
  const data=await res.json().catch(()=>({}));
  /* ошибка бэкенда: {error:{message}} (kuvion-api) или {error:'строка'} */
  const msg=(data&&data.error&&data.error.message)||data.error;
  if(!res.ok)throw new Error(msg||('HTTP '+res.status));
  return data;
}
async function apiDemo(path,method,body){
  await new Promise(r=>setTimeout(r,60+Math.random()*120));   /* лёгкая задержка, как сеть */
  if(!DEMO.ready)throw new Error('демо-база не инициализирована');
  return DemoBackend.handle(path,method||'GET',body);
}

/* ---------- аудио-визуальный индикатор загрузки ---------- */
function busy(on){
  apiState.inflight+=on?1:-1;
  document.body.style.cursor=apiState.inflight>0?'progress':'';
}

/* ---------- вход / выход ---------- */
async function doLogin(e){
  e.preventDefault();
  const login=$('#lgLogin').value.trim(),pw=$('#pw').value;
  const msg=$('#loginMsg'),btn=$('#loginBtn');
  if(!login||!pw){msg.textContent='Введи логин и пароль';return}
  btn.disabled=true;btn.textContent='Проверяем…';msg.textContent='';
  try{
    const r=await api('/api/admin/login','POST',{login,password:pw});
    if(r&&r.token){CFG.token=r.token}
    CFG.admin=r.admin||login;CFG.role=r.role||'owner';cfgSave();
    SESSION={ts:now(),admin:CFG.admin,role:CFG.role};
    sessionSave();
    location.href='index.html';
  }catch(err){msg.textContent=err.message||'Неверный логин или пароль'}
  btn.disabled=false;btn.textContent='Войти';
}
function fillAcc(login){
  $('#lgLogin').value=login;$('#pw').value=login;
  $('#loginBtn').focus();
}
function doLogout(silent){
  api('/api/admin/logout','POST',{}).catch(()=>{});
  sessionStorage.removeItem(SESSION_KEY);SESSION=null;
  closeAllModals();
  if(typeof stopBuilderPoll==='function')stopBuilderPoll();
  location.replace('login.html');
}
/* авто-выход после 30 минут бездействия */
let _idleTimer=null;
function resetIdle(){
  if(_idleTimer)clearTimeout(_idleTimer);
  if(!SESSION)return;
  _idleTimer=setTimeout(()=>{if(SESSION){toast('Сессия завершена по таймауту (30 мин)',true);doLogout(true)}},30*60*1000);
}
['click','keydown','mousemove','touchstart'].forEach(ev=>document.addEventListener(ev,resetIdle,{passive:true}));

/* ---------- вкладки ---------- */
const TAB_TITLES={
  dash:['Обзор','Сводка по сайту: пользователи, контент, Kuvion+ и жалобы'],
  users:['Пользователи','Аккаунты, роли, баны и подписки'],
  catalog:['Каталог','Фильмы, сериалы, аниме и мультфильмы'],
  manga:['Манга','Каталог манги и ранний доступ Kuvion+'],
  people:['Персоны','Актёры, сэйю и режиссёры'],
  colls:['Подборки','Модерация пользовательских подборок'],
  comments:['Комментарии','Модерация обсуждений тайтлов, манги и подборок'],
  reports:['Жалобы','Обращения пользователей'],
  notifs:['Рассылка','Уведомления в колокольчике сайта'],
  plus:['Kuvion+','Тарифы, подписки, промо-коды и транзакции'],
  schedule:['Расписание','Выход серий по дням недели'],
  builder:['Сборщик','Автоматическое пополнение каталога из внешних источников'],
  keys:['Ключи API','Лимиты и расход ключей Кинопоиска / PoiskKino / TMDB'],
  access:['Доступ','Регистрация, инвайт-коды, админы, входы'],
  settings:['Настройки','Сайт, разделы, интеграции'],
  audit:['Журнал','Все действия администраторов'],
  backups:['Бэкапы','Снимки базы и восстановление'],
  api:['API-контракт','Список запросов панели — спецификация для бэкенда'],
};
const TAB_LOADERS={
  dash:()=>loadDash(),users:()=>loadUsers(1),catalog:()=>loadCatalog(1),manga:()=>loadManga(1),people:()=>loadPeople(1),
  colls:()=>loadColls(1),comments:()=>loadComments(1),reports:()=>loadReports(),notifs:()=>loadNotifs(),plus:()=>loadPlus(),
  schedule:()=>loadSchedule(),builder:()=>loadBuilder(),keys:()=>loadKeys(),access:()=>{loadAccess();loadStaff()},settings:()=>loadSettingsTab(),audit:()=>loadAudit(),backups:()=>loadBackups(),api:()=>renderApiTab()
};
let currentTab='dash';
function activateTab(name){
  if(!can(name)){toast('Этот раздел доступен только владельцу',true);return}
  if(currentTab==='builder'&&name!=='builder')stopBuilderPoll();
  currentTab=name;
  $$('.snav').forEach(b=>b.classList.toggle('on',b.dataset.tab===name));
  syncNavGroups();closeMenus();
  $$('.tabc').forEach(c=>c.classList.toggle('on',c.id==='tab-'+name));
  const t=TAB_TITLES[name]||[name,''];
  $('#topTitle').textContent=t[0];$('#topSub').textContent=t[1];
  history.replaceState(null,'','#'+name);
  const fn=TAB_LOADERS[name];if(fn)fn();
}
if($('#sideNav'))$('#sideNav').addEventListener('click',e=>{const b=e.target.closest('.snav');if(b)activateTab(b.dataset.tab)});

/* ---------- верхняя навигация: выпадающие группы ---------- */
function closeMenus(){document.querySelectorAll('.tgrp.open').forEach(g=>{g.classList.remove('open');const b=g.querySelector('.tgrp-b');if(b)b.setAttribute('aria-expanded','false')})}
function syncNavGroups(){
  document.querySelectorAll('.tgrp').forEach(g=>{
    const its=[...g.querySelectorAll('.snav')];
    g.style.display=its.some(b=>b.style.display!=='none')?'':'none';
    g.classList.toggle('has-on',its.some(b=>b.classList.contains('on')));
    let n=0;its.forEach(b=>{const c=b.querySelector('.cnt');if(c&&c.classList.contains('show'))n+=parseInt(c.textContent)||0});
    const gc=g.querySelector('.gcnt');if(gc){gc.textContent=n>99?'99+':n;gc.classList.toggle('show',n>0)}
  });
}
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('.tgrp-b');
  if(b){const g=b.parentElement,was=g.classList.contains('open');closeMenus();if(!was){g.classList.add('open');b.setAttribute('aria-expanded','true')}return}
  if(!e.target.closest||!e.target.closest('.tmenu'))closeMenus();
});

/* ---------- командная палитра: Ctrl/⌘ + K ---------- */
let _cmd=null;
function cmdItems(q){
  q=(q||'').trim().toLowerCase();
  const nav=[...document.querySelectorAll('.snav')].filter(b=>b.style.display!=='none').map(b=>{
    const t=TAB_TITLES[b.dataset.tab]||[b.dataset.tab,''];
    return{g:'Разделы',label:t[0],hint:t[1],svg:b.querySelector('svg').outerHTML,run:()=>activateTab(b.dataset.tab)};
  });
  const act=[];
  if(can('catalog'))act.push({g:'Действия',label:'Создать тайтл',hint:'каталог',svg:ic('plus',18),run:()=>openTitleEdit(null)});
  act.push({g:'Действия',label:'Сменить тему',hint:'светлая / тёмная',svg:ic('settings',18),run:()=>toggleTheme()});
  act.push({g:'Действия',label:'Открыть сайт',hint:'в новой вкладке',svg:ic('eye',18),run:()=>window.open(SITE_URL,'_blank')});
  act.push({g:'Действия',label:'Выйти',hint:'завершить сессию',svg:ic('x',18),run:()=>doLogout()});
  return nav.concat(act).filter(i=>!q||(i.label+' '+i.hint).toLowerCase().includes(q));
}
function closeCmd(){if(_cmd){_cmd.w.remove();_cmd=null}}
function openCmd(){
  const app=document.getElementById('app');if(!app||app.classList.contains('hidden')||_cmd)return;
  closeMenus();
  const w=document.createElement('div');w.className='cmd-wrap';
  w.innerHTML='<div class="cmd" role="dialog" aria-label="Поиск и команды"><input id="cmdQ" placeholder="Раздел или действие…" autocomplete="off" spellcheck="false"><div class="cmd-list" id="cmdList"></div><div class="cmd-foot"><span><kbd>↑↓</kbd>выбор</span><span><kbd>Enter</kbd>открыть</span><span><kbd>Esc</kbd>закрыть</span></div></div>';
  document.body.appendChild(w);
  _cmd={w,sel:0,items:[]};
  const q=w.querySelector('#cmdQ'),list=w.querySelector('#cmdList');
  const draw=()=>{
    _cmd.items=cmdItems(q.value);
    if(_cmd.sel>=_cmd.items.length)_cmd.sel=Math.max(0,_cmd.items.length-1);
    let html='',g='';
    _cmd.items.forEach((it,i)=>{
      if(it.g!==g){g=it.g;html+=`<div class="cmd-g">${g}</div>`}
      html+=`<button type="button" class="cmd-i${i===_cmd.sel?' act':''}" data-i="${i}"><span class="ci">${it.svg}</span>${esc(it.label)}<small>${esc(it.hint)}</small></button>`;
    });
    list.innerHTML=html||'<div class="cmd-empty">Ничего не найдено</div>';
    const a=list.querySelector('.act');if(a)a.scrollIntoView({block:'nearest'});
  };
  const run=i=>{const it=_cmd.items[i];closeCmd();if(it)it.run()};
  q.addEventListener('input',()=>{_cmd.sel=0;draw()});
  q.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();_cmd.sel=Math.min(_cmd.items.length-1,_cmd.sel+1);draw()}
    else if(e.key==='ArrowUp'){e.preventDefault();_cmd.sel=Math.max(0,_cmd.sel-1);draw()}
    else if(e.key==='Enter'){e.preventDefault();run(_cmd.sel)}
    else if(e.key==='Escape'){e.preventDefault();closeCmd()}
  });
  list.addEventListener('click',e=>{const b=e.target.closest('.cmd-i');if(b)run(+b.dataset.i)});
  list.addEventListener('mousemove',e=>{const b=e.target.closest('.cmd-i');if(b&&+b.dataset.i!==_cmd.sel){_cmd.sel=+b.dataset.i;list.querySelectorAll('.cmd-i').forEach((x,i)=>x.classList.toggle('act',i===_cmd.sel))}});
  w.addEventListener('mousedown',e=>{if(e.target===w)closeCmd()});
  draw();q.focus();
}
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();_cmd?closeCmd():openCmd()}
  else if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||'')){e.preventDefault();openCmd()}
});

/* ---------- бейджи навигации ---------- */
function setSideBadges(){
  if(typeof DEMO==='undefined')return;
  const rep=$('#repTabCnt'),cmt=$('#cmtTabCnt');
  if(rep){const n=(DEMO.db.reports||[]).filter(r=>r.status==='open').length;rep.textContent=n>99?'99+':n;rep.classList.toggle('show',n>0)}
  if(cmt){const n=(DEMO.db.comments||[]).filter(c=>c.status==='visible'&&c.reports>0).length;cmt.textContent=n>99?'99+':n;cmt.classList.toggle('show',n>0)}
  syncNavGroups();
}

/* ---------- тема: светлая «бумага» / чёрная ---------- */
function renderThemeBtn(){const t=document.documentElement.dataset.theme==='dark'?'тёмная':'светлая';const el=document.getElementById('themeBtnT');if(el)el.textContent='Тема: '+t}
function toggleTheme(){
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=next;
  try{localStorage.setItem('kuvion_admin_theme',next)}catch(e){}
  renderThemeBtn();
}

/* ---------- режим подключения ---------- */
function renderModeChip(){
  renderThemeBtn();
  const chipEl=$('#modeChip');
  if(chipEl){
    chipEl.classList.toggle('live',CFG.mode==='live');
    $('#modeChipT').textContent=CFG.mode==='live'?'Боевой API':'Демо-режим';
    $('#modeChipB').textContent=CFG.mode==='live'?((CFG.base||'').replace(/^https?:\/\//,'').split('/')[0]||'подключён'):'локальная база';
  }
  const sub=$('#loginModeSub');
  if(sub)sub.textContent=CFG.mode==='live'
    ?'Боевой режим · '+(CFG.base||'адрес API не задан')
    :'Демо-режим · бэкенд не подключён';
  const foot=$('#loginFoot');
  if(foot)foot.style.display=CFG.mode==='live'?'none':'block';
  const accs=$('#loginAccs');
  if(accs)accs.style.display=CFG.mode==='live'?'none':'flex';
}
function openConnModal(){
  openModal(`
    <div class="modal-h"><h3>Подключение к бэкенду</h3></div>
    <p class="modal-sub">Панель умеет работать без сервера — на демо-базе. Когда бэкенд будет готов, переключи режим здесь: интерфейс и все разделы останутся прежними.</p>
    <label>Режим</label>
    <select id="cnMode">
      <option value="demo">Демо — локальная база браузера</option>
      <option value="live">Боевой — реальный API</option>
    </select>
    <div style="margin-top:10px"><label>Адрес API (например https://api.kuvion.app)</label><input id="cnBase" placeholder="https://…"></div>
    <div style="margin-top:10px"><label>Токен администратора (не нужен до входа)</label><input id="cnToken" placeholder="adm_…"></div>
    <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end">
      <button class="btn" onclick="closeModal()">Отмена</button>
      <button class="btn primary" onclick="saveConn()">Сохранить</button>
    </div>
    <p class="hint">Боевой режим: логин любой (например admin), пароль — ключ панели ADMIN_KEY из .env/keys.json бэкенда, а со старым api_keys.json — пароль из секции admin (тот же, что у старой админки); или вставь ключ в поле «Токен администратора» — вход не нужен). Панель, открытая на сайте (…/admin/), адрес API возьмёт сама — поле можно оставить пустым. Токен хранится в этом браузере и шлётся с каждым запросом (Authorization: Bearer). Контракт всех запросов — раздел «API-контракт».</p>`);
  $('#cnMode').value=CFG.mode;$('#cnBase').value=CFG.base;$('#cnToken').value=CFG.token;
}
function saveConn(){
  const mode=$('#cnMode').value,base=$('#cnBase').value.trim().replace(/\/+$/,''),token=$('#cnToken').value.trim();
  /* адрес API обязателен только для панели, открытой как файл:
     на сайте (…/admin/) достаточно api-url.json — поле можно оставить пустым */
  if(mode==='live'&&!base&&location.protocol==='file:'){toast('Панель открыта как файл — укажи адрес API',true);return}
  CFG.mode=mode;CFG.base=base;CFG.token=token;cfgSave();
  renderModeChip();closeModal();
  if(CFG.mode==='demo'&&typeof DemoBuilder!=='undefined')DemoBuilder.sync();
  toast(mode==='live'?'Боевой режим: '+(base||'адрес из api-url.json'):'Возвращён демо-режим');
  /* разделы переключаем только внутри панели (на login их ещё нет) */
  if($('#topTitle'))activateTab(currentTab);
}

/* ---------- запуск ---------- */
function showApp(){
  if($('#login'))$('#login').classList.add('hidden');
  const app=$('#app');if(app)app.classList.remove('hidden');
  const role=SESSION.role||CFG.role||'owner';
  const login=SESSION.admin||CFG.admin||'danil';
  $('#whoBox').innerHTML=`${avatarHtml(login,30)}<div><div class="n">${esc(login)}</div><div class="r">${ROLE_RU_CORE[role]||role}</div></div>`;
  /* навигация по правам роли */
  $$('.snav').forEach(b=>{b.style.display=can(b.dataset.tab)?'':'none'});
  syncNavGroups();
  const hash=(location.hash||'').replace('#','');
  activateTab(TAB_LOADERS[hash]&&can(hash)?hash:'dash');
  setSideBadges();
  resetIdle();
}

/* =================================================================
   из admin-data.js
   ================================================================= */
/* =====================================================================
   Kuvion Admin · демо-база
   сид демо-данных и загрузка/сохранение localStorage
   ===================================================================== */

/* =====================================================================
   ДЕМО-БАЗА. Сид генерируется один раз и складывается в localStorage
   (kuvion_admin_demo_v1). Все действия в панели меняют базу — как настоящий
   бэкенд. «Сбросить демо-базу» в настройках возвращает исходное состояние.
   ===================================================================== */
'use strict';
const DEMO_KEY='kuvion_admin_demo_v1';
const DEMO={ready:false,db:null};

/* «сегодня» демо в секундах — все относительные даты считаются от него */
const T0=Math.floor(DEMO_TODAY.getTime()/1000);
const dOff=n=>T0+n*86400;               /* сдвиг в днях от «сегодня» */
const isoOff=n=>new Date(dOff(n)*1000).toISOString().slice(0,10);

function seedDb(){
  /* ---------- пользователи ---------- */
  const U=(id,nick,email,name,role,st,extra)=>Object.assign({
    id,nick,email,name,role,status:st||'active',banReason:'',bannedUntil:0,
    reg:dOff(-(120+Math.abs(Math.round(Math.sin(+id.replace(/\D/g,'')||1)*700)))),
    lastSeen:dOff(-Math.round(Math.random()*4)),
    plus:null,stats:{fav:0,watching:0,planned:0,watched:0,colls:0,comments:0},
    friends:0,ip:'185.22.'+(30+(+id.replace(/\D/g,'')||7)%200+'.14'),
    sessions:[{id:id+'-s1',ip:'185.22.183.14',ua:'Chrome 141 · Windows',last:dOff(-1)}]
  },extra||{});
  const users=[
    U('u1','danil','danil@kuvion.app','Данил','owner',null,{plus:{plan:'year',until:isoOff(440),auto:true,canceled:false},stats:{fav:48,watching:12,planned:35,watched:210,colls:9,comments:56},friends:23,lastSeen:T0-3600}),
    U('u2','mira','mira@kuvion.app','Мира','moderator',null,{plus:{plan:'year',until:isoOff(301),auto:true,canceled:false},stats:{fav:31,watching:8,planned:22,watched:180,colls:5,comments:210},friends:41,lastSeen:T0-7200}),
    U('u3','kero','kero@kuvion.app','Кирилл','moderator',null,{stats:{fav:12,watching:3,planned:9,watched:64,colls:1,comments:88},friends:12,lastSeen:dOff(-1)}),
    U('u4','skyfall','alex.sky@gmail.com','Алексей','user',null,{plus:{plan:'q',until:isoOff(19),auto:true,canceled:false},stats:{fav:27,watching:6,planned:18,watched:97,colls:3,comments:31},friends:19,lastSeen:T0-5400,sessions:[{id:'u4-s1',ip:'94.180.77.5',ua:'Safari 18 · macOS',last:dOff(-1)},{id:'u4-s2',ip:'94.180.77.9',ua:'Kuvion · iPhone',last:T0-5400}]}),
    U('u5','kira_aot','kira.aot@yandex.ru','Кира','user',null,{plus:{plan:'month',until:isoOff(4),auto:true,canceled:false},stats:{fav:64,watching:9,planned:40,watched:78,colls:4,comments:143},friends:27,lastSeen:T0-900}),
    U('u6','midori','vlad.mid@gmail.com','Влад','user',null,{stats:{fav:9,watching:2,planned:11,watched:23,colls:0,comments:7},friends:5,lastSeen:dOff(-2)}),
    U('u7','genspin','spin2015@mail.ru','Гена','user','banned',{banReason:'Спам ссылками на сторонний сайт',bannedUntil:isoOff(8),stats:{fav:2,watching:0,planned:1,watched:4,colls:0,comments:3},friends:1,lastSeen:dOff(-6)}),
    U('u8','nightcoder','n.coder@proton.me','Артём','user',null,{stats:{fav:18,watching:4,planned:13,watched:52,colls:2,comments:26},friends:8,lastSeen:dOff(-1)}),
    U('u9','yumeko','yumeko@rambler.ru','Юля','user',null,{plus:{plan:'year',until:isoOff(157),auto:false,canceled:false},stats:{fav:52,watching:7,planned:29,watched:141,colls:6,comments:97},friends:33,lastSeen:T0-600}),
    U('u10','artem_tv','artem.tv@bk.ru','Артемий','user',null,{stats:{fav:6,watching:1,planned:7,watched:19,colls:0,comments:2},friends:4,lastSeen:dOff(-3)}),
    U('u11','shizuka','shizuka@yandex.ru','Настя','user',null,{plus:{plan:'month',until:isoOff(-2),auto:false,canceled:true},stats:{fav:23,watching:3,planned:12,watched:44,colls:1,comments:18},friends:11,lastSeen:dOff(-2)}),
    U('u12','den4ik','den4ik@gmail.com','Денис','user',null,{plus:{plan:'q',until:isoOff(5),auto:false,canceled:true},stats:{fav:15,watching:2,planned:8,watched:31,colls:0,comments:9},friends:6,lastSeen:dOff(-1)}),
    U('u13','luna','luna.moon@outlook.com','Луна','user',null,{stats:{fav:38,watching:5,planned:21,watched:66,colls:2,comments:45},friends:16,lastSeen:T0-10800}),
    U('u14','otaku_master','otaku.master@list.ru','Женя','user','banned',{banReason:'Оскорбления в комментариях',bannedUntil:0,stats:{fav:11,watching:1,planned:3,watched:27,colls:0,comments:61},friends:2,lastSeen:dOff(-11)}),
    U('u15','provodnik','provod@vk.com','Саша','user',null,{stats:{fav:4,watching:1,planned:5,watched:12,colls:0,comments:1},friends:3,lastSeen:dOff(-4),reg:dOff(-2)}),
  ];

  /* ---------- каталог (тайтлы) ---------- */
  const T=(id,title,orig,year,type,genres,rating,poster,extra)=>Object.assign({
    id,title,orig,year,type,genres,rating,poster:CDN+poster,
    kpId:'',imdbId:'',tmdbId:'',kodikId:'',desc:'-',added:isoOff(-(30+Math.round(Math.random()*300))),views:Math.round(Math.random()*9000+400)
  },extra||{});
  const TYPE_RU={movie:'Фильм',series:'Сериал',anime:'Аниме',cartoon:'Мультфильм'};
  const titles=[
    T('interstellar','Интерстеллар','Interstellar',2014,'movie',['Фантастика','Драма'],8.6,'85bb955e60e9.jpg',{kpId:'258267',imdbId:'tt0816692',tmdbId:'157336',desc:'Команда исследователей отправляется через червоточину в космосе, чтобы найти новый дом для человечества.'}),
    T('dune2','Дюна: Часть вторая','Dune: Part Two',2024,'movie',['Фантастика','Приключения'],8.5,'d4500e7dac80.jpg',{kpId:'2226671',imdbId:'tt15239678',tmdbId:'693134',kodikId:'f0e5d2b0d3',desc:'Пол Атрейдес объединяется с Чани и фрименами в войне против дома Харконненов.'}),
    T('br2049','Бегущий по лезвию 2049','Blade Runner 2049',2017,'movie',['Фантастика','Нуар'],8.0,'c1a4832ad7d2.jpg',{kpId:'690013',imdbId:'tt1856101',tmdbId:'335983',desc:'Новый блейд-раннер К раскрывает тайну, способную погрузить мир в хаос.'}),
    T('oppenheimer','Оппенгеймер','Oppenheimer',2023,'movie',['Драма','История'],8.3,'9e0a5f93f220.jpg',{kpId:'456143',imdbId:'tt15398776',tmdbId:'872585',desc:'История физика-теоретика Роберта Оппенгеймера, возглавившего разработку атомной бомбы.'}),
    T('aot','Атака титанов','進撃の巨人',2013,'anime',['Экшен','Драма'],9.0,'03da60632b2d.jpg',{kpId:'770444',imdbId:'tt2560140',tmdbId:'1429',kodikId:'video-19456',desc:'Человечество сражается за выживание за огромными стенами, защищающими от гигантских пожирателей людей — титанов.'}),
    T('aotFinal','Атака титанов: Финальный сезон','進撃の巨人 最終季',2023,'anime',['Экшен','Драма'],9.1,'79c6eeb6a0aa.jpg',{kpId:'1041418',imdbId:'tt7999292',tmdbId:'82856',kodikId:'video-30152',desc:'Последняя глава истории Эрена Йегера и битвы за судьбу человечества за стенами.'}),
    T('jjk','Магическая битва','呪術廻戦',2020,'anime',['Экшен','Сёнэн'],8.6,'ba2f5e6b7ab4.jpg',{kpId:'1121490',imdbId:'tt12343534',tmdbId:'95479',kodikId:'video-27189',desc:'Школьник Юдзи Итадори проглатывает проклятый палец и становится сосудом для древнего проклятия.'}),
    T('onepiece','Ван Пис','ONE PIECE',1999,'anime',['Приключения','Сёнэн'],9.0,'f382cebb0bd7.jpg',{kpId:'418428',imdbId:'tt0388629',tmdbId:'37854',kodikId:'video-807',desc:'Мальчишка из резинки Люффи собирает команду пиратов и отправляется за легендарным сокровищем — Ван Пис.'}),
    T('tlou','Последние из нас','The Last of Us',2023,'series',['Драма','Хоррор'],8.7,'20165b080b81.jpg',{kpId:'455013',imdbId:'tt3581920',tmdbId:'100088',kodikId:'video-40967',desc:'Через двадцать лет после пандемии контрабандист Джоэл получает задание вывести из города 14-летнюю Элли.'}),
    T('spiderverse','Человек-паук: Паутина вселенных','Spider-Man: Across the Spider-Verse',2023,'cartoon',['Экшен','Приключения'],8.6,'288def0ca7bd.jpg',{kpId:'443074',imdbId:'tt9362722',tmdbId:'569094',desc:'Майлз Моралес отправляется в путешествие по мультивселенной, где встречает команду людей-пауков.'}),
    T('arcane','Аркейн','Arcane',2021,'series',['Фэнтези','Драма'],9.0,'70d04bc79f91.jpg',{kpId:'1270926',imdbId:'tt11126994',tmdbId:'94605',kodikId:'video-35780',desc:'История двух сестёр, Вай и Джинкс, на фоне конфликта утопического Пилтовера и подземного Зауна.'}),
    T('arcane2','Аркейн: Сезон 2','Arcane',2024,'series',['Фэнтези','Драма'],9.2,'5379c8a0c07a.jpg',{kpId:'1270926',imdbId:'tt11126994',tmdbId:'94605',desc:'Вай и Джинкс оказываются по разные стороны баррикад, когда Пилтовер и Заун стоят на грани войны.'}),
    T('yourname','Твоё имя','君の名は。',2016,'anime',['Романтика','Драма'],8.7,'88ce957c409a.jpg',{kpId:'714960',imdbId:'tt5311514',tmdbId:'372058',desc:'Токи и Мицуха — подростки из разных городов — неожиданно начинают меняться телами и пытаются найти друг друга.'}),
    T('kaiju8','Кайдзю № 8','怪獣8号',2024,'anime',['Экшен','Фантастика'],8.1,'ecc0afaea159.jpg',{kpId:'1466444',imdbId:'tt27543908',tmdbId:'244808',kodikId:'video-48209',desc:'Уборщик после атак кайдзю сам становится кайдзю и вступает в Силы обороны ради обещания другу.'}),
    T('opRed','Ван Пис: Фильм Ред','ONE PIECE FILM RED',2022,'anime',['Приключения','Экшен'],8.5,'',{desc:''}),
  ];

  /* ---------- манга ---------- */
  const M=(id,title,orig,author,chapters,volumes,status,tags,poster,extra)=>Object.assign({
    id,title,orig,author,chapters,volumes,status,tags,poster:CDN+poster,
    year:2010+Math.round(Math.random()*14),rating:8+Math.random()*1.4,plusEarly:false,desc:'-',added:isoOff(-(10+Math.round(Math.random()*200)))
  },extra||{});
  const MANGA_ST={ongoing:'выходит',completed:'завершена',hiatus:'заморожена'};
  const manga=[
    M('m-aot','Атака титанов','進撃の巨人','Хадзиме Исаяма',139,34,'completed',['Экшен','Драма','Тёмное фэнтези'],'79c6eeb6a0aa.jpg',{year:2009,rating:9.0,plusEarly:false,desc:'Человечество за стенами против титанов — история Эрена, Микасы и Армина.'}),
    M('m-op','Ван Пис','ONE PIECE','Эйитиро Ода',1130,109,'ongoing',['Приключения','Сёнэн'],'f413e73b039c.jpg',{year:1997,rating:9.2,plusEarly:true,desc:'Легендарное приключение команды Соломенной Шляпы в поисках Ван Пис.'}),
    M('m-jjk','Магическая битва','呪術廻戦','Гэгэ Акутами',271,30,'completed',['Экшен','Сверхъестественное'],'5b3078fa95b2.jpg',{year:2018,rating:8.6,desc:'Юдзи Итадори и мир проклятий, где колдуны сражаются с порождениями негативных эмоций.'}),
    M('m-csm','Человек-бензопила','チェンソーマン','Тацуки Фудзимото',207,19,'ongoing',['Экшен','Хоррор','Комедия'],'3781d6ec1d0b.jpg',{year:2018,rating:8.7,plusEarly:true,desc:'Дэндзи объединяется с демоном-бензопилой Повитой и охотится на демонов ради обычной жизни.'}),
    M('m-berserk','Берсерк','ベルセルク','Кэнтаро Миура',374,42,'ongoing',['Тёмное фэнтези','Драма'],'ff9b94bd8ce8.jpg',{year:1989,rating:9.3,desc:'Гатс, Чёрный Мечник, идёт сквозь мир демонов и апостолов, сводя счёты с Гриффитом.'}),
    M('m-kaiju','Кайдзю № 8','怪獣8号','Наоя Мацумото',162,18,'ongoing',['Экшен','Фантастика'],'da192b822591.jpg',{year:2020,rating:8.2,plusEarly:true,desc:'Кафка Хибино становится кайдзю № 8 и скрывает это, служа в Силах обороны.'}),
    M('m-tg','Токийский гуль','東京喰種','Суи Исида',144,14,'completed',['Хоррор','Триллер'],'d9cf1f70604e.jpg',{year:2011,rating:8.1,desc:'Канеки становится полугулем и учится жить между мирами людей и монстров.'}),
    M('m-opm','Ванпанчмен','ワンパンマン','ONE / Юсукэ Мурата',208,25,'ongoing',['Комедия','Экшен','Супергерои'],'743806d9698b.jpeg',{year:2009,rating:8.5,desc:'Сайтама побеждает любого врага одним ударом — и страдает от скуки.'}),
    M('m-knn','Клинок, рассекающий демонов','鬼滅の刃','Коёхару Готогэ',205,23,'completed',['Экшен','Историческое'],'ad8da0992638.jpg',{year:2016,rating:8.6,desc:'Тандзиро Камадо становится истребителем демонов, чтобы вернуть сестре человеческий облик.'}),
    M('m-silent','Форма голоса','聲の形','Ёситоки Оима',62,7,'completed',['Драма','Романтика'],'76ff46aa0786.jpg',{year:2013,rating:8.9,desc:'Сёя ищет прощения у глухой Сёко, которую травил в школе.'}),
  ];

  /* ---------- персоны ---------- */
  const P=(id,name,orig,role,country,born,known,extra)=>Object.assign({
    id,name,orig,role,country,born,knownFor:known||[],photo:''
  },extra||{});
  const ROLE_RU={actor:'актёр',seiyuu:'сэйю',director:'режиссёр'};
  const people=[
    P('p-eren','Эрен Йегер','耶゛レン・イェーガー','seiyuu','Япония','1993-03-06',['aot','aotFinal'],{realName:'Юки Кадзи',note:'Озвучка: Эрен Йегер'}),
    P('p-mikasa','Микаса Аккерман','ミカサ・アッカーマン','seiyuu','Япония','1989-05-30',['aot','aotFinal'],{realName:'Юи Исикава'}),
    P('p-armin','Армин Арлерт','アルミン・アルレルト','seiyuu','Япония','1985-06-21',['aot'],{realName:'Марина Иноуэ'}),
    P('p-mccona','Мэттью Макконахи','Matthew McConaughey','actor','США','1969-11-04',['interstellar'],{note:'Купер'}),
    P('p-chalamet','Тимоти Шаламе','Timothée Chalamet','actor','США/Франция','1995-12-27',['dune2'],{note:'Пол Атрейдес'}),
    P('p-zendaya','Зендея','Zendaya','actor','США','1996-09-01',['dune2'],{note:'Чани'}),
    P('p-pascal','Педро Паскаль','Pedro Pascal','actor','Чили/США','1975-04-02',['tlou'],{note:'Джоэл'}),
    P('p-nolan','Кристофер Нолан','Christopher Nolan','director','Великобритания','1970-07-30',['interstellar','oppenheimer'],{}),
    P('p-villeneuve','Дени Вильнёв','Denis Villeneuve','director','Канада','1967-10-03',['dune2','br2049'],{}),
    P('p-arai','Хироси Араки','新井陽次郎','director','Япония','1976-09-05',['aotFinal'],{note:'Режиссёр финального сезона (MAPPA)'}),
  ];
  /* состав тайтла — обратная связь из knownFor персон */
  const castOf={};people.forEach(p=>(p.knownFor||[]).forEach(tid=>{(castOf[tid]=castOf[tid]||[]).push(p.id)}));
  titles.forEach(t=>{t.castIds=castOf[t.id]||[]});

  /* ---------- подборки ---------- */
  const C=(id,title,authorId,count,status,updated,desc,tids)=>({id,title,authorId,count,status,updated,desc,titleIds:tids});
  const collections=[
    C('c1','Тайтлы для холодного вечера','u5',8,'pinned',isoOff(-2),'Уютное и медленное — под плед и какао.',['interstellar','yourname','m-silent']),
    C('c2','Аниме про титанов (и не только)','u13',6,'active',isoOff(-5),'Если «Атака» зашла — это к тебе.',['aot','aotFinal','kaiju8']),
    C('c3','Лучшее из 2024','u9',12,'active',isoOff(-1),'Личное топ года участников сообщества.',['dune2','arcane2','kaiju8']),
    C('c4','Неоновая фантастика','u8',7,'active',isoOff(-9),'Города будущего, дождь и синтвейв.',['br2049','arcane','dune2']),
    C('c5','Спам-подборка (реклама магазина)','u7',3,'hidden',isoOff(-6),'Скрыта модератором: реклама.',['aot']),
    C('c6','Манга лучше аниме','u5',5,'active',isoOff(-3),'Оригинал сильнее адаптации — спорно, но факт.',['m-aot','m-csm','m-berserk']),
  ];

  /* ---------- комментарии ---------- */
  const K=(id,authorId,targetType,targetId,text,dOffDays,likes,status,reports)=>({id,authorId,targetType,targetId,text,ts:dOff(dOffDays),likes,status:status||'visible',reports:reports||0});
  const comments=[
    K('k1','u5','title','aotFinal','Финальные серии — просто разрыв. Кто ещё пересматривал битву под небесными громами?',-1,214,'visible',0),
    K('k2','u13','title','aotFinal','Первая половина сезона тянулась, но концовка всё искупила.',-2,87,'visible',0),
    K('k3','u7','title','dune2','СМОТРИТЕ АНИМЕ БЕСПЛАТНО НА -----.ру без регистрации',-6,0,'visible',3),
    K('k4','u4','title','interstellar','Через 10 лет после выхода всё так же цепляет. Музыка Циммерма — отдельный вид искусства.',-4,156,'visible',0),
    K('k5','u14','title','tlou','Актёрский состав слабый, сюжет высосан из пальца, кто это смотрит вообще',-11,3,'deleted',2),
    K('k6','u9','manga','m-berserk','Золотой век — лучшая арка в истории манги. Вопрос к главам после Миуры — стоит ли читать?',-3,98,'visible',0),
    K('k7','u2','manga','m-op','1129 глава — Ода опять сломал интернет. Ранний доступ Plus — топ.',-1,64,'visible',0),
    K('k8','u6','collection','c2','Спасибо за подборку! Начал с «Кайдзю № 8» — залип',-5,21,'visible',0),
    K('k9','u1','collection','c1','Добавил себе, идеальный вайб для выходных',-2,9,'visible',0),
    K('k10','u12','title','arcane2','Анимация уровня «как так вообще». Рисовали 6 лет — и видно.',-7,189,'visible',0),
    K('k11','u15','title','kaiju8','Опенинг второй сезон — шик. Кто по опенингам собирает плейлист?',-2,33,'visible',0),
    K('k12','u8','manga','m-csm','Часть 2 после Тетради — совсем другая тональность, первые главы пришлось перечитать.',-8,44,'visible',0),
  ];

  /* ---------- жалобы ---------- */
  const R=(id,kind,fromId,targetType,targetId,text,dOffDays,status)=>({id,kind,fromId,targetType,targetId,text,ts:dOff(dOffDays),status:status||'open'});
  const KIND_RU={player:'Плеер',content:'Контент',spam:'Спам',bug:'Ошибка',other:'Другое'};
  const reports=[
    R('r1','player','u4','title','dune2','Плеер выдаёт «источник недоступен» на 2 серии из трёх',-1),
    R('r2','player','u13','title','arcane2','Видео обрывается на 18 минуте, ошибка плеера',0),
    R('r3','spam','u5','comment','k3','Реклама стороннего сайта в комментариях',-6),
    R('r4','content','u9','title','aotFinal','Указан неверный год выхода (2023 вместо 2022 для части 2)',-3),
    R('r5','content','u8','manga','m-kaiju','Не хватает 161-й главы, после 160 сразу 162',-2),
    R('r6','bug','u6','site','','Не открывается «Мой список» с телефона, белый экран',-4,'fixed'),
    R('r7','other','u10','site','','Как удалить аккаунт? Не могу найти в настройках',-8,'dismissed'),
  ];

  /* ---------- рассылки ---------- */
  const notifsHistory=[
    {id:'n1',title:'«Аркейн: Сезон 2» — все серии в каталоге',text:'Вторая часть финального сезона уже доступна в 4K для Kuvion+.',audience:'all',kind:'new',sentAt:dOff(-1),delivered:1284,read:812},
    {id:'n2',title:'Kuvion+ стал дешевле на год',text:'Годовая подписка — 2 388 ₽ вместо 2 988 ₽ до конца месяца.',audience:'free',kind:'info',sentAt:dOff(-9),delivered:1042,read:487},
    {id:'n3',title:'Техработы 12 ноября',text:'Сайт будет недоступен с 03:00 до 05:00 по МСК.',audience:'all',kind:'system',sentAt:dOff(-15),delivered:1281,read:933},
  ];

  /* ---------- Kuvion+ ---------- */
  const plans={month:299,q:807,year:2388};
  const tx=[
    {id:'x1',ts:dOff(-1),userId:'u11',amount:299,plan:'month',method:'card',status:'refund'},
    {id:'x2',ts:dOff(-1),userId:'u4',amount:807,plan:'q',method:'sbp',status:'ok'},
    {id:'x3',ts:dOff(-2),userId:'u5',amount:299,plan:'month',method:'card',status:'ok'},
    {id:'x4',ts:dOff(-3),userId:'u1',amount:2388,plan:'year',method:'card',status:'ok'},
    {id:'x5',ts:dOff(-4),userId:'u9',amount:2388,plan:'year',method:'crypto',status:'ok'},
    {id:'x6',ts:dOff(-6),userId:'u12',amount:807,plan:'q',method:'sbp',status:'ok'},
    {id:'x7',ts:dOff(-7),userId:'u13',amount:299,plan:'month',method:'card',status:'failed'},
    {id:'x8',ts:dOff(-8),userId:'u2',amount:2388,plan:'year',method:'card',status:'ok'},
    {id:'x9',ts:dOff(-12),userId:'u8',amount:299,plan:'month',method:'sbp',status:'ok'},
    {id:'x10',ts:dOff(-14),userId:'u4',amount:299,plan:'month',method:'card',status:'ok'},
  ];
  const promoCodes=[
    {id:'pc1',masked:'KUVION-••••-9F2A',plan:'year',uses:1,used:0,note:'конкурс в сообществе',status:'active',created:isoOff(-20)},
    {id:'pc2',masked:'KUVION-••••-K1B7',plan:'month',uses:5,used:2,note:'промо друзьям',status:'active',created:isoOff(-9)},
    {id:'pc3',masked:'KUVION-••••-X03D',plan:'q',uses:1,used:1,note:'компенсация жалобы r1',status:'used',created:isoOff(-6)},
  ];

  /* ---------- расписание (dow: 0=вс … 6=сб) ---------- */
  const schedule=[
    {id:'s1',titleId:'aotFinal',season:4,episode:28,dow:4,time:'19:00'},
    {id:'s2',titleId:'kaiju8',season:2,episode:9,dow:0,time:'12:30'},
    {id:'s3',titleId:'onepiece',season:21,episode:1131,dow:0,time:'11:00'},
    {id:'s4',titleId:'jjk',season:2,episode:23,dow:4,time:'23:30'},
    {id:'s5',titleId:'arcane2',season:2,episode:6,dow:6,time:'10:00'},
    {id:'s6',titleId:'tlou',season:2,episode:4,dow:1,time:'20:00'},
    {id:'s7',titleId:'aotFinal',season:4,episode:29,dow:4,time:'19:00'},
    {id:'s8',titleId:'kaiju8',season:2,episode:10,dow:0,time:'12:30'},
  ];

  /* ---------- доступ ---------- */
  const access={
    mode:'open',
    codes:[
      {id:'ic1',masked:'KUV-••••-7QX2',label:'другу Диме',issuedTo:null,usedAt:null,status:'active',created:isoOff(-3)},
      {id:'ic2',masked:'KUV-••••-M4PD',label:'сестре',issuedTo:'u15',usedAt:isoOff(-2),status:'used',created:isoOff(-4)},
      {id:'ic3',masked:'KUV-••••-Z8KT',label:'конкурс',issuedTo:null,usedAt:null,status:'revoked',created:isoOff(-12)},
    ],
    logins:[
      {ts:T0-3600,userId:'u1',ip:'185.22.183.14',ua:'Chrome 141 · Windows',ok:true},
      {ts:T0-900,userId:'u5',ip:'213.87.99.201',ua:'Safari 18 · iPhone',ok:true},
      {ts:dOff(-1),userId:'u4',ip:'94.180.77.5',ua:'Safari 18 · macOS',ok:true},
      {ts:dOff(-1),userId:'u7',ip:'45.9.148.72',ua:'Chrome 90 · Windows',ok:false},
      {ts:dOff(-2),userId:'u9',ip:'178.66.12.90',ua:'Firefox 133 · Linux',ok:true},
      {ts:dOff(-2),userId:'u7',ip:'45.9.148.72',ua:'Chrome 90 · Windows',ok:false},
      {ts:dOff(-3),userId:'u13',ip:'91.108.4.22',ua:'Chrome 141 · Android',ok:true},
      {ts:dOff(-4),userId:'u2',ip:'185.22.183.20',ua:'Chrome 141 · macOS',ok:true},
    ]
  };

  /* ---------- настройки ---------- */
  const settings={
    site:{name:'Kuvion',url:'https://kuvion.app'},
    maintenance:{on:false,msg:''},
    flags:{comments:true,manga:true,plus:true,registration:true,schedule:true},
    auto:{auto_series:true,auto_reply:true,auto_plus:false},
    integrations:[
      {key:'kodik',name:'Kodik (плеер)',masked:'•••• •••• 3f9c',ok:true},
      {key:'tmdb',name:'TMDB',masked:'•••• •••• 81cb',ok:true},
      {key:'anilibria',name:'Anilibria',masked:'•••• •••• a4f0',ok:false},
      {key:'shikimori',name:'Shikimori (манга)',masked:'— не задан',ok:false},
    ],
  };

  /* ---------- журнал ---------- */
  const audit=[
    {ts:dOff(-1)-7200,admin:'mira',action:'Скрыт комментарий',obj:'k5 (Последние из нас)',detail:'жалобы: 2'},
    {ts:dOff(-2),admin:'danil',action:'Создан тайтл',obj:'kaiju8',detail:'аниме, 2024'},
    {ts:dOff(-2)+4000,admin:'danil',action:'Бан пользователя',obj:'u7 genspin',detail:'спам, 14 дней'},
    {ts:dOff(-3),admin:'mira',action:'Закреплена подборка',obj:'c1 «Тайтлы для холодного вечера»',detail:'витрина главной'},
    {ts:dOff(-4),admin:'danil',action:'Рассылка',obj:'«Аркейн: Сезон 2»',detail:'аудитория: все, доставка 1284'},
    {ts:dOff(-5),admin:'mira',action:'Жалоба исправлена',obj:'r6',detail:'белый экран «Мой список»'},
    {ts:dOff(-6),admin:'danil',action:'Выпущен промо-код',obj:'KUVION-…-X03D',detail:'3 месяца, 1 активация'},
    {ts:dOff(-7),admin:'danil',action:'Настройки сохранены',obj:'site',detail:'без изменений тарифов'},
    {ts:dOff(-8),admin:'mira',action:'Бан пользователя',obj:'u14 otaku_master',detail:'оскорбления, навсегда'},
    {ts:dOff(-9),admin:'danil',action:'Бэкап создан',obj:'backup-2026-11-17.zip',detail:'4.1 МБ'},
    {ts:dOff(-11),admin:'danil',action:'Неудачный вход в админку',obj:'—',detail:'пароль неверный, 3 попытки'},
    {ts:dOff(-13),admin:'danil',action:'Смена роли',obj:'u3 kero',detail:'user → moderator'},
  ];

  /* ---------- аккаунты администраторов (вход в админку) ---------- */
  const staff=[
    {login:'danil',name:'Данил',role:'owner',pwd:'danil',created:isoOff(-420)},
    {login:'mira',name:'Мира',role:'moderator',pwd:'mira',created:isoOff(-120)},
    {login:'kero',name:'Кирилл',role:'moderator',pwd:'kero',created:isoOff(-58)},
  ];

  /* ---------- ключи внешних API ---------- */
  /* лимиты: API1 (Кинопоиск unofficial) — 500/сут на ключ, API2 (PoiskKino) — 200/сут */
  const keys={
    kinopoisk_unofficial:{
      site:[{key:'kpu-site-a51f22c9',used:132,limit:500},{key:'kpu-site-77bde104',used:471,limit:500}],
      builder:[{key:'kpu-bld-2f0c81aa',used:0,limit:500},{key:'kpu-bld-9d34e7b6',used:215,limit:500},{key:'kpu-bld-c48a1f3e',used:499,limit:500}],
    },
    poiskkino:{
      site:[{key:'pk-site-e19b7c44',used:40,limit:200}],
      builder:[{key:'pk-bld-6ac2d9f1',used:0,limit:200},{key:'pk-bld-08f4b3aa',used:187,limit:200}],
    },
    tmdb:'tmdb-81cbf0e2a7',
    history:[],
  };
  /* расход за прошлые 13 дней (сегодняшний копится вживую) */
  (function(){
    const rnd=(a,b)=>a+Math.round(Math.random()*(b-a));
    for(let d=13;d>=1;d--){
      const day=isoOff(-d);
      keys.history.push({day,api:'api1',pool:'site',count:rnd(320,940)});
      keys.history.push({day,api:'api1',pool:'builder',count:rnd(240,1480)});
      keys.history.push({day,api:'api2',pool:'site',count:rnd(50,190)});
      keys.history.push({day,api:'api2',pool:'builder',count:rnd(20,195)});
    }
  })();

  /* ---------- кандидатуры для демо-сборщика ---------- */
  const B=(title,orig,year,type,genres,rating,kpId,poster)=>({title,orig,year,type,genres,rating,kpId,poster:CDN+poster});
  const builderPool=[
    B('Стальной алхимик: Братство','鋼の錬金術師 FULLMETAL ALCHEMIST',2009,'anime',['Экшен','Фэнтези'],9.0,'393811','66da3352847d.jpg'),
    B('Клинок, рассекающий демонов','鬼滅の刃',2019,'anime',['Экшен','Сёнэн'],8.3,'1044236','ad8da0992638.jpg'),
    B('Унесённые призраками','千と千尋の神隠し',2001,'anime',['Фэнтези','Приключения'],8.3,'447','1bea669ab3af.jpg'),
    B('Могила светлячков','火垂るの墓',1988,'anime',['Драма'],8.2,'6021','4ce765f0c314.jpg'),
    B('Ходячий замок','ハウルの動く城',2004,'anime',['Фэнтези','Романтика'],8.3,'3381','24b671a475d7.jpeg'),
    B('Принцесса Мононоке','もののけ姫',1997,'anime',['Фэнтези','Экшен'],8.4,'2478','0a7bde8f1416.jpeg'),
    B('Тетрадь смерти','DEATH NOTE',2006,'anime',['Триллер','Детектив'],8.5,'37854','7c952f885928.jpg'),
    B('Ковбой Бибоп','カウボーイビバップ',1998,'anime',['Sci-Fi','Экшен'],8.5,'8603','84ab3679d70d.jpg'),
    B('Монстр','MONSTER',2004,'anime',['Триллер','Драма'],8.7,'405800','bbf81394593e.jpg'),
    B('Психопаспорт','PSYCHO-PASS',2012,'anime',['Sci-Fi','Триллер'],7.9,'464963','139d2fea5700.jpg'),
    B('Евангелион','新世紀エヴァンゲリオン',1995,'anime',['Sci-Fi','Драма'],8.1,'4270','af223b84eee0.jpg'),
    B('Наруто','NARUTO',2002,'anime',['Сёнэн','Экшен'],7.9,'8464','5beeaab7cf76.jpg'),
    B('Провожающая в последний путь Фрирен','葬送のフリーレン',2023,'anime',['Фэнтези','Драма'],9.0,'5371960','c458046a4f08.jpg'),
    B('Ощущаю, что мои дни сочтены','【推しの子】',2023,'anime',['Драма'],8.2,'5372697','f187a1d33ccd.jpg'),
    B('Во все тяжкие','Breaking Bad',2008,'series',['Драма','Криминал'],8.9,'509646','837b77e61e74.jpg'),
    B('Чернобыль','Chernobyl',2019,'series',['Драма','История'],8.9,'1121648','9eefa807d02a.jpg'),
    B('Тьма','Dark',2017,'series',['Sci-Fi','Триллер'],8.5,'935143','0d1c6d89dfa4.jpg'),
    B('Очень странные дела','Stranger Things',2016,'series',['Хоррор','Фэнтези'],8.3,'853318','2359a1880293.png'),
    B('Игра в кальмара','오징어 게임',2021,'series',['Триллер','Драма'],7.7,'1377786','d69134429911.jpg'),
    B('Дом Дракона','House of the Dragon',2022,'series',['Фэнтези','Драма'],8.4,'1477055','00646473a713.jpg'),
    B('Разделение','Severance',2022,'series',['Sci-Fi','Триллер'],8.5,'1517545','b22e1179a791.jpg'),
    B('Начало','Inception',2010,'movie',['Sci-Fi','Триллер'],8.7,'258267','f77c053f518d.jpeg'),
    B('Тёмный рыцарь','The Dark Knight',2008,'movie',['Экшен','Криминал'],8.5,'250857','82a5f83fce15.jpg'),
    B('Матрица','The Matrix',1999,'movie',['Sci-Fi','Экшен'],8.5,'278746','55b87ebaa5b2.jpg'),
    B('Криминальное чтиво','Pulp Fiction',1994,'movie',['Криминал','Комедия'],8.6,'339567','b015d90fa0de.jpeg'),
    B('Побег из Шоушенка','The Shawshank Redemption',1994,'movie',['Драма'],9.1,'448','503afd663b47.jpg'),
    B('Марсианин','The Martian',2015,'movie',['Sci-Fi','Приключения'],7.8,'263531','d22c028a4157.jpg'),
    B('Тайна Коко','Coco',2017,'cartoon',['Мультфильм','Приключения'],8.5,'787694','385dfe806b19.jpg'),
    B('Король Лев','The Lion King',1994,'cartoon',['Мультфильм','Драма'],8.7,'496','bc699a9c9d50.jpg'),
    B('ВАЛЛ·И','WALL·E',2008,'cartoon',['Мультфильм','Sci-Fi'],8.4,'250852','a4c63836c432.jpg'),
  ];

  /* ---------- состояние сборщика каталога ---------- */
  const builder={
    state:'idle',            /* idle | running | paused | quota */
    source:'top250_films',phase_text:'',current:'—',pages_done:0,items_added:0,
    queue_total:0,queue_left:0,auto_resume:false,api_used:'api1',
    pool_idx:0,urls:[],logs:['Сборщик не запускался в этой сессии — очередь пуста.'],
  };

  /* ---------- бэкапы ---------- */
  const backups={auto:'daily',items:[
    {id:'b1',name:'backup-2026-11-25.zip',ts:dOff(-1),size:'4.3 МБ',contents:'users, catalog, manga, colls, tx'},
    {id:'b2',name:'backup-2026-11-24.zip',ts:dOff(-2),size:'4.3 МБ',contents:'users, catalog, manga, colls, tx'},
    {id:'b3',name:'backup-2026-11-23.zip',ts:dOff(-3),size:'4.2 МБ',contents:'users, catalog, manga, colls, tx'},
  ]};

  /* ---------- график регистраций (14 дней) ---------- */
  const regSeries=[6,9,7,12,15,11,8,10,14,18,13,9,16,21];

  return {
    v:2,users,titles,manga,people,collections,comments,reports,notifsHistory,
    plus:{plans,promoCodes,tx},schedule,access,settings,audit,backups,regSeries,
    staff,keys,builder,builderPool,
    online:87,
  };
}

/* ---------- загрузка / сохранение демо-базы ---------- */
function demoLoad(){
  let db=null;
  try{db=JSON.parse(localStorage.getItem(DEMO_KEY)||'null')}catch(e){}
  if(!db||db.v!==2){db=seedDb();demoSave(db)}
  DEMO.db=db;DEMO.ready=true;
}
function demoSave(db){try{localStorage.setItem(DEMO_KEY,JSON.stringify(db||DEMO.db))}catch(e){toast('Не удалось сохранить демо-базу (localStorage переполнен?)',true)}}
function resetDemoDb(){
  localStorage.removeItem(DEMO_KEY);
  DEMO.db=seedDb();demoSave();
  setSideBadges();
  activateTab(currentTab);
  toast('Демо-база сброшена к исходному состоянию');
}

/* =================================================================
   из admin-backend.js
   ================================================================= */
/* =====================================================================
   Kuvion Admin · демо-бэкенд
   DemoBackend: маршруты /api/admin/* и движок демо-сборщика
   ===================================================================== */

/* =====================================================================
   ДЕМО-БЭКЕНД. Полная имитация боевого API: маршрутизация, фильтры,
   мутации, журнал. Каждый изменяющий вызов пишется в audit — как настоящий.
   ===================================================================== */
'use strict';
const _randToken=n=>{const a='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<n;i++)s+=a[Math.floor(Math.random()*a.length)];return s};
const _iso=ts=>new Date(ts*1000).toISOString().slice(0,10);
function _addMonths(isoStr,m){const d=new Date(isoStr+'T12:00:00');const day=d.getDate();d.setMonth(d.getMonth()+m);if(d.getDate()<day)d.setDate(0);return _iso(Math.floor(d.getTime()/1000))}
function _daysUntil(isoStr){return Math.ceil((new Date(isoStr+'T23:59:59').getTime()/1000-T0)/86400)}
const _byId=(arr,id)=>arr.find(x=>x.id===id);
function _audit(action,obj,detail){
  DEMO.db.audit.unshift({ts:now(),admin:CFG.admin||'danil',action,obj:obj||'—',detail:detail||''});
  if(DEMO.db.audit.length>400)DEMO.db.audit.length=400;
}

const DemoBackend=(()=>{

  /* ---------- права: 'owner' в 4-м аргументе route = только владелец ---------- */
  function _deny(){throw new Error('недостаточно прав — действие доступно только владельцу')}

  /* ---------- helpers ---------- */
  const userBrief=u=>({id:u.id,nick:u.nick,email:u.email,name:u.name,role:u.role,status:u.status,
    banReason:u.banReason,bannedUntil:u.bannedUntil,reg:u.reg,lastSeen:u.lastSeen,plus:u.plus,stats:u.stats,friends:u.friends});

  function usersList(q){
    const db=DEMO.db;
    q=q||{};
    let items=db.users.slice();
    if(q.query){const s=q.query.toLowerCase();items=items.filter(u=>u.nick.toLowerCase().includes(s)||u.email.toLowerCase().includes(s)||(u.name||'').toLowerCase().includes(s))}
    if(q.role)items=items.filter(u=>u.role===q.role);
    if(q.status)items=items.filter(u=>u.status===q.status);
    if(q.plus)items=items.filter(u=>u.plus&&_daysUntil(u.plus.until)>=0);
    items.sort((a,b)=>b.reg-a.reg);
    const total=items.length,ps=Math.min(+(q.page_size||20),10000),page=Math.max(+(q.page||1),1);
    return {items:items.slice((page-1)*ps,page*ps).map(userBrief),total,page,pages:Math.max(1,Math.ceil(total/ps))};
  }

  function catalogFilter(q){
    const db=DEMO.db;q=q||{};
    let items=db.titles.slice();
    if(q.query){const s=q.query.toLowerCase();items=items.filter(t=>t.title.toLowerCase().includes(s)||(t.orig||'').toLowerCase().includes(s))}
    if(q.type)items=items.filter(t=>t.type===q.type);
    if(q.year_from)items=items.filter(t=>t.year>=+q.year_from);
    if(q.year_to)items=items.filter(t=>t.year&&t.year<=+q.year_to);
    if(q.no_poster)items=items.filter(t=>!t.poster);
    if(q.no_desc)items=items.filter(t=>!t.desc||t.desc==='-'||t.desc==='');
    if(q.no_kp)items=items.filter(t=>!t.kpId);
    items.sort((a,b)=>(b.added||'').localeCompare(a.added||''));
    return items;
  }

  function mangaFilter(q){
    const db=DEMO.db;q=q||{};
    let items=db.manga.slice();
    if(q.query){const s=q.query.toLowerCase();items=items.filter(m=>m.title.toLowerCase().includes(s)||(m.author||'').toLowerCase().includes(s))}
    if(q.status)items=items.filter(m=>m.status===q.status);
    if(q.plus)items=items.filter(m=>m.plusEarly);
    return items;
  }

  function commentsFilter(q){
    const db=DEMO.db;q=q||{};
    let items=db.comments.slice();
    if(q.filter==='reported')items=items.filter(c=>c.reports>0&&c.status==='visible');
    else if(q.filter==='deleted')items=items.filter(c=>c.status==='deleted');
    else items=items.filter(c=>c.status==='visible');
    if(q.target)items=items.filter(c=>c.targetType===q.target);
    if(q.query){const s=q.query.toLowerCase();items=items.filter(c=>c.text.toLowerCase().includes(s)||(_byId(db.users,c.authorId)||{nick:''}).nick.toLowerCase().includes(s))}
    items.sort((a,b)=>b.ts-a.ts);
    return items;
  }

  function subsActive(){
    const db=DEMO.db;
    return db.users.filter(u=>u.plus&&_daysUntil(u.plus.until)>=0)
      .map(u=>({id:'sub-'+u.id,userId:u.id,nick:u.nick,plan:u.plus.plan,until:u.plus.until,auto:u.plus.auto,canceled:u.plus.canceled}));
  }

  function overview(){
    const db=DEMO.db;
    const plusSubs=subsActive();
    const monthAgo=T0-30*86400;
    const revenue=db.plus.tx.filter(t=>t.status==='ok'&&t.ts>=monthAgo).reduce((s,t)=>s+t.amount,0);
    const newWeek=db.users.filter(u=>u.reg>=T0-7*86400).length;
    const openReports=db.reports.filter(r=>r.status==='open').length;
    const repComments=db.comments.filter(c=>c.status==='visible'&&c.reports>0).length;
    const banned=db.users.filter(u=>u.status==='banned').length;
    const expiring=plusSubs.filter(s=>_daysUntil(s.until)<=5).length;
    const b=db.builder||{};
    return {
      users:db.users.length,online:db.online,newWeek,
      titles:db.titles.length,manga:db.manga.length,people:db.people.length,
      colls:db.collections.length,comments:db.comments.length,
      openReports,repComments,banned,
      plus:{active:plusSubs.length,revenue,newWeekPlus:newWeek,promo:db.plus.promoCodes.filter(c=>c.status==='active').length,expiring},
      regSeries:db.regSeries,
      maintenance:db.settings.maintenance,
      builder:{state:b.state,phase_text:b.phase_text,current:b.current,pages_done:b.pages_done,
        items_added:b.items_added,queue_total:b.queue_total,queue_left:b.queue_left,auto_resume:b.auto_resume},
      usage:keysUsageBars(),
      attention:[
        {icon:'alert',tone:'bad',t:`Открытых жалоб: ${openReports}`,s:repComments?'Есть и комментарии с жалобами':'Все обращения просмотрены',tab:'reports',show:openReports>0},
        {icon:'message',tone:'warn',t:`Комментариев с жалобами: ${repComments}`,s:'Модерация — раздел «Комментарии»',tab:'comments',show:repComments>0},
        {icon:'card',tone:'plus',t:`Подписок истекает в ближайшие 5 дней: ${expiring}`,s:'Напоминания отправятся автоматически (если включены)',tab:'plus',show:expiring>0},
        {icon:'wrench',tone:'info',t:'Режим обслуживания включён',s:db.settings.maintenance.msg||'без сообщения',tab:'settings',show:db.settings.maintenance.on},
        {icon:'ban',tone:'bad',t:'Сборщик: лимит API исчерпан',s:(b.auto_resume?'Автопродолжение включено — продолжится в 00:00':'Продолжи вручную или сбрось счётчик ключа'),tab:'builder',show:b.state==='quota'&&(CFG.role||'owner')==='owner'},
      ].filter(a=>a.show),
      feed:db.audit.slice(0,10),
    };
  }

  /* ---------- ключи API ---------- */
  const KEYS_API={api1:{dbKey:'kinopoisk_unofficial',limit:500,label:'API1 · Кинопоиск'},api2:{dbKey:'poiskkino',limit:200,label:'API2 · PoiskKino'}};
  const POOL_RU={site:'Сайт',builder:'Сборщик'};
  function maskKey(k){k=String(k||'');return k.length<=8?'••••'+k.slice(-2):k.slice(0,4)+'-••••-'+k.slice(-4)}
  function keysStatus(){
    const out={};
    for(const api of Object.keys(KEYS_API)){
      const src=DEMO.db.keys[KEYS_API[api].dbKey];
      out[api]={};
      for(const pool of ['site','builder']){
        const keys=(src[pool]||[]).map((k,i)=>({index:i,masked:maskKey(k.key),used:k.used,limit:k.limit,exhausted:k.used>=k.limit}));
        const total_limit=keys.reduce((s,k)=>s+k.limit,0);
        const total_remaining=keys.reduce((s,k)=>s+Math.max(0,k.limit-k.used),0);
        out[api][pool]={configured:keys.length>0,keys,total_limit,total_remaining};
      }
    }
    out.tmdb_masked=DEMO.db.keys.tmdb?maskKey(DEMO.db.keys.tmdb):'';
    return out;
  }
  function keysUsageBars(){
    const st=keysStatus(),out={};
    for(const api of Object.keys(KEYS_API)){
      out[api]={};
      for(const pool of ['site','builder']){
        const g=st[api][pool];
        out[api][pool]={configured:g.configured,total_limit:g.total_limit,total_remaining:g.total_remaining};
      }
    }
    return out;
  }
  function bumpHist(api,pool,count){
    const day=_iso(T0);
    const h=DEMO.db.keys.history;
    const rec=h.find(x=>x.day===day&&x.api===api&&x.pool===pool);
    if(rec)rec.count+=count;else h.push({day,api,pool,count});
  }
  /* списать need запросов с пула builder — false, если не хватило */
  function useBuilderKeys(api,need){
    const arr=DEMO.db.keys[KEYS_API[api].dbKey].builder;
    let left=need;
    for(let i=0;i<arr.length&&left>0;i++){const k=arr[i];const can=k.limit-k.used;if(can>0){const take=Math.min(can,left);k.used+=take;left-=take}}
    bumpHist(api,'builder',need-left);
    return left===0;
  }

  /* ---------- маршруты ---------- */
  const R=[];                                        /* [метод, шаблон, fn, perm] */
  const route=(m,p,fn,perm)=>R.push([m,p,fn,perm]);
  const match=(p,tpl)=>{                             /* '/api/admin/users/:id/ban' */
    const a=p.split('/').filter(Boolean),b=tpl.split('/').filter(Boolean);
    if(a.length!==b.length)return null;
    const params={};
    for(let i=0;i<a.length;i++){
      if(b[i].startsWith(':'))params[b[i].slice(1)]=decodeURIComponent(a[i]);
      else if(a[i]!==b[i])return null;
    }
    return params;
  };

  /* --- авторизация --- */
  route('POST','/api/admin/login',(p,q,b)=>{
    const login=String((b&&b.login)||'').trim().toLowerCase();
    const pwd=String((b&&b.password)||'');
    const acc=(DEMO.db.staff||[]).find(s=>s.login.toLowerCase()===login);
    if(!acc||acc.pwd!==pwd){
      _audit('Неудачный вход в админку',login||'—','логин или пароль неверны');
      throw new Error('неверный логин или пароль');
    }
    _audit('Вход в админку',acc.login,ROLE_LABEL(acc.role));
    return {token:'demo_'+_randToken(24),admin:acc.login,role:acc.role,name:acc.name};
  });
  route('POST','/api/admin/logout',()=>{return {ok:true}});

  /* --- аккаунты администраторов (только владелец) --- */
  const ROLE_LABEL=r=>r==='owner'?'владелец':'модератор';
  route('GET','/api/admin/staff',()=>({
    items:(DEMO.db.staff||[]).map(s=>({login:s.login,name:s.name,role:s.role,created:s.created,pwd_masked:maskKey(s.pwd)}))
  }),'owner');
  route('POST','/api/admin/staff',(p,q,b)=>{
    const login=String((b&&b.login)||'').trim().toLowerCase();
    if(!/^[a-z0-9_.-]{3,24}$/.test(login))throw new Error('логин: 3–24 символа, латиница/цифры/._-');
    if((DEMO.db.staff||[]).some(s=>s.login.toLowerCase()===login))throw new Error('такой логин уже есть');
    if(!['owner','moderator'].includes(b.role))throw new Error('роль: owner или moderator');
    const generated=!b.password;
    const pwd=generated?('Kv-'+_randToken(8)):String(b.password);
    DEMO.db.staff.push({login,name:(b&&b.name)||login,role:b.role,pwd,created:_iso(now())});
    _audit('Создан админ',login,ROLE_LABEL(b.role));
    const out={login};
    if(generated)out.temp_password=pwd;
    return out;
  },'owner');
  route('POST','/api/admin/staff/:login/update',(p,q,b)=>{
    const s=(DEMO.db.staff||[]).find(x=>x.login.toLowerCase()===p.login.toLowerCase());
    if(!s)throw new Error('админ не найден');
    if(b.role){
      if(!['owner','moderator'].includes(b.role))throw new Error('роль: owner или moderator');
      if(s.role==='owner'&&b.role!=='owner'&&DEMO.db.staff.filter(x=>x.role==='owner').length<=1)throw new Error('нельзя разжаловать последнего владельца');
      s.role=b.role;
    }
    if(b.name)s.name=b.name;
    _audit('Изменён админ',s.login,(b.role?'роль → '+ROLE_LABEL(s.role):'профиль'));
    return {ok:true};
  },'owner');
  route('POST','/api/admin/staff/:login/reset-password',(p)=>{
    const s=(DEMO.db.staff||[]).find(x=>x.login.toLowerCase()===p.login.toLowerCase());
    if(!s)throw new Error('админ не найден');
    const pwd='Kv-'+_randToken(8);s.pwd=pwd;
    _audit('Сброшен пароль админа',s.login,'одноразовый пароль выдан');
    return {temp_password:pwd};
  },'owner');
  route('POST','/api/admin/staff/:login/remove',(p)=>{
    const s=(DEMO.db.staff||[]).find(x=>x.login.toLowerCase()===p.login.toLowerCase());
    if(!s)throw new Error('админ не найден');
    if(s.login===(CFG.admin||''))throw new Error('нельзя удалить собственный аккаунт');
    if(s.role==='owner'&&DEMO.db.staff.filter(x=>x.role==='owner').length<=1)throw new Error('нельзя удалить последнего владельца');
    DEMO.db.staff=DEMO.db.staff.filter(x=>x!==s);
    _audit('Удалён админ',s.login,ROLE_LABEL(s.role));
    return {ok:true};
  },'owner');

  /* --- обзор --- */
  route('GET','/api/admin/overview',()=>overview());

  /* --- пользователи --- */
  route('GET','/api/admin/users',(p,q)=>usersList(q));
  route('GET','/api/admin/users/:id',(p)=>{
    const u=_byId(DEMO.db.users,p.id);
    if(!u)throw new Error('пользователь не найден');
    return {user:userBrief(u),sessions:u.sessions||[],};
  });
  route('POST','/api/admin/users/:id/ban',(p,q,b)=>{
    const u=_byId(DEMO.db.users,p.id);if(!u)throw new Error('пользователь не найден');
    if(u.role==='owner')throw new Error('владельца забанить нельзя');
    u.status='banned';u.banReason=(b&&b.reason)||'нарушение правил';
    u.bannedUntil=b&&b.days?isoOff(+b.days):'';
    _audit('Бан пользователя',`${u.id} ${u.nick}`,u.banReason+(u.bannedUntil?` · до ${u.bannedUntil}`:' · навсегда'));
    return {ok:true};
  });
  route('POST','/api/admin/users/:id/unban',(p)=>{
    const u=_byId(DEMO.db.users,p.id);if(!u)throw new Error('пользователь не найден');
    u.status='active';u.banReason='';u.bannedUntil='';
    _audit('Разбан пользователя',`${u.id} ${u.nick}`,'');return {ok:true};
  });
  route('POST','/api/admin/users/:id/role',(p,q,b)=>{
    const u=_byId(DEMO.db.users,p.id);if(!u)throw new Error('пользователь не найден');
    if(!['user','moderator','owner'].includes(b.role))throw new Error('неизвестная роль');
    const was=u.role;u.role=b.role;
    _audit('Смена роли',`${u.id} ${u.nick}`,`${was} → ${b.role}`);return {ok:true};
  },'owner');
  route('POST','/api/admin/users/:id/logout-all',(p)=>{
    const u=_byId(DEMO.db.users,p.id);if(!u)throw new Error('пользователь не найден');
    const n=(u.sessions||[]).length;u.sessions=[];
    _audit('Сессии завершены',`${u.id} ${u.nick}`,n+' шт.');return {killed:n};
  });
  route('POST','/api/admin/users/:id/reset-password',(p)=>{
    const u=_byId(DEMO.db.users,p.id);if(!u)throw new Error('пользователь не найден');
    const pwd='Kv-'+_randToken(8);
    _audit('Сброс пароля',`${u.id} ${u.nick}`,'временный пароль выдан');return {temp_password:pwd};
  });
  route('POST','/api/admin/users/:id/plus',(p,q,b)=>{
    const u=_byId(DEMO.db.users,p.id);if(!u)throw new Error('пользователь не найден');
    const plan=(b&&b.plan)||'month',months=plan==='year'?12:plan==='q'?3:1;
    const base=(u.plus&&_daysUntil(u.plus.until)>0)?u.plus.until:isoOff(0);
    u.plus={plan,until:_addMonths(base,+(b&&b.months||months)),auto:false,canceled:false};
    _audit('Выдан Kuvion+',`${u.id} ${u.nick}`,plan+' до '+u.plus.until);return {ok:true,until:u.plus.until};
  });
  route('POST','/api/admin/users/:id/plus/off',(p)=>{
    const u=_byId(DEMO.db.users,p.id);if(!u)throw new Error('пользователь не найден');
    u.plus=null;
    _audit('Отключён Kuvion+',`${u.id} ${u.nick}`,'');return {ok:true};
  });
  route('POST','/api/admin/users/:id/clear-history',(p)=>{
    const u=_byId(DEMO.db.users,p.id);if(!u)throw new Error('пользователь не найден');
    u.stats.watched=0;
    _audit('История очищена',`${u.id} ${u.nick}`,'');return {ok:true};
  });
  route('GET','/api/admin/users/:id/export',(p)=>{
    const u=_byId(DEMO.db.users,p.id);if(!u)throw new Error('пользователь не найден');
    _audit('Экспорт данных пользователя',`${u.id} ${u.nick}`,'GDPR-выгрузка');
    return {user:u,comments:DEMO.db.comments.filter(c=>c.authorId===u.id).map(c=>c.id)};
  });
  route('DELETE','/api/admin/users/:id',(p)=>{
    const i=DEMO.db.users.findIndex(u=>u.id===p.id);
    if(i<0)throw new Error('пользователь не найден');
    const [u]=DEMO.db.users.splice(i,1);
    _audit('Удалён аккаунт',`${u.id} ${u.nick}`,'данные и комментарии удалены');
    return {ok:true};
  },'owner');

  /* --- каталог --- */
  route('GET','/api/admin/catalog/list',(p,q)=>{
    const items=catalogFilter(q);
    const ps=Math.min(+(q.page_size||50),10000),page=Math.max(+(q.page||1),1);
    return {items:items.slice((page-1)*ps,page*ps),total:items.length,page,pages:Math.max(1,Math.ceil(items.length/ps))};
  });
  route('GET','/api/admin/catalog/item',(p,q)=>{
    const t=_byId(DEMO.db.titles,q.id);if(!t)throw new Error('тайтл не найден');
    return {item:t};
  });
  route('POST','/api/admin/catalog/create',(p,q,b)=>{
    if(!b||!b.title)throw new Error('укажи название');
    const id='t'+(DEMO.db.titles.length+1)+'-'+_randToken(3).toLowerCase();
    const t=Object.assign({id,orig:'',year:0,genres:[],rating:0,poster:'',kpId:'',imdbId:'',tmdbId:'',kodikId:'',castIds:[],desc:'-',added:isoOff(0),views:0},b);
    DEMO.db.titles.unshift(t);
    _audit('Создан тайтл',id,`${t.title} · ${t.type} · ${t.year||'—'}`);
    return {id};
  });
  route('POST','/api/admin/catalog/update',(p,q,b)=>{
    const t=_byId(DEMO.db.titles,b.id);if(!t)throw new Error('тайтл не найден');
    Object.assign(t,b.fields||{});
    _audit('Изменён тайтл',t.id,Object.keys(b.fields||{}).join(', '));
    return {ok:true};
  });
  route('POST','/api/admin/catalog/delete',(p,q,b)=>{
    let ids=b.ids||[];
    if(b.query){ids=catalogFilter({query:b.query}).map(t=>t.id)}
    const n0=DEMO.db.titles.length;
    DEMO.db.titles=DEMO.db.titles.filter(t=>!ids.includes(t.id));
    const del=n0-DEMO.db.titles.length;
    _audit('Удалены тайтлы',ids.length<=3?ids.join(', '):ids.length+' шт.',del+' удалено');
    return {deleted:del};
  });
  route('POST','/api/admin/catalog/recheck',(p,q,b)=>{
    const t=_byId(DEMO.db.titles,b.id);if(!t)throw new Error('тайтл не найден');
    _audit('Пересканирован тайтл',t.id,t.title);return {ok:true};
  });

  /* --- манга --- */
  route('GET','/api/admin/manga/list',(p,q)=>{
    const items=mangaFilter(q);
    const ps=Math.min(+(q.page_size||50),10000),page=Math.max(+(q.page||1),1);
    return {items:items.slice((page-1)*ps,page*ps),total:items.length,page,pages:Math.max(1,Math.ceil(items.length/ps))};
  });
  route('GET','/api/admin/manga/item',(p,q)=>{
    const m=_byId(DEMO.db.manga,q.id);if(!m)throw new Error('манга не найдена');
    return {item:m};
  });
  route('POST','/api/admin/manga/create',(p,q,b)=>{
    if(!b||!b.title)throw new Error('укажи название');
    const id='m-'+_randToken(5).toLowerCase();
    const m=Object.assign({id,orig:'',author:'',chapters:0,volumes:0,status:'ongoing',tags:[],poster:'',year:2020,rating:0,plusEarly:false,desc:'-',added:isoOff(0)},b);
    DEMO.db.manga.unshift(m);
    _audit('Добавлена манга',id,`${m.title} · ${m.author}`);return {id};
  });
  route('POST','/api/admin/manga/update',(p,q,b)=>{
    const m=_byId(DEMO.db.manga,b.id);if(!m)throw new Error('манга не найдена');
    Object.assign(m,b.fields||{});
    _audit('Изменена манга',m.id,Object.keys(b.fields||{}).join(', '));return {ok:true};
  });
  route('POST','/api/admin/manga/delete',(p,q,b)=>{
    const ids=b.ids||[];
    DEMO.db.manga=DEMO.db.manga.filter(m=>!ids.includes(m.id));
    _audit('Удалена манга',ids.join(', '),'');return {deleted:ids.length};
  });

  /* --- персоны --- */
  route('GET','/api/admin/people/list',(p,q)=>{
    let items=DEMO.db.people.slice();
    if(q.query){const s=q.query.toLowerCase();items=items.filter(x=>x.name.toLowerCase().includes(s)||(x.orig||'').toLowerCase().includes(s)||(x.realName||'').toLowerCase().includes(s))}
    if(q.role)items=items.filter(x=>x.role===q.role);
    const total=items.length,ps=Math.min(+(q.page_size||50),10000),page=Math.max(+(q.page||1),1);
    return {items:items.slice((page-1)*ps,page*ps),total,page,pages:Math.max(1,Math.ceil(total/ps))};
  });
  route('GET','/api/admin/people/item',(p,q)=>{
    const x=_byId(DEMO.db.people,q.id);if(!x)throw new Error('персона не найдена');
    return {item:x};
  });
  route('POST','/api/admin/people/create',(p,q,b)=>{
    if(!b||!b.name)throw new Error('укажи имя');
    const id='p-'+_randToken(4).toLowerCase();
    const x=Object.assign({id,orig:'',role:'actor',country:'',born:'',knownFor:[],photo:''},b);
    DEMO.db.people.unshift(x);
    _audit('Создана персона',id,`${x.name} · ${x.role}`);return {id};
  });
  route('POST','/api/admin/people/update',(p,q,b)=>{
    const x=_byId(DEMO.db.people,b.id);if(!x)throw new Error('персона не найдена');
    Object.assign(x,b.fields||{});
    _audit('Изменена персона',x.id,x.name);return {ok:true};
  });
  route('POST','/api/admin/people/delete',(p,q,b)=>{
    const x=_byId(DEMO.db.people,b.id);if(!x)throw new Error('персона не найдена');
    DEMO.db.people=DEMO.db.people.filter(y=>y.id!==b.id);
    _audit('Удалена персона',x.id,x.name);return {deleted:1};
  });

  /* --- подборки --- */
  route('GET','/api/admin/collections/list',(p,q)=>{
    let items=DEMO.db.collections.slice();
    if(q.query){const s=q.query.toLowerCase();items=items.filter(c=>c.title.toLowerCase().includes(s))}
    if(q.status)items=items.filter(c=>c.status===q.status);
    items.sort((a,b)=>(b.updated||'').localeCompare(a.updated||''));
    const total=items.length,ps=Math.min(+(q.page_size||50),10000),page=Math.max(+(q.page||1),1);
    return {items:items.slice((page-1)*ps,page*ps).map(c=>Object.assign({},c,{authorNick:(_byId(DEMO.db.users,c.authorId)||{nick:'?'}).nick})),total,page,pages:Math.max(1,Math.ceil(total/ps))};
  });
  const collAct=(id,fn,label)=>{
    const c=_byId(DEMO.db.collections,id);if(!c)throw new Error('подборка не найдена');
    fn(c);_audit(label,`${c.id} «${c.title}»`,'');
    return {ok:true};
  };
  route('POST','/api/admin/collections/:id/pin',(p)=>collAct(p.id,c=>c.status='pinned','Закреплена подборка'));
  route('POST','/api/admin/collections/:id/unpin',(p)=>collAct(p.id,c=>c.status='active','Снято закрепление'));
  route('POST','/api/admin/collections/:id/hide',(p)=>collAct(p.id,c=>c.status='hidden','Скрыта подборка'));
  route('POST','/api/admin/collections/:id/unhide',(p)=>collAct(p.id,c=>c.status='active','Возвращена подборка'));
  route('POST','/api/admin/collections/:id/delete',(p)=>{
    const c=_byId(DEMO.db.collections,p.id);if(!c)throw new Error('подборка не найдена');
    DEMO.db.collections=DEMO.db.collections.filter(x=>x.id!==p.id);
    _audit('Удалена подборка',`${c.id} «${c.title}»`,'');return {ok:true};
  });

  /* --- комментарии --- */
  route('GET','/api/admin/comments/list',(p,q)=>{
    const items=commentsFilter(q);
    const ps=Math.min(+(q.page_size||15),10000),page=Math.max(+(q.page||1),1);
    const withCtx=items.slice((page-1)*ps,page*ps).map(c=>{
      let where='сайт';
      if(c.targetType==='title'){const t=_byId(DEMO.db.titles,c.targetId);where=t?t.title:'тайтл ?'+c.targetId}
      else if(c.targetType==='manga'){const m=_byId(DEMO.db.manga,c.targetId);where=m?m.title:'манга ?'+c.targetId}
      else if(c.targetType==='collection'){const x=_byId(DEMO.db.collections,c.targetId);where='подборка «'+(x?x.title:'?')+'»'}
      const u=_byId(DEMO.db.users,c.authorId)||{nick:'удалён',role:'user',status:'deleted'};
      return Object.assign({},c,{where,authorNick:u.nick,authorStatus:u.status,authorRole:u.role});
    });
    return {items:withCtx,total:items.length,page,pages:Math.max(1,Math.ceil(items.length/ps))};
  });
  route('POST','/api/admin/comments/:id/delete',(p)=>{
    const c=_byId(DEMO.db.comments,p.id);if(!c)throw new Error('комментарий не найден');
    c.status='deleted';
    _audit('Скрыт комментарий',c.id,c.where||'');return {ok:true};
  });
  route('POST','/api/admin/comments/:id/restore',(p)=>{
    const c=_byId(DEMO.db.comments,p.id);if(!c)throw new Error('комментарий не найден');
    c.status='visible';c.reports=0;
    _audit('Восстановлен комментарий',c.id,'');return {ok:true};
  });
  route('POST','/api/admin/comments/:id/ban-author',(p,q,b)=>{
    const c=_byId(DEMO.db.comments,p.id);if(!c)throw new Error('комментарий не найден');
    const u=_byId(DEMO.db.users,c.authorId);
    if(!u)throw new Error('автор уже удалён');
    if(u.role==='owner')throw new Error('владельца забанить нельзя');
    u.status='banned';u.banReason=(b&&b.reason)||'нарушение в комментариях';u.bannedUntil='';
    DEMO.db.comments.forEach(x=>{if(x.authorId===u.id)x.status='deleted'});
    _audit('Бан автора комментария',`${u.id} ${u.nick}`,u.banReason);
    return {ok:true};
  });

  /* --- жалобы --- */
  route('GET','/api/admin/reports',(p,q)=>{
    const status=q.status||'open';
    const items=DEMO.db.reports.filter(r=>r.status===status).map(r=>{
      const u=_byId(DEMO.db.users,r.fromId)||{nick:'удалён'};
      let where='';
      if(r.targetType==='title'){const t=_byId(DEMO.db.titles,r.targetId);where=t?t.title:''}
      else if(r.targetType==='manga'){const m=_byId(DEMO.db.manga,r.targetId);where=m?m.title:''}
      else if(r.targetType==='comment'){where='комментарий '+r.targetId}
      else if(r.targetType==='site')where='сайт';
      return Object.assign({},r,{fromNick:u.nick,where});
    }).sort((a,b)=>b.ts-a.ts);
    return {items,open:DEMO.db.reports.filter(r=>r.status==='open').length};
  });
  const repAct=(id,fn,label)=>{
    const r=_byId(DEMO.db.reports,id);if(!r)throw new Error('жалоба не найдена');
    fn(r);_audit(label,id,r.text.slice(0,60));return {ok:true};
  };
  route('POST','/api/admin/reports/:id/fix',(p)=>repAct(p.id,r=>r.status='fixed','Жалоба исправлена'));
  route('POST','/api/admin/reports/:id/dismiss',(p)=>repAct(p.id,r=>r.status='dismissed','Жалоба отклонена'));
  route('POST','/api/admin/reports/bulk',(p,q,b)=>{
    const act=(b&&b.action)||'dismiss';
    const open=DEMO.db.reports.filter(r=>r.status==='open');
    if(act==='delete'){DEMO.db.reports=DEMO.db.reports.filter(r=>r.status!=='open')}
    else{open.forEach(r=>r.status='dismissed')}
    _audit('Жалобы массово',act==='delete'?'удалены':'отклонены',open.length+' шт.');
    return {done:open.length};
  });

  /* --- уведомления --- */
  route('GET','/api/admin/notifications/history',()=>({items:DEMO.db.notifsHistory,auto:DEMO.db.settings.auto}),'owner');
  route('POST','/api/admin/notifications/send',(p,q,b)=>{
    if(!b||!b.title)throw new Error('укажи заголовок');
    const audience=b.audience||'all';
    let delivered=DEMO.db.users.length;
    if(audience==='plus')delivered=subsActive().length;
    if(audience==='free')delivered-=subsActive().length;
    DEMO.db.notifsHistory.unshift({id:'n'+(DEMO.db.notifsHistory.length+1),title:b.title,text:b.text||'',audience,kind:b.kind||'info',sentAt:now(),delivered,read:0});
    _audit('Рассылка','«'+b.title+'»','аудитория: '+audience+', доставка '+delivered);
    return {delivered};
  },'owner');
  route('POST','/api/admin/notifications/auto',(p,q,b)=>{
    Object.assign(DEMO.db.settings.auto,b||{});
    _audit('Авто-уведомления','настройки',JSON.stringify(DEMO.db.settings.auto));
    return {ok:true};
  },'owner');

  /* --- Kuvion+ --- */
  route('GET','/api/admin/plus/subscriptions',(p,q)=>{
    let items=subsActive();
    if(q.query){const s=q.query.toLowerCase();items=items.filter(x=>x.nick.toLowerCase().includes(s))}
    const total=items.length,ps=Math.min(+(q.page_size||50),10000),page=Math.max(+(q.page||1),1);
    return {items:items.slice((page-1)*ps,page*ps),total,page,pages:Math.max(1,Math.ceil(total/ps))};
  },'owner');
  route('POST','/api/admin/plus/plans',(p,q,b)=>{
    ['month','q','year'].forEach(k=>{if(b&&b[k]!==undefined)DEMO.db.plus.plans[k]=+b[k]});
    _audit('Тарифы Kuvion+',JSON.stringify(DEMO.db.plus.plans),'');return {ok:true};
  },'owner');
  route('POST','/api/admin/plus/codes',(p,q,b)=>{
    const code='KUVION-'+_randToken(4)+'-'+_randToken(4);
    const id='pc'+(DEMO.db.plus.promoCodes.length+1);
    DEMO.db.plus.promoCodes.unshift({id,masked:'KUVION-••••-'+code.slice(-4),plan:(b&&b.plan)||'month',uses:+(b&&b.uses)||1,used:0,note:(b&&b.note)||'',status:'active',created:isoOff(0)});
    _audit('Выпущен промо-код',id,'план '+(b&&b.plan||'month')+', активаций '+(b&&b.uses||1));
    return {code};
  },'owner');
  route('POST','/api/admin/plus/codes/:id/revoke',(p)=>{
    const c=_byId(DEMO.db.plus.promoCodes,p.id);if(!c)throw new Error('код не найден');
    c.status='revoked';
    _audit('Отозван промо-код',c.id,c.note);return {ok:true};
  },'owner');
  route('GET','/api/admin/plus/transactions',(p,q)=>{
    const items=DEMO.db.plus.tx.map(t=>Object.assign({},t,{nick:(_byId(DEMO.db.users,t.userId)||{nick:'?'}).nick})).sort((a,b)=>b.ts-a.ts);
    return {items,plans:DEMO.db.plus.plans};
  },'owner');
  route('POST','/api/admin/plus/subscriptions/:id/extend',(p,q,b)=>{
    const u=_byId(DEMO.db.users,p.id.replace('sub-',''));if(!u||!u.plus)throw new Error('подписка не найдена');
    u.plus.until=_addMonths(u.plus.until,+(b&&b.months)||1);
    _audit('Продлена подписка',`${u.id} ${u.nick}`,'до '+u.plus.until);return {ok:true,until:u.plus.until};
  },'owner');
  route('POST','/api/admin/plus/subscriptions/:id/cancel',(p)=>{
    const u=_byId(DEMO.db.users,p.id.replace('sub-',''));if(!u||!u.plus)throw new Error('подписка не найдена');
    u.plus.auto=false;u.plus.canceled=true;
    _audit('Отменено продление',`${u.id} ${u.nick}`,'активна до '+u.plus.until);return {ok:true};
  },'owner');

  /* --- расписание --- */
  route('GET','/api/admin/schedule',()=>({items:DEMO.db.schedule,titles:DEMO.db.titles.map(t=>({id:t.id,title:t.title,orig:t.orig,type:t.type}))}));
  route('POST','/api/admin/schedule/create',(p,q,b)=>{
    if(!b||!b.title_id)throw new Error('выбери тайтл');
    const id='s'+(DEMO.db.schedule.length+1)+'-'+_randToken(3).toLowerCase();
    DEMO.db.schedule.push({id,titleId:b.title_id,season:+b.season||1,episode:+b.episode||1,dow:+b.dow,time:b.time||'19:00'});
    const t=_byId(DEMO.db.titles,b.title_id);
    _audit('Добавлен выпуск',id,t?`${t.title} · S${b.season}E${b.episode}`:'');return {id};
  });
  route('POST','/api/admin/schedule/:id/delete',(p)=>{
    const s=_byId(DEMO.db.schedule,p.id);if(!s)throw new Error('запись не найдена');
    DEMO.db.schedule=DEMO.db.schedule.filter(x=>x.id!==p.id);
    _audit('Удалён выпуск',p.id,'');return {ok:true};
  });

  /* --- доступ (только владелец) --- */
  route('GET','/api/admin/access/data',()=>({
    mode:DEMO.db.access.mode,
    codes:DEMO.db.access.codes.map(c=>Object.assign({},c,{issuedNick:(_byId(DEMO.db.users,c.issuedTo)||{nick:null}).nick})),
    logins:DEMO.db.access.logins.map(l=>Object.assign({},l,{nick:(_byId(DEMO.db.users,l.userId)||{nick:'?'}).nick})),
  }),'owner');
  route('POST','/api/admin/access/policy',(p,q,b)=>{
    if(!['open','codes','closed'].includes(b.mode))throw new Error('неизвестный режим');
    DEMO.db.access.mode=b.mode;
    _audit('Режим регистрации',b.mode,'');return {ok:true};
  },'owner');
  route('POST','/api/admin/access/codes',(p,q,b)=>{
    const code=(b&&b.custom)||('KUV-'+_randToken(4)+'-'+_randToken(4));
    const id='ic'+(DEMO.db.access.codes.length+1);
    DEMO.db.access.codes.unshift({id,masked:code.slice(0,code.length>4?4:2)+'-••••-'+code.slice(-4),label:(b&&b.label)||'',issuedTo:null,usedAt:null,status:'active',created:isoOff(0)});
    _audit('Выдан инвайт',id,b&&b.label||'');return {code};
  },'owner');
  route('POST','/api/admin/access/codes/:id/revoke',(p)=>{
    const c=_byId(DEMO.db.access.codes,p.id);if(!c)throw new Error('код не найден');
    c.status='revoked';
    _audit('Отозван инвайт',c.id,c.label);return {ok:true};
  },'owner');

  /* --- настройки --- */
  route('GET','/api/admin/settings',()=>DEMO.db.settings,'owner');
  route('POST','/api/admin/settings',(p,q,b)=>{
    const s=DEMO.db.settings;
    if(b.site)Object.assign(s.site,b.site);
    if(b.maintenance)Object.assign(s.maintenance,b.maintenance);
    if(b.flags)Object.assign(s.flags,b.flags);
    _audit('Настройки сохранены','site',Object.keys(b).join(', '));
    return {ok:true};
  },'owner');

  /* --- журнал --- */
  route('GET','/api/admin/audit',(p,q)=>{
    let items=DEMO.db.audit.slice();
    if(q.query){const s=q.query.toLowerCase();items=items.filter(a=>(a.action+' '+a.obj+' '+(a.detail||'')).toLowerCase().includes(s))}
    return {items:items.slice(0,Math.min(+(q.limit||100),500))};
  });

  /* --- бэкапы --- */
  route('GET','/api/admin/backups',()=>DEMO.db.backups,'owner');
  route('POST','/api/admin/backups/create',()=>{
    const size=(JSON.stringify(DEMO.db).length/1024/1024).toFixed(1)+' МБ';
    const item={id:'b'+(DEMO.db.backups.items.length+1),name:'backup-'+isoOff(0)+'.zip',ts:now(),size,contents:'users, catalog, manga, colls, tx'};
    DEMO.db.backups.items.unshift(item);
    if(DEMO.db.backups.items.length>10)DEMO.db.backups.items.length=10;
    _audit('Бэкап создан',item.name,size);
    return {name:item.name,size};
  },'owner');
  route('POST','/api/admin/backups/:id/restore',(p)=>{
    const b=_byId(DEMO.db.backups.items,p.id);if(!b)throw new Error('бэкап не найден');
    _audit('Восстановление из бэкапа',b.name,'');return {ok:true};
  },'owner');
  route('POST','/api/admin/backups/policy',(p,q,b)=>{
    DEMO.db.backups.auto=b.auto||'off';
    _audit('Политика бэкапов',DEMO.db.backups.auto,'');return {ok:true};
  },'owner');

  /* ---------- КЛЮЧИ API (только владелец) ---------- */
  route('GET','/api/admin/keys/status',()=>keysStatus(),'owner');
  route('GET','/api/admin/keys/history',(p,q)=>{
    const days=Math.min(+(q.days||14),60);
    const rows=DEMO.db.keys.history.slice(-days*4);
    return {rows};
  },'owner');
  route('POST','/api/admin/keys/save',(p,q,b)=>{
    let added=0;
    const push=(apiDbKey,pool,lines)=>{
      if(!Array.isArray(lines))return;
      const arr=DEMO.db.keys[apiDbKey][pool];
      lines.map(x=>String(x||'').trim()).filter(Boolean).forEach(k=>{
        if(!arr.some(x=>x.key===k)){arr.push({key:k,used:0,limit:KEYS_API[apiDbKey==='kinopoisk_unofficial'?'api1':'api2'].limit});added++}
      });
    };
    const inp=b||{};
    push('kinopoisk_unofficial','site',(inp.kinopoisk_unofficial||{}).site);
    push('kinopoisk_unofficial','builder',(inp.kinopoisk_unofficial||{}).builder);
    push('poiskkino','site',(inp.poiskkino||{}).site);
    push('poiskkino','builder',(inp.poiskkino||{}).builder);
    if(inp.tmdb)DEMO.db.keys.tmdb=String(inp.tmdb).trim();
    _audit('Ключи API','добавлено '+added,inp.tmdb?'в т.ч. TMDB':'');
    return {added};
  },'owner');
  route('POST','/api/admin/keys/test',(p,q,b)=>{
    const def=KEYS_API[b.api];if(!def)throw new Error('неизвестный API');
    const arr=DEMO.db.keys[def.dbKey][b.pool];
    const k=arr&&arr[+b.index];
    if(!k)throw new Error('ключ не найден');
    if(k.used>=k.limit)throw new Error('ключ исчерпан на сегодня — сбрось счётчик или жди 00:00');
    k.used++;bumpHist(b.api,b.pool,1);
    return {ok:true,message:'200 OK · источник отвечает',status:200,latency_ms:80+Math.floor(Math.random()*420)};
  },'owner');
  route('POST','/api/admin/keys/reset-day',(p,q,b)=>{
    const def=KEYS_API[b.api];if(!def)throw new Error('неизвестный API');
    const k=DEMO.db.keys[def.dbKey][b.pool][+b.index];
    if(!k)throw new Error('ключ не найден');
    k.used=0;
    _audit('Сброс дня ключа',b.api+'/'+b.pool+' #'+((+b.index)+1),'локальный счётчик');
    return {ok:true};
  },'owner');
  route('POST','/api/admin/keys/reset-day-all',()=>{
    let n=0;
    for(const api of Object.keys(KEYS_API)){
      for(const pool of ['site','builder']){
        (DEMO.db.keys[KEYS_API[api].dbKey][pool]||[]).forEach(k=>{if(k.used>0){k.used=0;n++}});
      }
    }
    _audit('Сброс дня всех ключей','локальные счётчики',n+' шт.');
    return {reset:n};
  },'owner');
  route('POST','/api/admin/keys/remove',(p,q,b)=>{
    const def=KEYS_API[b.api];if(!def)throw new Error('неизвестный API');
    const arr=DEMO.db.keys[def.dbKey][b.pool];
    const k=arr&&arr[+b.index];
    if(!k)throw new Error('ключ не найден');
    arr.splice(+b.index,1);
    _audit('Удалён ключ',b.api+'/'+b.pool,maskKey(k.key));
    return {removed:maskKey(k.key),left:arr.length};
  },'owner');

  /* ---------- СБОРЩИК КАТАЛОГА (только владелец) ---------- */
  route('GET','/api/admin/builder/status',()=>builderStatus(),'owner');
  route('POST','/api/admin/builder/start',(p,q,b)=>{
    const st=DEMO.db.builder;
    const src=b&&b.source;
    if(!BUILDER_SOURCES[src])throw new Error('неизвестный источник');
    st.source=src;st.state='running';st.pages_done=0;st.items_added=0;st.pool_idx=0;
    st.current='—';st.phase_text='Подготовка…';st.api_used=BUILDER_SOURCES[src].api;
    if(b.params&&typeof b.params.auto_resume==='boolean')st.auto_resume=b.params.auto_resume;
    const lines=(b.params&&b.params.urls?String(b.params.urls):'').split('\n').map(x=>x.trim()).filter(Boolean);
    if(src==='urls'&&lines.length){st.urls=lines;st.queue_total=lines.length}
    else{st.urls=[];st.queue_total=(DEMO.db.builderPool||[]).length}
    st.queue_left=st.queue_total;
    st.logs=[];
    bLog('▸ старт: '+BUILDER_SOURCES[src].ru+' ('+BUILDER_SOURCES[src].api.toUpperCase()+')');
    bLog('в очереди: '+st.queue_total+' позиций · ключи: '+BUILDER_SOURCES[src].api+'/builder');
    _audit('Сборщик запущен',BUILDER_SOURCES[src].ru,'');
    DemoBuilder.sync();
    return builderStatus();
  },'owner');
  route('POST','/api/admin/builder/pause',()=>{
    const st=DEMO.db.builder;
    if(st.state!=='running')throw new Error('сборщик не запущен');
    st.state='paused';bLog('пауза — прогресс сохранён, продолжи кнопкой «Продолжить»');
    _audit('Сборщик: пауза',BUILDER_SOURCES[st.source].ru,'страниц: '+st.pages_done);
    DemoBuilder.sync();return builderStatus();
  },'owner');
  route('POST','/api/admin/builder/resume',()=>{
    const st=DEMO.db.builder;
    if(st.state!=='paused'&&st.state!=='quota')throw new Error('нечего продолжать');
    if(st.state==='quota'){
      /* продолжение при исчерпанных ключах сбросит счётчики — как ручной сброс дня */
      (DEMO.db.keys[KEYS_API[st.api_used].dbKey].builder||[]).forEach(k=>k.used=0);
      bLog('ручное продолжение: дневные счётчики '+st.api_used+'/builder сброшены');
    }
    st.state='running';bLog('продолжаю сбор');
    _audit('Сборщик: продолжение',BUILDER_SOURCES[st.source].ru,'');
    DemoBuilder.sync();return builderStatus();
  },'owner');
  route('POST','/api/admin/builder/stop',()=>{
    const st=DEMO.db.builder;
    st.state='idle';st.phase_text='';st.current='—';st.queue_total=0;st.queue_left=0;
    bLog('стоп — прогон завершён вручную, очередь сброшена');
    _audit('Сборщик: стоп',BUILDER_SOURCES[st.source].ru,'+'+st.items_added+' тайтлов');
    DemoBuilder.sync();return builderStatus();
  },'owner');
  route('POST','/api/admin/builder/auto-resume',(p,q,b)=>{
    const st=DEMO.db.builder;
    st.auto_resume=!!b.enabled;
    bLog(b.enabled?'автопродолжение при сбросе лимита: ВКЛ':'автопродолжение при сбросе лимита: ВЫКЛ');
    _audit('Сборщик: автопродолжение',b.enabled?'вкл':'выкл','');
    DemoBuilder.sync();return builderStatus();
  },'owner');

  function builderStatus(){
    const st=DEMO.db.builder;
    return {
      state:st.state,source:st.source,source_ru:BUILDER_SOURCES[st.source]?BUILDER_SOURCES[st.source].ru:st.source,
      phase_text:st.phase_text,current:st.current,pages_done:st.pages_done,items_added:st.items_added,
      queue_total:st.queue_total,queue_left:st.queue_left,auto_resume:st.auto_resume,
      logs:st.logs,titles:DEMO.db.titles.length,
    };
  }
  function bLog(line){
    const st=DEMO.db.builder;
    const t=new Date();
    const hh=String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0')+':'+String(t.getSeconds()).padStart(2,'0');
    st.logs.push(hh+'  '+line);
    if(st.logs.length>250)st.logs.shift();
  }

  /* источники сборщика: какой API тратят и подписи */
  const BUILDER_SOURCES={
    top250_films:{api:'api1',ru:'Топ-250 лучших фильмов'},
    top100_popular:{api:'api1',ru:'Топ-100 популярных фильмов'},
    top250_series:{api:'api1',ru:'Топ-250 сериалов'},
    years:{api:'api1',ru:'По годам, по популярности'},
    premieres:{api:'api1',ru:'Кинопремьеры по месяцам'},
    releases:{api:'api1',ru:'Цифровые релизы по месяцам'},
    filter_v15:{api:'api2',ru:'Фильтр PoiskKino: тип + годы'},
    collection:{api:'api2',ru:'Коллекция PoiskKino по slug'},
    urls:{api:'api1',ru:'Ссылки / ID Кинопоиска'},
    fix_missing_ids:{api:'api1',ru:'Дозаполнение id для заглушек'},
  };

  /* ---------- диспетчер ---------- */
  function handle(path,method,body){
    const [pure,qs]=path.split('?');
    const q={};
    (qs||'').split('&').filter(Boolean).forEach(kv=>{const [k,v]=kv.split('=');q[k]=decodeURIComponent((v||'').replace(/\+/g,' '))});
    for(const [m,tpl,fn,perm] of R){
      const params=match(pure,tpl);
      if(params){
        if(m!==method)continue;
        if(perm==='owner'&&(CFG.role||'owner')!=='owner'){_deny()}
        let out;
        try{out=fn(params,q,body||{})}
        catch(err){demoSave();throw err}
        demoSave();setSideBadges();
        return out;
      }
    }
    throw new Error('демо-бэкенд: не найден маршрут '+method+' '+pure);
  }
  return {handle,useBuilderKeys,bLog};
})();

/* =====================================================================
   ДЕМО-ДВИЖОК СБОРЩИКА: тикает раз в ~2.2 с, пока state=running/quota,
   реально добавляет тайтлы в каталог и расходует ключи пула builder.
   ===================================================================== */
const DemoBuilder=(()=>{
  let _timer=null,_quotaTicks=0;
  const st=()=>DEMO.db.builder;
  const pool=()=>DEMO.db.builderPool||[];
  function tick(){
    if(CFG.mode!=='demo'||!DEMO.ready)return;
    const b=st();
    if(b.state==='quota'&&b.auto_resume){
      _quotaTicks++;
      if(_quotaTicks>=7){
        _quotaTicks=0;
        (DEMO.db.keys[b.api_used==='api1'?'kinopoisk_unofficial':'poiskkino'].builder||[]).forEach(k=>k.used=0);
        DemoBackend.bLog('00:00 · дневные квоты сброшены — продолжаю сбор');
        b.state='running';
        demoSave();
      }
      return;
    }
    if(b.state!=='running')return;
    const api=b.api_used||'api1';
    const need=60+Math.floor(Math.random()*70);      /* запросов на страницу (демо-масштаб) */
    if(!DemoBackend.useBuilderKeys(api,need)){
      b.state='quota';
      DemoBackend.bLog('все ключи '+api+'/builder исчерпаны — сбор остановлен (лимит на сегодня)');
      if(b.auto_resume)DemoBackend.bLog('автопродолжение включено: продолжится в 00:00 МСК');
      _audit('Сборщик: лимит',api+'/builder','исчерпаны');
      demoSave();return;
    }
    b.pages_done++;
    b.phase_text='Страница '+b.pages_done+' · '+(DEMO_BUILDER_SRC_RU[b.source]||b.source);
    if(b.queue_total)b.queue_left=Math.max(0,b.queue_left-1);
    /* каждая вторая страница приносит тайтл */
    if(b.pages_done%2===0&&pool().length){
      const cand=pool()[b.pool_idx%pool().length];b.pool_idx++;
      if(!DEMO.db.titles.some(t=>t.title===cand.title)){
        const id='bld-'+_randToken(4).toLowerCase();
        DEMO.db.titles.unshift(Object.assign({},cand,{id,imdbId:'',tmdbId:'',kodikId:'',castIds:[],added:new Date().toISOString().slice(0,10),views:0}));
        b.items_added++;
        b.current=cand.title+' ('+cand.year+')';
        DemoBackend.bLog('+ '+cand.title+' ('+cand.year+') → добавлен в каталог');
      }else{
        b.current=cand.title+' ('+cand.year+')';
        DemoBackend.bLog('= '+cand.title+' уже в каталоге — пропуск');
      }
    }
    if(b.queue_total&&b.queue_left===0){
      b.state='idle';b.phase_text='';
      DemoBackend.bLog('прогон завершён: +'+b.items_added+' '+plural(b.items_added,'тайтл','тайтла','тайтлов')+' за '+b.pages_done+' страниц');
      _audit('Сборщик завершён',DEMO_BUILDER_SRC_RU[b.source]||b.source,'+'+b.items_added+' тайтлов');
      sync();
    }
    demoSave();
  }
  function sync(){
    const b=st();
    const active=b.state==='running'||(b.state==='quota'&&b.auto_resume);
    if(active&&!_timer)_timer=setInterval(tick,2200);
    if(!active&&_timer){clearInterval(_timer);_timer=null}
  }
  function init(){if(CFG.mode!=='demo')return;sync()}
  return {sync,init};
})();
const DEMO_BUILDER_SRC_RU={top250_films:'Топ-250 фильмов',top100_popular:'Топ-100 популярных',top250_series:'Топ-250 сериалов',years:'по годам',premieres:'премьеры',releases:'релизы',filter_v15:'фильтр PoiskKino',collection:'коллекция PoiskKino',urls:'ссылки/ID',fix_missing_ids:'дозаполнение id'};

/* =================================================================
   из dashboard.js
   ================================================================= */
/* ---------- SVG-график регистраций ---------- */
function barChartSvg(values){
  const max=Math.max(...values,1),n=values.length;
  const W=Math.max(420,n*48),H=220,PB=28,PT=26,PX=2;
  const slot=(W-PX*2)/n,bw=Math.min(28,slot-10),base=H-PB,ch=base-PT;
  const T='font-family="Inter Tight,sans-serif" font-size="12"';
  let grid='';
  for(let k=0;k<=2;k++){const y=base-ch*k/2;grid+=`<line x1="0" x2="${W}" y1="${y}" y2="${y}" style="stroke:var(${k?'--line':'--line-3'})"/>`}
  let bars='';
  values.forEach((v,i)=>{
    const h=Math.max(2,v/max*ch),x=PX+i*slot+(slot-bw)/2,y=base-h,now=i===n-1;
    bars+=`<g><title>${v}</title><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4" style="fill:var(${now?'--ink':'--bar'})"/>${now||v===max?`<text x="${(x+bw/2).toFixed(1)}" y="${(y-8).toFixed(1)}" text-anchor="middle" ${T} font-weight="600" style="fill:var(--text)">${v}</text>`:''}</g>`;
  });
  const labels=[0,Math.floor(n/2),n-1].map(i=>{
    const d=new Date((T0-(n-1-i)*86400)*1000),x=PX+i*slot+slot/2;
    return `<text x="${x.toFixed(1)}" y="${H-8}" text-anchor="${i===0?'start':i===n-1?'end':'middle'}" ${T} style="fill:var(--text-3)">${d.getDate()}.${String(d.getMonth()+1).padStart(2,'0')}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="Регистрации по дням">${grid}${bars}${labels}</svg>`;
}

/* ---------- ОБЗОР ---------- */
async function loadDash(){
  const box=$('#dashTiles'),plusBox=$('#plusTiles'),chart=$('#regChart');
  box.innerHTML='<div class="spin"></div>';
  let d;
  try{d=await api('/api/admin/overview')}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  const jump=tab=>`activateTab('${tab}')`;
  box.innerHTML=`
    ${tileHtml(fmtNum(d.users),`пользователей`,'users')}
    ${tileHtml(fmtNum(d.online),`онлайн сейчас`,'','ok')}
    ${tileHtml(fmtNum(d.newWeek),'новых за неделю','users','')}
    ${tileHtml(fmtNum(d.titles),'тайтлов','catalog')}
    ${tileHtml(fmtNum(d.manga),'манги','manga')}
    ${tileHtml(fmtNum(d.people),'персон','people')}
    ${tileHtml(fmtNum(d.colls),'подборок','colls')}
    ${tileHtml(fmtNum(d.comments),'комментариев','comments')}
    ${tileHtml(fmtNum(d.openReports),'открытых жалоб','reports',d.openReports>0?'bad':'')}
    ${tileHtml(fmtNum(d.banned),'забанено','users','',true)}`;
  plusBox.innerHTML=`
    ${tileHtml(fmtNum(d.plus.active),'активных подписок','plus','acc')}
    ${tileHtml(fmtRub(d.plus.revenue),'выручка · 30 дней','plus','acc')}
    ${tileHtml(fmtNum(d.plus.expiring),'истекают ≤ 5 дней','plus',d.plus.expiring>0?'warn':'')}
    ${tileHtml(fmtNum(d.plus.promo),'промо-кодов активно','plus')}`;
  chart.innerHTML=barChartSvg(d.regSeries||[]);
  /* сборщик и квоты — только владельцу */
  const infraRow=$('#dashInfraRow');
  if(infraRow)infraRow.style.display=can('builder')?'':'none';
  if(can('builder')){
    renderDashBuilder(d.builder,d.titles);
    renderDashQuotas(d.usage);
  }
  const att=$('#dashAttention');
  att.innerHTML=d.attention&&d.attention.length?d.attention.map(a=>`
    <div class="att-i click" onclick="${jump(a.tab)}">
      <div class="ico ${esc(a.tone||'')}">${ICONS[a.icon]?ic(a.icon,18):esc(a.icon||'')}</div>
      <div class="bd"><div class="t">${esc(a.t)}</div><div class="s">${esc(a.s)}</div></div>
      <span class="att-go">${ic('chevron-right',16)}</span>
    </div>`).join(''):`<div class="empty"><b>Всё спокойно</b>Ничего не требует внимания</div>`;
  $('#dashFeed').innerHTML=d.feed.map(a=>`
    <div class="feed-i"><span class="tm">${fmtTime(a.ts)}</span><span class="tx"><b>${esc(a.admin)}</b> · ${esc(a.action)} — ${esc(a.obj)}${a.detail?` <span style="color:var(--text-3)">(${esc(a.detail)})</span>`:''}</span></div>`).join('')||'<div class="empty">Журнал пуст</div>';
}
function tileHtml(v,k,tab,cls,noClick){
  return `<div class="tile ${cls||''} ${tab&&!noClick?'click':''}" ${tab&&!noClick?`onclick="activateTab('${tab}')"`:''}><div class="v">${v}</div><div class="k">${esc(k)}</div></div>`;
}

/* ---------- сборщик и квоты на обзоре ---------- */
const BLD_ST_RU={idle:'ожидает',running:'собирает',paused:'на паузе',quota:'лимит API'};
function renderDashBuilder(b,titles){
  const box=$('#dashBuilder');if(!box||!b)return;
  const running=b.state==='running',paused=b.state==='paused',quota=b.state==='quota';
  box.innerHTML=`
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
      <span class="bld-badge st-${esc(b.state)}">${BLD_ST_RU[b.state]||b.state}</span>
      <span style="font-size:12px;color:var(--text-2);flex:1;min-width:120px">${esc(b.phase_text||(running?'сбор идёт':paused?'прогресс сохранён':quota?'ключи на сегодня исчерпаны':'не запускался'))}</span>
    </div>
    <div class="tiles" style="grid-template-columns:repeat(2,1fr)">
      ${tileHtml(fmtNum(b.items_added),'добавлено за прогон','builder','')}
      ${tileHtml(fmtNum(b.pages_done),'страниц пройдено')}
      ${b.queue_total?tileHtml(b.queue_left+' / '+b.queue_total,'осталось в очереди'):tileHtml('—','очередь пуста')}
      ${tileHtml(fmtNum(titles),'тайтлов в каталоге','catalog')}
    </div>
    <div style="display:flex;gap:7px;margin-top:12px;flex-wrap:wrap">
      ${running?`<button class="btn sm" onclick="builderAct('pause',loadDash)">${ic('pause',14)} Пауза</button>`:''}
      ${(paused||quota)?`<button class="btn sm" onclick="builderAct('resume',loadDash)">${ic('play',14)} Продолжить</button>`:''}
      ${running||paused||quota?`<button class="btn sm danger" onclick="builderAct('stop',loadDash)">${ic('stop',14)} Стоп</button>`:''}
      ${b.state==='idle'?`<button class="btn sm primary" onclick="activateTab('builder')">${ic('play',14)} Запустить сбор</button>`:''}
    </div>`;
}
function renderDashQuotas(u){
  const box=$('#dashQuotas');if(!box||!u)return;
  const bar=(label,sub,pool)=>{
    if(!pool||!pool.configured)return `<div class="qbar"><div class="lbl">${label}<small>${sub}</small></div><div class="qtrack"></div><div class="val" style="color:var(--text-3)">нет ключей</div></div>`;
    const rem=pool.total_remaining,lim=pool.total_limit;
    const pct=lim>0?Math.max(0,Math.min(100,rem/lim*100)):0;
    const cls=pct<=10?'bad':pct<=30?'warn':'';
    return `<div class="qbar"><div class="lbl">${label}<small>${sub}</small></div><div class="qtrack"><div class="qfill ${cls}" style="width:${pct.toFixed(1)}%"></div></div><div class="val">${fmtNum(rem)} / ${fmtNum(lim)}</div></div>`;
  };
  box.innerHTML=[
    bar('API1 · Кинопоиск','сайт',u.api1&&u.api1.site),
    bar('API1 · Кинопоиск','сборщик',u.api1&&u.api1.builder),
    bar('API2 · PoiskKino','сайт',u.api2&&u.api2.site),
    bar('API2 · PoiskKino','сборщик',u.api2&&u.api2.builder),
  ].join('');
}

/* =================================================================
   из users.js
   ================================================================= */
/* ---------- ПОЛЬЗОВАТЕЛИ ---------- */
let usersPage=1,usersPages=1;
function userStatusChip(u){
  if(u.status==='banned'){
    const until=u.bannedUntil?` до ${fmtDate(Math.floor(new Date(u.bannedUntil+'T12:00:00').getTime()/1000))}`:' · навсегда';
    return chip('бан'+until,'bad');
  }
  if(u.plus&&_daysUntilPub(u.plus.until)>=0)return `<span class="plus-chip">Kuvion+</span>`;
  return chip('активен','ok');
}
function _daysUntilPub(isoStr){return Math.ceil((new Date(isoStr+'T23:59:59').getTime()/1000-T0)/86400)}
const ROLE_RU_PUB={owner:'владелец',moderator:'модератор',user:'пользователь'};

async function loadUsers(page){
  usersPage=page||1;
  const q=$('#uQ').value.trim(),role=$('#uRole').value,status=$('#uStatus').value,
        plus=$('#uPlus').checked,ps=$('#uPageSize').value;
  const box=$('#usersTable');box.innerHTML='<div class="spin"></div>';
  const params=new URLSearchParams({query:q,role,status,plus:plus?'1':'',page:usersPage,page_size:ps});
  let d;
  try{d=await api('/api/admin/users?'+params)}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  usersPages=d.pages||1;
  $('#uPrev').disabled=usersPage<=1;$('#uNext').disabled=usersPage>=usersPages;
  $('#uPageInfo').textContent=`${d.total?((usersPage-1)*ps+1)+'–'+Math.min(usersPage*ps,d.total):0} из ${d.total}`;
  if(!d.items.length){box.innerHTML='<div class="empty"><b>Никого не найдено</b>Измени фильтры и попробуй снова</div>';return}
  box.innerHTML=`<table class="ctable"><thead><tr>
    <th>Пользователь</th><th>Роль</th><th>Статус</th><th>Регистрация</th><th>Был(а)</th><th>Активность</th><th></th>
  </tr></thead><tbody>${d.items.map(u=>`
    <tr style="cursor:pointer" onclick="openUserCard('${u.id}')">
      <td><div style="display:flex;gap:10px;align-items:center">${avatarHtml(u.nick)}<div><div class="t-title">${esc(u.nick)}</div><div class="t-sub">${esc(u.email)}</div></div></div></td>
      <td>${chip(ROLE_RU_PUB[u.role]||u.role,u.role==='owner'?'acc':u.role==='moderator'?'info':'mut')}</td>
      <td>${userStatusChip(u)}</td>
      <td style="white-space:nowrap">${fmtDate(u.reg)}</td>
      <td style="white-space:nowrap;color:${T0-u.lastSeen<600?'var(--ok)':'var(--text-2)'}">${T0-u.lastSeen<600?'<span class="dotlive"></span> сейчас':fmtTime(u.lastSeen)}</td>
      <td><div class="stats">${[['star','Избранное',u.stats.fav],['play','Смотрит',u.stats.watching],['clock','В планах',u.stats.planned],['check','Просмотрено',u.stats.watched],['message','Комментарии',u.stats.comments],['library','Подборки',u.stats.colls]].map(([i,t,n])=>`<span title="${t}">${ic(i,13)}${n}</span>`).join('')}</div></td>
      <td class="t-actions"><button class="btn sm" onclick="event.stopPropagation();openUserCard('${u.id}')">Карточка</button></td>
    </tr>`).join('')}</tbody></table>`;
}
function usersGo(delta){if(usersPage+delta>=1&&usersPage+delta<=usersPages)loadUsers(usersPage+delta)}

/* ---------- карточка пользователя ---------- */
async function openUserCard(id){
  let d;
  try{d=await api('/api/admin/users/'+id)}
  catch(e){toast(e.message,true);return}
  const u=d.user;
  const s=u.stats;
  const owner=isOwner();
  const roleSel=owner?`<select id="ucRole" style="width:auto;padding:7px 30px 7px 10px">${Object.keys(ROLE_RU_PUB).map(r=>`<option value="${r}" ${u.role===r?'selected':''}>${ROLE_RU_PUB[r]}</option>`).join('')}</select>`:'';
  openModal(`
    <div class="modal-h">
      <div style="display:flex;gap:13px;align-items:center;min-width:0">
        ${avatarHtml(u.nick,46)}
        <div style="min-width:0">
          <h3 style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(u.nick)}</h3>
          <div style="font-size:12px;color:var(--text-3)">${esc(u.name||'')} · ${esc(u.email)}</div>
        </div>
      </div>
      <button class="btn sm" onclick="closeModal()">Закрыть</button>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 14px">
      ${userStatusChip(u)}
      ${u.plus&&_daysUntilPub(u.plus.until)>=0?chip(`${u.plus.canceled?'отменена · до ':'активна до '}${fmtDate(Math.floor(new Date(u.plus.until+'T12:00:00').getTime()/1000))} · ${u.plus.auto?'автопродление':'без продления'}`,'acc'):''}
      ${u.status==='banned'&&u.banReason?chip('причина: '+u.banReason,'bad'):''}
    </div>
    <div class="kv">
      <div class="k">ID</div><div class="v mono">${esc(u.id)}</div>
      <div class="k">Регистрация</div><div class="v">${fmtDate(u.reg)}</div>
      <div class="k">Последний вход</div><div class="v">${fmtTime(u.lastSeen)}</div>
      <div class="k">Друзей</div><div class="v">${u.friends}</div>
      <div class="k">Сессии</div><div class="v">${(d.sessions||[]).length?d.sessions.map(s2=>`<div class="mono">${esc(s2.ip)} · ${esc(s2.ua)} · ${fmtTime(s2.last)}</div>`).join(''):'нет активных'}</div>
    </div>
    <div class="tiles" style="grid-template-columns:repeat(6,1fr);margin:10px 0 16px">
      ${tileHtml(s.fav,'избранное','',null,true)}
      ${tileHtml(s.watching,'смотрит','',null,true)}
      ${tileHtml(s.planned,'в планах','',null,true)}
      ${tileHtml(s.watched,'просмотрено','',null,true)}
      ${tileHtml(s.comments,'комментариев','',null,true)}
      ${tileHtml(s.colls,'подборок','',null,true)}
    </div>
    <div class="card" style="margin:0 0 14px;padding:14px">
      <div class="row" style="align-items:center">
        ${owner?`<div class="fix"><label>Роль</label>${roleSel}</div>
        <div class="fix"><button class="btn sm" onclick="userRole('${u.id}')">Применить роль</button></div>`:`<div class="fix"><label>Роль</label>${chip(ROLE_RU_PUB[u.role]||u.role,u.role==='owner'?'acc':u.role==='moderator'?'info':'mut')}<span class="hint" style="display:inline;margin:0 0 0 8px">меняет владелец</span></div>`}
      </div>
    </div>
    <div style="display:flex;gap:7px;flex-wrap:wrap">
      ${u.status==='banned'
        ?`<button class="btn sm" onclick="userUnban('${u.id}')">Разбанить</button>`
        :`<button class="btn sm danger" onclick="userBan('${u.id}')">Забанить</button>`}
      ${owner&&u.plus&&_daysUntilPub(u.plus.until)>=0
        ?`<button class="btn sm warn" onclick="userPlusOff('${u.id}')">Снять Kuvion+</button>`
        :owner?`<button class="btn sm" onclick="userPlusModal('${u.id}')">Выдать Kuvion+</button>`:''}
      <button class="btn sm" onclick="userLogoutAll('${u.id}')">Завершить сессии</button>
      <button class="btn sm" onclick="userResetPw('${u.id}')">Сбросить пароль</button>
      <button class="btn sm" onclick="userClearHist('${u.id}')">Очистить историю</button>
      <button class="btn sm" onclick="userExport('${u.id}')">Экспорт данных</button>
      ${owner?`<button class="btn sm danger" onclick="userDelete('${u.id}','${esc(u.nick)}')">Удалить аккаунт</button>`:''}
    </div>`,'wide');
}
async function userAction(path,okMsg,id){
  try{const r=await api(path,'POST',{});toast(okMsg+(r&&r.killed!==undefined?` (${r.killed} шт.)`:''));if(id)openUserCard(id);if(currentTab==='users')loadUsers(usersPage);if(currentTab==='dash')loadDash()}
  catch(e){toast(e.message,true)}
}
function userRole(id){
  const role=$('#ucRole').value;
  userAction(`/api/admin/users/${id}/role`,'Роль изменена',id);
}
async function userUnban(id){userAction(`/api/admin/users/${id}/unban`,'Пользователь разбанен',id)}
async function userLogoutAll(id){userAction(`/api/admin/users/${id}/logout-all`,'Сессии завершены',id)}
async function userClearHist(id){
  if(!await confirmBox('Очистить историю','История просмотров пользователя будет очищена безвозвратно. Списки и избранное не трогаем.','Очистить'))return;
  userAction(`/api/admin/users/${id}/clear-history`,'История очищена',id);
}
async function userResetPw(id){
  try{
    const r=await api(`/api/admin/users/${id}/reset-password`,'POST',{});
    showSecret('Временный пароль для входа:',r.temp_password,'Передай его пользователю лично — после входа он сменит пароль сам.');
  }catch(e){toast(e.message,true)}
}
async function userExport(id){
  try{
    const r=await api('/api/admin/users/'+id+'/export');
    showJson(r,'Экспорт данных пользователя');
  }catch(e){toast(e.message,true)}
}
async function userPlusOff(id){
  if(!await confirmBox('Снять Kuvion+','Подписка отключается вручную и без возврата средств. Пользователь теряет Plus-преимущества сразу.','Снять',true))return;
  userAction(`/api/admin/users/${id}/plus/off`,'Kuvion+ снят',id);
}
function userPlusModal(id){
  openModal(`
    <div class="modal-h"><h3>Выдать Kuvion+</h3></div>
    <p class="modal-sub">Подписка добавляется вручную — например, как компенсация или приз.</p>
    <label>План</label>
    <select id="upPlan"><option value="month">Месяц</option><option value="q">3 месяца</option><option value="year">Год</option></select>
    <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end">
      <button class="btn" onclick="closeModal()">Отмена</button>
      <button class="btn primary" onclick="userPlusDo('${id}')">Выдать</button>
    </div>`,'slim');
}
async function userPlusDo(id){
  const plan=$('#upPlan').value;
  closeModal();
  try{const r=await api(`/api/admin/users/${id}/plus`,'POST',{plan});toast('Kuvion+ выдан до '+r.until);openUserCard(id);if(currentTab==='plus')loadPlus()}
  catch(e){toast(e.message,true)}
}
async function userBan(id){
  openModal(`
    <div class="modal-h"><h3>Бан пользователя</h3></div>
    <label>Причина</label>
    <input id="ubReason" placeholder="спам, оскорбления, …">
    <div style="margin-top:10px"><label>Срок (дней, 0 = навсегда)</label><input type="number" id="ubDays" value="14" min="0"></div>
    <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end">
      <button class="btn" onclick="closeModal()">Отмена</button>
      <button class="btn danger" onclick="userBanDo('${id}')">Забанить</button>
    </div>
    <p class="hint">Бан не удаляет аккаунт: пользователь не сможет войти, но данные сохранятся.</p>`,'slim');
}
async function userBanDo(id){
  const reason=$('#ubReason').value.trim(),days=+$('#ubDays').value||0;
  closeModal();
  userAction(`/api/admin/users/${id}/ban`,'Пользователь забанен',id);
}
async function userDelete(id,nick){
  if(!await confirmBox('Удалить аккаунт','Аккаунт <b>'+esc(nick)+'</b> будет удалён вместе со списками, подборками и комментариями. Это действие необратимо.','Удалить навсегда',true))return;
  try{
    await api('/api/admin/users/'+id,'DELETE');
    closeModal();toast('Аккаунт удалён');
    if(currentTab==='users')loadUsers(usersPage);
  }catch(e){toast(e.message,true)}
}

/* =================================================================
   из content.js
   ================================================================= */
/* =====================================================================
   UI · Каталог, Манга, Персоны
   ===================================================================== */
'use strict';
const TYPE_RU={movie:'Фильм',series:'Сериал',anime:'Аниме',cartoon:'Мультфильм'};
const MANGA_ST={ongoing:'выходит',completed:'завершена',hiatus:'заморожена'};
const ROLE_RU={actor:'актёр',seiyuu:'сэйю',director:'режиссёр'};

/* ---------- КАТАЛОГ ---------- */
let catPage=1,catPages=1;
function catalogParams(){
  return {
    query:$('#catQ').value.trim(),type:$('#catType').value,
    year_from:$('#catY1').value,year_to:$('#catY2').value,
    no_poster:$('#catNoPoster').checked?'1':'',
    no_desc:$('#catNoDesc').checked?'1':'',
    no_kp:$('#catNoKp').checked?'1':'',
  };
}
async function loadCatalog(page){
  catPage=page||1;
  /* прогрев кэша персон: редактор тайтла берёт их для подсказок «В ролях» —
     к моменту клика «Редактировать» список уже будет готов */
  if(CFG.mode==='live')peopleListOnce();
  const ps=$('#catPageSize').value;
  const box=$('#catTable');box.innerHTML='<div class="spin"></div>';
  const params=new URLSearchParams(Object.assign({},catalogParams(),{page:catPage,page_size:ps}));
  let d;
  try{d=await api('/api/admin/catalog/list?'+params)}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  catPages=d.pages||1;
  $('#catCount').textContent='всего: '+fmtNum(d.total);
  $('#catPrev').disabled=catPage<=1;$('#catNext').disabled=catPage>=catPages;
  $('#catPageInfo').textContent=`${d.total?((catPage-1)*ps+1)+'–'+Math.min(catPage*ps,d.total):0} из ${d.total}`;
  if(!d.items.length){box.innerHTML='<div class="empty"><b>Ничего не найдено</b>Ослабь фильтры или создай тайтл</div>';return}
  box.innerHTML=`<table class="ctable"><thead><tr>
    <th></th><th>Название</th><th>Тип</th><th>Жанры</th><th>Рейтинг</th><th>ID</th><th>Добавлен</th><th></th>
  </tr></thead><tbody>${d.items.map(t=>`
    <tr id="crow-${esc(t.id)}">
      <td>${t.poster?`<img class="t-poster" src="${esc(t.poster)}" alt="" loading="lazy">`:'<div class="t-poster" style="display:flex;align-items:center;justify-content:center;color:var(--text-3);font-size:9px">нет</div>'}</td>
      <td><div class="t-title">${esc(t.title)}</div><div class="t-sub">${esc(t.orig||'')}${t.year?' · '+t.year:''} · ${fmtNum(t.views)} просм.</div></td>
      <td>${chip(TYPE_RU[t.type]||t.type,t.type==='anime'?'acc':t.type==='series'?'info':t.type==='cartoon'?'warn':'mut')}</td>
      <td class="t-sub" style="max-width:160px">${esc((t.genres||[]).join(', ')||'—')}</td>
      <td>${t.rating?`<span class="rate">${ic('star',12)}${t.rating.toFixed? t.rating.toFixed(1):t.rating}</span>`:'—'}</td>
      <td style="max-width:190px">${idTag('KP',t.kpId)}${idTag('IMDb',t.imdbId)}${idTag('TMDB',t.tmdbId)}${idTag('Kodik',t.kodikId)}</td>
      <td style="white-space:nowrap">${fmtDate(Math.floor(new Date(t.added+'T12:00:00').getTime()/1000))}</td>
      <td class="t-actions">
        <button class="btn sm icon" onclick="openTitleEdit('${esc(t.id)}')" title="Редактировать" aria-label="Редактировать">${ic('edit',14)}</button>
        <button class="btn sm icon" onclick="recheckTitle('${esc(t.id)}')" title="Пересканировать источники" aria-label="Пересканировать источники">${ic('refresh',14)}</button>
        <button class="btn sm icon" onclick="viewTitleJson('${esc(t.id)}')" title="Raw JSON" aria-label="Raw JSON">${ic('code',14)}</button>
        <button class="btn sm icon danger" onclick="deleteTitle('${esc(t.id)}','${esc(t.title).replace(/'/g,'&#39;')}')" title="Удалить" aria-label="Удалить">${ic('trash',14)}</button>
      </td>
    </tr>`).join('')}</tbody></table>`;
}
function catGo(delta){if(catPage+delta>=1&&catPage+delta<=catPages)loadCatalog(catPage+delta)}

/* один тайтл с бэкенда: точечный /catalog/item вместо выгрузки всего каталога.
   Каталог владельца больше 10 000 карточек — прежний способ (выгрузить
   page_size=10000 и искать на клиенте) половину тайтлов «не находил» и
   открывал редактор десятки секунд. Фолбэк — для старого бэкенда без /catalog/item. */
async function fetchTitleItem(id){
  try{
    const d=await api('/api/admin/catalog/item?id='+encodeURIComponent(id));
    return d.item||d||null;
  }catch(e){
    const d=await api('/api/admin/catalog/list?page=1&page_size=10000');
    return d.items.find(x=>x.id===id)||null;
  }
}
async function viewTitleJson(id){
  let t=null;
  try{t=await fetchTitleItem(id)}catch(e){toast(e.message,true);return}
  if(t)showJson(t,'Тайтл · '+id);
}
async function recheckTitle(id){
  try{await api('/api/admin/catalog/recheck','POST',{id});toast('Источники пересканируются — дай пару минут')}
  catch(e){toast(e.message,true)}
}
async function deleteTitle(id,title){
  if(!await confirmBox('Удалить тайтл','Карточка «<b>'+esc(title)+'</b>» исчезнет с сайта. Ссылки и история пользователей очистятся от неё.','Удалить',true))return;
  try{
    await api('/api/admin/catalog/delete','POST',{ids:[id]});
    toast('Тайтл удалён');loadCatalog(catPage);
  }catch(e){toast(e.message,true)}
}
async function deleteFilteredTitles(){
  if(!await confirmBox('Удалить найденное','Будут удалены ВСЕ тайтлы, попадающие под текущий фильтр (не только текущая страница). Проверь список перед удалением!','Удалить всё найденное',true))return;
  try{
    const p=new URLSearchParams(Object.assign({},catalogParams(),{page:1,page_size:10000}));
    const d=await api('/api/admin/catalog/list?'+p);
    const ids=d.items.map(t=>t.id);
    if(!ids.length){toast('Под фильтр ничего не попало');return}
    const r=await api('/api/admin/catalog/delete','POST',{ids});
    toast('Удалено: '+r.deleted);loadCatalog(1);
  }catch(e){toast(e.message,true)}
}

/* ---------- редактор тайтла (новый дизайн) ---------- */
let _TED=null;   /* состояние открытого редактора: {type, genres:[], cast:[{id,name}], people:[]} */

function tedPosterHtml(poster,phText){
  return `<div class="ted-poster" id="tedPosterBox">
    <img id="tedPosterImg" src="${esc(poster||'')}" alt="" style="display:${poster?'block':'none'}"
      onerror="this.style.display='none';document.getElementById('tedPosterPh').style.display='flex'">
    <div class="no" id="tedPosterPh" style="display:${poster?'none':'flex'}">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 8h5M2 16h5M17 8h5M17 16h5"/></svg>
      ${phText||'нет постера<br>(вставь URL ниже)'}
    </div>
  </div>`;
}
async function openTitleEdit(id){
  let t={id:'',title:'',orig:'',year:'',type:'movie',genres:[],rating:'',poster:'',kpId:'',imdbId:'',tmdbId:'',kodikId:'',desc:'',castIds:[],added:'',views:0};
  if(id){
    try{t=await fetchTitleItem(id)}
    catch(e){toast(e.message||'Не удалось загрузить тайтл',true);return}
    if(!t||!t.id){toast('Тайтл не найден',true);return}
  }
  _TED={
    type:t.type||'movie',
    genres:(t.genres||[]).slice(),
    cast:(t.castIds||[]).map(pid=>({id:pid,name:pid})),
    people:[],
  };
  openModal(`
    <div class="modal-h">
      <div class="ted-head">
        <img src="${esc(t.poster||'')}" alt="" onerror="this.style.visibility='hidden'">
        <div style="min-width:0">
          <h3>${id?'Редактирование тайтла':'Новый тайтл'}</h3>
          <div class="h-sub">${id
            ?`ID: <span class="mono">${esc(t.id)}</span> · добавлен ${fmtDate(Math.floor(new Date(t.added+'T12:00:00').getTime()/1000))} · ${fmtNum(t.views)} просмотров`
            :'карточка появится в каталоге сразу после сохранения'}</div>
        </div>
      </div>
      <button class="btn sm" onclick="closeModal()">Закрыть</button>
    </div>
    <div class="ted">
      <aside class="ted-side">
        ${tedPosterHtml(t.poster)}
        <div class="ted-tags" id="tedSideTags">${chip(TYPE_RU[_TED.type]||_TED.type,'acc')}${t.rating?chip('рейтинг '+(t.rating.toFixed?t.rating.toFixed(1):t.rating),'mut'):''}</div>
        <div class="side-b" style="display:flex;flex-direction:column;gap:7px">
          <div class="ted-kv"><span>Год</span><b>${esc(t.year||'—')}</b></div>
          <div class="ted-kv"><span>Жанров</span><b>${_TED.genres.length}</b></div>
          <div class="ted-kv"><span>В ролях</span><b>${_TED.cast.length}</b></div>
          <div style="margin-top:2px">${idTag('KP',t.kpId)}${idTag('IMDb',t.imdbId)}${idTag('TMDB',t.tmdbId)}${idTag('Kodik',t.kodikId)}</div>
          ${id?`<button class="btn sm danger block" style="margin-top:6px" onclick="tedDelete('${esc(t.id)}','${esc(t.title).replace(/'/g,'&#39;')}')">Удалить тайтл</button>`:''}
        </div>
      </aside>
      <div class="ted-main">
        <div class="fs">
          <div class="fs-h">Основное</div>
          <div class="grid2">
            <div><label>Название *</label><input id="etTitle" value="${esc(t.title)}" maxlength="120"></div>
            <div><label>Оригинальное название</label><input id="etOrig" value="${esc(t.orig||'')}"></div>
            <div><label>Год</label><input type="number" id="etYear" value="${esc(t.year||'')}" placeholder="2024"></div>
            <div><label>Рейтинг (0–10)</label><input type="number" step="0.1" min="0" max="10" id="etRating" value="${esc(t.rating||'')}"></div>
          </div>
          <div style="margin-top:10px"><label>Тип</label>
            <div class="seg" id="tedTypeSeg">${Object.keys(TYPE_RU).map(k=>`<button type="button" class="${_TED.type===k?'on':''}" onclick="tedType('${k}')">${TYPE_RU[k]}</button>`).join('')}</div>
          </div>
        </div>
        <div class="fs">
          <div class="fs-h">Жанры</div>
          <div class="chips-edit"><span class="chips-wrap" id="tedGenresChips"></span><input id="tedGenreIn" placeholder="жанр и Enter (например: Драма)"></div>
          <p class="hint" style="margin-top:6px">Enter или запятая добавляют жанр, крестик на чипе — убирает.</p>
        </div>
        <div class="fs">
          <div class="fs-h">В ролях (персоны)</div>
          <div class="chips-edit"><span class="chips-wrap" id="tedCastChips"></span><input id="tedCastIn" list="tedPeopleDl" placeholder="имя персоны и Enter"></div>
          <datalist id="tedPeopleDl">${_TED.people.map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist>
          <p class="hint" style="margin-top:6px">Подсказка появляется при вводе. Персоны берутся из раздела «Персоны» — если нужной нет, создай её там.</p>
        </div>
        <div class="fs">
          <div class="fs-h">Постер</div>
          <input id="etPoster" value="${esc(t.poster||'')}" placeholder="https://… (лучше свой CDN)" oninput="tedPosterInput(this.value)">
        </div>
        <div class="fs">
          <div class="fs-h">Внешние ID</div>
          <div class="grid2">
            <div><label>Кинопоиск ID</label><input id="etKp" value="${esc(t.kpId||'')}" placeholder="258267"></div>
            <div><label>IMDb ID</label><input id="etImdb" value="${esc(t.imdbId||'')}" placeholder="tt0816692"></div>
            <div><label>TMDB ID</label><input id="etTmdb" value="${esc(t.tmdbId||'')}" placeholder="157336"></div>
            <div><label>Kodik ID</label><input id="etKodik" value="${esc(t.kodikId||'')}" placeholder="video-12345"></div>
          </div>
          <p class="hint" style="margin-top:6px">Пустое поле = очистить. По KP ID подключается плеер, TMDB даёт метаданные, Kodik — видеопоток.</p>
        </div>
        <div class="fs">
          <div class="fs-h">Описание</div>
          <textarea id="etDesc" rows="5" maxlength="1500" oninput="document.getElementById('tedDescCnt').textContent=this.value.length+' / 1500 симв.'">${esc(t.desc&&t.desc!=='-'?t.desc:'')}</textarea>
          <div class="ted-cnt" id="tedDescCnt">${(t.desc&&t.desc!=='-'?t.desc:'').length} / 1500 симв.</div>
        </div>
      </div>
    </div>
    <div class="ted-foot">
      <span class="hint">Поиск и индексы пересчитаются автоматически после сохранения.</span>
      <button class="btn" onclick="closeModal()">Отмена</button>
      <button class="btn primary" onclick="saveTitleEdit('${id?esc(t.id):''}')">Сохранить</button>
    </div>`,'wide');
  tedRenderChips();
  /* Enter/запятая в поле жанров, Enter в поле персон */
  const gin=$('#tedGenreIn');
  gin.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===','){
      e.preventDefault();
      const v=gin.value.trim().replace(/,+$/,'');
      if(v){if(!_TED.genres.some(g=>g.toLowerCase()===v.toLowerCase()))_TED.genres.push(v);gin.value='';tedRenderChips()}
    }
  });
  const cin=$('#tedCastIn');
  cin.addEventListener('keydown',e=>{
    if(e.key!=='Enter')return;
    e.preventDefault();
    const v=cin.value.trim();
    if(!v)return;
    /* точное или начало имени, без учёта регистра */
    const p=_TED.people.find(x=>x.name.toLowerCase()===v.toLowerCase())
      ||_TED.people.find(x=>x.name.toLowerCase().startsWith(v.toLowerCase()));
    if(!p){toast('Персона «'+v+'» не найдена — создай её в разделе «Персоны»',true);return}
    if(!_TED.cast.some(c=>c.id===p.id)){_TED.cast.push({id:p.id,name:p.name});tedRenderChips()}
    cin.value='';
  });
  /* персоны для подсказок — в фоне, редактор уже открыт (кэш сессии —
     мгновенно, первая догрузка не блокирует окно) */
  hydratePeopleIntoEditor();
}
/* кэш списка персон за сессию панели — раньше каждый редактор качал его заново */
let _peopleCachePromise=null;
function peopleListOnce(){
  if(!_peopleCachePromise){
    _peopleCachePromise=api('/api/admin/people/list?page=1&page_size=10000')
      .then(d=>d.items||[])
      .catch(()=>{_peopleCachePromise=null;return []});
  }
  return _peopleCachePromise;
}
async function hydratePeopleIntoEditor(){
  if(!_TED)return;
  const people=await peopleListOnce();
  if(!people.length||!_TED)return;
  _TED.people=people;
  const byId={};people.forEach(p=>byId[p.id]=p);
  _TED.cast=_TED.cast.map(c=>({id:c.id,name:(byId[c.id]||{}).name||c.name}));
  const dl=$('#tedPeopleDl');
  if(dl)dl.innerHTML=people.map(p=>`<option value="${esc(p.name)}">`).join('');
  tedRenderChips();
}
function tedRenderChips(){
  const g=$('#tedGenresChips'),c=$('#tedCastChips');
  if(g)g.innerHTML=_TED.genres.map((x,i)=>`<span class="chip acc tedchip">${esc(x)}<button type="button" class="x" aria-label="Убрать" onclick="tedChipDel('g',${i})">${ic('x',10)}</button></span>`).join('');
  if(c)c.innerHTML=_TED.cast.map((x,i)=>`<span class="chip info tedchip">${esc(x.name)}<button type="button" class="x" aria-label="Убрать" onclick="tedChipDel('c',${i})">${ic('x',10)}</button></span>`).join('');
  const side=document.querySelectorAll('#modalRoot .ted-kv');
  if(side.length>=3){side[1].querySelector('b').textContent=_TED.genres.length;side[2].querySelector('b').textContent=_TED.cast.length}
}
function tedChipDel(kind,i){
  if(kind==='g')_TED.genres.splice(i,1);else _TED.cast.splice(i,1);
  tedRenderChips();
}
function tedType(k){
  _TED.type=k;
  $$('#tedTypeSeg button').forEach(b=>b.classList.toggle('on',b.textContent===TYPE_RU[k]));
  const tags=$('#tedSideTags');
  if(tags)tags.children[0].textContent=TYPE_RU[k];
}
function tedPosterInput(v){
  const img=$('#tedPosterImg'),ph=$('#tedPosterPh');
  if(!img||!ph)return;
  if(v){img.src=v;img.style.display='block';ph.style.display='none'}
  else{img.style.display='none';ph.style.display='flex'}
}
function tedDelete(id,title){
  closeModal();
  deleteTitle(id,title);
}
async function saveTitleEdit(id){
  const fields={
    title:$('#etTitle').value.trim(),
    orig:$('#etOrig').value.trim(),
    year:+$('#etYear').value||0,
    type:_TED.type,
    rating:+$('#etRating').value||0,
    genres:_TED.genres.slice(),
    castIds:_TED.cast.map(c=>c.id),
    poster:$('#etPoster').value.trim(),
    kpId:$('#etKp').value.trim(),
    imdbId:$('#etImdb').value.trim(),
    tmdbId:$('#etTmdb').value.trim(),
    kodikId:$('#etKodik').value.trim(),
    desc:$('#etDesc').value.trim()||'-',
  };
  if(!fields.title){toast('Укажи название',true);$('#etTitle').focus();return}
  try{
    if(id){await api('/api/admin/catalog/update','POST',{id,fields});toast('Тайтл сохранён')}
    else{const r=await api('/api/admin/catalog/create','POST',fields);toast('Тайтл создан: '+r.id)}
    closeModal();loadCatalog(1);
  }catch(e){toast(e.message,true)}
}

/* ---------- МАНГА ---------- */
let mgPage=1,mgPages=1;
async function loadManga(page){
  mgPage=page||1;
  const ps=$('#mgPageSize').value;
  const box=$('#mgTable');box.innerHTML='<div class="spin"></div>';
  const params=new URLSearchParams({query:$('#mgQ').value.trim(),status:$('#mgStatus').value,plus:$('#mgPlus').checked?'1':'',page:mgPage,page_size:ps});
  let d;
  try{d=await api('/api/admin/manga/list?'+params)}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  mgPages=d.pages||1;
  $('#mangaCount').textContent='всего: '+fmtNum(d.total);
  $('#mgPrev').disabled=mgPage<=1;$('#mgNext').disabled=mgPage>=mgPages;
  $('#mgPageInfo').textContent=`${d.total?((mgPage-1)*ps+1)+'–'+Math.min(mgPage*ps,d.total):0} из ${d.total}`;
  if(!d.items.length){box.innerHTML='<div class="empty"><b>Манги не найдено</b>Измени фильтры</div>';return}
  box.innerHTML=`<table class="ctable"><thead><tr>
    <th></th><th>Название</th><th>Автор</th><th>Главы</th><th>Статус</th><th>Доступ</th><th></th>
  </tr></thead><tbody>${d.items.map(m=>`
    <tr>
      <td><img class="t-poster" src="${esc(m.poster)}" alt="" loading="lazy"></td>
      <td><div class="t-title">${esc(m.title)}</div><div class="t-sub">${esc(m.orig||'')} · с ${m.year} · рейтинг ${(m.rating||0).toFixed(1)}</div></td>
      <td style="max-width:160px"><div class="t-title" style="max-width:150px">${esc(m.author)}</div><div class="t-sub">${m.volumes} томов</div></td>
      <td style="font-weight:700">${m.chapters||'—'}</td>
      <td>${chip(MANGA_ST[m.status]||m.status,m.status==='ongoing'?'ok':m.status==='completed'?'info':'warn')}</td>
      <td>${m.plusEarly?'<span class="plus-chip">+ РАННИЙ</span>':chip('обычный','mut')}</td>
      <td class="t-actions">
        <button class="btn sm icon" onclick="openMangaEdit('${esc(m.id)}')" title="Редактировать" aria-label="Редактировать">${ic('edit',14)}</button>
        <button class="btn sm icon danger" onclick="deleteManga('${esc(m.id)}','${esc(m.title).replace(/'/g,'&#39;')}')" title="Удалить" aria-label="Удалить">${ic('trash',14)}</button>
      </td>
    </tr>`).join('')}</tbody></table>`;
}
function mgGo(delta){if(mgPage+delta>=1&&mgPage+delta<=mgPages)loadManga(mgPage+delta)}
/* редактор манги — тот же дизайн, что у тайтлов */
let _MED=null;   /* состояние редактора: {status, tags:[]} */
async function openMangaEdit(id){
  let m={id:'',title:'',orig:'',author:'',chapters:'',volumes:'',status:'ongoing',tags:[],poster:'',year:'',rating:'',plusEarly:false,desc:''};
  if(id){
    try{
      const d=await api('/api/admin/manga/item?id='+encodeURIComponent(id));
      m=d.item||d;
    }catch(e){
      const d=await api('/api/admin/manga/list?page=1&page_size=10000');
      m=d.items.find(x=>x.id===id);
    }
    if(!m||!m.id){toast('Манга не найдена',true);return}
  }
  _MED={
    status:m.status||'ongoing',
    tags:(m.tags||[]).slice(),
  };
  openModal(`
    <div class="modal-h">
      <div class="ted-head">
        <img src="${esc(m.poster||'')}" alt="" onerror="this.style.visibility='hidden'">
        <div style="min-width:0">
          <h3>${id?'Редактирование манги':'Новая манга'}</h3>
          <div class="h-sub">${id
            ?`ID: <span class="mono">${esc(m.id)}</span>${m.author?' · '+esc(m.author):''}${m.year?' · выходит с '+m.year:''}`
            :'карточка появится в разделе «Манга» сразу после сохранения'}</div>
        </div>
      </div>
      <button class="btn sm" onclick="closeModal()">Закрыть</button>
    </div>
    <div class="ted">
      <aside class="ted-side">
        ${tedPosterHtml(m.poster)}
        <div class="ted-tags" id="medSideTags">${medStatusChip(_MED.status)}${m.rating?chip('рейтинг '+(m.rating.toFixed?m.rating.toFixed(1):m.rating),'mut'):''}</div>
        <div class="side-b" style="display:flex;flex-direction:column;gap:7px">
          <div class="ted-kv"><span>Год</span><b>${esc(m.year||'—')}</b></div>
          <div class="ted-kv"><span>Глав / томов</span><b>${m.chapters||'—'} / ${m.volumes||'—'}</b></div>
          <div class="ted-kv"><span>Тэгов</span><b id="medTagCnt">${_MED.tags.length}</b></div>
          <div class="ted-kv"><span>Доступ</span><b>${m.plusEarly?'Kuvion+ ранний':'обычный'}</b></div>
          ${id?`<button class="btn sm danger block" style="margin-top:6px" onclick="medDelete('${esc(m.id)}','${esc(m.title).replace(/'/g,'&#39;')}')">Удалить мангу</button>`:''}
        </div>
      </aside>
      <div class="ted-main">
        <div class="fs">
          <div class="fs-h">Основное</div>
          <div class="grid2">
            <div><label>Название *</label><input id="emTitle" value="${esc(m.title)}" maxlength="120"></div>
            <div><label>Оригинальное название</label><input id="emOrig" value="${esc(m.orig||'')}"></div>
            <div><label>Автор</label><input id="emAuthor" value="${esc(m.author||'')}" maxlength="80"></div>
            <div><label>Год старта</label><input type="number" id="emYear" value="${esc(m.year||'')}" placeholder="2009"></div>
            <div><label>Глав</label><input type="number" id="emChapters" value="${esc(m.chapters||'')}" placeholder="139"></div>
            <div><label>Томов</label><input type="number" id="emVolumes" value="${esc(m.volumes||'')}" placeholder="34"></div>
            <div><label>Рейтинг (0–10)</label><input type="number" step="0.1" min="0" max="10" id="emRating" value="${esc(m.rating||'')}"></div>
          </div>
        </div>
        <div class="fs">
          <div class="fs-h">Статус выпуска</div>
          <div class="seg" id="medStatusSeg" style="grid-template-columns:repeat(3,1fr)">${Object.keys(MANGA_ST).map(k=>`<button type="button" class="${_MED.status===k?'on':''}" onclick="medStatus('${k}')">${MANGA_ST[k]}</button>`).join('')}</div>
        </div>
        <div class="fs">
          <div class="fs-h">Тэги</div>
          <div class="chips-edit"><span class="chips-wrap" id="medTagsChips"></span><input id="medTagIn" placeholder="тэг и Enter (например: Сёнэн)"></div>
          <p class="hint" style="margin-top:6px">Enter или запятая добавляют тэг, крестик на чипе — убирает.</p>
        </div>
        <div class="fs">
          <div class="fs-h">Обложка</div>
          <input id="emPoster" value="${esc(m.poster||'')}" placeholder="https://… (лучше свой CDN)" oninput="tedPosterInput(this.value)">
        </div>
        <div class="fs">
          <div class="fs-h">Доступ</div>
          <label class="check"><input type="checkbox" id="emPlus" ${m.plusEarly?'checked':''}> ранний доступ к главам для Kuvion+</label>
          <p class="hint" style="margin-top:6px">Без галочки главы открываются всем одновременно.</p>
        </div>
        <div class="fs">
          <div class="fs-h">Описание</div>
          <textarea id="emDesc" rows="5" maxlength="1500" oninput="document.getElementById('medDescCnt').textContent=this.value.length+' / 1500 симв.'">${esc(m.desc&&m.desc!=='-'?m.desc:'')}</textarea>
          <div class="ted-cnt" id="medDescCnt">${(m.desc&&m.desc!=='-'?m.desc:'').length} / 1500 симв.</div>
        </div>
      </div>
    </div>
    <div class="ted-foot">
      <span class="hint">Читательские статусы и прогресс не зависят от редактирования карточки.</span>
      <button class="btn" onclick="closeModal()">Отмена</button>
      <button class="btn primary" onclick="saveMangaEdit('${id?esc(m.id):''}')">Сохранить</button>
    </div>`,'wide');
  medRenderChips();
  /* Enter/запятая в поле тэгов */
  const tin=$('#medTagIn');
  tin.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===','){
      e.preventDefault();
      const v=tin.value.trim().replace(/,+$/,'');
      if(v){if(!_MED.tags.some(g=>g.toLowerCase()===v.toLowerCase()))_MED.tags.push(v);tin.value='';medRenderChips()}
    }
  });
}
function medStatusChip(s){return chip(MANGA_ST[s]||s,s==='ongoing'?'ok':s==='completed'?'info':'warn')}
function medRenderChips(){
  const box=$('#medTagsChips');
  if(box)box.innerHTML=_MED.tags.map((x,i)=>`<span class="chip acc tedchip">${esc(x)}<button type="button" class="x" aria-label="Убрать" onclick="medChipDel(${i})">${ic('x',10)}</button></span>`).join('');
  const cnt=$('#medTagCnt');
  if(cnt)cnt.textContent=_MED.tags.length;
}
function medChipDel(i){_MED.tags.splice(i,1);medRenderChips()}
function medStatus(k){
  _MED.status=k;
  $$('#medStatusSeg button').forEach(b=>b.classList.toggle('on',b.textContent===MANGA_ST[k]));
  const tags=$('#medSideTags');
  if(tags)tags.children[0].outerHTML=medStatusChip(k);
}
function medDelete(id,title){
  closeModal();
  deleteManga(id,title);
}
async function saveMangaEdit(id){
  const fields={
    title:$('#emTitle').value.trim(),
    orig:$('#emOrig').value.trim(),
    author:$('#emAuthor').value.trim(),
    year:+$('#emYear').value||0,
    chapters:+$('#emChapters').value||0,
    volumes:+$('#emVolumes').value||0,
    status:_MED.status,
    rating:+$('#emRating').value||0,
    poster:$('#emPoster').value.trim(),
    tags:_MED.tags.slice(),
    desc:$('#emDesc').value.trim()||'-',
    plusEarly:$('#emPlus').checked,
  };
  if(!fields.title){toast('Укажи название',true);$('#emTitle').focus();return}
  try{
    if(id){await api('/api/admin/manga/update','POST',{id,fields});toast('Манга сохранена')}
    else{const r=await api('/api/admin/manga/create','POST',fields);toast('Манга добавлена: '+r.id)}
    closeModal();loadManga(1);
  }catch(e){toast(e.message,true)}
}
async function deleteManga(id,title){
  if(!await confirmBox('Удалить мангу','«<b>'+esc(title)+'</b>» исчезнет из каталога манги. Главы и читательские статусы сохранятся и вернутся, если добавить её снова.','Удалить',true))return;
  try{await api('/api/admin/manga/delete','POST',{ids:[id]});toast('Манга удалена');loadManga(mgPage)}
  catch(e){toast(e.message,true)}
}

/* ---------- ПЕРСОНЫ ---------- */
let ppPage=1,ppPages=1;
async function loadPeople(page){
  ppPage=page||1;
  const box=$('#ppTable');box.innerHTML='<div class="spin"></div>';
  const params=new URLSearchParams({query:$('#ppQ').value.trim(),role:$('#ppRole').value,page:ppPage,page_size:50});
  let d;
  try{d=await api('/api/admin/people/list?'+params)}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  ppPages=d.pages||1;
  $('#peopleCount').textContent='всего: '+fmtNum(d.total);
  $('#ppPrev').disabled=ppPage<=1;$('#ppNext').disabled=ppPage>=ppPages;
  $('#ppPageInfo').textContent=`${d.total?((ppPage-1)*50+1)+'–'+Math.min(ppPage*50,d.total):0} из ${d.total}`;
  if(!d.items.length){box.innerHTML='<div class="empty"><b>Персон не найдено</b>Измени фильтры</div>';return}
  const titleById=id=>{const t=DEMO.db.titles.find(x=>x.id===id);return t?t.title:id};
  box.innerHTML=`<table class="ctable"><thead><tr>
    <th>Имя</th><th>Роль</th><th>Известен по</th><th>Страна</th><th>Дата рождения</th><th></th>
  </tr></thead><tbody>${d.items.map(p=>`
    <tr>
      <td><div style="display:flex;gap:10px;align-items:center">${avatarHtml(p.name,34)}<div><div class="t-title">${esc(p.name)}</div><div class="t-sub">${esc(p.orig||'')}${p.realName?' · озвучивает: '+esc(p.realName):''}</div></div></div></td>
      <td>${chip(ROLE_RU[p.role]||p.role,p.role==='seiyuu'?'acc':p.role==='director'?'info':'mut')}</td>
      <td class="t-sub" style="max-width:220px">${esc((p.knownFor||[]).map(titleById).join(', ')||'—')}</td>
      <td>${esc(p.country||'—')}</td>
      <td style="white-space:nowrap">${esc(p.born||'—')}</td>
      <td class="t-actions">
        <button class="btn sm icon" onclick="openPersonEdit('${esc(p.id)}')" title="Редактировать" aria-label="Редактировать">${ic('edit',14)}</button>
        <button class="btn sm icon danger" onclick="deletePerson('${esc(p.id)}','${esc(p.name).replace(/'/g,'&#39;')}')" title="Удалить" aria-label="Удалить">${ic('trash',14)}</button>
      </td>
    </tr>`).join('')}</tbody></table>`;
}
function ppGo(delta){if(ppPage+delta>=1&&ppPage+delta<=ppPages)loadPeople(ppPage+delta)}
/* редактор персон — тот же дизайн, что у тайтлов и манги */
let _PED=null;   /* состояние редактора: {role, known:[{id,title}], titles:[…]} */
async function openPersonEdit(id){
  let p={id:'',name:'',orig:'',role:'actor',country:'',born:'',knownFor:'',realName:'',photo:''};
  if(id){
    try{
      const d=await api('/api/admin/people/item?id='+encodeURIComponent(id));
      p=d.item||d;
    }catch(e){
      const d=await api('/api/admin/people/list?page=1&page_size=10000');
      p=d.items.find(x=>x.id===id);
    }
    if(!p||!p.id){toast('Персона не найдена',true);return}
  }
  _PED={
    role:p.role||'actor',
    known:(p.knownFor||[]).map(tid=>({id:tid,title:tid})),
    titles:[],
  };
  openModal(`
    <div class="modal-h">
      <div class="ted-head">
        ${p.photo?`<img src="${esc(p.photo)}" alt="" onerror="this.style.visibility='hidden'">`:`<div class="ava" style="width:42px;height:60px;border-radius:6px;font-size:15px;background:${hashColor(p.name||'?')}">${esc(String(p.name||'?').trim().split(/[\s_]+/).map(w=>w[0]).join('').slice(0,2).toUpperCase())}</div>`}
        <div style="min-width:0">
          <h3>${id?'Редактирование персоны':'Новая персона'}</h3>
          <div class="h-sub">${id
            ?`ID: <span class="mono">${esc(p.id)}</span>${p.orig?' · '+esc(p.orig):''}`
            :'персона появится в разделе «Персоны» и в подсказках составов'}</div>
        </div>
      </div>
      <button class="btn sm" onclick="closeModal()">Закрыть</button>
    </div>
    <div class="ted">
      <aside class="ted-side">
        ${tedPosterHtml(p.photo,'нет фото<br>(вставь URL ниже)')}
        <div class="ted-tags" id="pedSideTags">${pedRoleChip(_PED.role)}</div>
        <div class="side-b" style="display:flex;flex-direction:column;gap:7px">
          <div class="ted-kv"><span>Роль</span><b>${ROLE_RU[_PED.role]||_PED.role}</b></div>
          <div class="ted-kv"><span>Страна</span><b>${esc(p.country||'—')}</b></div>
          <div class="ted-kv"><span>Родилась</span><b>${esc(p.born||'—')}</b></div>
          <div class="ted-kv"><span>Тайтлов</span><b id="pedKnownCnt">${_PED.known.length}</b></div>
          ${id?`<button class="btn sm danger block" style="margin-top:6px" onclick="pedDelete('${esc(p.id)}','${esc(p.name).replace(/'/g,'&#39;')}')">Удалить персону</button>`:''}
        </div>
      </aside>
      <div class="ted-main">
        <div class="fs">
          <div class="fs-h">Основное</div>
          <div class="grid2">
            <div><label>Имя *</label><input id="epName" value="${esc(p.name)}" maxlength="80"></div>
            <div><label>Оригинальное имя</label><input id="epOrig" value="${esc(p.orig||'')}" placeholder="耶゛レン・イェーガー"></div>
            <div><label>Реальное имя (для персонажей)</label><input id="epReal" value="${esc(p.realName||'')}" placeholder="сэйю, озвучивший персонажа"></div>
            <div><label>Страна</label><input id="epCountry" value="${esc(p.country||'')}" placeholder="Япония"></div>
            <div><label>Дата рождения</label><input id="epBorn" value="${esc(p.born||'')}" placeholder="1993-03-06"></div>
          </div>
          <div style="margin-top:10px"><label>Роль</label>
            <div class="seg" id="pedRoleSeg" style="grid-template-columns:repeat(3,1fr)">${Object.keys(ROLE_RU).map(k=>`<button type="button" class="${_PED.role===k?'on':''}" onclick="pedRole('${k}')">${ROLE_RU[k]}</button>`).join('')}</div>
          </div>
        </div>
        <div class="fs">
          <div class="fs-h">Известна по (тайтлы)</div>
          <div class="chips-edit"><span class="chips-wrap" id="pedKnownChips"></span><input id="pedKnownIn" list="pedTitlesDl" placeholder="название тайтла и Enter"></div>
          <datalist id="pedTitlesDl">${_PED.titles.map(t=>`<option value="${esc(t.title)}">`).join('')}</datalist>
          <p class="hint" style="margin-top:6px">Подсказка появляется при вводе. Тайтлы берутся из каталога — если нужного нет, сначала создай его.</p>
        </div>
        <div class="fs">
          <div class="fs-h">Фото</div>
          <input id="epPhoto" value="${esc(p.photo||'')}" placeholder="https://… (лучше свой CDN)" oninput="tedPosterInput(this.value)">
          <p class="hint" style="margin-top:6px">Пустое поле — на сайте останется цветная заглушка с инициалами.</p>
        </div>
      </div>
    </div>
    <div class="ted-foot">
      <span class="hint">Составы тайтлов обновятся при пересборе карточек из источников.</span>
      <button class="btn" onclick="closeModal()">Отмена</button>
      <button class="btn primary" onclick="savePersonEdit('${id?esc(p.id):''}')">Сохранить</button>
    </div>`,'wide');
  pedRenderChips();
  /* Enter в поле «известна по» — ищем тайтл как в редакторе тайтлов */
  const kin=$('#pedKnownIn');
  kin.addEventListener('keydown',e=>{
    if(e.key!=='Enter')return;
    e.preventDefault();
    const v=kin.value.trim();
    if(!v)return;
    const t=_PED.titles.find(x=>x.title.toLowerCase()===v.toLowerCase())
      ||_PED.titles.find(x=>x.title.toLowerCase().startsWith(v.toLowerCase()));
    if(!t){toast('Тайтл «'+v+'» не найден — создай его в разделе «Каталог»',true);return}
    if(!_PED.known.some(k=>k.id===t.id)){_PED.known.push({id:t.id,title:t.title});pedRenderChips()}
    kin.value='';
  });
  /* тайтлы для подсказок — в фоне (кэш сессии, окно не ждёт выгрузку каталога) */
  hydrateTitlesIntoEditor();
}
/* кэш каталога для подсказок «известна по» — качаем один раз за сессию */
let _titlesCachePromise=null;
function titlesListOnce(){
  if(!_titlesCachePromise){
    _titlesCachePromise=api('/api/admin/catalog/list?page=1&page_size=10000')
      .then(d=>d.items||[])
      .catch(()=>{_titlesCachePromise=null;return []});
  }
  return _titlesCachePromise;
}
async function hydrateTitlesIntoEditor(){
  if(!_PED)return;
  const titles=await titlesListOnce();
  if(!titles.length||!_PED)return;
  _PED.titles=titles;
  const tById={};titles.forEach(t=>tById[t.id]=t);
  _PED.known=_PED.known.map(k=>({id:k.id,title:(tById[k.id]||{}).title||k.title}));
  const dl=$('#pedTitlesDl');
  if(dl)dl.innerHTML=titles.map(t=>`<option value="${esc(t.title)}">`).join('');
  pedRenderChips();
}
function pedRoleChip(r){return chip(ROLE_RU[r]||r,r==='seiyuu'?'acc':r==='director'?'info':'mut')}
function pedRenderChips(){
  const box=$('#pedKnownChips');
  if(box)box.innerHTML=_PED.known.map((x,i)=>`<span class="chip info tedchip">${esc(x.title)}<button type="button" class="x" aria-label="Убрать" onclick="pedChipDel(${i})">${ic('x',10)}</button></span>`).join('');
  const cnt=$('#pedKnownCnt');
  if(cnt)cnt.textContent=_PED.known.length;
}
function pedChipDel(i){_PED.known.splice(i,1);pedRenderChips()}
function pedRole(k){
  _PED.role=k;
  $$('#pedRoleSeg button').forEach(b=>b.classList.toggle('on',b.textContent===ROLE_RU[k]));
  const tags=$('#pedSideTags');
  if(tags)tags.children[0].outerHTML=pedRoleChip(k);
  const kv=document.querySelector('#modalRoot .ted-kv');
  if(kv)kv.querySelector('b').textContent=ROLE_RU[k]||k;
}
function pedDelete(id,name){
  closeModal();
  deletePerson(id,name);
}
async function savePersonEdit(id){
  const fields={
    name:$('#epName').value.trim(),
    orig:$('#epOrig').value.trim(),
    role:_PED.role,
    realName:$('#epReal').value.trim(),
    country:$('#epCountry').value.trim(),
    born:$('#epBorn').value.trim(),
    photo:$('#epPhoto').value.trim(),
    knownFor:_PED.known.map(k=>k.id),
  };
  if(!fields.name){toast('Укажи имя',true);$('#epName').focus();return}
  try{
    if(id){await api('/api/admin/people/update','POST',{id,fields});toast('Персона сохранена')}
    else{const r=await api('/api/admin/people/create','POST',fields);toast('Персона создана: '+r.id)}
    closeModal();loadPeople(1);
  }catch(e){toast(e.message,true)}
}
async function deletePerson(id,name){
  if(!await confirmBox('Удалить персону','«<b>'+esc(name)+'</b>» исчезнет из составов тайтлов. При пересборе тайтла состав вернётся из источника.','Удалить',true))return;
  try{await api('/api/admin/people/delete','POST',{id});toast('Персона удалена');loadPeople(ppPage)}
  catch(e){toast(e.message,true)}
}

/* =================================================================
   из moderation.js
   ================================================================= */
/* =====================================================================
   UI · Подборки, Комментарии, Жалобы, Рассылка
   ===================================================================== */
'use strict';

/* ---------- ПОДБОРКИ ---------- */
let clPage=1,clPages=1;
const COLL_ST={pinned:'закреплена',active:'активна',hidden:'скрыта'};
async function loadColls(page){
  clPage=page||1;
  const box=$('#clTable');box.innerHTML='<div class="spin"></div>';
  const params=new URLSearchParams({query:$('#clQ').value.trim(),status:$('#clStatus').value,page:clPage,page_size:50});
  let d;
  try{d=await api('/api/admin/collections/list?'+params)}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  clPages=d.pages||1;
  $('#collCount').textContent='всего: '+fmtNum(d.total);
  $('#clPrev').disabled=clPage<=1;$('#clNext').disabled=clPage>=clPages;
  $('#clPageInfo').textContent=`${d.total?((clPage-1)*50+1)+'–'+Math.min(clPage*50,d.total):0} из ${d.total}`;
  if(!d.items.length){box.innerHTML='<div class="empty"><b>Подборок не найдено</b>Измени фильтры</div>';return}
  box.innerHTML=`<table class="ctable"><thead><tr>
    <th>Название</th><th>Автор</th><th>Тайтлов</th><th>Статус</th><th>Обновлена</th><th></th>
  </tr></thead><tbody>${d.items.map(c=>`
    <tr>
      <td><div class="t-title">${esc(c.title)}</div><div class="t-sub" style="max-width:300px">${esc(c.desc||'')}</div></td>
      <td style="white-space:nowrap">${esc(c.authorNick)}</td>
      <td style="font-weight:700">${c.count}</td>
      <td>${chip(COLL_ST[c.status]||c.status,c.status==='pinned'?'acc':c.status==='hidden'?'bad':'ok')}</td>
      <td style="white-space:nowrap">${fmtDate(Math.floor(new Date(c.updated+'T12:00:00').getTime()/1000))}</td>
      <td class="t-actions">
        <button class="btn sm icon" onclick="viewColl('${esc(c.id)}')" title="Просмотр" aria-label="Просмотр">${ic('eye',14)}</button>
        ${c.status==='pinned'
          ?`<button class="btn sm icon" onclick="collAct('${esc(c.id)}','unpin')" title="Открепить" aria-label="Открепить">${ic('pin-off',14)}</button>`
          :`<button class="btn sm icon" onclick="collAct('${esc(c.id)}','pin')" title="Закрепить" aria-label="Закрепить">${ic('pin',14)}</button>`}
        ${c.status==='hidden'
          ?`<button class="btn sm icon" onclick="collAct('${esc(c.id)}','unhide')" title="Вернуть в каталог" aria-label="Вернуть в каталог">${ic('eye',14)}</button>`
          :`<button class="btn sm icon warn" onclick="collAct('${esc(c.id)}','hide')" title="Скрыть" aria-label="Скрыть">${ic('eye-off',14)}</button>`}
        <button class="btn sm icon danger" onclick="collDel('${esc(c.id)}','${esc(c.title).replace(/'/g,'&#39;')}')" title="Удалить" aria-label="Удалить">${ic('trash',14)}</button>
      </td>
    </tr>`).join('')}</tbody></table>`;
}
function clGo(delta){if(clPage+delta>=1&&clPage+delta<=clPages)loadColls(clPage+delta)}
async function collAct(id,action){
  try{await api(`/api/admin/collections/${id}/${action}`,'POST',{});toast('Готово');loadColls(clPage)}
  catch(e){toast(e.message,true)}
}
async function collDel(id,title){
  if(!await confirmBox('Удалить подборку','«<b>'+esc(title)+'</b>» будет удалена у автора безвозвратно. Сначала можно просто скрыть — автор её не увидит.','Удалить',true))return;
  try{await api(`/api/admin/collections/${id}/delete`,'POST',{});toast('Подборка удалена');loadColls(clPage)}
  catch(e){toast(e.message,true)}
}
function viewColl(id){
  /* боевой режим — полная подборка с тайтлами из API; демо — из демо-базы */
  if(CFG.mode==='live'){viewCollLive(id);return}
  const c=DEMO.db.collections.find(x=>x.id===id);
  if(!c)return;
  const tName=tid=>{const t=DEMO.db.titles.find(x=>x.id===tid)||DEMO.db.manga.find(x=>x.id===tid);return t?t.title:tid};
  const u=DEMO.db.users.find(x=>x.id===c.authorId)||{nick:'?'};
  openModal(`
    <div class="modal-h"><h3>«${esc(c.title)}»</h3><button class="btn sm" onclick="closeModal()">Закрыть</button></div>
    <p class="modal-sub">Автор: ${esc(u.nick)} · тайтлов: ${c.count} · ${esc(c.desc||'')}</p>
    <div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
      ${(c.titleIds||[]).map(tid=>{const t=DEMO.db.titles.find(x=>x.id===tid)||DEMO.db.manga.find(x=>x.id===tid);
        return `<div class="tile"><div style="display:flex;gap:10px;align-items:center">${t&&t.poster?`<img src="${esc(t.poster)}" style="width:34px;height:50px;object-fit:cover;border-radius:5px" alt="">`:''}<div><div style="font-weight:700;font-size:13px">${esc(tName(tid))}</div><div class="k mono">${esc(tid)}</div></div></div></div>`}).join('')||'<div class="empty">Содержимое не выгружено — в бою подтягивается полной карточкой</div>'}
    </div>`,'wide');
}
async function viewCollLive(id){
  let d;
  try{d=await api('/api/admin/collections/'+encodeURIComponent(id))}
  catch(e){toast(e.message,true);return}
  const c=d.collection||{};
  const titles=d.titles||[];
  const byId={};titles.forEach(t=>byId[t.id]=t);
  openModal(`
    <div class="modal-h"><h3>«${esc(c.title)}»</h3><button class="btn sm" onclick="closeModal()">Закрыть</button></div>
    <p class="modal-sub">Автор: ${esc(c.authorNick)} · тайтлов: ${c.count} · ${esc(c.desc||'')}</p>
    <div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
      ${(c.titleIds||[]).map(tid=>{const t=byId[tid]||{title:tid,poster:''};
        return `<div class="tile"><div style="display:flex;gap:10px;align-items:center">${t.poster?`<img src="${esc(t.poster)}" style="width:34px;height:50px;object-fit:cover;border-radius:5px" alt="">`:''}<div><div style="font-weight:700;font-size:13px">${esc(t.title)}</div><div class="k mono">${esc(tid)}</div></div></div></div>`}).join('')||'<div class="empty">Подборка пуста</div>'}
    </div>`,'wide');
}

/* ---------- КОММЕНТАРИИ ---------- */
let cmPage=1,cmPages=1;
const AUD_KIND={info:'информация',new:'новинки',system:'система'};
async function loadComments(page){
  cmPage=page||1;
  const box=$('#cmList');box.innerHTML='<div class="spin"></div>';
  const params=new URLSearchParams({query:$('#cmQ').value.trim(),filter:$('#cmFilter').value,target:$('#cmTarget').value,page:cmPage,page_size:15});
  let d;
  try{d=await api('/api/admin/comments/list?'+params)}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  cmPages=d.pages||1;
  $('#cmPrev').disabled=cmPage<=1;$('#cmNext').disabled=cmPage>=cmPages;
  $('#cmPageInfo').textContent=`${d.total?((cmPage-1)*15+1)+'–'+Math.min(cmPage*15,d.total):0} из ${d.total}`;
  if(!d.items.length){box.innerHTML='<div class="empty"><b>Комментариев нет</b>Под этот фильтр ничего не попало</div>';return}
  box.innerHTML=d.items.map(c=>`
    <div class="cmt ${c.status==='deleted'?'deleted':''}" data-cid="${esc(c.id)}">
      ${avatarHtml(c.authorNick,38)}
      <div class="bd">
        <div class="hd">
          <span class="who-n">${esc(c.authorNick)}</span>
          ${c.authorRole!=='user'?chip(c.authorRole==='owner'?'владелец':'модератор',c.authorRole==='owner'?'acc':'info'):''}
          ${c.authorStatus==='banned'?chip('забанен','bad'):''}
          <span class="where">→ ${esc(c.where)}</span>
          <span class="where">${fmtTime(c.ts)}</span>
        </div>
        <div class="txt">${esc(c.text)}</div>
        <div class="ft">
          <span class="chip mut">${ic('thumb',12)} ${c.likes}</span>
          ${c.reports>0?chip('жалоб: '+c.reports,'bad'):''}
          <span style="flex:1"></span>
          ${c.status==='deleted'
            ?`<button class="btn sm" onclick="cmtAct('${esc(c.id)}','restore')">Вернуть</button>`
            :`<button class="btn sm danger" onclick="cmtDel('${esc(c.id)}')">Удалить</button>
               <button class="btn sm warn" onclick="cmtBanAuthor('${esc(c.id)}')">Бан автора</button>`}
        </div>
      </div>
    </div>`).join('');
}
function cmGo(delta){if(cmPage+delta>=1&&cmPage+delta<=cmPages)loadComments(cmPage+delta)}
async function cmtAct(id,action){
  try{await api(`/api/admin/comments/${id}/${action}`,'POST',{});toast('Готово');loadComments(cmPage)}
  catch(e){toast(e.message,true)}
}
async function cmtDel(id){
  try{await api(`/api/admin/comments/${id}/delete`,'POST',{});toast('Комментарий скрыт');loadComments(cmPage)}
  catch(e){toast(e.message,true)}
}
async function cmtBanAuthor(id){
  openModal(`
    <div class="modal-h"><h3>Бан автора комментария</h3></div>
    <p class="modal-sub">Бан скроет и этот комментарий, и все остальные комментарии автора.</p>
    <label>Причина</label><input id="cbReason" placeholder="спам / оскорбления / реклама">
    <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end">
      <button class="btn" onclick="closeModal()">Отмена</button>
      <button class="btn danger" onclick="cmtBanDo('${esc(id)}')">Забанить</button>
    </div>`,'slim');
}
async function cmtBanDo(id){
  const reason=$('#cbReason').value.trim();
  closeModal();
  try{await api(`/api/admin/comments/${id}/ban-author`,'POST',{reason});toast('Автор забанен, комментарии скрыты');loadComments(cmPage)}
  catch(e){toast(e.message,true)}
}

/* ---------- ЖАЛОБЫ ---------- */
const KIND_ICON={player:'play',content:'film',spam:'megaphone',bug:'bug',other:'help'};
const KIND_LABEL={player:'Плеер',content:'Контент',spam:'Спам',bug:'Ошибка',other:'Другое'};
async function loadReports(){
  const box=$('#repList');box.innerHTML='<div class="spin"></div>';
  const status=$('#repStatus').value;
  let d;
  try{d=await api('/api/admin/reports?status='+status)}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  if(!d.items.length){box.innerHTML='<div class="empty"><b>Пусто</b>Здесь появятся обращения пользователей</div>';return}
  box.innerHTML=d.items.map(r=>`
    <div class="att-i" style="align-items:flex-start">
      <div class="ico">${ic(KIND_ICON[r.kind]||'help',18)}</div>
      <div class="bd">
        <div class="t">${KIND_LABEL[r.kind]||r.kind} ${r.where?`· ${esc(r.where)}`:''} <span class="mono" style="margin-left:6px">${esc(r.id)}</span></div>
        <div class="s">${esc(r.text)}</div>
        <div class="s">от <b style="color:var(--text-2)">${esc(r.fromNick)}</b> · ${fmtTime(r.ts)}</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
        ${r.targetType==='title'?`<button class="btn sm icon" onclick="recheckByReport('${esc(r.targetId)}')" title="Пересканировать источники тайтла" aria-label="Пересканировать источники тайтла">${ic('refresh',14)}</button>`:''}
        ${r.targetType==='comment'?`<button class="btn sm icon" onclick="jumpToComment('${esc(r.targetId)}')" title="Открыть в модерации" aria-label="Открыть в модерации">${ic('message',14)}</button>`:''}
        ${r.status==='open'?`
          <button class="btn sm" onclick="repAct('${esc(r.id)}','fix')">Исправить</button>
          <button class="btn sm warn" onclick="repAct('${esc(r.id)}','dismiss')">Отклонить</button>`:
          chip(r.status==='fixed'?'исправлена':'отклонена',r.status==='fixed'?'ok':'mut')}
      </div>
    </div>`).join('');
}
async function repAct(id,action){
  try{await api(`/api/admin/reports/${id}/${action}`,'POST',{});toast(action==='fix'?'Отмечено исправленной':'Отклонена');loadReports()}
  catch(e){toast(e.message,true)}
}
async function recheckByReport(titleId){
  try{await api('/api/admin/catalog/recheck','POST',{id:titleId});toast('Источники тайтла пересканируются')}
  catch(e){toast(e.message,true)}
}
function jumpToComment(cid){
  $('#cmFilter').value='';$('#cmQ').value='';
  activateTab('comments');
  setTimeout(()=>{const el=document.querySelector(`.cmt[data-cid="${cid}"]`);if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.style.borderColor='rgba(217,70,239,.8)'}},600);
}
async function bulkReports(action){
  const label=action==='delete'?'удалить':'отклонить';
  if(!await confirmBox('Массовое действие',`Все ОТКРЫТЫЕ жалобы будут ${label==='удалить'?'удалены из базы':'отмечены отклонёнными'}.`,label.charAt(0).toUpperCase()+label.slice(1),action==='delete'))return;
  try{const r=await api('/api/admin/reports/bulk','POST',{action});toast('Обработано: '+r.done);loadReports()}
  catch(e){toast(e.message,true)}
}

/* ---------- РАССЫЛКА ---------- */
async function loadNotifs(){
  /* предпросмотр сразу; слушатели вешаем один раз */
  if(!loadNotifs._wired){
    loadNotifs._wired=true;
    ['#ntTitle','#ntText','#ntKind'].forEach(s=>$(s).addEventListener('input',renderNotifPreview));
    $('#ntKind').addEventListener('change',renderNotifPreview);
    $('#ntAudience').addEventListener('change',estimateNotif);
  }
  renderNotifPreview();
  estimateNotif();
  const box=$('#ntHistory');box.innerHTML='<div class="spin"></div>';
  let d;
  try{d=await api('/api/admin/notifications/history')}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  const AUD_RU={all:'все',plus:'Kuvion+',free:'без Plus'};
  $('#ntAutoSeries').checked=!!d.auto.auto_series;
  $('#ntAutoReply').checked=!!d.auto.auto_reply;
  $('#ntAutoPlus').checked=!!d.auto.auto_plus;
  if(!d.items.length){box.innerHTML='<div class="empty"><b>Рассылок ещё не было</b>Отправь первую — она появится здесь</div>';return}
  box.innerHTML=`<table class="ctable"><thead><tr>
    <th>Заголовок</th><th>Аудитория</th><th>Тип</th><th>Отправлено</th><th>Доставлено</th><th>Прочитано</th>
  </tr></thead><tbody>${d.items.map(n=>`
    <tr>
      <td><div class="t-title">${esc(n.title)}</div><div class="t-sub" style="max-width:340px">${esc(n.text)}</div></td>
      <td>${chip(AUD_RU[n.audience]||n.audience,n.audience==='plus'?'acc':'mut')}</td>
      <td>${AUD_KIND[n.kind]||n.kind}</td>
      <td style="white-space:nowrap">${fmtTime(n.sentAt)}</td>
      <td>${fmtNum(n.delivered)}</td>
      <td>${fmtNum(n.read)} <span class="mono">(${n.delivered?Math.round(n.read/n.delivered*100):0}%)</span></td>
    </tr>`).join('')}</tbody></table>`;
}
function renderNotifPreview(){
  const box=$('#ntPreview');if(!box)return;
  const title=$('#ntTitle').value||'Заголовок уведомления';
  const text=$('#ntText').value||'Текст сообщения появится здесь — как его увидит пользователь.';
  const kind=$('#ntKind').value;
  const icons={info:'info',new:'zap',system:'settings'};
  box.innerHTML=`<div class="nt"><div class="ico">${ic(icons[kind]||'info',20)}</div><div style="min-width:0"><b>${esc(title)}</b><p>${esc(text)}</p><p class="mono" style="margin-top:8px">только что · колокольчик сайта</p></div></div>`;
}
async function estimateNotif(){
  const aud=$('#ntAudience').value;
  let n=DEMO.db.users.length;
  if(aud==='plus')n=DEMO.db.users.filter(u=>u.plus&&_daysUntilPub(u.plus.until)>=0).length;
  if(aud==='free')n=DEMO.db.users.filter(u=>!(u.plus&&_daysUntilPub(u.plus.until)>=0)).length;
  $('#ntEstimate').textContent='получателей: ~'+n;
}
async function previewNotif(){renderNotifPreview();toast('Карточка справа обновлена')}
async function sendNotif(){
  const title=$('#ntTitle').value.trim(),text=$('#ntText').value.trim();
  if(!title){toast('Укажи заголовок',true);return}
  if(!await confirmBox('Отправить рассылку',`«<b>${esc(title)}</b>» уйдёт выбранной аудитории сразу после подтверждения. Отменить доставку нельзя.`,'Отправить'))return;
  try{
    const r=await api('/api/admin/notifications/send','POST',{title,text,audience:$('#ntAudience').value,kind:$('#ntKind').value});
    toast('Доставлено: '+r.delivered);
    $('#ntTitle').value='';$('#ntText').value='';renderNotifPreview();
    loadNotifs();
  }catch(e){toast(e.message,true)}
}
async function saveNotifToggles(){
  try{
    await api('/api/admin/notifications/auto','POST',{auto_series:$('#ntAutoSeries').checked,auto_reply:$('#ntAutoReply').checked,auto_plus:$('#ntAutoPlus').checked});
    toast('Настройки авто-уведомлений сохранены');
  }catch(e){toast(e.message,true)}
}

/* =================================================================
   из plus.js
   ================================================================= */
/* константы раздела */
const PLAN_RU={month:'Месяц',q:'3 месяца',year:'Год'};
const TX_ST={ok:'успешно',refund:'возврат',failed:'ошибка'};
const TX_METHOD={card:'карта',sbp:'СБП',crypto:'крипта'};

/* ---------- KUVION+ ---------- */
async function loadPlus(){
  /* тарифы */
  try{
    const d=await api('/api/admin/plus/transactions');
    $('#plMonth').value=d.plans.month;$('#plQ').value=d.plans.q;$('#plYear').value=d.plans.year;
  }catch(e){}
  /* подписки */
  const box=$('#subsTable');box.innerHTML='<div class="spin"></div>';
  try{
    const d=await api('/api/admin/plus/subscriptions?page=1&page_size=50');
    box.innerHTML=!d.items.length?'<div class="empty"><b>Активных подписок нет</b></div>':
      `<table class="ctable"><thead><tr><th>Пользователь</th><th>План</th><th>Активна до</th><th>Продление</th><th></th></tr></thead><tbody>
      ${d.items.map(s=>{
        const days=_daysUntilPub(s.until);
        return `<tr>
        <td>${avatarHtml(s.nick,26)} <span style="font-weight:700;margin-left:8px">${esc(s.nick)}</span></td>
        <td>${chip(PLAN_RU[s.plan]||s.plan,'acc')}</td>
        <td>${fmtDate(Math.floor(new Date(s.until+'T12:00:00').getTime()/1000))} ${days<=5?chip(days+' дн.','warn'):''}</td>
        <td>${s.canceled?chip('отменено','bad'):(s.auto?chip('авто','ok'):chip('вручную','mut'))}</td>
        <td class="t-actions">
          <button class="btn sm" onclick="subExtend('${esc(s.userId)}')">Продлить на месяц</button>
          ${s.auto&&!s.canceled?`<button class="btn sm warn" onclick="subCancel('${esc(s.userId)}')">Отменить продление</button>`:''}
        </td></tr>`}).join('')}</tbody></table>`;
  }catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`}
  /* промо: в боевом режиме — из API, в демо — из демо-базы */
  const pc=$('#promoTable');
  try{
    const d=CFG.mode==='live'
      ?((await api('/api/admin/plus/codes')).items||[])
      :DEMO.db.plus.promoCodes;
    pc.innerHTML=`<table class="ctable"><thead><tr><th>Код</th><th>План</th><th>Активаций</th><th>Метка</th><th>Статус</th><th></th></tr></thead><tbody>
      ${d.map(c=>`<tr>
      <td class="mono" style="color:var(--text-2)">${esc(c.masked)}</td>
      <td>${chip(PLAN_RU[c.plan]||c.plan,'mut')}</td>
      <td>${c.uses?c.used+' / '+c.uses:'∞'}</td>
      <td>${esc(c.note||'—')}</td>
      <td>${chip(c.status==='active'?'активен':c.status==='used'?'использован':'отозван',c.status==='active'?'ok':'mut')}</td>
      <td class="t-actions">${c.status==='active'?`<button class="btn sm warn" onclick="promoRevoke('${esc(c.id)}')">Отозвать</button>`:''}</td>
      </tr>`).join('')}</tbody></table>`;
  }catch(e){pc.innerHTML=`<p class="msg">${esc(e.message)}</p>`}
  /* транзакции */
  const tx=$('#txTable');
  try{
    const d=await api('/api/admin/plus/transactions');
    tx.innerHTML=`<table class="ctable"><thead><tr><th>Дата</th><th>Пользователь</th><th>Сумма</th><th>План</th><th>Способ</th><th>Статус</th></tr></thead><tbody>
      ${d.items.map(t=>`<tr>
      <td style="white-space:nowrap">${fmtTime(t.ts)}</td>
      <td style="font-weight:600">${esc(t.nick)}</td>
      <td style="font-weight:700">${fmtRub(t.amount)}</td>
      <td>${chip(PLAN_RU[t.plan]||t.plan,'mut')}</td>
      <td>${esc(TX_METHOD[t.method]||t.method)}</td>
      <td>${chip(TX_ST[t.status]||t.status,t.status==='ok'?'ok':t.status==='refund'?'info':'bad')}</td>
      </tr>`).join('')}</tbody></table>`;
  }catch(e){tx.innerHTML=`<p class="msg">${esc(e.message)}</p>`}
}
async function savePlans(){
  const month=+$('#plMonth').value,q=+$('#plQ').value,year=+$('#plYear').value;
  try{
    await api('/api/admin/plus/plans','POST',{month,q,year});
    $('#plMsg').className='msg okmsg';$('#plMsg').textContent='Тарифы сохранены';
    setTimeout(()=>{$('#plMsg').textContent=''},2500);
  }catch(e){$('#plMsg').className='msg';$('#plMsg').textContent=e.message}
}
async function createPromo(){
  const plan=$('#pcPlan').value,uses=+$('#pcUses').value||0,note=$('#pcNote').value.trim();
  try{
    const r=await api('/api/admin/plus/codes','POST',{plan,uses,note});
    showSecret('Промо-код Kuvion+ ('+PLAN_RU[plan]+'):',r.code,'Активируется на странице Kuvion+ до конца оплаты текущего периода.');
    $('#pcNote').value='';
    loadPlus();
  }catch(e){toast(e.message,true)}
}
async function promoRevoke(id){
  if(!await confirmBox('Отозвать промо-код','Код перестанет приниматься сразу. Уже активированные подписки не затрагиваются.','Отозвать'))return;
  try{await api(`/api/admin/plus/codes/${id}/revoke`,'POST',{});toast('Код отозван');loadPlus()}
  catch(e){toast(e.message,true)}
}
async function subExtend(userId){
  try{const r=await api(`/api/admin/plus/subscriptions/sub-${userId}/extend`,'POST',{months:1});toast('Продлён до '+r.until);loadPlus()}
  catch(e){toast(e.message,true)}
}
async function subCancel(userId){
  if(!await confirmBox('Отменить продление','Подписка продолжит работать до конца оплаченного периода, но не продлится автоматически.','Отменить продление'))return;
  try{await api(`/api/admin/plus/subscriptions/sub-${userId}/cancel`,'POST',{});toast('Продление отменено');loadPlus()}
  catch(e){toast(e.message,true)}
}

/* =================================================================
   из schedule.js
   ================================================================= */
/* ---------- РАСПИСАНИЕ ---------- */
const DOW_RU=['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
const DOW_SHORT=['вс','пн','вт','ср','чт','пт','сб'];
let SC_TITLES=[],SC_SEL=null,SC_ACT=-1;   /* тайтлы, выбранный id, активная строка списка */
async function loadSchedule(){
  const grid=$('#schedGrid');grid.innerHTML='<div class="spin"></div>';
  let d;
  try{d=await api('/api/admin/schedule')}
  catch(e){grid.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  /* combobox тайтлов: список копим, состояние выбора не сбрасываем,
     если выбранный тайтл всё ещё существует */
  SC_TITLES=d.titles||[];
  if(SC_SEL&&!SC_TITLES.some(t=>t.id===SC_SEL.id))SC_SEL=null;
  if(SC_SEL)$('#scTitleQ').value=SC_SEL.title;
  /* день «сегодня» в демо-анкере */
  const todayDow=DEMO_TODAY.getDay();
  /* порядок: пн..вс */
  const order=[1,2,3,4,5,6,0];
  grid.innerHTML=order.map(dow=>{
    const evs=d.items.filter(e=>+e.dow===dow).sort((a,b)=>a.time.localeCompare(b.time));
    return `<div class="sched-day ${dow===todayDow?'today':''}">
      <div class="d"><span>${DOW_RU[dow]}</span>${dow===todayDow?'<span>сегодня</span>':''}</div>
      ${evs.map(e=>{
        const t=d.titles.find(x=>x.id===e.titleId)||{title:e.titleId};
        return `<div class="sched-ev"><button class="x" onclick="delSched('${esc(e.id)}')" title="Удалить" aria-label="Удалить">${ic('x',12)}</button><span class="tm">${esc(e.time)}</span><b title="${esc(t.title)}">${esc(t.title)}</b><span class="mono">S${e.season} · серия ${e.episode}</span></div>`;
      }).join('')||'<div style="font-size:11px;color:var(--text-3);padding:6px 2px">нет выходов</div>'}
    </div>`;
  }).join('');
}
/* --- combobox: фильтрация, выбор, клавиатура --- */
function scNorm(s){return String(s||'').toLowerCase().replace(/[ё]/g,'е').trim()}
function scFilter(q){
  const dd=$('#scTitleDd');if(!dd)return;
  const nrm=scNorm(q);
  let list=SC_TITLES;
  if(nrm)list=SC_TITLES.filter(t=>scNorm(t.title).includes(nrm)||scNorm(t.orig).startsWith(nrm));
  const top=list.slice(0,60);
  SC_ACT=top.length?0:-1;
  dd.innerHTML=top.length
    ?top.map((t,i)=>`<button type="button" class="sc-opt${t.id===(SC_SEL&&SC_SEL.id)?' sel':''}" data-i="${i}" data-id="${esc(t.id)}" data-title="${esc(t.title)}" onmousedown="event.preventDefault();scPick(this)" onmouseenter="scAct(${i})">
      <span class="nm">${esc(t.title)}</span>${chip(TYPE_RU[t.type]||t.type,t.type==='anime'?'acc':t.type==='series'?'info':t.type==='cartoon'?'warn':'mut')}
    </button>`).join('')
    :`<div class="sc-empty">Ничего не найдено — попробуй другое название</div>`;
  dd.classList.add('open');
  scAct(SC_ACT,true);
}
function scAct(i,noScroll){
  const dd=$('#scTitleDd');if(!dd)return;
  const opts=[...dd.querySelectorAll('.sc-opt')];
  if(!opts.length){SC_ACT=-1;return}
  SC_ACT=Math.max(0,Math.min(i,opts.length-1));
  opts.forEach((o,k)=>o.classList.toggle('act',k===SC_ACT));
  if(!noScroll)opts[SC_ACT].scrollIntoView({block:'nearest'});
}
function scPick(btn){
  SC_SEL={id:btn.dataset.id,title:btn.dataset.title};
  $('#scTitleQ').value=btn.dataset.title;
  scClose();
}
function scClose(){const dd=$('#scTitleDd');if(dd)dd.classList.remove('open')}
/* клавиатура: стрелки/Enter/Esc в поле поиска */
document.addEventListener('keydown',e=>{
  const inp=$('#scTitleQ');
  if(!inp||e.target!==inp)return;
  const dd=$('#scTitleDd');
  if(e.key==='ArrowDown'){e.preventDefault();if(!dd.classList.contains('open'))scFilter(inp.value);else scAct(SC_ACT+1)}
  else if(e.key==='ArrowUp'){e.preventDefault();scAct(SC_ACT-1)}
  else if(e.key==='Enter'){
    e.preventDefault();
    const act=dd&&dd.classList.contains('open')?dd.querySelector('.sc-opt.act')||dd.querySelector('.sc-opt'):null;
    if(act)scPick(act);
  }
  else if(e.key==='Escape'){scClose()}
});
/* клик мимо — закрыть список */
document.addEventListener('mousedown',e=>{
  if(!e.target.closest('.sc-combo'))scClose();
});
async function addSchedule(){
  const q=$('#scTitleQ').value.trim();
  /* выбранного нет, но текст точно совпадает с тайтлом — берём его */
  if(!SC_SEL&&q){
    const m=SC_TITLES.find(t=>t.title.toLowerCase()===q.toLowerCase());
    if(m)SC_SEL={id:m.id,title:m.title};
  }
  if(!SC_SEL){toast('Сначала выбери тайтл из списка',true);$('#scTitleQ').focus();scFilter($('#scTitleQ').value);return}
  const b={
    title_id:SC_SEL.id,season:+$('#scSeason').value||1,
    episode:+$('#scEpisode').value||1,dow:+$('#scDow').value,time:$('#scTime').value,
  };
  try{
    await api('/api/admin/schedule/create','POST',b);
    toast('Выпуск добавлен: '+SC_SEL.title+', серия '+b.episode);
    /* серия +1 — удобно добавлять несколько подряд */
    $('#scEpisode').value=b.episode+1;
    loadSchedule();
  }
  catch(e){toast(e.message,true)}
}
async function delSched(id){
  try{await api(`/api/admin/schedule/${id}/delete`,'POST',{});toast('Удалено');loadSchedule()}
  catch(e){toast(e.message,true)}
}

/* =================================================================
   из keys.js
   ================================================================= */
/* ==================== КЛЮЧИ API ==================== */
const KEYS_POOL_RU={site:'Сайт',builder:'Сборщик'};
const KEYS_API_RU={api1:'API1 · Кинопоиск',api2:'API2 · PoiskKino'};

function quotaBarHtml(label,sub,pool){
  if(!pool||!pool.configured)return `<div class="qbar"><div class="lbl">${esc(label)}<small>${esc(sub)}</small></div><div class="qtrack"></div><div class="val" style="color:var(--text-3)">нет ключей</div></div>`;
  const rem=pool.total_remaining,lim=pool.total_limit;
  const pct=lim>0?Math.max(0,Math.min(100,rem/lim*100)):0;
  const cls=pct<=10?'bad':pct<=30?'warn':'';
  return `<div class="qbar"><div class="lbl">${esc(label)}<small>${esc(sub)}</small></div><div class="qtrack"><div class="qfill ${cls}" style="width:${pct.toFixed(1)}%"></div></div><div class="val">${fmtNum(rem)} / ${fmtNum(lim)}</div></div>`;
}

async function loadKeys(){
  const qBox=$('#keysQuotas'),tBox=$('#keysTables');
  qBox.innerHTML='<div class="spin"></div>';tBox.innerHTML='';
  let d;
  try{d=await api('/api/admin/keys/status')}
  catch(e){qBox.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  /* квоты */
  qBox.innerHTML=[
    quotaBarHtml('API1 · Кинопоиск','сайт',d.api1&&d.api1.site),
    quotaBarHtml('API1 · Кинопоиск','сборщик',d.api1&&d.api1.builder),
    quotaBarHtml('API2 · PoiskKino','сайт',d.api2&&d.api2.site),
    quotaBarHtml('API2 · PoiskKino','сборщик',d.api2&&d.api2.builder),
  ].join('');
  /* таблицы по пулам */
  const html=[];
  for(const apiId of ['api1','api2']){
    for(const poolKey of ['site','builder']){
      const g=d[apiId]&&d[apiId][poolKey];
      const label=KEYS_API_RU[apiId]+' · '+KEYS_POOL_RU[poolKey];
      if(!g||!g.configured||!g.keys.length){
        html.push(`<div class="qgroup-h">${esc(label)}</div><p class="hint" style="margin:0">нет ключей — добавь ниже</p>`);
        continue;
      }
      const rows=g.keys.map(k=>{
        const pct=k.limit?Math.min(100,k.used/k.limit*100):0;
        const cls=k.exhausted?'bad':pct>70?'warn':'';
        return `<tr>
          <td>#${k.index+1}</td>
          <td class="mono" style="color:var(--text-2)">${esc(k.masked)}</td>
          <td><div class="qtrack" style="width:92px"><div class="qfill ${cls}" style="width:${pct}%"></div></div></td>
          <td class="mono">${fmtNum(k.used)} / ${fmtNum(k.limit)}</td>
          <td>${k.exhausted?chip('исчерпан','bad'):chip('активен','ok')}</td>
          <td class="t-actions">
            <button class="btn sm" onclick="keyTest('${apiId}','${poolKey}',${k.index})">Тест</button>
            <button class="btn sm" onclick="keyReset('${apiId}','${poolKey}',${k.index})">Сброс дня</button>
            <button class="btn sm icon danger" onclick="keyRemove('${apiId}','${poolKey}',${k.index},'${esc(k.masked)}')" title="Удалить" aria-label="Удалить">${ic('x',14)}</button>
          </td>
        </tr>`;
      }).join('');
      html.push(`<div class="qgroup-h">${esc(label)}</div>
        <table class="ctable" style="min-width:560px">
          <thead><tr><th>#</th><th>Ключ</th><th>Расход</th><th>Сегодня</th><th>Статус</th><th>Действия</th></tr></thead>
          <tbody>${rows}</tbody></table>`);
    }
  }
  tBox.innerHTML=html.join('');
  $('#tmdbIn').placeholder=d.tmdb_masked?('сейчас: '+d.tmdb_masked):'не задан';
  loadKeysHistory();
}

const linesOf=id=>($('#'+id).value||'').split('\n').map(x=>x.trim()).filter(Boolean);
async function keysSave(){
  const m=$('#keysMsg');m.className='msg';m.textContent='';
  const body={
    kinopoisk_unofficial:{site:linesOf('kSite'),builder:linesOf('kBld')},
    poiskkino:{site:linesOf('pSite'),builder:linesOf('pBld')},
    tmdb:$('#tmdbIn').value.trim(),
  };
  if(!body.kinopoisk_unofficial.site.length&&!body.kinopoisk_unofficial.builder.length
    &&!body.poiskkino.site.length&&!body.poiskkino.builder.length&&!body.tmdb){
    m.textContent='Заполни хотя бы одно поле';return;
  }
  try{
    const r=await api('/api/admin/keys/save','POST',body);
    ['kSite','kBld','pSite','pBld','tmdbIn'].forEach(s=>$('#'+s).value='');
    m.className='msg okmsg';m.textContent='Добавлено ключей: '+(r.added||0)+'. Конфиг применён на лету.';
    loadKeys();
  }catch(e){m.textContent=e.message}
}
async function keyTest(apiId,pool,index){
  toast('Проверяю ключ #'+(index+1)+'…');
  try{
    const r=await api('/api/admin/keys/test','POST',{api:apiId,pool,index});
    toast(`${apiId}/${pool} #${index+1}: ${r.message} (${r.latency_ms} мс)`,!r.ok);
    loadKeys();
  }catch(e){toast(e.message,true)}
}
async function keysTestAll(){
  if(!await confirmBox('Протестировать все ключи','Каждый тест — один реальный запрос, он учтётся в дневном счётчике ключа.','Тестировать'))return;
  try{
    const d=await api('/api/admin/keys/status');
    let n=0;
    for(const apiId of ['api1','api2']){
      for(const p of ['site','builder']){
        const keys=((d[apiId]||{})[p]||{}).keys||[];
        for(let i=0;i<keys.length;i++){
          n++;
          try{await api('/api/admin/keys/test','POST',{api:apiId,pool:p,index:i})}catch(e){}
          await new Promise(r=>setTimeout(r,250));
        }
      }
    }
    toast('Проверено ключей: '+n);
    loadKeys();
  }catch(e){toast(e.message,true)}
}
async function keyReset(apiId,pool,index){
  try{await api('/api/admin/keys/reset-day','POST',{api:apiId,pool,index});toast('Счётчик сброшен');loadKeys()}
  catch(e){toast(e.message,true)}
}
async function keysResetAll(){
  if(!await confirmBox('Сбросить дневные счётчики всех ключей','Реальные квоты Кинопоиска это НЕ возвращает — только локальные счётчики. Используй, если они сбились.','Сбросить'))return;
  try{const r=await api('/api/admin/keys/reset-day-all','POST',{});toast('Сброшено счётчиков: '+r.reset);loadKeys()}
  catch(e){toast(e.message,true)}
}
async function keyRemove(apiId,pool,index,masked){
  if(!await confirmBox('Удалить ключ','Ключ <b>'+esc(masked)+'</b> будет удалён из пула '+apiId+'/'+pool+'. Сайт сразу перестанет его использовать.','Удалить',true))return;
  try{const r=await api('/api/admin/keys/remove','POST',{api:apiId,pool,index});toast('Удалён, в пуле осталось '+r.left);loadKeys()}
  catch(e){toast(e.message,true)}
}

/* ---------- расход по дням ---------- */
async function loadKeysHistory(){
  const chart=$('#keysChart'),hist=$('#keysHistory');
  let d;
  try{d=await api('/api/admin/keys/history?days=14')}
  catch(e){chart.innerHTML='';hist.innerHTML='';return}
  /* агрегация: {пул: {день: сумма}} */
  const agg={},days=new Set();
  (d.rows||[]).forEach(r=>{
    const g=KEYS_API_RU[r.api]+' · '+KEYS_POOL_RU[r.pool];
    agg[g]=agg[g]||{};
    agg[g][r.day]=(agg[g][r.day]||0)+(r.count||0);
    days.add(r.day);
  });
  const sorted=[...days].sort();
  if(!sorted.length){
    chart.innerHTML='';
    hist.innerHTML='<span style="color:var(--text-3);font-size:12.5px">истории пока нет — она начнёт накапливаться со следующего дня</span>';
    return;
  }
  chart.innerHTML=keysChartSvg(agg,sorted);
  const groups=Object.keys(agg);
  hist.innerHTML=`<table class="ctable" style="min-width:480px"><thead><tr><th>Дата</th>${groups.map(g=>`<th>${esc(g)}</th>`).join('')}</tr></thead><tbody>
    ${sorted.slice().reverse().map(day=>`<tr><td class="mono">${esc(day)}</td>${groups.map(g=>`<td>${fmtNum(agg[g][day]||0)}</td>`).join('')}</tr>`).join('')}
  </tbody></table>`;
}
function keysChartSvg(agg,daysSorted){
  const groups=Object.keys(agg);
  const days=daysSorted.slice();
  const W=760,H=236,PL=52,PR=12,PT=14,PB=48;
  const cw=W-PL-PR,ch=H-PT-PB;
  const maxVal=Math.max(1,...groups.flatMap(g=>days.map(d=>agg[g][d]||0)));
  const colors=['var(--ink)','var(--info)','var(--ok)','var(--warn)'];
  let svg=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">`;
  for(let i=0;i<=4;i++){
    const y=PT+ch*(1-i/4);
    svg+=`<line x1="${PL}" y1="${y}" x2="${W-PR}" y2="${y}" style="stroke:var(--line)"/>`;
    svg+=`<text x="${PL-6}" y="${y+4}" text-anchor="end" font-size="11" style="fill:var(--text-3)" font-family="Onest,sans-serif">${fmtNum(Math.round(maxVal*i/4))}</text>`;
  }
  const step=Math.ceil(days.length/10);
  days.forEach((d,i)=>{
    if(i%step===0){
      const x=PL+(days.length>1?i/(days.length-1):0.5)*cw;
      svg+=`<text x="${x}" y="${H-32}" text-anchor="middle" font-size="11" style="fill:var(--text-3)" font-family="Onest,sans-serif">${d.slice(5)}</text>`;
    }
  });
  groups.forEach((g,gi)=>{
    const pts=days.map((d,i)=>{
      const val=agg[g][d]||0;
      const x=PL+(days.length>1?i/(days.length-1):0.5)*cw;
      const y=PT+ch-val/maxVal*ch;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    svg+=`<polyline points="${pts}" fill="none" style="stroke:${colors[gi%colors.length]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    days.forEach((d,i)=>{
      const val=agg[g][d]||0;
      if(!val)return;
      const x=PL+(days.length>1?i/(days.length-1):0.5)*cw;
      const y=PT+ch-val/maxVal*ch;
      svg+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" style="fill:${colors[gi%colors.length]}"><title>${esc(g)} · ${d}: ${fmtNum(val)}</title></circle>`;
    });
  });
  /* легенда — отдельной строкой ниже подписей дат */
  groups.forEach((g,gi)=>{
    const x=PL+gi*168;
    svg+=`<rect x="${x}" y="${H-16}" width="10" height="3" style="fill:${colors[gi%colors.length]}" rx="1"/>`;
    svg+=`<text x="${x+14}" y="${H-11}" font-size="11" style="fill:var(--text-2)" font-family="Onest,sans-serif">${esc(g)}</text>`;
  });
  return svg+'</svg>';
}

/* =================================================================
   из builder.js
   ================================================================= */
/* ==================== СБОРЩИК ==================== */
const BLD_STATE_RU={idle:'ожидает',running:'собирает',paused:'на паузе',quota:'лимит API'};
let _bldPoll=null;

async function loadBuilder(){
  const box=$('#bldTiles');box.innerHTML='<div class="spin"></div>';
  let d;
  try{d=await api('/api/admin/builder/status')}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  renderBuilder(d);
  scheduleBuilderPoll();
}
function renderBuilder(d){
  const badge=$('#bldBadge');
  if(badge){
    badge.className='bld-badge st-'+d.state;
    badge.textContent=BLD_STATE_RU[d.state]||d.state;
  }
  let phase=d.phase_text||'';
  if(d.queue_total)phase+=(phase?' · ':'')+'в очереди '+d.queue_left+' из '+d.queue_total+' позиций';
  if(d.state==='quota'&&d.auto_resume)phase+=' · продолжится само после сброса лимита';
  $('#bldPhaseTop').textContent=phase;
  $('#bldTitlesNote').textContent='в каталоге: '+fmtNum(d.titles)+' тайтлов';
  $('#bldTiles').innerHTML=`
    ${tileHtml(esc(d.current||'—').length>18?esc(d.current).slice(0,17)+'…':esc(d.current||'—'),'сейчас обрабатывается')}
    ${tileHtml(fmtNum(d.items_added),'добавлено за прогон','','acc')}
    ${tileHtml(fmtNum(d.pages_done),'страниц пройдено')}
    ${d.queue_total?tileHtml(d.queue_left+' / '+d.queue_total,'осталось в очереди'):tileHtml('—','очередь пуста')}`;
  /* кнопки по состоянию */
  const startBtn=$('#bldStartBtn');
  if(startBtn)startBtn.disabled=d.state==='running';
  $('#bldBtnPause').disabled=d.state!=='running';
  $('#bldBtnResume').disabled=!(d.state==='paused'||d.state==='quota');
  $('#bldBtnStop').disabled=d.state==='idle';
  /* журнал */
  const log=$('#bldLog');
  log.innerHTML=(d.logs||[]).map(l=>{
    let cls='';
    if(/⛔|исчерпан|Ошибка/.test(l))cls='err';
    else if(/^\d\d:\d\d:\d\d\s[+=]/.test(l))cls='add';
    else if(/✔|продолжа|завершён/.test(l))cls='ok';
    return `<span class="${cls}">${esc(l)}</span>`;
  }).join('\n')||'—';
  log.scrollTop=log.scrollHeight;
  /* чекбокс авто */
  const ar=$('#bldAuto');
  if(ar&&document.activeElement!==ar)ar.checked=!!d.auto_resume;
  /* бейдж в сайдбаре */
  const cnt=$('#bldTabCnt');
  if(cnt){const show=d.state==='running'||d.state==='paused'||d.state==='quota';cnt.textContent=BLD_STATE_RU[d.state]||d.state;cnt.classList.toggle('show',show)}
}
function scheduleBuilderPoll(){
  if(_bldPoll)clearTimeout(_bldPoll);
  _bldPoll=setTimeout(async()=>{
    if(currentTab!=='builder'||document.visibilityState!=='visible'){_bldPoll=null;return}
    try{const d=await api('/api/admin/builder/status');renderBuilder(d)}catch(e){}
    scheduleBuilderPoll();
  },3000);
}
function stopBuilderPoll(){if(_bldPoll){clearTimeout(_bldPoll);_bldPoll=null}}
function bldSrcChanged(){
  const s=$('#bldSrc').value;
  const needYears=['years','premieres','releases','filter_v15'].includes(s);
  $('#bldYears').classList.toggle('hidden',!needYears);
  $('#bldType').classList.toggle('hidden',s!=='filter_v15');
  $('#bldSlug').classList.toggle('hidden',s!=='collection');
  $('#bldUrls').classList.toggle('hidden',s!=='urls');
}
async function builderAct(action,after){
  const m=$('#bldMsg');if(m)m.textContent='';
  try{
    if(action==='start'){
      const src=$('#bldSrc').value,params={};
      params.auto_resume=$('#bldAuto')?$('#bldAuto').checked:false;
      if(['years','premieres','releases','filter_v15'].includes(src)){
        params.from_year=+$('#bldY1').value||2020;
        params.to_year=+$('#bldY2').value||(new Date().getFullYear()+1);
      }
      if(src==='filter_v15')params.type=$('#bldTypeSel').value;
      if(src==='collection')params.slug=$('#bldSlugIn').value.trim();
      if(src==='urls'){
        params.urls=$('#bldUrlsIn').value;
        if($('#bldUrlsReset')&&$('#bldUrlsReset').checked)params.reset_progress=true;
      }
      const d=await api('/api/admin/builder/start','POST',{source:src,params});
      renderBuilder(d);scheduleBuilderPoll();
      toast('Сборщик запущен: '+d.source_ru);
    }else{
      if(action==='stop'&&!await confirmBox('Остановить сборщик','Прогресс текущего прогона и очередь будут сброшены. Добавленные тайтлы останутся в каталоге.','Остановить',true))return;
      const d=await api('/api/admin/builder/'+action,'POST',{});
      renderBuilder(d);
      if(d.state==='idle')stopBuilderPoll();else scheduleBuilderPoll();
      toast(action==='pause'?'Сборщик на паузе':action==='resume'?'Сборщик продолжается':'Сборщик остановлен');
    }
    if(typeof after==='function')after();
    if(currentTab==='dash')loadDash();
  }catch(e){if(m)m.textContent=e.message;else toast(e.message,true)}
}
async function builderSetAuto(v){
  try{await api('/api/admin/builder/auto-resume','POST',{enabled:v});toast(v?'Автопродолжение включено':'Автопродолжение выключено')}
  catch(e){const ar=$('#bldAuto');if(ar)ar.checked=!v;toast(e.message,true)}
}

/* =================================================================
   из access.js
   ================================================================= */
/* ---------- ДОСТУП ---------- */
async function loadAccess(){
  let d;
  try{d=await api('/api/admin/access/data')}
  catch(e){toast(e.message,true);return}
  $$('input[name=regmode]').forEach(r=>r.checked=r.value===d.mode);
  $('#icTable').innerHTML=d.codes.length?`<table class="ctable"><thead><tr><th>Код</th><th>Метка</th><th>Выдан</th><th>Активирован</th><th>Статус</th><th></th></tr></thead><tbody>
    ${d.codes.map(c=>`<tr>
    <td class="mono" style="color:var(--text-2)">${esc(c.masked)}</td>
    <td>${esc(c.label||'—')}</td>
    <td>${fmtDate(Math.floor(new Date(c.created+'T12:00:00').getTime()/1000))}</td>
    <td>${c.issuedNick?esc(c.issuedNick)+(c.usedAt?' · '+fmtDate(Math.floor(new Date(c.usedAt+'T12:00:00').getTime()/1000)):''):'<span style="color:var(--text-3)">свободен</span>'}</td>
    <td>${chip(c.status==='active'?'активен':c.status==='used'?'использован':'отозван',c.status==='active'?'ok':'mut')}</td>
    <td class="t-actions">${c.status==='active'?`<button class="btn sm warn" onclick="inviteRevoke('${esc(c.id)}')">Отозвать</button>`:''}</td>
    </tr>`).join('')}</tbody></table>`:'<div class="empty"><b>Кодов нет</b>Выдай первый — он покажется здесь</div>';
  $('#loginsTable').innerHTML=`<table class="ctable"><thead><tr><th>Время</th><th>Пользователь</th><th>IP</th><th>Устройство</th><th>Результат</th></tr></thead><tbody>
    ${d.logins.map(l=>`<tr>
    <td style="white-space:nowrap">${fmtTime(l.ts)}</td>
    <td style="font-weight:600">${esc(l.nick)}</td>
    <td class="mono">${esc(l.ip)}</td>
    <td>${esc(l.ua)}</td>
    <td>${l.ok?chip('успех','ok'):chip('отказ','bad')}</td>
    </tr>`).join('')}</tbody></table>`;
}
async function saveRegMode(){
  const mode=(document.querySelector('input[name=regmode]:checked')||{}).value;
  if(!mode)return;
  try{await api('/api/admin/access/policy','POST',{mode});toast('Режим регистрации: '+({open:'открытая',codes:'по инвайт-кодам',closed:'закрытая'})[mode])}
  catch(e){toast(e.message,true)}
}
async function createInvite(){
  const label=$('#icLabel').value.trim(),custom=$('#icCustom').value.trim();
  try{
    const r=await api('/api/admin/access/codes','POST',{label,custom});
    showSecret('Инвайт-код для регистрации:',r.code,'Пользователь введёт его на шаге регистрации.');
    $('#icLabel').value='';$('#icCustom').value='';
    loadAccess();
  }catch(e){toast(e.message,true)}
}
async function inviteRevoke(id){
  if(!await confirmBox('Отозвать инвайт','Код перестанет действовать сразу.','Отозвать'))return;
  try{await api(`/api/admin/access/codes/${id}/revoke`,'POST',{});toast('Отозван');loadAccess()}
  catch(e){toast(e.message,true)}
}

/* =================================================================
   из staff.js
   ================================================================= */
/* ==================== АККАУНТЫ АДМИНОВ ==================== */
async function loadStaff(){
  const card=$('#staffCard'),box=$('#stfTable');
  if(!card)return;
  if(!isOwner()){card.style.display='none';return}
  card.style.display='';
  box.innerHTML='<div class="spin"></div>';
  let d;
  try{d=await api('/api/admin/staff')}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  box.innerHTML=`<table class="ctable"><thead><tr><th>Логин</th><th>Имя</th><th>Роль</th><th>Создан</th><th>Пароль</th><th></th></tr></thead><tbody>
    ${d.items.map(s=>`<tr>
      <td style="font-weight:700">${esc(s.login)}${s.login===(CFG.admin||'')?' <span class="chip acc" style="margin-left:6px">это ты</span>':''}</td>
      <td>${esc(s.name||'—')}</td>
      <td>${chip(ROLE_RU_CORE[s.role]||s.role,s.role==='owner'?'acc':'info')}</td>
      <td style="white-space:nowrap">${fmtDate(Math.floor(new Date(s.created+'T12:00:00').getTime()/1000))}</td>
      <td class="mono">${esc(s.pwd_masked||'—')}</td>
      <td class="t-actions">
        <button class="btn sm" onclick="staffResetPw('${esc(s.login)}')">Сбросить пароль</button>
        ${s.login===(CFG.admin||'')?'':`<button class="btn sm icon danger" onclick="staffDel('${esc(s.login)}')" title="Удалить" aria-label="Удалить">${ic('trash',14)}</button>`}
      </td>
    </tr>`).join('')}</tbody></table>`;
}
async function staffAdd(){
  const login=$('#stfLogin').value.trim().toLowerCase(),
        name=$('#stfName').value.trim(),
        role=$('#stfRole').value,
        password=$('#stfPwd').value;
  if(!login){toast('Укажи логин',true);return}
  try{
    const r=await api('/api/admin/staff','POST',{login,name,role,password:password||undefined});
    if(r.temp_password){
      showSecret('Пароль аккаунта «'+login+'»:',r.temp_password,'Передай его один раз — после входа админ сможет сменить пароль у бэкенда (когда появится).');
    }else{
      toast('Аккаунт «'+login+'» создан');
    }
    $('#stfLogin').value='';$('#stfName').value='';$('#stfPwd').value='';
    loadStaff();
  }catch(e){toast(e.message,true)}
}
async function staffResetPw(login){
  if(!await confirmBox('Сбросить пароль','У аккаунта <b>'+esc(login)+'</b> появится новый одноразовый пароль — старый перестанет работать.','Сбросить'))return;
  try{
    const r=await api(`/api/admin/staff/${encodeURIComponent(login)}/reset-password`,'POST',{});
    showSecret('Новый пароль аккаунта «'+login+'»:',r.temp_password,'Старый пароль больше не действует.');
  }catch(e){toast(e.message,true)}
}
async function staffDel(login){
  if(!await confirmBox('Удалить аккаунт админа','<b>'+esc(login)+'</b> больше не сможет войти в админ-центр.','Удалить',true))return;
  try{await api(`/api/admin/staff/${encodeURIComponent(login)}/remove`,'POST',{});toast('Аккаунт удалён');loadStaff()}
  catch(e){toast(e.message,true)}
}

/* =================================================================
   из settings.js
   ================================================================= */
/* ---------- НАСТРОЙКИ ---------- */
async function loadSettingsTab(){
  let s;
  try{s=await api('/api/admin/settings')}
  catch(e){toast(e.message,true);return}
  SITE_URL=s.site.url||SITE_URL;
  $('#stName').value=s.site.name;
  $('#stUrl').value=s.site.url;
  $('#stMaint').checked=s.maintenance.on;
  $('#stMaintMsg').value=s.maintenance.msg||'';
  $('#stFComments').checked=s.flags.comments;
  $('#stFManga').checked=s.flags.manga;
  $('#stFPlus').checked=s.flags.plus;
  $('#stFReg').checked=s.flags.registration;
  $('#stFSched').checked=s.flags.schedule;
  $('#stIntegrations').innerHTML=s.integrations.map(i=>`
    <div class="att-i">
      <div class="ico ${i.ok?'ok':'bad'}">${ic(i.ok?'check':'x',16)}</div>
      <div class="bd"><div class="t">${esc(i.name)}</div><div class="s mono">${esc(i.masked)}</div></div>
      <button class="btn sm" onclick="testIntegration('${esc(i.key)}')">Тест</button>
    </div>`).join('');
}
async function saveSettings(){
  const body={
    site:{name:$('#stName').value.trim(),url:$('#stUrl').value.trim()},
    maintenance:{on:$('#stMaint').checked,msg:$('#stMaintMsg').value.trim()},
    flags:{comments:$('#stFComments').checked,manga:$('#stFManga').checked,plus:$('#stFPlus').checked,registration:$('#stFReg').checked,schedule:$('#stFSched').checked},
  };
  try{
    await api('/api/admin/settings','POST',body);
    SITE_URL=body.site.url||SITE_URL;
    $('#stMsg').className='msg okmsg';$('#stMsg').textContent='Настройки сохранены';
    setTimeout(()=>{$('#stMsg').textContent=''},2500);
  }catch(e){$('#stMsg').className='msg';$('#stMsg').textContent=e.message}
}
async function testIntegration(key){
  /* в демо-режиме Kodik и TMDB «живые», остальные — нет */
  await new Promise(r=>setTimeout(r,500));
  if(key==='kodik'||key==='tmdb')toast(key.toUpperCase()+': источник отвечает');
  else toast(key.toUpperCase()+': не отвечает (демо) — проверь ключ',true);
}
async function resetDemo(){
  if(!await confirmBox('Сбросить демо-базу','Все изменения, сделанные в панели, пропадут: база вернётся к исходному демо-состоянию.','Сбросить',true))return;
  resetDemoDb();
}
function exportDemo(){
  const blob=new Blob([JSON.stringify(DEMO.db,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='kuvion-admin-demo.json';a.click();
  toast('Демо-база выгружена в файл');
}
function importDemo(ev){
  const f=ev.target.files[0];if(!f)return;
  const rd=new FileReader();
  rd.onload=()=>{
    try{
      const db=JSON.parse(rd.result);
      if(!db.users||!db.titles)throw new Error('это не похоже на демо-базу панели');
      DEMO.db=db;demoSave();setSideBadges();activateTab(currentTab);
      toast('Демо-база импортирована');
    }catch(e){toast('Импорт не удался: '+e.message,true)}
  };
  rd.readAsText(f);ev.target.value='';
}

/* =================================================================
   из system.js
   ================================================================= */
/* ---------- ЖУРНАЛ ---------- */
async function loadAudit(){
  const box=$('#auTable');box.innerHTML='<div class="spin"></div>';
  const params=new URLSearchParams({limit:$('#auLimit').value||100,query:$('#auQ').value.trim()});
  let d;
  try{d=await api('/api/admin/audit?'+params)}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  if(!d.items.length){box.innerHTML='<div class="empty"><b>Записей нет</b></div>';return}
  box.innerHTML=`<table class="ctable"><thead><tr><th>Время</th><th>Админ</th><th>Действие</th><th>Объект</th><th>Детали</th></tr></thead><tbody>
    ${d.items.map(a=>`<tr>
    <td style="white-space:nowrap">${fmtTime(a.ts)}</td>
    <td style="font-weight:700">${esc(a.admin)}</td>
    <td>${esc(a.action)}</td>
    <td style="max-width:280px"><div class="t-title">${esc(a.obj)}</div></td>
    <td class="t-sub" style="max-width:260px">${esc(a.detail||'')}</td>
    </tr>`).join('')}</tbody></table>`;
}

/* ---------- БЭКАПЫ ---------- */
async function loadBackups(){
  const box=$('#bkTable');box.innerHTML='<div class="spin"></div>';
  let d;
  try{d=await api('/api/admin/backups')}
  catch(e){box.innerHTML=`<p class="msg">${esc(e.message)}</p>`;return}
  $('#bkAuto').value=d.auto||'off';
  box.innerHTML=d.items.length?`<table class="ctable"><thead><tr><th>Имя</th><th>Дата</th><th>Размер</th><th>Содержимое</th><th></th></tr></thead><tbody>
    ${d.items.map(b=>`<tr>
    <td class="mono" style="color:var(--text-2)">${esc(b.name)}</td>
    <td style="white-space:nowrap">${fmtTime(b.ts)}</td>
    <td>${esc(b.size)}</td>
    <td class="t-sub">${esc(b.contents)}</td>
    <td class="t-actions"><button class="btn sm warn" onclick="restoreBackup('${esc(b.id)}','${esc(b.name)}')">Восстановить</button></td>
    </tr>`).join('')}</tbody></table>`:'<div class="empty"><b>Бэкапов нет</b>Создай первый — займёт пару секунд</div>';
}
async function createBackup(){
  $('#bkMsg').textContent='';
  try{const r=await api('/api/admin/backups/create','POST',{});toast('Бэкап создан: '+r.name+' ('+r.size+')');loadBackups()}
  catch(e){toast(e.message,true)}
}
async function restoreBackup(id,name){
  if(!await confirmBox('Восстановить из бэкапа','Текущие данные будут заменены состоянием на момент бэкапа <b>'+esc(name)+'</b>. Всё, что менялось после, пропадёт.','Восстановить',true))return;
  try{await api(`/api/admin/backups/${id}/restore`,'POST',{});toast('База восстановлена из '+name)}
  catch(e){toast(e.message,true)}
}
async function saveBackupPolicy(){
  try{await api('/api/admin/backups/policy','POST',{auto:$('#bkAuto').value});toast('Политика автобэкапов сохранена')}
  catch(e){toast(e.message,true)}
}

/* ---------- API-КОНТРАКТ ---------- */
function renderApiTab(){
  const q=($('#apiQ').value||'').toLowerCase();
  const box=$('#apiList');
  let html='',total=0;
  for(const group of Object.keys(ROUTES)){
    const eps=ROUTES[group].filter(r=>!q||(r[1]+' '+r[2]).toLowerCase().includes(q));
    if(!eps.length)continue;
    total+=eps.length;
    html+=`<div class="grp-h">${esc(group)}</div>`;
    html+=eps.map(r=>{
      const [m,p,desc,params,resp]=r;
      return `<div class="ep">
        <div class="ep-h" onclick="this.parentElement.classList.toggle('open')">
          <span class="ep-m ${m.toLowerCase()}">${m}</span>
          <span class="ep-p">${esc(p)}</span>
          <span class="ep-d">${esc(desc)}</span>
        </div>
        <div class="ep-b">
          ${Object.keys(params||{}).length?`<div class="ep-row"><b>Параметры тела:</b>${Object.entries(params).map(([k,v])=>`<span class="idtag" style="cursor:default">${esc(k)}: ${esc(v)}</span>`).join('')}</div>`:''}
          <div class="ep-row"><b>Пример ответа:</b></div>
          <pre>${esc(resp)}</pre>
          <button class="btn sm" onclick='copyText(${JSON.stringify(m+' '+p+'\n'+(Object.keys(params||{}).length?JSON.stringify(params)+'\n':'')+resp)},"Скопировано: ${esc(p)}")'>${ic('copy',14)} Копировать</button>
        </div>
      </div>`;
    }).join('');
  }
  box.innerHTML=html||'<div class="empty"><b>Не найдено</b>Попробуй другой запрос</div>';
}
function copyAllApi(){
  let out='';
  for(const group of Object.keys(ROUTES)){
    out+='# '+group+'\n';
    out+=ROUTES[group].map(r=>r[0]+' '+r[1]+' — '+r[2]).join('\n');
    out+='\n\n';
  }
  copyText(out,'Все эндпоинты скопированы ('+Object.values(ROUTES).flat().length+' шт.)');
}
