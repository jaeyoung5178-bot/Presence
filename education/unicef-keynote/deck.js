(() => {
  const D = window.DECK, SHARE = /^\/unicef\/?$/.test(location.pathname);
  /* '나를 맞춰봐'(발표자 소개 1~2장) 켜기/끄기 · 다른 교육자는 끄고 쓰면 됩니다
     우선순위: 주소 ?me=on|off → 이 브라우저에 저장된 선택 → 기본값(허브=켜짐, 공유 주소=꺼짐) */
  const meParam = new URLSearchParams(location.search).get('me');
  let meSaved = null; try { meSaved = localStorage.getItem('unicef-keynote-me'); } catch (e) {}
  const ME_ON = meParam ? meParam !== 'off' : meSaved ? meSaved === 'on' : !SHARE;
  const S = D.slides.filter(s => !(SHARE && s.internal) && !(!ME_ON && (s.layout === 'me' || s.group === 'me'))), N = S.length;   // 공유 주소에서는 내부 자료 장면을 뺀다
  const $ = id => document.getElementById(id);
  const stage = $('stage'), viewport = $('viewport');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let cur = 0, step = 0, els = [], videoOpen = false, ytApi = null, player = null;
  const watched = new Set();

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
      case 'statement': return `${s.bg ? `<div class="bgimg" data-bg="${s.bg}"></div><div class="bgshade"></div>` : ''}<div class="bar-accent"></div><div class="blob"></div><div class="in"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2><p class="sub">${esc(s.sub)}</p></div>${pg(i)}`;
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
      case 'me': {
        const qs = s.qs === '__same__' ? D.slides.find(x => x.layout === 'me').qs : s.qs;
        const q = t => esc(t).replace(/\[\[(.+?)\]\]/g, (m, a) => `<span class="bl"><i>${a}</i></span>`);
        const letters = [...s.title].map((c, k) => `<span style="--d:${k * 45}ms">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
        return `<div class="topbar"></div><div class="dots"><i></i><i></i><i></i><i></i></div>
          <div class="photo"><div class="ph" data-bg="${s.img}"></div><span class="qm">${s.answer ? '!' : '?'}</span></div>
          <div class="hd"><span class="chip">MINI GAME${s.answer ? ' · 정답' : ''}</span><h2 class="ttl">${letters}</h2></div>
          <div class="prog">${qs.map((t, k) => `<i data-p="${k}"></i>`).join('')}</div>
          <ol class="qs">${qs.map((t, k) => `<li data-q="${k}"><b>${k + 1}</b><span class="qt">${q(t)}</span><em class="ding">정답</em></li>`).join('')}</ol>
          ${s.answer ? '' : `<div class="start"><span class="chip">MINI GAME</span><div class="go">▶</div><b>나를 맞춰봐</b><span class="hint">다음을 누르면 시작해요</span></div>`}${pg(i)}`;
      }
      case 'title': return `${s.bg ? `<div class="bgimg" data-bg="${s.bg}"></div><div class="bgshade"></div>` : ''}${s.big ? `<div class="big">${esc(s.big)}</div>` : ''}<div class="in"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2>${s.sub ? `<p class="sub">${esc(s.sub)}</p>` : ''}</div>${pg(i)}`;
      case 'oxquiz': return `<div class="oxbar"></div><div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div><span class="press">다음 버튼 → 정답 공개</span>
        <div class="oq">${s.qs.map(([n, q, l, a], k) => `<div class="c" style="--k:${k}"><b>${esc(n)}</b><div class="face q"><p data-g="q">${esc(q)}</p></div><div class="face a"><span>${esc(l)}</span><strong data-g="a">${esc(a)}</strong></div></div>`).join('')}</div>
        <span class="oxlogo">OXFAM</span>${pg(i)}`;
      case 'oxposter': return `<div class="oxbar"></div><div class="txt"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2>${s.lines.map(l => `<p class="ln">${esc(l)}</p>`).join('')}<p class="sub">${esc(s.sub)}</p></div>
        <div class="poster" data-bg="${s.img}"></div>${pg(i)}`;
      case 'oxphotos': return `<div class="oxbar"></div><div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <div class="om">${s.photos.map((im, k) => `<div class="p p${k}" style="--k:${k}" data-bg="${im}"></div>`).join('')}</div>${pg(i)}`;
      case 'aqua': return `<div class="topbar"></div><div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <div class="steps">${s.steps.map(([im, n, t, f], k) => (k ? `<span class="ar" style="--k:${k}"></span>` : '') + `<figure class="st st${k}" style="--k:${k}"><div class="ph" data-bg="${im}" style="background-position:${f || 'center'}"></div><figcaption><b>${esc(n)}</b><span data-g="a">${esc(t)}</span></figcaption></figure>`).join('')}</div>
        <div class="gift"><span class="drop"></span><strong>${esc(s.gift)}</strong><em>${esc(s.giftSub)}</em></div>${pg(i)}`;
      case 'mission': return `<div class="topbar"></div><div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2><p class="lead">${esc(s.line)}</p></div>
        <div class="rows">${s.rows.map(([a, b], k) => `<div class="r r${k}"><span>${esc(a)}</span><b data-g="m">${esc(b)}</b></div>`).join('')}</div>${pg(i)}`;
      case 'goals': return `<div class="topbar"></div><div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <div class="gl">${s.goals.map(([im, t], k) => `<div class="g g${k}"><small>모든 어린이의</small><strong data-g="g">${esc(t)}</strong><div class="ic" data-bg="${im}"></div></div>`).join('')}</div>
        <p class="sub">${esc(s.sub)}</p>${pg(i)}`;
      case 'diff': return `<div class="topbar"></div><div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div><span class="badge">${esc(s.badge)}</span>
        <div class="dl">${s.cards.map(([w, h, d], k) => { const v = (s.viz || [])[k];
          const viz = !v ? '' : v.audit
            ? `<div class="viz audit">${[0, 1, 2].map(n => `<div class="sheet s${n}"><i></i><i></i><i></i><i></i><span class="stamp">감사 ${n + 1}<b>✓</b></span></div>`).join('')}</div>`
            : `<div class="viz n${v.img.length}">${v.img.map(src => `<div class="im" data-bg="${src}"></div>`).join('')}</div>`;
          return `<div class="d" style="--k:${k}"><b>${esc(w)}</b><strong data-g="h">${esc(h)}</strong>${viz}<p data-g="p">${esc(d)}</p></div>`; }).join('')}</div>${pg(i)}`;
      case 'where': return `<div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <div class="tabs">${s.tabs.map((t, k) => `<span data-s="${k}">${esc(t.name)}</span>`).join('')}</div>
        ${s.tabs.map((t, k) => `<div class="pane" data-s="${k}">
          ${t.img ? `<div class="map" data-bg="${t.img}"></div>` : `<div class="map kr"><b>KOREA</b><span>대한민국</span></div>`}
          <div class="info"><div class="big">${esc(t.big)}<small>${esc(t.unit)}</small></div><p class="line">${esc(t.line)}</p>
          <ul>${t.list.map(([a, b]) => `<li data-g="w${k}"><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('')}</ul></div></div>`).join('')}${pg(i)}`;
      case 'pair': return `<h2>${esc(s.title)}</h2><div class="two">${s.items.map(([im, c]) => `<figure><div class="ph" data-bg="${im}"></div><figcaption data-g="c">${esc(c)}</figcaption></figure>`).join('')}</div>${pg(i)}`;
      case 'heart': return `<div class="txt"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2><p class="sub">${esc(s.sub)}</p><span class="tagline">${esc(s.tag)}</span></div>
        <div class="ims"><div class="a" data-bg="${s.imgs[0]}"></div><div class="b" data-bg="${s.imgs[1]}"></div></div>${pg(i)}`;
      case 'kit': return `<div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2>${s.sub ? `<p class="sub">${esc(s.sub)}</p>` : ''}</div>
        <div class="row n${s.items.length}">${s.items.map(([im, c]) => `<figure><div class="ph" data-bg="${im}"></div><figcaption data-g="k">${esc(c)}</figcaption></figure>`).join('')}</div>
        ${s.chips ? `<div class="chips">${s.chips.map(([c, t]) => `<span class="${c}">${esc(t)}</span>`).join('')}</div>` : ''}${pg(i)}`;
      case 'updown': return `<div class="tag">${esc(s.num)}</div><div class="press">다음 버튼 → 정답 공개</div>
        <div class="ref"><b>${esc(s.ref)}</b><span>${esc(s.refLabel)}</span></div>
        <h2>${esc(s.q)}</h2>
        <div class="ud"><span class="up">UP ▲</span><span class="down">DOWN ▼</span></div>
        <div class="answer"><strong>${esc(s.answer)} · ${esc(s.value)}</strong><p>${esc(s.detail)}</p></div>${pg(i)}`;
      case 'gallery': return s.photos.map(([im, c, sub, f], k) => `<div class="gp" data-s="${k}"><div class="img" data-bg="${im}" style="background-position:${f || 'center'}"></div></div>`).join('') + `
        <div class="grad"></div><div class="top"><div class="kicker">${esc(s.kicker)}</div><span class="cnt"></span></div>
        ${s.photos.map(([im, c, sub], k) => `<div class="cap" data-s="${k}"><h2>${esc(c)}</h2><p>${esc(sub)}</p></div>`).join('')}${pg(i)}`;
      case 'collage': return `<div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <div class="mosaic">${s.photos.map(([im, c, sub, f]) => `<figure><div class="ph" data-bg="${im}" style="background-position:${f || 'center'}"></div><figcaption data-g="m">${esc(sub)}</figcaption></figure>`).join('')}</div>${pg(i)}`;
      case 'ambassadors': return `<div class="head"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2></div>
        <div class="faces">${s.photos.map(([im, n, r, me]) => `<figure class="${me ? 'me' : ''}"><div class="ph" data-bg="${im}"></div><strong data-g="n">${esc(n)}</strong><span data-g="r">${esc(r)}</span></figure>`).join('')}</div>
        <div class="more">${s.more.map(n => `<span>${esc(n)}</span>`).join('')}</div><span class="foot">${esc(s.foot)}</span>${pg(i)}`;
      case 'you': return `<div class="box"><span>?</span></div><h2>${esc(s.title)}</h2>${pg(i)}`;
      case 'promise': return `<div class="txt"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.title)}</h2>
        <ol>${s.items.map((t, k) => `<li data-g="p"><b>${k + 1}</b>${esc(t)}</li>`).join('')}</ol></div>
        <div class="hands" data-bg="${s.img}"></div>${pg(i)}`;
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
    const tone = s.layout === 'photo' ? ` ${s.fit === 'contain' ? 'contain' : ''} ${s.tone || 'dark'}` : s.layout === 'title' ? ` t-${s.tone || 'sky'}` : '';
    el.className = `slide ${s.layout}${tone}${s.tone === 'alert' ? ' alert' : ''}${s.answer ? ' ansd' : ''}`;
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
    const list = [...slide.querySelectorAll(FIT_SEL)].filter(el => el.offsetParent !== null && getComputedStyle(el).display !== 'inline');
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
      els[j].querySelectorAll('[data-bg]:not(.gp:not([data-s="0"]) [data-bg])').forEach(el => { el.style.backgroundImage = `url('${el.dataset.bg}')`; el.removeAttribute('data-bg'); });
  }

  /* ---------- navigation ---------- */
  function go(i) {
    if (i < 0 || i >= N) return;
    if (videoOpen) closeVideo();
    if (i !== cur) stopMusic();
    els[cur].classList.remove('on'); els[cur].setAttribute('aria-hidden', 'true');
    cur = i;
    const s = S[i], el = els[i];
    watched.delete(i); el.classList.remove('done');   // 영상은 다시 오면 다음 한 번에 또 전체화면 재생
    warm(i);
    el.classList.add('on'); el.removeAttribute('aria-hidden');
    setStep(0);                               // 퀴즈·탭·사진은 다시 올 때마다 처음부터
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

  /* 한 장면 안의 단계: 퀴즈(문제→정답), 탭, 사진 넘기기 */
  const meQs = () => D.slides.find(x => x.layout === 'me').qs;
  const stepsOf = s => s.layout === 'me' ? (s.answer ? meQs().length + 1 : meQs().length + 2) : s.layout === 'quiz' || s.layout === 'updown' || s.layout === 'oxquiz' ? 2 : s.layout === 'where' ? s.tabs.length : s.layout === 'gallery' ? s.photos.length : 1;
  function setStep(k) {
    step = k; const el = els[cur], s = S[cur];
    el.classList.toggle('revealed', (s.layout === 'quiz' || s.layout === 'updown' || s.layout === 'oxquiz') && k > 0);
    el.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('cur', +x.dataset.s === k));
    if (s.layout === 'me') {
      el.dataset.step = k;
      el.querySelectorAll('.qs li').forEach((li, q) => {
        li.classList.toggle('show', s.answer || q + 2 <= k);
        li.classList.toggle('ans', !!s.answer && q + 1 <= k);
        li.classList.toggle('now', s.answer ? q + 1 === k : q + 2 === k);
      });
      el.querySelectorAll('.prog i').forEach((d, q) => d.classList.toggle('on', s.answer ? q + 1 <= k : q + 2 <= k));
      if (!s.answer && k === 1) playMusic(s.audio);
    }
    const c = el.querySelector('.cnt'); if (c) c.textContent = `${k + 1} / ${stepsOf(s)}`;
    if (s.layout === 'gallery') { const nx = el.querySelector(`.gp[data-s="${k + 1}"] [data-bg]`); if (nx) { nx.style.backgroundImage = `url('${nx.dataset.bg}')`; nx.removeAttribute('data-bg'); } }
    fitted.delete(cur); fitSlide(cur);
  }
  /* 나를 맞춰봐 음악: 12초(끝 4초 페이드아웃) 파일, 장면을 떠나면 멈춤 */
  let music = null;
  function playMusic(src) { stopMusic(); try { music = new Audio(src); music.volume = 0.9; music.play().catch(() => {}); } catch (e) {} }
  function stopMusic() { if (music) { music.pause(); music = null; } }
  function next() {
    const s = S[cur];
    if (videoOpen) { closeVideo(); go(cur + 1); return; }   // 영상 중 다음 = 닫고 바로 다음 장면
    if (step < stepsOf(s) - 1) { setStep(step + 1); return; }
    if (s.layout === 'video' && !watched.has(cur)) { openVideo(cur); return; }
    go(cur + 1);
  }
  function prev() {
    if (videoOpen) { closeVideo(); return; }
    if (step > 0) { setStep(step - 1); return; }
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
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1, fs: 0, cc_load_policy: 0, iv_load_policy: 3 },
        events: {
          onReady: () => res(player),
          onStateChange: e => { keepFocus(); if (e.data === 0 && videoOpen) next(); },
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
      fileEl.addEventListener('play', () => fileEl.blur());
      $('videoSlot').append(fileEl); fileEl.play().catch(() => {});
    } else {
      $('videoOpen').href = 'https://www.youtube.com/watch?v=' + v.id;
      pendingId = v.id;
      startSubs(v);
      if (player?.loadVideoById) { player.getIframe().style.display = ''; player.loadVideoById(v.id); }
      else ensurePlayer().then(p => { if (!videoOpen || pendingId !== v.id) return; p.getIframe().style.display = ''; p.loadVideoById(v.id); })
        .catch(() => { if (videoOpen) $('videoMsg').hidden = false; });
    }
    if (v.type !== 'file') { const sh = document.createElement('div'); sh.id = 'videoShield'; sh.onclick = () => { try { player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo(); } catch (e) {} }; $('videoLayer').append(sh); }
    keepFocus();
  }
  // 프레젠터(포인터) 키가 늘 덱으로 오도록: 영상 프레임이 키보드 포커스를 가져가지 못하게
  function keepFocus() { const a = document.activeElement; if (a && a !== document.body && (a.tagName === 'IFRAME' || a.tagName === 'SELECT' || a.tagName === 'VIDEO')) a.blur(); window.focus(); }
  addEventListener('blur', () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') { document.activeElement.blur(); window.focus(); } }, 0));

  /* 한국어 자막: 유튜브 영상 위에 시간에 맞춰 덧씌운다(영상 파일은 올리지 않음) */
  let subTimer = 0;
  function startSubs(v) {
    stopSubs(); if (!v.subs) return;
    const layer = $('videoLayer'), box = document.createElement('div'); box.id = 'subLayer'; layer.append(box);
    const place = () => { const w = layer.clientWidth, h = layer.clientHeight, vw = Math.min(w, h * 16 / 9), vh = vw * 9 / 16;
      Object.assign(box.style, { left: (w - vw) / 2 + 'px', top: (h - vh) / 2 + 'px', width: vw + 'px', height: vh + 'px', fontSize: vh / 18 + 'px' }); };
    place(); box._place = place; addEventListener('resize', place);
    let last = '';
    const bs = v.subs.filter(x => x[3] === 'b'), barFrom = Math.min(...bs.map(x => x[0])) - 0.3, barTo = Math.max(...bs.map(x => x[1])) + 0.2;
    subTimer = setInterval(() => {
      const t = player?.getCurrentTime?.(); if (typeof t !== 'number') return;
      const on = v.subs.filter(([a, b]) => t >= a && t <= b), inBar = t >= barFrom && t <= barTo;
      const key = (inBar ? 'B' : '') + on.map(x => x[2]).join('|');
      if (key === last) return; last = key;
      const line = on.find(x => x[3] === 'b');
      box.innerHTML = (inBar ? `<div class="sb"><span>${line ? esc(line[2]) : ''}</span></div>` : '') + on.map(([a, b, txt, k]) => {
        if (k === 'b') return '';
        const [x0, y0, x1, y1, an] = v.cards[k];
        return `<div class="sc a${an}" style="left:${x0 - .5}%;top:${y0 - .6}%;width:${x1 - x0 + 1}%;height:${y1 - y0 + 1.2}%"><span>${esc(txt)}</span></div>`;
      }).join('');
      box.querySelectorAll('span').forEach(sp => { const p = sp.parentElement; let f = 1; sp.style.fontSize = '';
        while ((sp.scrollWidth > p.clientWidth - 8 || sp.scrollHeight > p.clientHeight - 4) && f > 0.5) { f -= 0.05; sp.style.fontSize = f + 'em'; } });
    }, 120);
  }
  function stopSubs() { clearInterval(subTimer); const b = $('subLayer'); if (b) { removeEventListener('resize', b._place); b.remove(); } }

  function closeVideo() {
    if (!videoOpen) return;
    stopSubs();
    videoOpen = false; pendingId = null;
    try { player?.stopVideo?.(); } catch (e) {}
    if (fileEl) { fileEl.pause(); fileEl.remove(); fileEl = null; }
    $('videoLayer').hidden = true; $('videoShield')?.remove();
    if (enteredFs && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    enteredFs = false;
    keepFocus();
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

  /* ---------- 나를 맞춰봐 스위치 ---------- */
  const meBtn = $('meBtn');
  if (meBtn) {
    meBtn.setAttribute('aria-checked', ME_ON); meBtn.classList.toggle('on', ME_ON);
    meBtn.onclick = () => {
      const on = !ME_ON; try { localStorage.setItem('unicef-keynote-me', on ? 'on' : 'off'); } catch (e) {}
      const u = new URL(location.href); u.searchParams.delete('me');
      const meCount = D.slides.filter(x => x.layout === 'me' || x.group === 'me').length;
      const n = Math.max(1, on ? cur + 1 + meCount : cur + 1 - (S[cur].layout === 'me' || S[cur].group === 'me' ? cur + 1 : meCount));
      u.hash = '#' + n; const url = u.toString();
      if (url.split('#')[0] !== location.href.split('#')[0]) location.replace(url); else { history.replaceState(null, '', url); location.reload(); }
    };
  }

  /* ---------- controls ---------- */
  $('next').onclick = next; $('prev').onclick = prev;
  $('jump').onchange = () => { go(+$('jump').value); $('jump').blur(); };
  $('videoClose').onclick = closeVideo;
  stage.addEventListener('click', e => { if (e.target.closest('[data-play]')) openVideo(cur); });
  $('notesBtn').onclick = () => { $('notes').hidden = !$('notes').hidden; };
  $('fullBtn').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
  $('agendaBtn').onclick = () => $('agenda').showModal();
  $('agendaClose').onclick = () => $('agenda').close();
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input,textarea') || $('agenda').open) return;
    if (e.target.closest('select')) e.target.blur();
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'MediaTrackNext'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'MediaTrackPrevious'].includes(e.key)) { e.preventDefault(); prev(); }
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
