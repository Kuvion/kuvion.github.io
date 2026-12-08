#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Разовое преобразование: удаление макетов демо-плееров со страниц
kuvion.github.io (запускается из корня checkout одним прогоном).

Скрипт идемпотентен только в смысле «повторный запуск падает на
ассертах, ничего не портя»: все замены требуют точных исходных строк
текущего состояния репозитория. Любое расхождение — ошибка до записи.

Что удаляется (макет превью-плеера):
  • HTML: блок .pv-video (фейковый «трейлер», прогресс, громкость)
  • CSS: .pv-video/.pv-vchip/.pv-vbar/.pv-vol/.vs-*/.pv-vmute/
         .pv-thumb--trailer/.pv-media.is-trailer/.pv-media.is-paused,
         @keyframes pv-kb и pv-progress; на персоне — мёртвый CSS
         «ПЛЕЕР (макет размещения)» и остатки pl-/ple-/.player
  • JS: трейлерная ветка pvSetMedia/pvFill, WebAudio-синтезатор
        (VOL/volUI/audioEnsure/audioSync) и обработчики громкости
        превью, тосты «Плеер — в разработке» → переход на /title/

Настоящий плеер /title/ (LIVE_VID, kinobox, iframe, VOL-громкость,
@keyframes pl-kb/pl-spin, live-слой) не трогается. На /title/ демо-плеер
дополнительно выключен и в пустом режиме (честная заглушка).
"""
import re
import subprocess
import os
import sys

try:
    subprocess.run(['node', '--version'], capture_output=True)
    HAVE_NODE = True
except (FileNotFoundError, OSError):
    HAVE_NODE = False

BASE = ''
STD_PAGES = [
    'index.html', 'catalog/index.html', 'collections/index.html',
    'collections/new/index.html', 'mylist/index.html',
    'notifications/index.html', 'profile/index.html',
    'schedule/index.html', 'search/index.html', 'settings/index.html',
]

PVSETMEDIA_NEW = """function pvSetMedia(i,opts){
  PVD.idx=i;
  const m=PVD.media[i];
  if(!m)return;
  const media=$('#pvMedia'),img=$('#pvImg');
  $$('#pvThumbs .pv-thumb').forEach((b,k)=>b.classList.toggle('is-on',k===i));
  /* активная миниатюра выезжает в центр, если полоса прокручивается */
  const strip=$('#pvThumbs'),btn=strip.children[i];
  if(btn)strip.scrollTo({left:Math.max(0,btn.offsetLeft-(strip.clientWidth-btn.offsetWidth)/2),behavior:'smooth'});
  clearInterval(PVD.frameT);
  img.style.opacity=opts&&opts.auto?.35:0; /* автосмена — мягче, без «провала» */
  setTimeout(()=>{img.src=m.src;img.style.opacity=1;},opts&&opts.auto?120:160);
}"""

PVFILL_NEW = """function pvFill(t){
  $('#pvTitle').textContent=t.title;
  $('#pvMeta').innerHTML=
    `<span class="rating-pill rating-pill--${ratingCls(t.rating)}" style="position:static">${I.star} ${t.rating.toFixed(1)}</span>`+
    `<span>${t.year}</span><span class="hm-sep">·</span><span>${t.type}</span>`+
    `<span class="hm-sep">·</span><span>${t.genres.join(', ')}</span>`;
  updatePvStatus(t);
  $('#pvDesc').textContent=t.desc||'Описание появится позже.';
  /* кадров может быть сколько угодно: сначала широкие кадры,
     постер добавляется только если широких меньше двух */
  const wides=[t.wide,t.wide2,t.wide3,t.wide4].filter(Boolean);
  const shots=wides.length>=2?wides:wides.concat(t.poster).filter(Boolean);
  PVD.media=shots.map(s=>({kind:'shot',src:s}));
  $('#pvImg').src=shots[0]||t.poster;
  $('#pvThumbs').innerHTML=PVD.media.map((m,i)=>
    `<button class="pv-thumb" data-m="${i}"><img src="${m.src}" alt="" loading="lazy"></button>`).join('');
  const strip=$('#pvThumbs');
  strip.scrollLeft=0;
  requestAnimationFrame(()=>strip.classList.toggle('is-scrollable',strip.scrollWidth>strip.clientWidth+4));
  $('#pvFav').classList.toggle('is-on',!!t.fav);
  pvSetMedia(0);
}"""

PVGO_WATCH = """const pvGoWatch=()=>{
  if(PVD.card&&PVD.card.dataset.id)location.href='/title/?id='+encodeURIComponent(PVD.card.dataset.id);
};
$('#pvPlay').addEventListener('click',pvGoWatch);
$('#pvWatchBtn').addEventListener('click',pvGoWatch);"""

TOAST_PAIR_OLD = """$('#pvPlay').addEventListener('click',()=>toast('Плеер — в разработке (демо-макет)'));
$('#pvWatchBtn').addEventListener('click',()=>toast('Плеер — в разработке (демо-макет)'));"""

PVGO_WATCH_OLD = """const pvGoWatch=()=>{
  if(PVD.card&&PVD.card.dataset.id){location.href='/title/?id='+encodeURIComponent(PVD.card.dataset.id);return;}
  toast('Плеер — в разработке (демо-макет)');
};"""

PVGO_WATCH_NEW = """const pvGoWatch=()=>{
  if(PVD.card&&PVD.card.dataset.id)location.href='/title/?id='+encodeURIComponent(PVD.card.dataset.id);
};"""

MOCK_PREFIXES = (
    '.pv-video', '.pv-media.is-trailer', '.pv-media.is-paused',
    '.pv-vchip', '.pv-vbar', '.pv-vol', '.pv-vmute',
    '.pv-thumb--trailer', '.vs-rail', '.vs-fill', '.vs-thumb', '.vs-bubble',
)
VS_BASE = {'.vs-rail', '.vs-fill', '.vs-thumb', '.vs-bubble'}

FILES = STD_PAGES + [
    'person/index.html', 'manga/index.html', 'title/index.html',
    'plus/index.html',
]


def read(path):
    with open(BASE + path, encoding='utf-8') as f:
        return f.read()


def write(path, src):
    with open(BASE + path, 'w', encoding='utf-8') as f:
        f.write(src)


def extract_fn(src, name):
    i = src.find('function ' + name + '(')
    if i < 0:
        return None
    j = src.index('{', i)
    depth, k = 0, j
    while k < len(src):
        c = src[k]
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return src[i:k + 1]
        k += 1
    return None


def mk_part_is_dead(extra_tokens=()):
    def check(p):
        p = p.strip()
        if any(p.startswith(x) for x in MOCK_PREFIXES):
            return True
        return any(tok in p for tok in extra_tokens)
    return check


def filter_css(css, part_is_dead, keep_vs=False, extra_kf=()):
    out = []
    i, n = 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0:
            out.append(css[i:])
            break
        depth, k = 0, j
        while k < n:
            if css[k] == '{':
                depth += 1
            elif css[k] == '}':
                depth -= 1
                if depth == 0:
                    break
            k += 1
        if k >= n:
            out.append(css[i:])
            break
        rule_end = k + 1
        sel = css[i:j]
        sel_clean = re.sub(r'/\*[\s\S]*?\*/', '', sel).strip()
        if sel_clean.startswith('@media') or sel_clean.startswith('@supports'):
            out.append(css[i:j + 1] + filter_css(css[j + 1:k], part_is_dead, keep_vs, extra_kf) + '}')
            i = rule_end
            continue
        if sel_clean.startswith('@keyframes'):
            if any(name in sel_clean for name in ('pv-kb', 'pv-progress') + tuple(extra_kf)):
                i = rule_end
                continue
            out.append(css[i:rule_end])
            i = rule_end
            continue
        parts = [p for p in sel_clean.split(',') if p.strip()]
        if parts and all(part_is_dead(p) for p in parts):
            if keep_vs and any(p.strip() in VS_BASE for p in parts):
                out.append(css[i:rule_end])
                i = rule_end
                continue
            coms = re.findall(r'/\*[\s\S]*?\*/', sel)
            if coms:
                out.append('\n' + ''.join(coms) + '\n')
            i = rule_end
            continue
        out.append(css[i:rule_end])
        i = rule_end
    return ''.join(out)


def filter_style_blocks(html, part_is_dead, keep_vs=False, extra_kf=()):
    def repl(m):
        return '<style>' + filter_css(m.group(1), part_is_dead, keep_vs, extra_kf) + '</style>'
    return re.sub(r'<style[^>]*>([\s\S]*?)</style>', repl, html)


def remove_pvvideo_html(src):
    s = src.index('<div class="pv-video"')
    e = src.index('<div class="pv-shade">')
    assert e > s, 'pv-shade должен идти после pv-video'
    return src[:s] + src[e:]


def remove_media_click(src):
    start = src.find("$('#pvMedia').addEventListener('click'")
    if start < 0:
        return src
    end = src.index('\n});', start) + len('\n});')
    return src[:start] + src[end:]


def remove_std_volume_block(src):
    s = src.index('/* ---------- громкость трейлера ----------')
    vm = src.index("$('#pvVMute').addEventListener")
    iife = src.index('(function(){', vm)
    e = src.index('})();', iife) + len('})();')
    return src[:s] + src[e:]


def remove_title_pv_volume_handlers(src):
    old = """$('#pvVMute').addEventListener('click',()=>{
  VOL.muted=!VOL.muted;
  volUI();audioSync();
});
"""
    assert old in src
    src = src.replace(old, '')
    key = "const slider=$('#pvVolSlider'),wrap=$('#pvVol');"
    iife = src.rindex('(function(){', 0, src.index(key))
    e = src.index('})();', iife) + len('})();')
    return src[:iife] + src[e:]


def strip_audiosync_calls(src):
    src = re.sub(r'^[ \t]*audioSync\(\);[ \t]*\r?\n', '', src, flags=re.M)
    src = src.replace(".add('hidden');audioSync();}", ".add('hidden');}")
    return src


def transform_std(path, replace_toast, hero_fix=False, pvgo_fix=False):
    src = read(path)
    src = remove_pvvideo_html(src)
    old_set = extract_fn(src, 'pvSetMedia')
    old_fill = extract_fn(src, 'pvFill')
    assert old_set and old_fill, f'{path}: нет pvSetMedia/pvFill'
    assert 'pvVFrame' in old_set and "kind:'trailer'" in old_fill
    src = src.replace(old_set, PVSETMEDIA_NEW)
    src = src.replace(old_fill, PVFILL_NEW)
    src = remove_media_click(src)
    src = remove_std_volume_block(src)
    src = strip_audiosync_calls(src)
    if replace_toast:
        assert TOAST_PAIR_OLD in src, f'{path}: нет тостов превью'
        src = src.replace(TOAST_PAIR_OLD, PVGO_WATCH)
    if pvgo_fix:
        assert PVGO_WATCH_OLD in src, f'{path}: нет pvGoWatch с тостом'
        src = src.replace(PVGO_WATCH_OLD, PVGO_WATCH_NEW)
    if hero_fix:
        old_hero = "    toast('Плеер — в разработке (демо-макет)');return;"
        assert old_hero in src, f'{path}: нет hero-фолбэка'
        src = src.replace(old_hero, '    return;')
    src = filter_style_blocks(src, mk_part_is_dead())
    write(path, src)


def transform_person(path):
    src = read(path)
    src = remove_pvvideo_html(src)
    old_set = extract_fn(src, 'pvSetMedia')
    old_fill = extract_fn(src, 'pvFill')
    assert old_set and old_fill
    src = src.replace(old_set, PVSETMEDIA_NEW)
    src = src.replace(old_fill, PVFILL_NEW)
    src = remove_media_click(src)
    stub_old = """/* ---------- звук превью ----------
   На странице тайтла здесь жил синтезатор громкости трейлера
   (WebAudio). Персона не играет видео — оставляем синхронизацию
   пустой: превью-панель зовёт её после смены кадров */
