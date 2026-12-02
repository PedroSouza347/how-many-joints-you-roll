// Cenas animadas do tutorial "Como bolar" (desenhos originais em SVG, animados pelo CSS).
window.TUT_SCENES = (() => {
  const svg = (inner) => `<svg class="sc" viewBox="0 0 240 150" aria-hidden="true">${inner}</svg>`;
  const PAPER = '#fff6e0', GLUE = '#ffe08a', CARD = '#e8c79a', CARD_D = '#a87b45', HERB = '#2bd87a', HERB_D = '#0a7a40';
  const herbDots = (n, x0, x1, y, cls, step) => Array.from({ length: n }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / (n - 1), dy = ((i * 7) % 5) - 2;
    return `<circle class="${cls}" style="animation-delay:${(i * step).toFixed(2)}s" cx="${x.toFixed(1)}" cy="${y + dy}" r="${5 + (i % 3)}" fill="${i % 2 ? HERB : '#1fb866'}" stroke="${HERB_D}" stroke-width="1"/>`;
  }).join('');

  return [
    // 1. Separe o kit
    svg(`
      <rect x="12" y="14" width="216" height="124" rx="16" fill="#3a1466" stroke="#7b3fc4" stroke-width="3"/>
      <g class="pop" style="animation-delay:0s">
        <rect x="30" y="32" width="118" height="44" rx="3" fill="${PAPER}"/><rect x="30" y="32" width="118" height="7" fill="${GLUE}"/>
        <text x="89" y="64" text-anchor="middle" font-size="11" font-weight="800" fill="#b48a55">SEDA</text></g>
      <g class="pop" style="animation-delay:.35s">
        <rect x="32" y="92" width="62" height="22" rx="3" fill="${CARD}" stroke="${CARD_D}" stroke-width="2"/>
        <path d="M40 92v22M48 92v22M56 92v22" stroke="${CARD_D}" stroke-width="1.5" opacity=".6"/></g>
      <g class="pop" style="animation-delay:.7s">
        <circle cx="185" cy="72" r="32" fill="#8d93a8" stroke="#545a6e" stroke-width="4"/>
        <circle cx="185" cy="72" r="20" fill="#c7ccd9"/><circle cx="185" cy="72" r="6" fill="#545a6e"/></g>
      <g class="pop" style="animation-delay:1.05s">${herbDots(6, 112, 150, 106, '', 0)}</g>`),

    // 2. Dichave
    svg(`
      <circle cx="120" cy="62" r="46" fill="#6f758a" stroke="#454b5e" stroke-width="4"/>
      <g class="spin">
        <circle cx="120" cy="62" r="38" fill="#b8bdcc" stroke="#545a6e" stroke-width="3"/>
        ${Array.from({ length: 8 }, (_, i) => `<rect x="117" y="27" width="6" height="12" rx="2" fill="#545a6e" transform="rotate(${i * 45} 120 62)"/>`).join('')}
        <circle cx="120" cy="62" r="9" fill="#545a6e"/></g>
      ${[92, 106, 120, 134, 148, 113, 127].map((x, i) => `<circle class="fall" style="animation-delay:${(i * 0.22).toFixed(2)}s" cx="${x}" cy="118" r="${3 + (i % 3)}" fill="${HERB}" stroke="${HERB_D}"/>`).join('')}`),

    // 3. Faça a piteira
    svg(`
      <rect x="24" y="50" width="150" height="40" rx="3" fill="${CARD}" stroke="${CARD_D}" stroke-width="2"/>
      <polyline class="draw" points="34,50 44,90 54,50 64,90 74,50 84,90" fill="none" stroke="${CARD_D}" stroke-width="3" stroke-linejoin="round"/>
      <path class="arrow" d="M150 70 h20" stroke="#ffd60a" stroke-width="4" stroke-linecap="round"/>
      <g class="late">
        <circle cx="204" cy="70" r="22" fill="${CARD}" stroke="${CARD_D}" stroke-width="3"/>
        <circle cx="204" cy="70" r="14" fill="none" stroke="${CARD_D}" stroke-width="2"/>
        <path d="M194 70 l5 -8 l5 16 l5 -16 l5 8" fill="none" stroke="${CARD_D}" stroke-width="2.5" stroke-linejoin="round"/></g>`),

    // 4. Monte
    svg(`
      <rect x="16" y="42" width="208" height="66" rx="3" fill="${PAPER}" stroke="#d9cfb8"/>
      <rect x="16" y="42" width="208" height="8" fill="${GLUE}"/>
      <rect x="20" y="58" width="28" height="38" rx="7" fill="${CARD}" stroke="${CARD_D}" stroke-width="2"/>
      ${herbDots(11, 60, 210, 78, 'seed', 0.14)}`),

    // 5. Modele
    svg(`
      <path d="M22 60 Q120 128 218 60 L218 70 Q120 140 22 70Z" fill="${PAPER}" stroke="#d9cfb8"/>
      <rect class="squish" x="38" y="60" width="166" height="28" rx="14" fill="${HERB}" stroke="${HERB_D}" stroke-width="2"/>
      <path d="M30 74 Q120 118 210 74" fill="none" stroke="#d9cfb8" stroke-width="2"/>
      <g class="thumb"><ellipse cx="88" cy="50" rx="17" ry="12" fill="#f2b38a" stroke="#b97553" stroke-width="2"/><path d="M80 47 q8 -6 16 0" stroke="#b97553" fill="none"/></g>
      <g class="thumb" style="animation-delay:.3s"><ellipse cx="154" cy="50" rx="17" ry="12" fill="#f2b38a" stroke="#b97553" stroke-width="2"/><path d="M146 47 q8 -6 16 0" stroke="#b97553" fill="none"/></g>
      <text x="120" y="140" text-anchor="middle" font-size="12" font-weight="800" fill="#ffd60a">⇅ rola pra frente e pra trás</text>`),

    // 6. Feche
    svg(`
      <rect x="20" y="62" width="200" height="36" rx="18" fill="${PAPER}" stroke="#d9cfb8" stroke-width="2"/>
      <rect x="20" y="62" width="32" height="36" rx="6" fill="${CARD}" stroke="${CARD_D}" stroke-width="2"/>
      <line x1="56" y1="68" x2="214" y2="68" stroke="${GLUE}" stroke-width="5" stroke-linecap="round"/>
      <line class="wet" x1="56" y1="68" x2="214" y2="68" stroke="#7fd6ff" stroke-width="5" stroke-linecap="round"/>
      <g class="lick"><ellipse cx="56" cy="50" rx="15" ry="10" fill="#ff6b9a" stroke="#c2185b" stroke-width="2"/><path d="M56 43 v10" stroke="#c2185b" stroke-width="2"/></g>`),

    // 7. Finalize
    svg(`
      <polygon points="26,64 26,88 196,98 196,54" fill="${PAPER}" stroke="#d9cfb8" stroke-width="2"/>
      <rect x="26" y="64" width="30" height="24" rx="3" fill="${CARD}" stroke="${CARD_D}" stroke-width="2"/>
      <g class="twist"><polygon points="196,58 222,76 196,94" fill="${PAPER}" stroke="#d9cfb8" stroke-width="2"/><path d="M200 66 l12 10 l-12 10" stroke="#d9cfb8" fill="none"/></g>
      ${[[60, 34, 0], [150, 28, 0.5], [212, 40, 1], [100, 124, 0.25], [190, 122, 0.75]].map(([x, y, d]) => `<text class="spark" style="animation-delay:${d}s" x="${x}" y="${y}" font-size="20" fill="#ffd60a" text-anchor="middle">✦</text>`).join('')}`),
  ];
})();
