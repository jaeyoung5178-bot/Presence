(() => {
  const D = window.DECK, S = D.slides, N = S.length;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), viewport = $('viewport');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let cur = 0, els = [], videoOpen = false, ytApi = null, player = null;
  const revealed = new Set(), watched = new Set();

  /* ---------- render ---------- */
  const pg = i => `<span class="pg">${String(i + 1).padStart(2, '0')} / ${N}</span>`;
  const ytThumb = id => `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;

  function html(s, i) {
    switch (s.layout) {
      case 'cover': return `<div class="ring"></div><div class="ring b"></div><div class="dot"></div>
        <img class="logo" src="assets/unicef-white.png" alt="UNICEF">
        <div class="in"><div class="kicker">${esc(s.kicker)}</div><h1>${esc(s.title)}</h1><p class="sub">${esc(s.sub)}</p></div>`;
      case 'agenda': return `<h2>${esc(s.title)}</h2><ol>${s.items.map(([n, t, d]) => `<li><b>${n}</b><strong>${esc(t)}</strong><span>${esc(d)}</span></li>`).join('')}</ol>${pg(i)}`;
      case 'section': return `<div class="kicker">CHAPTER ${esc(s.num)}</div><div class="num">${esc(s.num)}</div><h2>${esc(s.title)}</h2><p class="sub">${esc(s.sub)}</p>`;
      case 'statement': return `<div class="bar-accent"></div><div class="blob"></div><div class="in"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2><p class="sub">${esc(s.sub)}</p></div>${pg(i)}`;
      case 'video': {
        const v = s.video, bg = v.type === 'youtube' ? ytThumb(v.id) : v.poster;
        return `<div class="thumb" style="background-image:url('${bg}')"></div><div class="shade"></div>
          <div class="in"><div class="kicker">${esc(s.label)}</div><h2>${esc(s.title)}</h2>
          <button class="play" type="button" data-play>영상 재생</button><p class="hint">다음 버튼을 누르면 전체화면으로 재생돼요 · 다시 누르면 닫혀요</p></div>${pg(i)}`;
      }
      case 'quiz': {
        const q = esc(s.q).replace('[    ]', `<span class="blank">${esc(s.choices[s.answer])}</span>`);
        return `<div class="tag">${esc(s.num)}</div><div class="press">다음 버튼 → 정답 공개</div><h2>${q}</h2>
          <ul>${s.choices.map((c, k) => `<li class="${k === s.answer ? 'ok' : ''}"><b>${k + 1}</b>${esc(c)}</li>`).join('')}</ul>
          <div class="answer"><strong>${esc(s.reveal)}</strong><p>${esc(s.detail)}</p></div>${pg(i)}`;
      }
      case 'stats': return `<h2>${esc(s.title)}</h2><div class="grid">${s.stats.map(([b, t]) => `<div><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('')}</div><span class="foot">${esc(s.foot)}</span>${pg(i)}`;
      case 'photo': {
        const contain = s.fit === 'contain';
        const cap = contain
          ? `<div class="cap"><h2>${esc(s.caption)}</h2></div>`
          : `<div class="grad"></div><div class="cap">${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ''}<h2>${esc(s.caption)}</h2>${s.sub ? `<p>${esc(s.sub)}</p>` : ''}</div>`;
        return `<div class="img" style="background-image:url('${s.img}');background-position:${s.focus || 'center'}"></div>${cap}
          ${s.credit ? `<span class="credit">${esc(s.credit)}</span>` : ''}${pg(i)}`;
      }
      case 'flow': return `<div class="in"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <ol>${s.steps.map((t, k) => (k ? '<span class="arr">→</span>' : '') + `<li>${esc(t)}</li>`).join('')}</ol>${pg(i)}`;
      case 'compare': {
        const col = c => `<div class="col ${c.tone}"><h3>${esc(c.head)}</h3><ul>${c.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul><p>${esc(c.foot)}</p></div>`;
        return `<h2>${esc(s.title)}</h2><div class="cols">${col(s.left)}${col(s.right)}</div>${pg(i)}`;
      }
      case 'voc': return `<h2>${esc(s.title)}</h2><div class="cols">
        <div class="col good"><h3>이렇게 기억된다 · 칭찬</h3>${s.good.map(t => `<q>${esc(t)}</q>`).join('')}</div>
        <div class="col bad"><h3>이렇게도 기억된다 · 불만</h3>${s.bad.map(t => `<q>${esc(t)}</q>`).join('')}</div></div>
        <span class="foot">${esc(s.foot)}</span>${pg(i)}`;
      case 'list': return `<div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <ol>${s.items.map((t, k) => `<li><b>${k + 1}</b>${esc(t)}</li>`).join('')}</ol>${pg(i)}`;
      case 'ambassadors': {
        const initial = n => esc(n.replace('故 ', '').slice(0, 1));
        const kr = new Set(['김연아', '정명훈']);
        return `<h2>${esc(s.title)}</h2>
          <div class="count"><b>${s.korea.length + s.global.length}</b><span>지금 이 화면에 있는 홍보대사</span></div>
          <div class="label k">유니세프 한국위원회 친선대사</div>
          <div class="kgrid">${s.korea.map(([n, j, r]) => `<div class="p"><i>${initial(n)}</i><strong>${esc(n)}</strong><span>${esc(j)}</span><em>${esc(r)}</em></div>`).join('')}</div>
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
        ? `<div class="card"><b>CASE</b><strong>${esc(b)}</strong><p>${esc(t)}</p><em>${esc(p)}</em></div>`
        : `<div class="card"><b>${esc(b)}</b><strong>${esc(t)}</strong><p>${esc(p)}</p></div>`).join('')}</div>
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

  /* ---------- fit ---------- */
  function fit() {
    const r = viewport.getBoundingClientRect();
    const k = Math.min((r.width - 32) / 1600, (r.height - 32) / 900);
    stage.style.transform = `translate(-50%,-50%) scale(${Math.max(k, 0.1)})`;
  }
  addEventListener('resize', fit); fit();

  /* ---------- navigation ---------- */
  function go(i) {
    if (i < 0 || i >= N) return;
    if (videoOpen) closeVideo();
    els[cur].classList.remove('on'); els[cur].setAttribute('aria-hidden', 'true');
    cur = i;
    const s = S[i], el = els[i];
    el.classList.add('on'); el.removeAttribute('aria-hidden');
    el.classList.toggle('revealed', revealed.has(i));
    el.classList.toggle('done', watched.has(i));
    $('jump').value = i;
    $('count').textContent = `${i + 1} / ${N}`;
    $('progress').firstElementChild.style.width = `${((i + 1) / N) * 100}%`;
    $('sectionName').textContent = s.section || '';
    $('notesText').textContent = s.notes || '이 장면에는 노트가 없어요.';
    $('prev').disabled = i === 0;
    $('next').disabled = i === N - 1;
    document.querySelectorAll('#agendaList li[data-i]').forEach(li => li.classList.toggle('on', +li.dataset.i === i));
    history.replaceState(null, '', '#' + (i + 1));
    // preload next images
    for (let j = i + 1; j < Math.min(i + 3, N); j++) if (S[j].img) new Image().src = S[j].img;
  }

  function next() {
    const s = S[cur];
    if (videoOpen) { closeVideo(); return; }
    if (s.layout === 'quiz' && !revealed.has(cur)) { revealed.add(cur); els[cur].classList.add('revealed'); return; }
    if (s.layout === 'video' && !watched.has(cur)) { openVideo(cur); return; }
    go(cur + 1);
  }
  function prev() {
    if (videoOpen) { closeVideo(); return; }
    go(cur - 1);
  }

  /* ---------- video ---------- */
  function loadYT() {
    if (ytApi) return ytApi;
    ytApi = new Promise((res, rej) => {
      if (window.YT?.Player) return res(window.YT);
      window.onYouTubeIframeAPIReady = () => res(window.YT);
      const t = document.createElement('script'); t.src = 'https://www.youtube.com/iframe_api'; t.onerror = rej; document.head.append(t);
      setTimeout(() => !window.YT?.Player && rej(new Error('timeout')), 15000);
    });
    return ytApi;
  }

  function openVideo(i) {
    const v = S[i].video;
    videoOpen = true; watched.add(i); els[i].classList.add('done');
    $('videoLayer').hidden = false; $('videoMsg').hidden = true;
    const slot = $('videoSlot'); slot.innerHTML = '';
    const layer = $('videoLayer');
    if (!document.fullscreenElement && layer.requestFullscreen) layer.requestFullscreen().catch(() => {});
    if (v.type === 'file') {
      const el = document.createElement('video');
      Object.assign(el, { src: v.src, poster: v.poster || '', controls: true, autoplay: true, playsInline: true });
      el.onended = closeVideo; slot.append(el); el.play().catch(() => {});
    } else {
      const mount = document.createElement('div'); mount.id = 'ytMount'; slot.append(mount);
      $('videoOpen').href = 'https://www.youtube.com/watch?v=' + v.id;
      loadYT().then(YT => {
        if (!videoOpen) return;
        player = new YT.Player('ytMount', { videoId: v.id, host: 'https://www.youtube-nocookie.com',
          playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1 },
          events: { onReady: e => e.target.playVideo(), onStateChange: e => { if (e.data === 0) closeVideo(); },
                    onError: () => { $('videoMsg').hidden = false; } } });
      }).catch(() => { $('videoMsg').hidden = false; });
    }
    $('videoClose').focus();
  }

  function closeVideo() {
    if (!videoOpen) return;
    videoOpen = false;
    try { player?.destroy?.(); } catch (e) {}
    player = null; $('videoSlot').innerHTML = ''; $('videoLayer').hidden = true;
    if (document.fullscreenElement === $('videoLayer')) document.exitFullscreen().catch(() => {});
    $('next').focus();
  }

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
})();
