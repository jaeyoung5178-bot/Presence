(() => {
  'use strict';
  const book = window.PresenceBook;
  const $ = id => document.getElementById(id);
  const reader = $('reader'), jump = $('jump');
  const append = (parent, tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const numbers = n => String(n).padStart(2,'0');
  $('introtext').textContent = '약 4분　·　발표 화면 순서대로 읽는 원고';
  book.titles.forEach((t,i) => {
    const n = i+1, a = append(reader, 'article', '');
    a.id = 'read-'+n;
    const h = append(a, 'h2', '');
    append(h, 'span', numbers(n));
    h.append(t);
    book.slideNotes[i].split(/\n\n/).forEach(p => append(a,'p',p));
    jump.add(new Option(numbers(n)+'　'+t, String(n)));
  });
  function mark(n) {
    jump.value = n;
    $('back').href = 'index.html?v=20261229-3#slide-'+n;
  }
  let pinned = 0;
  function go(n) {
    const pos = Math.min(book.titles.length,Math.max(1,n || 1));
    mark(pos);
    pinned = pos;
    if (pos === 1) window.scrollTo(0,0);
    else reader.children[pos-1].scrollIntoView({block:'start'});
    history.replaceState(null, '', '#read-'+pos);
  }
  function route() {
    go(Number(/^#read-(\d+)$/.exec(location.hash)?.[1]));
  }
  jump.addEventListener('change',()=>go(Number(jump.value)));
  $('print').addEventListener('click',()=>window.print());
  window.addEventListener('hashchange',route);
  let ticking = false;
  window.addEventListener('scroll',()=>{
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(()=>{
      ticking = false;
      const top = Math.max(0,document.querySelector('header').getBoundingClientRect().bottom);
      const pos = top + Math.min((innerHeight-top)*.24,130);
      const active = [...reader.children].filter(el=>el.getBoundingClientRect().top < pos).length;
      const last = window.scrollY+innerHeight+3 >= document.documentElement.scrollHeight;
      if (!last) pinned = 0;
      mark(last ? pinned || book.titles.length : Math.max(1, active));
    });
  });
  route();
})();
