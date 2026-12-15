/* Kuvion — авторизация v4 (общий для всех страниц).
   Живой бэкенд kuvion-api: POST /api/v1/auth/login · register · refresh ·
   logout, GET /api/v1/auth/google/start; сессия проверяется через
   GET /api/v1/users/me (Bearer). Адрес API — та же цепочка, что в
   kuvion-data.js: localStorage «kuvion_api_url» → /api-url.json →
   http://127.0.0.1:8000.
   Токены: localStorage «kuvion_auth» = {access, refresh, user} — его же
   читает kuvion-data.js и прикладывает Authorization: Bearer ко всем
   запросам пространств (чекбокс «Запомнить меня» пока декоративный,
   как и раньше).
   Если бэкенд недоступен — демо-вход (localStorage «kuvion_demo»), сайт
   продолжает работать как раньше.
   v4: правки вносятся прямо в этот файл (источник истины). Пересборка
   build_prod.py из черновиков download/ затрёт их — сначала перенесите
   правки в черновик. */
"use strict";
/* ---------- авторизация ---------- */
const validEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
/* логин — email ИЛИ ник (старый сайт логинился по нику) */
const validLogin=v=>validEmail(v)||/^[a-zA-Z0-9_]{2,20}$/.test(v.trim());
/* ник по контракту бэкенда: 2-20, латиница/цифры/_ */
const validHandle=v=>/^[a-zA-Z0-9_]{2,20}$/.test(v.trim());
/* скролл-лок: пока модалка открыта, страница под ней не листается */
function lockScroll(on){document.body.style.overflow=on?'hidden':'';}

/* ---------- вызов API ---------- */
var AUTH_KEY='kuvion_auth',DEMO_KEY='kuvion_demo',DEFAULT_API='http://127.0.0.1:8000';
var authBasePromise=null;
function authStoredBase(){
  try{var v=localStorage.getItem('kuvion_api_url');return (v||'').trim()||null}catch(e){return null}
}
function authBase(){
  if(authBasePromise)return authBasePromise;
  var stored=authStoredBase();
  authBasePromise=(stored?Promise.resolve(stored):fetch('/api-url.json',{cache:'no-store'})
    .then(function(r){return r.ok?r.json():null})
    .catch(function(){return null})
    .then(function(j){return (j&&typeof j.apiUrl==='string'&&j.apiUrl.trim())||DEFAULT_API}))
    .then(function(b){return String(b).replace(/\/+$/,'')});
  return authBasePromise;
}
/* api(method, path, body, token) → Promise<{ok,status,data}>.
   Сетевой обрыв = reject (вызывающий код уходит в демо-фолбэк). */
function api(method,path,body,token){
  return authBase().then(function(base){
    var headers={};
    if(body)headers['Content-Type']='application/json';
    if(token)headers.Authorization='Bearer '+token;
    return fetch(base+'/api/v1'+path,{
      method:method,headers:headers,
      body:body?JSON.stringify(body):undefined
    });
  }).then(function(r){
    return r.json().catch(function(){return null}).then(function(data){
      return {ok:r.ok,status:r.status,data:data};
    });
  });
}
var apiErrMsg=function(res,fallback){
  return (res&&res.data&&res.data.error&&res.data.error.message)||fallback;
};

/* ---------- токены в хранилище ---------- */
function readAuth(){
  try{
    var raw=localStorage.getItem(AUTH_KEY)||sessionStorage.getItem(AUTH_KEY);
    if(!raw)return null;
    var j=JSON.parse(raw);
    return (j&&j.access)?j:null;
  }catch(e){return null}
}
function saveAuth(tokens){
  var payload={access:tokens.accessToken,refresh:tokens.refreshToken,
               user:tokens.user||null};
  try{
    localStorage.setItem(AUTH_KEY,JSON.stringify(payload));
    sessionStorage.removeItem(AUTH_KEY);
  }catch(e){}
  return payload;
}
function clearAuth(){
  try{localStorage.removeItem(AUTH_KEY);sessionStorage.removeItem(AUTH_KEY);
      localStorage.removeItem(DEMO_KEY);}catch(e){}
}
function isDemo(){try{return localStorage.getItem(DEMO_KEY)==='1'}catch(e){return false}}
function setDemo(on){try{on?localStorage.setItem(DEMO_KEY,'1'):localStorage.removeItem(DEMO_KEY)}catch(e){}}

