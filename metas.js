// Aba Metas: pausa de tolerância, meta de gastos, cartões pra compartilhar e conquistas.
window.Metas = (() => {
  const A = window.App, $ = (id) => document.getElementById(id), DAY = A.DAY;
  const S = () => A.state;
  const esc = A.esc, L = I18N.locale;
  const APP_HOST = 'pedrosouza347.github.io/how-many-joints-you-roll';

  // ---------- contas ----------
  const gramsPer = () => +S().cfg.grams || 0;
  const pricePer = () => +S().cfg.price || 0;
  const trk = () => A.trkInfo();
  const beck = () => A.isBeck();
  const pauseTitle = () => (beck() ? T('Pausa de tolerância') : T('Pausa') + ` ${trk().e} ${trk().n}`);
  const countIn = (a, b) => S().entries.filter((t) => t >= a && t < b).length;
  const spendIn = (a, b) => countIn(a, b) * gramsPer() * pricePer();
  const monthStart = (d = new Date(), off = 0) => new Date(d.getFullYear(), d.getMonth() + off, 1).getTime();
  const num1 = (n) => n.toLocaleString(L, { maximumFractionDigits: 1 });
  const fmtDays = (ms) => {
    const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600000);
    if (!d) return T('{h}h {m}min', { h, m: Math.floor((ms % 3600000) / 60000) });
    const dd = d === 1 ? T('1 dia') : T('{n} dias', { n: d });
    return h ? T('{d} e {h}h', { d: dd, h }) : dd;
  };
  const daysOnly = (ms) => { const d = Math.floor(ms / DAY); return d === 1 ? T('1 dia') : T('{n} dias', { n: d }); };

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
    return confirm(T('Você está em pausa há {t}. Registrar agora encerra a pausa. Continuar?', { t: fmtDays(Date.now() - b.start) }));
  }

  let breakGoal = 7;
  function renderBreak() {
    const box = $('breakCard'); if (!box) return;
    const b = S().tbreak, best = bestBreakMs();
    if (!b) {
      box.innerHTML = `<h2>🧘 ${pauseTitle()}</h2>
        <p class="muted" style="margin-top:0">${beck() ? T('Ficar uns dias sem baixa a tolerância: depois, menos erva dá a mesma brisa (e sobra dinheiro). Escolha uma meta e comece.') : T('Ficar uns dias sem {x} ajuda a diminuir e sobra dinheiro. Escolha uma meta e comece.', { x: trk().many })}</p>
        <div class="seg" id="breakGoals">${[2, 7, 14, 30].map((d) => `<button class="btn small ${d === breakGoal ? 'on' : ''}" data-d="${d}">${T('{n} dias', { n: d })}</button>`).join('')}</div>
        <button class="btn primary wide" id="breakStart">${T('Começar pausa agora')}</button>
        ${best ? `<p class="muted">${T('Sua maior pausa: <b>{t}</b>', { t: fmtDays(best) })}</p>` : ''}`;
      box.querySelectorAll('#breakGoals button').forEach((x) => x.onclick = () => { breakGoal = +x.dataset.d; renderBreak(); });
      $('breakStart').onclick = () => {
        S().tbreak = { start: Date.now(), goal: breakGoal }; A.save();
        A.toast(T('Pausa de {n} dias começou. Bora! 💪', { n: breakGoal })); A.render();
      };
      return;
    }
    const ms = Date.now() - b.start, pct = Math.min(100, (ms / (b.goal * DAY)) * 100), done = pct >= 100;
    const left = b.goal * DAY - ms;
    box.innerHTML = `<h2>🧘 ${pauseTitle()}</h2>
      <div class="break-big">${fmtDays(ms)}</div>
      <div class="muted" style="text-align:center">${(trk().smoke ? T('sem fumar · meta: {n} dias', { n: b.goal }) : T('sem registrar · meta: {n} dias', { n: b.goal }))}</div>
      <div class="goalbar ${done ? 'ok' : ''}"><i style="width:${pct}%"></i></div>
      <p style="text-align:center;margin:6px 0 12px">${done ? T('🎉 <b>Meta batida!</b> Pode continuar e aumentar o recorde.') : T('Faltam <b>{t}</b>. Você consegue!', { t: fmtDays(left) })}</p>
      <button class="btn wide" id="breakEnd">${T('Encerrar pausa')}</button>`;
    $('breakEnd').onclick = () => {
      if (!confirm(T('Encerrar a pausa agora?'))) return;
      S().breaks.push({ start: b.start, end: Date.now(), goal: b.goal }); S().tbreak = null; A.save();
      A.toast(T('Pausa encerrada: {t}', { t: fmtDays(ms) })); A.render();
    };
  }

  function renderHomeBreak() {
    const el = $('homeBreak'); if (!el) return;
    const b = S().tbreak;
    el.hidden = !b;
    if (b) el.innerHTML = T('🧘 Em pausa há <b>{t}</b> · meta {n} dias', { t: fmtDays(Date.now() - b.start), n: b.goal });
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
    if (!goal) { box.innerHTML = `<p class="muted">${T('Defina um limite pra acompanhar quanto já foi no mês.')}</p>`; return; }
    const now = new Date(), m0 = monthStart(now), m1 = monthStart(now, 1);
    const spent = spendIn(m0, m1), pct = (spent / goal) * 100;
    const dayN = now.getDate(), daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const proj = (spent / dayN) * daysInMonth;
    const cls = pct >= 100 ? 'bad' : pct >= 75 ? 'warn' : 'ok';
    box.innerHTML = `
      <div class="goal-nums"><b>${A.fmtMoney(spent)}</b><span>${T('de {v}', { v: A.fmtMoney(goal) })}</span></div>
      <div class="goalbar ${cls}"><i style="width:${Math.min(100, pct)}%"></i></div>
      <p class="muted">${pct >= 100 ? T('Passou {v} do limite.', { v: A.fmtMoney(spent - goal) }) : T('Ainda tem <b>{v}</b> até o limite.', { v: A.fmtMoney(goal - spent) })}
      ${T('Nesse ritmo o mês fecha em <b>{v}</b>.', { v: A.fmtMoney(proj) })}</p>
      ${!gramsPer() || !pricePer() ? `<p class="muted">${beck() ? T('⚠️ Configure gramas e preço em Ajustes pra conta ficar certa.') : T('⚠️ Configure o preço por unidade em Ajustes pra conta ficar certa.')}</p>` : ''}`;
  }

  // ---------- conquistas ----------
  const BADGES = [
    { id: 'primeiro', ic: '🌱', name: 'Primeira bola', desc: 'Registrou o primeiro' },
    { id: 'dez', ic: '🔟', name: 'Dezena', desc: '10 registrados' },
    { id: 'cem', ic: '💯', name: 'Centenário', desc: '100 registrados' },
    { id: 'quinhentos', ic: '🚀', name: 'Meio milhar', desc: '500 registrados' },
    { id: 'lenda', ic: '👑', name: 'Lenda', desc: '1.000 registrados' },
    { id: 'fiel', ic: '📅', name: 'Registro fiel', desc: 'Registrou em 7 dias diferentes' },
    { id: 'q420', ic: '🕓', name: '4:20 em ponto', desc: 'Um registro às 4:20 ou 16:20' },
    { id: 'coruja', ic: '🦉', name: 'Coruja', desc: 'Registrou entre meia-noite e 5h' },
    { id: 'seda', ic: '🌀', name: 'Mestre da seda', desc: 'Viu o tutorial até o fim' },
    { id: 'erva', ic: '🧠', name: 'Mestre da erva', desc: 'Gabaritou o quiz' },
    { id: 'pausa2', ic: '🧘', name: 'Respiro', desc: 'Pausa de 2 dias' },
    { id: 'pausa7', ic: '🌿', name: 'Uma semana limpo', desc: 'Pausa de 7 dias' },
    { id: 'pausa30', ic: '🏔️', name: 'Monge', desc: 'Pausa de 30 dias' },
    { id: 'bolso', ic: '💰', name: 'Bolso em dia', desc: 'Fechou um mês dentro da meta de gastos' },
    { id: 'influencer', ic: '📸', name: 'Influencer', desc: 'Compartilhou um cartão' },
    { id: 'competidor', ic: '🏆', name: 'Competidor', desc: 'Entrou no ranking com uma conta' },
    { id: 'turma', ic: '👥', name: 'Turma reunida', desc: 'Entrou num grupo de amigos' },
    { id: 'desafiante', ic: '⚔️', name: 'Desafiante', desc: 'Participou de um desafio no grupo' },
    { id: 'campeao', ic: '🥇', name: 'Campeão', desc: 'Venceu um desafio no grupo' },
    { id: 'fregues', ic: '🔥', name: 'Freguês', desc: 'Abriu o app 7 dias seguidos' },
    { id: 'mensalista', ic: '📆', name: 'Mensalista', desc: 'Abriu o app 30 dias seguidos' },
    { id: 'dj', ic: '📻', name: 'DJ da Brisa', desc: 'Ligou a rádio' },
  ];
  const byId = Object.fromEntries(BADGES.map((b) => [b.id, b]));
  let queue = [], showing = false;
  function announce() {
    if (showing || !queue.length) return;
    showing = true;
    const b = queue.shift();
    setTimeout(() => {
      A.toast(T('🏅 Conquista: {b}', { b: `${b.ic} ${T(b.name)}` }));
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
    const st = S(), b0 = beck(), e = b0 ? st.entries : [], n = e.length;
    if (n >= 1) award('primeiro');
    if (n >= 10) award('dez');
    if (n >= 100) award('cem');
    if (n >= 500) award('quinhentos');
    if (n >= 1000) award('lenda');
    if (new Set(e.map((t) => A.startOfDay(t))).size >= 7) award('fiel');
    if (e.some((t) => { const d = new Date(t); return d.getMinutes() === 20 && (d.getHours() === 4 || d.getHours() === 16); })) award('q420');
    if (e.some((t) => new Date(t).getHours() < 5)) award('coruja');
    if (st.flags.tutDone) award('seda');
    if ((st.quizBest || 0) >= Math.min(8, (window.CONTENT.quiz || []).length)) award('erva');
    const best = b0 ? bestBreakMs() : 0;
    if (best >= 2 * DAY) award('pausa2');
    if (best >= 7 * DAY) award('pausa7');
    if (best >= 30 * DAY) award('pausa30');
    const goal = +st.cfg.goal || 0;
    if (b0 && goal && st.cfg.goalSince && st.cfg.goalSince < monthStart()) {
      const a = monthStart(new Date(), -1), b = monthStart();
      if (countIn(a, b) > 0 && spendIn(a, b) <= goal) award('bolso');
    }
    if (st.flags.shared) award('influencer');
    if (window.Cloud && Cloud.session) award('competidor');
    const sk = window.Grow ? Grow.streak() : 0;
    if (sk >= 7) award('fregues');
    if (sk >= 30) award('mensalista');
  }

  function renderBadges() {
    const box = $('badges'); if (!box) return;
    const got = S().badges, n = BADGES.filter((b) => got[b.id]).length;
    $('badgeCount').textContent = `${n}/${BADGES.length}`;
    box.innerHTML = BADGES.map((b) => {
      const t = got[b.id];
      return `<div class="bdg ${t ? 'got' : ''}" title="${esc(T(b.desc))}">
        <div class="ic">${t ? b.ic : '🔒'}</div><b>${esc(T(b.name))}</b><span>${esc(T(b.desc))}</span>
        ${t ? `<small>${new Date(t).toLocaleDateString(L)}</small>` : ''}</div>`;
    }).join('');
  }

  // ---------- cartões pra compartilhar (tamanho stories) ----------
  const W = 1080, H = 1920, F = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  const COLORS = ['#2bff88', '#ffd60a', '#24e5ff', '#ff4fd8', '#ff8a00', '#9b5cff', '#ff3d5a'];
  let shareKind = 'week';
  const KINDS = [
    ['week', '📅', 'Semana'],
    ['year', '🗓️', 'Meu ano'],
    ['pause', '🧘', 'Pausa'],
    ['badges', '🏅', 'Conquistas'],
  ];

  let mascotPromise = null;
  function mascotImage() {
    return mascotPromise || (mascotPromise = new Promise((resolve) => {
      const src = document.querySelector('#mascot svg'); if (!src) return resolve(null);
      const svg = src.cloneNode(true);
      svg.querySelectorAll('.shadow').forEach((x) => x.remove());
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', '400'); svg.setAttribute('height', '440');
      const img = new Image();
      img.onload = () => resolve(img); img.onerror = () => resolve(null);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    }));
  }
  function rr(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }
  // escreve centralizado diminuindo a fonte até caber
  function fit(x, text, X, Y, maxW, size, weight = 800, color = '#fff') {
    let s = size; x.font = `${weight} ${s}px ${F}`;
    while (s > 18 && x.measureText(text).width > maxW) { s -= 2; x.font = `${weight} ${s}px ${F}`; }
    x.fillStyle = color; x.fillText(text, X, Y);
  }
  function frame(x) {
    const g = x.createLinearGradient(0, 0, W, H);
    const th = A.theme(), fc = th ? th.frame : ['#2a0a5e', '#4b0f7a', '#0d5a35'];
    g.addColorStop(0, fc[0]); g.addColorStop(0.55, fc[1]); g.addColorStop(1, fc[2]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const cs = getComputedStyle(document.body), cv = (v) => cs.getPropertyValue(v).trim();
    (th ? [cv('--red'), cv('--yellow'), cv('--green')] : ['#ff3d5a', '#ffd60a', '#2bd87a']).forEach((c, i) => { x.fillStyle = c; x.fillRect(0, i * 16, W, 16); });
    x.textAlign = 'center';
  }
  function footer(x) {
    fit(x, T('Conta os seus também 👇'), W / 2, 1790, 980, 42, 800, '#fff8e8');
    fit(x, APP_HOST, W / 2, 1850, 1000, 34, 700, '#ffd60a');
  }
  function header(x, a, b) {
    fit(x, a, W / 2, 170, 980, 72, 900, '#fff8e8');
    fit(x, b, W / 2, 240, 980, 52, 800, '#ffd60a');
  }
  function boxes(x, items, y, cols = 3) {
    const cw = cols === 3 ? 300 : 460, ch = 190, cg = 30, cx0 = (W - (cols * cw + (cols - 1) * cg)) / 2;
    items.forEach(([l, v], i) => {
      const X = cx0 + (i % cols) * (cw + cg), Y = y + Math.floor(i / cols) * (ch + cg);
      x.fillStyle = '#ffffff1c'; rr(x, X, Y, cw, ch, 28); x.fill();
      fit(x, String(v), X + cw / 2, Y + 100, cw - 30, 62, 900, COLORS[(i + 1) % COLORS.length]);
      fit(x, l, X + cw / 2, Y + 155, cw - 30, 34, 700, '#d9c9ff');
    });
  }

  async function drawWeek(x) {
    const showMoney = !$('shareMoney') || $('shareMoney').checked;
    const d0 = A.startOfDay(Date.now()), from = d0 - 6 * DAY, week = countIn(from, d0 + DAY);
    const th = A.theme(), tt = th ? th.title.slice() : [T('Quantos becks'), T('você já enrolou?')];
    if (th && th.id === 'geral') tt[1] = `${trk().e} ${trk().n}`;
    header(x, tt[0], tt[1]);
    const img = await mascotImage();
    if (img) x.drawImage(img, W / 2 - 180, 280, 360, 396);
    fit(x, String(week), W / 2, 930, 900, 250, 900);
    fit(x, beck() ? (week === 1 ? T('beck nos últimos 7 dias') : T('becks nos últimos 7 dias')) : T('{x} nos últimos 7 dias', { x: `${trk().e} ${week === 1 ? trk().one : trk().many}` }), W / 2, 1005, 980, 50, 700, '#d9c9ff');
    const vals = [];
    for (let i = 6; i >= 0; i--) { const a = d0 - i * DAY; vals.push({ v: countIn(a, a + DAY), l: new Date(a).toLocaleDateString(L, { weekday: 'short' }).replace('.', '') }); }
    const max = Math.max(1, ...vals.map((v) => v.v)), bw = 96, gap = 44, bx = (W - (7 * bw + 6 * gap)) / 2, base = 1390, bh = 250;
    vals.forEach((v, i) => {
      const h = Math.max(8, (v.v / max) * bh), X = bx + i * (bw + gap);
      x.fillStyle = '#ffffff22'; rr(x, X, base - bh, bw, bh, 18); x.fill();
      x.fillStyle = COLORS[i]; rr(x, X, base - h, bw, h, 18); x.fill();
      fit(x, String(v.v), X + bw / 2, base - h - 16, bw, 40, 800);
      fit(x, v.l, X + bw / 2, base + 48, bw + 30, 34, 700, '#d9c9ff');
    });
    const grams = week * gramsPer();
    boxes(x, [
      [T('Média/dia'), num1(week / 7)],
      showMoney || !beck() ? [T('Gasto'), A.fmtMoney(grams * pricePer())] : [T('Gramas'), num1(grams) + ' g'],
      S().tbreak ? [T('Em pausa'), daysOnly(Date.now() - S().tbreak.start)] : [T('Conquistas'), `${Object.keys(S().badges).length}/${BADGES.length}`],
    ], 1500);
  }

  async function drawYear(x) {
    const showMoney = !$('shareMoney') || $('shareMoney').checked;
    const y = new Date().getFullYear(), a = new Date(y, 0, 1).getTime(), b = new Date(y + 1, 0, 1).getTime();
    const e = S().entries.filter((t) => t >= a && t < b), n = e.length;
    header(x, T('Meu {y}', { y }), beck() ? T('em becks 🌿') : T('em {x}', { x: `${trk().many} ${trk().e}` }));
    const img = await mascotImage();
    if (img) x.drawImage(img, W / 2 - 130, 280, 260, 286);
    fit(x, A.fmtNum(n), W / 2, 820, 950, 240, 900);
    fit(x, beck() ? (n === 1 ? T('beck registrado esse ano') : T('becks registrados esse ano')) : T('{x} neste ano', { x: n === 1 ? trk().one : trk().many }), W / 2, 895, 980, 50, 700, '#d9c9ff');
    const byMonth = Array(12).fill(0), byDow = Array(7).fill(0), byHour = Array(8).fill(0);
    e.forEach((t) => { const d = new Date(t); byMonth[d.getMonth()]++; byDow[d.getDay()]++; byHour[Math.floor(d.getHours() / 3)]++; });
    const top = (arr) => arr.indexOf(Math.max(...arr));
    const mi = top(byMonth), di = top(byDow), hi = top(byHour);
    const monthName = new Date(y, mi, 1).toLocaleDateString(L, { month: 'long' });
    const dowName = new Date(2024, 0, 7 + di).toLocaleDateString(L, { weekday: 'long' }).split('-')[0];
    const grams = n * gramsPer();
    const daysSoFar = Math.max(1, Math.ceil((Math.min(Date.now(), b) - a) / DAY));
    boxes(x, [
      [T('Mês mais forte'), n ? monthName : '—'],
      [T('Dia favorito'), n ? dowName : '—'],
      [T('Horário favorito'), n ? `${hi * 3}h–${hi * 3 + 3}h` : '—'],
      [T('Média/dia'), num1(n / daysSoFar)],
      showMoney || !beck() ? [T('Gasto'), A.fmtMoney(grams * pricePer())] : [T('Gramas'), num1(grams) + ' g'],
      [T('Maior pausa'), bestBreakMs() ? daysOnly(bestBreakMs()) : '—'],
    ], 1000, 2);
  }

  async function drawPause(x) {
    const b = S().tbreak, best = bestBreakMs();
    header(x, pauseTitle(), b ? T('tô firme 💪') : T('meu recorde'));
    const img = await mascotImage();
    if (img) x.drawImage(img, W / 2 - 200, 300, 400, 440);
    const ms = b ? Date.now() - b.start : best;
    const d = Math.floor(ms / DAY);
    fit(x, ms ? (d ? String(d) : fmtDays(ms)) : '0', W / 2, 1060, 950, d ? 300 : 150, 900);
    fit(x, trk().smoke ? (d === 1 ? T('dia sem fumar') : T('dias sem fumar')) : (d === 1 ? T('dia sem {x}', { x: trk().many }) : T('dias sem {x}', { x: trk().many })), W / 2, 1140, 980, 56, 700, '#d9c9ff');
    if (b) {
      const pct = Math.min(1, ms / (b.goal * DAY));
      x.fillStyle = '#ffffff22'; rr(x, 140, 1230, 800, 44, 22); x.fill();
      x.fillStyle = '#2bff88'; rr(x, 140, 1230, Math.max(44, 800 * pct), 44, 22); x.fill();
      fit(x, pct >= 1 ? T('🎉 Meta de {n} dias batida!', { n: b.goal }) : T('Meta: {n} dias', { n: b.goal }), W / 2, 1340, 980, 44, 800, '#ffd60a');
    } else if (!best) {
      fit(x, T('Bora começar a primeira?'), W / 2, 1300, 980, 44, 800, '#ffd60a');
    }
    boxes(x, [
      [T('Maior pausa'), best ? daysOnly(best) : '—'],
      [T('Pausas feitas'), String(S().breaks.length + (b ? 1 : 0))],
      [T('Economia'), A.fmtMoney((ms / DAY) * (countIn(Date.now() - 30 * DAY, Date.now()) / 30) * gramsPer() * pricePer())],
    ], 1460);
  }

  async function drawBadges(x) {
    const got = S().badges, n = BADGES.filter((b) => got[b.id]).length;
    header(x, T('Minhas conquistas'), T('{n} de {t} desbloqueadas', { n, t: BADGES.length }));
    const cols = 4, cw = 220, ch = 200, gx = 26, gy = 20, x0 = (W - (cols * cw + (cols - 1) * gx)) / 2, y0 = 320;
    BADGES.forEach((b, i) => {
      const X = x0 + (i % cols) * (cw + gx), Y = y0 + Math.floor(i / cols) * (ch + gy), on = !!got[b.id];
      x.fillStyle = on ? '#ffd60a26' : '#ffffff12'; rr(x, X, Y, cw, ch, 26); x.fill();
      if (on) { x.strokeStyle = '#ffd60a88'; x.lineWidth = 3; rr(x, X, Y, cw, ch, 26); x.stroke(); }
      x.globalAlpha = on ? 1 : 0.35;
      x.font = `84px ${F}`; x.fillStyle = '#fff'; x.fillText(on ? b.ic : '🔒', X + cw / 2, Y + 110);
      fit(x, T(b.name), X + cw / 2, Y + 168, cw - 20, 28, 800, on ? '#fff8e8' : '#d9c9ff');
      x.globalAlpha = 1;
    });
  }

  const DRAW = { week: drawWeek, year: drawYear, pause: drawPause, badges: drawBadges };
  async function drawShare(cv) {
    const x = cv.getContext('2d');
    frame(x);
    await (DRAW[shareKind] || drawWeek)(x);
    footer(x);
  }
  function renderShareKinds() {
    const box = $('shareKinds'); if (!box) return;
    box.innerHTML = KINDS.map(([id, ic, name]) => `<button class="btn small ${id === shareKind ? 'on' : ''}" data-k="${id}">${ic} ${T(name)}</button>`).join('');
    box.querySelectorAll('button').forEach((b) => b.onclick = () => { shareKind = b.dataset.k; renderShareKinds(); drawShare($('shareCanvas')); });
    const money = $('shareMoney'); if (money) money.closest('label').hidden = !(shareKind === 'week' || shareKind === 'year');
  }
  const canvasBlob = (cv) => new Promise((r) => cv.toBlob(r, 'image/png'));
  function markShared() { S().flags.shared = true; A.save(); check(); }
  const fileName = () => `meus-becks-${shareKind}-${new Date().toISOString().slice(0, 10)}.png`;
  async function shareImage() {
    const cv = $('shareCanvas'); await drawShare(cv);
    const blob = await canvasBlob(cv); if (!blob) return A.toast(T('Não deu pra gerar a imagem'));
    const file = new File([blob], fileName(), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: T('Quantos becks você já enrolou?'), text: T('Conta os seus também 🌿') + ` https://${APP_HOST}/` }); markShared(); }
      catch (e) { if (e && e.name !== 'AbortError') downloadImage(blob); }
    } else downloadImage(blob);
  }
  async function downloadImage(blob) {
    if (!blob) { const cv = $('shareCanvas'); await drawShare(cv); blob = await canvasBlob(cv); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = fileName(); a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    A.toast(T('Imagem salva')); markShared();
  }

  // ---------- liga tudo ----------
  let visible = false;
  function renderAll() {
    const ended = reconcileBreak();
    if (ended !== null) A.toast(T('Pausa encerrada: {t}', { t: fmtDays(ended) }));
    renderHomeBreak(); renderBreak(); renderGoal(); renderBadges(); check();
    if (visible && $('shareCanvas')) drawShare($('shareCanvas'));
  }
  setupGoal(); renderShareKinds();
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

  // o mascote e as cores mudam com o tema do contador: refaz a imagem e o cartão
  function themeChanged() { mascotPromise = null; const cv = $('shareCanvas'); if (cv) drawShare(cv); }
  return { okToAdd, award, check, fmtDays, themeChanged };
})();
