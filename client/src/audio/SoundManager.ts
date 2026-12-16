class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;
  public sfxVolume = 0.5;
  public reducedMotion = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private tone(freq: number, duration: number, type: OscillatorType = "triangle", gainScale = 0.25): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(this.sfxVolume * gainScale, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  public playClick(): void {
    this.tone(520, 0.08, "triangle", 0.18);
  }

  public playSelect(): void {
    this.tone(660, 0.1, "sine", 0.22);
    setTimeout(() => this.tone(880, 0.12, "sine", 0.18), 55);
  }

  public playPlace(): void {
    this.tone(440, 0.09, "square", 0.14);
    setTimeout(() => this.tone(740, 0.14, "triangle", 0.2), 60);
  }

  public playLock(): void {
    this.tone(330, 0.1, "sawtooth", 0.15);
    setTimeout(() => this.tone(660, 0.18, "triangle", 0.22), 80);
  }

  public playReveal(): void {
    this.tone(392, 0.12, "triangle", 0.2);
    setTimeout(() => this.tone(523, 0.16, "triangle", 0.22), 90);
  }

  public playLegendaryReveal(): void {
    [440, 554, 659, 880, 1108].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.24, "sine", 0.24), idx * 70);
    });
  }

  public playVictory(): void {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.22, "triangle", 0.22), idx * 90);
    });
  }

  public playDefeat(): void {
    [392, 349, 311, 261].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.22, "sawtooth", 0.14), idx * 100);
    });
  }
}

export const sound = new SoundManager();
