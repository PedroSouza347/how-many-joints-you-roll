// Rádio Brisa FM: reggae de Kevin MacLeod (incompetech.com), licença Creative Commons BY 4.0.
window.Radio = (() => {
  const ARTIST = 'Kevin MacLeod';
  const TRACKS = [
    { name: 'Montego', file: 'audio/montego.mp3', bpm: 73 },
    { name: 'Mandeville', file: 'audio/mandeville.mp3', bpm: 72 },
    { name: 'Yallahs', file: 'audio/yallahs.mp3', bpm: 67 },
    { name: 'Maccary Bay', file: 'audio/maccary-bay.mp3', bpm: 80 },
    { name: 'Gonna Start', file: 'audio/gonna-start.mp3', bpm: 73 },
    { name: 'Tea Roots', file: 'audio/tea-roots.mp3', bpm: 73 },
    { name: 'Easy Jam', file: 'audio/easy-jam.mp3', bpm: 84 },
    { name: 'Dub Feral', file: 'audio/dub-feral.mp3', bpm: 69 },
    { name: 'Sunday Dub', file: 'audio/sunday-dub.mp3', bpm: 102 },
  ];

  const audio = new Audio();
  audio.preload = 'none';
  let ctx = null, gain = null, volume = 0.8, cur = null, order = [], pos = -1, playing = false;
  const subs = [];

  // O volume passa por um GainNode porque o iPhone ignora audio.volume.
  function initGraph() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaElementSource(audio);
      gain = ctx.createGain(); gain.gain.value = volume;
      src.connect(gain); gain.connect(ctx.destination);
    } catch { ctx = null; gain = null; audio.volume = volume; }
  }

  function shuffle() {
    const last = order[order.length - 1];
    order = TRACKS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    if (order[0] === last) order.push(order.shift());
    pos = 0;
  }
  function load(i) { cur = TRACKS[i]; audio.src = cur.file; notify(); }
  function advance() { if (++pos >= order.length || pos < 0) shuffle(); load(order[pos]); }

  async function play() {
    initGraph();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    if (!cur) advance();
    try { await audio.play(); } catch (e) { playing = false; notify(); }
  }
  function pause() { audio.pause(); }
  function next() { const was = playing || !cur; advance(); if (was) play(); }
  function setVolume(v) {
    volume = v;
    if (gain) gain.gain.setTargetAtTime(v, ctx.currentTime, 0.03); else audio.volume = v;
  }

  audio.addEventListener('playing', () => { playing = true; notify(); });
  audio.addEventListener('pause', () => { playing = false; notify(); });
  audio.addEventListener('ended', () => { advance(); play(); });
  audio.addEventListener('error', () => { if (cur) setTimeout(() => { advance(); if (playing) play(); }, 800); });

  function notify() {
    const st = { playing, track: cur && cur.name, artist: ARTIST, bpm: cur && cur.bpm };
    subs.forEach((f) => f(st));
    if ('mediaSession' in navigator && cur) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: cur.name, artist: ARTIST, album: 'Brisa FM' });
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
