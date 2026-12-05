// Idiomas: português (original), inglês e espanhol.
// O texto em português é a própria chave: T('Hoje') -> 'Today' / 'Hoy'.
window.I18N = (() => {
  const KEY = 'quantos-becks-lang';
  const LANGS = { pt: 'Português', en: 'English', es: 'Español' };
  const LOCALES = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };
  const detect = () => {
    let s = null; try { s = localStorage.getItem(KEY); } catch {}
    if (s && LANGS[s]) return s;
    const n = (navigator.language || 'pt').toLowerCase();
    return n.startsWith('pt') ? 'pt' : n.startsWith('es') ? 'es' : 'en';
  };
  const lang = detect();
  const dicts = { en: {}, es: {} }, contents = {};
  const norm = (s) => String(s).replace(/\s+/g, ' ').trim();

  function T(s, p) {
    let r = s;
    if (lang !== 'pt') { const d = dicts[lang]; r = (d && (d[s] ?? d[norm(s)])) ?? s; }
    if (p) r = r.replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m));
    return r;
  }

  // Traduz o HTML fixo da página (textos, placeholders e rótulos).
  const ATTRS = ['placeholder', 'aria-label', 'title'];
  function applyDom(root = document.body) {
    if (lang === 'pt' || !root) return;
    const d = dicts[lang];
    root.querySelectorAll('[data-t]').forEach((el) => { const k = norm(el.innerHTML); if (d[k] != null) el.innerHTML = d[k]; });
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && (n.parentElement.closest('script,style,[data-t]')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const k = norm(n.nodeValue); if (!k || d[k] == null) continue;
      const m = n.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/);
      n.nodeValue = m[1] + d[k] + m[2];
    }
    ATTRS.forEach((a) => root.querySelectorAll(`[${a}]`).forEach((el) => { const k = norm(el.getAttribute(a)); if (d[k] != null) el.setAttribute(a, d[k]); }));
  }

  function setLang(l) { try { localStorage.setItem(KEY, l); } catch {} location.reload(); }

  return {
    T, lang, LANGS, applyDom, setLang,
    locale: LOCALES[lang],
    add(l, dict, content) { Object.assign(dicts[l], dict); if (content) contents[l] = content; },
    content(pt) { return lang === 'pt' || !contents[lang] ? pt : Object.assign({}, pt, contents[lang]); },
    has: (s) => lang === 'pt' || dicts[lang][s] != null,
  };
})();
window.T = window.I18N.T;
