import { AUDIO } from '../config/balance';

type SoundName = keyof typeof AUDIO.volume;

/** Small layered synth. Every sound is generated here, so there are no audio files. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private out!: AudioNode;
  private noise!: AudioBuffer;
  private voices = 0;
  private readonly lastPlayed = new Map<SoundName, number>();

  /** Builds the audio engine. This can take a few hundred ms, so do it while loading, not mid-game. */
  prepare(): void {
    if (this.ctx) return;
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = AUDIO.master;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    master.connect(limiter).connect(ctx.destination);
    this.out = master;
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.ctx = ctx;
  }

  /** Browsers keep audio paused until a key press or click, so call this from one. */
  unlock(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  /** (dx, dy) is where the sound is, relative to the player. It sets pan and loudness. */
  play(name: SoundName, dx = 0, dy = 0, tone = 1): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.voices >= AUDIO.maxVoices) return;
    const now = ctx.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < AUDIO.minGap) return;
    const near = 1 - Math.hypot(dx, dy) / AUDIO.hearing;
    if (near <= 0) return;
    this.lastPlayed.set(name, now);

    const bus = ctx.createGain();
    bus.gain.value = AUDIO.volume[name] * near;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.8, Math.min(0.8, dx / AUDIO.hearing));
    bus.connect(pan).connect(this.out);

    const pitch = tone * (1 + (Math.random() * 2 - 1) * AUDIO.pitchJitter);
    const length = this.build(name, bus, now, pitch);
    this.voices++;
    window.setTimeout(() => {
      this.voices--;
      pan.disconnect();
    }, length * 1000 + 60);
  }

  /** Layers one sound onto the bus and returns its length in seconds. */
  private build(name: SoundName, bus: AudioNode, t: number, p: number): number {
    switch (name) {
      case 'shot':
        this.hiss(bus, t, 0.03, 'highpass', 3800 * p, 0.7, 0.7);
        this.hiss(bus, t, 0.11, 'bandpass', 1300 * p, 0.8, 0.9);
        this.tone(bus, t, 0.12, 'triangle', 330 * p, 70 * p, 0.9);
        this.tone(bus, t, 0.16, 'sine', 150 * p, 44 * p, 0.9);
        return 0.16;
      case 'ricochet':
        this.hiss(bus, t, 0.02, 'highpass', 5200, 0.7, 0.6);
        this.tone(bus, t, 0.05, 'square', 1500 * p, 900 * p, 0.18);
        this.tone(bus, t, 0.3, 'sine', 2350 * p, 1480 * p, 0.5);
        this.tone(bus, t, 0.22, 'sine', 3710 * p, 2500 * p, 0.25);
        return 0.3;
      case 'hurt':
        this.hiss(bus, t, 0.09, 'lowpass', 900 * p, 0.9, 1);
        this.tone(bus, t, 0.22, 'sine', 190 * p, 42, 1);
        this.tone(bus, t, 0.16, 'sawtooth', 240 * p, 95 * p, 0.32);
        return 0.22;
      case 'fizzle':
        this.hiss(bus, t, 0.06, 'bandpass', 2600 * p, 1.4, 1);
        return 0.06;
      case 'enemyHit':
        this.hiss(bus, t, 0.05, 'bandpass', 900 * p, 1, 1);
        this.tone(bus, t, 0.07, 'triangle', 420 * p, 180 * p, 0.7);
        return 0.07;
      case 'enemyDeath':
        this.hiss(bus, t, 0.16, 'lowpass', 1500 * p, 0.8, 0.9);
        this.tone(bus, t, 0.2, 'triangle', 520 * p, 60 * p, 0.8);
        this.tone(bus, t, 0.09, 'square', 260 * p, 90 * p, 0.25);
        return 0.2;
      case 'enemyShot':
        this.tone(bus, t, 0.2, 'sawtooth', 640 * p, 210 * p, 0.35);
        this.tone(bus, t, 0.22, 'sine', 480 * p, 160 * p, 0.8);
        return 0.22;
      case 'waveStart':
        this.tone(bus, t, 0.5, 'sawtooth', 98, 97, 0.35);
        this.tone(bus, t, 0.5, 'triangle', 196, 195, 0.7);
        this.tone(bus, t + 0.18, 0.6, 'triangle', 294, 292, 0.8);
        return 0.78;
      case 'waveClear':
        [392, 494, 587, 784].forEach((f, i) => this.tone(bus, t + i * 0.08, 0.35, 'triangle', f, f, 0.6));
        return 0.6;
      case 'gem':
        this.tone(bus, t, 0.09, 'sine', 980 * p, 1470 * p, 0.8);
        this.tone(bus, t, 0.06, 'triangle', 1960 * p, 2350 * p, 0.3);
        return 0.09;
      case 'levelUp':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(bus, t + i * 0.06, 0.4, 'triangle', f, f, 0.5));
        this.tone(bus, t, 0.6, 'sine', 131, 262, 0.7);
        return 0.65;
      case 'card':
        this.hiss(bus, t, 0.05, 'highpass', 3000, 0.7, 0.5);
        this.tone(bus, t, 0.12, 'square', 330 * p, 495 * p, 0.2);
        this.tone(bus, t + 0.05, 0.25, 'triangle', 660 * p, 660 * p, 0.7);
        return 0.3;
      case 'gameOver':
        this.hiss(bus, t, 0.5, 'lowpass', 500, 0.7, 0.9);
        this.tone(bus, t, 0.9, 'sine', 160, 32, 1);
        [330, 262, 196].forEach((f, i) => this.tone(bus, t + 0.1 + i * 0.2, 0.55, 'triangle', f, f * 0.97, 0.55));
        return 1.1;
    }
  }

  private envelope(bus: AudioNode, t: number, length: number, level: number): GainNode {
    const gain = this.ctx!.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    gain.connect(bus);
    return gain;
  }

  private tone(
    bus: AudioNode, t: number, length: number, type: OscillatorType, from: number, to: number, level: number,
  ): void {
    const osc = this.ctx!.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    osc.connect(this.envelope(bus, t, length, level));
    osc.start(t);
    osc.stop(t + length);
  }

  private hiss(
    bus: AudioNode, t: number, length: number, type: BiquadFilterType, freq: number, q: number, level: number,
  ): void {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx!.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    src.connect(filter).connect(this.envelope(bus, t, length, level));
    src.start(t, Math.random() * (1 - length), length);
  }
}