/* ---------- состояние «гость/пользователь» ----------
   Страницы при инициализации зовут setUser('user') (демо-умолчание).
   Реальное состояние вычисляет restoreAuth() и переигрывает его ещё
   дважды (3с/8с) — на случай, когда части страницы отрисовались позже
   и вернули демо-умолчание. */
var authState=null;
function applyMode(mode){
  authState=mode;
  if(typeof window.setUser==='function'){
    try{window.setUser(mode)}catch(e){}
  }
}
function reassertMode(){if(authState)applyMode(authState);}
function reassertLater(){setTimeout(reassertMode,3000);setTimeout(reassertMode,8000);}
function whenSetUser(){
  return new Promise(function(ok){
    (function tick(n){
      if(typeof window.setUser==='function'||n>=50)return ok();
      setTimeout(function(){tick(n+1)},100);
    })(0);
  });
}

/* ---------- профиль в шапке ---------- */
function applyUser(u){
  if(!u||typeof u!=='object')return;
  var name=String(u.displayName||u.handle||'user').trim()||'user';
  var letter=name.charAt(0).toUpperCase();
  var pic=(typeof u.avatar==='string'&&/^https?:\/\//.test(u.avatar))?u.avatar:'';
  ['#avatarCore','#avatarCoreMenu'].forEach(function(sel){
    var el=document.querySelector(sel);
    if(!el)return;
    if(pic){el.textContent='';el.style.backgroundImage='url("'+pic+'")';
            el.style.backgroundSize='cover';el.style.backgroundPosition='center';}
    else{el.textContent=letter;el.style.backgroundImage='';}
  });
  document.querySelectorAll('.acct-name').forEach(function(el){el.textContent=name;});
}

/* ---------- вход (демо-фолбэк, если бэкенд недоступен) ---------- */
function demoLogin(msg){
  setDemo(true);
  applyMode('user');
  closeAuth();
  toast(msg);
}

/* пилюля вкладок «течёт» от кнопки к кнопке — та же анимация, что у
   сортировки комментариев и «Новые / Популярные» в подборках */
function authGlide(btn){
  const seg=$('#authTabs');
  let g=seg.querySelector('.seg-glider');
  if(!g){
    g=document.createElement('i');
    g.className='seg-glider';g.setAttribute('aria-hidden','true');
    seg.appendChild(g);seg.classList.add('has-glider');
  }
  const b=btn||seg.querySelector('button.is-on');
  if(!b)return;
  const prev=Number(g.dataset.x)||0,x=b.offsetLeft,w=b.offsetWidth;
  /* асимметрия скругления в сторону движения — пилюля «растекается» */
  g.style.borderRadius=x>=prev?'8px 11px 11px 8px':'11px 8px 8px 11px';
  g.style.transform='translateX('+x+'px)';
  g.style.width=w+'px';
  g.dataset.x=x;
  clearTimeout(g._t);
  g._t=setTimeout(()=>{g.style.borderRadius='9px';},360);
}

function openAuth(mode){
  if(typeof hidePreview==='function')hidePreview();
  if(typeof closeStatusMenu==='function')closeStatusMenu();
  setAuthTab(mode||'login',true);
  $('#authModal').classList.remove('hidden');
  lockScroll(true);
  /* глайдер ставим после показа модалки: пока display:none,
     у кнопок нулевая геометрия */
  setTimeout(()=>authGlide(),40);
  const first=mode==='register'?$('#regEmail'):$('#loginEmail');
  setTimeout(()=>first&&first.focus(),60);
}
const closeAuth=()=>{$('#authModal').classList.add('hidden');lockScroll(false);};

let regStep=1;
const REG_LABELS={1:'Шаг 1 из 3 · Email (не обязателен)',2:'Шаг 2 из 3 · Пароль',3:'Шаг 3 из 3 · Никнейм'};
const REG_BTNS={1:'Далее',2:'Далее',3:'Создать аккаунт'};
function regGo(step,silent){
  regStep=step;
  $$('#regForm .reg-step').forEach(f=>f.classList.toggle('is-off',Number(f.dataset.rstep)!==step));
  $$('#regSteps .auth-step').forEach((s,i)=>{
    s.classList.toggle('is-cur',i===step-1);
    s.classList.toggle('is-done',i<step-1);
  });
  $('#regStepLabel').textContent=REG_LABELS[step];
  $('#regSubmit').textContent=REG_BTNS[step];
  $('#regBack').style.visibility=step===1?'hidden':'visible';
  const first=$(`#regForm .reg-step[data-rstep="${step}"] input`);
  if(first&&!silent)setTimeout(()=>first.focus(),40);
}
function setAuthTab(mode,silent){
  const btn=$(`#authTabs button[data-atab="${mode}"]`);
  $$('#authTabs button').forEach(b=>{
    const on=b===btn;
    b.classList.toggle('is-on',on);
    b.setAttribute('aria-selected',on?'true':'false');
  });
  const lp=$('#loginPanel'),rp=$('#registerPanel');
  lp.classList.toggle('is-off',mode!=='login');
  rp.classList.toggle('is-off',mode==='login');
  $('#authSub').textContent=mode==='login'
    ?'Войдите, чтобы синхронизировать список и прогресс'
    :'Три шага — и Kuvion запомнит ваши списки и прогресс';
  if(mode==='register')regGo(1,silent);
  if(!silent)authGlide(btn);
}

$('#authClose').addEventListener('click',closeAuth);
safeOverlayClose($('#authModal'),closeAuth);
$$('#authTabs button').forEach(b=>b.addEventListener('click',()=>setAuthTab(b.dataset.atab)));
$('#toRegister').addEventListener('click',()=>setAuthTab('register'));
$('#regBack').addEventListener('click',()=>{if(regStep>1)regGo(regStep-1);else setAuthTab('login');});

/* глаз: показать/скрыть пароль */
$$('.af-eye').forEach(btn=>btn.addEventListener('click',()=>{
  const input=document.getElementById(btn.dataset.eye);
  if(!input)return;
  const show=input.type==='password';
  input.type=show?'text':'password';
  btn.classList.toggle('is-on',show);
  btn.setAttribute('aria-label',show?'Скрыть пароль':'Показать пароль');
  input.focus({preventScroll:true});
}));

/* индикатор «ждём ответ» на кнопке отправки */
function submitBusy(btn,on,text){
  if(!btn)return;
  if(on){btn.dataset.txt=btn.textContent;btn.disabled=true;btn.textContent=text;}
  else{btn.disabled=false;if(btn.dataset.txt)btn.textContent=btn.dataset.txt;}
}

/* ---------- вход: POST /auth/login ---------- */
$('#loginForm').addEventListener('submit',e=>{
  e.preventDefault();
  const loginVal=$('#loginEmail').value.trim();
  const okE=validLogin(loginVal);
  const okP=$('#loginPass').value.length>0;
  $('#lfEmail').classList.toggle('has-err',!okE);
  $('#lfPass').classList.toggle('has-err',!okP);
  if(!(okE&&okP))return;
  const btn=$('#loginForm .auth-submit');
  submitBusy(btn,true,'Входим…');
  api('POST','/auth/login',{email:loginVal,password:$('#loginPass').value})
    .then(res=>{
      submitBusy(btn,false);
      if(res.ok&&res.data&&res.data.accessToken){
        saveAuth(res.data);
        applyUser(res.data.user);
        setDemo(false);
        applyMode('user');
        closeAuth();
        const who=res.data.user&&res.data.user.displayName?', '+res.data.user.displayName:'';
        toast('С возвращением'+who+'!');
      }else{
        /* сервер ответил ошибкой: показываем её, модалку не закрываем */
        if(res.status===401)$('#lfPass').classList.add('has-err');
        toast(apiErrMsg(res,'Не удалось войти'));
      }
    })
    .catch(()=>{ /* бэкенд недоступен — демо-вход */
      submitBusy(btn,false);
      demoLogin('Бэкенд недоступен — демо-вход');
    });
});
$('#forgotBtn').addEventListener('click',()=>toast('Восстановление пароля — в разработке'));

/* ---------- регистрация: 3 шага + POST /auth/register ----------
   Email не обязателен: письма не отправляем, адрес — запасной способ
   входа. Пустой email → аккаунт живёт на «ник + пароль». */
$('#regForm').addEventListener('submit',e=>{
  e.preventDefault();
  if(regStep===1){
    const raw=$('#regEmail').value.trim();
    const ok=!raw||validEmail(raw);   /* пусто — допустимо */
    $('#rfEmail').classList.toggle('has-err',!ok);
    if(ok)regGo(2);
  }else if(regStep===2){
    const p=$('#regPass').value,p2=$('#regPass2').value;
    const okP=p.length>=6,okM=p2===p;
    $('#rfPass').classList.toggle('has-err',!okP);
    $('#rfPass2').classList.toggle('has-err',!okM);
    if(okP&&okM)regGo(3);
  }else{
    const handle=$('#regName').value.trim();
    const ok=validHandle(handle);
    $('#rfName').classList.toggle('has-err',!ok);
    if(!ok){toast('Ник: 2-20 символов, латиница, цифры и _');return;}
    const btn=$('#regSubmit');
    submitBusy(btn,true,'Создаём…');
    api('POST','/auth/register',{
      email:$('#regEmail').value.trim()||undefined,
      password:$('#regPass').value,
      handle:handle
    }).then(res=>{
      submitBusy(btn,false);
      if(res.ok&&res.data&&res.data.accessToken){
        saveAuth(res.data);
        applyUser(res.data.user);
        setDemo(false);
        applyMode('user');
        closeAuth();
        toast('Аккаунт создан — добро пожаловать!');
      }else{
        const code=res.data&&res.data.error&&res.data.error.code;
        if(code==='email_taken'){regGo(1);$('#rfEmail').classList.add('has-err');}
        else if(code==='bad_handle'||code==='handle_taken'){$('#rfName').classList.add('has-err');}
        toast(apiErrMsg(res,'Не удалось создать аккаунт'));
      }
    }).catch(()=>{
      submitBusy(btn,false);
      demoLogin('Бэкенд недоступен — демо-аккаунт создан');
    });
  }
});

/* ---------- Google OAuth: GET /auth/google/start → redirect ----------
   Если на бэкенде не задан GOOGLE_CLIENT_ID (флаг googleAuth в /config),
   кнопку «Войти через Google» прячем — не дразнить пользователей. */
let _configPromise=null;
function authConfig(){
  if(_configPromise)return _configPromise;
  _configPromise=api('GET','/config').then(r=>(r.ok&&r.data)?r.data:null).catch(()=>null);
  return _configPromise;
}
function syncGoogleButtons(cfg){
  const off=!!(cfg&&cfg.googleAuth===false);
  ['#googleLogin','#googleReg'].forEach(sel=>{
    const b=document.querySelector(sel);
    if(b)b.style.display=off?'none':'';
  });
}
[$('#googleLogin'),$('#googleReg')].forEach(b=>b&&b.addEventListener('click',()=>{
  /* куда вернуться после входа: текущая страница (без oauth-токенов в URL) */
  const q=new URLSearchParams(location.search);
  q.delete('accessToken');q.delete('refreshToken');
  const back=location.pathname+(q.toString()?('?'+q.toString()):'')+location.hash;
  api('GET','/auth/google/start?redirect_to='+encodeURIComponent(back))
    .then(res=>{
      if(res.ok&&res.data&&res.data.url&&/^https:\/\//.test(res.data.url)){
        location.href=res.data.url;
        return;
      }
      toast(apiErrMsg(res,'Вход через Google не настроен'));
    })
    .catch(()=>demoLogin('Бэкенд недоступен — демо-вход через Google'));
}));
authConfig().then(syncGoogleButtons);

/* ---------- выход: отзываем refresh-токен на сервере ----------
   Само переключение интерфейса делает страница (её обработчик
   #logoutConfirm); здесь — только API и очистка хранилища. */
(function(){
  const lc=document.querySelector('#logoutConfirm');
  if(!lc)return;
  lc.addEventListener('click',()=>{
    const a=readAuth();
    applyMode('guest');
    clearAuth();
    if(a&&a.refresh)api('POST','/auth/logout',{refresh_token:a.refresh}).catch(()=>{});
  });
})();

/* ---------- OAuth-возврат: токены в query ---------- */
(function(){
  try{
    const q=new URLSearchParams(location.search);
    const at=q.get('accessToken'),rt=q.get('refreshToken');
    if(at&&rt){
      saveAuth({accessToken:at,refreshToken:rt,user:null});
      setDemo(false);
      q.delete('accessToken');q.delete('refreshToken');
      const tail=(q.toString()?('?'+q.toString()):'')+location.hash;
      history.replaceState(null,'',location.pathname+tail);
    }
  }catch(e){}
})();

/* ---------- восстановление сессии ----------
   1) токена нет → гость (или демо-пользователь, если был демо-вход);
   2) токен есть → GET /users/me: 200 — пользователь; 401 — пробуем
      refresh (ротация); сеть недоступна — доверяем сохранённой сессии. */
function restoreAuth(){
  const a=readAuth();
  if(!a){
    applyMode(isDemo()?'user':'guest');
    reassertLater();
    return;
  }
  api('GET','/users/me',null,a.access)
    .then(res=>{
      if(res.ok&&res.data){
        const u=res.data.user||res.data; /* /users/me отдаёт плоский профиль */
        saveAuth({accessToken:a.access,refreshToken:a.refresh,user:u});
        applyUser(u);
        applyMode('user');
        reassertLater();
        return;
      }
      if(res.status===401){
        return api('POST','/auth/refresh',{refresh_token:a.refresh})
          .then(r2=>{
            if(r2.ok&&r2.data&&r2.data.accessToken){
              saveAuth(r2.data);
              applyUser(r2.data.user);
              applyMode('user');
            }else{
              clearAuth();
              applyMode('guest');
            }
            reassertLater();
          })
          .catch(()=>{ /* сеть пропала прямо во время refresh — доверяем сессии */
            applyMode('user');
            reassertLater();
          });
      }
      /* прочая ошибка сервера (500 и т.п.) — не разлогиниваем */
      applyUser(a.user);
      applyMode('user');
      reassertLater();
    })
    .catch(()=>{ /* бэкенд недоступен — доверяем сохранённой сессии */
      applyUser(a.user);
      applyMode('user');
      reassertLater();
    });
}
(function(){
  const run=()=>whenSetUser().then(restoreAuth);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);
  else run();
})();

/* наружу — для отладки и других скриптов */
window.KuvionAuth={
  api:api,
  restore:restoreAuth,
  mode:()=>authState,
  isDemo:isDemo,
  readAuth:readAuth
};
