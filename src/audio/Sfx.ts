import { AUDIO, MUSIC } from '../config/balance';
import { RECIPES, type SoundName } from './sounds';
import { Synth } from './Synth';

/** Owns the audio engine and plays sound effects. Everything is synthesised, so there are no audio files. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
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
    limiter.threshold.value = -12;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.14;
    master.connect(limiter).connect(ctx.destination);

    this.noise = makeNoise(ctx, 1);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(master);
    this.musicBus = ctx.createGain();
    this.musicBus.connect(master);
    const reverb = ctx.createConvolver();
    reverb.buffer = makeRoom(ctx, AUDIO.reverb.time);
    const wet = ctx.createGain();
    wet.gain.value = AUDIO.reverb.level;
    this.sfxBus.connect(reverb).connect(wet).connect(master);
    this.ctx = ctx;

    // Browsers keep audio paused until a key press or click anywhere on the page.
    const unlock = (): void => {
      if (ctx.state === 'suspended') void ctx.resume();
    };
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
  }

  /** The audio clock, or null while the browser keeps audio paused. */
  get time(): number | null {
    return this.ctx?.state === 'running' ? this.ctx.currentTime : null;
  }

  musicSynth(at: number): Synth {
    return new Synth(this.ctx!, this.noise, this.musicBus, at);
  }

  setVolumes(effects: number, music: number, ducked: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(effects, now, 0.02);
    this.musicBus.gain.setTargetAtTime(music * MUSIC.volume * (ducked ? MUSIC.duck : 1), now, 0.12);
  }

  /** (dx, dy) is where the sound is, relative to the player. It sets pan and loudness. */
  play(name: SoundName, dx = 0, dy = 0, tone = 1): void {
    const ctx = this.ctx;
    const { volume, gap, key } = AUDIO.sounds[name];
    if (!ctx || ctx.state !== 'running' || (this.voices >= AUDIO.maxVoices && !key)) return;
    const now = ctx.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < gap) return;
    const near = 1 - Math.hypot(dx, dy) / AUDIO.hearing;
    if (near <= 0) return;
    this.lastPlayed.set(name, now);

    const bus = ctx.createGain();
    bus.gain.value = volume * near;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.8, Math.min(0.8, dx / AUDIO.hearing));
    bus.connect(pan).connect(this.sfxBus);

    const pitch = tone * (1 + (Math.random() * 2 - 1) * AUDIO.pitchJitter);
    const length = RECIPES[name](new Synth(ctx, this.noise, bus, now), pitch);
    this.voices++;
    window.setTimeout(() => {
      this.voices--;
      pan.disconnect();
    }, length * 1000 + 60);
  }
}

function makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A short burst of fading noise, which a convolver turns into the echo of a room. */
function makeRoom(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  return buffer;
}