function audioSync(){}
function volUI(){}
"""
    assert stub_old in src, f'{path}: нет заглушек звука'
    src = src.replace(stub_old, '')
    src = strip_audiosync_calls(src)
    anchor = "$('#pvNext').addEventListener('click',()=>pvStep(1));"
    assert anchor in src
    insert = (anchor + '\n'
              '/* «Смотреть» из превью — ведём на страницу тайтла (плеер — там) */\n'
              + PVGO_WATCH)
    src = src.replace(anchor, insert)
    s = src.index('/* ============ ПЛЕЕР (макет размещения) ============')
    e = src.index('/* ============ ХРОНОЛОГИЯ ============')
    src = src[:s] + src[e:]
    dead = mk_part_is_dead(extra_tokens=('.pl-', '.ple-', '.player', '.pe-prog', '#plEpsWrap'))
    src = filter_style_blocks(src, dead, extra_kf=('pl-kb', 'pl-spin'))
    write(path, src)


def transform_manga(path):
    src = read(path)
    src = remove_pvvideo_html(src)
    src = filter_style_blocks(src, mk_part_is_dead())
    write(path, src)


def transform_title(path):
    src = read(path)
    src = remove_pvvideo_html(src)
    old_set = extract_fn(src, 'pvSetMedia')
    old_fill = extract_fn(src, 'pvFill')
    assert old_set and old_fill
    src = src.replace(old_set, PVSETMEDIA_NEW)
    src = src.replace(old_fill, PVFILL_NEW)
    src = remove_media_click(src)
    src = remove_title_pv_volume_handlers(src)
    assert TOAST_PAIR_OLD in src
    src = src.replace(TOAST_PAIR_OLD, PVGO_WATCH)
    hw_old = """  const hw=e.target.closest('[data-hero-watch]');
  if(hw){toast('Плеер — в разработке (демо-макет)');return;}
