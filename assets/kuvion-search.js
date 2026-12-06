/* Kuvion — движок поиска v4 (общий для всех страниц).
   Источник истины — бэкенд kuvion-api: GET /api/v1/search?q=…
   (тайтлы + манга + персоны + подборки; понимает ссылки Кинопоиска/
   Shikimori и голые внешние ID). Локального демо-индекса больше нет.

   ЧТО ОСТАЛОСЬ ОТ v3.4 (UX):
   • полноэкранный оверлей, волна по контуру во время запроса,
     скелетон строк «Идёт поиск»;
   • выдача группами — «Тайтлы» (до 5), «Манга» (до 3), «Персоны»
     (до 2), «Подборки» (до 3); счётчик в заголовке группы — полное
     число совпадений на бэкенде;
   • липкая строка «Все результаты» внизу дропдауна → /search/?q=…;
   • недавние запросы: localStorage «kuvion_sov_recent_v1» (6 штук);
   • Enter — первый результат (или полная страница, если запрос ещё
     в полёте).

   ЧТО НОВОГО:
   • запрос идёт на бэкенд (debounce 420 мс), адрес API и токен
     авторизации — через KuvionData.baseUrl()/request() (слой данных
     v3.1); свои подборки ищутся тоже (токен прикладывается);
   • пустой запрос — недавние + «Популярно сейчас» (топ каталога
     бэкенда, /api/v1/titles?sort=pop) + подсказка;
   • все результаты ссылаются на настоящие страницы:
     /title/?id=… · /manga/?m=… · /person/?id=… · /collections/?c=…;
   • бэкенд недоступен или запрос упал — честное пустое состояние,
     страница продолжает работать (принцип «падение надстройки не
     роняет сайт»).

   Правки вносятся прямо в этот файл (источник истины). Пересборка
   build_prod.py из черновиков download/ его затрёт — сначала
   перенесите правки в черновик. */
"use strict";
const sovInput=$('#sovInput');

/* ---------- утилиты ---------- */
const sovEsc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sovPlural=(n,one,few,many)=>{const a=n%10,b=n%100;return a===1&&b!==11?one:(a>=2&&a<=4&&(b<10||b>=20)?few:many)};
function sovMark(text,n){
  if(!n)return sovEsc(text);
  const i=text.toLowerCase().indexOf(n);
  if(i<0)return sovEsc(text);
  return sovEsc(text.slice(0,i))+'<span class="sr-mark">'+sovEsc(text.slice(i,i+n.length))+'</span>'+sovEsc(text.slice(i+n.length));
}

/* ---------- недавние запросы ---------- */
const sovRecent=(()=>{try{return JSON.parse(localStorage.getItem('kuvion_sov_recent_v1'))||[]}catch(err){return[]}})();
function sovSaveRecent(q){
  q=(q||'').trim();if(!q)return;
  const i=sovRecent.indexOf(q);if(i>-1)sovRecent.splice(i,1);
  sovRecent.unshift(q);if(sovRecent.length>6)sovRecent.length=6;
  try{localStorage.setItem('kuvion_sov_recent_v1',JSON.stringify(sovRecent))}catch(err){}
}

/* ---------- доступ к API ---------- */
/* Всё через слой данных: адрес (localStorage → api-url.json →
   127.0.0.1:8000) и токен авторизации прикладывает KuvionData. */
function sovApi(path){
  if(typeof KuvionData==='undefined'||!KuvionData.request)
    return Promise.reject(new Error('слой данных не загружен'));
  return KuvionData.request(path);
}

/* ---------- карточки бэкенда → строки выдачи ---------- */
/* title_card: {id, title, alt, year, type, genres[], rating, poster,…} */
function sovTitleCard(t){
  return {
    id:String(t.id==null?'':t.id),
    title:t.title||'',
    alt:t.alt||'',
    year:t.year||'',
    type:t.type||'',
    genres:t.genres||[],
    rating:Number(t.rating)||0,
    poster:t.poster||'',
    href:'/title/?id='+encodeURIComponent(String(t.id))
  };
}
/* карточка манги: {id, title, alt, kindRu, year, chapters, rating, img} */
function sovMangaCard(m){
  return {
    id:String(m.id==null?'':m.id),
    title:m.title||'',
    alt:m.alt||'',
    year:m.year||'',
    type:m.kindRu||(m.kind==='manhwa'?'Манхва':m.kind==='manhua'?'Маньхуа':'Манга'),
    chapters:m.chapters||0,
    rating:Number(m.rating)||0,
    poster:m.img||'',
    manga:true,
    href:'/manga/?m='+encodeURIComponent(String(m.id))
  };
}
/* персона: {id, title, alt, kind, img} */
function sovPersonCard(p){
  return {
    id:String(p.id==null?'':p.id),
    name:p.title||'',
    orig:p.alt||'',
    role:p.kind||'Персона',
    photo:p.img||'',
    href:'/person/?id='+encodeURIComponent(String(p.id))+'&mode=people'
  };
}
/* подборка: {id, title, author, cover} */
function sovCollCard(c){
  return {
    id:String(c.id==null?'':c.id),
    name:c.title||'',
    author:c.author?('автор '+c.author):'',
    cover:c.cover||'',
    href:'/collections/?c='+encodeURIComponent(String(c.id))
  };
}

