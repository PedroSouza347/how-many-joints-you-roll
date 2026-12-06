// Temas dos outros contadores: textos por idioma (temas/pt.js, en.js, es.js) e o visual de cada um.
(() => {
  const texts = {};
  // Enfeite em cima da cabeça do mascote (no lugar da folha do beck). A cabeça fica em (100,140), raio 58.
  const steam = (c) => `<g fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" opacity=".85">
      <path d="M78 74 Q68 58 78 44 Q88 30 78 16"/><path d="M100 70 Q90 52 100 36 Q110 20 100 6"/><path d="M122 74 Q112 58 122 44 Q132 30 122 16"/></g>`;
  const TOP = {
    cafe: steam('#f5e1c8') + `<g transform="translate(100 88) rotate(-20)"><ellipse rx="20" ry="27" fill="#6b3a17" stroke="#3b1d0a" stroke-width="3"/>
      <path d="M0 -24 Q-9 0 0 24" stroke="#3b1d0a" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>`,
    cigarro: `<g fill="#cbd5e1" stroke="#64748b" stroke-width="2.5" opacity=".95">
      <circle cx="74" cy="84" r="18"/><circle cx="100" cy="72" r="24"/><circle cx="128" cy="84" r="18"/><circle cx="112" cy="40" r="14"/><circle cx="92" cy="26" r="10"/></g>`,
    vape: `<g fill="none" stroke-linecap="round">
      <ellipse cx="100" cy="76" rx="34" ry="11" stroke="#22d3ee" stroke-width="6"/>
      <ellipse cx="100" cy="48" rx="25" ry="8" stroke="#a78bfa" stroke-width="5"/>
      <ellipse cx="100" cy="25" rx="16" ry="5" stroke="#f0abfc" stroke-width="4"/></g>`,
    bebida: `<g fill="#fffbeb" stroke="#d97706" stroke-width="2.5">
      <circle cx="68" cy="88" r="16"/><circle cx="92" cy="76" r="20"/><circle cx="118" cy="78" r="19"/><circle cx="138" cy="92" r="14"/>
      <circle cx="104" cy="50" r="9"/><circle cx="84" cy="44" r="6"/><circle cx="118" cy="34" r="5"/></g>`,
    geral: `<path d="M100 22 L111 56 L147 56 L118 77 L129 111 L100 90 L71 111 L82 77 L53 56 L89 56 Z"
      fill="#fde047" stroke="#ca8a04" stroke-width="4" stroke-linejoin="round" transform="translate(100 66) scale(.72) translate(-100 -66)"/>`,
  };
  // Cores da cabeça (claro, meio, escuro, contorno) e do fundo dos cartões.
  const META = {
    cafe: { head: ['#ffe0c0', '#b9773f', '#6b3a17', '#4a2410'], frame: ['#2b1408', '#5a2e12', '#8a5a2b'], theme: '#2b1408' },
    cigarro: { head: ['#f1f5f9', '#94a3b8', '#475569', '#334155'], frame: ['#0f172a', '#1e293b', '#115e59'], theme: '#0f172a' },
    vape: { head: ['#f5d0fe', '#c084fc', '#7e22ce', '#581c87'], frame: ['#1e0636', '#4c1d95', '#0e7490'], theme: '#1e0636' },
    bebida: { head: ['#fff3c4', '#f5b31b', '#b45309', '#78350f'], frame: ['#2a1505', '#7c2d12', '#b45309'], theme: '#2a1505' },
    geral: { head: ['#e0e7ff', '#818cf8', '#4338ca', '#312e81'], frame: ['#111038', '#312e81', '#4338ca'], theme: '#111038' },
  };
  window.TEMAS = {
    add(lang, obj) { texts[lang] = obj; },
    ids: Object.keys(META),
    // Conteúdo do tema no idioma atual, com o português como reserva.
    get(id) {
      const pt = texts.pt[id], l = (window.I18N && I18N.lang) || 'pt', tr = texts[l] && texts[l][id];
      return Object.assign({ id, top: TOP[id] }, META[id], pt, tr || {});
    },
  };
})();