"""
    assert hw_old in src
    src = src.replace(hw_old, '')
    src = filter_style_blocks(src, mk_part_is_dead(), keep_vs=True)
    write(path, src)


def transform_plus(path):
    src = read(path)
    src = filter_style_blocks(src, mk_part_is_dead())
    write(path, src)


# ---------- пост-обработка: осиротевшие комментарии ----------

CSS_COMMENT_1 = """/* «трейлер»: имитация видео — кен-бёрнс, полоса прогресса, звук */

/* громкость трейлера: кнопка + выдвижной ползунок. Поднята над
   полосой таймлайна (bottom:26px), чтобы не наезжать на неё.
   В проде слайдер управляет плеером YouTube (IFrame API:
   player.setVolume(0..100)); в макете звук синтезирует WebAudio. */

"""
THUMBS_OLD = """/* миниатюры: вручную переключаем «трейлер / кадры»; кадров может
   быть много — полоса прокручивается, активная выезжает в центр */"""
THUMBS_NEW = """/* миниатюры: кадров может быть много — полоса прокручивается,
   активная выезжает в центр */"""
ARROWS_OLD = "/* стрелки ‹ › — листаем трейлер и кадры по кругу */"
ARROWS_NEW = "/* стрелки ‹ › — листаем кадры по кругу */"
AUTO_OLD = """/* автосмена кадров: пока превью открыт и курсор не на медиаблоке,
   кадры сами сменяют друг друга (трейлер не трогаем — он «играет») */"""
AUTO_NEW = """/* автосмена кадров: пока превью открыт и курсор не на медиаблоке,
   кадры сами сменяют друг друга */"""

T_VOLCOM_OLD = """/* ---------- громкость трейлера ----------
   Трейлеры мы не храним (HLS-потоков нет) — в проде они будут
   отдаваться через YouTube IFrame API, и этот же слайдер будет
   дёргать плеер напрямую:
     yt.setVolume(Math.round(VOL.level*100)); yt.mute(); yt.unMute();
   Чтобы в макете громкость можно было реально пощупать, звук
   синтезируется локально через WebAudio: тихий «кинематографичный»
   гул, громкость которого и управляет ползунком. */"""
T_VOLCOM_NEW = """/* ---------- громкость ----------
   Уровень один на весь сайт: живое видео (LIVE_VID) берёт его
   напрямую (мост volume/muted), панель плеера обновляет volUI. */"""
T_VOLUI_OLD = """function volUI(){
  /* громкость одна на превью и плеер — обновляем обе панели */
  const pct=Math.round(VOL.level*100);
  [['#vsFill','#vsThumb','#vsBubble','#pvVolSlider'],
   ['#plVsFill','#plVsThumb','#plVsBubble','#plVsSlider']].forEach(ids=>{
    const f=$(ids[0]);if(!f)return;
    f.style.width=pct+'%';
    $(ids[1]).style.left=pct+'%';
    $(ids[2]).textContent=pct+'%';
    $(ids[3]).setAttribute('aria-valuenow',String(pct));
  });
  const off=VOL.muted||VOL.level===0;
  [['#pvVMute','#pvVol'],['#plMute','#plVol']].forEach(ids=>{
    const m=$(ids[0]);if(!m)return;
    m.innerHTML=volIcon();
    m.classList.toggle('is-off',off);
    m.setAttribute('aria-label',VOL.muted?'Включить звук':'Выключить звук');
    $(ids[1]).classList.toggle('is-muted',VOL.muted);
  });
}"""
T_VOLUI_NEW = """function volUI(){
  /* громкость плеера — обновляем панель под сценой */
  const pct=Math.round(VOL.level*100);
  [['#plVsFill','#plVsThumb','#plVsBubble','#plVsSlider']].forEach(ids=>{
    const f=$(ids[0]);if(!f)return;
    f.style.width=pct+'%';
    $(ids[1]).style.left=pct+'%';
    $(ids[2]).textContent=pct+'%';
    $(ids[3]).setAttribute('aria-valuenow',String(pct));
  });
  const off=VOL.muted||VOL.level===0;
  [['#plMute','#plVol']].forEach(ids=>{
    const m=$(ids[0]);if(!m)return;
    m.innerHTML=volIcon();
    m.classList.toggle('is-off',off);
    m.setAttribute('aria-label',VOL.muted?'Включить звук':'Выключить звук');
    $(ids[1]).classList.toggle('is-muted',VOL.muted);
  });
}"""
T_AUDIOSYNC_OLD = """  const media=$('#pvMedia');
  const pvActive=pv.classList.contains('show')
    &&media.classList.contains('is-trailer')
    &&!media.classList.contains('is-paused');
  const plActive=typeof PL!=='undefined'&&PL.playing&&!$('#playerStage').classList.contains('is-embed');   /* наш плеер «гудит»; у внешнего звук свой */
  const target=(pvActive||plActive)?volEff()*.16:0;"""
T_AUDIOSYNC_NEW = """  const plActive=typeof PL!=='undefined'&&PL.playing&&!$('#playerStage').classList.contains('is-embed');   /* наш плеер «гудит»; у внешнего звук свой */
  const target=plActive?volEff()*.16:0;"""

T_HEADER_OLD = """   Плеер, трейлер и страницы других тайтлов — заглушки: бэкенд
   сейчас переписывается, плеер и YouTube-трейлеры подвяжем к нему."""
T_HEADER_NEW = """   Плеер — наш собственный (live-слой ниже подключает источники);
   данные приходят с бэкенда kuvion-api."""
T_PLVOLCOM_OLD = "/* громкость плеера — тот же VOL, что у трейлера в превью */"
T_PLVOLCOM_NEW = "/* громкость плеера — общий VOL сайта */"

NEUTRALIZER_ANCHOR = """vwLoad();
vwApply(true);
plSetPlaying(false);"""
NEUTRALIZER = NEUTRALIZER_ANCHOR + """
/* ---------- пустой режим: демо-макет плеера выключен ----------
   В live-режиме живой слой ниже сам приводит сцену в нейтральное
   состояние и подключает источники. Здесь то же самое для пустого
   режима (бэкенд недоступен): вместо фейкового проигрывания и
   демо-источников — честная заглушка. Реальный плеер, его панель
   и громкость не тронуты: включатся, когда бэкенд ответит. */
