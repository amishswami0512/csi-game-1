/** Counts out shots at a steady rate that does not depend on frame rate. */
export class AutoFire {
  private wait = 0;

  /** Returns how many shots are due in this slice of time. */
  update(dt: number, shotsPerSecond: number): number {
    this.wait -= dt;
    let shots = 0;
    while (this.wait <= 1e-9) {
      this.wait += 1 / shotsPerSecond;
      shots++;
    }
    return shots;
  }
}
