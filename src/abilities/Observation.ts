type State = 'ready' | 'active' | 'cooldown';

/** The dodge ability. Active until its charges run out, then it cools down and refills. */
export class Observation {
  state: State = 'ready';
  charges = 0;
  cooldownLeft = 0;
  /** Length of the current cooldown. */
  cooldown = 0;

  get active(): boolean {
    return this.state === 'active';
  }

  activate(maxCharges: number): boolean {
    if (this.state !== 'ready') return false;
    this.state = 'active';
    this.charges = maxCharges;
    return true;
  }

  /** Spends a charge if active. The cooldown starts when the last one goes. */
  tryDodge(cooldown: number): boolean {
    if (this.state !== 'active') return false;
    this.charges--;
    if (this.charges <= 0) {
      this.state = 'cooldown';
      this.cooldownLeft = this.cooldown = cooldown;
    }
    return true;
  }

  /** Returns true at the moment it becomes ready again. */
  update(dt: number, maxCharges: number): boolean {
    if (this.state === 'ready') this.charges = maxCharges;
    if (this.state !== 'cooldown') return false;
    this.cooldownLeft -= dt;
    if (this.cooldownLeft > 1e-9) return false;
    this.cooldownLeft = 0;
    this.state = 'ready';
    this.charges = maxCharges;
    return true;
  }
}
