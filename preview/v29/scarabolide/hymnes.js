'use strict';
// Les hymnes de but : de courts airs composés pour Scarabolide, synthétisés à la volée (aucun fichier son).
// Une note : [temps en battements, hauteur MIDI, durée en battements, force]. Un coup : [temps, 'grave' | 'claque' |
// 'cymbale', force]. Le timbre (voice) dit comment chaque note sonne ; bpm donne le tempo.

const ANTHEMS = {
  aucun: { name: 'Aucun' },
  clairon: { name: 'Clairon', voice: 'cuivre', bpm: 148, notes: [[0, 74, 0.22], [0.25, 74, 0.22, 0.8], [0.5, 81, 0.7], [1.25, 78, 0.22], [1.5, 79, 0.45], [2.25, 76, 0.22], [2.5, 81, 0.45], [3, 86, 2.4], [3, 81, 2.4, 0.6], [3, 78, 2.4, 0.6]],
    drums: [[0, 'grave', 0.8], [1.5, 'grave', 0.8], [3, 'cymbale', 0.7], [3, 'grave', 1]] },
  ruche: { name: 'La Ruche', voice: 'bourdon', bpm: 156, notes: [[0, 76, 0.22], [0.25, 79, 0.22], [0.5, 81, 0.22], [0.75, 83, 0.22], [1, 86, 0.45], [1.5, 83, 0.22], [1.75, 86, 0.22], [2, 88, 2.2], [0, 52, 2, 0.7], [2, 59, 2.2, 0.7]],
    drums: [[0, 'claque', 0.5], [1, 'claque', 0.5], [2, 'grave', 0.9]] },
  carillon: { name: 'Carillon', voice: 'cloche', bpm: 112, notes: [[0, 76, 1], [0.5, 83, 1], [1, 80, 1], [1.75, 85, 1], [2.5, 83, 1], [3.25, 88, 2.5], [3.25, 76, 2.5, 0.5]] },
  arcade: { name: 'Borne d’arcade', voice: 'puce', bpm: 172, notes: [[0, 72, 0.22], [0.25, 76, 0.22], [0.5, 79, 0.22], [0.75, 84, 0.22], [1, 71, 0.22], [1.25, 74, 0.22], [1.5, 79, 0.22], [1.75, 83, 0.22], [2, 72, 0.22], [2.25, 76, 0.22], [2.5, 79, 0.22], [2.75, 84, 0.22], [3, 88, 1.6], [3, 76, 1.6, 0.6]],
    drums: [[0, 'claque', 0.4], [1, 'claque', 0.4], [2, 'claque', 0.4], [3, 'grave', 0.9]] },
  guinguette: { name: 'Guinguette', voice: 'accordeon', bpm: 190, notes: [[0, 45, 0.6], [1, 60, 0.4, 0.5], [2, 64, 0.4, 0.5], [3, 40, 0.6], [4, 59, 0.4, 0.5], [5, 62, 0.4, 0.5], [6, 45, 0.6], [0, 76, 1], [1, 81, 0.5], [1.5, 80, 0.5], [2, 81, 1], [3, 83, 1], [4, 80, 1], [5, 76, 1], [6, 81, 2.6], [6, 72, 2.6, 0.6]] },
  tambours: { name: 'Tambours', voice: 'cuivre', bpm: 132, notes: [[4, 55, 1.6], [4, 62, 1.6, 0.7], [4, 67, 1.6, 0.7]],
    drums: [[0, 'grave', 1], [0.75, 'grave', 0.7], [1, 'claque', 0.8], [1.5, 'grave', 0.8], [2, 'claque', 0.9], [2.5, 'claque', 0.5], [2.75, 'claque', 0.5], [3, 'grave', 1], [3.25, 'grave', 0.8], [3.5, 'claque', 0.9], [3.75, 'claque', 0.9], [4, 'grave', 1.2], [4, 'cymbale', 1]] },
  sifflet: { name: 'Sifflet joyeux', voice: 'sifflet', bpm: 126, notes: [[0, 86, 0.4], [0.5, 90, 0.4], [1, 93, 0.8], [2, 90, 0.4], [2.5, 91, 0.4], [3, 95, 0.4], [3.5, 93, 2]],
    drums: [[0, 'claque', 0.35], [1, 'claque', 0.35], [2, 'claque', 0.35], [3, 'claque', 0.35]] },
  marimba: { name: 'Marimba', voice: 'bois', bpm: 128, notes: [[0, 72, 0.4], [0.5, 76, 0.4], [0.75, 79, 0.4], [1.5, 76, 0.4], [2, 77, 0.4], [2.5, 81, 0.4], [2.75, 79, 0.4], [3.5, 84, 1.5], [0, 48, 0.8], [2, 53, 0.8], [3.5, 48, 1.2]] },
  neon: { name: 'Néon', voice: 'neon', bpm: 112, notes: [[0, 69, 0.45], [0.5, 72, 0.45], [1, 76, 0.45], [1.5, 79, 0.9], [2.5, 77, 0.45], [3, 76, 2.2], [0, 45, 1.5, 0.8], [1.5, 41, 1.5, 0.8], [3, 45, 2.2, 0.8]],
    drums: [[0, 'grave', 0.8], [1, 'claque', 0.5], [2, 'grave', 0.8], [3, 'claque', 0.6], [3, 'cymbale', 0.4]] },
  orgue: { name: 'Orgue du stade', voice: 'orgue', bpm: 134, notes: [[0, 65, 0.45], [0.5, 72, 0.45], [1, 70, 0.45], [1.5, 74, 0.45], [2, 72, 0.45], [2.5, 77, 1.6], [2.5, 72, 1.6, 0.7], [2.5, 69, 1.6, 0.7], [4.5, 76, 0.22], [4.75, 77, 1.5], [4.75, 69, 1.5, 0.7]] }
};

