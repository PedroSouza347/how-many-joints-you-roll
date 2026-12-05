// Conta e ranking online (Supabase). Usado pelo app e pelo botão +1.
window.Cloud = (() => {
  const T = window.T || ((s, p) => (p ? s.replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m)) : s));
  const SB_URL = 'https://ggotsysublvlfuhkjjgs.supabase.co';
  const SB_KEY = 'sb_publishable_nG3Qc9FJXeCJcaIX17F_Ow_upSzA5QG'; // chave pública (feita pra ficar no site)
  const APP_URL = 'https://pedrosouza347.github.io/how-many-joints-you-roll/';
  const IDS_KEY = 'quantos-becks-cloud-ids'; // horário local -> id do registro no servidor
  // Login é só apelido + senha. O Supabase exige um e-mail, então o apelido vira um
  // endereço interno num domínio reservado (.invalid nunca existe e nunca recebe e-mail).
  const nickEmail = (nick) => String(nick).trim().toLowerCase().replace(/\./g, '-') + '@quantosbecks.invalid';

  let sb = null, session = null, profile = null, ready = false;
  const subs = [];

  const emit = (ev) => subs.forEach((f) => { try { f(ev); } catch {} });
  const ids = () => { try { return JSON.parse(localStorage.getItem(IDS_KEY)) || {}; } catch { return {}; } };
  const saveIds = (m) => { try { localStorage.setItem(IDS_KEY, JSON.stringify(m)); } catch {} };

  function client() {
    if (!sb && window.supabase && window.supabase.createClient) {
      sb = window.supabase.createClient(SB_URL, SB_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    }
    return sb;
  }

  async function loadProfile() {
    if (!session) { profile = null; return; }
    const { data } = await sb.from('profiles').select('nickname, show_in_ranking').eq('id', session.user.id).maybeSingle();
    profile = data || null;
  }

  let initPromise = null;
  function init() { return initPromise || (initPromise = doInit()); }
  async function doInit() {
    const c = client();
    if (!c) { ready = true; emit('OFFLINE'); return; }
    const { data } = await c.auth.getSession();
    session = data.session;
    if (session) await loadProfile().catch(() => {});
    ready = true;
    emit('INIT');
    c.auth.onAuthStateChange((ev, s) => {
      session = s;
      // não chamar o Supabase direto dentro do callback
      setTimeout(async () => { await loadProfile().catch(() => {}); emit(ev); }, 0);
    });
  }

  // Mensagens de erro em português
  function msg(error) {
    const m = (error && (error.message || error.error_description || String(error))) || 'Erro desconhecido';
    const map = [
      [/invalid login credentials/i, T('Apelido ou senha errados.')],
      [/user already registered|already been registered/i, T('Esse apelido já tem conta. Tente entrar.')],
      [/database error saving new user/i, T('Não deu pra criar a conta. Confira a idade (18+) e o apelido.')],
      [/password should be at least (\d+)/i, (x) => T('A senha precisa ter pelo menos {n} caracteres.', { n: x[1] })],
      [/rate limit|too many/i, T('Muitas tentativas agora. Espere um pouco e tente de novo.')],
      [/unable to validate email|invalid.*email|email.*invalid/i, T('Apelido inválido.')],
      [/failed to fetch|load failed|network/i, (x) => T('Não conseguiu falar com o servidor do ranking. Confira a internet e tente de novo.') + ` (${m})`],
      [/new password should be different/i, T('A nova senha precisa ser diferente da antiga.')],
    ];
    for (const [re, out] of map) { const x = m.match(re); if (x) return typeof out === 'function' ? out(x) : out; }
    return T(m);
  }

  const need = () => { if (!client()) throw new Error(T('Sem conexão com a internet.')); return sb; };

  return {
    init, msg, APP_URL, nickEmail,
    onChange: (f) => subs.push(f),
    get ready() { return ready; },
    get available() { return !!client(); },
    get session() { return session; },
    get user() { return session && session.user; },
    get profile() { return profile; },

    async nicknameAvailable(nick) {
      const { data, error } = await need().rpc('nickname_available', { nick });
      if (error) throw error; return data;
    },
    async signUp({ password, nickname, birthdate }) {
      const { data, error } = await need().auth.signUp({
        email: nickEmail(nickname), password, options: { data: { nickname, birthdate } },
      });
      if (error) throw error;
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('User already registered');
      if (!data.session) throw new Error(T('Conta criada, mas não deu pra entrar. Tente entrar com apelido e senha.'));
      return data;
    },
    async signIn(nickname, password) {
      const { error } = await need().auth.signInWithPassword({ email: nickEmail(nickname), password });
      if (error) throw error;
    },
    async updatePassword(password) {
      const { error } = await need().auth.updateUser({ password });
      if (error) throw error;
    },
    async signOut() { if (client()) await sb.auth.signOut({ scope: 'local' }); session = null; profile = null; emit('SIGNED_OUT'); },
    async setShowInRanking(v) {
      const { error } = await need().from('profiles').update({ show_in_ranking: v }).eq('id', session.user.id);
      if (error) throw error; profile.show_in_ranking = v;
    },
    async deleteAccount() {
      const { error } = await need().rpc('delete_my_account');
      if (error) throw error;
      saveIds({});
      await this.signOut();
    },
    async leaderboard(period) {
      const { data, error } = await need().rpc('leaderboard', { period });
      if (error) throw error; return data || [];
    },
    // ---------- grupos de amigos ----------
    async myGroups() {
      if (!session) return [];
      const { data, error } = await need().rpc('my_groups');
      if (error) throw error; return data || [];
    },
    async createGroup(name) {
      const { data, error } = await need().rpc('create_group', { gname: name });
      if (error) throw error; return data && data[0];
    },
    async joinGroup(code) {
      const { data, error } = await need().rpc('join_group', { gcode: code });
      if (error) throw error; return data && data[0];
    },
    async leaveGroup(id) {
      const { error } = await need().rpc('leave_group', { gid: id });
      if (error) throw error;
    },
    async groupLeaderboard(id, period) {
      const { data, error } = await need().rpc('group_leaderboard', { gid: id, period });
      if (error) throw error; return data || [];
    },
    // ---------- desafios ----------
    async groupChallenge(gid) {
      const { data, error } = await need().rpc('group_challenge', { gid });
      if (error) throw error; return (data && data[0]) || null;
    },
    async createChallenge(gid, kind, days) {
      const { data, error } = await need().rpc('create_challenge', { gid, ckind: kind, cdays: days });
      if (error) throw error; return data && data[0];
    },
    async challengeBoard(cid) {
      const { data, error } = await need().rpc('challenge_board', { cid });
      if (error) throw error; return data || [];
    },
    async cancelChallenge(cid) {
      const { error } = await need().rpc('cancel_challenge', { cid });
      if (error) throw error;
    },
    // ---------- lembrete diário (não precisa de conta) ----------
    async pushPublicKey() {
      const { data, error } = await need().rpc('push_public_key');
      if (error) throw error; return data;
    },
    async pushSubscribe(sub, hour, tz, lang) {
      const j = sub.toJSON();
      const { error } = await need().rpc('push_subscribe', { ep: j.endpoint, key: j.keys.p256dh, sec: j.keys.auth, hr: hour, zone: tz, lng: lang });
      if (error) throw error;
    },
    async pushUnsubscribe(endpoint) {
      const { error } = await need().rpc('push_unsubscribe', { ep: endpoint });
      if (error) throw error;
    },
    async myTotals() {
      if (!session) return null;
      const { count, error } = await sb.from('entries').select('id', { count: 'exact', head: true });
      if (error) throw error; return count;
    },

    // Chamado quando um +1 é registrado AGORA (não vale pra "outro horário").
    async onLocalAdd(ts) {
      await init().catch(() => {});
      if (!session || !client()) return { ok: false, skipped: true };
      try {
        const { data, error } = await sb.from('entries').insert({ user_id: session.user.id }).select('id').single();
        if (error) throw error;
        const m = ids(); m[ts] = data.id;
        const cutoff = Date.now() - 86400000; for (const k in m) if (+k < cutoff) delete m[k];
        saveIds(m);
        return { ok: true };
      } catch (e) { return { ok: false, msg: msg(e) }; }
    },
    // Chamado ao desfazer/apagar um registro local
    async onLocalUndo(ts) {
      const m = ids(), id = m[ts];
      if (!id || !session || !client()) return;
      delete m[ts]; saveIds(m);
      try { await sb.from('entries').delete().eq('id', id); } catch {}
    },
  };
})();
