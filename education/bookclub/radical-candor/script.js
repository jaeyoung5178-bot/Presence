(() => {
  'use strict';
  const book = window.PresenceBook;
  const $ = (id) => document.getElementById(id);
  const reader = $('reader');
  const jump = $('jump');
  const modes = [...document.querySelectorAll('[data-mode]')];
  const label = {
    read: '약 6~7분 · 빨간 선 옆은 진행 메모입니다. 본문만 읽으세요.',
    detail: '책의 맥락과 현장 예시를 더 담았습니다. 각 장 아래에서 근거를 확인할 수 있습니다.',
    intro: '첫 질문을 조금 더 길게 나누고 싶을 때, 2번 슬라이드에 머물며 읽으세요. 끝나면 3번으로 넘어갑니다.',
    talk: '발표를 마친 뒤 한 질문만 골라, 동료들이 실제로 겪은 장면을 들어 보세요.'
  };
  const numbered = n => String(n).padStart(2,'0');
  function append(parent, tag, text, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.textContent = text;
    parent.append(el);
    return el;
  }
  let mode = '', current = 1, savedSlide = 1;
  const isScript = m => m === 'read' || m === 'detail';
  function mark(n) {
    current = n;
    if (isScript(mode)) savedSlide = n;
    jump.value = String(n);
    $('back').href = 'index.html#slide-' + (mode === 'intro' ? 2 : mode === 'talk' ? book.titles.length : savedSlide);
  }
  function draw(next) {
    mode = next;
    modes.forEach(el => el.setAttribute('aria-pressed', String(el.dataset.mode === mode)));
    $('introtext').textContent = label[mode];
    const sections = mode === 'talk' ? book.questions : mode === 'intro' ? book.introduction :
      book.titles.map((t, i) => [t, (mode === 'detail' ? book.deepNotes : book.slideNotes)[i]]);
    document.querySelector('.print-prompts')?.remove();
    if(next === 'read') {
      const topics = document.createElement('aside');
      topics.className = 'print-prompts';
      append(topics,'h2','발표를 마치고 나눌 질문');
      book.questions.forEach(([title,question]) => {
        append(topics,'h3',title);
        append(topics,'p',question);
      });
      reader.after(topics);
    }
    reader.replaceChildren();
    jump.replaceChildren();
    sections.forEach(([name, copy], i) => {
      const n = i + 1;
      const a = append(reader, 'article', '');
      a.id = mode + '-' + n;
      const title = append(a, 'h2', '');
      if (mode !== 'intro') append(title, 'span', numbered(n));
      title.append(name);
      if (mode === 'read' && n !== 8) append(a, 'p', book.cues[i], 'cue');
      if (isScript(mode) && n === sections.length) a.setAttribute('data-final','');
      for (const para of copy.split(/\n\n/)) {
        append(a, 'p', para);
        if (mode === 'read' && n === 8 && para === '한번 해 볼까요?') append(a, 'p', '여기서 실제로 6초간 기다리세요.', 'cue');
      }
      if (mode === 'detail' && book.slideSources[i]?.length) {
        const refs = append(a, 'details', '');
        append(refs, 'summary', '책과 참고 자료');
        book.slideSources[i].forEach(({url,label}) => {
          if (/^https:\/\//.test(url)) Object.assign(append(refs,'a',label+' ↗'),{href:url,rel:'noopener noreferrer',target:'_blank'});
        });
      }
      jump.add(new Option(numbered(n) + '　' + name, String(n)));
    });
  }
  function show(next, n, start = false) {
    if (next !== mode) draw(next);
    mark(Math.max(1, Math.min(reader.children.length, n || 1)));
    if (start) window.scrollTo(0,0);
    else reader.children[current - 1].scrollIntoView({block:'start'});
    history.replaceState(null, '', '#' + mode + '-' + current);
  }
  function route() {
    const [,m,n] = /^#(read|detail|talk|intro)(?:-(\d+))?$/.exec(location.hash) || [];
    show(m || 'read', Number(n) || 1, !n || Number(n) === 1);
  }
  modes.forEach(el => el.addEventListener('click', () => {
    const m = el.dataset.mode;
    const n = isScript(m) ? savedSlide : 1;
    show(m, n, n === 1);
  }));
  jump.addEventListener('change', () => show(mode, Number(jump.value)));
  $('print').addEventListener('click', () => window.print());
  window.addEventListener('hashchange', route);
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const top = Math.max(0,document.querySelector('header').getBoundingClientRect().bottom);
      const pos = top + Math.min((innerHeight-top)*.24,130);
      const active = [...reader.children].filter(el=>el.getBoundingClientRect().top < pos).length;
      const n = Math.max(1, active);
      if (current !== n && !(window.scrollY+innerHeight+3 >= document.documentElement.scrollHeight && current >= n)) mark(n);
    });
  }, {passive:true});
  route();
})();