const ANTHEM = (() => {
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  let bus = null, until = 0; // le dernier hymne lancé : un nouveau but le coupe

  // une enveloppe : attaque, maintien, puis extinction
  function env(A, out, t, dur, peak, attack = 0.015, release = 0.08) {
    const g = A.createGain(), p = g.gain; p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(peak, t + attack);
    p.setTargetAtTime(peak * 0.75, t + attack, 0.15); p.setTargetAtTime(0.0001, t + Math.max(attack, dur), release); g.connect(out); return g;
  }
  function osc(A, to, type, f, t, end, detune = 0) {
    const o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (detune) o.detune.value = detune; o.connect(to); o.start(t); o.stop(end); return o;
  }
  const low = (A, to, f, q = 0.8) => { const x = A.createBiquadFilter(); x.type = 'lowpass'; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
  const VOICES = {
    cuivre(A, out, t, f, dur, v) {
      const g = env(A, out, t, dur, 0.085 * v, 0.03, 0.09), lp = low(A, g, 700, 1.2), end = t + dur + 0.5;
      lp.frequency.setValueAtTime(600, t); lp.frequency.linearRampToValueAtTime(2800, t + 0.08); lp.frequency.setTargetAtTime(1700, t + 0.08, 0.2);
      osc(A, lp, 'sawtooth', f, t, end, -7); osc(A, lp, 'sawtooth', f, t, end, 7);
    },
    bourdon(A, out, t, f, dur, v) {
      const g = env(A, out, t, dur, 0.06 * v), lp = low(A, g, 3200), trem = A.createGain(), end = t + dur + 0.4;
      trem.gain.value = 0.7; trem.connect(lp); const lfo = A.createOscillator(), depth = A.createGain(); lfo.frequency.value = 28; depth.gain.value = 0.3; lfo.connect(depth).connect(trem.gain); lfo.start(t); lfo.stop(end);
      osc(A, trem, 'square', f, t, end, 4); osc(A, trem, 'sawtooth', f, t, end, -6);
    },
    cloche(A, out, t, f, dur, v) {
      for (const [k, amp, ring] of [[1, 0.16, 1.4], [2.76, 0.07, 0.7], [5.4, 0.03, 0.35]]) {
        const g = A.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(amp * v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + ring + dur * 0.3); g.connect(out);
        osc(A, g, 'sine', f * k, t, t + ring + dur * 0.3 + 0.05);
      }
    },
    puce(A, out, t, f, dur, v) {
      const g = env(A, out, t, dur, 0.05 * v, 0.003, 0.02); osc(A, g, 'square', f, t, t + dur + 0.15);
    },
    accordeon(A, out, t, f, dur, v) {
      const g = env(A, out, t, dur, 0.05 * v, 0.04, 0.05), lp = low(A, g, 2400), end = t + dur + 0.3;
      osc(A, lp, 'sawtooth', f, t, end, -11); osc(A, lp, 'sawtooth', f, t, end, 11); osc(A, lp, 'square', f, t, end);
    },
    sifflet(A, out, t, f, dur, v) {
      const g = env(A, out, t, dur, 0.13 * v, 0.05, 0.05), end = t + dur + 0.3, o = osc(A, g, 'sine', f, t, end);
      o.frequency.setValueAtTime(f * 0.94, t); o.frequency.linearRampToValueAtTime(f, t + 0.06);
      const lfo = A.createOscillator(), amt = A.createGain(); lfo.frequency.value = 6; amt.gain.value = f * 0.012; lfo.connect(amt).connect(o.frequency); lfo.start(t); lfo.stop(end);
    },
    bois(A, out, t, f, dur, v) {
      for (const [k, amp, ring] of [[1, 0.22, 0.45], [4, 0.07, 0.09]]) {
        const g = A.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(amp * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + ring + dur * 0.2); g.connect(out);
        osc(A, g, 'sine', f * k, t, t + ring + dur * 0.2 + 0.05);
      }
    },
    neon(A, out, t, f, dur, v) {
      const g = env(A, out, t, dur, 0.07 * v, 0.02, 0.12), lp = low(A, g, 500, 7), end = t + dur + 0.7;
      lp.frequency.setValueAtTime(350, t); lp.frequency.exponentialRampToValueAtTime(3600, t + Math.min(0.5, dur)); lp.frequency.setTargetAtTime(900, t + dur, 0.15);
      osc(A, lp, 'sawtooth', f, t, end, -9); osc(A, lp, 'sawtooth', f, t, end, 9);
    },
    orgue(A, out, t, f, dur, v) {
      const g = env(A, out, t, dur, 0.055 * v, 0.008, 0.04), end = t + dur + 0.2;
      for (const [k, amp] of [[1, 1], [2, 0.6], [3, 0.35], [4, 0.25], [6, 0.12]]) { const a = A.createGain(); a.gain.value = amp; a.connect(g); osc(A, a, 'sine', f * k, t, end); }
    }
  };
  function drum(A, out, t, kind, v) {
    if (kind === 'grave') {
      const g = A.createGain(); g.gain.setValueAtTime(0.32 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); g.connect(out);
      const o = osc(A, g, 'sine', 120, t, t + 0.32); o.frequency.exponentialRampToValueAtTime(45, t + 0.22); return;
    }
    const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), ring = kind === 'cymbale' ? 1.3 : 0.12;
    s.buffer = SND.noise; f.type = kind === 'cymbale' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'cymbale' ? 6500 : 1800;
    g.gain.setValueAtTime((kind === 'cymbale' ? 0.1 : 0.22) * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + ring);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + ring + 0.05);
  }
  return {
    // joue l'hymne `id` dans `at` secondes ; rend sa durée
    play(id, at = 0.55) {
      const a = Object.hasOwn(ANTHEMS, id) ? ANTHEMS[id] : null; if (!a?.notes || !SND.ctx || !SND.on) return 0;
      const A = SND.ctx, t0 = A.currentTime + at, beat = 60 / a.bpm;
      this.stop();
      bus = A.createGain(); bus.gain.value = 1.7; SND.place(bus, 0); // par-dessus la corne et la clameur
      let len = 0;
      for (const [t, m, d, v = 1] of a.notes) { VOICES[a.voice](A, bus, t0 + t * beat, hz(m), d * beat, v); len = Math.max(len, (t + d) * beat); }
      for (const [t, kind, v = 1] of a.drums || []) { drum(A, bus, t0 + t * beat, kind, v); len = Math.max(len, t * beat + 0.3); }
      until = t0 + len + 1.6;
      return len;
    },
    stop() {
      if (!bus || !SND.ctx) return; const b = bus; bus = null; const t = SND.ctx.currentTime;
      if (t < until) { b.gain.setTargetAtTime(0.0001, t, 0.05); setTimeout(() => b.disconnect(), 400); } else b.disconnect();
    }
  };
})();
