// Instalar o app, sequência de dias usando o app e lembrete diário.
window.Grow = (() => {
  const A = window.App, $ = (id) => document.getElementById(id), DAY = A.DAY;
  const S = () => A.state;

  // ---------- instalar ----------
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
    || document.referrer.startsWith('android-app://');
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferred = null;
  function showInstall(how) {
    const box = $('installCta'); if (!box || standalone) return;
    const off = +S().flags.installOff || 0;
    if (Date.now() - off < 7 * DAY) return;
    if (how) $('installHow').innerHTML = how;
    box.hidden = false;
  }
  addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); deferred = ev; showInstall(); });
  addEventListener('appinstalled', () => { $('installCta').hidden = true; A.toast(T('App instalado! 🎉')); });
  if ($('installBtn')) $('installBtn').onclick = async () => {
    if (deferred) { deferred.prompt(); const r = await deferred.userChoice; deferred = null; if (r.outcome === 'accepted') $('installCta').hidden = true; return; }
    $('installHow').innerHTML = T('No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta ⬆) e depois em <b>Adicionar à Tela de Início</b>.');
    $('installBtn').hidden = true;
  };
  if ($('installX')) $('installX').onclick = () => { S().flags.installOff = Date.now(); A.save(); $('installCta').hidden = true; };
  if (ios && !standalone) showInstall(T('No iPhone: toque em Instalar pra ver como colocar na tela inicial.'));

  // ---------- sequência de dias usando o app ----------
  function markVisit() {
    const d0 = A.startOfDay(Date.now()), v = S().visits;
    if (v[v.length - 1] === d0) return;
    v.push(d0); if (v.length > 400) v.splice(0, v.length - 400);
    A.save();
  }
  function streak() {
    const v = S().visits; if (!v.length) return 0;
    let n = 0, d = A.startOfDay(Date.now());
    const set = new Set(v);
    if (!set.has(d)) d -= DAY;                       // ainda não abriu hoje: conta até ontem
    while (set.has(d)) { n++; d = A.startOfDay(d - DAY / 2); }
    return n;
  }
  function renderStreak() {
    const el = $('homeStreak'); if (!el) return;
    const n = streak();
    el.hidden = n < 2;
    el.innerHTML = T('🔥 <b>{n} dias</b> seguidos abrindo o app', { n });
  }
  markVisit();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { markVisit(); renderStreak(); } });
  A.onRender(renderStreak);

  // ---------- lembrete diário (notificação push) ----------
  const C = window.Cloud;
  const remind = () => (S().cfg.remind = S().cfg.remind || { on: false, hour: 20 });
  const pushOk = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
  function note(msg) { const el = $('remindNote'); if (!el) return; el.hidden = !msg; el.innerHTML = msg || ''; }

  async function subscribe() {
    if (!pushOk) throw new Error(ios && !standalone
      ? T('No iPhone, primeiro instale o app na tela inicial (Compartilhar → Adicionar à Tela de Início) e ative o lembrete por lá.')
      : T('Este navegador não aceita notificações.'));
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(T('As notificações estão bloqueadas. Libere nas configurações do navegador e tente de novo.'));
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const key = await C.pushPublicKey();
      if (!key) throw new Error(T('O lembrete ainda não está disponível. Tente mais tarde.'));
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(key) });
    }
    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'America/Sao_Paulo';
    await C.pushSubscribe(sub, remind().hour, tz, I18N.lang);
  }
  async function unsubscribe() {
    if (!pushOk) return;
    const reg = await navigator.serviceWorker.getRegistration(); if (!reg) return;
    const sub = await reg.pushManager.getSubscription(); if (!sub) return;
    try { await C.pushUnsubscribe(sub.endpoint); } catch {}
    await sub.unsubscribe();
  }
  function setupRemind() {
    const on = $('remindOn'), hr = $('remindHour'); if (!on || !hr) return;
    hr.innerHTML = Array.from({ length: 24 }, (_, i) => (i + 8) % 24).map((h) => `<option value="${h}">${String(h).padStart(2, '0')}:00</option>`).join('');
    const r = remind();
    on.checked = !!r.on; hr.value = r.hour;
    if (r.on && pushOk && Notification.permission !== 'granted') { r.on = false; on.checked = false; A.save(); }
    on.onchange = async () => {
      on.disabled = true; note('');
      try {
        if (on.checked) { await subscribe(); remind().on = true; A.toast(T('Lembrete ligado pras {h}:00 🔔', { h: String(remind().hour).padStart(2, '0') })); }
        else { await unsubscribe(); remind().on = false; A.toast(T('Lembrete desligado')); }
      } catch (e) { on.checked = !on.checked; note('❌ ' + A.esc(C && C.msg ? C.msg(e) : e.message)); }
      A.save(); on.disabled = false;
    };
    hr.onchange = async () => {
      remind().hour = +hr.value; A.save();
      if (!remind().on) return;
      try { await subscribe(); A.toast(T('Lembrete mudado pras {h}:00', { h: String(remind().hour).padStart(2, '0') })); }
      catch (e) { note('❌ ' + A.esc(C && C.msg ? C.msg(e) : e.message)); }
    };
  }
  setupRemind();

  return { streak, standalone };
})();
