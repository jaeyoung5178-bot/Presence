(() => {
  const D = window.DECK, S = D.slides, N = S.length;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), viewport = $('viewport');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let cur = 0, els = [], videoOpen = false, ytApi = null, player = null;
  const revealed = new Set(), watched = new Set();

  /* ---------- render ---------- */
  const pg = i => `<span class="pg">${String(i + 1).padStart(2, '0')} / ${N}</span>`;
  const ytThumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

  function html(s, i) {
    switch (s.layout) {
      case 'cover': return `<div class="ring"></div><div class="ring b"></div><div class="dot"></div>
        <img class="logo" src="assets/unicef-white.png" alt="UNICEF">
        <div class="in"><div class="kicker">${esc(s.kicker)}</div><h1>${esc(s.title)}</h1><p class="sub">${esc(s.sub)}</p></div>`;
      case 'agenda': return `<h2>${esc(s.title)}</h2><ol>${s.items.map(([n, t, d]) => `<li><b>${n}</b><strong data-g="t">${esc(t)}</strong><span data-g="d">${esc(d)}</span></li>`).join('')}</ol>${pg(i)}`;
      case 'section': return `<div class="kicker">CHAPTER ${esc(s.num)}</div><div class="num">${esc(s.num)}</div><h2>${esc(s.title)}</h2><p class="sub">${esc(s.sub)}</p>`;
      case 'statement': return `<div class="bar-accent"></div><div class="blob"></div><div class="in"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2><p class="sub">${esc(s.sub)}</p></div>${pg(i)}`;
      case 'video': {
        const v = s.video, bg = v.type === 'youtube' ? ytThumb(v.id) : v.poster;
        return `<div class="thumb" data-bg="${bg}"></div><div class="shade"></div>
          <div class="in"><div class="kicker">${esc(s.label)}</div><h2>${esc(s.title)}</h2>
          <button class="play" type="button" data-play>영상 재생</button><p class="hint">다음 → 전체화면 재생   ·   한 번 더 → 닫고 다음 장면</p></div>${pg(i)}`;
      }
      case 'quiz': {
        const q = esc(s.q).replace('[    ]', `<span class="blank">${esc(s.choices[s.answer])}</span>`);
        return `<div class="tag">${esc(s.num)}</div><div class="press">다음 버튼 → 정답 공개</div><h2>${q}</h2>
          <ul>${s.choices.map((c, k) => `<li data-g="q" class="${k === s.answer ? 'ok' : ''}"><b>${k + 1}</b>${esc(c)}</li>`).join('')}</ul>
          <div class="answer"><strong>${esc(s.reveal)}</strong><p>${esc(s.detail)}</p></div>${pg(i)}`;
      }
      case 'stats': return `<h2>${esc(s.title)}</h2><div class="grid">${s.stats.map(([b, t]) => `<div><b>${esc(b)}</b><span data-g="t">${esc(t)}</span></div>`).join('')}</div><span class="foot">${esc(s.foot)}</span>${pg(i)}`;
      case 'photo': {
        const contain = s.fit === 'contain';
        const cap = contain
          ? `<div class="cap"><h2>${esc(s.caption)}</h2></div>`
          : `<div class="grad"></div><div class="cap">${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ''}<h2>${esc(s.caption)}</h2>${s.sub ? `<p>${esc(s.sub)}</p>` : ''}</div>`;
        return `<div class="img" data-bg="${s.img}" style="background-position:${s.focus || 'center'}"></div>${cap}
          ${s.credit ? `<span class="credit">${esc(s.credit)}</span>` : ''}${pg(i)}`;
      }
      case 'flow': return `<div class="in"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <ol>${s.steps.map((t, k) => (k ? '<span class="arr">→</span>' : '') + `<li data-g="f">${esc(t)}</li>`).join('')}</ol>${pg(i)}`;
      case 'compare': {
        const col = c => `<div class="col ${c.tone}"><h3>${esc(c.head)}</h3><ul>${c.items.map(t => `<li data-g="c">${esc(t)}</li>`).join('')}</ul><p>${esc(c.foot)}</p></div>`;
        return `<h2>${esc(s.title)}</h2><div class="cols">${col(s.left)}${col(s.right)}</div>${pg(i)}`;
      }
      case 'voc': return `<h2>${esc(s.title)}</h2><div class="cols">
        <div class="col good"><h3>이렇게 기억된다 · 칭찬</h3>${s.good.map(t => `<q data-g="v">${esc(t)}</q>`).join('')}</div>
        <div class="col bad"><h3>이렇게도 기억된다 · 불만</h3>${s.bad.map(t => `<q data-g="v">${esc(t)}</q>`).join('')}</div></div>
        <span class="foot">${esc(s.foot)}</span>${pg(i)}`;
      case 'list': return `<div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <ol>${s.items.map((t, k) => `<li data-g="l"><b>${k + 1}</b>${esc(t)}</li>`).join('')}</ol>${pg(i)}`;
      case 'ambassadors': {
        const initial = n => esc(n.replace('故 ', '').slice(0, 1));
        const kr = new Set(['김연아', '정명훈']);
        return `<h2>${esc(s.title)}</h2>
          <div class="count"><b>${s.korea.length + s.global.length}</b><span>지금 이 화면에 있는 홍보대사</span></div>
          <div class="label k">유니세프 한국위원회 친선대사</div>
          <div class="kgrid">${s.korea.map(([n, j, r]) => `<div class="p"><i>${initial(n)}</i><strong data-g="n">${esc(n)}</strong><span>${esc(j)}</span><em>${esc(r)}</em></div>`).join('')}</div>
          <div class="label g">유니세프 글로벌 친선대사 · 임명 연도</div>
          <div class="ggrid">${s.global.map(([n, y]) => `<div class="g${kr.has(n) ? ' kr' : ''}"><strong>${esc(n)}</strong><span>${y}</span></div>`).join('')}</div>
          <span class="foot">${esc(s.foot)}</span>`;
      }
      case 'closing': return `<div class="ring"></div><h2>${esc(s.title)}</h2><p class="sub">${esc(s.sub)}</p>`;
    }
    return '';
  }

  // cards: render body properly (kept separate for readability)
  function cardsHtml(s, i) {
    return `<h2>${esc(s.title)}</h2><div class="grid">${s.cards.map(([b, t, p]) =>
      s.tone === 'alert'
        ? `<div class="card"><b>CASE</b><strong data-g="s">${esc(b)}</strong><p data-g="p">${esc(t)}</p><em data-g="e">${esc(p)}</em></div>`
        : `<div class="card"><b>${esc(b)}</b><strong data-g="s">${esc(t)}</strong><p data-g="p">${esc(p)}</p></div>`).join('')}</div>
      ${s.foot ? `<span class="foot">${esc(s.foot)}</span>` : ''}${pg(i)}`;
  }

  S.forEach((s, i) => {
    const el = document.createElement('section');
    const tone = s.layout === 'photo' ? ` ${s.fit === 'contain' ? 'contain' : ''} ${s.tone || 'dark'}` : '';
    el.className = `slide ${s.layout}${tone}${s.tone === 'alert' ? ' alert' : ''}`;
    el.innerHTML = s.layout === 'cards' ? cardsHtml(s, i) : html(s, i);
    el.setAttribute('aria-hidden', 'true');
    stage.append(el); els.push(el);
    const opt = document.createElement('option');
    opt.value = i; opt.textContent = `${String(i + 1).padStart(2, '0')} · ${(s.title || s.caption || s.q || s.section || '').replace(/\n/g, ' ')}`;
    $('jump').append(opt);
  });

  // agenda list
  let lastSec = '';
  S.forEach((s, i) => {
    if (s.section !== lastSec) { lastSec = s.section; const h = document.createElement('li'); h.className = 'sec'; h.textContent = s.section; h.onclick = () => { go(i); $('agenda').close(); }; $('agendaList').append(h); }
    const li = document.createElement('li'); li.dataset.i = i;
    li.innerHTML = `<span>${i + 1}</span>${esc((s.title || s.caption || s.q || '').replace(/\n/g, ' '))}`;
    li.onclick = () => { go(i); $('agenda').close(); };
    $('agendaList').append(li);
  });

  /* ---------- scale ---------- */
  let scale = 1;
  function fitStage() {
    const r = viewport.getBoundingClientRect();
    scale = Math.max(Math.min((r.width - 32) / 1600, (r.height - 32) / 900), 0.1);
    stage.style.transform = `translate(-50%,-50%) scale(${scale})`;
  }
  let rz = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(fitStage); });
  fitStage();

  /* ---------- text fit ----------
     글자는 자동 줄바꿈 없이(white-space:pre) 문장에 넣은 줄바꿈만 쓴다.
     칸을 넘치면 글자 크기를 줄여 맞추고, 같은 묶음(data-g)은 같은 크기로 맞춘다. */
  const FIT_SEL = 'h1,h2,h3,p,li,q,strong,em,.sub,.kicker,.label,[data-g]';
  const fitted = new Set();
  function overflows(el, slideRect) {
    if (el.scrollWidth > el.clientWidth + 1) return true;
    const rg = document.createRange(); rg.selectNodeContents(el);
    const r = rg.getBoundingClientRect();
    return (r.right - slideRect.left) / scale > 1600 - 40 || (r.left - slideRect.left) / scale < 0;
  }
  function fitSlide(i) {
    if (fitted.has(i)) return;
    const slide = els[i];
    if (!slide.classList.contains('on')) return;
    const sr = slide.getBoundingClientRect();
    const list = [...slide.querySelectorAll(FIT_SEL)].filter(el => getComputedStyle(el).display !== 'inline');
    const ratio = new Map();
    list.forEach(el => {
      el.style.fontSize = '';
      const base = parseFloat(getComputedStyle(el).fontSize);
      let k = 1;
      while (overflows(el, sr) && k > 0.55) { k -= 0.03; el.style.fontSize = base * k + 'px'; }
      ratio.set(el, [base, k]);
    });
    const groups = {};
    list.forEach(el => { const g = el.dataset.g; if (g) (groups[g] ||= []).push(el); });
    Object.values(groups).forEach(g => {
      const min = Math.min(...g.map(el => ratio.get(el)[1]));
      g.forEach(el => { el.style.fontSize = min < 1 ? ratio.get(el)[0] * min + 'px' : ''; });
    });
    fitted.add(i);
  }
  function refit() { fitted.clear(); fitSlide(cur); }
  document.fonts?.ready.then(refit);
  document.fonts?.addEventListener?.('loadingdone', refit);

  /* ---------- lazy images: 지금 장면 앞뒤만 불러온다 ---------- */
  function warm(i) {
    for (let j = Math.max(0, i - 1); j <= Math.min(N - 1, i + 2); j++)
      els[j].querySelectorAll('[data-bg]').forEach(el => { el.style.backgroundImage = `url('${el.dataset.bg}')`; el.removeAttribute('data-bg'); });
  }

  /* ---------- navigation ---------- */
  function go(i) {
    if (i < 0 || i >= N) return;
    if (videoOpen) closeVideo();
    els[cur].classList.remove('on'); els[cur].setAttribute('aria-hidden', 'true');
    cur = i;
    const s = S[i], el = els[i];
    revealed.delete(i);                       // 퀴즈는 다시 올 때마다 빈칸부터
    el.classList.remove('revealed');
    el.classList.toggle('done', watched.has(i));
    warm(i);
    el.classList.add('on'); el.removeAttribute('aria-hidden');
    fitSlide(i);
    $('jump').value = i;
    $('count').textContent = `${i + 1} / ${N}`;
    $('progress').firstElementChild.style.width = `${((i + 1) / N) * 100}%`;
    $('sectionName').textContent = s.section || '';
    $('notesText').textContent = s.notes || '이 장면에는 노트가 없어요.';
    $('prev').disabled = i === 0;
    $('next').disabled = i === N - 1;
    document.querySelectorAll('#agendaList li[data-i]').forEach(li => li.classList.toggle('on', +li.dataset.i === i));
    history.replaceState(null, '', location.pathname + location.search + '#' + (i + 1));
  }

  function next() {
    const s = S[cur];
    if (videoOpen) { closeVideo(); go(cur + 1); return; }   // 영상 중 다음 = 닫고 바로 다음 장면
    if (s.layout === 'quiz' && !revealed.has(cur)) { revealed.add(cur); els[cur].classList.add('revealed'); return; }
    if (s.layout === 'video' && !watched.has(cur)) { openVideo(cur); return; }
    go(cur + 1);
  }
  function prev() {
    if (videoOpen) { closeVideo(); return; }
    go(cur - 1);
  }

  /* ---------- video ----------
     유튜브 플레이어는 한 번만 만들고 계속 다시 쓴다(열 때마다 새로 만들지 않음). */
  function loadYT() {
    if (ytApi) return ytApi;
    ytApi = new Promise((res, rej) => {
      if (window.YT?.Player) return res(window.YT);
      window.onYouTubeIframeAPIReady = () => res(window.YT);
      const t = document.createElement('script'); t.src = 'https://www.youtube.com/iframe_api'; t.onerror = rej; document.head.append(t);
      setTimeout(() => !window.YT?.Player && rej(new Error('timeout')), 15000);
    });
    ytApi.catch(() => { ytApi = null; });
    return ytApi;
  }
  let ytReady = null, fileEl = null, enteredFs = false, pendingId = null;
  function ensurePlayer() {
    if (ytReady) return ytReady;
    const mount = document.createElement('div'); mount.id = 'ytMount';
    $('videoSlot').append(mount);
    ytReady = loadYT().then(YT => new Promise(res => {
      player = new YT.Player('ytMount', { host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onReady: () => res(player),
          onStateChange: e => { if (e.data === 0 && videoOpen) next(); },
          onError: () => { if (videoOpen) $('videoMsg').hidden = false; } } });
    }));
    ytReady.catch(() => { ytReady = null; document.getElementById('ytMount')?.remove(); });
    return ytReady;
  }

  function openVideo(i) {
    const v = S[i].video;
    videoOpen = true; watched.add(i); els[i].classList.add('done');
    const layer = $('videoLayer');
    layer.hidden = false; $('videoMsg').hidden = true;
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().then(() => { enteredFs = true; }).catch(() => {});
    }
    if (v.type === 'file') {
      const yf = document.getElementById('ytMount'); if (yf) yf.style.display = 'none';
      fileEl = document.createElement('video');
      Object.assign(fileEl, { src: v.src, poster: v.poster || '', controls: true, autoplay: true, playsInline: true, preload: 'auto' });
      fileEl.onended = () => { if (videoOpen) next(); };
      $('videoSlot').append(fileEl); fileEl.play().catch(() => {});
    } else {
      $('videoOpen').href = 'https://www.youtube.com/watch?v=' + v.id;
      pendingId = v.id;
      if (player?.loadVideoById) { player.getIframe().style.display = ''; player.loadVideoById(v.id); }
      else ensurePlayer().then(p => { if (!videoOpen || pendingId !== v.id) return; p.getIframe().style.display = ''; p.loadVideoById(v.id); })
        .catch(() => { if (videoOpen) $('videoMsg').hidden = false; });
    }
    $('videoClose').focus();
  }

  function closeVideo() {
    if (!videoOpen) return;
    videoOpen = false; pendingId = null;
    try { player?.stopVideo?.(); } catch (e) {}
    if (fileEl) { fileEl.pause(); fileEl.remove(); fileEl = null; }
    $('videoLayer').hidden = true;
    if (enteredFs && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    enteredFs = false;
    $('next').focus();
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) enteredFs = false; });

  /* ---------- share ---------- */
  const SHARE_URL = 'https://hub.presence.co.kr/unicef/';
  function toast(msg) {
    let t = $('shareToast');
    if (!t) { t = document.createElement('div'); t.id = 'shareToast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; }, 2200);
  }
  $('shareBtn').onclick = async () => {
    const data = { title: 'PEACEMAKER × UNICEF · 유니세프 체리티교육', url: SHARE_URL };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share(data); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(SHARE_URL); toast('공유 링크를 복사했어요 · ' + SHARE_URL); }
    catch (e) { prompt('이 링크를 복사해서 보내 주세요', SHARE_URL); }
  };

  /* ---------- controls ---------- */
  $('next').onclick = next; $('prev').onclick = prev;
  $('jump').onchange = () => go(+$('jump').value);
  $('videoClose').onclick = closeVideo;
  stage.addEventListener('click', e => { if (e.target.closest('[data-play]')) openVideo(cur); });
  $('notesBtn').onclick = () => { $('notes').hidden = !$('notes').hidden; };
  $('fullBtn').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
  $('agendaBtn').onclick = () => $('agenda').showModal();
  $('agendaClose').onclick = () => $('agenda').close();
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('select,input,textarea') || $('agenda').open) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === 'Escape' && videoOpen) { e.preventDefault(); closeVideo(); }
    else if (e.key.toLowerCase() === 'n') $('notes').hidden = !$('notes').hidden;
    else if (e.key.toLowerCase() === 'f') $('fullBtn').click();
  });
  // swipe
  let sx = null;
  viewport.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  viewport.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) dx < 0 ? next() : prev(); sx = null; });

  const start = Math.min(Math.max(parseInt(location.hash.slice(1)) - 1 || 0, 0), N - 1);
  go(start);
  addEventListener('hashchange', () => { const n = parseInt(location.hash.slice(1)) - 1; if (n >= 0 && n < N && n !== cur) go(n); });
  // 영상 준비는 화면이 뜬 뒤 미리 해 둔다 → 첫 영상도 바로 재생
  const idle = window.requestIdleCallback || (f => setTimeout(f, 1200));
  idle(() => { if (S.some(s => s.video?.type === 'youtube')) loadYT().catch(() => {}); });
})();
