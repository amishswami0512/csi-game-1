/** Building blocks for one sound: pitched sweeps and filtered noise, each with a sharp attack and smooth decay. */
export class Synth {
  constructor(
    private readonly ctx: AudioContext,
    private readonly noise: AudioBuffer,
    private readonly out: AudioNode,
    private readonly start: number,
  ) {}

  tone(at: number, length: number, type: OscillatorType, from: number, to: number, level: number, attack = 0.002): void {
    const t = this.start + at;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + length);
    osc.connect(this.envelope(t, length, level, attack));
    osc.start(t);
    osc.stop(t + length);
  }

  /** Noise through a filter that sweeps from one frequency to another. */
  hiss(at: number, length: number, type: BiquadFilterType, from: number, to: number, q: number, level: number, attack = 0.001): void {
    const t = this.start + at;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    filter.Q.value = q;
    src.connect(filter).connect(this.envelope(t, length, level, attack));
    src.start(t, Math.random() * this.noise.duration);
    src.stop(t + length);
  }

  private envelope(t: number, length: number, level: number, attack: number): GainNode {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + Math.min(attack, length * 0.5));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    gain.connect(this.out);
    return gain;
  }
}
