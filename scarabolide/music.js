'use strict';
// Musique des menus, composée pour Scarabolide : une boucle de seize mesures entièrement synthétisée (aucun fichier son).
// Partie A (mi mineur) : le thème ; partie B : plus ample, avec un bourdonnement en arpèges. Muette pendant les matchs.

const MUSIC = (() => {
  const BPM = 108, STEP = 60 / BPM / 4, BAR = 16;
  // accords d'une mesure : la nappe (quatre notes) et la fondamentale de la basse
  const CHORDS = {
    Em7: { pad: [52, 55, 59, 62], bass: 40 }, Cmaj7: { pad: [48, 52, 55, 59], bass: 36 }, G: { pad: [55, 59, 62, 67], bass: 43 }, D: { pad: [50, 54, 57, 62], bass: 38 },
    Am7: { pad: [57, 60, 64, 67], bass: 45 }, Bm7: { pad: [59, 62, 66, 69], bass: 47 }, B7: { pad: [51, 54, 57, 59], bass: 35 }
  };
  // le thème : pour chaque mesure, l'accord puis les notes [pas (double croche), hauteur MIDI, durée en pas]
  const SONG = [
    ['Em7', [[0, 71, 2], [3, 74, 1], [4, 76, 4], [10, 74, 2], [12, 71, 2], [14, 69, 2]]],
    ['Cmaj7', [[0, 67, 4], [6, 64, 2], [8, 67, 2], [10, 69, 2], [12, 71, 4]]],
    ['G', [[0, 74, 2], [3, 71, 1], [4, 74, 4], [10, 79, 2], [12, 76, 2], [14, 74, 2]]],
    ['D', [[0, 69, 6], [8, 71, 2], [10, 69, 2], [12, 66, 4]]],
    ['Em7', [[0, 71, 2], [3, 74, 1], [4, 76, 4], [10, 79, 2], [12, 81, 2], [14, 79, 2]]],
    ['Cmaj7', [[0, 76, 4], [6, 74, 2], [8, 76, 2], [10, 74, 2], [12, 71, 4]]],
    ['Am7', [[0, 72, 3], [3, 76, 3], [6, 81, 2], [8, 79, 4], [12, 76, 4]]],
    ['D', [[0, 78, 4], [4, 74, 4], [8, 69, 4], [14, 74, 2]]],
    ['Cmaj7', [[0, 76, 8], [10, 74, 2], [12, 72, 4]]],
    ['D', [[0, 74, 8], [10, 76, 2], [12, 78, 4]]],
    ['Bm7', [[0, 78, 6], [6, 76, 2], [8, 74, 4], [12, 71, 4]]],
    ['Em7', [[0, 79, 10], [12, 78, 2], [14, 76, 2]]],
    ['Cmaj7', [[0, 76, 8], [10, 79, 2], [12, 76, 4]]],
    ['D', [[0, 78, 8], [10, 81, 2], [12, 78, 4]]],
    ['Am7', [[0, 76, 4], [4, 72, 4], [8, 69, 4], [12, 72, 4]]],
    ['B7', [[0, 75, 6], [8, 78, 4], [12, 71, 4]]]
  ];
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  let A = null, bus = null, echo = null, noise = null, step = 0, next = 0, playing = false, muted = 0;

  // bus de la musique, écho du thème et bruit de la batterie, dans le contexte donné
  function init(ctx, dest, gain = 0) {
    A = ctx; bus = A.createGain(); bus.gain.value = gain; bus.connect(dest);
    const d = A.createDelay(1), fb = A.createGain(), lp = A.createBiquadFilter(), wet = A.createGain();
    d.delayTime.value = STEP * 3; fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2200; wet.gain.value = 0.3;
    echo = A.createGain(); echo.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(bus);
    noise = A.createBuffer(1, A.sampleRate, A.sampleRate); const data = noise.getChannelData(0); let seed = 22695477;
    for (let k = 0; k < data.length; k++) { seed = (seed * 1103515245 + 12345) % 2147483648; data[k] = seed / 1073741824 - 1; }
    step = 0; next = 0;
  }
  // enveloppe d'une note : attaque, chute vers le maintien, puis extinction
  function env(t, dur, peak, attack, decay, sustain, release, out = bus) {
    const g = A.createGain(), p = g.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + attack);
    p.setTargetAtTime(peak * sustain, t + attack, decay); p.setTargetAtTime(0, t + Math.max(attack, dur), release); g.connect(out); return g;
  }
  function osc(type, f, t, end, to, detune = 0) {
    const o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (detune) o.detune.value = detune; o.connect(to); o.start(t); o.stop(end); return o;
  }
  const filter = (type, f, q, to) => { const x = A.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
  function lead(t, m, len, soft) {
    const dur = len * STEP * 0.92, f = hz(m), g = env(t, dur, soft ? 0.12 : 0.17, 0.012, 0.09, 0.55, 0.06), lp = filter('lowpass', soft ? 1900 : 2600, 0.8, g), end = t + dur + 0.3;
    g.connect(echo);
    const a = osc('triangle', f, t, end, lp), q = A.createGain(); q.gain.value = 0.22; q.connect(lp); const b = osc('square', f, t, end, q, 7);
    if (len >= 6) { // un léger vibrato sur les notes tenues
      const v = A.createOscillator(), amt = A.createGain(); v.frequency.value = 5.4; amt.gain.setValueAtTime(0, t); amt.gain.linearRampToValueAtTime(f * 0.008, t + dur * 0.6);
      v.connect(amt); amt.connect(a.frequency); amt.connect(b.frequency); v.start(t); v.stop(end);
    }
  }
  function bass(t, m, len) {
    const dur = len * STEP * 0.85, g = env(t, dur, 0.3, 0.006, 0.08, 0.6, 0.03), lp = filter('lowpass', 520, 3, g), end = t + dur + 0.15;
    lp.frequency.setValueAtTime(900, t); lp.frequency.setTargetAtTime(330, t, 0.06);
    osc('sawtooth', hz(m), t, end, lp); osc('sine', hz(m), t, end, g);
  }
  function pad(t, notes, len, level) {
    const dur = len * STEP, g = env(t, dur, level, 0.22, 0.4, 0.8, 0.14), lp = filter('lowpass', 1150, 0.5, g), end = t + dur + 0.6;
    for (const m of notes) { osc('sawtooth', hz(m), t, end, lp, -8); osc('sawtooth', hz(m), t, end, lp, 8); }
  }
  function hiss(t, type, f, q, dur, level) {
    const s = A.createBufferSource(), g = A.createGain(); s.buffer = noise; g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(filter(type, f, q, g)); g.connect(bus); s.start(t, (t * 7.31) % 0.7, dur + 0.02);
  }
  function thump(t, from, to, dur, level, type = 'sine') {
    const g = A.createGain(), o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  const kick = t => thump(t, 150, 46, 0.2, 0.55);
  const snare = (t, level = 0.2) => { hiss(t, 'bandpass', 1900, 0.9, 0.16, level); thump(t, 220, 150, 0.09, level * 0.7, 'triangle'); };
  const hat = (t, open) => hiss(t, 'highpass', 7200, 0.7, open ? 0.14 : 0.035, open ? 0.07 : 0.055);

  // tout ce qui commence sur le pas donné, à l'instant t
  function play(n, t) {
    const bar = Math.floor(n / BAR) % SONG.length, s = n % BAR, [name, notes] = SONG[bar], chord = CHORDS[name], partB = bar >= 8, first = n < BAR * 2;
    if (s === 0) pad(t, chord.pad, BAR, partB ? 0.028 : 0.022);
    for (const [at, m, len] of notes) if (at === s && !(first && n < BAR)) lead(t, m, len, partB);
    // basse : fondamentale, octave et quinte sur un rythme syncopé
    const B = { 0: [0, 3], 3: [0, 2], 6: [12, 2], 8: [0, 3], 11: [7, 2], 14: [12, 2] }[s];
    if (B && !(partB && s === 3)) bass(t, chord.bass + B[0], B[1]);
    if (first) { if (s % 4 === 2) hat(t); return; } // deux mesures d'élan avant la batterie
    if (s === 0 || s === 8 || (s === 10 && bar % 2 === 1) || (s === 7 && bar % 4 === 3)) kick(t);
    if (s === 4 || s === 12) snare(t);
    if (bar % 8 === 7 && s >= 13) snare(t, 0.08 + (s - 13) * 0.05); // petit roulement avant de changer de partie
    if (s % 2 === 0) hat(t, s === 14); else if (partB) hat(t);
    // arpège qui bourdonne en partie B, une octave au-dessus de la nappe
    if (partB && s % 2 === 1) { const m = chord.pad[[0, 2, 1, 3][(s >> 1) % 4]] + 24, g = env(t, STEP * 0.7, 0.045, 0.004, 0.03, 0.2, 0.03); g.connect(echo); osc('square', hz(m), t, t + STEP * 1.6, filter('lowpass', 3000, 0.6, g)); }
  }
  // programme les notes jusqu'à l'instant donné
  function schedule(until) { while (next < until) { play(step, next); step = (step + 1) % (BAR * SONG.length); next += STEP; } }

  return {
    seconds: BAR * SONG.length * STEP, song: SONG, chords: CHORDS, init, schedule,
    // à chaque image : « want » dit si la musique doit jouer, level son volume de 0 à 1
    frame(snd, want, level) {
      const on = want && level > 0 && !!snd.ctx;
      if (!A) { if (!on) return; init(snd.ctx, snd.out); }
      const t = A.currentTime;
      if (on) {
        if (!playing) { playing = true; next = t + 0.08; if (t - muted > 4) step = 0; } // après un match, le morceau reprend au début
        if (next < t) next = t + 0.05; // après un à-coup, on ne rattrape pas les notes manquées
        bus.gain.setTargetAtTime(1.5 * level ** 1.6, t, 0.25); schedule(t + 0.35);
      } else if (playing) { playing = false; muted = t; bus.gain.setTargetAtTime(0, t, 0.12); }
    },
    get playing() { return playing; }
  };
})();
