(() => {
  const KEY = 'quantos-becks-v1';
  if (location.hostname.endsWith('netlify.app')) document.body.classList.add('nf');
  const DAY = 86400000;
  const L = I18N.locale;
  I18N.applyDom();
  document.title = T('Quantos becks você já enrolou?');
  document.documentElement.lang = L;
  // A loja só aparece no site em português: fica fora do app da Play Store (TWA) por causa das regras da loja.
  try { if (document.referrer.startsWith('android-app://')) sessionStorage.setItem('twa', '1'); } catch {}
  let twa = false; try { twa = sessionStorage.getItem('twa') === '1'; } catch {}
  if (twa || I18N.lang !== 'pt') document.body.classList.add('no-shop');
  let C = window.CONTENT, theme = null;   // theme: tema do contador ativo (null = beck)
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // sempre um objeto novo (nada compartilhado entre o estado e os valores padrão)
  const fresh = () => ({ entries: [], phases: [], cfg: { grams: 0.4, price: 15, volume: 0.8, goal: 0, goalSince: 0 }, quizBest: 0,
    badges: {}, tbreak: null, breaks: [], flags: {}, visits: [], trk: { active: 'beck', on: [], custom: {}, data: {} } });
  const load = (data) => {
    const d = fresh(), st = Object.assign(d, data || {});
    st.cfg = Object.assign(fresh().cfg, (data && data.cfg) || {});
    for (const k of ['badges', 'flags']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
    for (const k of ['entries', 'phases', 'breaks', 'visits']) if (!Array.isArray(st[k])) st[k] = [];
    const t = st.trk = Object.assign(fresh().trk, (data && data.trk) || {});
    if (!Array.isArray(t.on)) t.on = [];
    for (const k of ['custom', 'data']) if (!t[k] || typeof t[k] !== 'object') t[k] = {};
    return st;
  };
  let state;
  try { state = load(JSON.parse(localStorage.getItem(KEY))); }
  catch { state = load(null); }
  const renderHooks = [];

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1600);
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast(T('Não foi possível salvar neste navegador')); } };
  const sorted = () => state.entries.slice().sort((a, b) => a - b);
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const fmtNum = (n) => Math.round(n).toLocaleString(L);
  const CUR = { pt: 'R$', en: '$', es: '$' };
  const cur = () => (state.cfg.cur || '').trim() || CUR[I18N.lang] || 'R$';
  const fmtMoney = (n) => cur() + ' ' + n.toLocaleString(L, { maximumFractionDigits: 0 });
  const fmtTime = (t) => new Date(t).toLocaleTimeString(L, { hour: '2-digit', minute: '2-digit' });

  // ---------- contadores (beck + outros) ----------
  // Os dados do contador ativo ficam no topo do estado (entries, tbreak, breaks e parte do cfg);
  // os outros ficam guardados em state.trk.data até serem escolhidos.
  const PRESETS = {
    cigarro: { e: '🚬', n: () => T('Cigarro'), one: () => T('cigarro'), many: () => T('cigarros'), price: 1, smoke: true },
    vape: { e: '💨', n: () => T('Vape'), one: () => T('sessão de vape'), many: () => T('sessões de vape'), price: 2, smoke: true },
    bebida: { e: '🍺', n: () => T('Bebida'), one: () => T('dose'), many: () => T('doses'), price: 8 },
    cafe: { e: '☕', n: () => T('Café'), one: () => T('café'), many: () => T('cafés'), price: 5 },
  };
  const SWAP = ['entries', 'tbreak', 'breaks'], SWAPC = ['grams', 'price', 'goal', 'goalSince'];
  function trkInfo(id = state.trk.active) {
    if (id === 'beck') return { id, e: '🌿', n: T('Beck'), one: T('beck'), many: T('becks'), smoke: true, beck: true };
    const p = PRESETS[id];
    if (p) return { id, e: p.e, n: p.n(), one: p.one(), many: p.many(), smoke: !!p.smoke };
    const c = state.trk.custom[id] || { e: '⭐', n: '?' };
    return { id, e: c.e || '⭐', n: c.n, one: c.n.toLowerCase(), many: c.n.toLowerCase(), smoke: false };
  }
  const trkIds = () => ['beck', ...state.trk.on.filter((id) => PRESETS[id] || state.trk.custom[id])];
  function switchTrk(id) {
    const t = state.trk; if (id === t.active) return;
    const d = { cfg: {} };
    SWAP.forEach((k) => { d[k] = state[k]; }); SWAPC.forEach((k) => { d.cfg[k] = state.cfg[k]; });
    t.data[t.active] = d;
    const n = t.data[id] || { entries: [], tbreak: null, breaks: [], cfg: { grams: 1, price: (PRESETS[id] || {}).price || 0, goal: 0, goalSince: 0 } };
    state.entries = n.entries || []; state.tbreak = n.tbreak || null; state.breaks = n.breaks || [];
    SWAPC.forEach((k) => { state.cfg[k] = (n.cfg || {})[k] ?? (k === 'grams' ? 1 : 0); });
    delete t.data[id]; t.active = id;
    if (id !== 'beck') state.cfg.grams = 1;   // nos outros contadores o gasto é unidades × preço
    save(); syncTrk(); render();
  }
  function syncTrk() {
    if (!trkIds().includes(state.trk.active)) { switchTrk('beck'); return; }   // contador escondido: volta pro beck
    const info = trkInfo(), ids = trkIds();
    document.body.classList.toggle('trk-other', !info.beck);
    const chips = $('trkChips');
    chips.hidden = ids.length < 2;
    chips.innerHTML = ids.map((id) => { const i = trkInfo(id); return `<button data-trk="${id}" class="${id === info.id ? 'on' : ''}">${esc(i.e)} ${esc(i.n)}</button>`; }).join('');
    chips.querySelectorAll('button').forEach((b) => b.onclick = () => switchTrk(b.dataset.trk));
    $('trkTag').textContent = ids.length > 1 ? `· ${info.e} ${info.n}` : '';
    applyTheme(info);
    $('cfgGrams').value = state.cfg.grams; $('cfgPrice').value = state.cfg.price; $('cfgUnit').value = state.cfg.price;
    $('trkList').innerHTML = [...Object.keys(PRESETS), ...Object.keys(state.trk.custom)].map((id) => {
      const i = trkInfo(id), has = state.trk.data[id] && (state.trk.data[id].entries || []).length;
      return `<label class="check"><input type="checkbox" data-on="${id}" ${state.trk.on.includes(id) ? 'checked' : ''}><span>${esc(i.e)} ${esc(i.n)}${has ? ` <small>(${has})</small>` : ''}</span>${PRESETS[id] ? '' : `<button type="button" class="del" data-del="${id}" aria-label="${esc(T('Apagar'))}">🗑</button>`}</label>`;
    }).join('');
    $('trkList').querySelectorAll('[data-on]').forEach((c) => c.onchange = () => {
      const id = c.dataset.on, on = state.trk.on;
      if (c.checked) { if (!on.includes(id)) on.push(id); } else state.trk.on = on.filter((x) => x !== id);
      save(); syncTrk();
    });
    $('trkList').querySelectorAll('[data-del]').forEach((b) => b.onclick = (ev) => {
      ev.preventDefault();
      const id = b.dataset.del, i = trkInfo(id);
      if (!confirm(T('Apagar o contador "{n}" e todos os registros dele?', { n: i.n }))) return;
      if (state.trk.active === id) switchTrk('beck');
      delete state.trk.custom[id]; delete state.trk.data[id]; state.trk.on = state.trk.on.filter((x) => x !== id);
      save(); syncTrk();
    });
  }
  $('trkForm').onsubmit = (ev) => {
    ev.preventDefault();
    const n = $('trkName').value.trim().slice(0, 20); if (!n) return;
    const id = 'c' + Date.now().toString(36);
    state.trk.custom[id] = { n, e: [...($('trkEmoji').value.trim() || '⭐')].slice(0, 2).join('') };
    state.trk.on.push(id); $('trkName').value = ''; $('trkEmoji').value = '';
    save(); syncTrk(); switchTrk(id); toast(T('Contador "{n}" criado', { n }));
  };

  // ---------- mascote ----------
  (function drawLeaf() {
    const angles = [-80, -54, -27, 0, 27, 54, 80], lens = [30, 44, 56, 66, 56, 44, 30];
    $('leaf').innerHTML = angles.map((a, i) => {
      const L = lens[i], w = L * 0.2;
      return `<g transform="translate(100 88) rotate(${a})">
        <path d="M0 0 Q${w} ${-L * 0.5} 0 ${-L} Q${-w} ${-L * 0.5} 0 0Z" fill="url(#gl)" stroke="#0a7a40" stroke-width="2"/>
        <path d="M0 -4 L0 ${-L + 6}" stroke="#0a7a40" stroke-width="1.2" opacity=".6"/></g>`;
    }).join('') + '<path d="M100 88 L100 100" stroke="#0a7a40" stroke-width="4" stroke-linecap="round"/>';
  })();
  const LEAF = $('leaf').innerHTML, HEAD0 = [...document.querySelectorAll('#gh stop')].map((x) => x.getAttribute('stop-color')).concat($('mHead').getAttribute('stroke'));
  const mascotName = () => theme ? theme.mascot : 'Brisinha';

  let factIdx = Math.floor(Math.random() * C.facts.length);
  function say(html) {
    const b = $('bubble'); b.innerHTML = html;
    b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  }
  function sayFact() {
    factIdx = (factIdx + 1) % C.facts.length;
    const f = C.facts[factIdx];
    say(`<b>${f.icon} ${esc(f.tag)}</b>${esc(f.text)}`);
  }
  function jump() {
    const h = $('hero'); h.classList.remove('jump'); void h.offsetWidth; h.classList.add('jump');
    setTimeout(() => h.classList.remove('jump'), 650);
  }
  $('mascot').onclick = () => { jump(); sayFact(); restartFacts(); };
  let factTimer;
  const restartFacts = () => { clearInterval(factTimer); factTimer = setInterval(sayFact, 14000); };

  // ---------- registro ----------
  function add(ts = Date.now()) {
    state.entries.push(ts); save(); render();
    if (navigator.vibrate) navigator.vibrate(30);
    const r = $('ring'); r.classList.remove('hit'); void r.offsetWidth; r.classList.add('hit');
    jump(); say(`<b>${theme ? T('{m} diz', { m: theme.mascot }) : T('Brisinha diz')}</b>${esc(pick(C.phrases))}`); restartFacts();
  }
  $('add').onclick = async () => {
    if (window.Metas && !Metas.okToAdd()) return;
    const ts = Date.now(); add(ts); toast(T('+1 registrado'));
    if (window.Cloud && state.trk.active === 'beck') {
      const r = await Cloud.onLocalAdd(ts);
      if (r.ok) toast(T('+1 registrado · no ranking ✓'));
      else if (!r.skipped) toast(T('Contou aqui, mas não no ranking: ') + r.msg);
    }
  };
  $('undo').onclick = () => {
    if (!state.entries.length) return toast(T('Nada pra desfazer'));
    const s = sorted(); const last = s[s.length - 1];
    state.entries.splice(state.entries.indexOf(last), 1); save(); render(); toast(T('Último removido'));
    if (window.Cloud && state.trk.active === 'beck') Cloud.onLocalUndo(last);
  };
  $('addPast').onclick = () => {
    const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    const v = prompt(T('Data e hora (AAAA-MM-DD HH:MM):'), now.toISOString().slice(0, 16).replace('T', ' '));
    if (!v) return;
    const t = new Date(v.trim().replace(' ', 'T')).getTime();
    if (isNaN(t)) return toast(T('Data inválida'));
    if (window.Metas && t >= Date.now() - 60000 && !Metas.okToAdd()) return;
    add(t); toast(T('Registrado'));
  };

  // ---------- estatísticas ----------
  function renderStats() {
    const e = state.entries, d0 = startOfDay(Date.now()), nd = new Date();
    const count = (from) => e.filter((t) => t >= from).length;
    $('today').textContent = count(d0);
    $('s-week').textContent = count(d0 - 6 * DAY);
    $('s-month').textContent = count(new Date(nd.getFullYear(), nd.getMonth(), 1).getTime());
    $('s-year').textContent = count(new Date(nd.getFullYear(), 0, 1).getTime());
    $('s-avg').textContent = (count(d0 - 29 * DAY) / 30).toLocaleString(L, { maximumFractionDigits: 1 });
    $('s-life').textContent = fmtNum(e.length);
    const g = e.length * (+state.cfg.grams || 0);
    $('s-grams').textContent = g.toLocaleString(L, { maximumFractionDigits: 1 }) + ' g';
    $('s-money').textContent = fmtMoney(g * (+state.cfg.price || 0));
    const s = sorted();
    if (s.length) {
      const last = s[s.length - 1], days = Math.round((d0 - startOfDay(last)) / DAY);
      $('s-streak').textContent = Math.max(0, days - 1);
      $('s-last').textContent = days === 0 ? T('hoje {t}', { t: fmtTime(last) }) : days === 1 ? T('ontem') : T('há {n} dias', { n: days });
    } else { $('s-streak').textContent = '—'; $('s-last').textContent = '—'; }
  }

  // ---------- gráficos ----------
  let range = 'days';
  document.querySelectorAll('[data-range]').forEach((b) => b.onclick = () => {
    range = b.dataset.range;
    document.querySelectorAll('[data-range]').forEach((x) => x.classList.toggle('on', x === b));
    renderCharts();
  });
  function bars(el, items) {
    const max = Math.max(1, ...items.map((i) => i.v));
    el.innerHTML = items.map((i) => `
      <div class="bar" title="${i.l}: ${i.v}"><div class="v">${i.v || ''}</div>
        <div class="fill" style="height:${(i.v / max) * 100}%"></div><div class="lbl">${i.l}</div></div>`).join('');
  }
  function renderCharts() {
    const e = state.entries, items = [], nd = new Date(), between = (a, b) => e.filter((t) => t >= a && t < b).length;
    if (range === 'days') {
      const d0 = startOfDay(Date.now());
      for (let i = 13; i >= 0; i--) { const a = d0 - i * DAY; items.push({ l: new Date(a).getDate() + '', v: between(a, a + DAY) }); }
    } else if (range === 'weeks') {
      const d = new Date(startOfDay(Date.now())), w0 = d.getTime() - ((d.getDay() + 6) % 7) * DAY;
      for (let i = 11; i >= 0; i--) { const a = w0 - i * 7 * DAY, da = new Date(a); items.push({ l: `${da.getDate()}/${da.getMonth() + 1}`, v: between(a, a + 7 * DAY) }); }
    } else {
      for (let i = 11; i >= 0; i--) {
        const a = new Date(nd.getFullYear(), nd.getMonth() - i, 1), b = new Date(a.getFullYear(), a.getMonth() + 1, 1);
        items.push({ l: a.toLocaleDateString(L, { month: 'short' }).replace('.', ''), v: between(a.getTime(), b.getTime()) });
      }
    }
    bars($('chart'), items);
    const dowNames = [1, 2, 3, 4, 5, 6, 7].map((i) => new Date(2024, 0, i).toLocaleDateString(L, { weekday: 'short' }).replace('.', '')), dow = Array(7).fill(0);
    e.forEach((t) => dow[(new Date(t).getDay() + 6) % 7]++);
    bars($('chartDow'), dow.map((v, i) => ({ l: dowNames[i], v })));
    const hr = Array(8).fill(0); e.forEach((t) => hr[Math.floor(new Date(t).getHours() / 3)]++);
    bars($('chartHour'), hr.map((v, i) => ({ l: `${i * 3}h`, v })));
  }

  // ---------- histórico ----------
  function renderHist() {
    const s = sorted().reverse(), box = $('hist');
    if (!s.length) { box.innerHTML = `<div class="empty">${T('Nenhum registro ainda.')}</div>`; return; }
    let html = '', cur = '';
    s.slice(0, 300).forEach((t) => {
      const day = new Date(t).toLocaleDateString(L, { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' });
      if (day !== cur) { if (cur) html += '</ul>'; html += `<div class="day-h">${day}</div><ul class="list">`; cur = day; }
      html += `<li><span>${esc(trkInfo().e)} ${fmtTime(t)}</span><button class="btn small danger" data-t="${t}">${T('apagar')}</button></li>`;
    });
    html += '</ul>';
    if (s.length > 300) html += `<p class="muted">${T('Mostrando os 300 mais recentes de {n}.', { n: s.length })}</p>`;
    box.innerHTML = html;
    box.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => {
      const i = state.entries.indexOf(+b.dataset.t); if (i < 0) return;
      state.entries.splice(i, 1); save(); render(); toast(T('Apagado'));
      if (window.Cloud) Cloud.onLocalUndo(+b.dataset.t);
    });
  }

  // ---------- aprender ----------
  const levelName = { forte: T('evidência forte'), moderada: T('evidência moderada'), estudo: T('em estudo') };
  function renderLearn() {
  $('factsList').innerHTML = C.facts.map((f) => `
    <div class="fact"><div class="ic">${f.icon}</div><div><div class="tag">${esc(f.tag)}</div><p>${esc(f.text)}</p></div></div>`).join('');
  $('medList').innerHTML = C.medical.map((m) => `
    <div class="fact"><div class="ic">${m.icon}</div><div><h3>${esc(m.title)}<span class="badge ${m.level}">${levelName[m.level]}</span></h3><p>${esc(m.text)}</p></div></div>`).join('');
  $('careList').innerHTML = C.care.map((c) => `<li>${esc(c)}</li>`).join('');
  $('tips').innerHTML = C.tips.map((t) => `<li>${esc(t)}</li>`).join('');
  }

  document.querySelectorAll('#learnTabs button').forEach((b) => b.onclick = () => {
    document.querySelectorAll('#learnTabs button').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('.l-pane').forEach((p) => p.hidden = p.id !== 'l-' + b.dataset.l);
  });

  // quiz
  let qz;
  function startQuiz() {
    const order = C.quiz.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 8);
    qz = { order, i: 0, score: 0, answered: false };
    renderQuiz();
  }
  function renderQuiz() {
    const box = $('quiz');
    if (qz.i >= qz.order.length) {
      const qk = theme ? 'qb_' + theme.id : null, total = qz.order.length, best = Math.max((qk ? state.flags[qk] : state.quizBest) || 0, qz.score);
      if (qk) state.flags[qk] = best; else state.quizBest = best;
      save();
      const msg = qz.score === total ? (theme ? theme.master : T('Mestre da erva! 🏆')) : qz.score >= total * 0.6 ? (theme ? T('Mandou bem! 💪') : T('Mandou bem! 🌿')) : T('Bora estudar a linha do tempo 📜');
      box.innerHTML = `<div class="final"><h2>${T('Resultado')}</h2><div class="score">${qz.score}/${total}</div>
        <p>${msg}</p><p class="muted">${T('Seu recorde: {b}/{t}', { b: best, t: total })}</p>
        <button class="btn primary" id="qAgain">${T('Jogar de novo')}</button></div>`;
      $('qAgain').onclick = startQuiz;
      return;
    }
    const q = C.quiz[qz.order[qz.i]];
    box.innerHTML = `
      <div class="quiz-top"><span>${T('Pergunta {i} de {n}', { i: qz.i + 1, n: qz.order.length })}</span><span>${T('Acertos:')} <b>${qz.score}</b></span></div>
      <div class="progress"><i style="width:${(qz.i / qz.order.length) * 100}%"></i></div>
      <p class="q">${esc(q.q)}</p>
      ${q.options.map((o, k) => `<button class="btn opt" data-k="${k}">${esc(o)}</button>`).join('')}
      <div id="qWhy"></div>`;
    box.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
      if (qz.answered) return; qz.answered = true;
      const k = +b.dataset.k, ok = k === q.a;
      if (ok) qz.score++;
      box.querySelectorAll('.opt').forEach((x) => { const xk = +x.dataset.k; if (xk === q.a) x.classList.add('right'); else if (xk === k) x.classList.add('wrong'); });
      $('qWhy').innerHTML = `<div class="why">${ok ? T('✅ Isso aí!') : T('❌ Quase!')} ${esc(q.why)}</div>
        <button class="btn primary" id="qNext">${qz.i + 1 < qz.order.length ? T('Próxima →') : T('Ver resultado')}</button>`;
      $('qNext').onclick = () => { qz.i++; qz.answered = false; renderQuiz(); };
      if (navigator.vibrate) navigator.vibrate(ok ? 30 : [40, 60, 40]);
    });
  }

  // tutorial animado
  let tutI = 0, tutAuto = null;
  const TUT_MS = 6000;
  function tutDone() { if (!theme && !state.flags.tutDone) { state.flags.tutDone = true; save(); window.Metas && Metas.check(); } }
  function stopAuto() { clearTimeout(tutAuto); tutAuto = null; }
  function renderTut() {
    const s = C.steps[tutI], n = C.steps.length, scene = theme ? null : (window.TUT_SCENES || [])[tutI];
    if (tutI === n - 1) tutDone();
    $('tut').innerHTML = `
      <div class="num">${T('Passo {i} de {n}', { i: tutI + 1, n })}</div>
      ${scene ? `<div class="scene">${scene}</div>` : `<div class="em">${s.emoji}</div>`}
      ${tutAuto ? '<div class="tbar"><i class="go"></i></div>' : ''}
      <h3>${s.emoji} ${esc(s.title)}</h3><p>${esc(s.text)}</p>
      <div class="dots">${C.steps.map((_, i) => `<i class="${i === tutI ? 'on' : ''}" data-i="${i}"></i>`).join('')}</div>
      <div class="row">
        <button class="btn" id="tPrev" ${tutI === 0 ? 'disabled style="opacity:.4"' : ''}>${T('← Voltar')}</button>
        <button class="btn ${tutAuto ? '' : 'primary'}" id="tPlay">${tutAuto ? T('⏸ Pausar') : T('▶ Assistir')}</button>
        <button class="btn primary" id="tNext">${tutI < n - 1 ? T('Próximo →') : T('Recomeçar ↺')}</button>
      </div>
      <a class="btn small vids" href="https://www.youtube.com/results?search_query=${encodeURIComponent(theme ? theme.yt : T('como bolar um baseado passo a passo'))}" target="_blank" rel="noopener">${T('🎬 Ver vídeos no YouTube')}</a>`;
    $('tPrev').onclick = () => { stopAuto(); if (tutI > 0) { tutI--; renderTut(); } };
    $('tNext').onclick = () => { stopAuto(); tutI = tutI < n - 1 ? tutI + 1 : 0; renderTut(); };
    $('tPlay').onclick = () => {
      if (tutAuto) { stopAuto(); renderTut(); return; }
      if (tutI === n - 1) tutI = 0;
      tutAuto = true; renderTut();
    };
    $('tut').querySelectorAll('.dots i').forEach((d) => d.onclick = () => { stopAuto(); tutI = +d.dataset.i; renderTut(); });
    if (tutAuto) {
      clearTimeout(tutAuto);
      tutAuto = setTimeout(() => { if (tutI < n - 1) { tutI++; renderTut(); } else { stopAuto(); renderTut(); } }, TUT_MS);
    }
  }

  // ---------- tema do contador ativo ----------
  // Beck usa o conteúdo original; os outros contadores têm cores, mascote e textos próprios (temas/).
  const SHOP = {
    beck: ['loja/', '🛒', T('Kits e acessórios'), T('Sedas, piteiras, dichavadores e bandejas')],
    cafe: ['loja/?tema=cafe', '☕', T('Cafeteiras e acessórios'), T('Moedores, prensas, cafés especiais e descafeinado')],
    bebida: ['loja/?tema=bebida', '🍹', T('Pra beber com moderação'), T('Bafômetro, dosadores, cerveja sem álcool e drinks sem álcool')],
  };
  let themeKey = '';
  function applyTheme(info) {
    const id = info.beck ? 'beck' : window.TEMAS && TEMAS.ids.includes(info.id) ? info.id : 'geral';
    const key = id + '|' + info.e + '|' + info.n;
    if (key === themeKey) return;
    themeKey = key;
    theme = id === 'beck' ? null : TEMAS.get(id);
    C = theme || window.CONTENT;
    document.body.className = document.body.className.replace(/\btheme-\S+/g, '').trim();
    if (theme) document.body.classList.add('theme-' + id);
    // mascote
    const head = theme ? theme.head : HEAD0;
    document.querySelectorAll('#gh stop').forEach((x, i) => x.setAttribute('stop-color', head[i]));
    $('mHead').setAttribute('stroke', head[3]);
    $('leaf').innerHTML = theme ? theme.top : LEAF;
    $('mascot').setAttribute('aria-label', theme ? T('{m}, toque para outra curiosidade', { m: theme.mascot }) : T('Brisinha, toque para outra curiosidade'));
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = theme ? theme.theme : '#1d0740';
    // título
    let [t1, t2] = theme ? theme.title : [T('Quantos becks'), T('você já enrolou?')];
    if (id === 'geral') t2 = `${info.e} ${info.n}`;
    $('appTitle').innerHTML = `${esc(t1)} <span>${esc(t2)}</span>`;
    document.title = theme ? `${t1} ${t2}`.trim() : T('Quantos becks você já enrolou?');
    // aprender
    $('tabMed').textContent = theme ? T('🩺 Saúde') : T('💊 Medicinal');
    $('tabRoll').textContent = theme ? T('📉 Diminuir') : T('🌀 Como bolar');
    $('hFacts').textContent = T('Linha do tempo');
    $('hMed').textContent = theme ? T('Efeitos na saúde') : T('Usos medicinais');
    $('hCare').textContent = theme ? T('⚠️ Fique de olho') : T('⚠️ Use com consciência');
    renderLearn(); startQuiz();
    tutI = 0; stopAuto(); renderTut();
    // loja: só beck, café e bebida
    const sh = SHOP[id], a = $('shopLink');
    a.style.display = sh ? '' : 'none';
    if (sh) { a.href = sh[0]; a.innerHTML = `${sh[1]} <span><b>${esc(sh[2])}</b>${esc(sh[3])}</span> →`; }
    // curiosidades do mascote
    factIdx = Math.floor(Math.random() * C.facts.length);
    sayFact(); restartFacts();
    window.Metas && Metas.themeChanged && Metas.themeChanged();
  }

  // ---------- rádio ----------
  const R = window.Radio;
  let lastVol = +state.cfg.volume || 0.8;
  function setVol(v) {
    v = Math.max(0, Math.min(1, +v)); state.cfg.volume = v; if (v > 0) lastVol = v;
    R.setVolume(v); save();
    $('vol').value = v; $('pVolRange').value = v; $('pVolPct').textContent = Math.round(v * 100) + '%';
    $('pVol').textContent = v === 0 ? '🔇' : v < 0.4 ? '🔈' : v < 0.75 ? '🔉' : '🔊';
    $('pMute').textContent = v === 0 ? '🔊' : '🔇';
  }
  setVol(state.cfg.volume);
  $('vol').oninput = (ev) => setVol(ev.target.value);
  $('pVolRange').oninput = (ev) => setVol(ev.target.value);
  $('pMute').onclick = () => setVol(state.cfg.volume > 0 ? 0 : lastVol);
  $('pVol').onclick = (ev) => { ev.stopPropagation(); $('volPop').hidden = !$('volPop').hidden; };
  document.addEventListener('click', (ev) => { if (!$('volPop').hidden && !ev.target.closest('#volPop, #pVol')) $('volPop').hidden = true; });
  $('pPlay').onclick = () => R.toggle();
  $('pNext').onclick = () => R.next();
  R.onChange((st) => {
    $('player').classList.toggle('on', st.playing);
    $('pPlay').textContent = st.playing ? '⏸' : '▶';
    $('pPlay').setAttribute('aria-label', st.playing ? T('Pausar') : T('Tocar'));
    if (st.track) $('trackName').textContent = `${st.track} · ${st.artist}`;
    $('hero').classList.toggle('dancing', st.playing);
    document.documentElement.style.setProperty('--beat', st.playing ? (60 / st.bpm).toFixed(3) + 's' : '1.6s');
  });

  // ---------- ajustes ----------
  $('cfgGrams').value = state.cfg.grams; $('cfgPrice').value = state.cfg.price;
  $('cfgCur').value = state.cfg.cur || ''; $('cfgCur').placeholder = CUR[I18N.lang] || 'R$';
  $('cfgCur').oninput = (ev) => { state.cfg.cur = ev.target.value.slice(0, 4); save(); render(); };
  $('cfgLang').innerHTML = Object.entries(I18N.LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('cfgLang').value = I18N.lang; $('cfgLang').onchange = (ev) => I18N.setLang(ev.target.value);
  $('cfgGrams').oninput = (ev) => { state.cfg.grams = ev.target.value; save(); renderStats(); };
  $('cfgPrice').oninput = (ev) => { state.cfg.price = ev.target.value; save(); renderStats(); };
  $('cfgUnit').oninput = (ev) => { state.cfg.price = ev.target.value; save(); renderStats(); };
  $('exp').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `quantos-becks-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('impBtn').onclick = () => $('imp').click();
  $('imp').onchange = async (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.entries)) throw 0;
      if (!confirm(T('Importar {n} registros? Isso substitui os dados atuais.', { n: data.entries.length }))) return;
      state = load(data);
      save(); syncTrk(); render(); toast(T('Importado'));
    } catch { toast(T('Arquivo inválido')); }
    ev.target.value = '';
  };
  $('wipe').onclick = () => {
    if (!confirm(T('Apagar TODOS os registros? Não dá pra desfazer.'))) return;
    state = load(null); save();
    syncTrk(); render(); toast(T('Tudo apagado'));
  };

  // ---------- navegação ----------
  function showView(name) {
    document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('on', x.dataset.v === name));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'v-' + name));
    render(); scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('viewchange', { detail: name }));
  }
  window.showView = showView;
  window.appToast = toast;
  document.querySelectorAll('nav button').forEach((b) => b.onclick = () => showView(b.dataset.v));

  function render() {
    renderStats(); renderCharts(); renderHist();
    renderHooks.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  }
  window.App = {
    get state() { return state; }, save, toast, render, esc, fmtNum, fmtMoney, sorted, startOfDay, DAY, trkInfo,
    theme: () => theme, mascotName,
    isBeck: () => state.trk.active === 'beck',
    onRender: (f) => { renderHooks.push(f); try { f(); } catch (e) { console.error(e); } },
  };
  syncTrk(); render();
  { const v = new URLSearchParams(location.search).get('view'); if (v && document.getElementById('v-' + v)) showView(v); }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
