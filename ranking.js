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

  const medal = (p) => ({ 1: '🥇', 2: '🥈', 3: '🥉' }[p] || `${p}º`);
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
    if (!C.available) { box.innerHTML = '<div class="empty">Sem internet: o ranking precisa de conexão.</div>'; return; }
    box.innerHTML = '<div class="empty">Carregando…</div>';
    try {
      const rows = scope === 'all' ? await C.leaderboard(period) : await C.groupLeaderboard(scope, period);
      const me = C.profile && C.profile.nickname.toLowerCase();
      if (!rows.length) { box.innerHTML = `<div class="empty">${scope === 'all' ? 'Ninguém no ranking nesse período ainda. Seja o primeiro! 🌿' : 'Ninguém no grupo ainda.'}</div>`; return; }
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
    if (!C.ready) { box.innerHTML = '<div class="empty">Carregando…</div>'; return; }
    if (!C.available) { box.innerHTML = '<h2>Sua conta</h2><div class="empty">Sem internet. A conta e o ranking voltam quando conectar.</div>'; return; }

    if (C.session) {
      const nick = C.profile ? C.profile.nickname : '…';
      let total = '…';
      box.innerHTML = `<h2>Sua conta</h2>
        <div class="me-card"><div class="avatar">🌿</div><div><b>${esc(nick)}</b><span>Logado com apelido e senha</span></div></div>
        <p class="muted" id="myTotal">Registros no ranking: ${total}</p>
        <label class="switch"><input type="checkbox" id="showRank" ${!C.profile || C.profile.show_in_ranking ? 'checked' : ''}><span>Aparecer no ranking público</span></label>
        <p class="muted">Só contam no ranking os +1 feitos na hora, com você logado, neste app ou no botão +1 da tela inicial.</p>
        <details class="pw-box"><summary>Trocar senha</summary>
          <form id="fNew">${field('newPass', 'Nova senha (mínimo 8 caracteres)', 'password', 'autocomplete="new-password" minlength="8" required')}
          <button class="btn primary wide" type="submit">Salvar nova senha</button></form></details>
        <div class="row"><button class="btn" id="logout">Sair</button><button class="btn danger" id="delAcct">Apagar conta</button></div>${noteHtml()}`;
      $('fNew').onsubmit = (ev) => run(ev, async () => {
        const p = $('newPass').value; if (p.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        await C.updatePassword(p); note = '✅ Senha trocada.';
      });
      C.myTotals().then((n) => { const el = $('myTotal'); if (el) el.textContent = `Registros no ranking: ${n}`; }).catch(() => {});
      $('showRank').onchange = async (ev) => {
        try { await C.setShowInRanking(ev.target.checked); toast(ev.target.checked ? 'Você aparece no ranking' : 'Você saiu do ranking público'); loadBoard(); }
        catch (e) { ev.target.checked = !ev.target.checked; toast(C.msg(e)); }
      };
      $('logout').onclick = async () => { await C.signOut(); note = ''; toast('Você saiu da conta'); };
      $('delAcct').onclick = async () => {
        if (!confirm('Apagar sua conta e todos os seus registros do ranking? Não dá pra desfazer. (Os registros guardados neste celular continuam.)')) return;
        try { await C.deleteAccount(); toast('Conta apagada'); loadBoard(); } catch (e) { toast(C.msg(e)); }
      };
      return;
    }

    const tabs = `<div class="seg" id="acctTabs">
      <button class="btn small ${mode === 'login' ? 'on' : ''}" data-m="login">Entrar</button>
      <button class="btn small ${mode === 'signup' ? 'on' : ''}" data-m="signup">Criar conta</button></div>`;

    if (mode === 'signup') {
      box.innerHTML = `<h2>Entre no ranking</h2>${tabs}
        <form id="fSign" autocomplete="on">
          ${field('suNick', 'Apelido (aparece no ranking)', 'text', 'autocomplete="nickname" maxlength="20" required placeholder="ex: mestre_da_seda"')}
          <span class="nick-status" id="nickStatus"></span>
          ${field('suPass', 'Senha (mínimo 8 caracteres)', 'password', 'autocomplete="new-password" minlength="8" required')}
          ${field('suBirth', 'Data de nascimento (só pra conferir 18+, não fica guardada)', 'date', 'required')}
          <label class="check"><input type="checkbox" id="suAdult" required><span>Tenho <b>18 anos ou mais</b> e entendo que meu apelido e meu total aparecem num ranking público.</span></label>
          <div class="warn">⚠️ Use um apelido, não seu nome verdadeiro. Maconha é proibida em muitos lugares.<br>
          🔑 Sem e-mail não tem como recuperar a senha: anote ela num lugar seguro.</div>
          <button class="btn primary wide" type="submit">Criar conta</button>
        </form>${noteHtml()}`;
      let t;
      $('suNick').oninput = () => {
        clearTimeout(t); const v = $('suNick').value.trim(), st = $('nickStatus');
        if (!v) { st.textContent = ''; return; }
        if (!NICK_RE.test(v)) { st.textContent = 'De 3 a 20 caracteres: letras, números, _ ou .'; st.className = 'nick-status bad'; return; }
        st.textContent = 'Verificando…'; st.className = 'nick-status';
        t = setTimeout(async () => {
          try { const ok = await C.nicknameAvailable(v); st.textContent = ok ? '✓ Disponível' : '✗ Já está em uso'; st.className = 'nick-status ' + (ok ? 'ok' : 'bad'); }
          catch { st.textContent = ''; }
        }, 400);
      };
      $('fSign').onsubmit = (ev) => run(ev, async () => {
        const nickname = $('suNick').value.trim(), password = $('suPass').value, birthdate = $('suBirth').value;
        if (!NICK_RE.test(nickname)) throw new Error('Apelido precisa ter de 3 a 20 caracteres: letras, números, _ ou .');
        if (password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        if (age(birthdate) < 18) throw new Error('O ranking é só para maiores de 18 anos.');
        if (!$('suAdult').checked) throw new Error('Confirme que tem 18 anos ou mais.');
        if (!(await C.nicknameAvailable(nickname))) throw new Error('Esse apelido já está em uso.');
        await C.signUp({ password, nickname, birthdate });
        mode = 'login'; note = ''; toast('Conta criada! Bem-vindo ao ranking 🏆');
      });
    } else {
      box.innerHTML = `<h2>Entre no ranking</h2>${tabs}
        <p class="muted" style="margin-top:0">Crie uma conta com apelido pra aparecer no ranking. Sem conta, o app continua funcionando normal.</p>
        <form id="fLogin">
          ${field('liNick', 'Apelido', 'text', 'autocomplete="username" maxlength="20" required')}
          ${field('liPass', 'Senha', 'password', 'autocomplete="current-password" required')}
          <button class="btn primary wide" type="submit">Entrar</button>
        </form>
        ${noteHtml()}`;
      $('fLogin').onsubmit = (ev) => run(ev, async () => {
        const nick = $('liNick').value.trim();
        if (!NICK_RE.test(nick)) throw new Error('Apelido ou senha errados.');
        await C.signIn(nick, $('liPass').value); note = ''; toast('Bem-vindo de volta 🌿');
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
    box.innerHTML = `<button class="btn small ${scope === 'all' ? 'on' : ''}" data-s="all">🌍 Geral</button>` +
      groups.map((g) => `<button class="btn small ${scope === g.g_id ? 'on' : ''}" data-s="${esc(g.g_id)}">👥 ${esc(g.g_name)}</button>`).join('');
    box.querySelectorAll('button').forEach((b) => b.onclick = () => { scope = b.dataset.s; renderScope(); loadBoard(); });
  }

  async function loadGroups() {
    if (!C.session) { groups = []; renderScope(); renderGroups(); return; }
    try { groups = await C.myGroups(); } catch { /* mantém a lista anterior */ }
    if (groups.length && window.Metas) Metas.award('turma');
    renderScope(); renderGroups();
  }

  const inviteText = (g) => `Entra no meu grupo "${g.g_name}" no Quantos Becks 🌿 Código: ${g.g_code}\n${C.APP_URL}?grupo=${g.g_code}`;
  async function invite(g) {
    const text = inviteText(g);
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Convite copiado! Cola no zap 📋'); }
    catch { prompt('Copie o convite:', text); }
  }

  function renderGroups() {
    const box = $('groups'); if (!box) return;
    if (!C.ready || !C.available) { box.innerHTML = ''; box.hidden = true; return; }
    box.hidden = false;
    if (!C.session) {
      box.innerHTML = `<h2>👥 Grupos de amigos</h2>
        <p class="muted" style="margin-top:0">Crie um ranking só da sua turma e chame a galera com um código.${inviteCode ? ` Você recebeu o convite <b>${esc(inviteCode)}</b>: entre ou crie sua conta aqui em cima e depois toque em "Entrar no grupo".` : ' Entre na sua conta pra usar.'}</p>`;
      return;
    }
    const pending = inviteCode && !groups.some((g) => g.g_code === inviteCode) ? inviteCode : '';
    box.innerHTML = `<h2>👥 Grupos de amigos</h2>
      ${groups.length ? groups.map((g, i) => `
        <div class="grp"><div class="gi"><b>${esc(g.g_name)}</b><span>${g.members} ${g.members == 1 ? 'pessoa' : 'pessoas'} · código <code>${esc(g.g_code)}</code></span></div>
          <button class="btn small" data-inv="${i}">📤 Convidar</button><button class="btn small danger" data-leave="${i}">Sair</button></div>`).join('')
        : '<p class="muted" style="margin-top:0">Você ainda não está em nenhum grupo. Crie um e mande o código pros amigos.</p>'}
      <form id="fGroupNew"><label for="gName">Criar grupo</label>
        <div class="inline-form"><input id="gName" maxlength="30" placeholder="ex: Turma do sítio" required><button class="btn primary" type="submit">Criar</button></div></form>
      <form id="fGroupJoin"><label for="gCode">Entrar com código</label>
        <div class="inline-form"><input id="gCode" maxlength="6" placeholder="ex: K7P2QX" autocapitalize="characters" value="${esc(pending)}" required><button class="btn primary" type="submit">Entrar no grupo</button></div></form>
      ${gNote ? `<p class="form-note">${gNote}</p>` : ''}`;
    box.querySelectorAll('[data-inv]').forEach((b) => b.onclick = () => invite(groups[+b.dataset.inv]));
    box.querySelectorAll('[data-leave]').forEach((b) => b.onclick = async () => {
      const g = groups[+b.dataset.leave];
      if (!confirm(`Sair do grupo "${g.g_name}"?${g.members == 1 ? ' Você é o único, então o grupo será apagado.' : ''}`)) return;
      try { await C.leaveGroup(g.g_id); toast('Você saiu do grupo'); gNote = ''; await loadGroups(); loadBoard(); }
      catch (e) { toast(C.msg(e)); }
    });
    $('fGroupNew').onsubmit = (ev) => groupAction(ev, async () => {
      const name = $('gName').value.trim();
      if (name.length < 2) throw new Error('O nome do grupo precisa ter de 2 a 30 caracteres');
      const g = await C.createGroup(name);
      await loadGroups(); scope = g.g_id; renderScope(); loadBoard();
      gNote = `✅ Grupo criado! Código: <b>${esc(g.g_code)}</b>. Toque em "Convidar" pra mandar pros amigos.`;
    });
    $('fGroupJoin').onsubmit = (ev) => groupAction(ev, async () => {
      const code = $('gCode').value.trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('O código tem 6 letras/números');
      const g = await C.joinGroup(code);
      await loadGroups(); scope = g.g_id; renderScope(); loadBoard();
      gNote = `✅ Você entrou em <b>${esc(g.g_name)}</b>!`;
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

  // Executa uma ação de formulário mostrando erros
  async function run(ev, fn) {
    ev.preventDefault && ev.preventDefault();
    if (busy) return; busy = true;
    const btn = ev.submitter || ev.target.querySelector?.('button[type=submit]') || ev.target;
    const old = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = 'Aguarde…'; }
    try { await fn(); } catch (e) { note = '❌ ' + esc(C.msg(e)); }
    busy = false; if (btn) { btn.disabled = false; btn.textContent = old; }
    renderAcct();
  }

  // ---------- eventos ----------
  C.onChange((ev) => {
    if (ev === 'SIGNED_OUT') { mode = 'login'; groups = []; scope = 'all'; }
    if (ev === 'TOKEN_REFRESHED') return;
    renderAcct(); loadGroups().then(loadBoard);
  });
  document.addEventListener('viewchange', (e) => { if (e.detail === 'rank') { renderAcct(); loadGroups().then(loadBoard); } });
  if (inviteCode) setTimeout(() => { window.showView && showView('rank'); toast(`Convite pro grupo ${inviteCode} 👥`); }, 300);

  renderAcct();
  C.init().catch(() => {});
})();
