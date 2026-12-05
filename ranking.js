// Tela de Ranking: placar público + cadastro/login/conta.
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toast = (m) => window.appToast && window.appToast(m);
  const C = window.Cloud;

  let period = 'week', mode = 'login', note = '', busy = false;
  let scope = 'all', groups = [], gNote = '';   // scope: 'all' (geral) ou id do grupo
  const inviteCode = (new URLSearchParams(location.search).get('grupo') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const NICK_RE = /^[A-Za-z0-9_.]{3,20}$/;

  const medal = (p) => ({ 1: '🥇', 2: '🥈', 3: '🥉' }[p] || T('{p}º', { p }));
  const age = (iso) => {
    const b = new Date(iso + 'T12:00:00'); if (isNaN(b)) return -1;
    const n = new Date(); let a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
    return a;
  };

  // ---------- placar ----------
  document.querySelectorAll('#rankTabs button').forEach((b) => b.onclick = () => {
    period = b.dataset.p;
    document.querySelectorAll('#rankTabs button').forEach((x) => x.classList.toggle('on', x === b));
    loadBoard();
  });

  async function loadBoard() {
    const box = $('rankList');
    if (!C.available) { box.innerHTML = `<div class="empty">${T('Sem internet: o ranking precisa de conexão.')}</div>`; return; }
    box.innerHTML = `<div class="empty">${T('Carregando…')}</div>`;
    try {
      const rows = scope === 'all' ? await C.leaderboard(period) : await C.groupLeaderboard(scope, period);
      const me = C.profile && C.profile.nickname.toLowerCase();
      if (!rows.length) { box.innerHTML = `<div class="empty">${scope === 'all' ? T('Ninguém no ranking nesse período ainda. Seja o primeiro! 🌿') : T('Ninguém no grupo ainda.')}</div>`; return; }
      box.innerHTML = '<ol class="board">' + rows.map((r) => `
        <li class="${me && r.nickname.toLowerCase() === me ? 'me' : ''} p${Math.min(r.pos, 4)}">
          <span class="pos">${medal(r.pos)}</span><span class="nick">${esc(r.nickname)}</span><b>${r.total}</b>
        </li>`).join('') + '</ol>';
    } catch (e) { box.innerHTML = `<div class="empty">${esc(C.msg(e))}</div>`; }
  }

  // ---------- conta ----------
  const field = (id, label, type = 'text', extra = '') =>
    `<label for="${id}">${label}</label><input id="${id}" type="${type}" ${extra}>`;
  const noteHtml = () => note ? `<p class="form-note">${note}</p>` : '';

  async function renderAcct() {
    const box = $('acct');
    if (!C.ready) { box.innerHTML = `<div class="empty">${T('Carregando…')}</div>`; return; }
    if (!C.available) { box.innerHTML = `<h2>${T('Sua conta')}</h2><div class="empty">${T('Sem internet. A conta e o ranking voltam quando conectar.')}</div>`; return; }

    if (C.session) {
      const nick = C.profile ? C.profile.nickname : '…';
      let total = '…';
      box.innerHTML = `<h2>${T('Sua conta')}</h2>
        <div class="me-card"><div class="avatar">🌿</div><div><b>${esc(nick)}</b><span>${T('Logado com apelido e senha')}</span></div></div>
        <p class="muted" id="myTotal">${T('Registros no ranking: {n}', { n: total })}</p>
        <label class="switch"><input type="checkbox" id="showRank" ${!C.profile || C.profile.show_in_ranking ? 'checked' : ''}><span>${T('Aparecer no ranking público')}</span></label>
        <p class="muted">${T('Só contam no ranking os +1 feitos na hora, com você logado, neste app ou no botão +1 da tela inicial.')}</p>
        <details class="pw-box"><summary>${T('Trocar senha')}</summary>
          <form id="fNew">${field('newPass', T('Nova senha (mínimo 8 caracteres)'), 'password', 'autocomplete="new-password" minlength="8" required')}
          <button class="btn primary wide" type="submit">${T('Salvar nova senha')}</button></form></details>
        <div class="row"><button class="btn" id="logout">${T('Sair')}</button><button class="btn danger" id="delAcct">${T('Apagar conta')}</button></div>${noteHtml()}`;
      $('fNew').onsubmit = (ev) => run(ev, async () => {
        const p = $('newPass').value; if (p.length < 8) throw new Error(T('A senha precisa ter pelo menos 8 caracteres.'));
        await C.updatePassword(p); note = T('✅ Senha trocada.');
      });
      C.myTotals().then((n) => { const el = $('myTotal'); if (el) el.textContent = T('Registros no ranking: {n}', { n }); }).catch(() => {});
      $('showRank').onchange = async (ev) => {
        try { await C.setShowInRanking(ev.target.checked); toast(ev.target.checked ? T('Você aparece no ranking') : T('Você saiu do ranking público')); loadBoard(); }
        catch (e) { ev.target.checked = !ev.target.checked; toast(C.msg(e)); }
      };
      $('logout').onclick = async () => { await C.signOut(); note = ''; toast(T('Você saiu da conta')); };
      $('delAcct').onclick = async () => {
        if (!confirm(T('Apagar sua conta e todos os seus registros do ranking? Não dá pra desfazer. (Os registros guardados neste celular continuam.)'))) return;
        try { await C.deleteAccount(); toast(T('Conta apagada')); loadBoard(); } catch (e) { toast(C.msg(e)); }
      };
      return;
    }

    const tabs = `<div class="seg" id="acctTabs">
      <button class="btn small ${mode === 'login' ? 'on' : ''}" data-m="login">${T('Entrar')}</button>
      <button class="btn small ${mode === 'signup' ? 'on' : ''}" data-m="signup">${T('Criar conta')}</button></div>`;

    if (mode === 'signup') {
      box.innerHTML = `<h2>${T('Entre no ranking')}</h2>${tabs}
        <form id="fSign" autocomplete="on">
          ${field('suNick', T('Apelido (aparece no ranking)'), 'text', `autocomplete="nickname" maxlength="20" required placeholder="${T('ex: mestre_da_seda')}"`)}
          <span class="nick-status" id="nickStatus"></span>
          ${field('suPass', T('Senha (mínimo 8 caracteres)'), 'password', 'autocomplete="new-password" minlength="8" required')}
          ${field('suBirth', T('Data de nascimento (só pra conferir 18+, não fica guardada)'), 'date', 'required')}
          <label class="check"><input type="checkbox" id="suAdult" required><span>${T('Tenho <b>18 anos ou mais</b> e entendo que meu apelido e meu total aparecem num ranking público.')}</span></label>
          <div class="warn">${T('⚠️ Use um apelido, não seu nome verdadeiro. Maconha é proibida em muitos lugares.')}<br>
          ${T('🔑 Sem e-mail não tem como recuperar a senha: anote ela num lugar seguro.')}</div>
          <button class="btn primary wide" type="submit">${T('Criar conta')}</button>
        </form>${noteHtml()}`;
      let t;
      $('suNick').oninput = () => {
        clearTimeout(t); const v = $('suNick').value.trim(), st = $('nickStatus');
        if (!v) { st.textContent = ''; return; }
        if (!NICK_RE.test(v)) { st.textContent = T('De 3 a 20 caracteres: letras, números, _ ou .'); st.className = 'nick-status bad'; return; }
        st.textContent = T('Verificando…'); st.className = 'nick-status';
        t = setTimeout(async () => {
          try { const ok = await C.nicknameAvailable(v); st.textContent = ok ? T('✓ Disponível') : T('✗ Já está em uso'); st.className = 'nick-status ' + (ok ? 'ok' : 'bad'); }
          catch { st.textContent = ''; }
        }, 400);
      };
      $('fSign').onsubmit = (ev) => run(ev, async () => {
        const nickname = $('suNick').value.trim(), password = $('suPass').value, birthdate = $('suBirth').value;
        if (!NICK_RE.test(nickname)) throw new Error(T('Apelido precisa ter de 3 a 20 caracteres: letras, números, _ ou .'));
        if (password.length < 8) throw new Error(T('A senha precisa ter pelo menos 8 caracteres.'));
        if (age(birthdate) < 18) throw new Error(T('O ranking é só para maiores de 18 anos.'));
        if (!$('suAdult').checked) throw new Error(T('Confirme que tem 18 anos ou mais.'));
        if (!(await C.nicknameAvailable(nickname))) throw new Error(T('Esse apelido já está em uso.'));
        await C.signUp({ password, nickname, birthdate });
        mode = 'login'; note = ''; toast(T('Conta criada! Bem-vindo ao ranking 🏆'));
      });
    } else {
      box.innerHTML = `<h2>${T('Entre no ranking')}</h2>${tabs}
        <p class="muted" style="margin-top:0">${T('Crie uma conta com apelido pra aparecer no ranking. Sem conta, o app continua funcionando normal.')}</p>
        <form id="fLogin">
          ${field('liNick', T('Apelido'), 'text', 'autocomplete="username" maxlength="20" required')}
          ${field('liPass', T('Senha'), 'password', 'autocomplete="current-password" required')}
          <button class="btn primary wide" type="submit">${T('Entrar')}</button>
        </form>
        ${noteHtml()}`;
      $('fLogin').onsubmit = (ev) => run(ev, async () => {
        const nick = $('liNick').value.trim();
        if (!NICK_RE.test(nick)) throw new Error(T('Apelido ou senha errados.'));
        await C.signIn(nick, $('liPass').value); note = ''; toast(T('Bem-vindo de volta 🌿'));
      });
    }
    document.querySelectorAll('#acctTabs button').forEach((b) => b.onclick = () => { mode = b.dataset.m; note = ''; renderAcct(); });
  }

  // ---------- grupos de amigos ----------
  function renderScope() {
    const box = $('rankScope'); if (!box) return;
    if (!C.session || !groups.length) { box.hidden = true; scope = 'all'; return; }
    if (scope !== 'all' && !groups.some((g) => g.g_id === scope)) scope = 'all';
    box.hidden = false;
    box.innerHTML = `<button class="btn small ${scope === 'all' ? 'on' : ''}" data-s="all">🌍 ${T('Geral')}</button>` +
      groups.map((g) => `<button class="btn small ${scope === g.g_id ? 'on' : ''}" data-s="${esc(g.g_id)}">👥 ${esc(g.g_name)}</button>`).join('');
    box.querySelectorAll('button').forEach((b) => b.onclick = () => { scope = b.dataset.s; chNote = ''; renderScope(); refresh(); });
  }

  async function loadGroups() {
    if (!C.session) { groups = []; renderScope(); renderGroups(); return; }
    try { groups = await C.myGroups(); } catch { /* mantém a lista anterior */ }
    if (groups.length && window.Metas) Metas.award('turma');
    renderScope(); renderGroups();
  }

  const inviteText = (g) => T('Entra no meu grupo "{g}" no Quantos Becks 🌿 Código: {c}', { g: g.g_name, c: g.g_code }) + `\n${C.APP_URL}?grupo=${g.g_code}`;
  async function invite(g) {
    const text = inviteText(g);
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast(T('Convite copiado! Cola no zap 📋')); }
    catch { prompt(T('Copie o convite:'), text); }
  }

  function renderGroups() {
    const box = $('groups'); if (!box) return;
    if (!C.ready || !C.available) { box.innerHTML = ''; box.hidden = true; return; }
    box.hidden = false;
    if (!C.session) {
      box.innerHTML = `<h2>👥 ${T('Grupos de amigos')}</h2>
        <p class="muted" style="margin-top:0">${T('Crie um ranking só da sua turma e chame a galera com um código.')} ${inviteCode ? T('Você recebeu o convite <b>{c}</b>: entre ou crie sua conta aqui em cima e depois toque em "Entrar no grupo".', { c: esc(inviteCode) }) : T('Entre na sua conta pra usar.')}</p>`;
      return;
    }
    const pending = inviteCode && !groups.some((g) => g.g_code === inviteCode) ? inviteCode : '';
    box.innerHTML = `<h2>👥 ${T('Grupos de amigos')}</h2>
      ${groups.length ? groups.map((g, i) => `
        <div class="grp"><div class="gi"><b>${esc(g.g_name)}</b><span>${g.members == 1 ? T('1 pessoa') : T('{n} pessoas', { n: g.members })} · ${T('código')} <code>${esc(g.g_code)}</code></span></div>
          <button class="btn small" data-inv="${i}">📤 ${T('Convidar')}</button><button class="btn small danger" data-leave="${i}">${T('Sair')}</button></div>`).join('')
        : `<p class="muted" style="margin-top:0">${T('Você ainda não está em nenhum grupo. Crie um e mande o código pros amigos.')}</p>`}
      <form id="fGroupNew"><label for="gName">${T('Criar grupo')}</label>
        <div class="inline-form"><input id="gName" maxlength="30" placeholder="${T('ex: Turma do sítio')}" required><button class="btn primary" type="submit">${T('Criar')}</button></div></form>
      <form id="fGroupJoin"><label for="gCode">${T('Entrar com código')}</label>
        <div class="inline-form"><input id="gCode" maxlength="6" placeholder="ex: K7P2QX" autocapitalize="characters" value="${esc(pending)}" required><button class="btn primary" type="submit">${T('Entrar no grupo')}</button></div></form>
      ${gNote ? `<p class="form-note">${gNote}</p>` : ''}`;
    box.querySelectorAll('[data-inv]').forEach((b) => b.onclick = () => invite(groups[+b.dataset.inv]));
    box.querySelectorAll('[data-leave]').forEach((b) => b.onclick = async () => {
      const g = groups[+b.dataset.leave];
      if (!confirm(T('Sair do grupo "{g}"?', { g: g.g_name }) + (g.members == 1 ? ' ' + T('Você é o único, então o grupo será apagado.') : ''))) return;
      try { await C.leaveGroup(g.g_id); toast(T('Você saiu do grupo')); gNote = ''; await loadGroups(); refresh(); }
      catch (e) { toast(C.msg(e)); }
    });
    $('fGroupNew').onsubmit = (ev) => groupAction(ev, async () => {
      const name = $('gName').value.trim();
      if (name.length < 2) throw new Error(T('O nome do grupo precisa ter de 2 a 30 caracteres'));
      const g = await C.createGroup(name);
      await loadGroups(); scope = g.g_id; renderScope(); refresh();
      gNote = T('✅ Grupo criado! Código: <b>{c}</b>. Toque em "Convidar" pra mandar pros amigos.', { c: esc(g.g_code) });
    });
    $('fGroupJoin').onsubmit = (ev) => groupAction(ev, async () => {
      const code = $('gCode').value.trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error(T('O código tem 6 letras/números'));
      const g = await C.joinGroup(code);
      await loadGroups(); scope = g.g_id; renderScope(); refresh();
      gNote = T('✅ Você entrou em <b>{g}</b>!', { g: esc(g.g_name) });
      if (inviteCode) history.replaceState(null, '', location.pathname);
    });
  }
  async function groupAction(ev, fn) {
    ev.preventDefault();
    const btn = ev.target.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
    gNote = '';
    try { await fn(); } catch (e) { gNote = '❌ ' + esc(C.msg(e)); }
    renderGroups();
  }

  // ---------- desafios do grupo ----------
  const KINDS = {
    menos: { ic: '🌱', name: () => T('Quem fuma menos'), desc: () => T('Ganha quem registrar menos +1 no período.') },
    pausa: { ic: '🧘', name: () => T('Quem segura mais'), desc: () => T('Ganha quem ficar mais tempo sem registrar desde o início.') },
  };
  let chKind = 'menos', chDays = 7, chNote = '';
  const left = (ms) => {
    const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
    return d ? T('{d}d {h}h', { d, h }) : h ? T('{h}h {m}min', { h, m }) : T('{m}min', { m });
  };
  const hoursTxt = (hrs) => left(hrs * 3600000);

  function refresh() { loadBoard(); loadChallenge(); }

  async function loadChallenge() {
    const box = $('challenge'); if (!box) return;
    if (!C.session || scope === 'all') { box.hidden = true; return; }
    const gid = scope;
    box.hidden = false;
    if (!box.dataset.g || box.dataset.g !== gid) box.innerHTML = `<h2>⚔️ ${T('Desafio do grupo')}</h2><div class="empty">${T('Carregando…')}</div>`;
    box.dataset.g = gid;
    let chal = null, rows = [];
    try { chal = await C.groupChallenge(gid); if (chal) rows = await C.challengeBoard(chal.c_id); }
    catch (e) { if (scope === gid) box.innerHTML = `<h2>⚔️ ${T('Desafio do grupo')}</h2><div class="empty">${esc(C.msg(e))}</div>`; return; }
    if (scope !== gid) return;
    renderChallenge(gid, chal, rows);
  }

  function renderChallenge(gid, chal, rows) {
    const box = $('challenge'), g = groups.find((x) => x.g_id === gid) || {};
    const me = C.profile && C.profile.nickname.toLowerCase();
    let html = `<h2>⚔️ ${T('Desafio do grupo')}</h2>`;
    if (chal) {
      const k = KINDS[chal.c_kind] || KINDS.menos, ends = new Date(chal.c_ends).getTime(), starts = new Date(chal.c_starts).getTime();
      const meIn = rows.some((r) => r.nickname.toLowerCase() === me);
      if (meIn && window.Metas) Metas.award('desafiante');
      const board = '<ol class="board">' + rows.map((r) => {
        const sc = chal.c_kind === 'menos'
          ? `${r.score} <small>${+r.score === 1 ? T('registro') : T('registros')}</small>`
          : `${hoursTxt(+r.score)} <small>${r.clean ? '🔥' : T('quebrou')}</small>`;
        return `<li class="${me && r.nickname.toLowerCase() === me ? 'me' : ''} p${Math.min(r.pos, 4)}">
          <span class="pos">${medal(r.pos)}</span><span class="nick">${esc(r.nickname)}</span><b>${sc}</b></li>`;
      }).join('') + '</ol>';
      if (chal.c_active) {
        const pct = Math.min(100, ((Date.now() - starts) / (ends - starts)) * 100);
        html += `<div class="chal-head"><div class="ic">${k.ic}</div><div><b>${esc(k.name())} · ${T('{d} dias', { d: chal.c_days })}</b>
            <span>${esc(k.desc())}</span></div></div>
          <div class="goalbar"><i style="width:${pct}%"></i></div>
          <p class="muted" style="margin:6px 0 10px">${T('Termina em <b>{t}</b>', { t: left(ends - Date.now()) })}${chal.c_by ? ' · ' + T('criado por {n}', { n: esc(chal.c_by) }) : ''}</p>
          ${board}
          <div class="row"><button class="btn primary" id="chShare">📤 ${T('Chamar a galera')}</button>
          ${chal.c_mine ? `<button class="btn small danger" id="chCancel">${T('Cancelar desafio')}</button>` : ''}</div>`;
      } else {
        const win = rows.filter((r) => +r.pos === 1);
        if (win.some((r) => r.nickname.toLowerCase() === me) && window.Metas) Metas.award('campeao');
        html += `<div class="chal-end">🏁 ${T('Último desafio: {k} ({d} dias)', { k: esc(k.name()), d: chal.c_days })}<br>
          🏆 <b>${win.map((r) => esc(r.nickname)).join(', ') || '—'}</b> ${win.length > 1 ? T('empataram!') : T('venceu!')}</div>${board}`;
      }
    }
    if (!chal || !chal.c_active) {
      html += `<p class="muted" style="margin-top:${chal ? 14 : 0}px">${T('Desafie a turma: escolha o tipo e quantos dias. Só contam os +1 feitos com a conta logada.')}</p>
        <div class="seg" id="chKinds">${Object.entries(KINDS).map(([id, k]) => `<button class="btn small ${chKind === id ? 'on' : ''}" data-k="${id}">${k.ic} ${esc(k.name())}</button>`).join('')}</div>
        <div class="seg" id="chDays">${[3, 7, 14, 30].map((d) => `<button class="btn small ${chDays === d ? 'on' : ''}" data-d="${d}">${T('{d} dias', { d })}</button>`).join('')}</div>
        <button class="btn primary wide" id="chStart">⚔️ ${T('Começar desafio')}</button>`;
    }
    if (chNote) html += `<p class="form-note">${chNote}</p>`;
    box.innerHTML = html;
    box.querySelectorAll('#chKinds button').forEach((b) => b.onclick = () => { chKind = b.dataset.k; renderChallenge(gid, chal, rows); });
    box.querySelectorAll('#chDays button').forEach((b) => b.onclick = () => { chDays = +b.dataset.d; renderChallenge(gid, chal, rows); });
    if ($('chStart')) $('chStart').onclick = async (ev) => {
      ev.target.disabled = true; chNote = '';
      try {
        await C.createChallenge(gid, chKind, chDays);
        toast(T('Desafio começou! ⚔️'));
        await loadChallenge();
        shareChallenge(g, chKind, chDays);
      } catch (e) { chNote = '❌ ' + esc(C.msg(e)); renderChallenge(gid, chal, rows); }
    };
    if ($('chShare')) $('chShare').onclick = () => shareChallenge(g, chal.c_kind, chal.c_days);
    if ($('chCancel')) $('chCancel').onclick = async () => {
      if (!confirm(T('Cancelar o desafio? Ele some pra todo mundo do grupo.'))) return;
      try { await C.cancelChallenge(chal.c_id); toast(T('Desafio cancelado')); loadChallenge(); } catch (e) { toast(C.msg(e)); }
    };
  }

  async function shareChallenge(g, kind, days) {
    const k = KINDS[kind] || KINDS.menos;
    const text = T('⚔️ Desafio no grupo "{g}": {k} em {d} dias! Bora? Entra com o código {c}', { g: g.g_name || '', k: k.name(), d: days, c: g.g_code || '' })
      + `\n${C.APP_URL}?grupo=${g.g_code || ''}`;
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast(T('Convite copiado! Cola no zap 📋')); } catch { prompt(T('Copie o convite:'), text); }
  }

  // Executa uma ação de formulário mostrando erros
  async function run(ev, fn) {
    ev.preventDefault && ev.preventDefault();
    if (busy) return; busy = true;
    const btn = ev.submitter || ev.target.querySelector?.('button[type=submit]') || ev.target;
    const old = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = T('Aguarde…'); }
    try { await fn(); } catch (e) { note = '❌ ' + esc(C.msg(e)); }
    busy = false; if (btn) { btn.disabled = false; btn.textContent = old; }
    renderAcct();
  }

  // ---------- eventos ----------
  C.onChange((ev) => {
    if (ev === 'SIGNED_OUT') { mode = 'login'; groups = []; scope = 'all'; }
    if (ev === 'TOKEN_REFRESHED') return;
    renderAcct(); loadGroups().then(refresh);
  });
  document.addEventListener('viewchange', (e) => { if (e.detail === 'rank') { renderAcct(); loadGroups().then(refresh); } });
  if (inviteCode) setTimeout(() => { window.showView && showView('rank'); toast(T('Convite pro grupo {c} 👥', { c: inviteCode })); }, 300);

  renderAcct();
  C.init().catch(() => {});
})();
