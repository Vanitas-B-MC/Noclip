// Tout le son est synthétisé avec la Web Audio API : bourdonnement des néons,
// pas, bruits lointains, balise de sortie, présence de l'entité, battements de cœur.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;
    this.muted = false;
    this.amb = null;
    this.ambNodes = [];
    this.oneShotTimer = 6;
    this.heartTimer = 0;
    this.whisperTimer = 8;
    try {
      const saved = JSON.parse(localStorage.getItem('noclip-audio') || '{}');
      if (typeof saved.volume === 'number') this.volume = saved.volume;
      this.muted = !!saved.muted;
    } catch {
      /* rien */
    }
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      this.noise = this.makeNoise(3);
      this.makeContinuous();
      if (this.amb) this.setLevel(this.amb);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  save() {
    try {
      localStorage.setItem('noclip-audio', JSON.stringify({ volume: this.volume, muted: this.muted }));
    } catch {
      /* rien */
    }
  }

  setVolume(v) {
    this.volume = v;
    if (this.master && !this.muted) this.master.gain.value = v;
    this.save();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
    this.save();
    return this.muted;
  }

  makeNoise(seconds) {
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  noiseSource(loop = true) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = loop;
    return s;
  }

  // Sons continus pilotés à chaque image (balise de sortie, entité)
  makeContinuous() {
    const c = this.ctx;
    // balise : deux notes douces qui pulsent
    this.beaconGain = c.createGain();
    this.beaconGain.gain.value = 0;
    this.beaconPan = c.createStereoPanner();
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.6;
    const lfoAmt = c.createGain();
    lfoAmt.gain.value = 0.5;
    const pulse = c.createGain();
    pulse.gain.value = 0.5;
    lfo.connect(lfoAmt).connect(pulse.gain);
    for (const f of [392, 587]) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(pulse);
      o.start();
    }
    pulse.connect(this.beaconGain).connect(this.beaconPan).connect(this.master);
    lfo.start();

    // entité : grondement grave + souffle
    this.entityGain = c.createGain();
    this.entityGain.gain.value = 0;
    this.entityPan = c.createStereoPanner();
    const drone = c.createOscillator();
    drone.type = 'sawtooth';
    drone.frequency.value = 43;
    const drone2 = c.createOscillator();
    drone2.type = 'sawtooth';
    drone2.frequency.value = 45.5;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    drone.connect(lp);
    drone2.connect(lp);
    const breath = this.noiseSource();
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 700;
    bp.Q.value = 0.8;
    const breathGain = c.createGain();
    breathGain.gain.value = 0.25;
    const breathLfo = c.createOscillator();
    breathLfo.frequency.value = 0.35;
    breathLfo.connect(breathGain.gain);
    breath.connect(bp).connect(breathGain);
    lp.connect(this.entityGain);
    breathGain.connect(this.entityGain);
    this.entityGain.connect(this.entityPan).connect(this.master);
    drone.start();
    drone2.start();
    breath.start();
    breathLfo.start();
  }

  // Ambiance d'un niveau
  setLevel(amb) {
    this.amb = amb;
    if (!this.ctx) return;
    const c = this.ctx;
    for (const n of this.ambNodes) {
      try {
        n.stop?.();
        n.disconnect();
      } catch {
        /* déjà arrêté */
      }
    }
    this.ambNodes = [];
    const out = c.createGain();
    out.gain.value = 1;
    out.connect(this.master);
    this.ambOut = out;
    this.ambNodes.push(out);

    // bourdonnement des néons (secteur 50 Hz + harmoniques)
    if (amb.hum) {
      const g = c.createGain();
      g.gain.value = 0.035 * amb.hum;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      for (const [f, type, v] of [[50, 'sawtooth', 1], [100, 'sine', 0.6], [150, 'square', 0.08]]) {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = f;
        const og = c.createGain();
        og.gain.value = v;
        o.connect(og).connect(lp);
        o.start();
        this.ambNodes.push(o, og);
      }
      lp.connect(g).connect(out);
      this.humGain = g;
      this.humBase = g.gain.value;
      this.ambNodes.push(g, lp);
    }
    // grésillement aigu
    if (amb.hiss) {
      const n = this.noiseSource();
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 5200;
      bp.Q.value = 1.2;
      const g = c.createGain();
      g.gain.value = 0.006 * amb.hiss;
      n.connect(bp).connect(g).connect(out);
      n.start();
      this.ambNodes.push(n, bp, g);
    }
    // grondement sourd
    if (amb.rumble) {
      const n = this.noiseSource();
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 90;
      const g = c.createGain();
      g.gain.value = 0.18 * amb.rumble;
      n.connect(lp).connect(g).connect(out);
      n.start();
      this.ambNodes.push(n, lp, g);
    }
    // bourdonnement électrique modulé
    if (amb.electrique) {
      const o = c.createOscillator();
      o.type = 'square';
      o.frequency.value = 100;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900;
      const g = c.createGain();
      g.gain.value = 0.01 * amb.electrique;
      const lfo = c.createOscillator();
      lfo.frequency.value = 7;
      const lg = c.createGain();
      lg.gain.value = 0.006 * amb.electrique;
      lfo.connect(lg).connect(g.gain);
      o.connect(bp).connect(g).connect(out);
      o.start();
      lfo.start();
      this.ambNodes.push(o, bp, g, lfo, lg);
    }
  }

  // ------------------------------------------------------------ Bruitages
  env(node, t, attack, decay, peak) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(peak, t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  burst({ freq = 800, type = 'lowpass', q = 1, dur = 0.15, vol = 0.2, pan = 0, delay = 0 }) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const n = this.noiseSource(false);
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    const p = c.createStereoPanner();
    p.pan.value = pan;
    this.env(g, t, 0.005, dur, vol);
    n.connect(f).connect(g).connect(p).connect(this.master);
    n.start(t, Math.random() * 2, dur + 0.1);
  }

  tone({ freq = 440, type = 'sine', dur = 0.3, vol = 0.1, pan = 0, delay = 0, slide = null, attack = 0.01 }) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = c.createGain();
    const p = c.createStereoPanner();
    p.pan.value = pan;
    this.env(g, t, attack, dur, vol);
    o.connect(g).connect(p).connect(this.master);
    o.start(t);
    o.stop(t + attack + dur + 0.05);
  }

  footstep(surface, running) {
    const v = running ? 1.4 : 1;
    const pan = (Math.random() - 0.5) * 0.2;
    switch (surface) {
      case 'moquette':
        this.burst({ freq: 380, dur: 0.12, vol: 0.12 * v, pan });
        this.burst({ freq: 2200, type: 'bandpass', q: 2, dur: 0.05, vol: 0.015 * v, pan, delay: 0.02 }); // moquette humide
        break;
      case 'metal':
        this.burst({ freq: 1400, type: 'bandpass', q: 6, dur: 0.12, vol: 0.12 * v, pan });
        this.tone({ freq: 210 + Math.random() * 40, type: 'triangle', dur: 0.15, vol: 0.03 * v, pan });
        break;
      case 'carrelage':
        this.burst({ freq: 2600, type: 'bandpass', q: 3, dur: 0.06, vol: 0.12 * v, pan });
        break;
      default: // béton
        this.burst({ freq: 900, dur: 0.08, vol: 0.18 * v, pan });
        this.burst({ freq: 3000, type: 'bandpass', q: 4, dur: 0.04, vol: 0.03 * v, pan });
    }
  }

  // Bruits lointains aléatoires selon le niveau
  randomOneShot() {
    const a = this.amb;
    if (!a) return;
    const pool = [];
    if (a.pas) pool.push(['pas', a.pas]);
    if (a.gouttes) pool.push(['goutte', a.gouttes]);
    if (a.metal) pool.push(['metal', a.metal]);
    if (a.electrique) pool.push(['crepite', a.electrique]);
    if (a.rumble) pool.push(['coup', a.rumble * 0.5]);
    if (!pool.length) return;
    const total = pool.reduce((s, p) => s + p[1], 0);
    let r = Math.random() * total;
    const kind = pool.find((p) => (r -= p[1]) <= 0)?.[0] || pool[0][0];
    const pan = (Math.random() - 0.5) * 1.6;
    if (kind === 'pas') {
      // quelqu'un marche... quelque part
      const n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) this.burst({ freq: 300, dur: 0.1, vol: 0.05, pan, delay: i * 0.55 });
    } else if (kind === 'goutte') {
      this.tone({ freq: 1400 + Math.random() * 900, dur: 0.12, vol: 0.05, pan, slide: 700 });
    } else if (kind === 'metal') {
      for (let i = 0; i < 3; i++) {
        this.tone({ freq: 160 + Math.random() * 60, type: 'triangle', dur: 0.6, vol: 0.06, pan, delay: i * 0.35 });
        this.tone({ freq: 440 + Math.random() * 200, type: 'sine', dur: 0.5, vol: 0.03, pan, delay: i * 0.35 });
      }
    } else if (kind === 'crepite') {
      for (let i = 0; i < 8; i++) this.burst({ freq: 3000 + Math.random() * 3000, type: 'bandpass', q: 3, dur: 0.02, vol: 0.08, pan, delay: Math.random() * 0.6 });
    } else {
      this.burst({ freq: 120, dur: 0.5, vol: 0.25, pan });
    }
  }

  pickup(kind) {
    if (kind === 'eau') {
      this.tone({ freq: 520, dur: 0.15, vol: 0.06 });
      this.tone({ freq: 780, dur: 0.25, vol: 0.05, delay: 0.08 });
    } else if (kind === 'pile') {
      this.tone({ freq: 880, type: 'square', dur: 0.06, vol: 0.03 });
      this.tone({ freq: 1320, type: 'square', dur: 0.1, vol: 0.03, delay: 0.07 });
    } else {
      this.burst({ freq: 3500, type: 'highpass', dur: 0.25, vol: 0.06 }); // papier
    }
  }

  click() {
    this.burst({ freq: 4000, type: 'bandpass', q: 5, dur: 0.02, vol: 0.12 });
  }

  staticBurst(dur = 1.2) {
    this.burst({ freq: 6000, type: 'lowpass', dur, vol: 0.35 });
    this.tone({ freq: 60, type: 'sawtooth', dur, vol: 0.15, slide: 30 });
  }

  scream() {
    this.burst({ freq: 2500, type: 'bandpass', q: 0.6, dur: 1.3, vol: 0.6 });
    this.tone({ freq: 900, type: 'sawtooth', dur: 1.2, vol: 0.2, slide: 120 });
    this.tone({ freq: 55, type: 'square', dur: 1.5, vol: 0.3 });
  }

  heartbeat(vol) {
    this.tone({ freq: 55, dur: 0.12, vol: 0.4 * vol, attack: 0.005 });
    this.tone({ freq: 50, dur: 0.15, vol: 0.3 * vol, attack: 0.005, delay: 0.22 });
  }

  whisper() {
    const pan = Math.random() < 0.5 ? -0.9 : 0.9;
    for (let i = 0; i < 6; i++) {
      this.burst({ freq: 1200 + Math.random() * 1800, type: 'bandpass', q: 8, dur: 0.15 + Math.random() * 0.2, vol: 0.05, pan, delay: i * 0.18 });
    }
  }

  // ------------------------------------------------------------ Mise à jour
  // l = { x, z, yaw }, s = { exit, entityPos, entityDist, sanity, flickerOn, playing }
  update(dt, l, s) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const panFor = (x, z) => {
      const dx = x - l.x;
      const dz = z - l.z;
      const d = Math.hypot(dx, dz) || 1;
      return Math.max(-1, Math.min(1, (dx * Math.cos(l.yaw) - dz * Math.sin(l.yaw)) / d));
    };

    // balise de sortie
    if (s.playing && s.exit) {
      const v = Math.max(0, 1 - s.exit.dist / 40) ** 2 * 0.05;
      this.beaconGain.gain.setTargetAtTime(v, t, 0.3);
      this.beaconPan.pan.setTargetAtTime(panFor(s.exit.x, s.exit.z), t, 0.1);
    } else {
      this.beaconGain.gain.setTargetAtTime(0, t, 0.3);
    }

    // présence de l'entité
    if (s.playing && s.entityPos) {
      const v = Math.max(0, 1 - s.entityDist / 22) ** 1.5 * 0.5;
      this.entityGain.gain.setTargetAtTime(v, t, 0.2);
      this.entityPan.pan.setTargetAtTime(panFor(s.entityPos.x, s.entityPos.z), t, 0.1);
    } else {
      this.entityGain.gain.setTargetAtTime(0, t, 0.4);
    }

    // les néons se coupent avec le clignotement
    if (this.humGain) this.humGain.gain.setTargetAtTime(s.flickerOn ? this.humBase : this.humBase * 0.3, t, 0.01);

    if (!s.playing) return;

    this.oneShotTimer -= dt;
    if (this.oneShotTimer <= 0) {
      this.oneShotTimer = 5 + Math.random() * 10;
      this.randomOneShot();
    }

    // santé mentale basse : cœur et murmures
    if (s.sanity < 35) {
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        this.heartTimer = 0.6 + (s.sanity / 35) * 0.6;
        this.heartbeat(1 - s.sanity / 35);
      }
    }
    if (s.sanity < 25) {
      this.whisperTimer -= dt;
      if (this.whisperTimer <= 0) {
        this.whisperTimer = 4 + Math.random() * 8;
        this.whisper();
      }
    }
  }
}
