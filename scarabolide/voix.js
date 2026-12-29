'use strict';
// Le commentateur : la voix française de l'appareil sur les moments forts, avec des phrases écrites pour le jeu.
// Sans voix française sur l'appareil, il se tait. Certaines voix de navigateur parlent depuis un serveur : avec elles,
// les pseudos des autres joueurs ne sont pas prononcés.
const VOIX = {
  voice: null, cur: null, until: 0, prio: 0, last: {}, phase: '', clock: 0, kicked: false,
  init() {
    if (!window.speechSynthesis) return;
    const choose = () => {
      const L = speechSynthesis.getVoices().filter(v => /^fr([-_]|$)/i.test(v.lang)), local = L.filter(v => v.localService), from = local.length ? local : L;
      this.voice = from.find(v => /^fr[-_]FR/i.test(v.lang) && /natural|premium|enhanced|amélior|thomas|am[ée]lie|audrey|daniel/i.test(v.name)) || from.find(v => /^fr[-_]FR/i.test(v.lang)) || from[0] || null;
    };
    choose(); speechSynthesis.addEventListener?.('voiceschanged', choose);
    // certains téléphones n'ouvrent la voix qu'à l'occasion d'un premier appui
    addEventListener('pointerdown', () => { if (this.on()) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } }, { once: true, capture: true });
  },
  on() { return !!this.voice && SET.voice && SET.sound && SET.vol > 0; },
  // une phrase de la liste, jamais deux fois la même de suite
  any(key, list) { let i = Math.random() * list.length | 0; if (list.length > 1 && i === this.last[key]) i = (i + 1) % list.length; this.last[key] = i; return list[i]; },
  // une annonce plus importante coupe la précédente, les autres attendent leur tour ou sont passées
  say(text, prio = 1) {
    if (!this.on() || document.hidden || !text) return;
    const now = performance.now();
    if (now < this.until && prio <= this.prio) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.voice = this.voice; u.lang = this.voice.lang; u.rate = 1.12; u.pitch = 1.03; u.volume = clamp(SET.vol / 100, 0, 1);
    u.onend = u.onerror = () => { if (this.cur === u) { this.cur = null; this.until = 0; } };
    this.cur = u; this.prio = prio; this.until = now + 6000; speechSynthesis.speak(u);
  },
  hush() { if (this.cur) { speechSynthesis.cancel(); this.cur = null; this.until = 0; } },
  // « Toi » se dit à part ; un pseudo en ligne n'est prononcé que par une voix de l'appareil
  name(c) { return !c ? '' : c.pid != null && !this.voice?.localService ? 'un joueur' : c.name; },
  // « de Cigale », mais « d’Alex »
  de(c) { const n = this.name(c); return /^[aeiouyàâéèêëîïôûh]/i.test(n) ? 'd’' + n : 'de ' + n; },
  goal(sc, helper, kmh) {
    const you = sc && isYou(sc), n = this.name(sc), t = G.lastTouch;
    if (AR.zone) {
      if (!sc) return this.say('Essai pour l’autre camp !', 3);
      let s = you ? this.any('tryyou', ['Essai ! Tu l’aplatis dans l’en-but !', 'Quelle percée ! L’essai est pour toi !']) : this.any('try', [`Essai ${this.de(sc)} !`, `${n} franchit la ligne ! Essai !`]);
      if (helper && Math.random() < 0.6) s += isYou(helper) ? ' Sur ta passe !' : ` Belle passe ${this.de(helper)}.`;
      return this.say(s, 3);
    }
    if (!sc) return this.say(this.any('own', ['Aïe, contre son camp !', 'Quelle malchance, un but contre son camp.', 'Oh non, dans ses propres filets !']), 3);
    if (sc.st.but === 3) return this.say(you ? 'Trois buts ! Tu signes le tour du chapeau !' : `Trois buts ! Le tour du chapeau pour ${n} !`, 3);
    if (G.over === 'extra') return this.say(this.any('gold', ['But en or ! Le match est plié !', you ? 'Le but en or est pour toi ! Fantastique !' : `But en or ${this.de(sc)} ! Quel final !`]), 3);
    if (t?.c === sc && t.air && t.y > 8) return this.say(you ? this.any('airyou', ['Quel aérien ! Magnifique !', 'Tu la claques en plein vol !']) : `Quel aérien ${this.de(sc)} !`, 3);
    if (kmh >= 95) return this.say(this.any('fast', [`Une frappe à ${kmh} kilomètres heure ! Imparable !`, `${kmh} kilomètres heure ! Un boulet de canon !`]), 3);
    let s = you ? this.any('you', ['But ! Tu trouves le fond des filets !', 'Et c’est ton but ! Quelle frappe !', 'Tu la mets au fond, superbe !', 'But pour toi ! Bien joué !'])
      : this.any('goal', [`But ${this.de(sc)} !`, `${n} fait trembler les filets !`, `C’est au fond ! Signé ${n} !`, `Quel but ${this.de(sc)} !`]);
    if (helper && Math.random() < 0.6) s += isYou(helper) ? ' Sur ta passe !' : ` Belle passe ${this.de(helper)}.`;
    this.say(s, 3);
  },
  feed(c, label) {
    if (!/Arrêt/.test(label)) return;
    const you = isYou(c);
    if (/héroïque/.test(label)) return this.say(you ? 'Arrêt héroïque ! Incroyable !' : `Arrêt héroïque ${this.de(c)} !`, 2);
    this.say(you ? this.any('saveyou', ['Quel arrêt !', 'Tu sauves ton camp !', 'Parade magnifique !']) : this.any('save', ['Quel arrêt !', `${this.name(c)} sauve son camp !`, 'Oh là là, quel réflexe !']), 2);
  },
  demo(v, by) {
    if (Math.random() > 0.55) return;
    this.say(isYou(by) ? this.any('demoyou', ['Boum ! Tu l’envoies en pièces !', 'Quel choc !']) : isYou(v) ? this.any('demome', ['Aïe, tu voles en éclats !', 'Quel choc ! Tu reviens dans un instant.']) : `Boum ! ${this.name(by)} pulvérise ${this.name(v)} !`, 1);
  },
  // Éjection : les chutes, puis la manche
  out(v, by) {
    if (isYou(v)) return this.say(this.any('outme', ['Aïe, tu tombes dans le miel !', 'C’est fini pour toi, cette manche !']), 2);
    if (by && isYou(by)) return this.say(this.any('outyou', ['Dehors ! Bien joué !', 'Tu l’envoies par-dessus bord !', 'Quel coup de pare-chocs !']), 2);
    const n = this.name(v);
    this.say(by ? `${this.name(by)} éjecte ${n} !` : this.any('fall', [`${n} tombe dans le miel !`, `Et voilà ${n} dans le vide !`]), 1);
  },
  round(c) { this.say(!c ? 'Manche nulle, personne ne reste debout !' : isYou(c) ? this.any('roundyou', ['Manche pour toi !', 'Il ne reste que toi, bravo !']) : `Manche pour ${this.name(c)} !`, 3); },
  post() { this.say(this.any('post', ['Sur le poteau !', 'Le montant ! Que c’était près !', 'Oh, sur la barre !', 'Ça passe à un cheveu !']), 2); },
  extra() { this.say(this.any('extra', ['Prolongation ! Le prochain but l’emporte !', 'Égalité parfaite ! On joue le but en or !']), 3); },
  end(team) {
    if (G.drill) return;
    if (AR.pit) { const top = standings()[0]; return this.say(isYou(top) ? 'C’est terminé ! Victoire pour toi !' : `C’est terminé ! ${this.name(top)} remporte la partie !`, 4); }
    const a = G.score[team], b = G.score[1 - team], who = TEAMS[team].name;
    this.say(this.any('end', [`Coup de sifflet final ! Les ${who} l’emportent ${a} à ${b} !`, `C’est terminé ! Victoire des ${who}, ${a} à ${b}.`]), 4);
  },
  // coup d'envoi et dernière minute se repèrent ici, chez l'hôte comme chez l'invité
  frame() {
    const p = G.demo ? 'menu' : G.phase;
    if (p === 'menu' || G.paused) this.hush();
    if (p === 'menu' || p === 'end') this.kicked = false;
    if (p === 'play' && this.phase === 'count' && !this.kicked && !G.drill) {
      this.kicked = true;
      if (!G.score[0] && !G.score[1]) this.say(AR.pit ? this.any('ffa', ['Que le dernier debout gagne !', 'Attention au vide, c’est parti !']) : this.any('start', ['C’est parti ! Bon match à tous !', 'Coup d’envoi ! Que le meilleur gagne !', 'Les moteurs grondent, c’est parti !']));
    }
    if (p === 'play' && G.timed && !G.over && !G.drill && this.clock > 60 && G.clock <= 60 && G.clock > 30) this.say(this.any('min', ['Dernière minute de jeu !', 'Plus qu’une minute !']), 2);
    this.phase = p; this.clock = G.clock;
  }
};
VOIX.init();
