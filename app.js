(() => {
  const KEY = 'quantos-becks-v1';
  if (location.hostname.endsWith('netlify.app')) document.body.classList.add('nf');
  const DAY = 86400000;
  const C = window.CONTENT;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // sempre um objeto novo (nada compartilhado entre o estado e os valores padrão)
  const fresh = () => ({ entries: [], phases: [], cfg: { grams: 0.4, price: 15, volume: 0.8, goal: 0, goalSince: 0 }, quizBest: 0,
    badges: {}, tbreak: null, breaks: [], flags: {} });
  const load = (data) => {
    const d = fresh(), st = Object.assign(d, data || {});
    st.cfg = Object.assign(fresh().cfg, (data && data.cfg) || {});
    for (const k of ['badges', 'flags']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
    for (const k of ['entries', 'phases', 'breaks']) if (!Array.isArray(st[k])) st[k] = [];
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
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Não foi possível salvar neste navegador'); } };
  const sorted = () => state.entries.slice().sort((a, b) => a - b);
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const fmtNum = (n) => Math.round(n).toLocaleString('pt-BR');
  const fmtMoney = (n) => 'R$ ' + n.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const fmtTime = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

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
  sayFact(); restartFacts();

  // ---------- registro ----------
  function add(ts = Date.now()) {
    state.entries.push(ts); save(); render();
    if (navigator.vibrate) navigator.vibrate(30);
    const r = $('ring'); r.classList.remove('hit'); void r.offsetWidth; r.classList.add('hit');
    jump(); say(`<b>Brisinha diz</b>${esc(pick(C.phrases))}`); restartFacts();
  }
  $('add').onclick = async () => {
    if (window.Metas && !Metas.okToAdd()) return;
    const ts = Date.now(); add(ts); toast('+1 registrado');
    if (window.Cloud) {
      const r = await Cloud.onLocalAdd(ts);
      if (r.ok) toast('+1 registrado · no ranking ✓');
      else if (!r.skipped) toast('Contou aqui, mas não no ranking: ' + r.msg);
    }
  };
  $('undo').onclick = () => {
    if (!state.entries.length) return toast('Nada pra desfazer');
    const s = sorted(); const last = s[s.length - 1];
    state.entries.splice(state.entries.indexOf(last), 1); save(); render(); toast('Último removido');
    if (window.Cloud) Cloud.onLocalUndo(last);
  };
  $('addPast').onclick = () => {
    const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    const v = prompt('Data e hora (AAAA-MM-DD HH:MM):', now.toISOString().slice(0, 16).replace('T', ' '));
    if (!v) return;
    const t = new Date(v.trim().replace(' ', 'T')).getTime();
    if (isNaN(t)) return toast('Data inválida');
    if (window.Metas && t >= Date.now() - 60000 && !Metas.okToAdd()) return;
    add(t); toast('Registrado');
  };

  // ---------- passado ----------
  const phaseTotal = (p) => ((+p.years || 0) * 12 + (+p.months || 0)) * (52.1775 / 12) * (+p.perWeek || 0);
  const pastTotal = () => state.phases.reduce((s, p) => s + phaseTotal(p), 0);

  function renderPhases() {
    const box = $('phases'); box.innerHTML = '';
    if (!state.phases.length) box.innerHTML = '<div class="empty">Nenhuma fase ainda.</div>';
    state.phases.forEach((p, i) => {
      const el = document.createElement('div'); el.className = 'phase';
      el.innerHTML = `
        <div class="top"><input data-k="name" placeholder="Nome da fase (ex: faculdade)" value="${esc(p.name || '')}">
          <button class="btn small danger" data-del>✕</button></div>
        <div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
          <div><label>Anos</label><input type="number" min="0" data-k="years" value="${esc(p.years ?? '')}"></div>
          <div><label>Meses</label><input type="number" min="0" data-k="months" value="${esc(p.months ?? '')}"></div>
          <div><label>Por semana</label><input type="number" min="0" step="0.5" data-k="perWeek" value="${esc(p.perWeek ?? '')}"></div>
        </div>
        <div class="res">≈ ${fmtNum(phaseTotal(p))} baseados</div>`;
      el.querySelectorAll('input').forEach((inp) => inp.oninput = () => {
        p[inp.dataset.k] = inp.value; save();
        el.querySelector('.res').textContent = `≈ ${fmtNum(phaseTotal(p))} baseados`;
        $('pastTotal').textContent = fmtNum(pastTotal()); renderStats();
      });
      el.querySelector('[data-del]').onclick = () => {
        if (!confirm('Remover esta fase?')) return;
        state.phases.splice(i, 1); save(); render();
      };
      box.appendChild(el);
    });
    $('pastTotal').textContent = fmtNum(pastTotal());
  }
  $('addPhase').onclick = () => { state.phases.push({ name: '', years: '', months: '', perWeek: '' }); save(); renderPhases(); };

  // ---------- estatísticas ----------
  function renderStats() {
    const e = state.entries, d0 = startOfDay(Date.now()), nd = new Date();
    const count = (from) => e.filter((t) => t >= from).length;
    $('today').textContent = count(d0);
    $('s-week').textContent = count(d0 - 6 * DAY);
    $('s-month').textContent = count(new Date(nd.getFullYear(), nd.getMonth(), 1).getTime());
    $('s-year').textContent = count(new Date(nd.getFullYear(), 0, 1).getTime());
    $('s-avg').textContent = (count(d0 - 29 * DAY) / 30).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    $('s-life').textContent = fmtNum(e.length + pastTotal());
    const g = e.length * (+state.cfg.grams || 0);
    $('s-grams').textContent = g.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' g';
    $('s-money').textContent = fmtMoney(g * (+state.cfg.price || 0));
    const s = sorted();
    if (s.length) {
      const last = s[s.length - 1], days = Math.round((d0 - startOfDay(last)) / DAY);
      $('s-streak').textContent = Math.max(0, days - 1);
      $('s-last').textContent = days === 0 ? 'hoje ' + fmtTime(last) : days === 1 ? 'ontem' : `há ${days} dias`;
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
        items.push({ l: a.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), v: between(a.getTime(), b.getTime()) });
      }
    }
    bars($('chart'), items);
    const dowNames = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], dow = Array(7).fill(0);
    e.forEach((t) => dow[(new Date(t).getDay() + 6) % 7]++);
    bars($('chartDow'), dow.map((v, i) => ({ l: dowNames[i], v })));
    const hr = Array(8).fill(0); e.forEach((t) => hr[Math.floor(new Date(t).getHours() / 3)]++);
    bars($('chartHour'), hr.map((v, i) => ({ l: `${i * 3}h`, v })));
  }

  // ---------- histórico ----------
  function renderHist() {
    const s = sorted().reverse(), box = $('hist');
    if (!s.length) { box.innerHTML = '<div class="empty">Nenhum registro ainda.</div>'; return; }
    let html = '', cur = '';
    s.slice(0, 300).forEach((t) => {
      const day = new Date(t).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' });
      if (day !== cur) { if (cur) html += '</ul>'; html += `<div class="day-h">${day}</div><ul class="list">`; cur = day; }
      html += `<li><span>🌿 ${fmtTime(t)}</span><button class="btn small danger" data-t="${t}">apagar</button></li>`;
    });
    html += '</ul>';
    if (s.length > 300) html += `<p class="muted">Mostrando os 300 mais recentes de ${s.length}.</p>`;
    box.innerHTML = html;
    box.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => {
      const i = state.entries.indexOf(+b.dataset.t); if (i < 0) return;
      state.entries.splice(i, 1); save(); render(); toast('Apagado');
      if (window.Cloud) Cloud.onLocalUndo(+b.dataset.t);
    });
  }

  // ---------- aprender ----------
  $('factsList').innerHTML = C.facts.map((f) => `
    <div class="fact"><div class="ic">${f.icon}</div><div><div class="tag">${esc(f.tag)}</div><p>${esc(f.text)}</p></div></div>`).join('');
  const levelName = { forte: 'evidência forte', moderada: 'evidência moderada', estudo: 'em estudo' };
  $('medList').innerHTML = C.medical.map((m) => `
    <div class="fact"><div class="ic">${m.icon}</div><div><h3>${esc(m.title)}<span class="badge ${m.level}">${levelName[m.level]}</span></h3><p>${esc(m.text)}</p></div></div>`).join('');
  $('careList').innerHTML = C.care.map((c) => `<li>${esc(c)}</li>`).join('');
  $('tips').innerHTML = C.tips.map((t) => `<li>${esc(t)}</li>`).join('');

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
      const total = qz.order.length, best = Math.max(state.quizBest || 0, qz.score);
      state.quizBest = best; save();
      const msg = qz.score === total ? 'Mestre da erva! 🏆' : qz.score >= total * 0.6 ? 'Mandou bem! 🌿' : 'Bora estudar a linha do tempo 📜';
      box.innerHTML = `<div class="final"><h2>Resultado</h2><div class="score">${qz.score}/${total}</div>
        <p>${msg}</p><p class="muted">Seu recorde: ${best}/${total}</p>
        <button class="btn primary" id="qAgain">Jogar de novo</button></div>`;
      $('qAgain').onclick = startQuiz;
      return;
    }
    const q = C.quiz[qz.order[qz.i]];
    box.innerHTML = `
      <div class="quiz-top"><span>Pergunta ${qz.i + 1} de ${qz.order.length}</span><span>Acertos: <b>${qz.score}</b></span></div>
      <div class="progress"><i style="width:${(qz.i / qz.order.length) * 100}%"></i></div>
      <p class="q">${esc(q.q)}</p>
      ${q.options.map((o, k) => `<button class="btn opt" data-k="${k}">${esc(o)}</button>`).join('')}
      <div id="qWhy"></div>`;
    box.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
      if (qz.answered) return; qz.answered = true;
      const k = +b.dataset.k, ok = k === q.a;
      if (ok) qz.score++;
      box.querySelectorAll('.opt').forEach((x) => { const xk = +x.dataset.k; if (xk === q.a) x.classList.add('right'); else if (xk === k) x.classList.add('wrong'); });
      $('qWhy').innerHTML = `<div class="why">${ok ? '✅ Isso aí!' : '❌ Quase!'} ${esc(q.why)}</div>
        <button class="btn primary" id="qNext">${qz.i + 1 < qz.order.length ? 'Próxima →' : 'Ver resultado'}</button>`;
      $('qNext').onclick = () => { qz.i++; qz.answered = false; renderQuiz(); };
      if (navigator.vibrate) navigator.vibrate(ok ? 30 : [40, 60, 40]);
    });
  }
  startQuiz();

  // tutorial animado
  let tutI = 0, tutAuto = null;
  const TUT_MS = 6000;
  function tutDone() { if (!state.flags.tutDone) { state.flags.tutDone = true; save(); window.Metas && Metas.check(); } }
  function stopAuto() { clearTimeout(tutAuto); tutAuto = null; }
  function renderTut() {
    const s = C.steps[tutI], n = C.steps.length, scene = (window.TUT_SCENES || [])[tutI];
    if (tutI === n - 1) tutDone();
    $('tut').innerHTML = `
      <div class="num">Passo ${tutI + 1} de ${n}</div>
      ${scene ? `<div class="scene">${scene}</div>` : `<div class="em">${s.emoji}</div>`}
      ${tutAuto ? '<div class="tbar"><i class="go"></i></div>' : ''}
      <h3>${s.emoji} ${esc(s.title)}</h3><p>${esc(s.text)}</p>
      <div class="dots">${C.steps.map((_, i) => `<i class="${i === tutI ? 'on' : ''}" data-i="${i}"></i>`).join('')}</div>
      <div class="row">
        <button class="btn" id="tPrev" ${tutI === 0 ? 'disabled style="opacity:.4"' : ''}>← Voltar</button>
        <button class="btn ${tutAuto ? '' : 'primary'}" id="tPlay">${tutAuto ? '⏸ Pausar' : '▶ Assistir'}</button>
        <button class="btn primary" id="tNext">${tutI < n - 1 ? 'Próximo →' : 'Recomeçar ↺'}</button>
      </div>
      <a class="btn small vids" href="https://www.youtube.com/results?search_query=como+bolar+um+baseado+passo+a+passo" target="_blank" rel="noopener">🎬 Ver vídeos no YouTube</a>`;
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
  renderTut();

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
    $('pPlay').setAttribute('aria-label', st.playing ? 'Pausar' : 'Tocar');
    if (st.track) $('trackName').textContent = `${st.track} · ${st.artist}`;
    $('hero').classList.toggle('dancing', st.playing);
    document.documentElement.style.setProperty('--beat', st.playing ? (60 / st.bpm).toFixed(3) + 's' : '1.6s');
  });

  // ---------- ajustes ----------
  $('cfgGrams').value = state.cfg.grams; $('cfgPrice').value = state.cfg.price;
  $('cfgGrams').oninput = (ev) => { state.cfg.grams = ev.target.value; save(); renderStats(); };
  $('cfgPrice').oninput = (ev) => { state.cfg.price = ev.target.value; save(); renderStats(); };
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
      if (!confirm(`Importar ${data.entries.length} registros? Isso substitui os dados atuais.`)) return;
      state = load(data);
      save(); $('cfgGrams').value = state.cfg.grams; $('cfgPrice').value = state.cfg.price; render(); toast('Importado');
    } catch { toast('Arquivo inválido'); }
    ev.target.value = '';
  };
  $('wipe').onclick = () => {
    if (!confirm('Apagar TODOS os registros e fases? Não dá pra desfazer.')) return;
    state = load(null); save();
    $('cfgGrams').value = state.cfg.grams; $('cfgPrice').value = state.cfg.price; render(); toast('Tudo apagado');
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
    renderStats(); renderCharts(); renderHist(); renderPhases();
    renderHooks.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  }
  window.App = {
    get state() { return state; }, save, toast, render, esc, fmtNum, fmtMoney, sorted, startOfDay, pastTotal, DAY,
    onRender: (f) => { renderHooks.push(f); try { f(); } catch (e) { console.error(e); } },
  };
  render();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
