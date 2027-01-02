(() => {
  'use strict';

  const hubOrigin = 'https://hub.presence.co.kr';
  if (location.origin !== hubOrigin) return;

  const connector = new URL('https://presence-education-owner-connect.jaeyoung5178.chatgpt.site/');
  const channel = 'presence-education-owner-v1';
  const checkInterval = 12000;
  const sessionGrace = 26000;
  const loginGrace = 180000;
  const connectButton = document.querySelector('#ownerEducationConnect');
  const openButton = document.querySelector('#ownerEducationOpen');
  const modal = document.querySelector('#ownerEducationDialog');
  const list = document.querySelector('#ownerEducationLinks');
  const status = document.querySelector('#ownerEducationStatus');

  let bridge = null;
  let nonce = null;
  let challenge = null;
  let startedAt = 0;
  let checkedAt = 0;
  let verifiedUntil = 0;
  let timer = null;

  function reset(message = '') {
    if (bridge && !bridge.closed) bridge.close();
    clearInterval(timer);
    timer = null;
    bridge = null;
    nonce = null;
    challenge = null;
    startedAt = 0;
    checkedAt = 0;
    verifiedUntil = 0;
    openButton.hidden = true;
    connectButton.hidden = false;
    connectButton.textContent = '개인 로그인';
    list.replaceChildren();
    if (modal.open) modal.close();
    status.textContent = message;
  }

  function challengeOwner(now) {
    challenge = crypto.randomUUID();
    checkedAt = now;
    bridge.postMessage({channel, type: 'check', session: nonce, challenge}, connector.origin);
  }

  function tick() {
    if (!bridge) return;
    if (bridge.closed) {
      reset('로그인 창이 닫혔습니다. 필요하면 다시 연결해 주세요.');
      return;
    }
    const now = performance.now();
    if (!verifiedUntil) {
      if (now - startedAt >= loginGrace) reset('로그인 확인 시간이 지났습니다. 다시 연결해 주세요.');
    } else if (now >= verifiedUntil) {
      reset('개인 자료 연결이 만료되었습니다.');
    } else if (now - checkedAt >= checkInterval) {
      challengeOwner(now);
    }
  }

  function validResources(payload) {
    if (!Array.isArray(payload) || payload.length !== 2) return null;
    const resources = [];
    for (const entry of payload) {
      if (!entry || typeof entry.label !== 'string' || typeof entry.href !== 'string' ||
          !entry.label.trim() || entry.label.length > 120 || entry.href.length > 1500) return null;
      try {
        const destination = new URL(entry.href);
        if (destination.protocol !== 'https:' || !destination.hostname.endsWith('.chatgpt.site') ||
            destination.username || destination.password || destination.port) return null;
        resources.push({label: entry.label.trim(), href: destination.href});
      } catch {
        return null;
      }
    }
    return resources;
  }

  connectButton.addEventListener('click', () => {
    if (bridge && !bridge.closed) {
      bridge.focus();
      return;
    }
    nonce = crypto.randomUUID();
    const address = new URL(connector.href);
    address.searchParams.set('session', nonce);
    // The trusted private window needs an opener only for the challenge handshake.
    bridge = window.open(address.href, '_blank', 'popup,width=510,height=520');
    if (!bridge) {
      reset('로그인 창을 열 수 없습니다. 팝업을 허용한 후 다시 시도해 주세요.');
      return;
    }
    startedAt = performance.now();
    connectButton.textContent = '로그인 창 보기';
    status.textContent = '개인 로그인 창에서 계정을 확인해 주세요.';
    timer = setInterval(tick, 1000);
  });

  window.addEventListener('message', event => {
    const message = event.data;
    if (!bridge || event.source !== bridge || event.origin !== connector.origin ||
        message?.channel !== channel || message.session !== nonce) return;
    const now = performance.now();
    if (message.type === 'ready') {
      challengeOwner(now);
      return;
    }
    if (!challenge || message.challenge !== challenge || now - checkedAt >= checkInterval) return;
    challenge = null;
    if (message.type === 'refused') {
      reset('개인 자료에 연결할 수 없습니다. 계정을 확인해 주세요.');
      return;
    }
    if (message.type !== 'authorized') return;
    const resources = validResources(message.resources);
    if (!resources) {
      reset('개인 자료 연결을 확인할 수 없습니다.');
      return;
    }

    verifiedUntil = now + sessionGrace;
    connectButton.hidden = true;
    openButton.hidden = false;
    const current = [...list.querySelectorAll('a')];
    if (current.length !== resources.length ||
        resources.some((item, index) => current[index].href !== item.href || current[index].textContent !== item.label)) {
      const anchors = resources.map(resource => {
        const link = document.createElement('a');
        link.className = 'owner-education-card';
        link.href = resource.href;
        link.textContent = resource.label;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        return link;
      });
      list.replaceChildren(...anchors);
    }
    status.textContent = '개인 자료 메뉴를 열 수 있습니다.';
  });

  openButton.addEventListener('click', () => {
    tick();
    if (verifiedUntil && !modal.open) modal.showModal();
  });

  list.addEventListener('click', event => {
    if (!event.target.closest('a')) return;
    tick();
    if (!verifiedUntil) event.preventDefault();
  });
  document.querySelector('#ownerEducationClose').addEventListener('click', () => modal.close());
  document.querySelector('#ownerEducationDisconnect').addEventListener('click', () => reset());
  window.addEventListener('pagehide', () => reset());
})();