(function(){
  if(KuvionData.mode==='live')return;
  var css=document.createElement('style');
  css.textContent=
    '.player-stage.is-live-empty .pl-frame,.player-stage.is-live-empty .pl-embed{display:none}';
  document.head.appendChild(css);
  stage.classList.remove('is-embed','is-loading');
  stage.classList.add('is-live-empty');
  PL.trailer=false;PL.dur=0;PL.t=0;plPaint();
  plSetPlaying(false);
  try{$('#plFrame').removeAttribute('src');}catch(_){}
  $('#plPanel').classList.add('hidden');
  $('#plEpsWrap').classList.add('hidden');
  $('#plNext').classList.add('hidden');
  $('#plChip').classList.add('hidden');
  $('#plSrcChip').classList.add('hidden');
  $('#plNotice').classList.remove('hidden');
  $('#plNoticeText').innerHTML='Бэкенд не отвечает — плееры недоступны. '+
    'Обнови страницу, когда он заработает.';
  /* «Смотреть»/«Трейлер» в hero: скроллим к сцене — там заглушка;
     демо-фрагмент и фейковый трейлер больше не запускаем */
  plStart=function(trailer){
    clearTimeout(plLoadT);
    $('#playerBlock').scrollIntoView({behavior:'smooth',block:'center'});
  };
  plToggle=function(){};
  nextEpisode=function(){};
})();"""


def cleanup_comments():
    for f in FILES:
        src = read(f)
        src = src.replace(CSS_COMMENT_1, '')   # у plus такого блока нет — замены нет
        src = src.replace(THUMBS_OLD, THUMBS_NEW)   # только у страниц с превью
        # у манги превью устроено проще: этих комментариев может не быть
        src = src.replace(ARROWS_OLD, ARROWS_NEW)
        src = src.replace(AUTO_OLD, AUTO_NEW)
        if f == 'title/index.html':
            for old, new in ((T_VOLCOM_OLD, T_VOLCOM_NEW),
                             (T_VOLUI_OLD, T_VOLUI_NEW),
                             (T_AUDIOSYNC_OLD, T_AUDIOSYNC_NEW),
                             (T_HEADER_OLD, T_HEADER_NEW),
                             (T_PLVOLCOM_OLD, T_PLVOLCOM_NEW),
                             (NEUTRALIZER_ANCHOR, NEUTRALIZER)):
                assert old in src, f'title: нет блока {old[:40]!r}'
                src = src.replace(old, new)
        write(f, src)


# ---------- финальная проверка ----------

def verify():
    ok = True
    for f in FILES:
        src = read(f)
        body = re.sub(r"^if\(typeof .*!=='undefined'\)window\.[A-Za-z]+=[A-Za-z]+;$", '', src, flags=re.M)
        body = re.sub(r'^\.hero-dots\.is-paused .*\n', '', body, flags=re.M)
        body = re.sub(r"\$\('#heroDots'\)\.classList\.(add|remove)\('is-paused'\);", '', body)
        bad = [w for w in ('pvVFrame', 'pv-vol', 'id="pvVol"', 'pvVMute', 'pv-vchip',
                           'pv-vbar', 'pv-thumb--trailer', 'Трейлер · 0:24',
                           "kind:'trailer'", 'Плеер — в разработке',
                           'WebAudio') if w in body]
        if f == 'title/index.html':
            # WebAudio — демо-фолбэк собственного плеера; «Плеер — в
            # разработке» — только в комментариях live-патча (документация)
            bad = [w for w in bad if w not in ('WebAudio', 'Плеер — в разработке')]
            for w in ('const VOL=', 'function volUI(', 'function audioSync(',
                      '@keyframes pl-kb', '@keyframes pl-spin'):
                if w not in src:
                    bad.append('ОТСУТСТВУЕТ: ' + w)
        else:
            for w in ('audioSync', 'const VOL', 'volUI'):
                if w in body:
                    bad.append(w)
        if bad:
            ok = False
            print(f'!! {f}: {bad}', file=sys.stderr)
    for f in FILES + ['404.html']:
        s = read(f)
        for n, m in enumerate(re.finditer(r'<script[^>]*>([\s\S]*?)</script>', s)):
            body = m.group(1)
            if not body.strip():
                continue
            tmp = f'/tmp/vfy_{n}.js'
            with open(tmp, 'w', encoding='utf-8') as fh:
                fh.write(body)
            if HAVE_NODE:
                r = subprocess.run(['node', '--check', tmp], capture_output=True, text=True)
            else:
                r = None
            os.remove(tmp)
            if HAVE_NODE and r.returncode != 0:
                ok = False
                print(f'!! {f}: синтаксис скрипта #{n}: {r.stderr[:200]}', file=sys.stderr)
            elif not HAVE_NODE:
                print(f'node недоступен — синтаксис скрипта #{f} #{n} не проверен')
    return ok


def main():
    for p in ['catalog/index.html', 'collections/index.html',
              'collections/new/index.html', 'mylist/index.html',
              'notifications/index.html', 'profile/index.html',
              'schedule/index.html', 'settings/index.html']:
        transform_std(p, replace_toast=True)
    transform_std('index.html', replace_toast=False, hero_fix=True, pvgo_fix=True)
    transform_std('search/index.html', replace_toast=False, hero_fix=True, pvgo_fix=True)
    transform_person('person/index.html')
    transform_manga('manga/index.html')
    transform_title('title/index.html')
    transform_plus('plus/index.html')
    cleanup_comments()
    if not verify():
        print('ПРОВЕРКА НЕ ПРОШЛА — файлы не считаются готовыми', file=sys.stderr)
        sys.exit(1)
    print('OK: макеты плееров удалены, проверки пройдены')


if __name__ == '__main__':
    main()