/* ---------- рендер ---------- */
const SOV_LINK_ICO='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
const SOV_ARROW_ICO='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
const SOV_HEART_ICO='<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
function srItem(t,n,hit){
  /* на странице манги строки манги открываются в местной карточке,
     на остальных — переходят на /manga/?m=… */
  const local=(t.manga&&typeof showManga==='function')?1:0;
  const altLine=(n&&n.length>1&&t.alt&&t.alt.toLowerCase().includes(n)&&!t.title.toLowerCase().includes(n))?' · '+sovEsc(t.alt):'';
  const rate=t.rating>0
    ?`<span class="sr-rate" style="color:${ratingColor(t.rating)}">${t.rating.toFixed(1)}</span>`
    :(t.manga&&t.chapters
      ?`<span class="sr-tag">${t.chapters} ${sovPlural(t.chapters,'глава','главы','глав')}</span>`
      :'<span class="sr-tag">'+sovEsc(t.type)+'</span>');
  return `
  <div class="sr-item${hit?' sr-item--hit':''}" data-srid="${sovEsc(t.id)}" data-local="${local}" data-href="${sovEsc(t.href)}" data-title="${sovEsc(t.title)}">
    ${t.poster?`<img src="${sovEsc(t.poster)}" alt="" loading="lazy">`:'<span class="sr-cover--ph"></span>'}
    <div style="min-width:0">
      <p class="sr-title">${sovMark(t.title,n&&n.length>1?n:null)}</p>
      <p class="sr-meta">${t.year?t.year+' · ':''}${sovEsc(t.type)}${altLine}</p>
    </div>
    ${rate}
  </div>`;
}
function srPerson(p,n){
  const altLine=(n&&n.length>1&&p.orig&&p.orig.toLowerCase().includes(n)&&!p.name.toLowerCase().includes(n))?' · '+sovEsc(p.orig):'';
  return `
  <div class="sr-item sr-item--person" data-srid="${sovEsc(p.id)}" data-href="${sovEsc(p.href)}" data-title="${sovEsc(p.name)}">
    ${p.photo?`<img class="sr-photo" src="${sovEsc(p.photo)}" alt="" loading="lazy">`:'<span class="sr-cover--ph"></span>'}
    <div style="min-width:0">
      <p class="sr-title">${sovMark(p.name,n&&n.length>1?n:null)}</p>
      <p class="sr-meta">Персона · ${sovEsc(p.role)}${altLine}</p>
    </div>
  </div>`;
}
function srColl(c,n){
  return `
  <div class="sr-item sr-item--coll" data-srid="${sovEsc(c.id)}" data-href="${sovEsc(c.href)}" data-title="${sovEsc(c.name)}">
    ${c.cover?`<img src="${sovEsc(c.cover)}" alt="" loading="lazy">`:'<span class="sr-cover--ph"></span>'}
    <div style="min-width:0">
      <p class="sr-title">${sovMark(c.name,n&&n.length>1?n:null)}</p>
      <p class="sr-meta">Подборка${c.author?' · '+sovEsc(c.author):''}</p>
    </div>
    <span class="sr-likes">${SOV_HEART_ICO}</span>
  </div>`;
}
function srMiss(label,text){
  return `<div class="sr-exact sr-exact--miss">
    <p class="sre-label">${SOV_LINK_ICO}${label}</p>
    <p class="sre-miss">${text}</p>
  </div>`;
}

/* ---------- «Популярно сейчас» (топ каталога бэкенда) ---------- */
const sovPopularCache={};
function sovPopular(limit){
  limit=limit||6;
  if(!sovPopularCache[limit])
    sovPopularCache[limit]=sovApi('/api/v1/titles?sort=pop&limit='+limit)
      .then(function(r){return (r&&r.items)||[]})
      .catch(function(){return []});
  return sovPopularCache[limit];
}

