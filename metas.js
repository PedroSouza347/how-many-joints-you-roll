// Aba Metas: pausa de tolerância, meta de gastos, resumo pra compartilhar e conquistas.
window.Metas = (() => {
  const A = window.App, $ = (id) => document.getElementById(id), DAY = A.DAY;
  const S = () => A.state;
  const esc = A.esc;
  const APP_HOST = 'pedrosouza347.github.io/how-many-joints-you-roll';

  // ---------- contas ----------
  const gramsPer = () => +S().cfg.grams || 0;
  const pricePer = () => +S().cfg.price || 0;
  const countIn = (a, b) => S().entries.filter((t) => t >= a && t < b).length;
  const spendIn = (a, b) => countIn(a, b) * gramsPer() * pricePer();
  const monthStart = (d = new Date(), off = 0) => new Date(d.getFullYear(), d.getMonth() + off, 1).getTime();
  const fmtDays = (ms) => {
    const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600000);
    return d ? `${d} dia${d === 1 ? '' : 's'}${h ? ` e ${h}h` : ''}` : `${h}h ${Math.floor((ms % 3600000) / 60000)}min`;
  };

  // ---------- pausa de tolerância ----------
  // Encerra a pausa se apareceu um registro depois do início (inclusive vindo do botão +1 da tela inicial).
  function reconcileBreak() {
    const b = S().tbreak; if (!b) return null;
    const after = S().entries.filter((t) => t >= b.start).sort((x, y) => x - y)[0];
    if (after === undefined) return null;
    S().breaks.push({ start: b.start, end: after, goal: b.goal });
    S().tbreak = null; A.save();
    return after - b.start;
  }
  const bestBreakMs = () => Math.max(0,
    ...S().breaks.map((b) => b.end - b.start),
    S().tbreak ? Date.now() - S().tbreak.start : 0);

  function okToAdd() {
    const b = S().tbreak; if (!b) return true;
    return confirm(`Você está em pausa há ${fmtDays(Date.now() - b.start)}. Registrar agora encerra a pausa. Continuar?`);
  }

  let breakGoal = 7;
  function renderBreak() {
    const box = $('breakCard'); if (!box) return;
    const b = S().tbreak, best = bestBreakMs();
    if (!b) {
      box.innerHTML = `<h2>🧘 Pausa de tolerância</h2>
        <p class="muted" style="margin-top:0">Ficar uns dias sem baixa a tolerância: depois, menos erva dá a mesma brisa (e sobra dinheiro). Escolha uma meta e comece.</p>
        <div class="seg" id="breakGoals">${[2, 7, 14, 30].map((d) => `<button class="btn small ${d === breakGoal ? 'on' : ''}" data-d="${d}">${d} dias</button>`).join('')}</div>
        <button class="btn primary wide" id="breakStart">Começar pausa agora</button>
        ${best ? `<p class="muted">Sua maior pausa: <b>${fmtDays(best)}</b></p>` : ''}`;
      box.querySelectorAll('#breakGoals button').forEach((x) => x.onclick = () => { breakGoal = +x.dataset.d; renderBreak(); });
      $('breakStart').onclick = () => {
        S().tbreak = { start: Date.now(), goal: breakGoal }; A.save();
        A.toast(`Pausa de ${breakGoal} dias começou. Bora! 💪`); A.render();
      };
      return;
    }
    const ms = Date.now() - b.start, pct = Math.min(100, (ms / (b.goal * DAY)) * 100), done = pct >= 100;
    const left = b.goal * DAY - ms;
    box.innerHTML = `<h2>🧘 Pausa de tolerância</h2>
      <div class="break-big">${fmtDays(ms)}</div>
      <div class="muted" style="text-align:center">sem fumar · meta: ${b.goal} dias</div>
      <div class="goalbar ${done ? 'ok' : ''}"><i style="width:${pct}%"></i></div>
      <p style="text-align:center;margin:6px 0 12px">${done ? '🎉 <b>Meta batida!</b> Pode continuar e aumentar o recorde.' : `Faltam <b>${fmtDays(left)}</b>. Você consegue!`}</p>
      <button class="btn wide" id="breakEnd">Encerrar pausa</button>`;
    $('breakEnd').onclick = () => {
      if (!confirm('Encerrar a pausa agora?')) return;
      S().breaks.push({ start: b.start, end: Date.now(), goal: b.goal }); S().tbreak = null; A.save();
      A.toast(`Pausa encerrada: ${fmtDays(ms)}`); A.render();
    };
  }

  function renderHomeBreak() {
    const el = $('homeBreak'); if (!el) return;
    const b = S().tbreak;
    el.hidden = !b;
    if (b) el.innerHTML = `🧘 Em pausa há <b>${fmtDays(Date.now() - b.start)}</b> · meta ${b.goal} dias`;
  }

  // ---------- meta de gastos ----------
  function setupGoal() {
    const inp = $('goalInput'); if (!inp) return;
    inp.value = +S().cfg.goal || '';
    inp.oninput = () => {
      const v = Math.max(0, +inp.value || 0);
      if (v && !S().cfg.goal) S().cfg.goalSince = Date.now();
      S().cfg.goal = v; A.save(); renderGoal(); check();
    };
  }
  function renderGoal() {
    const box = $('goalInfo'); if (!box) return;
    const goal = +S().cfg.goal || 0;
    if (!goal) { box.innerHTML = '<p class="muted">Defina um limite pra acompanhar quanto já foi no mês.</p>'; return; }
    const now = new Date(), m0 = monthStart(now), m1 = monthStart(now, 1);
    const spent = spendIn(m0, m1), pct = (spent / goal) * 100;
    const dayN = now.getDate(), daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const proj = (spent / dayN) * daysInMonth;
    const cls = pct >= 100 ? 'bad' : pct >= 75 ? 'warn' : 'ok';
    box.innerHTML = `
      <div class="goal-nums"><b>${A.fmtMoney(spent)}</b><span>de ${A.fmtMoney(goal)}</span></div>
      <div class="goalbar ${cls}"><i style="width:${Math.min(100, pct)}%"></i></div>
      <p class="muted">${pct >= 100 ? `Passou ${A.fmtMoney(spent - goal)} do limite.` : `Ainda tem <b>${A.fmtMoney(goal - spent)}</b> até o limite.`}
      Nesse ritmo o mês fecha em <b>${A.fmtMoney(proj)}</b>.</p>
      ${!gramsPer() || !pricePer() ? '<p class="muted">⚠️ Configure gramas e preço em Ajustes pra conta ficar certa.</p>' : ''}`;
  }

  // ---------- conquistas ----------
  const BADGES = [
    { id: 'primeiro', ic: '🌱', name: 'Primeira bola', desc: 'Registrou o primeiro' },
    { id: 'dez', ic: '🔟', name: 'Dezena', desc: '10 registrados' },
    { id: 'cem', ic: '💯', name: 'Centenário', desc: '100 registrados' },
    { id: 'quinhentos', ic: '🚀', name: 'Meio milhar', desc: '500 registrados' },
    { id: 'lenda', ic: '👑', name: 'Lenda', desc: '1.000 na vida (com a estimativa do passado)' },
    { id: 'fiel', ic: '📅', name: 'Registro fiel', desc: 'Registrou em 7 dias diferentes' },
    { id: 'q420', ic: '🕓', name: '4:20 em ponto', desc: 'Um registro às 4:20 ou 16:20' },
    { id: 'coruja', ic: '🦉', name: 'Coruja', desc: 'Registrou entre meia-noite e 5h' },
    { id: 'historiador', ic: '🕰️', name: 'Historiador', desc: 'Estimou uma fase do passado' },
    { id: 'seda', ic: '🌀', name: 'Mestre da seda', desc: 'Viu o tutorial até o fim' },
    { id: 'erva', ic: '🧠', name: 'Mestre da erva', desc: 'Gabaritou o quiz' },
    { id: 'pausa2', ic: '🧘', name: 'Respiro', desc: 'Pausa de 2 dias' },
    { id: 'pausa7', ic: '🌿', name: 'Uma semana limpo', desc: 'Pausa de 7 dias' },
    { id: 'pausa30', ic: '🏔️', name: 'Monge', desc: 'Pausa de 30 dias' },
    { id: 'bolso', ic: '💰', name: 'Bolso em dia', desc: 'Fechou um mês dentro da meta de gastos' },
    { id: 'influencer', ic: '📸', name: 'Influencer', desc: 'Compartilhou o resumo da semana' },
    { id: 'competidor', ic: '🏆', name: 'Competidor', desc: 'Entrou no ranking com uma conta' },
    { id: 'turma', ic: '👥', name: 'Turma reunida', desc: 'Entrou num grupo de amigos' },
    { id: 'dj', ic: '📻', name: 'DJ da Brisa', desc: 'Ligou a rádio' },
  ];
  const byId = Object.fromEntries(BADGES.map((b) => [b.id, b]));
  let queue = [], showing = false;
  function announce() {
    if (showing || !queue.length) return;
    showing = true;
    const b = queue.shift();
    setTimeout(() => {
      A.toast(`🏅 Conquista: ${b.ic} ${b.name}`);
      if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
      setTimeout(() => { showing = false; announce(); }, 1800);
    }, 1700);
  }
  function award(id) {
    if (!byId[id] || S().badges[id]) return;
    S().badges[id] = Date.now(); A.save();
    queue.push(byId[id]); announce(); renderBadges();
  }

  function check() {
    const st = S(), e = st.entries, n = e.length;
    if (n >= 1) award('primeiro');
    if (n >= 10) award('dez');
    if (n >= 100) award('cem');
    if (n >= 500) award('quinhentos');
    if (n + A.pastTotal() >= 1000) award('lenda');
    if (new Set(e.map((t) => A.startOfDay(t))).size >= 7) award('fiel');
    if (e.some((t) => { const d = new Date(t); return d.getMinutes() === 20 && (d.getHours() === 4 || d.getHours() === 16); })) award('q420');
    if (e.some((t) => new Date(t).getHours() < 5)) award('coruja');
    if (st.phases.some((p) => +p.perWeek > 0 && (+p.years > 0 || +p.months > 0))) award('historiador');
    if (st.flags.tutDone) award('seda');
    if ((st.quizBest || 0) >= Math.min(8, (window.CONTENT.quiz || []).length)) award('erva');
    const best = bestBreakMs();
    if (best >= 2 * DAY) award('pausa2');
    if (best >= 7 * DAY) award('pausa7');
    if (best >= 30 * DAY) award('pausa30');
    const goal = +st.cfg.goal || 0;
    if (goal && st.cfg.goalSince && st.cfg.goalSince < monthStart()) {
      const a = monthStart(new Date(), -1), b = monthStart();
      if (countIn(a, b) > 0 && spendIn(a, b) <= goal) award('bolso');
    }
    if (st.flags.shared) award('influencer');
    if (window.Cloud && Cloud.session) award('competidor');
  }

  function renderBadges() {
    const box = $('badges'); if (!box) return;
    const got = S().badges, n = BADGES.filter((b) => got[b.id]).length;
    $('badgeCount').textContent = `${n}/${BADGES.length}`;
    box.innerHTML = BADGES.map((b) => {
      const t = got[b.id];
      return `<div class="bdg ${t ? 'got' : ''}" title="${esc(b.desc)}">
        <div class="ic">${t ? b.ic : '🔒'}</div><b>${esc(b.name)}</b><span>${esc(b.desc)}</span>
        ${t ? `<small>${new Date(t).toLocaleDateString('pt-BR')}</small>` : ''}</div>`;
    }).join('');
  }

  // ---------- resumo da semana (imagem pra stories) ----------
  function mascotImage() {
    return new Promise((resolve) => {
      const src = document.querySelector('#mascot svg'); if (!src) return resolve(null);
      const svg = src.cloneNode(true);
      svg.querySelectorAll('.shadow').forEach((x) => x.remove());
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', '400'); svg.setAttribute('height', '440');
      const img = new Image();
      img.onload = () => resolve(img); img.onerror = () => resolve(null);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    });
  }
  function rr(x, X, Y, w, h, r) {
    x.beginPath();
    if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h);
  }
  async function drawShare(cv) {
    const showMoney = !$('shareMoney') || $('shareMoney').checked;
    const x = cv.getContext('2d'), W = 1080, H = 1920, F = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    const d0 = A.startOfDay(Date.now()), from = d0 - 6 * DAY, week = countIn(from, d0 + DAY);
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#2a0a5e'); g.addColorStop(0.55, '#4b0f7a'); g.addColorStop(1, '#0d5a35');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    ['#ff3d5a', '#ffd60a', '#2bd87a'].forEach((c, i) => { x.fillStyle = c; x.fillRect(0, i * 16, W, 16); });
    x.textAlign = 'center';
    x.fillStyle = '#fff8e8'; x.font = `900 72px ${F}`; x.fillText('Quantos becks', W / 2, 170);
    x.fillStyle = '#ffd60a'; x.font = `800 52px ${F}`; x.fillText('você já enrolou?', W / 2, 240);
    const img = await mascotImage();
    if (img) x.drawImage(img, W / 2 - 180, 280, 360, 396);
    x.fillStyle = '#fff'; x.font = `900 250px ${F}`; x.fillText(String(week), W / 2, 930);
    x.fillStyle = '#d9c9ff'; x.font = `700 50px ${F}`; x.fillText(week === 1 ? 'beck nos últimos 7 dias' : 'becks nos últimos 7 dias', W / 2, 1005);
    // barras por dia
    const vals = [], names = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    for (let i = 6; i >= 0; i--) { const a = d0 - i * DAY; vals.push({ v: countIn(a, a + DAY), l: names[new Date(a).getDay()] }); }
    const max = Math.max(1, ...vals.map((v) => v.v)), bw = 96, gap = 44, bx = (W - (7 * bw + 6 * gap)) / 2, base = 1390, bh = 250;
    const colors = ['#2bff88', '#ffd60a', '#24e5ff', '#ff4fd8', '#ff8a00', '#9b5cff', '#ff3d5a'];
    vals.forEach((v, i) => {
      const h = Math.max(8, (v.v / max) * bh), X = bx + i * (bw + gap);
      x.fillStyle = '#ffffff22'; rr(x, X, base - bh, bw, bh, 18); x.fill();
      x.fillStyle = colors[i]; rr(x, X, base - h, bw, h, 18); x.fill();
      x.fillStyle = '#fff'; x.font = `800 40px ${F}`; x.fillText(String(v.v), X + bw / 2, base - h - 16);
      x.fillStyle = '#d9c9ff'; x.font = `700 34px ${F}`; x.fillText(v.l, X + bw / 2, base + 48);
    });
    // caixinhas
    const grams = week * gramsPer();
    const boxes = [
      ['Média/dia', (week / 7).toLocaleString('pt-BR', { maximumFractionDigits: 1 })],
      showMoney ? ['Gasto', A.fmtMoney(grams * pricePer())] : ['Gramas', grams.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' g'],
      S().tbreak ? ['Em pausa', fmtDays(Date.now() - S().tbreak.start).replace(/ e .*/, '')] : ['Conquistas', `${Object.keys(S().badges).length}/${BADGES.length}`],
    ];
    const cw = 300, cg = 30, cx0 = (W - (3 * cw + 2 * cg)) / 2;
    boxes.forEach(([l, v], i) => {
      const X = cx0 + i * (cw + cg);
      x.fillStyle = '#ffffff1c'; rr(x, X, 1500, cw, 190, 28); x.fill();
      x.fillStyle = colors[i + 1]; x.font = `900 ${v.length > 7 ? 50 : 62}px ${F}`; x.fillText(v, X + cw / 2, 1600);
      x.fillStyle = '#d9c9ff'; x.font = `700 34px ${F}`; x.fillText(l, X + cw / 2, 1655);
    });
    x.fillStyle = '#fff8e8'; x.font = `800 42px ${F}`; x.fillText('Conta os seus também 👇', W / 2, 1790);
    x.fillStyle = '#ffd60a'; x.font = `700 34px ${F}`; x.fillText(APP_HOST, W / 2, 1850);
  }
  const canvasBlob = (cv) => new Promise((r) => cv.toBlob(r, 'image/png'));
  function markShared() { S().flags.shared = true; A.save(); check(); }
  async function shareImage() {
    const cv = $('shareCanvas'); await drawShare(cv);
    const blob = await canvasBlob(cv); if (!blob) return A.toast('Não deu pra gerar a imagem');
    const file = new File([blob], 'meus-becks-da-semana.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Quantos becks você já enrolou?', text: `Minha semana no Quantos Becks 🌿 https://${APP_HOST}/` }); markShared(); }
      catch (e) { if (e && e.name !== 'AbortError') downloadImage(blob); }
    } else downloadImage(blob);
  }
  async function downloadImage(blob) {
    if (!blob) { const cv = $('shareCanvas'); await drawShare(cv); blob = await canvasBlob(cv); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `meus-becks-${new Date().toISOString().slice(0, 10)}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    A.toast('Imagem salva'); markShared();
  }

  // ---------- liga tudo ----------
  let visible = false;
  function renderAll() {
    const ended = reconcileBreak();
    if (ended !== null) A.toast(`Pausa encerrada: ${fmtDays(ended)}`);
    renderHomeBreak(); renderBreak(); renderGoal(); renderBadges(); check();
    if (visible && $('shareCanvas')) drawShare($('shareCanvas'));
  }
  setupGoal();
  if ($('shareBtn')) $('shareBtn').onclick = shareImage;
  if ($('shareDl')) $('shareDl').onclick = () => downloadImage();
  if ($('shareMoney')) $('shareMoney').onchange = () => drawShare($('shareCanvas'));
  document.addEventListener('viewchange', (e) => {
    visible = e.detail === 'past';
    if (visible) { setupGoal(); drawShare($('shareCanvas')); }
  });
  setInterval(() => { renderHomeBreak(); if (visible) renderBreak(); }, 30000);
  if (window.Radio) Radio.onChange((st) => { if (st.playing) award('dj'); });
  if (window.Cloud) Cloud.onChange(() => check());
  A.onRender(renderAll);

  return { okToAdd, award, check };
})();
