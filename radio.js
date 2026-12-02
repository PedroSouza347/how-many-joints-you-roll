// Rádio Brisa FM: reggae original gerado ao vivo com Web Audio (sem samples, sem copyright).
window.Radio = (() => {
  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // progressões: [deslocamento em semitons, 'M' maior | 'm' menor]
  const PROGS = {
    minA: [[0, 'm'], [5, 'm']],
    minB: [[0, 'm'], [10, 'M'], [8, 'M'], [10, 'M']],
    minC: [[0, 'm'], [7, 'm'], [5, 'm'], [7, 'm']],
    majA: [[0, 'M'], [5, 'M'], [7, 'M'], [5, 'M']],
    majB: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']],
    majC: [[0, 'M'], [5, 'M']],
  };
  // linhas de baixo: [passo (0-15), grau, duração em passos]
  const BASS = {
    drop: [[2, 'R', 2], [4, 'R', 1], [6, '5', 2], [10, '3', 2], [12, 'R', 3]],
    walk: [[0, 'R', 2], [3, 'R', 1], [6, '5', 2], [8, '8', 2], [11, '5', 1], [12, '3', 2], [14, '4', 2]],
    root: [[0, 'R', 4], [6, 'R', 1], [7, '3', 1], [8, '5', 4], [14, 'L5', 2]],
  };
  const TRACKS = [
    { name: 'Brisa do Mar', bpm: 74, root: 45, prog: 'minA', bpc: 2, beat: 'onedrop', bass: 'drop', skank: 'single', dub: 0.35, melody: true, seed: 11 },
    { name: 'Sol de Domingo', bpm: 78, root: 43, prog: 'majA', bpc: 1, beat: 'rockers', bass: 'walk', skank: 'double', dub: 0.25, melody: true, seed: 22 },
    { name: 'Dub da Laje', bpm: 70, root: 40, prog: 'minC', bpc: 2, beat: 'onedrop', bass: 'root', skank: 'single', dub: 0.6, melody: false, seed: 33 },
    { name: 'Onda Verde', bpm: 82, root: 50, prog: 'majB', bpc: 1, beat: 'steppers', bass: 'walk', skank: 'double', dub: 0.3, melody: true, seed: 44 },
    { name: 'Fumaça Lenta', bpm: 68, root: 47, prog: 'minB', bpc: 1, beat: 'onedrop', bass: 'drop', skank: 'single', dub: 0.5, melody: true, seed: 55 },
    { name: 'Luar no Quintal', bpm: 76, root: 48, prog: 'majC', bpc: 2, beat: 'rockers', bass: 'root', skank: 'single', dub: 0.4, melody: true, seed: 66 },
    { name: 'Raiz Profunda', bpm: 72, root: 42, prog: 'minA', bpc: 2, beat: 'steppers', bass: 'root', skank: 'double', dub: 0.45, melody: false, seed: 77 },
    { name: 'Ladeira Abaixo', bpm: 80, root: 45, prog: 'majB', bpc: 1, beat: 'onedrop', bass: 'walk', skank: 'single', dub: 0.3, melody: true, seed: 88 },
  ];
  const BARS = 36; // ~2 min por faixa

  let ctx, master, comp, drumBus, delay, delayFb, delayIn, verbIn, noiseBuf;
  let playing = false, timer = null, cur = null, order = [], orderPos = 0;
  let bar = 0, step = 0, nextTime = 0, barRand = Math.random, phrases = {};
  let volume = 0.8;
  const subs = [];

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0;
    master.connect(comp); comp.connect(ctx.destination);

    drumBus = ctx.createGain(); drumBus.gain.value = 0.9; drumBus.connect(master);

    // eco dub
    delayIn = ctx.createGain();
    delay = ctx.createDelay(2);
    delayFb = ctx.createGain(); delayFb.gain.value = 0.38;
    const dFilt = ctx.createBiquadFilter(); dFilt.type = 'bandpass'; dFilt.frequency.value = 1300; dFilt.Q.value = 0.8;
    delayIn.connect(delay); delay.connect(dFilt); dFilt.connect(delayFb); delayFb.connect(delay); dFilt.connect(master);

    // reverb
    const conv = ctx.createConvolver();
    const len = ctx.sampleRate * 2.4, imp = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    conv.buffer = imp;
    verbIn = ctx.createGain(); verbIn.gain.value = 0.3; verbIn.connect(conv); conv.connect(master);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  const env = (g, t, peak, a, d) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  };
  const noise = (t, dur) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.start(t); s.stop(t + dur); return s; };

  // ---------- instrumentos ----------
  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    env(g, t, 0.95, 0.003, 0.4);
    o.connect(g); g.connect(drumBus); o.start(t); o.stop(t + 0.45);
  }
  function rim(t, vel = 1) {
    const n = noise(t, 0.1), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 3;
    env(g, t, 0.4 * vel, 0.002, 0.07);
    n.connect(f); f.connect(g); g.connect(drumBus);
    const s = ctx.createGain(); s.gain.value = cur.dub * 0.7; g.connect(s); s.connect(delayIn);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 1700;
    env(og, t, 0.12 * vel, 0.001, 0.03); o.connect(og); og.connect(drumBus); o.start(t); o.stop(t + 0.06);
  }
  function hat(t, vel = 1, open = false) {
    const n = noise(t, 0.2), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 7500;
    env(g, t, 0.08 * vel, 0.001, open ? 0.16 : 0.035);
    n.connect(f); f.connect(g); g.connect(drumBus);
  }
  function chordNotes(off, minor, lo = 58, hi = 66) {
    let base = cur.root + off; while (base < lo) base += 12; while (base > hi) base -= 12;
    return [base, base + (minor ? 3 : 4), base + 7];
  }
  function skank(t, notes, vel = 1) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.Q.value = 1;
    f.frequency.setValueAtTime(3600, t); f.frequency.exponentialRampToValueAtTime(1100, t + 0.12);
    env(g, t, vel, 0.004, 0.12);
    notes.forEach((m) => [-6, 6].forEach((cents) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = cents; og.gain.value = 0.045;
      o.connect(og); og.connect(f); o.start(t); o.stop(t + 0.2);
    }));
    f.connect(g); g.connect(master);
    const s = ctx.createGain(); s.gain.value = cur.dub * 0.5; g.connect(s); s.connect(delayIn);
    g.connect(verbIn);
  }
  function organ(t, notes) {
    const g = ctx.createGain(); env(g, t, 1, 0.01, 0.17);
    notes.forEach((m) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.value = mtof(m); og.gain.value = 0.035; o.connect(og); og.connect(g); o.start(t); o.stop(t + 0.25); });
    g.connect(master); g.connect(verbIn);
  }
  function bassNote(t, m, dur) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 420;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.55, t + 0.015);
    g.gain.setValueAtTime(0.5, t + Math.max(0.03, dur - 0.04));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    [['sine', 1], ['triangle', 0.35]].forEach(([type, lvl]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = mtof(m); og.gain.value = lvl;
      o.connect(og); og.connect(f); o.start(t); o.stop(t + dur + 0.1);
    });
    f.connect(g); g.connect(master);
  }
  function melodica(t, m, dur) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = mtof(m);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.value = mtof(m) * 0.006;
    lfo.connect(lg); lg.connect(o.frequency);
    f.type = 'lowpass'; f.frequency.value = 1700; f.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.07, t + 0.03);
    g.gain.setValueAtTime(0.065, t + Math.max(0.05, dur - 0.05));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    o.connect(f); f.connect(g); g.connect(master); g.connect(verbIn);
    const s = ctx.createGain(); s.gain.value = cur.dub * 0.8; g.connect(s); s.connect(delayIn);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.15); lfo.stop(t + dur + 0.15);
  }

  // ---------- composição ----------
  function phraseFor(sec) {
    const key = cur.seed * 100 + sec;
    if (phrases[key]) return phrases[key];
    const r = rng(key), minor = PROGS[cur.prog][0][1] === 'm';
    const scale = minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
    const arr = Array(32).fill(null); let deg = 4;
    for (let i = 0; i < 32; i += 2) {
      if (r() < 0.45) {
        deg = Math.max(0, Math.min(9, deg + Math.round((r() - 0.5) * 3)));
        arr[i] = { m: cur.root + 12 + scale[deg % 5] + 12 * Math.floor(deg / 5), len: i >= 28 ? 4 : r() < 0.5 ? 2 : 3 };
      }
    }
    return (phrases[key] = arr);
  }

  function scheduleStep(s, t) {
    const tr = cur, sd = 60 / tr.bpm / 4;
    const sw = s % 4 === 2 ? sd * 0.22 : 0, ts = t + sw;
    const prog = PROGS[tr.prog], [off, q] = prog[Math.floor(bar / tr.bpc) % prog.length], minor = q === 'm';
    const intro = bar < 2, brk = bar >= 16 && bar < 20, last = bar >= BARS - 1;

    if (s === 0) {
      barRand = rng(tr.seed * 1000 + bar);
      if (bar === 16) delayFb.gain.setTargetAtTime(0.62, t, 0.1);
      if (bar === 20 || bar === 0) delayFb.gain.setTargetAtTime(0.38, t, 0.1);
    }

    // bateria
    if (tr.beat === 'onedrop' && s === 8) { kick(t); rim(t); }
    if (tr.beat === 'steppers') { if (s % 4 === 0) kick(t); if (s === 8) rim(t); }
    if (tr.beat === 'rockers') { if (s === 0 || s === 8 || (s === 10 && barRand() < 0.4)) kick(t); if (s === 8) rim(t); }
    if (s % 2 === 0) hat(ts, s % 4 === 0 ? 0.6 : 1, s === 14 && barRand() < 0.25);
    if (bar % 8 === 7 && s >= 13) rim(t, 0.6 + (s - 13) * 0.2);

    // skank e órgão
    if (!brk && !last) {
      const notes = chordNotes(off, minor);
      if (s === 4 || s === 12) skank(t, notes, 1);
      if (tr.skank === 'double' && (s === 6 || s === 14)) skank(ts, notes, 0.55);
      if (tr.skank === 'single' && (s === 6 || s === 14)) organ(ts, chordNotes(off, minor, 52, 60));
    }

    // baixo
    if (!intro && !last) {
      BASS[tr.bass].forEach(([st, deg, len]) => {
        if (st !== s) return;
        let m = tr.root + off; while (m > 50) m -= 12;
        m += { R: 0, '5': 7, '8': 12, '3': minor ? 3 : 4, '4': 5, L5: -5 }[deg];
        bassNote(st % 4 === 2 ? ts : t, m, len * sd * 0.92);
      });
    }

    // melodia
    if (tr.melody && ((bar >= 8 && bar < 16) || (bar >= 24 && bar < 32))) {
      const sec = bar < 16 ? 8 : 24, n = phraseFor(sec)[((bar - sec) % 2) * 16 + s];
      if (n) melodica(ts, n.m, n.len * sd);
    }
  }

  function scheduler() {
    const ahead = document.hidden ? 1.5 : 0.2;
    while (nextTime < ctx.currentTime + ahead) {
      scheduleStep(step, nextTime);
      nextTime += 60 / cur.bpm / 4;
      if (++step >= 16) { step = 0; if (++bar >= BARS) advanceTrack(); }
    }
  }

  // ---------- rádio ----------
  function shuffle() {
    order = TRACKS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    orderPos = 0;
  }
  function setTrack(i) { cur = TRACKS[i]; bar = 0; step = 0; phrases = {}; notify(); }
  function advanceTrack() {
    if (++orderPos >= order.length) { const prev = order[order.length - 1]; shuffle(); if (order[0] === prev) order.push(order.shift()); }
    setTrack(order[orderPos]);
  }

  function play() {
    if (!ctx) init();
    ctx.resume();
    if (!cur) { shuffle(); setTrack(order[0]); }
    nextTime = ctx.currentTime + 0.08;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(volume, ctx.currentTime, 0.2);
    clearInterval(timer); timer = setInterval(scheduler, 25);
    playing = true; notify();
  }
  function pause() {
    if (!ctx || !playing) return;
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    clearInterval(timer); playing = false; notify();
    setTimeout(() => { if (!playing) ctx.suspend(); }, 400);
  }
  function next() {
    if (!cur) return play();
    advanceTrack();
    if (playing) nextTime = ctx.currentTime + 0.1; else play();
  }
  function setVolume(v) { volume = v; if (ctx && playing) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }

  function notify() {
    const st = { playing, track: cur && cur.name, bpm: cur && cur.bpm };
    subs.forEach((f) => f(st));
    if ('mediaSession' in navigator && cur) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: cur.name, artist: 'Brisa FM', album: 'Quantos becks você já enrolou?' });
        navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
      } catch {}
    }
  }
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', play);
      navigator.mediaSession.setActionHandler('pause', pause);
      navigator.mediaSession.setActionHandler('nexttrack', next);
    } catch {}
  }

  return {
    play, pause, next, setVolume,
    toggle: () => (playing ? pause() : play()),
    onChange: (f) => subs.push(f),
    get playing() { return playing; },
    tracks: TRACKS,
  };
})();