/* ---------- выдача дропдауна ---------- */
const SOV_T_CAP=5,SOV_M_CAP=3,SOV_P_CAP=2,SOV_C_CAP=3;
/* нормализуем ответ бэкенда (группы могут отсутствовать) */
function sovGroups(d){
  d=d||{};
  const g=function(x){return (x&&Array.isArray(x.items))?x:{count:(x&&x.count)||0,items:[]}};
  return {titles:g(d.titles),manga:g(d.manga),persons:g(d.persons),collections:g(d.collections)};
}
function sovEmptyHtml(){
  const recents=sovRecent.length?`
    <p class="sov-label">Недавние запросы</p>
    <div class="sov-chips">${sovRecent.map(r=>`<button class="sov-chip" data-q="${sovEsc(r)}">${sovEsc(r)}</button>`).join('')}<button class="sov-chip sov-chip--clear" data-clear="1">очистить</button></div>`:'';
  return `
    ${recents}
    <div class="sov-popular" data-popular="1"></div>
    <p class="sov-hint">Поиск понимает названия (русские и оригинальные), имена персон, названия подборок, ссылки и ID Кинопоиска / Shikimori.</p>`;
}
/* догружаем «Популярно сейчас» в уже отрисованный пустой экран */
function sovFillPopular(){
  const box=document.querySelector('[data-popular="1"]');
  if(!box)return;
  sovPopular(6).then(function(items){
    if(!box.isConnected)return;
    if(!items.length){box.remove();return}
    box.innerHTML=`<p class="sov-label">Популярно сейчас</p>
      <div>${items.map(function(t){return srItem(sovTitleCard(t),null,false)}).join('')}</div>`;
  });
}
/* итоговый html выдачи по данным бэкенда */
function sovFinalHtml(q,data,err){
  const qq=(q||'').trim();
  const norm=qq.length>1?qq.toLowerCase():null;
  if(!qq)return sovEmptyHtml();
  if(err){
    return srMiss('Поиск недоступен',
      'Не удалось связаться с бэкендом'+(err&&err.message?' ('+sovEsc(err.message)+')':'')+'. Проверьте, запущен ли сервер, и попробуйте ещё раз.');
  }
  const g=sovGroups(data);
  const total=g.titles.count+g.manga.count+g.persons.count+g.collections.count;
  if(!total){
    return `<p class="sov-empty">По запросу «${sovEsc(qq)}» ничего не нашлось — попробуйте иначе: другой язык названия, имя персоны или автора подборки.</p>
      <p class="sov-hint">Поиск также понимает ссылки и ID Кинопоиска / Shikimori.</p>`;
  }
  let html='',shown=0;
  if(g.titles.items.length){
    html+=`<p class="sov-label">Тайтлы · ${g.titles.count}</p>`
      +g.titles.items.slice(0,SOV_T_CAP).map(t=>srItem(sovTitleCard(t),norm)).join('');
    shown+=Math.min(g.titles.items.length,SOV_T_CAP);
  }
  if(g.manga.items.length){
    html+=`<p class="sov-label">Манга · ${g.manga.count}</p>`
      +g.manga.items.slice(0,SOV_M_CAP).map(m=>srItem(sovMangaCard(m),norm)).join('');
    shown+=Math.min(g.manga.items.length,SOV_M_CAP);
  }
  if(g.persons.items.length){
    html+=`<p class="sov-label">Персоны · ${g.persons.count}</p>`
      +g.persons.items.slice(0,SOV_P_CAP).map(p=>srPerson(sovPersonCard(p),norm)).join('');
    shown+=Math.min(g.persons.items.length,SOV_P_CAP);
  }
  if(g.collections.items.length){
    html+=`<p class="sov-label">Подборки · ${g.collections.count}</p>`
      +g.collections.items.slice(0,SOV_C_CAP).map(c=>srColl(sovCollCard(c),norm)).join('');
    shown+=Math.min(g.collections.items.length,SOV_C_CAP);
  }
  if(total>shown){
    html+=`<div class="sr-all" data-q="${sovEsc(qq)}" role="button" tabindex="0" aria-label="Все результаты по запросу ${sovEsc(qq)}">
      <span>Все результаты по запросу «${sovMark(qq,norm)}»</span>
      <span class="sr-all-n">${total}</span>${SOV_ARROW_ICO}
    </div>`;
  }
  return html||'<p class="sov-empty">Ничего не нашлось</p>';
}

