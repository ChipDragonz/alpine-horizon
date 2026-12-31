const MAX_MASTER_GAIN = 0.22;

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.72; // ~0.16 default gain (0..1 range)
    this.ready = false;
  }

  unlock() {
    if (this.ready) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume * MAX_MASTER_GAIN;
    this.master.connect(ctx.destination);

    // Rich flat-6 / V8 dual-oscillator synth
    this.osc1 = ctx.createOscillator();
    this.osc2 = ctx.createOscillator();
    this.sub = ctx.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc2.type = 'triangle';
    this.sub.type = 'sine';

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 260;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;

    this.osc1.connect(this.filter);
    this.osc2.connect(this.filter);
    this.sub.connect(this.filter);
    this.filter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    this.osc1.start();
    this.osc2.start();
    this.sub.start();

    // Shared white noise buffer for tire drift hiss & nitro whoosh
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.noise = ctx.createBufferSource();
    this.noise.buffer = buf;
    this.noise.loop = true;

    this.noiseFilter = ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.frequency.value = 1200;
    this.noiseFilter.Q.value = 1.4;

    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;

    this.noise.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    this.noise.start();

    this.ready = true;
  }

  setVolume(vol) {
    const v = Math.max(0, Math.min(1, Number(vol)));
    if (!Number.isFinite(v)) return;
    this.volume = v;
    if (v === 0) this.muted = true;
    else if (this.muted) this.muted = false;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume * MAX_MASTER_GAIN, this.ctx.currentTime, 0.03);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : this.volume * MAX_MASTER_GAIN, this.ctx.currentTime, 0.04);
    }
  }

  playWhoosh() {
    if (!this.ready || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.24);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  playImpact(strength = 0.7) {
    if (!this.ready || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.2);
    g.gain.setValueAtTime(Math.min(0.65, 0.25 + strength * 0.4), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  update({ rpmRatio, throttle, nitro, drifting, active }) {
    if (!this.ready || !this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 54 + rpmRatio * 145 + (nitro ? 28 : 0);

    this.osc1.frequency.setTargetAtTime(base, t, 0.04);
    this.osc2.frequency.setTargetAtTime(base * 1.498, t, 0.04);
    this.sub.frequency.setTargetAtTime(base * 0.5, t, 0.04);
    this.filter.frequency.setTargetAtTime(220 + rpmRatio * 900 + throttle * 260 + (nitro ? 420 : 0), t, 0.05);
    this.engineGain.gain.setTargetAtTime(active ? 0.28 + throttle * 0.35 + (nitro ? 0.16 : 0) : 0, t, 0.06);

    const noiseTarget = active ? (drifting ? 0.28 : 0) + (nitro ? 0.22 : 0) : 0;
    this.noiseFilter.frequency.setTargetAtTime(nitro && !drifting ? 620 : 1450, t, 0.06);
    this.noiseGain.gain.setTargetAtTime(noiseTarget, t, 0.05);
  }
}