/* ---------- индикатор загрузки ---------- */
function sovWave(on){
  const p=document.querySelector('.sov-panel');
  if(p)p.classList.toggle('is-searching',!!on);
}
function sovLoadRow(q){
  const qq=(q||'').trim();
  const row='<div class="sov-sk-row"><span class="sov-sk-img"></span><span class="sov-sk-ln"><i></i><i></i></span><span class="sov-sk-side"></span></div>';
  return `<div class="sov-load" role="status">
    <p class="sov-load-line">Идёт поиск${qq?' «'+sovEsc(qq)+'»':''}…</p>
    <div class="sov-sk" aria-hidden="true">${row.repeat(3)}</div>
  </div>`;
}

/* ---------- поиск: debounce → запрос бэкенда → выдача ---------- */
const SOV_DELAY=420;
let sovT1=null,sovSeq=0,sovLastData=null,sovLastQ='';
function sovStop(){if(sovT1){clearTimeout(sovT1);sovT1=null}}
function sovSearch(q){
  sovStop();
  const qq=(q||'').trim();
  if(!qq){sovSeq++;sovWave(false);$('#sovBody').innerHTML=sovEmptyHtml();sovFillPopular();return}
  const seq=++sovSeq;
  sovWave(true);
  $('#sovBody').innerHTML=sovLoadRow(qq);
  sovT1=setTimeout(function(){
    if(seq!==sovSeq)return;
    sovApi('/api/v1/search?q='+encodeURIComponent(qq)).then(function(data){
      if(seq!==sovSeq)return;
      sovLastData=data;sovLastQ=qq;
      sovWave(false);
      $('#sovBody').innerHTML=sovFinalHtml(qq,data,false);
    },function(err){
      if(seq!==sovSeq)return;
      sovLastData=null;sovLastQ=qq;
      sovWave(false);
      $('#sovBody').innerHTML=sovFinalHtml(qq,null,err);
    });
  },SOV_DELAY);
}
/* Enter: если выдача уже на экране — первый результат; если запрос
   в полёте — не ждём, открываем полную страницу (она досмотрит сама) */
function sovEnter(){
  const qq=sovInput.value.trim();
  if(!qq)return;
  const first=$('#sovBody .sr-item');
  if(first&&sovLastQ===qq){sovSaveRecent(qq);first.click();return}
  if(sovT1){sovStop();sovSeq++;sovWave(false);sovOpenAll(qq)}
}

/* ---------- открытие / закрытие ---------- */
function openSearch(){
  hidePreview();
  closeStatusMenu();
  $('#searchOverlay').classList.remove('hidden');
  document.body.style.overflow='hidden';
  sovSearch(sovInput.value);
  setTimeout(()=>sovInput.focus(),40);
}
function closeSearch(){
  sovStop();sovSeq++;sovWave(false);
  $('#searchOverlay').classList.add('hidden');
  document.body.style.overflow='';
}
sovInput.addEventListener('input',()=>sovSearch(sovInput.value));
sovInput.addEventListener('keydown',e=>{
  if(e.key==='Enter'){e.preventDefault();sovEnter()}
});
$('#sovClose').addEventListener('click',closeSearch);
safeOverlayClose($('#sovBack'),closeSearch);
$('#searchOpen').addEventListener('click',openSearch);
$('#hdrSearchIcon').addEventListener('click',openSearch);
$('#mobSearchBtn').addEventListener('click',openSearch);
/* полная страница результатов: липкая строка внизу дропдауна */
function sovOpenAll(q){
  sovSaveRecent(q);
  location.href='/search/?q='+encodeURIComponent(q);
}
$('#sovBody').addEventListener('click',e=>{
  const chip=e.target.closest('.sov-chip');
  if(chip){
    if(chip.dataset.clear){
      sovRecent.length=0;
      try{localStorage.removeItem('kuvion_sov_recent_v1')}catch(err){}
      sovSearch('');sovInput.focus();return;
    }
    sovInput.value=chip.dataset.q;sovSearch(chip.dataset.q);sovInput.focus();
    return;
  }
  const all=e.target.closest('.sr-all');
  if(all)sovOpenAll(all.dataset.q);
});
$('#sovBody').addEventListener('keydown',e=>{
  if(e.key==='Enter'){
    const all=e.target.closest('.sr-all');
    if(all)sovOpenAll(all.dataset.q);
  }
});
